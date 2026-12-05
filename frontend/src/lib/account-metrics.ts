import type { Activity, Contact, Opportunity } from '../data/demo.ts';
import { canonicalOpportunityStage } from './opportunity-views.ts';

/** A cadence reference, not a calling limit. All attempts remain visible beyond the target. */
export const ATTEMPT_CADENCE_TARGET = 10;
export type ScoreBreakdown = {
  accountFit: number;
  decisionMakerAccess: number;
  recordedEngagement: number;
  pipelineProgress: number;
  dataReadiness: number;
};
export type AccountMetrics = {
  attempts: number;
  lastAttemptAt: string | null;
  connectedCalls: number;
  score: number | null;
  breakdown: ScoreBreakdown;
};

export const accountKey = (company:string) => company.trim().toLocaleLowerCase();
const ROLE_RE = /\b(chief|ceo|coo|founder|co-founder|owner|president|vp|vice president|director|head|partner)\b/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DOMAIN_RE = /^([a-z\d-]+\.)+[a-z]{2,}$/i;
const STAGE_POINTS:Record<string,number> = {
  Qualified:3, 'Discovery call':5, Preview:8, Pilot:12, Retainer:16, Won:20, Lost:0,
};
const previewAccepted = (activity:Activity) => activity.dispositionId==='preview'||activity.outcome==='Preview accepted'||(activity.type==='preview'&&/accepted/i.test(activity.title));
const meetingBooked = (activity:Activity) => activity.dispositionId==='meeting'||activity.outcome==='Meeting booked';

/**
 * Account-level, evidence-based operating priority score (0–100), NOT a conversion
 * probability or an AI inference. It uses only recorded CRM fields and events:
 * - assigned ICP tier: 0–35
 * - senior stakeholder role: 0–10
 * - logged interactions and buyer commitments: 0–25
 * - current opportunity stage: 0–20
 * - minimum record readiness: 0–10.
 * Suppressed accounts are not scored. Recompute from source of truth on every update.
 */
export function buildAccountMetrics(contacts:Contact[],activities:Activity[],opportunities:Opportunity[]):Map<string,AccountMetrics>{
  const people = new Map<string,Contact[]>();
  const accountByContact = new Map<string,string>();
  for(const c of contacts){
    const key=c.companyId || accountKey(c.company);
    if(!key) continue;
    accountByContact.set(c.id,key);
    const members=people.get(key)||[];members.push(c);people.set(key,members);
  }
  const calls=new Map<string,Activity[]>();
  const allActivities=new Map<string,Activity[]>();
  for(const a of activities){
    // The contact link takes precedence; accountName supports account-only activities.
    const key=accountByContact.get(a.contactId)||a.companyId||accountKey(a.accountName||'');
    if(!key||!people.has(key)) continue;
    const log=allActivities.get(key)||[];log.push(a);allActivities.set(key,log);
    if(a.type==='call'){const history=calls.get(key)||[];history.push(a);calls.set(key,history);}
  }
  const deals=new Map<string,Opportunity[]>();
  for(const o of opportunities){
    const key=accountByContact.get(o.contactId)||o.companyId;
    if(!key) continue;
    const list=deals.get(key)||[];list.push(o);deals.set(key,list);
  }
  const result=new Map<string,AccountMetrics>();
  for(const [key,members] of people){
    const history=calls.get(key)||[];
    const events=allActivities.get(key)||[];
    const tiers=members.map(m=>m.tier);
    const accountFit=tiers.includes('A')?35:tiers.includes('B')?22:tiers.includes('C')?10:0;
    const decisionMakerAccess=members.some(m=>ROLE_RE.test(m.role))?10:members.some(m=>m.role.trim())?4:0;
    const connected=history.filter(a=>a.connected===true).length;
    const decisionMaker=history.some(a=>a.connected===true&&a.decisionMaker===true);
    const recordedEngagement=(connected>0?6:0)+(decisionMaker?6:0)+(events.some(previewAccepted)?7:0)+(events.some(meetingBooked)?6:0);
    const pipelineProgress=Math.max(0,...(deals.get(key)||[]).map(o=>STAGE_POINTS[canonicalOpportunityStage(o.stage)]??0));
    const dataReadiness=(members.some(m=>DOMAIN_RE.test(m.domain))?2:0)
      +(members.some(m=>m.phone.trim())?2:0)
      +(members.some(m=>EMAIL_RE.test(m.email))?2:0)
      +(members.some(m=>m.batch.trim())?2:0)
      +(members.some(m=>m.status==='Ready')?2:0);
    const breakdown={accountFit,decisionMakerAccess,recordedEngagement,pipelineProgress,dataReadiness};
    const allSuppressed=members.every(m=>m.status==='Do not call');
    result.set(key,{
      attempts:history.length,
      lastAttemptAt:history.length?history.map(a=>a.time).sort().at(-1)!:null,
      connectedCalls:connected,
      score:allSuppressed?null:Object.values(breakdown).reduce((a,b)=>a+b,0),
      breakdown,
    });
  }
  return result;
}

export const EMPTY_ACCOUNT_METRICS:AccountMetrics={attempts:0,lastAttemptAt:null,connectedCalls:0,score:null,breakdown:{accountFit:0,decisionMakerAccess:0,recordedEngagement:0,pipelineProgress:0,dataReadiness:0}};
