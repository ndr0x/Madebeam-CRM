import crypto from 'node:crypto';
import {enroll,act,addWorkdays,currentDay,duplicateEvent} from './revenue-cadences.mjs';
import {suppressionReason} from './acquisition-policy.mjs';

export const SOCIAL_OUTCOMES=Object.freeze(['profile_researched','invitation_sent','connection_accepted','relationship_reply','buyer_conversation','requested_call','requested_email','declined','opt_out','not_applicable','failed']);
/** An attestation of a human action; opening a URL never calls this function. */
export function logSocial(store,core,records,{accountId,contactId,result,note='',draft='',due='',dueAt='',timezone='',performed=false,eventId=crypto.randomUUID(),asOf=currentDay()}={}) {
 const person=core.contacts.find(p=>p.id===contactId&&p.accountId===accountId),account=core.accounts.find(a=>a.id===accountId);
 if(duplicateEvent(store,eventId,accountId,result))return {duplicate:true};
 if(!SOCIAL_OUTCOMES.includes(result)||performed!==true)throw Error('Confirm the actual manually performed social action');
 if(!person||!account)throw Error('Saved person and company required');
 const reason=suppressionReason(core,account,person,'linkedin');if(reason)throw Error(reason);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(asOf)||new Date(asOf+'T12:00:00Z').toISOString().slice(0,10)!==asOf)throw Error('Invalid social date');
 if(typeof note!=='string'||note.trim().length<3||note.length>4000||typeof draft!=='string'||draft.length>4000)throw Error('Record concise factual social context');
 if(result==='invitation_sent'&&store.events.some(e=>e.contactId===contactId&&e.result==='invitation_sent'&&e.at>new Date(Date.parse(asOf)-30*86400000).toISOString().slice(0,10)))throw Error('An invitation is already recorded within the 30-day cooldown');
 let row=store.enrollments.find(r=>r.accountId===accountId);
 if(!row)row=enroll(store,core,records,{accountId,contactId,asOf});
 if(['requested_call','requested_email'].includes(result)){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(due)||due<asOf)throw Error('Buyer request needs a due date');
  if(result==='requested_call'&&(!dueAt||!timezone||Number.isNaN(Date.parse(dueAt))))throw Error('Record the exact callback time and time zone');
 }
 const thread=core.socialThreads?.[contactId]||{};
 core.socialThreads??={};core.socialThreads[contactId]={...thread,accountId,contactId,draft,lastOutcome:result,lastAt:asOf,status:({invitation_sent:'LinkedIn invited',connection_accepted:'Connected on LinkedIn',relationship_reply:'Replied',buyer_conversation:'Buyer conversation'})[result]||thread.status};
 person.contactStatus=core.socialThreads[contactId].status||person.contactStatus;
 if(result==='opt_out'){
  account.suppressed=true;account.status='Do not call';person.suppressed=true;
  row.status='suppressed';row.nextDate='';row.reason='Buyer opted out on LinkedIn';
  for(const t of core.tasks||[])if(t.accountId===accountId&&!t.done){t.done=true;t.cancelled=true;t.cancellationReason='Do not contact';}
 }else if(result==='declined'){
  person.suppressedChannels=[...new Set([...(person.suppressedChannels||[]),'linkedin'])];row.status='blocked';row.nextDate='';row.reason='Social declined; review appropriate permitted next action';
 }else if(result==='buyer_conversation'){
  row.contactId=contactId;
  account.status='Intent review';row.status='review';row.reviewType='intent';row.conversationEventId=eventId;row.nextDate=addWorkdays(asOf,1);row.reason='Meaningful LinkedIn buyer conversation; generic calling paused';
  core.tasks??=[];const id='cadence:buyer:'+row.id;const task={id,accountId,contactId,title:'Classify buyer intent from LinkedIn conversation',due:row.nextDate,type:'Qualification',owner:'You',done:false,sourceType:'cadence',sourceId:row.id,sourceEventId:eventId};
  const old=core.tasks.find(t=>t.id===id);if(old)Object.assign(old,task);else core.tasks.push(task);
 }else if(['requested_call','requested_email'].includes(result)){
  row.contactId=contactId;
  row.status=result==='requested_call'?'callback':'paused';row.nextDate=result==='requested_call'?due:'';row.dueAt=dueAt;row.timezone=timezone;row.reason='Buyer-owned '+result.replaceAll('_',' ');
  core.tasks??=[];const id='promise:'+eventId;
  core.tasks.push({id,accountId,contactId,title:result==='requested_email'?'Requested email':'Return buyer-requested call',due,dueAt,timezone,type:result==='requested_email'?'Requested email':'Callback',done:false,owner:'You',sourceType:'commitment',sourceId:eventId,sourceEventId:eventId,buyerRequested:true,evidence:note,deliveryStatus:'requested'});
 }else if(row.status==='active'&&row.contactId===contactId&&(row.policy||store.policies[row.tier])[row.step]?.channel==='linkedin'&&['profile_researched','invitation_sent','connection_accepted','relationship_reply','not_applicable'].includes(result)){
  // Advance only a genuinely performed planned touch; acceptance alone never creates intent.
  act(store,core,records,{enrollmentId:row.id,stepToken:row.stepToken,result:'performed',note,asOf,eventId:eventId+':step'});
 }
 row.stepToken=crypto.randomUUID();
 const event={id:eventId,version:2,kind:'social',channel:'linkedin',accountId,contactId,enrollmentId:row.id,result,status:result==='failed'?'failed':result==='not_applicable'?'not-applicable':'performed',note:note.trim(),at:asOf,recordedAt:new Date().toISOString(),actor:'operator',sourceId:eventId};
 store.events.push(event);core.activity??=[];core.activity.push({id:eventId,accountId,contactId,date:asOf,text:`LinkedIn · ${result.replaceAll('_',' ')} · ${note.trim()}`});
 return {event,enrollment:row};
}
