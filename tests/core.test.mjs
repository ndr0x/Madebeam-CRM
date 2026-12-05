import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCSV,csvContacts,toCSV,filterPeople,eligibleContacts,validateBackup,escapeHtml,normalizePeopleDisplay} from '../web/core.js';
import {lastInteraction} from '../web/people.js';
import {createSeed} from '../web/data.js';

test('CSV parser handles BOM, escaped quotes, embedded commas and multiline cells',()=>{
  const rows=parseCSV('\uFEFFName,Company,Note\r\n"Alex, Jr.","Acme ""Labs""","First line\nSecond line"\r\n');
  assert.deepEqual(rows,[['Name','Company','Note'],['Alex, Jr.','Acme "Labs"','First line\nSecond line']]);
  assert.throws(()=>parseCSV('Name\n"Unclosed'),/Unclosed/);
});
test('Import maps first/last-name headers and deduplicates case-insensitive emails',()=>{
  const result=csvContacts(parseCSV('First name,Last name,Email,Phone,Company\nAlex,Morgan,NEW@EXAMPLE.COM,+14155550123,Acme\nOther,Person,new@example.com,,Acme\nDuplicate,Existing,old@example.com,,Acme\nBad,Email,bad email,,Acme'),[{email:'OLD@EXAMPLE.COM'}]);
  assert.equal(result.contacts.length,1);assert.equal(result.contacts[0].name,'Alex Morgan');assert.equal(result.contacts[0].phone,'+14155550123');assert.equal(result.duplicates,2);assert.equal(result.invalid,1);
});
test('CSV export neutralizes spreadsheet formulas and escapes quotes',()=>{
  const out=toCSV([['=HYPERLINK("bad")','+14155550123','a,b','plain']]);
  assert.equal(out,'"\'=HYPERLINK(""bad"")","\'+14155550123","a,b","plain"');
});
test('Contact filtering ANDs categories and ORs choices within each category',()=>{
  const ps=createSeed().people;const rows=filterPeople(ps,{filters:{company:['Layers','Northstar'],status:['Qualified']},query:'sales'});
  assert.ok(rows.length>0);assert.ok(rows.every(p=>['Layers','Northstar'].includes(p.company)&&p.status==='Qualified'&&p.title.toLowerCase().includes('sales')));
  assert.equal(filterPeople(ps,{listId:'l1',tab:'saved'}).length,8);
});
test('Dialing queue excludes DNC, unqualified and missing phone numbers',()=>{
  assert.deepEqual(eligibleContacts([{id:1,phone:'123',status:'New'},{id:2,phone:'123',status:'Do not call'},{id:3,phone:'',status:'New'},{id:4,phone:'123',status:'Unqualified'}]).map(p=>p.id),[1]);
});
test('Backups round-trip and reject malformed values before replacing the workspace',()=>{
  const data=createSeed();assert.equal(validateBackup({schema:1,data}).people.length,36);
  assert.throws(()=>validateBackup({schema:2,data}),/not a Beam/);
  const duplicate=structuredClone(data);duplicate.people.push(duplicate.people[0]);assert.throws(()=>validateBackup({schema:1,data:duplicate}),/duplicate/);
  const bad=structuredClone(data);bad.people[0].notes='broken';assert.throws(()=>validateBackup({schema:1,data:bad}),/contact data/);
  const date=structuredClone(data);date.people[0].createdAt='not-a-date';assert.throws(()=>validateBackup({schema:1,data:date}),/contact data/);
  const deal=structuredClone(data);deal.deals[0].value=-20;assert.throws(()=>validateBackup({schema:1,data:deal}),/deal data/);
});
test('User content is escaped before rendering',()=>{assert.equal(escapeHtml('<img src=x onerror="alert(1)">'), '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');});
test('Saved display preferences normalize unsupported columns and sorting while retaining intentional empty views',()=>{
  assert.deepEqual(normalizePeopleDisplay({columns:['email','bad-column','email','phone'],sort:'injected',asc:false}),{columns:['email','phone'],sort:'name',asc:false});
  assert.equal(normalizePeopleDisplay(null).columns.length,5);
  assert.deepEqual(normalizePeopleDisplay({columns:[],sort:'lastInteraction',asc:true}),{columns:[],sort:'lastInteraction',asc:true});
});
test('Last interaction comes from the contact’s actual notes and call activity',()=>{
  const db=createSeed(),p=db.people[0];db.calls.push({personId:p.id,at:'2026-10-24T14:00:00Z'});db.calls.push({personId:'unrelated',at:'2026-10-25T14:00:00Z'});
  assert.equal(lastInteraction(p,db),'2026-10-24T14:00:00Z');
  assert.equal(lastInteraction(db.people[1],db),'');
});
