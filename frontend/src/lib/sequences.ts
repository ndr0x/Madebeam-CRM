import type { Contact } from '../data/demo';

export type SequenceChannel = 'call' | 'linkedin' | 'email' | 'task';
export type SequenceCondition = 'always' | 'linkedin-connected';
export type SequenceStep = {id:string; title:string; channel:SequenceChannel; day:number; condition:SequenceCondition; detail:string};
export type SequenceTemplate = {id:string; name:string; description:string; steps:SequenceStep[]; createdAt:string};
export type SequenceStatus = 'active'|'paused'|'engaged'|'completed'|'exited';
export type SequenceEvent = {stepId:string; title:string; channel:SequenceChannel; action:'done'|'skipped'; at:string; note:string};
export type SequenceEnrollment = {id:string; templateId:string; contactId:string; status:SequenceStatus; stepIndex:number; enrolledAt:string; nextDue:string; linkedInConnected:boolean; history:SequenceEvent[]; exitReason?:string};
export const CHANNEL_LABEL:Record<SequenceChannel,string>={call:'Call',linkedin:'LinkedIn',email:'Email',task:'Task'};
export const STARTER_SEQUENCES:SequenceTemplate[]=[{
 id:'agency-acquisition',name:'Agency acquisition',description:'A manual, coordinated cold call and LinkedIn cadence. No messages are sent automatically.',createdAt:'2026-11-19T00:00:00.000Z',steps:[
  {id:'s1',title:'Initial cold call',channel:'call',day:0,condition:'always',detail:'Validate relevance and identify the right stakeholder'},
  {id:'s2',title:'LinkedIn connection request',channel:'linkedin',day:1,condition:'always',detail:'Personalized connection request'},
  {id:'s3',title:'Second call',channel:'call',day:3,condition:'always',detail:'Call during a different window'},
  {id:'s4',title:'LinkedIn follow-up',channel:'linkedin',day:6,condition:'linkedin-connected',detail:'Only after the contact accepts the request'},
  {id:'s5',title:'Third call',channel:'call',day:9,condition:'always',detail:'Revisit a relevant commercial hypothesis'},
  {id:'s6',title:'Share relevant proof',channel:'email',day:13,condition:'always',detail:'Send the buyer brief only when appropriate'},
  {id:'s7',title:'Final outreach attempt',channel:'call',day:17,condition:'always',detail:'Close this cadence or move to nurture'}
 ]
}];
const atNoon=(day:string)=>new Date(`${day.slice(0,10)}T12:00:00`);
export function sequenceDate(date:string,offsetDays:number){const d=atNoon(date);d.setDate(d.getDate()+Math.max(0,Math.round(offsetDays)));return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
export function enrolledStep(enrollment:SequenceEnrollment,template:SequenceTemplate|undefined){return template?.steps[enrollment.stepIndex]}
export function enrollContact(template:SequenceTemplate,contact:Contact,existing:SequenceEnrollment[],now=new Date().toISOString()):SequenceEnrollment{
 if(contact.status==='Do not call')throw Error('Do not call contacts cannot be enrolled');
 if(!template.steps.length)throw Error('Add a step before enrolling a contact');
 if(existing.some(e=>e.contactId===contact.id&&['active','paused'].includes(e.status)))throw Error('Contact is already in an active or paused sequence');
 return {id:`en-${Math.random().toString(36).slice(2,11)}`,templateId:template.id,contactId:contact.id,status:'active',stepIndex:0,enrolledAt:now,nextDue:sequenceDate(now,template.steps[0].day),linkedInConnected:false,history:[]};
}
export function advanceEnrollment(enrollment:SequenceEnrollment,template:SequenceTemplate,action:'done'|'skipped',note:string,now=new Date().toISOString()):SequenceEnrollment{
 if(enrollment.status!=='active')throw Error('Resume the sequence before completing a step');
 const step=enrolledStep(enrollment,template);if(!step)throw Error('Current step not found');
 if(step.condition==='linkedin-connected'&&!enrollment.linkedInConnected&&action==='done')throw Error('Confirm LinkedIn connection first or skip this step');
 const history=[...enrollment.history,{stepId:step.id,title:step.title,channel:step.channel,action,at:now,note:note.trim()} as SequenceEvent];
 const next=enrollment.stepIndex+1;const nextStep=template.steps[next];
 return {...enrollment,stepIndex:next,status:nextStep?'active':'completed',nextDue:nextStep?sequenceDate(enrollment.enrolledAt,nextStep.day):'',history};
}
export function exitEnrollment(enrollment:SequenceEnrollment,status:'exited'|'engaged',reason:string):SequenceEnrollment{
 return {...enrollment,status,exitReason:reason,nextDue:''};
}
export function applyCallToSequence(enrollment:SequenceEnrollment,template:SequenceTemplate|undefined,disposition:string,followUp:boolean,now=new Date().toISOString()):SequenceEnrollment{
 if(enrollment.status!=='active'||!template||enrolledStep(enrollment,template)?.channel!=='call')return enrollment;
 if(disposition==='dnc'||disposition==='not-fit')return exitEnrollment(enrollment,'exited',disposition==='dnc'?'Do not call':'Not a fit');
 const next=advanceEnrollment(enrollment,template,'done',`Logged call · ${disposition}`,now);
 if(['connected','preview','meeting'].includes(disposition))return exitEnrollment(next,'engaged','Meaningful conversation. Continue in the opportunity workflow.');
 if(disposition==='not-now'&&next.status==='active')return {...next,status:'paused',exitReason:'Not a priority now. Resume only when appropriate.'};
 if(followUp&&next.status==='active')return {...next,status:'paused',exitReason:'Explicit callback scheduled. Resume after follow-up.'};
 return next;
}
export function activeSequenceForContact(contactId:string,enrollments:SequenceEnrollment[]){return enrollments.find(e=>e.contactId===contactId&&(e.status==='active'||e.status==='paused'))}
export function dueSequenceSteps(enrollments:SequenceEnrollment[],templates:SequenceTemplate[],contacts:Contact[],day:string){
 return enrollments.filter(e=>e.status==='active'&&e.nextDue<=day).map(e=>({enrollment:e,template:templates.find(t=>t.id===e.templateId),contact:contacts.find(c=>c.id===e.contactId)})).filter(x=>x.template&&x.contact&&x.contact.status!=='Do not call').sort((a,b)=>a.enrollment.nextDue.localeCompare(b.enrollment.nextDue));
}

/** Apply a verified, logged call to a prospect's cadence, creating the first enrollment on first touch.
 * Existing history is never restarted or duplicated; DNC and not-fit calls never enroll.
 * Non-call steps are not silently completed by a call.
 */
export function sequenceAfterLoggedCall(existing:SequenceEnrollment[],templates:SequenceTemplate[],contact:Contact|undefined,disposition:string,followUp:boolean,now=new Date().toISOString()):SequenceEnrollment[]{
 if(!contact)return existing;
 const mine=existing.filter(e=>e.contactId===contact.id);
 const latest=mine.find(e=>e.status==='active'||e.status==='paused')||mine[0];
 if(['dnc','not-fit'].includes(disposition)||contact.status==='Do not call'){
  return existing.map(e=>e.contactId===contact.id&&['active','paused'].includes(e.status)?exitEnrollment(e,'exited',disposition==='dnc'||contact.status==='Do not call'?'Do not call':'Not a fit'):e);
 }
 if(latest){
  if(!['active','paused'].includes(latest.status))return existing;
  const template=templates.find(t=>t.id===latest.templateId);
  const currentStep=enrolledStep(latest,template);
  // A meaningful conversation ends generic cold outreach, even if a LinkedIn step was due.
  if(['connected','preview','meeting'].includes(disposition)&&currentStep?.channel!=='call')
   return existing.map(e=>e.id===latest.id?exitEnrollment(e,'engaged','Meaningful call recorded outside the planned sequence step.'):e);
  const resumable=latest.status==='paused'&&latest.exitReason?.startsWith('Explicit callback');
  const active=resumable?{...latest,status:'active' as const,exitReason:''}:latest;
  const updated=applyCallToSequence(active,template,disposition,followUp,now);
  return existing.map(e=>e.id===latest.id?updated:e);
 }
 const template=templates.find(t=>t.id==='agency-acquisition')||templates.find(t=>t.steps.length>0);
 if(!template||!template.steps.length||template.steps[0].channel!=='call')return existing;
 try {
  const enrollment=enrollContact(template,contact,existing,now);
  return [applyCallToSequence(enrollment,template,disposition,followUp,now),...existing];
 }catch{return existing}
}
