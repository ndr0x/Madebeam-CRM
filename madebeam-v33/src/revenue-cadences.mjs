/** Madebeam revenue cadences. Server-owned, deterministic, no automatic outreach. */
import crypto from 'node:crypto';
import {POLICY_VERSION,DEFAULT_POLICIES,normalizeUSPhone,suppressionReason} from './acquisition-policy.mjs';
import {operatingDay} from './operations.mjs';
export const CADENCE_VERSION = POLICY_VERSION;
export const CADENCES = DEFAULT_POLICIES;
export const newCadenceStore=()=>({version:CADENCE_VERSION,policies:structuredClone(CADENCES),enrollments:[],events:[]});
const validDay=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s+'T12:00:00Z'))&&new Date(s+'T12:00:00Z').toISOString().slice(0,10)===s;
const dateOf=s=>new Date(s+'T12:00:00Z');
export function addWorkdays(date,offset=0){if(!validDay(date)||!Number.isInteger(offset)||offset<0)throw new Error('Invalid date or workday offset');let d=dateOf(date),n=0;if(offset===0)while([0,6].includes(d.getUTCDay()))d.setUTCDate(d.getUTCDate()+1);while(n<offset){d.setUTCDate(d.getUTCDate()+1);if(![0,6].includes(d.getUTCDay()))n++}return d.toISOString().slice(0,10)}
export function currentDay(now=new Date()){return operatingDay(now)}
function activeOpportunity(core,accountId){return (core.opportunities||[]).some(o=>o.accountId===accountId&&!['Won','Lost'].includes(o.stage));}
function activeActivation(core,accountId){return (core.activations||[]).some(a=>a.accountId===accountId&&!['Fulfilled','Declined'].includes(a.status));}
function stoppedAccount(a){return !!a?.suppressed||['Do not call','Do not contact','Disqualified','Nurture','Client'].includes(a?.status);}
export function contactChannels(contact,records){const p=records?.personFields?.[contact?.id]||{};const u=String(p.linkedin||'');return {
 call: !contact?.phoneInvalid&&!!normalizeUSPhone(contact?.phone||p.preferredPhone)&&!contact?.invalidPhones?.includes(normalizeUSPhone(contact?.phone||p.preferredPhone)),
 email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(contact?.email||'')),
 linkedin: /^https:\/\/(?:[a-z]{2,3}\.)?linkedin\.com\/in\/[a-z0-9_%\-]+\/?(?:[?#].*)?$/i.test(u),research:true,
};}
const forbiddenDomain=s=>/(^|\.)example(?:\.|$)|\.invalid$|\.test$|^demo[-.]/i.test(String(s||''));
function nextAvailableStep(steps,start,channels){for(let j=start;j<steps.length;j++){if(channels[steps[j].channel])return j}return -1}
const getAccount=(core,id)=>(core.accounts||[]).find(a=>a.id===id);
const getPerson=(core,id)=>(core.contacts||[]).find(c=>c.id===id);
function ensureCollections(store){if(!Array.isArray(store.enrollments))store.enrollments=[];if(!Array.isArray(store.events))store.events=[];}
const stepsFor=(store,row)=>row.policy||store.policies?.[row.tier]||CADENCES[row.tier];
function closeBuyerTask(core,row){const t=core.tasks?.find(t=>t.id==='cadence:buyer:'+row.id);if(t)t.done=true;}
export function duplicateEvent(store,eventId,accountId,result){
 const e=store.events?.find(e=>e.id===eventId);if(!e)return false;
 if((accountId&&e.accountId!==accountId)||(result&&e.result!==result))throw Error('Event ID already used for a different action');
 return true;
}
/** Safe restartable migration: old history is retained, pending unsent email is never recorded as sent. */
export function migrateCadences(store,core,records,asOf=currentDay()){
 ensureCollections(store);if(store.version>=CADENCE_VERSION)return false;
 store.policies=structuredClone(CADENCES);
 for(const row of store.enrollments){
  row.legacyPolicyState={version:store.version||1,step:row.step,nextDate:row.nextDate,stepToken:row.stepToken};
  row.policy=structuredClone(CADENCES[row.tier]||CADENCES.B);row.policyVersion=CADENCE_VERSION;
  const completed=store.events.filter(e=>e.enrollmentId===row.id&&e.kind==='touch');
  const elapsed=completed.length?Math.max(...completed.map(e=>{let n=0;for(let d=addWorkdays(row.startDate,0);d<e.at;d=addWorkdays(d,1))n++;return n;})):0;
  const pending=row.policy.findIndex(s=>s.offset>=elapsed&&(completed.length===0||s.offset>0));
  row.step=pending<0?row.policy.length-1:pending;
  row.stepToken=crypto.randomUUID();row.channels=contactChannels(getPerson(core,row.contactId),records);
  if(row.status==='active'){row.nextDate=addWorkdays(row.nextDate||asOf,0);row.reason='Calling + Social policy migrated; historical touches preserved';if(pending<0){row.status='review';row.reviewType='research';buyerTask(core,row,'Review exhausted outreach after policy migration',row.nextDate,'Research');}}
  store.events.push({id:'policy-v2:'+row.id,kind:'policy_migrated',accountId:row.accountId,contactId:row.contactId,enrollmentId:row.id,at:asOf,description:'Pending email replaced; no message marked sent'});
 }
 for(const t of core.tasks||[])if(!t.done&&t.type?.toLowerCase()==='email'&&!t.buyerRequested){t.done=true;t.cancelled=true;t.cancellationReason='Unrequested email removed by Calling + Social policy';}
 store.version=CADENCE_VERSION;return true;
}
export function enroll(store,core,records,{accountId,contactId,asOf=currentDay(),id=crypto.randomUUID()}={}){
 ensureCollections(store);
 if(!validDay(asOf))throw new Error('Choose a valid start date');
 const account=getAccount(core,accountId),contact=getPerson(core,contactId);
 if(!account||!contact||contact.accountId!==accountId)throw new Error('Choose a saved person belonging to this company');
 if(forbiddenDomain(account.domain)||forbiddenDomain(contact.email))throw new Error('Demo or placeholder records cannot join live outreach');
 if(stoppedAccount(account)||contact.suppressed||(core.callEvents||[]).some(e=>e.disposition==='Do not call'&&(e.accountId===accountId||e.contactId===contactId)))throw new Error('This company or person is suppressed');
 if(account.country && !['US','USA','United States','United States of America'].includes(account.country))throw new Error('Current prospecting policy is US-only');
 if(activeOpportunity(core,accountId)||activeActivation(core,accountId))throw new Error('An active buyer commitment or opportunity already exists');
 if(store.enrollments.some(x=>x.accountId===accountId&&['active','review','callback','engaged','paused'].includes(x.status)))throw new Error('Company already has an active cadence');
 const tier=['A','B','C'].includes(account.tier)?account.tier:'B',channels=contactChannels(contact,records),policy=structuredClone(store.policies?.[tier]||CADENCES[tier]),step=nextAvailableStep(policy,0,channels);
 if(step<0)throw new Error('No usable channels. Add a verified phone, email, or LinkedIn URL');
 if(!channels.call&&!channels.linkedin)throw Error('No usable channels. Add a verified phone or LinkedIn URL');
 const nextDate=addWorkdays(asOf,policy[step].offset);
 const row={id,accountId,contactId,tier,policy,policyVersion:CADENCE_VERSION,status:'active',step,stepToken:crypto.randomUUID(),startDate:asOf,nextDate,channels,createdAt:new Date().toISOString(),lastEventId:null,completedSteps:0,skippedMissing:step,reason:''};
 store.enrollments.push(row);store.events.push({id:crypto.randomUUID(),enrollmentId:id,accountId,contactId,kind:'enrolled',channel:policy[step].channel,at:asOf,description:`Tier ${tier} sequence scheduled`});return row;
}
export function reconcile(store,core,asOf=currentDay()){
 ensureCollections(store);let changed=0;
 for(const row of store.enrollments){
  if(row.status==='paused'&&row.nurtureDue&&row.nurtureDue<=asOf){row.status='review';row.reviewType='reentry';row.nextDate=row.nurtureDue;row.reason='Nurture revisit due; operator decides whether to resume';buyerTask(core,row,'Review dated nurture and next buyer action',row.nextDate,'Nurture');changed++;}
  if(!['active','review','callback'].includes(row.status))continue;
  const a=getAccount(core,row.accountId),c=getPerson(core,row.contactId);
  let reason='';if(!a||!c)reason='Record deleted';else if((stoppedAccount(a)&&!(a.status==='Nurture'&&row.reviewType==='reentry'))||c.suppressed||(core.callEvents||[]).some(e=>e.disposition==='Do not call'&&(e.accountId===row.accountId||e.contactId===row.contactId)))reason='Suppression or disqualification';else if(activeActivation(core,row.accountId))reason='Buyer commitment active';else if(activeOpportunity(core,row.accountId))reason='Paid opportunity active';else if(a.status==='Qualified'||a.status==='Activated')reason='Commercial qualification recorded';
  if(reason){row.status=reason.includes('Suppression')||reason.includes('deleted')?'suppressed':'paused';row.reason=reason;row.nextDate='';changed++;
   store.events.push({id:crypto.randomUUID(),enrollmentId:row.id,accountId:row.accountId,kind:'reconciled',at:asOf,description:reason});
  }
 }return changed;
}
function buyerTask(core,row,title,due,type='Follow-up'){
 const id='cadence:buyer:'+row.id;
 const exists=core.tasks?.find(t=>t.id===id);
 const task={id,accountId:row.accountId,contactId:row.contactId,title,due,type,done:false,owner:'You',sourceType:'cadence',sourceId:row.id};
 if(exists)Object.assign(exists,task);else{core.tasks??=[];core.tasks.push(task)}
 return task;
}
function promiseTask(core,row,eventId,title,due,type){const task={id:'promise:'+eventId,accountId:row.accountId,contactId:row.contactId,title,due,type,done:false,owner:'You',sourceType:'commitment',sourceId:eventId,sourceEventId:eventId};core.tasks??=[];core.tasks.push(task);return task;}
function stop(row,status,reason){row.status=status;row.reason=reason;row.nextDate='';row.stepToken=crypto.randomUUID()}
export function act(store,core,records,{enrollmentId,stepToken,result,note='',due='',dueAt='',timezone='',phone='',channel:actualChannel,touchIntent='',asOf=currentDay(),eventId=crypto.randomUUID()}={}){
 ensureCollections(store);
 if(!validDay(asOf))throw new Error('Invalid action date');
 if(typeof note!=='string'||note.length>4000)throw new Error('Note too long');
 const row=store.enrollments.find(e=>e.id===enrollmentId),account=getAccount(core,row?.accountId),person=getPerson(core,row?.contactId);
 if(!row||!account||!person)throw new Error('Enrollment or records missing');
 if(duplicateEvent(store,eventId,row.accountId,result))return {duplicate:true,enrollment:row};
 if(row.status==='review'&&!actualChannel)throw new Error('Classify the buyer before another touch');
 if(!['active','callback'].includes(row.status)&&actualChannel!=='call')throw new Error('Sequence is not awaiting an outbound action');
 if(row.stepToken!==stepToken)throw new Error('This step changed. Refresh before recording another result');
 if(touchIntent==='planned'&&row.nextDate>asOf)throw new Error('This planned touch is not due. Log an unscheduled interaction explicitly if it actually happened.');
 if(touchIntent==='unscheduled'&&note.trim().length<8)throw new Error('An unscheduled interaction requires evidence of what actually happened');
 if(touchIntent&&!['planned','unscheduled'].includes(touchIntent))throw new Error('Unknown touch intent');
 const preserveState=actualChannel==='call'&&(!['active','callback'].includes(row.status)||stoppedAccount(account)||person.suppressed||activeOpportunity(core,row.accountId)||activeActivation(core,row.accountId));
 if(!actualChannel&&(stoppedAccount(account)||person.suppressed||activeOpportunity(core,row.accountId)||activeActivation(core,row.accountId)))throw new Error('Buyer state changed. Reconcile before outreach');
 const steps=stepsFor(store,row),step=row.status==='callback'?{channel:'call',offset:steps[row.step]?.offset||0}:steps[row.step];
 const channel=actualChannel||(step?.channel==='linkedin'&&!contactChannels(person,records).linkedin?'research':step?.channel);
 if(actualChannel&&actualChannel!=='call')throw Error('Only an operator-initiated call can override a planned channel');
 const allowed=channel==='call'?['no_answer','voicemail','busy','gatekeeper','wrong_stakeholder','connected','callback','qualified','wrong_number','not_interested','opt_out','requested_email']:channel==='research'?['researched','skipped','not_applicable']:['sent','performed','reply','failed','not_interested','opt_out','skipped','not_applicable'];
 if(!allowed.includes(result))throw new Error(`Invalid ${step.channel} outcome`);
 if(['connected','callback','qualified','requested_email','wrong_stakeholder','reply','not_interested','opt_out'].includes(result)&&!note.trim())throw new Error('Buyer decision requires supporting evidence');
 if(result==='callback'&&(!validDay(due)||due<asOf))throw new Error('Callback requires a future or same-day date');
 if(result==='callback'&&dueAt){if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(dueAt)||Number.isNaN(Date.parse(dueAt))||dueAt.slice(0,10)<asOf)throw Error('Callback timestamp must be a valid UTC instant');try{new Intl.DateTimeFormat('en-US',{timeZone:timezone}).format()}catch{throw Error('Callback requires a valid time zone');}}
 if(result==='requested_email'&&(!validDay(due)||due<asOf))throw Error('Buyer-requested email needs a due date');
 const ev={id:eventId,version:2,enrollmentId:row.id,accountId:row.accountId,contactId:row.contactId,kind:'touch',channel,step:row.step,result,note:note.trim(),at:asOf,recordedAt:new Date().toISOString(),actor:'operator',sourceId:eventId,plannedDate:row.nextDate,...(touchIntent?{touchIntent}: {})};
 store.events.push(ev);row.lastEventId=ev.id;row.completedSteps++;
 if(preserveState&&result!=='opt_out')return {duplicate:false,enrollment:row,event:ev,preservedState:true};
 if(channel==='call'&&row.status==='callback')for(const t of core.tasks||[])if(!t.done&&t.accountId===row.accountId&&t.contactId===row.contactId&&t.type==='Callback'&&t.due<=asOf){t.done=true;t.completedBy=eventId;}
 closeBuyerTask(core,row);
 person.contactStatus=({no_answer:'Attempted',busy:'Attempted',voicemail:'Attempted',gatekeeper:'Gatekeeper',wrong_stakeholder:'Wrong stakeholder',wrong_number:'Needs phone repair',connected:'Decision-maker connected',qualified:'Decision-maker connected',callback:'Requested callback',opt_out:'Suppressed'})[result]||person.contactStatus;
 if(result==='opt_out'){
  account.suppressed=true;person.suppressed=true;account.status='Do not call';
  stop(row,'suppressed','Buyer opted out');
  for(const t of core.tasks||[])if(t.accountId===account.id&&!t.done){t.done=true;t.cancelled=true;t.cancellationReason='Do not contact';}
 }else if(result==='requested_email'){
  row.status='paused';row.reason='Buyer-requested email commitment';row.nextDate='';row.stepToken=crypto.randomUUID();
  const task=promiseTask(core,row,eventId,`Requested email for ${person.name}`,due,'Requested email');Object.assign(task,{buyerRequested:true,evidence:note,channel:'email',sourceEventId:eventId,deliveryStatus:'requested'});
 }else if(result==='callback'){
  row.status='callback';row.reason='Buyer-requested callback';row.nextDate=due;row.stepToken=crypto.randomUUID();
  Object.assign(promiseTask(core,row,eventId,`Call ${person.name} at ${account.name} as requested`,due,'Callback'),{dueAt,timezone,sourceEventId:eventId});row.dueAt=dueAt;row.timezone=timezone;
 }else if(result==='not_interested'){
  row.status='blocked';row.reviewType='routing';row.reason='Review the negative response and stakeholder context before another touch';row.nextDate='';row.stepToken=crypto.randomUUID();
  buyerTask(core,row,'Review negative response: fit, timing, stakeholder or contact preference',addWorkdays(asOf,1),'Research');
 }else if(['connected','qualified','reply'].includes(result)){
  // A decision-maker reply warrants a qualification decision, not blind continued cold touches.
  account.status='Intent review';row.status='review';row.reviewType='intent';row.reason='Qualify, nurture or disqualify based on the conversation';
  row.conversationEventId=eventId;
  row.nextDate=addWorkdays(asOf,1);row.stepToken=crypto.randomUUID();
  buyerTask(core,row,`Classify buyer intent for ${person.name}`,row.nextDate,'Qualification');
 }else if(result==='wrong_number'||result==='failed'||result==='wrong_stakeholder'){
  if(result==='wrong_number'){const invalid=normalizeUSPhone(phone||person.phone);if(invalid===normalizeUSPhone(person.phone))person.phoneInvalid=true;person.invalidPhones=[...new Set([...(person.invalidPhones||[]),invalid].filter(Boolean))];row.channels.call=!person.phoneInvalid;}
  stop(row,'blocked','Repair contact method before further outreach');
  buyerTask(core,row,result==='wrong_stakeholder'?`Identify the right decision-maker at ${account.name}`:`Repair ${channel} details for ${person.name}`,addWorkdays(asOf,1),'Research');
 }else {
  // No answer, busy, voicemail, gatekeeper, wrong stakeholder: keep the ACCOUNT active.
  // The next touch may require researching another person, but do not misclassify the company.
  row.channels=contactChannels(person,records);
  const next=row.step+1<steps.length?row.step+1:-1;
  if(next<0){row.status='review';row.reviewType='research';row.reason='Touch plan exhausted. Research buyer before further contact';row.nextDate=addWorkdays(asOf,5);row.stepToken=crypto.randomUUID();buyerTask(core,row,`Review outreach history and stakeholder fit for ${account.name}`,row.nextDate,'Research')}
  else {const spacing=Math.max(1,steps[next].offset-step.offset);row.status='active';row.step=next;row.stepToken=crypto.randomUUID();row.nextDate=addWorkdays(asOf,spacing);row.reason=`Tier ${row.tier} · ${result.replaceAll('_',' ')} on ${asOf} · next business-day touch`;row.skippedMissing+=next-(ev.step+1)}
 }
 return {duplicate:false,enrollment:row,event:ev};
}
export function recordCommitment(store,core,{enrollmentId,kind,note='',due='',paymentEvidence='',agreementEvidence='',mrrStartDate='',dueAt='',asOf=currentDay(),eventId=crypto.randomUUID()}={}){
 ensureCollections(store);
 if(!validDay(asOf))throw new Error('Invalid date');
 if(!note.trim())throw new Error('Record buyer evidence');
 const row=store.enrollments.find(e=>e.id===enrollmentId),account=getAccount(core,row?.accountId);
 if(duplicateEvent(store,eventId,row?.accountId,kind))return {duplicate:true};
 if(!row||!account||!['engaged','paused','review','callback'].includes(row.status))throw new Error('Buyer must have engaged before changing commercial stage');
 if(account.suppressed||['Disqualified','Do not call','Do not contact','Nurture'].includes(account.status))throw Error('Buyer outreach is stopped');
 if(account.status!=='Qualified'&&account.status!=='Activated')throw Error('Classify qualified buyer demand before a commercial commitment');
 const type=['preview_accepted','preview_delivered','pilot_started','pilot_won','retainer_started','retainer_won'].includes(kind)?kind:null;
 if(!type)throw new Error('Unknown commercial outcome');
 if(['preview_accepted','pilot_started','retainer_started'].includes(kind)&&(!validDay(due)||due<asOf))throw new Error('Next commercial action needs a due date');
 if(dueAt&&(!validDay(dueAt.slice(0,10))||!Number.isFinite(Date.parse(dueAt))))throw Error('Invalid agreed deadline timestamp');
 const existing=(core.opportunities||[]).filter(o=>o.accountId===row.accountId),pilot=existing.find(o=>o.type==='Pilot'&&o.stage!=='Lost'),retainer=existing.find(o=>o.type==='Retainer'&&o.stage!=='Lost');
 const activation=(core.activations||[]).find(a=>a.accountId===row.accountId&&a.type==='Post-Click Preview'&&a.status!=='Declined');
 if(kind==='preview_accepted'){
  if(activation)throw new Error('Preview commitment already exists');
  core.activations??=[];core.activations.push({id:crypto.randomUUID(),accountId:row.accountId,contactId:row.contactId,type:'Post-Click Preview',status:'Accepted',date:asOf,due,dueAt,evidence:note,next:'Deliver preview and request buyer feedback'});account.status='Activated';
 }else if(kind==='preview_delivered'){
  if(!activation||activation.status!=='Accepted')throw new Error('An accepted preview must exist before delivery is recorded');
  Object.assign(activation,{status:'Fulfilled',deliveredAt:asOf,deliveryEvidence:note});
  buyerTask(core,row,'Confirm buyer review of delivered preview',addWorkdays(asOf,1),'Preview review');
 }else if(kind==='pilot_started'){
  if(pilot?.stage==='Won')throw Error('Pilot already won; open the retainer separately');
  if(pilot){Object.assign(pilot,{stage:'Pilot',nextDate:due,next:'Confirm pilot scope and decision',stageChangedAt:asOf,evidence:note})}
  else {core.opportunities??=[];core.opportunities.push({id:crypto.randomUUID(),accountId:row.accountId,contactId:row.contactId,type:'Pilot',title:`${account.name} production pilot`,amount:1200,stage:'Pilot',date:asOf,nextDate:due,next:'Confirm pilot scope and decision',evidence:note,owner:'You'});}
 }else if(kind==='pilot_won'){
  if(!pilot||pilot.stage==='Won')throw new Error('A paid pilot opportunity must exist and be open');
  if(paymentEvidence.trim().length<8)throw Error('Payment evidence is required before pilot Won');
  Object.assign(pilot,{stage:'Won',closedAt:asOf,stageChangedAt:asOf,evidence:note,paymentEvidence,paymentConfirmedAt:asOf,currency:pilot.currency||'USD'});
 }else if(kind==='retainer_started'){
  if(retainer)throw new Error('Retainer opportunity already exists');
  // A qualified buyer may skip preview/pilot; the retainer is always a separate revenue object.
  if(pilot?.stage==='Qualified')Object.assign(pilot,{stage:'Lost',closedAt:asOf,stageChangedAt:asOf,outcome:'Superseded',blocker:'Pilot skipped for a direct retainer discussion',evidence:note});
  core.opportunities??=[];core.opportunities.push({id:crypto.randomUUID(),accountId:row.accountId,contactId:row.contactId,type:'Retainer',title:`${account.name} monthly production`,amount:5000,stage:'Retainer',date:asOf,nextDate:due,next:'Confirm monthly demand and ongoing agreement',evidence:note,owner:'You'});
 }else if(kind==='retainer_won'){
  if(!retainer||retainer.stage==='Won')throw new Error('An open retainer opportunity is required');
  if(agreementEvidence.trim().length<8||!validDay(mrrStartDate))throw Error('Signed agreement evidence and MRR start date are required');
  Object.assign(retainer,{stage:'Won',closedAt:asOf,stageChangedAt:asOf,evidence:note,agreementEvidence,mrrStartDate,currency:retainer.currency||'USD'});account.status='Client';
 }
 if(kind!=='preview_delivered')closeBuyerTask(core,row);
 store.events.push({id:eventId,version:2,enrollmentId:row.id,accountId:row.accountId,contactId:row.contactId,kind:'commercial',result:kind,note,at:asOf});
 if(kind==='retainer_won')stop(row,'won','Retainer won');else stop(row,'engaged','Commercial process in progress');
 return {duplicate:false,kind};
}
export function cadenceBoard(store,core,records,{asOf=currentDay()}={}){
 if(!validDay(asOf))throw new Error('Invalid date');
 const rows=(store.enrollments||[]).map(r=>{
  const a=getAccount(core,r.accountId),c=getPerson(core,r.contactId);
  const step=['active','review','callback'].includes(r.status)?(r.status==='active'?stepsFor(store,r)?.[r.step]:{channel:r.status==='callback'?'call':'review'}):null;
  const channel=step?.channel==='linkedin'&&!contactChannels(c,records).linkedin?'research':step?.channel;
  const ownedTask=(core.tasks||[]).filter(t=>t.accountId===r.accountId&&t.contactId===r.contactId&&!t.done&&!t.cancelled&&validDay(t.due)).sort((a,b)=>a.due.localeCompare(b.due))[0];
  return {id:r.id,accountId:r.accountId,contactId:r.contactId,account:a?.name||'Deleted company',person:c?.name||'Deleted person',tier:r.tier,status:r.status,reviewType:r.reviewType,reason:channel==='research'&&step?.channel==='linkedin'?'Research a verified LinkedIn profile before a social action':r.reason||'',channel:channel||null,step:r.step+1,total:stepsFor(store,r)?.length||0,due:r.nextDate||ownedTask?.due||'',nextAction:ownedTask?.title||'',dueAt:r.dueAt||'',timezone:r.timezone||'',stepToken:r.stepToken,overdue:['active','review','callback'].includes(r.status)&&r.nextDate<asOf,dueToday:['active','review','callback'].includes(r.status)&&r.nextDate===asOf,priority:r.tier==='A'?'high':r.tier==='B'?'normal':'low',intentPriority:core.buyerSignals?.[r.accountId]?.priority||'Unverified',intentScore:core.buyerSignals?.[r.accountId]?.score||0,needsWindowCheck:step?.channel==='call'&&!a?.timezone,email:c?.email||'',phone:c?.phone||'',linkedin:contactChannels(c,records).linkedin?records.personFields[c.id].linkedin:'',completedSteps:r.completedSteps||0};
 });
 const active=rows.filter(r=>['active','review','callback'].includes(r.status)).sort((a,b)=>a.due.localeCompare(b.due)||'ABC'.indexOf(a.tier)-'ABC'.indexOf(b.tier)||a.account.localeCompare(b.account));
 const due=active.filter(r=>r.due<=asOf);
 return {asOf,summary:{enrolled:rows.length,active:active.length,due:due.length,overdue:due.filter(x=>x.overdue).length,engaged:rows.filter(r=>r.status==='engaged').length,paused:rows.filter(r=>['paused','blocked'].includes(r.status)).length,suppressed:rows.filter(r=>r.status==='suppressed').length,completed:rows.filter(r=>r.status==='completed').length,won:rows.filter(r=>r.status==='won').length},due,upcoming:active.filter(r=>r.due>asOf),all:rows,policy:store.policies||CADENCES,policyVersion:store.version};
}

// V2.5: deterministic batch compilation and explicit intent classification.
export const US_ZONES=Object.freeze({ET:'America/New_York',CT:'America/Chicago',MT:'America/Denver',PT:'America/Los_Angeles'});
export const PIPELINE_STAGES=Object.freeze(['Qualified','Discovery call','Preview','Pilot','Retainer','Won','Lost']);
export function accountZone(account={}){
 const tz=String(account.timezone||account.timeZone||account.tz||'').trim();
 if(Object.values(US_ZONES).includes(tz))return Object.keys(US_ZONES).find(k=>US_ZONES[k]===tz);
 const location=String(account.location||'').toLowerCase();
 const map={ET:/\b(new york|boston|miami|atlanta|washington|philadelphia|charlotte|orlando|detroit)\b/,CT:/\b(chicago|houston|austin|dallas|nashville|minneapolis|kansas city|new orleans)\b/,MT:/\b(denver|phoenix|salt lake|boise|albuquerque)\b/,PT:/\b(los angeles|san francisco|seattle|portland|san diego|las vegas)\b/};
 return Object.keys(map).find(k=>map[k].test(location))||null;
}
export function intentScore(signals={}){
 const fields={activeCampaign:3,deadline:2,recurringDemand:3,decisionMaker:2,budgetConfirmed:3,productionBottleneck:2};
 const evidence=Object.keys(fields).filter(k=>signals[k]===true);
 return {score:evidence.reduce((n,k)=>n+fields[k],0),evidence,priority:evidence.reduce((n,k)=>n+fields[k],0)>=10?'High':evidence.reduce((n,k)=>n+fields[k],0)>=5?'Medium':'Unverified'};
}
export function classifyBuyer(store,core,{enrollmentId,decision,evidence,due='',next='',signals={},asOf=currentDay(),eventId=crypto.randomUUID()}={}){
 if(!['qualified','nurture','disqualified'].includes(decision))throw Error('Choose qualified, nurture, or disqualified');
 if(!evidence?.trim()||evidence.trim().length<8)throw Error('Record specific buyer evidence');
 const row=store.enrollments.find(x=>x.id===enrollmentId),account=getAccount(core,row?.accountId);
 if(duplicateEvent(store,eventId,row?.accountId,decision))return {duplicate:true};
 if(!row||!account||!['review','callback','active','engaged'].includes(row.status))throw Error('No open account to classify');
 if(decision==='nurture'&&(!validDay(due)||due<asOf))throw Error('Nurture needs a future revisit date');
 if(!validDay(asOf))throw Error('Invalid classification date');
 if(account.suppressed||['Do not call','Do not contact','Client','Disqualified'].includes(account.status))throw Error('Account cannot be classified while suppressed or closed');
 const conversation=store.events.filter(e=>e.accountId===row.accountId&&e.contactId===row.contactId&&['connected','qualified','reply','buyer_conversation'].includes(e.result)).at(-1);
 if(!conversation)throw Error('Record a meaningful buyer conversation before classification');
 if(decision==='qualified'&&!(signals.decisionMaker===true&&(signals.activeCampaign===true||signals.productionBottleneck===true||signals.recurringDemand===true)))throw Error('Qualification needs relevant buyer and confirmed production demand');
 core.buyerSignals??={};const previous=core.buyerSignals[row.accountId]||{};
 const supported=Object.fromEntries(['activeCampaign','deadline','recurringDemand','decisionMaker','budgetConfirmed','productionBottleneck'].map(k=>[k,signals[k]===true||previous[k]===true]));
 core.buyerSignals[row.accountId]={...supported,...intentScore(supported),decision,lastEvidence:evidence.trim(),lastQualifiedAt:asOf,sourceEventId:conversation.id,source:conversation.channel||'call',observedAt:asOf};
 closeBuyerTask(core,row);
 account.status=decision==='qualified'?'Qualified':decision==='nurture'?'Nurture':'Disqualified';
 stop(row,decision==='qualified'?'engaged':decision==='nurture'?'paused':'suppressed',`Classified ${decision} from verified conversation`);
 if(decision==='qualified'){
  core.qualificationEvents??=[];core.qualificationEvents.push({id:eventId,accountId:row.accountId,contactId:row.contactId,date:asOf,sourceEventId:conversation.id});
  core.opportunities??=[];
  if(!activeOpportunity(core,row.accountId))core.opportunities.push({id:crypto.randomUUID(),accountId:row.accountId,contactId:row.contactId,type:'Pilot',title:`${account.name} buyer journey`,amount:1200,stage:'Qualified',date:asOf,nextDate:validDay(due)?due:addWorkdays(asOf,1),next:next.trim()||'Confirm discovery or preview commitment',evidence:evidence.trim(),owner:'You'});
 }else if(decision==='nurture'){row.nurtureDue=due;buyerTask(core,row,`Revisit ${account.name} when timing changes`,due,'Nurture');for(const o of core.opportunities||[])if(o.accountId===row.accountId&&!['Won','Lost'].includes(o.stage))Object.assign(o,{onHold:true,nextDate:due,next:'Revisit buyer timing: '+evidence.trim()});}
 if(decision==='disqualified')account.disqualificationReason=evidence.trim();
 store.events.push({id:eventId,version:2,enrollmentId:row.id,accountId:row.accountId,contactId:row.contactId,kind:'classification',result:decision,note:evidence.trim(),at:asOf});
 return {enrollment:row,priority:core.buyerSignals[row.accountId].priority};
}
export function compileSession(store,core,records,{zones={ET:25,CT:25,PT:25},accountIds=null,asOf=currentDay(),max=120}={}){
 if(!validDay(asOf))throw Error('Invalid session date');
 const pairs=Object.entries(zones);
 if(!pairs.length||pairs.some(([zone,count])=>!(zone in US_ZONES)||!Number.isInteger(count)||count<0||count>120))throw Error('Invalid timezone quotas');
 if(pairs.reduce((n,[,count])=>n+count,0)>120||max<1||max>120)throw Error('Session capacity is 1 to 120');
 const selected=[],shortages={},rejected=[];const explicit=accountIds?new Set(accountIds):null;
 for(const [zone,quota] of pairs){let n=0;
  const accounts=(core.accounts||[]).filter(a=>accountZone(a)===zone&&(!explicit||explicit.has(a.id)))
   .sort((a,b)=>'ABC'.indexOf(a.tier||'B')-'ABC'.indexOf(b.tier||'B'));
  for(const account of accounts){if(n>=quota||selected.length>=max)break;
   const contact=(core.contacts||[]).filter(c=>c.accountId===account.id&&!c.suppressed&&contactChannels(c,records).call)
     .sort((a,b)=>Number(b.id===core.contactOverride?.[account.id])-Number(a.id===core.contactOverride?.[account.id])||Number(/ceo|founder|operating|operations|paid media|client services|growth/i.test(b.role||''))-Number(/ceo|founder|operating|operations|paid media|client services|growth/i.test(a.role||'')))[0];
   if(!contact||stoppedAccount(account)||forbiddenDomain(account.domain)||forbiddenDomain(contact.email)||activeOpportunity(core,account.id)||activeActivation(core,account.id)){rejected.push({accountId:account.id,reason:'Not callable or active commercial record'});continue}
   let row=store.enrollments.find(x=>x.accountId===account.id&&['active','review','callback','paused','engaged'].includes(x.status));
   if(row){if(row.status!=='active'||CADENCES[row.tier][row.step]?.channel!=='call'||row.nextDate>asOf){rejected.push({accountId:account.id,reason:'Not due for a call'});continue}}
   else {try{row=enroll(store,core,records,{accountId:account.id,contactId:contact.id,asOf})}catch(e){rejected.push({accountId:account.id,reason:e.message});continue}}
   selected.push({accountId:account.id,contactId:row.contactId,zone,tier:row.tier,enrollmentId:row.id});n++;
  }shortages[zone]=Math.max(0,quota-n);
 }
 return {selected,shortages,rejected,total:selected.length,asOf};
}
export function changeOpportunityStage(core,{id,stage,reason='',next='',nextDate='',paymentEvidence='',agreementEvidence='',mrrStartDate='',expectedCashDate='',expectedCashAmount,forecastEvidence='',asOf=currentDay()}={}){
 const o=(core.opportunities||[]).find(x=>x.id===id);if(!o)throw Error('Opportunity not found');
 if(!PIPELINE_STAGES.includes(stage))throw Error('Unsupported stage');
 if(o.stage===stage&&['Won','Lost'].includes(stage))return o;
 if(['Won','Lost'].includes(stage)&&reason.trim().length<8)throw Error('Closing an opportunity requires a recorded reason or agreement');
 if(!validDay(asOf))throw Error('Invalid outcome date');
 if(['Won','Lost'].includes(o.stage))throw Error('Closed opportunities cannot be reopened through stage dragging');
 if(stage==='Won'&&o.type==='Pilot'&&(o.stage!=='Pilot'||paymentEvidence.trim().length<8))throw Error('Pilot stage and payment evidence required before Won');
 if(stage==='Won'&&o.type==='Retainer'&&(o.stage!=='Retainer'||agreementEvidence.trim().length<8||!validDay(mrrStartDate)))throw Error('Retainer stage, signed agreement evidence and MRR start date required');
 if(stage==='Won'&&!['Pilot','Retainer'].includes(o.type))throw Error('Choose a supported revenue offer');
 if(stage==='Retainer'&&o.type==='Pilot')throw Error('Close the paid pilot as Won with payment evidence, then open a separate retainer opportunity');
 if(!['Won','Lost'].includes(stage)&&(!next.trim()||!validDay(nextDate)))throw Error('Active stage requires a dated next action');
 if(expectedCashDate&&(!validDay(expectedCashDate)||!Number.isFinite(expectedCashAmount)||expectedCashAmount<0||forecastEvidence.trim().length<8))throw Error('Expected cash needs a valid date, amount and buyer evidence');
 const from=o.stage;o.stage=stage;o.stageChangedAt=asOf;o.evidence=reason.trim()||o.evidence||'';
 if(next.trim())o.next=next.trim();if(nextDate)o.nextDate=nextDate;
 if(expectedCashDate)Object.assign(o,{expectedCashDate,expectedCashAmount,forecastEvidence,currency:o.currency||'USD'});
 if(stage==='Won'){Object.assign(o,{closedAt:asOf,paymentEvidence,agreementEvidence,mrrStartDate,currency:o.currency||'USD'});if(o.type==='Retainer'){const a=getAccount(core,o.accountId);if(a)a.status='Client'}}
 if(stage==='Lost'){o.closedAt=asOf;o.blocker=reason.trim()}
 core.activity??=[];core.activity.push({id:crypto.randomUUID(),accountId:o.accountId,contactId:o.contactId,text:`Opportunity moved: ${from} to ${stage}${reason?' · '+reason:''}`,date:asOf});
 if(!['Won','Lost'].includes(stage)){
  core.tasks??=[];const taskId='linked:opportunity:'+o.id;const t=core.tasks.find(x=>x.id===taskId);
  const task={id:taskId,accountId:o.accountId,contactId:o.contactId,title:o.next,due:o.nextDate,type:'Follow-up',done:false,sourceType:'opportunity',sourceId:o.id};
  if(t)Object.assign(t,task);else core.tasks.push(task);
 }else{for(const t of core.tasks||[])if(t.sourceId===o.id&&t.sourceType==='opportunity')t.done=true;}
 return o;
}
