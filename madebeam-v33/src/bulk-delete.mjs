// Atomic CRM record removal. Immutable telephony audit rows are intentionally not modified.
const array = v => Array.isArray(v) ? v : [];
const object = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};

export function planRecordDeletion(core, ops, records, type, rawIds) {
  if (!['Companies','People'].includes(type)) throw new Error('Choose Companies or People');
  if (!Array.isArray(rawIds) || !rawIds.length || rawIds.length > 500 || rawIds.some(id=>typeof id!=='string' || !id || id.length>150)) throw new Error('Select between 1 and 500 valid records');
  const ids=new Set(rawIds);
  const accounts=array(core.accounts), contacts=array(core.contacts);
  const original=type==='Companies'?accounts:contacts;
  if (ids.size !== rawIds.length || [...ids].some(id=>!original.some(x=>x.id===id))) throw new Error('Selection contains unknown or duplicate records');
  const deletedAccounts=type==='Companies'?ids:new Set();
  const deletedPeople=new Set(type==='People'?[...ids]:contacts.filter(c=>deletedAccounts.has(c.accountId)).map(c=>c.id));
  const dropAccount = id=>deletedAccounts.has(id);
  const dropPerson = id=>deletedPeople.has(id);
  const affected = row => dropAccount(row?.accountId) || dropPerson(row?.contactId);
  const nextCore = structuredClone(core);
  const nextOps = structuredClone(ops);
  const nextRecords = structuredClone(records);
  nextCore.accounts = accounts.filter(a=>!dropAccount(a.id));
  nextCore.contacts = contacts.filter(c=>!dropPerson(c.id));
  for (const key of ['tasks','activations','opportunities','activity','callEvents']) {
    nextCore[key] = array(core[key]).filter(x=>!affected(x));
  }
  nextCore.notes = Object.fromEntries(Object.entries(object(core.notes)).filter(([id])=>!dropAccount(id)));
  nextCore.contactOverride = Object.fromEntries(Object.entries(object(core.contactOverride)).filter(([aid,cid])=>!dropAccount(aid)&&!dropPerson(cid)));
  nextCore.retryIds = array(core.retryIds).filter(id=>!dropAccount(id)&&!dropPerson(id));
  for (const key of ['events','touches']) nextOps[key]=array(ops[key]).filter(x=>!affected(x));
  nextOps.batchMembership = Object.fromEntries(Object.entries(object(ops.batchMembership)).map(([batch,people])=>[batch,array(people).filter(id=>!dropAccount(id))]));
  if (nextOps.activeSession && (dropAccount(nextOps.activeSession.accountId)||dropPerson(nextOps.activeSession.contactId))) nextOps.activeSession=null;
  for (const key of ['companyFields','personFields','links','companyRecords','personRecords']) {
    if (!nextRecords[key]) continue;
    nextRecords[key] = Object.fromEntries(Object.entries(object(nextRecords[key]))
       .filter(([id])=>!(key.startsWith('company')||key==='links'?dropAccount(id):dropPerson(id)))
       .map(([id,v])=>[id,key==='links'?array(v).filter(x=>!dropPerson(x)):v]));
  }
  // The record workspace stores supplementary notes and events by company/person ID.
  for (const key of ['records','companyData','personData']) {
    if (!nextRecords[key]) continue;
    nextRecords[key]=Object.fromEntries(Object.entries(object(nextRecords[key])).filter(([id])=>!dropAccount(id)&&!dropPerson(id)));
  }
  nextRecords.recordData = Object.fromEntries(Object.entries(object(nextRecords.recordData)).filter(([id])=>{
    const [kind,recordId]=id.split(':',2);
    return !((kind==='company'&&dropAccount(recordId))||(kind==='person'&&dropPerson(recordId)));
  }));
  nextRecords.stageEvidence=Object.fromEntries(Object.entries(object(nextRecords.stageEvidence)).filter(([id])=>!dropAccount(id)&&!dropPerson(id)));
  return {
    core:nextCore, ops:nextOps, records:nextRecords,
    removed:{companies:deletedAccounts.size,people:deletedPeople.size,
      tasks:array(core.tasks).length-nextCore.tasks.length,
      opportunities:array(core.opportunities).length-nextCore.opportunities.length,
      activations:array(core.activations).length-nextCore.activations.length}
  };
}
