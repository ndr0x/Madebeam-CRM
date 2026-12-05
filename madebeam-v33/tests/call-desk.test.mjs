import test from 'node:test';import assert from 'node:assert/strict';
import {callDesk,deferReview} from '../src/call-desk.mjs';
import {fixture,enrollOne,day} from './fixtures.mjs';
import {act,cadenceBoard,classifyBuyer} from '../src/revenue-cadences.mjs';
const now=new Date(day+'T16:00:00Z');
const project=(f,at=now)=>callDesk({...f,cadences:cadenceBoard(f.store,f.core,f.records,{asOf:at.toISOString().slice(0,10)}),now:at});
test('attention projection keeps exact buyer next actions and does not mutate records',()=>{
 const f=fixture(2);enrollOne(f);f.core.tasks.push({id:'other',accountId:'fictional-0',contactId:'buyer-0-other',title:'Other person commitment',type:'Callback',due:day,done:false},{id:'unassigned',accountId:'fictional-0',title:'Unassigned research',due:day,done:false});
 const before=JSON.stringify(f),out=project(f);assert.equal(JSON.stringify(f),before);
 assert.equal(out.nextActions['fictional-0:buyer-0'].type,'call');assert.equal(out.nextActions['fictional-0:buyer-0-other'].id,'other');assert(out.items.find(i=>i.id==='unassigned').identityNeedsReview);
});
test('deferral survives next-morning projection, remains one task, pauses outreach and retries safely',()=>{
 const f=fixture(1),r=enrollOne(f);act(f.store,f.core,f.records,{enrollmentId:r.id,stepToken:r.stepToken,result:'connected',note:'Buyer confirms campaign production discussion',asOf:day});
 const body={accountId:r.accountId,contactId:r.contactId,due:'2026-11-03',eventId:'defer-1'};
 deferReview(f.core,f.store,body,now);assert.equal(deferReview(f.core,f.store,body,now).duplicate,true);
 assert.equal(f.core.tasks.filter(t=>t.id==='cadence:buyer:'+r.id&&!t.done).length,1);assert.equal(r.status,'review');
 const next=project(structuredClone(f),new Date('2026-11-03T16:00:00Z'));assert(next.items.some(t=>t.type==='Qualification'&&t.group==='Today’s commitments'));assert(!next.items.some(t=>t.type==='call'));
 assert.throws(()=>deferReview(f.core,f.store,{...body,due:'2026-11-04'},now),/conflicts/);
});
test('wrong stakeholder or number never disqualifies; missing opportunity actions surface without fabricated dates',()=>{
 for(const result of ['wrong_stakeholder','wrong_number']){const f=fixture(1),r=enrollOne(f);act(f.store,f.core,f.records,{enrollmentId:r.id,stepToken:r.stepToken,result,note:'Verified phone or buyer research required',asOf:day});assert.notEqual(f.core.accounts[0].status,'Disqualified');assert(f.core.tasks.some(t=>t.type==='Research'));}
 const f=fixture(1);f.core.opportunities.push({id:'o1',accountId:'fictional-0',contactId:'buyer-0',stage:'Qualified',next:'',nextDate:''});const out=project(f);assert(out.items.find(i=>i.id==='gap:opportunity:o1'));assert.equal(out.nextActions['fictional-0:buyer-0'],undefined);
});
test('review deferral requires exact buyer evidence and valid date; classification still enforces signals',()=>{
 const f=fixture(1),r=enrollOne(f);assert.throws(()=>deferReview(f.core,f.store,{accountId:r.accountId,contactId:r.contactId,due:day,eventId:'d'},now),/no open/);
 act(f.store,f.core,f.records,{enrollmentId:r.id,stepToken:r.stepToken,result:'connected',note:'Conversation recorded with buyer',asOf:day});
 assert.throws(()=>deferReview(f.core,f.store,{accountId:r.accountId,contactId:r.contactId,due:'2026-02-30',eventId:'d'},now),/date/);
 assert.throws(()=>classifyBuyer(f.store,f.core,{enrollmentId:r.id,decision:'qualified',evidence:'Conversation but unknown authority',signals:{},asOf:day}),/Qualification needs/);
});
test('exact callback instants sort ahead of routine outreach and future callbacks stay upcoming',()=>{
 const f=fixture(1);enrollOne(f);f.core.tasks.push(...['17:00','18:00'].map((h,i)=>({id:'cb'+i,type:'Callback',accountId:'fictional-0',contactId:'buyer-0',due:day,dueAt:day+'T'+h+':00Z',timezone:'America/New_York',done:false})),{id:'future',accountId:'fictional-0',contactId:'buyer-0',type:'Callback',due:'2026-11-05',done:false});
 const out=project(f);assert.deepEqual(out.items.filter(t=>t.type==='Callback').map(t=>t.id),['cb0','cb1','future']);assert.equal(out.items.find(t=>t.id==='future').group,'Upcoming');assert.equal(out.nextActions['fictional-0:buyer-0'].id,'cb0');
});
