import assert from 'node:assert/strict';
import fs from 'node:fs';
import {parseDelimited,prepareCallingImport,suggestCallingImportMapping,validateCallingImportMapping,previewPreparedCallingImport,planCallingImport} from '../src/lib/calling-batches.ts';
let checks=0;const test=(label,fn)=>{fn();checks++;};
test('auto-detects columns despite order and different cases',()=>{
 const source=prepareCallingImport('Work Email,Company Name,Contact Full Name,Mobile phone,Job title\nhello@acme.com,Acme,Alex Doe,+1 415 555 0111,COO');
 const map=suggestCallingImportMapping(source);const result=previewPreparedCallingImport(source,map);
 assert.equal(result.rows[0].name,'Alex Doe');assert.equal(result.rows[0].email,'hello@acme.com');assert.equal(result.rows[0].role,'COO');
});
test('unknown headings can be matched manually',()=>{
 const source=prepareCallingImport('Sales territory,Prospect,Organization name,Cell number\nPacific,Jane Doe,Example Agency,+1 416 555 1234');
 const map={name:1,company:2,phone:3};assert.equal(validateCallingImportMapping(source,map).length,0);
 assert.equal(previewPreparedCallingImport(source,map).rows[0].company,'Example Agency');
});
test('repeated mapping to a single source column is rejected',()=>{
 const source=prepareCallingImport('Person,Firm\nAlice,Agency');
 assert.match(validateCallingImportMapping(source,{name:0,company:0}).join(' '),/mapped to both/);
 assert.throws(()=>previewPreparedCallingImport(source,{name:0,company:0}),/mapped to both/);
});
test('required matching validated before import',()=>{
 const source=prepareCallingImport('A,B\nSue,Agency');
 assert.match(validateCallingImportMapping(source,{}).join(' '),/Company/);
 assert.match(validateCallingImportMapping(source,{name:0}).join(' '),/Company/);
 assert.match(validateCallingImportMapping(source,{company:1}).join(' '),/Full name/);
 assert.deepEqual(validateCallingImportMapping(source,{name:0,company:1}),[]);
});
test('split names and remapped data',()=>{
 const source=prepareCallingImport('Org;Last;First;Email\nAcme;Garcia;Ana;ana@acme.com');
 const result=previewPreparedCallingImport(source,{company:0,last:1,first:2,email:3});
 assert.equal(result.rows[0].name,'Ana Garcia');
});
test('header delimiter detection ignores quoted comma',()=>{
 assert.equal(parseDelimited('"Company, Inc.";Person;Phone\nAcme;Jane;5551234567')[1][2],'5551234567');
});
test('auto-detection preserves delimiter priority on ties and respects an explicit separator',()=>{
 const csv='Name,Company;Phone\nJane,Acme;5551234567';
 assert.deepEqual(parseDelimited(csv)[0],['Name','Company;Phone']);
 assert.deepEqual(parseDelimited(csv,';')[0],['Name,Company','Phone']);
 assert.deepEqual(parseDelimited('Name;Company\tPhone')[0],['Name','Company\tPhone']);
 assert.deepEqual(parseDelimited('Name\tCompany')[0],['Name','Company']);
});
test('rejects malformed emails and phone numbers as skipped rows',()=>{
 const source=prepareCallingImport('Name,Company,Email,Phone\nGood,Agency,good@agency.com,+1 415 555 0111\nBad,Agency,broken,,\nWrong,Agency,wrong@agency.com,123');
 const result=previewPreparedCallingImport(source,suggestCallingImportMapping(source));
 assert.equal(result.rows.length,1);assert.equal(result.issues.length,2);
 assert.match(result.issues[0].reason,/email/i);assert.match(result.issues[1].reason,/phone/i);
});
test('preserves line numbers and does not silently assign an invalid tier',()=>{
 const source=prepareCallingImport('Name,Company,Tier\nJane,Acme,D\nMia,Acme,A');
 const result=previewPreparedCallingImport(source,suggestCallingImportMapping(source));
 assert.deepEqual(result.issues.map(x=>x.line),[2]);assert.equal(result.rows[0].line,3);
});
test('excess values beyond mapped headers are flagged',()=>{
 const source=prepareCallingImport('Name,Company\nJane,Acme,extra');
 assert.equal(previewPreparedCallingImport(source,{name:0,company:1}).issues[0].line,2);
});
test('existing contacts matched without replacing data',()=>{
 const source=prepareCallingImport('Person,Organization,Email\nMaya Bennett,Velocity Partners,maya@example.com');
 const rows=previewPreparedCallingImport(source,{name:0,company:1,email:2}).rows;
 const existing=[{id:'c1',name:'Maya Bennett',company:'Velocity Partners',email:'maya@example.com',phone:'',status:'Do not call'}];
 const plan=planCallingImport(rows,existing,'Demo',true,()=>`new`);
 assert.equal(plan.existingCount,1);assert.equal(plan.newContacts.length,0);assert.deepEqual(plan.linkedIds,['c1']);
});
const screen=fs.readFileSync(new URL('../src/screens/CallingBatches.tsx',import.meta.url),'utf8');
const icon=fs.readFileSync(new URL('../src/components/UploadCloudIcon.tsx',import.meta.url),'utf8');
test('mapping UI includes explicit preview and skipped confirmation',()=>{
 for(const expected of ['Match fields','Auto-match','validateCallingImportMapping','acceptSkipped','previewPreparedCallingImport','Skipped','Skip these invalid rows','canImport']){
  assert.ok(screen.toLowerCase().includes(expected.toLowerCase()),`Missing ${expected}`);
 }
});
test('upload cloud uses user-supplied geometry',()=>{assert.ok(icon.includes('M7.39994 16.85H16.4999'));assert.ok(screen.includes('<UploadCloudIcon size={28}/>'));});
console.log(`PASS ${checks} explicit field matching, validation, and upload-icon checks.`);
