import test from 'node:test';
import assert from 'node:assert/strict';
import { planRecordDeletion } from '../src/bulk-delete.mjs';
const start=()=>({
 core:{accounts:[{id:'a',name:'A'},{id:'b',name:'B'}],contacts:[{id:'c1',accountId:'a'},{id:'c2',accountId:'a'},{id:'c3',accountId:'b'}],tasks:[{id:'t1',accountId:'a',contactId:'c1'},{id:'t2',accountId:'a'},{id:'t3',accountId:'b'}],activations:[{id:'act1',accountId:'a'},{id:'act2',accountId:'b'}],opportunities:[{id:'o1',accountId:'a'},{id:'o2',accountId:'b'}],activity:[{accountId:'a'},{accountId:'b'}],callEvents:[{accountId:'a',contactId:'c1'},{accountId:'b',contactId:'c3'}],contactOverride:{a:'c1',b:'c3'},retryIds:['a','c1','b'],notes:{a:['foo'],b:['bar']}},
 ops:{events:[{accountId:'a',contactId:'c1'},{accountId:'b',contactId:'c3'}],touches:[{accountId:'a',contactId:'c1'}],sessions:[],batchMembership:{batch:['a','b']},activeSession:null},
 records:{companyFields:{a:{},b:{}},personFields:{c1:{},c2:{},c3:{}},links:{a:['c1','c3'],b:['c1','c3']},stageEvidence:{a:{},c1:{},b:{}},recordData:{'company:a':{},'person:c1':{},'person:c2':{},'company:b':{}}}
});
test('deleting a single person preserves other people in the same company and retains account opportunity',()=>{
 const data=start();const result=planRecordDeletion(data.core,data.ops,data.records,'People',['c1']);
 assert.deepEqual(result.core.contacts.map(c=>c.id),['c2','c3']);
 assert.equal(result.core.accounts.length,2);
 assert.deepEqual(result.core.tasks.map(t=>t.id),['t2','t3']);
 assert.deepEqual(result.core.opportunities.map(o=>o.id),['o1','o2']);
 assert.equal(result.records.personFields.c1,undefined);
 assert.equal(result.records.recordData['person:c1'],undefined);
 assert.deepEqual(result.records.links.a,['c3']);
 assert.deepEqual(result.core.contactOverride,{b:'c3'});
 assert.equal(data.core.contacts.length,3,'input immutable');
});
test('deleting company cascades its people and commercial data, leaving other company intact',()=>{
 const data=start();const r=planRecordDeletion(data.core,data.ops,data.records,'Companies',['a']);
 assert.deepEqual(r.core.accounts.map(x=>x.id),['b']);
 assert.deepEqual(r.core.contacts.map(x=>x.id),['c3']);
 assert.deepEqual(r.core.tasks.map(x=>x.id),['t3']);
 assert.deepEqual(r.core.opportunities.map(x=>x.id),['o2']);
 assert.deepEqual(r.core.activations.map(x=>x.id),['act2']);
 assert.deepEqual(r.ops.batchMembership.batch,['b']);
 assert.deepEqual(r.records.links.b,['c3']);
 assert.equal(r.records.recordData['company:a'],undefined);
 assert.equal(r.removed.people,2);
});
test('unknown and repeated IDs are rejected without modifying input',()=>{
 const data=start();assert.throws(()=>planRecordDeletion(data.core,data.ops,data.records,'People',['not-real']),/unknown/);
 assert.throws(()=>planRecordDeletion(data.core,data.ops,data.records,'Companies',['a','a']),/duplicate/);
 assert.throws(()=>planRecordDeletion(data.core,data.ops,data.records,'People',[]),/Select/);
 assert.equal(data.core.contacts.length,3);
});
