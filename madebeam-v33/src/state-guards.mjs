const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
/** Legacy forms can edit records, but cannot forge event-owned commercial/call state. */
export function validateCoreWrite(before,next,cadences){
 for(const key of ['accounts','contacts','callEvents','opportunities','tasks','activations']){
  const rows=next[key]===undefined?[]:next[key];
  if(!Array.isArray(rows)||rows.some(x=>!x||typeof x.id!=='string')||new Set(rows.map(x=>x.id)).size!==rows.length)throw Error('Invalid or duplicate '+key+' records');
 }
 for(const c of next.contacts)if(!next.accounts.some(a=>a.id===c.accountId))throw Error('Person must belong to a saved company');
 for(const a of next.accounts)if(!before.accounts.some(old=>old.id===a.id)&&['Qualified','Activated','Client','Intent review'].includes(a.status))throw Error('New companies start in prospecting; buyer evidence must establish acquisition status');
 for(const key of ['buyerSignals','socialThreads','qualificationEvents'])if(!equal(before[key],next[key]))throw Error('Use the evidence workflow to change '+key);
 if(!equal(before.callEvents,next.callEvents)&&before.callEvents?.length)throw Error('Call history is server-owned; refresh authoritative records');
 if(next.callEvents.length>(before.callEvents||[]).length)throw Error('Log calls through the disposition workflow');
 for(const old of before.opportunities||[]){
  const o=next.opportunities?.find(x=>x.id===old.id);if(!o)throw Error('Opportunity removal requires the record deletion workflow');
  for(const key of ['stage','type','closedAt','paymentEvidence','agreementEvidence','mrrStartDate'])if(!equal(old[key],o[key]))throw Error('Use the pipeline evidence workflow to change '+key);
  if(['Won','Lost'].includes(old.stage)&&!equal(old,o))throw Error('Closed revenue records require an audited correction');
 }
 for(const o of next.opportunities||[]){
  if(!Number.isFinite(o.amount)||o.amount<0)throw Error('Opportunity amount must be a nonnegative number');
  if(!(before.opportunities||[]).some(x=>x.id===o.id)&&(['Won','Lost'].includes(o.stage)||!next.accounts.some(a=>a.id===o.accountId&&['Qualified','Activated'].includes(a.status))))throw Error('New opportunities require qualified buyer demand and an active stage');
 }
 for(const old of before.accounts||[]){
  const a=next.accounts.find(x=>x.id===old.id);if(!a)throw Error('Use the record deletion workflow');
  if(old.suppressed&&!a.suppressed)throw Error('Hard suppression cannot be removed by a record edit');
  if(cadences.enrollments?.some(r=>r.accountId===old.id)&&old.status!==a.status&&!a.suppressed)throw Error('Use the buyer intent workflow to change acquisition status');
 }
 for(const old of before.contacts||[]){const p=next.contacts.find(x=>x.id===old.id);if(p&&old.suppressed&&!p.suppressed)throw Error('Person suppression cannot be cleared by a record edit');}
}
