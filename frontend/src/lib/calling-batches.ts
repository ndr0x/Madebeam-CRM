import type { Contact, Activity, ContactStatus, Tier } from '../data/demo';

export type CallingBatch = {
 id: string;
 name: string;
 contactIds: string[];
 createdAt: string;
 source?: string;
};
export type ImportRow = {name:string;company:string;role:string;phone:string;email:string;website:string;domain:string;city:string;tier:Tier;linkedin:string;countryCode:string;timeZone:string;line:number};
export type ImportIssue = {line:number;reason:string};
export type ImportPreview = {rows:ImportRow[];issues:ImportIssue[];total:number};

export function seedCallingBatches(contacts:Contact[]):CallingBatch[]{
 const groups = new Map<string,string[]>();
 for(const c of contacts){if(!c.batch)continue;if(!groups.has(c.batch))groups.set(c.batch,[]);groups.get(c.batch)!.push(c.id)}
 return [...groups].map(([name,contactIds],i)=>({id:`legacy-batch-${i+1}`,name,contactIds,createdAt:'2026-11-01T00:00:00.000Z'}));
}
export function membersOfBatch(name:string,batches:CallingBatch[],contacts:Contact[]):Contact[]{
 const batch=batches.find(b=>b.name.toLocaleLowerCase()===name.toLocaleLowerCase());
 if(!batch)return contacts.filter(c=>c.batch===name);
 const ids=new Set(batch.contactIds);
 return contacts.filter(c=>ids.has(c.id));
}
export function uniqueBatchName(name:string,batches:CallingBatch[],excludeId?:string):boolean{
 const key=name.trim().toLocaleLowerCase();return !!key&&!batches.some(b=>b.id!==excludeId&&b.name.trim().toLocaleLowerCase()===key);
}
import { callingIdentity as canonical } from './calling-import.mjs';
export { parseDelimited, IMPORT_FIELDS, prepareCallingImport, suggestCallingImportMapping, validateCallingImportMapping, previewPreparedCallingImport, previewCallingImport } from './calling-import.mjs';
export type { ImportField, ImportMapping, ImportSource } from './calling-import.mjs';

const hasPhone=(number:string)=>number.replace(/\D/g,'').length>=7;
const cleanPhone=(phone:string)=>phone.replace(/[^+\d]/g,'');
const identityKeys=(item:Pick<Contact,'name'|'company'|'email'|'phone'>):string[]=>{
 const company=canonical(item.company),name=canonical(item.name),email=item.email.trim().toLowerCase(),phone=cleanPhone(item.phone);
 // Email is globally unique. Telephone and name matches require the same agency.
 return [...(email?[`e:${email}`]:[]),...(phone?[`p:${company}:${phone}`]:[]),`n:${company}:${name}`];
};
export type ImportPlan={newContacts:Contact[];linkedIds:string[];newCount:number;existingCount:number;duplicateCount:number};
export function planCallingImport(rows:ImportRow[],existing:Contact[],batchName:string,reviewed:boolean,id:()=>string):ImportPlan{
 const index=new Map<string,Contact>(),linkedIds:string[]=[],newContacts:Contact[]=[];let existingCount=0,duplicateCount=0;
 for(const c of existing)for(const key of identityKeys(c)){if(!index.has(key))index.set(key,c)}
 const seen=new Set<string>();
 for(const row of rows){
  const keys=identityKeys(row);
  const strong=keys.filter(k=>!k.startsWith('n:'));
  const exact=strong.map(k=>index.get(k)).find(Boolean);
  const byName=index.get(keys.find(k=>k.startsWith('n:'))||'');
  const match=exact||((!strong.length||byName&&!byName.email.trim()&&!byName.phone.trim())?byName:undefined);
  if(match){if(seen.has(match.id)){duplicateCount++;continue}seen.add(match.id);linkedIds.push(match.id);existingCount++;continue}
  const domain=row.domain;
  const status:ContactStatus=reviewed&&hasPhone(row.phone)?'Ready':'Needs review';
  const contact:Contact={id:id(),name:row.name,company:row.company,role:row.role||'Not set',phone:row.phone,email:row.email,
   domain,website:row.website||domain,city:row.city,tier:row.tier,status,initials:row.name.split(/\s+/).slice(0,2).map(n=>n[0]).join('').toUpperCase(),
   avatar:'',brandColor:'#ECECEC',signal:'',pain:'',lastTouch:'Not contacted',batch:batchName,notes:'',
   linkedin:row.linkedin,countryCode:row.countryCode,timeZone:row.timeZone};
  newContacts.push(contact);linkedIds.push(contact.id);seen.add(contact.id);
  for(const key of keys)index.set(key,contact);
  // A missing website is explicitly unknown, not a synthetic link.
 }
 return {newContacts,linkedIds,newCount:newContacts.length,existingCount,duplicateCount};
}
export function attemptedInBatch(contacts:Contact[],activities:Activity[]):number{
 const ids=new Set(contacts.map(c=>c.id));return new Set(activities.filter(a=>a.type==='call'&&ids.has(a.contactId)).map(a=>a.contactId)).size;
}
export function reviewContactForCalling(contact:Contact):Contact{
 if(!hasPhone(contact.phone))throw new Error('Add a valid phone number before marking this person ready');
 if(contact.status==='Do not call')throw new Error('Do not call cannot be overridden from a batch');
 return {...contact,status:'Ready'};
}
