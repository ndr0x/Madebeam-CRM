import crypto from 'node:crypto';
import {enroll as enrollCadence,currentDay} from './revenue-cadences.mjs';
import {suppressionReason} from './acquisition-policy.mjs';

const normalize = value => {
  const text=String(value||'').trim().replace(/[\s().-]/g,'');
  if(/^\+1\d{10}$/.test(text))return text;
  if(/^1\d{10}$/.test(text))return '+'+text;
  if(/^\d{10}$/.test(text))return '+1'+text;
  return null;
};
const forbidden = a => !!(a?.suppressed||['Do not call','Disqualified','Nurture','Client'].includes(a?.status))||/(^|\.)example(?:\.|$)|\.invalid$|\.test$|^demo[-.]/i.test(String(a?.domain||''));
const activeCommercial = (core,id) => (core.opportunities||[]).some(x=>x.accountId===id&&!['Won','Lost'].includes(x.stage));
export const exclusionReason = (core,account,contact,cadences) => {
 if(!contact)return 'No eligible saved stakeholder';
 const suppressed=suppressionReason(core,account,contact);if(suppressed)return suppressed;
 if(forbidden(account))return 'Suppressed or placeholder company';
 if(account.country&&!['US','USA','United States','United States of America'].includes(account.country))return 'Wrong jurisdiction; US agency motion only';
 if(!normalize(contact.phone))return 'Missing or invalid US telephone number';
 if(activeCommercial(core,account.id)||(core.activations||[]).some(x=>x.accountId===account.id&&!['Declined','Completed','Fulfilled'].includes(x.status)))return 'Active commercial opportunity or commitment';
 const row=cadences.enrollments?.find(r=>r.accountId===account.id);
 if(row&&['review','engaged','paused','callback','suppressed','won'].includes(row.status))return 'Buyer conversation, promise or stopped sequence owns the next action';
 if(account.status==='Intent review'||account.status==='In conversation')return 'Buyer intent review pending';
 return '';
};
const safeName = value => String(value||'').trim().slice(0,80);

/** Build an operator-selected list; cadence is supplementary, never an enrollment gate. */
export function compileManualList(core,ops,cadences,records,{companyIds=[],personIds=[],name='',asOf=currentDay()}={}){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(asOf)||Number.isNaN(Date.parse(asOf+'T12:00:00Z')))throw Error('Choose a valid calling date');
 const title=safeName(name);if(!title)throw Error('Enter a list name');
 if(!Array.isArray(companyIds)||!Array.isArray(personIds))throw Error('Invalid record selection');
 if([...companyIds,...personIds].some(id=>typeof id!=='string'||!id||id.length>200))throw Error('Invalid record identity');
 const requested=[...[...new Set(companyIds)].map(id=>({id,type:'company'})),...[...new Set(personIds)].map(id=>({id,type:'person'}))];
 if(!requested.length||requested.length>120)throw Error('Select between 1 and 120 records');
 const entries=[],excluded=[],used=new Set();
 for(const {id,type} of requested){
   let contact=type==='person'?(core.contacts||[]).find(c=>c.id===id):null;
   let account=type==='person'?(core.accounts||[]).find(a=>a.id===contact?.accountId):(core.accounts||[]).find(a=>a.id===id);
   if(!account){excluded.push({id,reason:'Record not found'});continue}
   if(!contact){contact=(core.contacts||[]).filter(c=>c.accountId===account.id)
     .sort((a,b)=>Number(b.id===core.contactOverride?.[account.id])-Number(a.id===core.contactOverride?.[account.id])||Number(/coo|ceo|founder|operations|paid media|client services/i.test(b.role||b.title||''))-Number(/coo|ceo|founder|operations|paid media|client services/i.test(a.role||a.title||'')))
     .find(c=>!exclusionReason(core,account,c,cadences));}
   const reason=exclusionReason(core,account,contact,cadences);
   if(reason){excluded.push({id,reason});continue}
   if(used.has(account.id)){excluded.push({id,reason:'Company already included; one active contact per company'});continue}
   used.add(account.id);entries.push({accountId:account.id,contactId:contact.id});
 }
 if(!entries.length)throw Error('None of the selected records has an eligible US phone number. Check suppression, contact numbers and open opportunities.');
 core.batches??=[];core.contactOverride??={};ops.batchMembership??={};
 const same=core.batches.find(b=>b.name===title&&b.source==='manual-records'&&JSON.stringify(b.entries?.map(e=>[e.accountId,e.contactId]))===JSON.stringify(entries.map(e=>[e.accountId,e.contactId])));
 if(same){ops.activeCadenceBatchId=same.id;return {batchId:same.id,total:entries.length,entries:same.entries,excluded,enrolled:0,enrollmentWarnings:[],reused:true};}
 const id=crypto.randomUUID();
 core.batches.push({id,name:title,description:`${entries.length} operator-selected contacts`,created:asOf,source:'manual-records',status:'active',entries:entries.map(e=>({...e,status:'waiting'}))});
 ops.batchMembership[id]=entries.map(x=>x.accountId);ops.activeCadenceBatchId=id;
 let enrolled=0;const enrollmentWarnings=[];
 for(const e of entries){
   core.contactOverride[e.accountId]=e.contactId;
   const existing=(cadences.enrollments||[]).find(x=>x.accountId===e.accountId);
   if(existing)continue;
   try{enrollCadence(cadences,core,records,{accountId:e.accountId,contactId:e.contactId,asOf});enrolled++;}
   catch(err){enrollmentWarnings.push({accountId:e.accountId,reason:err.message});}
 }
 return {batchId:id,total:entries.length,entries,excluded,enrolled,enrollmentWarnings};
}

export function updateCallingList(core,ops,{batchId,action,contactId,oldContactId,contactIds}={}){
 const b=core.batches?.find(b=>b.id===batchId);if(!b||!Array.isArray(b.entries))throw Error('Saved calling list not found');
 if(action==='pause')b.status='paused';
 else if(action==='resume'){b.status='active';ops.activeCadenceBatchId=b.id;}
 else if(action==='change-person'){
  const entry=b.entries.find(e=>e.contactId===oldContactId&&e.status==='waiting'),p=core.contacts?.find(p=>p.id===contactId);
  if(b.sourceTaskId||!entry||!p||p.accountId!==entry.accountId||p.suppressed||p.phoneInvalid||!normalize(p.phone))throw Error('Choose an eligible saved person at this company; buyer promises keep their original stakeholder');
  entry.contactHistory??=[];entry.contactHistory.push({contactId:entry.contactId,changedAt:new Date().toISOString()});entry.contactId=p.id;
 }
 else if(action==='reorder'){
  if(!Array.isArray(contactIds)||contactIds.length!==b.entries.length||new Set(contactIds).size!==b.entries.length||contactIds.some(id=>!b.entries.some(e=>e.contactId===id)))throw Error('Reorder must preserve the exact saved people');
  b.entries=contactIds.map(id=>b.entries.find(e=>e.contactId===id));
 }else if(['remove','worked','reenter'].includes(action)){
  const entry=b.entries.find(e=>e.contactId===contactId);if(!entry)throw Error('Saved person not in this list');entry.status={remove:'removed',worked:'worked',reenter:'waiting'}[action];
 }else throw Error('Unknown calling list action');
 ops.batchMembership[b.id]=b.entries.filter(e=>e.status!=='removed').map(e=>e.accountId);return b;
}
