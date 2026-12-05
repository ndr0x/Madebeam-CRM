import test from 'node:test';
import assert from 'node:assert/strict';
import { businessDayDates, synchronizeTasks, buildWorkboard, mergeCallEvents, buildCycleMetrics } from '../src/operations.mjs';

const now=new Date('2026-10-30T12:00:00Z');
const core=()=>({accounts:[{id:'a',name:'Test agency'}],contacts:[],callEvents:[],tasks:[],
 activations:[],opportunities:[]});

test('22 working days exclude weekends and preserve cycle bounds',()=>{
 const dates=businessDayDates(22,now);
 assert.equal(dates.length,22);
 assert.equal(dates.at(-1),'2026-10-30');
 assert.ok(!dates.some(d=>[0,6].includes(new Date(d+'T12:00:00Z').getUTCDay())));
});

test('activation and opportunity actions become one task each, changes update without duplication',()=>{
 const c=core();
 c.activations=[{id:'act',accountId:'a',type:'Post-Click Preview',status:'Accepted',due:'2026-10-30',next:'Deliver preview',evidence:'Confirmed by buyer'}];
 c.opportunities=[{id:'opp',accountId:'a',type:'Pilot',stage:'Proposal',nextDate:'2026-11-02',next:'Discuss scope'}];
 synchronizeTasks(c);synchronizeTasks(c);
 assert.equal(c.tasks.length,2);
 assert.equal(c.tasks[0].id,'linked:activation:act');
 c.tasks[0].done=true;
 synchronizeTasks(c);assert.equal(c.tasks[0].done,true,'manual completion remains finished');
 c.activations[0].next='Confirm buyer feedback';synchronizeTasks(c);
 assert.equal(c.tasks[0].done,false,'a new buyer commitment reopens changed work');
 c.activations[0].status='Fulfilled';synchronizeTasks(c);
 assert.equal(c.tasks[0].done,true);
 c.opportunities[0].stage='Won';synchronizeTasks(c);
 assert.equal(c.tasks[1].done,true);
});

test('workboard combines tasks and routing touches with overdue priority',()=>{
 const c=core(); c.tasks=[{id:'manual',accountId:'a',title:'Call COO',type:'Callback',due:'2026-10-29',done:false}];
 const ops={touches:[{id:'route1',status:'open',accountId:'a',type:'email',description:'Send details',due:'2026-10-30'},
 {id:'route2',status:'done',accountId:'a',type:'email',description:'Already sent',due:'2026-10-30'}]};
 const work=buildWorkboard(c,ops,now);
 assert.equal(work.outstanding,2);assert.equal(work.overdue,1);assert.equal(work.dueToday,1);
 assert.deepEqual(work.items.map(x=>x.id),['manual','route1']);
});

test('carrier disposition is recovered after browser interruption without double counting',()=>{
 const c=core();
 const row={id:'id1',account_id:'a',contact_id:'p',batch_id:'b1',created_at:'2026-10-30T12:00:00.000Z',disposition:'Callback',note:'Buyer wants Tuesday',follow_up_due:'2026-11-03',qualified:0};
 let calls=mergeCallEvents(c,[row]);assert.equal(calls.length,1);
 c.callEvents=calls;calls=mergeCallEvents(c,[row]);assert.equal(calls.length,1);
 synchronizeTasks(c);assert.equal(c.tasks.length,1);
 assert.equal(c.tasks[0].due,'2026-11-03');
 synchronizeTasks(c);assert.equal(c.tasks.length,1);
});

test('cycle reporting counts actual wins by closed date and unique qualifying accounts',()=>{
 const c=core();
 c.callEvents=[{id:'call1',date:'2026-10-30',accountId:'a',dm:true,qualified:true,disposition:'Decision-maker'}];
 c.opportunities=[{id:'r1',accountId:'a',type:'Retainer',stage:'Won',date:'2026-08-15',closedAt:'2026-10-30'},
 {id:'r2',accountId:'a',type:'Retainer',stage:'Won',date:'2026-10-30',stageChangedAt:'2026-08-30'},
 {id:'p1',accountId:'a',type:'Pilot',stage:'Won',date:'2026-10-20',closedAt:'2026-10-29'}];
 c.buyerSignals={a:{decision:'qualified',sourceEventId:'call1',lastQualifiedAt:'2026-10-30'}};c.opportunities[0].agreementEvidence='Fictional signed contract';c.opportunities[0].mrrStartDate='2026-10-30';c.opportunities[2].paymentEvidence='Fictional pilot receipt';
 const res=buildCycleMetrics(c,[],now);
 assert.equal(res.retainersWon,1);assert.equal(res.paidPilotsWon,1);
 assert.equal(res.decisionMakerConversations,1);assert.equal(res.qualifiedAccounts,1);
});
