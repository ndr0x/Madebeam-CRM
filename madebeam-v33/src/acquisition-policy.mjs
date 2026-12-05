/** Scheduling defaults, not evidence of buyer intent or permission to call. */
export const POLICY_VERSION = 2;
export const DEFAULT_POLICIES = Object.freeze({
 A: [{channel:'call',offset:0},{channel:'linkedin',offset:2},{channel:'call',offset:4},{channel:'linkedin',offset:7},{channel:'call',offset:10},{channel:'research',offset:15}],
 B: [{channel:'call',offset:0},{channel:'call',offset:4},{channel:'linkedin',offset:8},{channel:'call',offset:13}],
 C: [{channel:'call',offset:0},{channel:'call',offset:7},{channel:'research',offset:15}],
});
export function validatePolicies(policies) {
 for (const tier of ['A','B','C']) {
  const steps=policies?.[tier];
  if(!Array.isArray(steps)||!steps.length||steps.length>20)throw Error('Each tier needs 1–20 steps');
  if(steps.some((s,i)=>!['call','linkedin','research'].includes(s.channel)||!Number.isInteger(s.offset)||s.offset<0||s.offset>120||(i&&s.offset<=steps[i-1].offset)))throw Error('Use ordered business-day call, LinkedIn or research steps; cold email is disabled');
 }
 return structuredClone(policies);
}
export function normalizeUSPhone(value) {
 const text=String(value||'').replace(/[\s().-]/g,'');
 return /^\+1\d{10}$/.test(text)?text:/^1\d{10}$/.test(text)?'+'+text:/^\d{10}$/.test(text)?'+1'+text:null;
}
export function recordedTimezone(account={},person={},records={}) {
 const p=records.personFields?.[person.id]||{};
 const zone=p.timezone||person.timezone||records.companyFields?.[account.id]?.timezone||account.timezone||account.timeZone||account.tz;
 if(!zone||!/^America\//.test(zone))return null;
 try {new Intl.DateTimeFormat('en-US',{timeZone:zone}).format();return zone;}catch{return null;}
}
export function suppressionReason(core,account,person,channel='call',phone='') {
 if(!account||!person||person.accountId!==account.id)return 'Saved company/person relationship missing';
 if(account.suppressed||['Do not call','Do not contact','Disqualified','Client','Nurture'].includes(account.status))return 'Company outreach is stopped';
 if(person.suppressed||person.suppressedChannels?.includes(channel)||account.suppressedChannels?.includes(channel))return 'Person or channel suppressed';
 if(channel==='call'&&(person.phoneInvalid||person.invalidPhones?.includes(normalizeUSPhone(phone||person.phone))))return 'Invalid telephone number; repair data or choose another stakeholder';
 if((core.callEvents||[]).some(e=>e.disposition==='Do not call'&&(e.accountId===account.id||e.contactId===person.id)))return 'Prior do-not-contact request';
 return '';
}
/** Fail closed without recorded metadata. State-specific policy must be reviewed by the operator. */
export function callEligibility(core,account,person,records={}, {now=new Date(),phone=person?.phone,windows={},sourceTaskId=''}={}) {
 const reason=suppressionReason(core,account,person,'call',phone);
 if(reason)return {eligible:false,reason};
 const country=person.country||account.country;
 if(!['US','USA','United States','United States of America'].includes(country))return {eligible:false,reason:'Record verified US jurisdiction before calling'};
 if(!normalizeUSPhone(phone))return {eligible:false,reason:'A saved US phone number is required'};
 const timezone=recordedTimezone(account,person,records);
 if(!timezone)return {eligible:false,reason:'Record the actual IANA time zone; city names are not calling permission'};
 const requested=core.tasks?.find(t=>t.id===sourceTaskId&&t.accountId===account.id&&t.contactId===person.id&&t.type==='Callback'&&!t.done&&!t.cancelled);
 if(requested&&(!requested.dueAt||!Number.isFinite(Date.parse(requested.dueAt))||Date.parse(requested.dueAt)>now.getTime()))return {eligible:false,reason:requested.dueAt?'Requested callback time has not arrived':'Confirm the exact requested callback time before dialing',timezone};
 if(!requested&&((core.opportunities||[]).some(o=>o.accountId===account.id&&!['Won','Lost'].includes(o.stage))||(core.activations||[]).some(a=>a.accountId===account.id&&!['Fulfilled','Declined','Completed'].includes(a.status))))return {eligible:false,reason:'Commercial commitment owns next action',timezone};
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:timezone,weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now).map(p=>[p.type,p.value]));
 const state=person.state||account.state,window=windows[state];
 if(!state||!window?.reviewedAt||!window?.reviewedBy)return {eligible:false,reason:'Review and configure the calling policy for the recorded US state',timezone};
 const minutes=Number(parts.hour)*60+Number(parts.minute);
 if(!Array.isArray(window.weekdays)||!window.weekdays.includes(parts.weekday)||!Number.isInteger(window.startMinute)||!Number.isInteger(window.endMinute)||window.startMinute<0||window.endMinute>1440||window.startMinute>=window.endMinute||minutes<window.startMinute||minutes>=window.endMinute)return {eligible:false,reason:'Outside configured local calling window',timezone,localTime:`${parts.hour}:${parts.minute}`};
 return {eligible:true,timezone,localTime:`${parts.hour}:${parts.minute}`};
}
