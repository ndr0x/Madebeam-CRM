import type { Activity, Contact, Opportunity, Task } from '../data/demo';
import { isCompatibleDisposition } from './dialer.ts';

/** UI command that a real CRM adapter can implement server-side as one operation. */
export type CallWrapUpCommand = {
  contactId:string;
  dispositionId:string;
  connected:boolean;
  note:string;
  qualification?:'qualified'|'unqualified';
  followUp?:{title:string;due:string};
};
export type CallWrapUpResult = {
  activity:Activity;
  task:Task|null;
  changes:Pick<Contact,'lastTouch'|'status'> & Partial<Pick<Contact,'buyerStage'>>;
};
export type CallOutcomeOption = {id:string;label:string;detail:string};
export const NEXT_CALL_INTERVALS = [1,3,15,30,60] as const;
export type NextCallInterval = typeof NEXT_CALL_INTERVALS[number];
/** Local calendar days, not 24-hour offsets: keeps callbacks aligned across DST. */
export function nextCallDueDate(days:NextCallInterval,from:Date=new Date()):string {
 if(!NEXT_CALL_INTERVALS.includes(days))throw new Error('Choose a supported callback interval.');
 const date=new Date(from.getFullYear(),from.getMonth(),from.getDate()+days,12);
 const pad=(n:number)=>String(n).padStart(2,'0');
 return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}`;
}
const isoDate=/^\d{4}-\d{2}-\d{2}$/;
export function validDueDate(value:string):boolean {
 if(!isoDate.test(value))return false;
 const d=new Date(`${value}T12:00:00Z`);
 return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value;
}
export function createCallWrapUp(command:CallWrapUpCommand,options:CallOutcomeOption[],id:()=>string,now:string):CallWrapUpResult {
 const outcome=options.find(option=>option.id===command.dispositionId);
 if(!outcome||!isCompatibleDisposition(command.dispositionId,command.connected))throw new Error('Choose an outcome compatible with the call.');
 if(!command.contactId.trim())throw new Error('A contact is required.');
 if(command.followUp&&(!command.followUp.title.trim()||!validDueDate(command.followUp.due)))throw new Error('Enter a follow-up title and valid date.');
 if(command.qualification&&(!command.connected||['gatekeeper','dnc'].includes(command.dispositionId)))throw new Error('Qualification requires a prospect conversation.');
 const connected=command.connected||command.dispositionId==='gatekeeper';
 const decisionMaker=command.connected&&['connected','preview','meeting','not-now','not-fit'].includes(command.dispositionId);
 const activity:Activity={id:id(),contactId:command.contactId,type:'call',title:outcome.label,detail:`${command.note.trim()||outcome.detail}${command.qualification?` · ${command.qualification==='qualified'?'Qualified':'Unqualified'}`:''}`,time:now,outcome:outcome.label,connected,decisionMaker,dispositionId:command.dispositionId,qualification:command.qualification};
 const task:Task|null=command.followUp?{id:id(),contactId:command.contactId,title:command.followUp.title.trim(),due:command.followUp.due,done:false}:null;
 return {activity,task,changes:{lastTouch:'Today',status:command.dispositionId==='dnc'?'Do not call':'Ready',...(command.qualification?{buyerStage:command.qualification==='qualified'?'Qualified':'Unqualified'}:{})}};
}
export type FocusFilter='Due'|'Upcoming'|'All';
export function prioritizeTasks(tasks:Task[],today:string,filter:FocusFilter='Due'):Task[] {
 return tasks.filter(task=>!task.done&&(filter==='All'||(filter==='Due'?task.due<=today:task.due>today)))
  .sort((a,b)=>a.due.localeCompare(b.due)||a.title.localeCompare(b.title));
}
export function getSalesSnapshot(opportunities:Opportunity[]){
 const open=opportunities.filter(o=>!['Won','Lost'].includes(o.stage));
 return {
  openCount:open.length,
  openPilotValue:open.filter(o=>o.revenueType==='Pilot').reduce((total,o)=>total+o.amount,0),
  wonRetainerValue:opportunities.filter(o=>o.revenueType==='Retainer'&&o.stage==='Won').reduce((total,o)=>total+o.amount,0)
 };
}
export function updateOpportunityNextAction(opportunities:Opportunity[],id:string,changes:Partial<Pick<Opportunity,'nextAction'|'nextActionDate'|'closeDate'|'amount'|'stage'>>):Opportunity[]{
 return opportunities.map(o=>o.id===id?{...o,...changes}:o);
}
/** Search index uses stable IDs, never display names as record identifiers. */
export function searchCrm(contacts:Contact[],tasks:Task[],opportunities:Opportunity[],query:string){
 const q=query.trim().toLowerCase();
 const includes=(value:string)=>value.toLowerCase().includes(q);
 const accounts=[...new Set(contacts.map(c=>c.company))].filter(company=>includes(company)||contacts.some(c=>c.company===company&&includes(c.domain))).slice(0,4);
 const people=contacts.filter(c=>includes(`${c.name} ${c.company} ${c.role}`)).slice(0,5);
 const deals=opportunities.filter(o=>includes(`${o.name} ${contacts.find(c=>c.id===o.contactId)?.company||''} ${o.stage}`)).slice(0,4);
 const actions=tasks.filter(t=>!t.done&&includes(`${t.title} ${contacts.find(c=>c.id===t.contactId)?.name||''} ${contacts.find(c=>c.id===t.contactId)?.company||''}`)).slice(0,4);
 return {accounts,people,deals,actions};
}
