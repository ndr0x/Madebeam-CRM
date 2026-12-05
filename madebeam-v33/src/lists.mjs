import {Buffer} from 'node:buffer';
import crypto from 'node:crypto';
import {callEligibility,normalizeUSPhone} from './acquisition-policy.mjs';
import {compileManualList,exclusionReason} from './manual-batches.mjs';

export const templateColumns=['company_id','person_id','company_name','company_domain','company_linkedin_url','country','state','timezone','tier','person_name','job_title','work_email','phone','person_linkedin_url','primary_buyer','research_signal','research_note'];
export const newListStore=()=>({version:1,items:[],folders:[],operations:[]});
export const preparationGuide=`# Madebeam CSV preparation\nUse the supplied headers unchanged. One person per row; repeat company fields for additional people. Company-only rows may leave all person fields empty. Use verified CRM IDs when available. Otherwise supply the company domain and verified work email or person LinkedIn URL for reliable matching. Mark only one primary_buyer=true per company. Use ISO country/state codes and IANA time zones. Leave unknowns blank. Never invent names, contact details, authority, qualification, dates or outcomes. Do not put LinkedIn URLs in email columns. Preserve phone numbers as text. Save UTF-8 CSV with properly quoted commas/newlines. Import is reviewed before commit and fills blank metadata only.\n`;
const id=()=>crypto.randomUUID(),clean=v=>String(v??'').trim(),blank=v=>v==null||v==='';
export const domainKey=value=>clean(value).toLowerCase().replace(/^https?:\/\//,'').replace(/^www\./,'').split(/[/?#]/)[0].replace(/\.$/,'');
const linkedin=(v,person=false)=>{if(!clean(v))return '';try{const u=new URL(v);if(u.protocol!=='https:'||!/(^|\.)linkedin\.com$/i.test(u.hostname)||!(person?/^\/in\/[^/]+\/?$/:/^\/company\/[^/]+\/?$/).test(u.pathname))return null;return 'https://www.linkedin.com'+u.pathname.replace(/\/$/,'').toLowerCase();}catch{return null;}};
const stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
export const operationSignature=body=>crypto.createHash('sha256').update(JSON.stringify(stable({...body,eventId:undefined,revision:undefined,coreRevision:undefined,recordsRevision:undefined}))).digest('hex');
export function previousOperation(store,body){if(typeof body.eventId!=='string'||!body.eventId||body.eventId.length>200)throw Error('A stable operation ID is required');const old=store.operations.find(o=>o.id===body.eventId);if(old&&old.signature!==operationSignature(body))throw Error('Operation ID conflicts with an earlier request');return old?.result;}
export function recordOperation(store,body,result){store.operations.push({id:body.eventId,signature:operationSignature(body),result,at:new Date().toISOString()});return result;}
export function parseListCSV(text){
 if(typeof text!=='string'||Buffer.byteLength(text,'utf8')>5*1024*1024)throw Error('CSV must be no larger than 5 MB');
 text=text.replace(/^\uFEFF/,'');const rows=[];let row=[],field='',quoted=false,closed=false;
 for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'){if(text[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}else field+=c;continue;}
  if(c==='"'){if(field||closed)throw Error('Malformed CSV quoting');quoted=true;continue;}
  if(c===','||c==='\n'||c==='\r'){row.push(field);field='';closed=false;if(c!==','){if(c==='\r'&&text[i+1]==='\n')i++;if(row.some(v=>clean(v)))rows.push(row);row=[];if(rows.length>5001)throw Error('CSV exceeds 5,000 data rows');}continue;}
  if(closed&&!/\s/.test(c))throw Error('Unexpected text after quoted CSV field');if(!closed)field+=c;
 }
 if(quoted)throw Error('Unclosed quoted CSV field');row.push(field);if(row.some(v=>clean(v)))rows.push(row);
 if(rows.length<2)throw Error('CSV needs headers and at least one data row');if(rows.length>5001)throw Error('CSV exceeds 5,000 data rows');
 const headers=rows.shift().map(v=>clean(v).toLowerCase());if(new Set(headers).size!==headers.length||headers.some(h=>!templateColumns.includes(h)))throw Error('Use the downloaded template headers; duplicate or unknown headers found');
 if(!headers.includes('company_id')&&!headers.includes('company_domain'))throw Error('Include company_id or company_domain');
 return rows.map((r,i)=>{if(r.length!==headers.length)throw Error('Column count mismatch on data row '+(i+1));return {row:i+1,data:Object.fromEntries(headers.map((h,j)=>[h,clean(r[j])]))};});
}
function normalized(data){const d=Object.fromEntries(templateColumns.map(k=>[k,clean(data[k])]));d.company_domain=domainKey(d.company_domain);d.work_email=d.work_email.toLowerCase();d.country=d.country.toUpperCase();d.state=d.state.toUpperCase();d.tier=d.tier.toUpperCase();return d;}
function validate(d){const errors=[];
 if(d.company_domain&&!/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/.test(d.company_domain))errors.push('Invalid company domain');
 if(d.work_email&&!/^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(d.work_email))errors.push('Invalid work email');
 if(linkedin(d.person_linkedin_url,true)===null)errors.push('Invalid person LinkedIn URL');if(linkedin(d.company_linkedin_url)===null)errors.push('Invalid company LinkedIn URL');
 if(d.timezone)try{new Intl.DateTimeFormat('en-US',{timeZone:d.timezone}).format();}catch{errors.push('Invalid IANA time zone');}
 if(d.tier&&!['A','B','C'].includes(d.tier))errors.push('Tier must be A, B or C');
 if(d.primary_buyer&&!/^(true|false|yes|no|1|0)$/i.test(d.primary_buyer))errors.push('primary_buyer must be true or false');
 if(d.country&&!/^[A-Z]{2}$/.test(d.country))errors.push('Use a two-letter country code');
 if(d.phone){const us=['','US'].includes(d.country),p=us?normalizeUSPhone(d.phone):d.phone.replace(/[\s().-]/g,'');if(!p||!/^\+[1-9]\d{7,14}$/.test(p))errors.push('Invalid telephone number');else d.phone=p;}
 if(!d.person_name&&!d.person_id&&[d.job_title,d.work_email,d.phone,d.person_linkedin_url].some(Boolean))errors.push('Person fields need a name or person_id');
 return errors;
}
function matchRow(core,records,data,choice={}){
 const d=normalized(data),errors=validate(d);if(errors.length)return {data:d,group:'Invalid',reasons:errors};
 let company=null,person=null;const reasons=[],companyCandidates=core.accounts.filter(a=>d.company_domain&&domainKey(a.domain)===d.company_domain);
 if(choice.skip)return {data:d,group:'Skipped',reasons:['Excluded by operator']};
 const cid=choice.companyId||d.company_id;if(cid&&cid!=='new'){company=core.accounts.find(a=>a.id===cid);if(!company)reasons.push('Company ID not found');else if(d.company_domain&&domainKey(company.domain)!==d.company_domain&&!choice.companyId)reasons.push('Company ID and domain disagree');}
 else if(companyCandidates.length===1)company=companyCandidates[0];else if(companyCandidates.length>1)reasons.push('Multiple companies match this domain');
 if(choice.companyId==='new'&&companyCandidates.length)reasons.push('Domain already belongs to an existing company');
 if(!company&&!d.company_domain)reasons.push('A company domain is required to create a company');
 const personRows=core.contacts,personCandidates=new Map();
 for(const p of personRows)if((d.work_email&&clean(p.email).toLowerCase()===d.work_email)||(d.person_linkedin_url&&linkedin(records.personFields?.[p.id]?.linkedin,true)===linkedin(d.person_linkedin_url,true)))personCandidates.set(p.id,p);
 const pid=choice.personId||d.person_id;
 if(pid&&pid!=='new'){person=personRows.find(p=>p.id===pid);if(!person)reasons.push('Person ID not found');if(person&&!choice.personId&&[...personCandidates.keys()].some(id=>id!==person.id))reasons.push('Person identifiers disagree');}
 else if(personCandidates.size===1)person=[...personCandidates.values()][0];else if(personCandidates.size>1)reasons.push('Multiple people match the identifiers');
 if(choice.personId==='new'&&personCandidates.size)reasons.push('Email or LinkedIn already belongs to a CRM person');
 if(person&&(!company||person.accountId!==company.id))reasons.push('Person belongs to a different company');
 const candidates=company?personRows.filter(p=>p.accountId===company.id&&((d.person_name&&p.name.toLowerCase()===d.person_name.toLowerCase())||(d.phone&&normalizeUSPhone(p.phone)===normalizeUSPhone(d.phone)))):[];
 if(!person&&!choice.personId&&candidates.length)reasons.push('Name or phone match needs operator confirmation');
 if(!person&&(d.person_id||d.person_name)&&!d.person_name)reasons.push('A name is required to create a person');
 const companyRef=company?.id||'new-company:'+d.company_domain,personRef=person?.id||(d.person_name?'new-person:'+companyRef+':'+(d.work_email||linkedin(d.person_linkedin_url,true)||d.person_name.toLowerCase()+'|'+d.phone):null);
 const differences=[];for(const [label,old,value]of [['Company domain',company?.domain,d.company_domain],['Country',company?.country,d.country],['State',company?.state,d.state],['Time zone',company?.timezone||records.companyFields?.[company?.id]?.timezone,d.timezone],['Tier',company?.tier,d.tier],['Company LinkedIn',records.companyFields?.[company?.id]?.linkedin,linkedin(d.company_linkedin_url)],['Person LinkedIn',records.personFields?.[person?.id]?.linkedin,linkedin(d.person_linkedin_url,true)],['Research signal',company?.signal,d.research_signal],['Research note',records.companyFields?.[company?.id]?.researchNote,d.research_note],['Person name',person?.name,d.person_name],['Company name',company?.name,d.company_name],['Email',person?.email,d.work_email],['Phone',person?.phone,d.phone],['Job title',person?.title||person?.role,d.job_title]])if(!blank(old)&&value&&clean(old)!==value)differences.push({field:label,existing:old,incoming:value});
 return {data:d,companyRef,personRef,companyId:company?.id||null,personId:person?.id||null,candidates:candidates.map(p=>({id:p.id,name:p.name})),companyCandidates:companyCandidates.map(a=>({id:a.id,name:a.name})),group:reasons.length?'Needs review':(!company||(personRef&&!person))?'New':'Matched',reasons,differences};
}
export function previewImport(core,records,text,choices={}){
 const parsed=parseListCSV(text),seen=new Set(),rows=parsed.map(({row,data})=>{const matched=matchRow(core,records,data,choices[row]||{}),key=JSON.stringify(matched.data);if(seen.has(key)&&matched.group!=='Invalid')return {...matched,row,group:'Duplicate',reasons:['Duplicate CSV row']};seen.add(key);return {...matched,row};});
 const identities=new Map(),names=new Map();for(const r of rows)if(['Matched','New'].includes(r.group)&&r.personRef){for(const key of [r.data.work_email,linkedin(r.data.person_linkedin_url,true)].filter(Boolean)){const list=identities.get(key)||[];list.push(r);identities.set(key,list);}if(!r.data.work_email&&!r.data.person_linkedin_url&&!r.personId){const key=r.companyRef+'|'+r.data.person_name.toLowerCase(),list=names.get(key)||[];list.push(r);names.set(key,list);}}
 for(const group of identities.values())if(new Set(group.map(r=>r.companyRef)).size>1)for(const r of group){r.group='Needs review';r.reasons.push('The same person identifier appears under different companies');}
 for(const group of names.values())if(group.length>1)for(const r of group)if(!choices[r.row]?.personId){r.group='Needs review';r.reasons.push('Repeated name-only person rows need an explicit choice or corrected identifier');}
 const primaries=new Map();for(const r of rows)if(['Matched','New'].includes(r.group)&&r.personRef&&/^(true|yes|1)$/i.test(r.data.primary_buyer)){const old=primaries.get(r.companyRef);if(old&&old!==r.personRef){r.group='Needs review';r.reasons.push('More than one primary buyer for this company');}else primaries.set(r.companyRef,r.personRef);}
 return {rows,counts:Object.fromEntries(['Matched','New','Needs review','Invalid','Duplicate','Skipped'].map(g=>[g,rows.filter(r=>r.group===g).length]))};
}
export function findList(store,listId){const list=store.items.find(x=>x.id===listId);if(!list)throw Error('List not found');return list;}
export function addMembers(list,core,pairs){if(list.archived)throw Error('Restore the list before editing');const keys=new Set(list.members.map(m=>m.accountId+'|'+(m.contactId||'')));
 for(const {accountId,contactId=null}of pairs){if(!core.accounts.some(a=>a.id===accountId)||contactId&&!core.contacts.some(p=>p.id===contactId&&p.accountId===accountId))throw Error('Member must reference a saved company and its exact person');const key=accountId+'|'+(contactId||'');if(!keys.has(key)){keys.add(key);list.members.push({id:id(),accountId,contactId,addedAt:new Date().toISOString()});}}
 if(list.members.length>10000)throw Error('A list supports up to 10,000 memberships');list.updatedAt=new Date().toISOString();return list;
}
export function createList(store,core,{name,companyIds=[],personIds=[],folderId=null,includeKnownBuyers=false}){name=clean(name);if(!name||name.length>100)throw Error('Enter a list name of 1–100 characters');if(folderId&&!store.folders.some(f=>f.id===folderId))throw Error('Folder not found');
 const list={id:id(),name,folderId,favorite:false,archived:false,members:[],primaries:{},views:{},createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};
 const pairs=[...companyIds.map(accountId=>({accountId})),...personIds.map(contactId=>({contactId,accountId:core.contacts.find(p=>p.id===contactId)?.accountId}))];
 if(includeKnownBuyers)for(const accountId of companyIds){const people=core.contacts.filter(p=>p.accountId===accountId),person=people.find(p=>p.id===core.contactOverride?.[accountId])||(people.length===1?people[0]:null);if(person){pairs.push({accountId,contactId:person.id});list.primaries[accountId]=person.id;}}
 addMembers(list,core,pairs);store.items.push(list);return list;
}
export function commitImport(store,core,records,{preview,listId,name,choices={}}){
 const result=previewImport(core,records,preview.csv,choices),valid=result.rows.filter(r=>['Matched','New'].includes(r.group));if(!valid.length)throw Error('Resolve at least one valid import row');
 const list=listId?findList(store,listId):createList(store,core,{name}),refs=new Map(),pairs=[];records.companyFields??={};records.personFields??={};
 const fill=(target,key,value)=>{if(value&&blank(target[key]))target[key]=value;};
 for(const r of valid){const d=r.data;let a=core.accounts.find(a=>a.id===r.companyId)||refs.get(r.companyRef);if(!a){a={id:id(),name:d.company_name||d.company_domain,domain:d.company_domain,status:'Prospecting',tier:d.tier||'B',owner:'You',created:new Date().toISOString().slice(0,10),notes:[]};core.accounts.push(a);refs.set(r.companyRef,a);}
  for(const [k,v]of Object.entries({name:d.company_name,domain:d.company_domain,country:d.country,state:d.state,timezone:d.timezone,tier:d.tier,signal:d.research_signal}))fill(a,k,v);
  const extra=records.companyFields[a.id]??={};fill(extra,'linkedin',linkedin(d.company_linkedin_url));fill(extra,'timezone',d.timezone);if(d.research_note&&blank(extra.researchNote)){fill(extra,'researchNote',d.research_note);core.notes??={};core.notes[a.id]??=[];core.notes[a.id].push({id:id(),text:d.research_note,date:new Date().toISOString(),source:'list-csv-research'});}
  let p=r.personRef?(core.contacts.find(p=>p.id===r.personId)||refs.get(r.personRef)):null;
  if(r.personRef&&!p){p={id:id(),accountId:a.id,name:d.person_name,title:d.job_title,phone:d.phone,email:d.work_email,contactStatus:'Not contacted'};core.contacts.push(p);refs.set(r.personRef,p);}
  if(p){for(const [k,v]of Object.entries({name:d.person_name,title:d.job_title,phone:d.phone,email:d.work_email})){
    if(k==='email'&&v&&core.contacts.some(other=>other.id!==p.id&&clean(other.email).toLowerCase()===v))continue;fill(p,k,v);
   }const ex=records.personFields[p.id]??={};const link=linkedin(d.person_linkedin_url,true);if(!core.contacts.some(other=>other.id!==p.id&&link&&linkedin(records.personFields[other.id]?.linkedin,true)===link))fill(ex,'linkedin',link);fill(ex,'timezone',d.timezone);
  }
  pairs.push({accountId:a.id,contactId:p?.id||null});if(p&&/^(true|yes|1)$/i.test(d.primary_buyer)&&!list.primaries[a.id])list.primaries[a.id]=p.id;
 }
 addMembers(list,core,pairs);const report={listId:list.id,counts:result.counts,excluded:result.rows.filter(r=>!['Matched','New'].includes(r.group)).map(r=>({row:r.row,group:r.group,reasons:r.reasons,data:r.data})),differences:valid.filter(r=>r.differences.length).map(r=>({row:r.row,differences:r.differences}))};list.importReports??=[];list.importReports.push({...report,at:new Date().toISOString()});return report;
}
export function listDetails(list,core,records,ops,now=new Date()){
 const companies=[...new Set(list.members.map(m=>m.accountId))].map(accountId=>{
  const members=list.members.filter(m=>m.accountId===accountId&&m.contactId),available=members.filter(m=>core.contacts.some(p=>p.id===m.contactId&&p.accountId===accountId));
  const designated=available.find(m=>m.contactId===list.primaries[accountId]),contactId=designated?.contactId||(!list.primaries[accountId]&&members.length===1&&available.length===1?available[0].contactId:null),account=core.accounts.find(a=>a.id===accountId),person=core.contacts.find(p=>p.id===contactId);
  const gate=account&&contactId?callEligibility(core,account,person,records,{now,windows:ops.callingWindows||{}}):{eligible:false,reason:!account?'Company deleted':list.primaries[accountId]?'Designated primary buyer unavailable':available.length?'Choose a list primary buyer':'No included person with a saved company relationship'};
  return {accountId,contactId,missing:!account,people:members.map(m=>({id:m.contactId,missing:!core.contacts.some(p=>p.id===m.contactId&&p.accountId===accountId)})),readiness:gate};
 });return {...list,companyCount:companies.length,personCount:list.members.filter(m=>m.contactId).length,companies,ready:companies.filter(c=>c.readiness.eligible).length};
}
export function updateList(store,core,body){const list=findList(store,body.listId);if(list.archived&&['add','remove','primary'].includes(body.action))throw Error('Restore the list before editing its members');switch(body.action){
 case 'rename':if(!clean(body.name)||clean(body.name).length>100)throw Error('Enter a list name of 1–100 characters');list.name=clean(body.name);break;
 case 'favorite':list.favorite=!!body.value;break;
 case 'archive':list.archived=!!body.value;break;
 case 'folder':if(body.folderId&&!store.folders.some(f=>f.id===body.folderId))throw Error('Folder not found');list.folderId=body.folderId||null;break;
 case 'duplicate':{const copy=structuredClone(list);Object.assign(copy,{id:id(),name:list.name+' copy',archived:false,createdAt:new Date().toISOString()});store.items.push(copy);return copy;}
 case 'add':addMembers(list,core,body.members||[]);break;
 case 'remove':list.members=list.members.filter(m=>!(body.memberIds||[]).includes(m.id));for(const [a,p]of Object.entries(list.primaries))if(!list.members.some(m=>m.accountId===a&&m.contactId===p))delete list.primaries[a];break;
 case 'primary':if(!list.members.some(m=>m.accountId===body.accountId))throw Error('Company must belong to the list');if(body.includeContact&&body.contactId)addMembers(list,core,[{accountId:body.accountId,contactId:body.contactId}]);if(body.contactId&&!list.members.some(m=>m.accountId===body.accountId&&m.contactId===body.contactId))throw Error('Primary must be an included person');if(body.contactId)list.primaries[body.accountId]=body.contactId;else delete list.primaries[body.accountId];break;
 case 'view':if(!['Companies','People'].includes(body.tab)||JSON.stringify(body.view).length>20000)throw Error('Invalid view');list.views[body.tab]=structuredClone(body.view);break;
 default:throw Error('Unknown list action');}list.updatedAt=new Date().toISOString();return list;
}
export function sessionFromList(store,core,ops,cadences,records,body,now=new Date()){
 const list=findList(store,body.listId);if(list.archived)throw Error('Restore this list before calling');const details=listDetails(list,core,records,ops,now),ids=body.accountIds||details.companies.map(c=>c.accountId);
 if(!Array.isArray(ids)||ids.some(a=>!details.companies.some(c=>c.accountId===a)))throw Error('Choose members of this list');
 const explicit=body.personIds||[];if(!Array.isArray(explicit)||explicit.some(p=>!list.members.some(m=>m.contactId===p)))throw Error('Choose people included in this list');
 const seen=new Set(),chosen=[],unavailable=[],deferred=[],overflow=[];
 for(const aid of ids){if(seen.has(aid))continue;seen.add(aid);let row=details.companies.find(c=>c.accountId===aid);const selected=explicit.filter(p=>list.members.some(m=>m.accountId===aid&&m.contactId===p));if(selected.length===1){const person=core.contacts.find(p=>p.id===selected[0]),account=core.accounts.find(a=>a.id===aid);row={...row,contactId:selected[0],readiness:callEligibility(core,account,person,records,{now,windows:ops.callingWindows||{}})};}else if(selected.length>1&&!selected.includes(row.contactId))row={...row,contactId:null,readiness:{eligible:false,reason:'Multiple selected people: designate one primary buyer for this company'}};
 const account=core.accounts.find(a=>a.id===aid),person=core.contacts.find(p=>p.id===row.contactId),reason=row.readiness.eligible?exclusionReason(core,account,person,cadences):row.readiness.reason;if(reason){(row.contactId&&person?.phone?deferred:unavailable).push({accountId:aid,contactId:row.contactId,reason});continue;}if(chosen.length<120)chosen.push(row.contactId);else overflow.push(aid);}
 if(body.preview)return {ready:chosen.length,deferred,unavailable,overflow};if(!chosen.length)throw Error('No ready contacts in this selection. Review the listed readiness reasons.');
 const result=compileManualList(core,ops,cadences,records,{name:list.name+' · calling session',personIds:chosen});
 const batch=core.batches.find(b=>b.id===result.batchId);batch.sourceListId=list.id;
 return {...result,listId:list.id,deferred,unavailable,overflow};
}
