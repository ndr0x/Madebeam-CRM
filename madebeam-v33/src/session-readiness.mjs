import {callEligibility} from './acquisition-policy.mjs';

export function sessionReadiness({core,records,ops,batchId,contactId,configured=false,callerId='',pending=0,now=new Date()}) {
 const batch=core.batches?.find(b=>b.id===batchId);
 const legacy=!!batch&&!Array.isArray(batch.entries);
 const entries=batch?.entries||[];
 const gateFor=e=>callEligibility(core,core.accounts.find(a=>a.id===e.accountId),core.contacts.find(c=>c.id===e.contactId),records,{now,windows:ops.callingWindows||{},sourceTaskId:batch?.sourceTaskId||''});
 const waiting=entries.filter(e=>e.status==='waiting');
 const gates=waiting.map(e=>({contactId:e.contactId,...gateFor(e)}));
 const selected=waiting.find(e=>e.contactId===contactId);
 const eligibility=selected?gateFor(selected):{eligible:false,reason:'Select a waiting person in this calling list'};
 const blockers=[];
 if(!configured)blockers.push({kind:'provider',message:'Telnyx credentials and caller ID are not configured',action:'settings'});
 if(pending)blockers.push({kind:'recovery',message:'Finish or reconcile the previous call before dialing',action:'recover'});
 if(legacy)blockers.push({kind:'list',message:'This older list has no saved person identities. Rebuild it from Records before dialing.',action:'records'});
 if(!batch||batch.status==='paused'||batch.identityNeedsReview)blockers.push({kind:'list',message:'Choose an active list with verified stakeholders',action:'records'});
 if(!eligibility.eligible)blockers.push({kind:'eligibility',message:eligibility.reason,action:'policy'});
 return {checkedAt:now.toISOString(),batchId,contactId,configured,callerId,pending,eligibility,ready:blockers.length===0,blockers,counts:{identityNeedsReview:legacy,total:legacy?(ops.batchMembership?.[batchId]||[]).length:entries.length,waiting:waiting.length,eligibleNow:gates.filter(g=>g.eligible).length,deferred: gates.filter(g=>!g.eligible).length,notWaiting:entries.length-waiting.length},excluded:gates.filter(g=>!g.eligible).map(g=>({contactId:g.contactId,reason:g.reason}))};
}
