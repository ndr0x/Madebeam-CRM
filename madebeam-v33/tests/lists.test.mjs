import test from 'node:test';import assert from 'node:assert/strict';
import {fixture} from './fixtures.mjs';import {newListStore,parseListCSV,previewImport,commitImport,createList,updateList,listDetails,sessionFromList,previousOperation,recordOperation} from '../src/lists.mjs';import {syntheticCallingWindows} from './helpers.mjs';
const csv=(headers,rows)=>headers.join(',')+'\r\n'+rows.map(row=>row.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n');
test('CSV handles BOM, CRLF, quoted commas, quotes and multiline text; rejects invalid bounds',()=>{
 const text='\uFEFF'+csv(['company_domain','research_note'],[['agency.co','A, B\n"C"']]);assert.equal(parseListCSV(text)[0].data.research_note,'A, B\n"C"');
 assert.throws(()=>parseListCSV('company_domain,company_domain\na.co,a.co'),/duplicate/);assert.throws(()=>parseListCSV('company_domain\n"unfinished'),/Unclosed/);assert.throws(()=>parseListCSV('company_domain\n'+Array(5001).fill('a.co').join('\n')),/5,000/);assert.throws(()=>parseListCSV('a'.repeat(5*1024*1024+1)),/5 MB/);
});
test('import previews matches/new/ambiguous/invalid without writes and fills blanks only',()=>{
 const f=fixture(1),store=newListStore();f.core.contacts[0].title='Existing title';const before=JSON.stringify(f);
 const text=csv(['company_domain','person_name','work_email','job_title','phone','primary_buyer'],[['fictional-agency-0.co','Different name',f.core.contacts[0].email,'Proposed title','',true],['newagency.co','New Buyer','new@newagency.co','COO','+12025550123',true],['fictional-agency-0.co',f.core.contacts[1].name,'','Founder','',false],['invalidagency.co','Bad row','https://linkedin.com/in/person','','',false],['companyonly.co','','','','',false]]);
 const preview=previewImport(f.core,f.records,text);assert.equal(JSON.stringify(f),before);assert.deepEqual(preview.counts,{Matched:1,New:2,'Needs review':1,Invalid:1,Duplicate:0,Skipped:0});
 const result=commitImport(store,f.core,f.records,{preview:{csv:text},name:'Reviewed import'});assert.equal(store.items[0].members.length,3);assert.equal(f.core.contacts[0].title,'Existing title');assert.equal(f.core.contacts[0].name,'Fictional Buyer 0');assert.equal(result.excluded.length,2);assert.equal(f.core.accounts.find(a=>a.domain==='newagency.co').status,'Prospecting');
 const again=commitImport(store,f.core,f.records,{preview:{csv:text},listId:result.listId});assert.equal(store.items[0].members.length,3);assert.equal(f.core.accounts.length,3);assert.equal(f.core.contacts.length,3);
});
test('explicit review can resolve a name-only candidate while conflicting person/company stays blocked',()=>{
 const f=fixture(2);const text=csv(['company_domain','person_name'],[['fictional-agency-0.co',f.core.contacts[0].name]]);assert.equal(previewImport(f.core,f.records,text).rows[0].group,'Needs review');assert.equal(previewImport(f.core,f.records,text,{1:{personId:f.core.contacts[0].id}}).rows[0].group,'Matched');
 assert.equal(previewImport(f.core,f.records,text,{1:{personId:'buyer-1'}}).rows[0].group,'Needs review');
});
test('library keeps non-callable, commercially active and deleted members, with explicit primary selection',()=>{
 const f=fixture(2),store=newListStore(),l=createList(store,f.core,{name:'Whole list',companyIds:['fictional-1'],personIds:['buyer-0','buyer-0-other']});
 let d=listDetails(l,f.core,f.records,f.ops);assert.equal(d.companyCount,2);assert.equal(d.companies.find(c=>c.accountId==='fictional-0').contactId,null);updateList(store,f.core,{listId:l.id,action:'primary',accountId:'fictional-0',contactId:'buyer-0-other'});assert.equal(listDetails(l,f.core,f.records,f.ops).companies.find(c=>c.accountId==='fictional-0').contactId,'buyer-0-other');
 f.core.contacts=f.core.contacts.filter(p=>p.id!=='buyer-0-other');d=listDetails(l,f.core,f.records,f.ops);assert(d.companies.find(c=>c.accountId==='fictional-0').people.some(p=>p.missing));assert.equal(d.companies.find(c=>c.accountId==='fictional-0').contactId,null);
 updateList(store,f.core,{listId:l.id,action:'archive',value:true});assert.equal(f.core.accounts.length,2);assert.equal(l.members.length,3);
});
test('list session is exact-person snapshot; views and membership cannot change an existing batch',()=>{
 const f=fixture(2),store=newListStore();f.ops.callingWindows=syntheticCallingWindows;f.core.accounts.forEach(a=>{a.country='US';a.state='NY';a.timezone='America/New_York'});
 const l=createList(store,f.core,{name:'List session',personIds:['buyer-0-other','buyer-1']});const now=new Date('2026-11-02T16:00:00Z');const body={listId:l.id,accountIds:['fictional-1','fictional-0']};assert.equal(sessionFromList(store,f.core,f.ops,f.store,f.records,{...body,preview:true},now).ready,2);
 const out=sessionFromList(store,f.core,f.ops,f.store,f.records,body,now);const batch=f.core.batches.find(b=>b.id===out.batchId);assert.deepEqual(batch.entries.map(e=>e.contactId),['buyer-1','buyer-0-other']);assert.equal(batch.sourceListId,l.id);
 updateList(store,f.core,{listId:l.id,action:'remove',memberIds:[l.members[0].id]});assert.equal(batch.entries.length,2);assert.equal(l.members.length,1);
});
test('idempotency rejects altered operation payloads and preserves identical responses',()=>{
 const s=newListStore(),b={eventId:'operation1',name:'A',revision:0};assert.equal(previousOperation(s,b),undefined);recordOperation(s,b,{listId:'l1'});assert.deepEqual(previousOperation(s,{...b,revision:8}),{listId:'l1'});assert.throws(()=>previousOperation(s,{...b,name:'B'}),/conflicts/);
});
test('CSV cross-company identifiers and repeated name-only rows require explicit review',()=>{
 const f=fixture(0);let text=csv(['company_domain','person_name','work_email'],[['first.co','Buyer','buyer@agency.co'],['second.co','Buyer','buyer@agency.co']]);assert.equal(previewImport(f.core,f.records,text).counts['Needs review'],2);
 text=csv(['company_domain','person_name','phone'],[['first.co','Same Name','+12025550100'],['first.co','Same Name','+12025550101']]);assert.equal(previewImport(f.core,f.records,text).counts['Needs review'],2);assert.equal(previewImport(f.core,f.records,text,{1:{personId:'new'},2:{personId:'new'}}).counts.New,2);
});
test('known CRM primary is included explicitly, while deleting it never substitutes another person',()=>{
 const f=fixture(1),s=newListStore();f.core.contactOverride['fictional-0']='buyer-0-other';const l=createList(s,f.core,{name:'Known buyer',companyIds:['fictional-0'],includeKnownBuyers:true});assert(l.members.some(m=>m.contactId==='buyer-0-other'));assert.equal(l.primaries['fictional-0'],'buyer-0-other');
 updateList(s,f.core,{listId:l.id,action:'primary',accountId:'fictional-0',contactId:'buyer-0',includeContact:true});assert.equal(l.members.length,3);assert.equal(l.primaries['fictional-0'],'buyer-0');
 f.core.contacts=f.core.contacts.filter(p=>p.id!=='buyer-0');assert.equal(listDetails(l,f.core,f.records,f.ops).companies[0].contactId,null);
});
