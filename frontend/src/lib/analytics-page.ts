import type { Activity, Contact, Opportunity } from '../data/demo';
import { aggregateDailyCalls, cycleDates, eventDayKey } from './analytics.ts';
import type { CyclePeriod, DailyCallRecord } from './analytics.ts';
import { canonicalOpportunityStage } from './opportunity-views.ts';

/** The analytics view intentionally uses only evidence already recorded in the CRM. */
export type AnalyticsTargets = { dialsPerDay:number; conversationsPerDay:number; retainersPerCycle:number };
export const DEFAULT_ANALYTICS_TARGETS:AnalyticsTargets = {dialsPerDay:120,conversationsPerDay:15,retainersPerCycle:3};
export type DailyCommitmentRecord = {date:string;previews:number;meetings:number};
export type AcquisitionReport = {
 dates:string[];
 dailyCalls:DailyCallRecord[];
 dailyCommitments:DailyCommitmentRecord[];
 workdays:number;
 dials:number;
 connections:number;
 decisionMakers:number;
 uniqueAccountsReached:number;
 activeCallingDays:number;
 completedActions:number;
 scheduledCallbacks:number;
 qualifiedAccounts:number;
 previewsAccepted:number;
 meetingsBooked:number;
 wonPilotsInPeriod:number;
 wonRetainersInPeriod:number;
 unattributedWonDeals:number;
};

const qualified=(activity:Activity)=>activity.qualification==='qualified'||(!activity.qualification&&(activity.dispositionId==='preview'||activity.dispositionId==='meeting'||activity.outcome==='Preview accepted'||activity.outcome==='Meeting booked'));
const previewAccepted=(activity:Activity)=>activity.dispositionId==='preview'||activity.outcome==='Preview accepted'||activity.type==='preview'&&activity.title.toLowerCase().includes('accepted');
const meetingBooked=(activity:Activity)=>activity.dispositionId==='meeting'||activity.outcome==='Meeting booked';
const wonAt=(opportunity:Opportunity):string|undefined=>{
 if(canonicalOpportunityStage(opportunity.stage)!=='Won')return undefined;
 const event=[...(opportunity.stageHistory||[])].reverse().find(item=>canonicalOpportunityStage(item.stage)==='Won'&&Number.isFinite(new Date(item.time).getTime()));
 const last=opportunity.stageChangedAt;
 return event?.time||(last&&Number.isFinite(new Date(last).getTime())?last:undefined);
};
/** Totals are period-specific unless explicitly noted otherwise. No synthesized call history. */
export function buildAcquisitionReport(activities:Activity[],contacts:Contact[],opportunities:Opportunity[],period:CyclePeriod,now:Date=new Date()):AcquisitionReport{
 const dates=cycleDates(now,period);
 const selected=new Set(dates);
 const contactCompany=new Map(contacts.map(contact=>[contact.id,contact.company.trim().toLowerCase()]));
 const accountKey=(contactId:string)=>contactCompany.get(contactId)||`contact:${contactId}`;
 const inPeriod=activities.filter(activity=>selected.has(eventDayKey(activity.time)));
 const calls=inPeriod.filter(activity=>activity.type==='call');
 const dailyCalls=aggregateDailyCalls(calls,dates);
 const decisionMakerCalls=calls.filter(activity=>activity.connected===true&&activity.decisionMaker===true);
 const qualifiedSet=new Set<string>();
 const previewSet=new Set<string>();
 const meetingSet=new Set<string>();
 const dailyCommitments=new Map<string,DailyCommitmentRecord>(dates.map(date=>[date,{date,previews:0,meetings:0}]));
 for(const activity of inPeriod){
  const day=dailyCommitments.get(eventDayKey(activity.time));
  if(activity.type==='call'&&qualified(activity))qualifiedSet.add(accountKey(activity.contactId));
  if(previewAccepted(activity)) {previewSet.add(accountKey(activity.contactId));if(day)day.previews+=1;}
  if(meetingBooked(activity)){meetingSet.add(accountKey(activity.contactId));if(day)day.meetings+=1;}
 }
 const wins=opportunities.filter(opportunity=>canonicalOpportunityStage(opportunity.stage)==='Won');
 const datedWins=wins.filter(opportunity=>{const event=wonAt(opportunity);return event&&selected.has(eventDayKey(event));});
 const workdays=dates.filter(date=>{const day=new Date(`${date}T12:00:00`).getDay();return day!==0&&day!==6;}).length;
 return {
  dates,dailyCalls,dailyCommitments:[...dailyCommitments.values()],workdays,
  dials:calls.length,
  connections:calls.filter(activity=>activity.connected===true).length,
  decisionMakers:decisionMakerCalls.length,
  uniqueAccountsReached:new Set(calls.map(activity=>accountKey(activity.contactId))).size,
  activeCallingDays:dailyCalls.filter(day=>day.dials>0&&new Date(`${day.date}T12:00:00`).getDay()%6!==0).length,
  completedActions:inPeriod.filter(activity=>activity.type==='task'&&activity.title==='Action completed').length,
  scheduledCallbacks:inPeriod.filter(activity=>activity.type==='task'&&activity.title==='Follow-up scheduled').length,
  qualifiedAccounts:qualifiedSet.size,previewsAccepted:previewSet.size,meetingsBooked:meetingSet.size,
  wonPilotsInPeriod:datedWins.filter(opportunity=>opportunity.revenueType==='Pilot').length,
  wonRetainersInPeriod:datedWins.filter(opportunity=>opportunity.revenueType==='Retainer').length,
  unattributedWonDeals:wins.filter(opportunity=>!wonAt(opportunity)).length,
 };
}

export const formatReportDate=(value:string)=>new Date(`${value}T12:00:00`).toLocaleDateString('en-US',{month:'short',day:'numeric'});
export const metricPercent=(numerator:number,denominator:number)=>denominator?`${Math.round(numerator/denominator*100)}%`:'N/A';
