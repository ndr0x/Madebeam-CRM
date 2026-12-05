import type { Activity } from '../data/demo';

/** No wraparound to already-attempted contacts; returning null marks batch completion. */
export function getNextContactId(eligibleIds:string[],attemptedIds:string[],selectedId:string):string|null{
 if(!eligibleIds.length)return null;
 const cursor=eligibleIds.indexOf(selectedId);
 const ordered=[...eligibleIds.slice(cursor+1),...eligibleIds.slice(0,cursor+1)];
 return ordered.find(id=>!attemptedIds.includes(id)&&id!==selectedId)??null;
}

export function isCompatibleDisposition(id:string,answered:boolean):boolean{
 const unanswered=new Set(['no-answer','voicemail']);
 const requiresAnswer=new Set(['connected','preview','meeting','not-now','not-fit']);
 if(answered&&unanswered.has(id))return false;
 if(!answered&&requiresAnswer.has(id))return false;
 return ['connected','preview','meeting','no-answer','voicemail','gatekeeper','not-now','not-fit','dnc'].includes(id);
}

export function summarizeCallActivity(records:Activity[]){
 const calls=records.filter(a=>a.type==='call');
 const connections=calls.filter(a=>a.connected===true||(a.connected===undefined&&['Connected · Relevant','Preview accepted','Meeting booked'].includes(a.outcome||''))).length;
 const decisionMakers=calls.filter(a=>a.decisionMaker===true||(a.decisionMaker===undefined&&['Connected · Relevant','Preview accepted','Meeting booked'].includes(a.outcome||''))).length;
 const qualifiedAccounts=new Set(calls.filter(a=>a.qualification==='qualified'||(!a.qualification&&['Preview accepted','Meeting booked'].includes(a.outcome||''))).map(a=>a.contactId)).size;
 const activations=calls.filter(a=>a.outcome==='Preview accepted').length;
 return {dials:calls.length,connections,decisionMakers,qualifiedAccounts,activations};
}
