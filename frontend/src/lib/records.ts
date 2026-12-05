import type {Activity,Contact,Opportunity,Task,Tier} from '../data/demo.ts';
import type {SequenceEnrollment,SequenceTemplate} from './sequences.ts';
import {enrolledStep} from './sequences.ts';
import {accountKey} from './account-metrics.ts';

export type CountryCode = 'US'|'GB'|'CA'|string;
export type CompanyRecord = { id:string; name:string; domain:string; city:string; countryCode:string; timeZone:string; industry?:string; tier?:Tier; createdAt:string; aliases?:string[] };
export type CompanyEntry = { key:string; recordId?:string; name:string; domain:string; city:string; countryCode:string; timeZone:string; tier:Tier; industry:string; people:Contact[]; saved?:CompanyRecord };
export type NextAction = { title:string; due:string; source:'task'|'sequence'|'opportunity'; contactId:string };
export type OperationalSummary = { lastTouch:string|null; next:NextAction|null };

const LOCATION_ZONES:[RegExp,string,string][]=[
 [/\b(new york|brooklyn|boston|baltimore|miami|atlanta|washington|philadelphia|toronto|montreal|ottawa)\b/i,'US','America/New_York'],
 [/\b(chicago|dallas|austin|houston|nashville)\b/i,'US','America/Chicago'],
 [/\b(seattle|san francisco|los angeles|costa mesa|san diego|portland)\b/i,'US','America/Los_Angeles'],
 [/\b(denver|phoenix|salt lake)\b/i,'US','America/Denver'],
 [/\b(london|manchester|birmingham|bristol|edinburgh|glasgow|leeds)\b/i,'GB','Europe/London'],
 [/\b(vancouver|victoria)\b/i,'CA','America/Vancouver'],
 [/\b(calgary|edmonton)\b/i,'CA','America/Edmonton'],
 [/\b(winnipeg)\b/i,'CA','America/Winnipeg'],
 [/\b(halifax)\b/i,'CA','America/Halifax'],
];
const US_STATE_RE=/,\s*(AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY)\b/i;
const COUNTRY_NAMES:Record<string,string>={US:'United States',GB:'United Kingdom',CA:'Canada'};
export const countryName=(countryCode?:string)=>COUNTRY_NAMES[(countryCode||'').toUpperCase()]||countryCode||'Unspecified';
export function inferLocation(city:string,countryCode?:string,timeZone?:string){
 const raw=city.trim();const code=(countryCode||'').toUpperCase().replace('UK','GB');
 const matched=LOCATION_ZONES.find(([re,place])=>re.test(raw)&&(!code||code===place||place==='US'&&code==='CA'&&/toronto|montreal|ottawa/i.test(raw)));
 let inferredCode=matched?.[1]|| (US_STATE_RE.test(raw)?'US':'');
 if(/toronto|montreal|ottawa/i.test(raw))inferredCode='CA';
 if(/\b(canada)\b/i.test(raw))inferredCode='CA';
 if(/\b(united kingdom|uk|england|scotland|wales)\b/i.test(raw))inferredCode='GB';
 if(/\b(united states|usa)\b/i.test(raw))inferredCode='US';
 const country=code||inferredCode;
 const zone=timeZone?.trim()||matched?.[2]||((country==='GB')?'Europe/London':'');
 return {countryCode:country,timeZone:zone};
}
export function localTime(date:Date,timeZone?:string){
 if(!timeZone)return null;
 try{return new Intl.DateTimeFormat('en-US',{timeZone,hour:'numeric',minute:'2-digit',hour12:true}).format(date)}catch{return null}
}
export function countryEmoji(countryCode?:string){
 const c=(countryCode||'').toUpperCase().replace('UK','GB');
 return /^[A-Z]{2}$/.test(c)?Array.from(c).map(ch=>String.fromCodePoint(ch.charCodeAt(0)-65+0x1F1E6)).join(''):'';
}
export function companyDirectory(contacts:Contact[],saved:CompanyRecord[],stableIds=false):CompanyEntry[]{
 const all=new Map<string,CompanyEntry>();
 for(const c of contacts){const key=c.companyId||accountKey(c.company);if(!key)continue;
  const existing=all.get(key);if(existing){existing.people.push(c);continue;}
  const loc=inferLocation(c.city,c.countryCode,c.timeZone);
  all.set(key,{key,recordId:c.companyId,name:c.company,domain:c.domain,city:c.city,countryCode:loc.countryCode,timeZone:loc.timeZone,tier:c.tier,industry:c.industry||'',people:[c]});
 }
 for(const s of saved){const key=stableIds?s.id:accountKey(s.name);if(!key)continue;const item=all.get(key);
  if(item){item.saved=s;item.name=s.name;item.domain=s.domain||item.domain;item.city=s.city||item.city;item.countryCode=s.countryCode||item.countryCode;item.timeZone=s.timeZone||item.timeZone;item.industry=s.industry||item.industry;item.tier=s.tier||item.tier;}
  else all.set(key,{key,recordId:stableIds?s.id:undefined,name:s.name,domain:s.domain,city:s.city,countryCode:s.countryCode,timeZone:s.timeZone,tier:s.tier||'B',industry:s.industry||'',people:[],saved:s});
 }
 return [...all.values()].sort((a,b)=>a.name.localeCompare(b.name));
}
export function operationalSummary(contactIds:string[],company:string,activities:Activity[],tasks:Task[],opportunities:Opportunity[],enrollments:SequenceEnrollment[],templates:SequenceTemplate[],includeAccountWide=true):OperationalSummary{
 const ids=new Set(contactIds);const key=accountKey(company);
 const relevant=activities.filter(a=>ids.has(a.contactId)||(includeAccountWide&&a.accountName&&accountKey(a.accountName)===key));
 // Creating a task or adding an internal note is not automatically an external touch.
 const lastTouch=relevant.filter(a=>a.type==='call'||a.type==='preview'||(/^Sequence:/i.test(a.title)&&/· done/i.test(a.title))).map(a=>a.time).filter(t=>Number.isFinite(Date.parse(t))).sort().at(-1)||null;
 const candidates:NextAction[]=[];
 for(const t of tasks){if(!t.done&&(ids.has(t.contactId)||(includeAccountWide&&t.accountName&&accountKey(t.accountName)===key))&&/^\d{4}-\d\d-\d\d$/.test(t.due))candidates.push({title:t.title,due:t.due,contactId:t.contactId,source:'task'})}
 for(const e of enrollments){if(e.status!=='active'||!ids.has(e.contactId)||!e.nextDue)continue;
  const step=enrolledStep(e,templates.find(t=>t.id===e.templateId));if(step)candidates.push({title:step.title,due:e.nextDue,contactId:e.contactId,source:'sequence'})}
 for(const o of opportunities){if(!ids.has(o.contactId)||/^(lost|won|closed)/i.test(o.stage)||!o.nextAction?.trim()||!o.nextActionDate)continue;
  candidates.push({title:o.nextAction,due:o.nextActionDate,contactId:o.contactId,source:'opportunity'})}
 candidates.sort((a,b)=>a.due.localeCompare(b.due)||({task:0,sequence:1,opportunity:2}[a.source]-{task:0,sequence:1,opportunity:2}[b.source]));
 return {lastTouch,next:candidates[0]||null};
}

/**
 * Prepare company/person operating fields once per CRM update. This avoids scanning the
 * entire activity history separately for every row when a workspace has thousands
 * of contacts and a long call log.
 */
export function buildRecordSummaries(contacts:Contact[],companies:CompanyEntry[],activities:Activity[],tasks:Task[],opportunities:Opportunity[],enrollments:SequenceEnrollment[],templates:SequenceTemplate[]){
 const actsById=new Map<string,Activity[]>(),tasksById=new Map<string,Task[]>(),oppsById=new Map<string,Opportunity[]>(),ensById=new Map<string,SequenceEnrollment[]>();
 const actsByAccount=new Map<string,Activity[]>(),tasksByAccount=new Map<string,Task[]>();
 const add=<T>(map:Map<string,T[]>,key:string,item:T)=>{if(!key)return;const list=map.get(key);if(list)list.push(item);else map.set(key,[item])};
 const knownIds=new Set(contacts.map(c=>c.id));
 for(const a of activities){if(a.contactId&&knownIds.has(a.contactId))add(actsById,a.contactId,a);else if(a.companyId||a.accountName)add(actsByAccount,a.companyId||accountKey(a.accountName||''),a)}
 for(const t of tasks){if(t.contactId&&knownIds.has(t.contactId))add(tasksById,t.contactId,t);else if(t.companyId||t.accountName)add(tasksByAccount,t.companyId||accountKey(t.accountName||''),t)}
 for(const o of opportunities)add(oppsById,o.contactId,o);
 for(const en of enrollments)add(ensById,en.contactId,en);
 const perPerson=new Map<string,OperationalSummary>();
 for(const c of contacts){
  perPerson.set(c.id,operationalSummary([c.id],c.company,actsById.get(c.id)||[],tasksById.get(c.id)||[],oppsById.get(c.id)||[],ensById.get(c.id)||[],templates,false));
 }
 const perCompany=new Map<string,OperationalSummary>();
 for(const company of companies){
  const ids=company.people.map(p=>p.id);
  const act=[...(actsByAccount.get(company.key)||[]),...ids.flatMap(id=>actsById.get(id)||[])];
  const task=[...(tasksByAccount.get(company.key)||[]),...ids.flatMap(id=>tasksById.get(id)||[])];
  const opp=ids.flatMap(id=>oppsById.get(id)||[]);
  const ens=ids.flatMap(id=>ensById.get(id)||[]);
  perCompany.set(company.key,operationalSummary(ids,company.name,act,task,opp,ens,templates,true));
 }
 return {perCompany,perPerson};
}
