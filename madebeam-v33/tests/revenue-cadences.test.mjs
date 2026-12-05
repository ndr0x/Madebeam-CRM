import test from 'node:test';
import assert from 'node:assert/strict';
import {CADENCES,newCadenceStore,enroll,act,reconcile,cadenceBoard,recordCommitment,addWorkdays,classifyBuyer} from '../src/revenue-cadences.mjs';
const core=()=>({accounts:[{id:'a',name:'Atlas Demand',domain:'atlasdemand.com',tier:'A',status:'Prospecting',location:'New York'},{id:'b',name:'Beacon Performance',domain:'beaconperf.io',tier:'B',status:'Prospecting',location:'Boston'},{id:'c',name:'Cedar Media',domain:'cedarmedia.co',tier:'C',status:'Prospecting',location:'Austin'}],contacts:[{id:'pa',accountId:'a',name:'Alice COO',phone:'+12025550123',email:'alice@atlasdemand.com'},{id:'pb',accountId:'b',name:'Bob Founder',phone:'+12025550124',email:'bob@beaconperf.io'},{id:'pc',accountId:'c',name:'Chris Ops',phone:'+12025550125',email:'chris@cedarmedia.co'}],opportunities:[],activations:[],tasks:[],callEvents:[]});
const records={personFields:{pa:{linkedin:'https://www.linkedin.com/in/alice-demo'},pb:{linkedin:'https://linkedin.com/in/bob-demo'},pc:{linkedin:'https://linkedin.com/in/chris-demo'}}};
const day='2026-11-02';
test('tier-specific schedules use business days and only one active action per company',()=>{
 const c=core(),s=newCadenceStore();
 const a=enroll(s,c,records,{accountId:'a',contactId:'pa',asOf:day}),b=enroll(s,c,records,{accountId:'b',contactId:'pb',asOf:day}),cc=enroll(s,c,records,{accountId:'c',contactId:'pc',asOf:day});
 assert.deepEqual([a.tier,b.tier,cc.tier],['A','B','C']);assert.equal(cadenceBoard(s,c,records,{asOf:day}).due.length,3);
 assert.deepEqual([CADENCES.A.length,CADENCES.B.length,CADENCES.C.length],[6,4,3]);
 act(s,c,records,{enrollmentId:a.id,stepToken:a.stepToken,result:'no_answer',asOf:day});
 assert.equal(a.nextDate,addWorkdays(day,2));assert.equal(CADENCES.A[a.step].channel,'linkedin');
 assert.equal(s.enrollments.length,3,'do not create extra enrollments');
});
test('repeated completion and duplicate enrollment cannot multiply follow-ups',()=>{
 const c=core(),s=newCadenceStore(),r=enroll(s,c,records,{accountId:'a',contactId:'pa',asOf:day});const token=r.stepToken;
 act(s,c,records,{enrollmentId:r.id,stepToken:token,result:'no_answer',asOf:day,eventId:'once'});
 assert.equal(act(s,c,records,{enrollmentId:r.id,stepToken:token,result:'no_answer',asOf:day,eventId:'once'}).duplicate,true);
 assert.throws(()=>act(s,c,records,{enrollmentId:r.id,stepToken:token,result:'no_answer',asOf:day,eventId:'other'}),/changed/);
 assert.throws(()=>enroll(s,c,records,{accountId:'a',contactId:'pa',asOf:day}),/already/);
});
test('Tier C stays call-led and never creates a cold email or generic social action',()=>{
 const c=core(),s=newCadenceStore(),r=enroll(s,c,records,{accountId:'c',contactId:'pc',asOf:day});
 assert.equal(CADENCES.C[r.step].channel,'call');act(s,c,records,{enrollmentId:r.id,stepToken:r.stepToken,result:'no_answer',asOf:day});
 assert.equal(CADENCES.C[r.step].channel,'call');assert.equal(s.events.filter(e=>e.kind==='touch').length,1);
 act(s,c,records,{enrollmentId:r.id,stepToken:r.stepToken,result:'no_answer',asOf:r.nextDate});assert.equal(CADENCES.C[r.step].channel,'research');
});
test('suppression stops touches, even after refresh/reconcile',()=>{
 const c=core(),s=newCadenceStore(),r=enroll(s,c,records,{accountId:'a',contactId:'pa',asOf:day});
 act(s,c,records,{enrollmentId:r.id,stepToken:r.stepToken,result:'opt_out',note:'Requested no further outreach',asOf:day});
 assert.equal(r.status,'suppressed');assert.equal(c.accounts[0].suppressed,true);assert.equal(cadenceBoard(s,c,records,{asOf:day}).due.length,0);
 assert.throws(()=>act(s,c,records,{enrollmentId:r.id,stepToken:r.stepToken,result:'no_answer',asOf:day}),/not awaiting an outbound action/);
 assert.equal(reconcile(s,c,day),0);
});
test('callback removes general cadence and creates one dated task',()=>{
 const c=core(),s=newCadenceStore(),r=enroll(s,c,records,{accountId:'a',contactId:'pa',asOf:day});
 act(s,c,records,{enrollmentId:r.id,stepToken:r.stepToken,result:'callback',note:'Requested Tuesday afternoon',due:'2026-11-03',asOf:day});
 assert.equal(r.status,'callback');assert.equal(c.tasks.length,1);assert.equal(c.tasks[0].due,'2026-11-03');assert.equal(cadenceBoard(s,c,records,{asOf:'2026-11-03'}).due.length,1);
});
test('qualified buyer pauses outbound, creates next step, then preview pilot retainer path',()=>{
 const c=core(),s=newCadenceStore(),r=enroll(s,c,records,{accountId:'a',contactId:'pa',asOf:day});
 act(s,c,records,{enrollmentId:r.id,stepToken:r.stepToken,result:'qualified',note:'Active production queue, COO owns budget',asOf:day});
 assert.equal(r.status,'review');
 classifyBuyer(s,c,{enrollmentId:r.id,decision:'qualified',evidence:'COO confirmed an active production bottleneck',signals:{decisionMaker:true,productionBottleneck:true},asOf:day});
 assert.equal(r.status,'engaged');assert.equal(c.tasks.length,1);
 recordCommitment(s,c,{enrollmentId:r.id,kind:'preview_accepted',note:'COO accepted preview for live campaign',due:'2026-11-04',asOf:'2026-11-03'});
 assert.equal(c.activations.length,1);
 recordCommitment(s,c,{enrollmentId:r.id,kind:'preview_delivered',note:'Preview delivered to buyer',asOf:'2026-11-04'});
 recordCommitment(s,c,{enrollmentId:r.id,kind:'pilot_started',note:'Buyer requests paid scope',due:'2026-11-06',asOf:'2026-11-05'});
 assert.equal(c.opportunities[0].amount,1200);
 recordCommitment(s,c,{enrollmentId:r.id,kind:'pilot_won',note:'Invoice paid and accepted',paymentEvidence:'Fictional invoice 123 paid',asOf:'2026-11-10'});
 recordCommitment(s,c,{enrollmentId:r.id,kind:'retainer_started',note:'Monthly landing page demand confirmed',due:'2026-11-13',asOf:'2026-11-11'});
 recordCommitment(s,c,{enrollmentId:r.id,kind:'retainer_won',note:'Signed agreement received',agreementEvidence:'Fictional contract 456 signed',mrrStartDate:'2026-11-13',asOf:'2026-11-13'});
 assert.equal(r.status,'won');assert.equal(c.opportunities.filter(o=>o.type==='Retainer'&&o.stage==='Won').length,1);
 assert.equal(cadenceBoard(s,c,records,{asOf:'2026-11-16'}).due.length,0);
});
test('missing channels are skipped; zero workable channels disallows enrollment',()=>{
 const c=core(),s=newCadenceStore();c.contacts[0].phone='';
 const r=enroll(s,c,records,{accountId:'a',contactId:'pa',asOf:day});assert.equal(r.step,1);assert.equal(r.nextDate,addWorkdays(day,2));
 c.contacts[1].phone='';c.contacts[1].email='';records.personFields.pb.linkedin='';
 assert.throws(()=>enroll(s,c,records,{accountId:'b',contactId:'pb',asOf:day}),/No usable channels/);
});
test('existing open opportunity, preview, and demo identities are excluded',()=>{
 const c=core(),s=newCadenceStore();c.opportunities.push({accountId:'a',type:'Pilot',stage:'Discovery'});
 assert.throws(()=>enroll(s,c,records,{accountId:'a',contactId:'pa',asOf:day}),/active buyer/);
 c.accounts[1].domain='demo-8.example';assert.throws(()=>enroll(s,c,records,{accountId:'b',contactId:'pb',asOf:day}),/Demo/);
});
test('reconciliation pauses active enrollment after independent stage changes',()=>{
 const c=core(),s=newCadenceStore(),r=enroll(s,c,records,{accountId:'a',contactId:'pa',asOf:day});c.opportunities.push({accountId:'a',type:'Pilot',stage:'Discovery'});
 assert.equal(reconcile(s,c,day),1);assert.equal(r.status,'paused');assert.equal(reconcile(s,c,day),0);
});
test('buyer outcomes require evidence, money events require upstream opportunity',()=>{
 const c=core(),s=newCadenceStore(),r=enroll(s,c,records,{accountId:'a',contactId:'pa',asOf:day});
 assert.throws(()=>act(s,c,records,{enrollmentId:r.id,stepToken:r.stepToken,result:'qualified',asOf:day}),/supporting evidence/);
 act(s,c,records,{enrollmentId:r.id,stepToken:r.stepToken,result:'qualified',note:'COO said campaigns slipping',asOf:day});
 assert.throws(()=>recordCommitment(s,c,{enrollmentId:r.id,kind:'retainer_won',note:'Won',asOf:day}),/Classify qualified/);
});
test('weekend scheduling never creates weekend default tasks',()=>{
 assert.equal(addWorkdays('2026-10-30',1),'2026-11-02');assert.equal(addWorkdays('2026-10-31',0),'2026-11-02');
});

test('a previously recorded do-not-contact call blocks a new sequence',()=>{
 const c=core(),s=newCadenceStore();c.callEvents.push({id:'dnc',accountId:'a',contactId:'pa',disposition:'Do not call',date:day});
 assert.throws(()=>enroll(s,c,records,{accountId:'a',contactId:'pa',asOf:day}),/suppressed/);
});

test('an actual decision-maker connection pauses cold outreach even before qualification',()=>{
 const c=core(),s=newCadenceStore(),r=enroll(s,c,records,{accountId:'a',contactId:'pa',asOf:day});
 act(s,c,records,{enrollmentId:r.id,stepToken:r.stepToken,result:'connected',note:'COO answered; next step pending',asOf:day});
 assert.equal(r.status,'review');assert.equal(c.tasks.length,1);assert.equal(cadenceBoard(s,c,records,{asOf:day}).due.length,0);
});
test('failed social touch marks data repair, rather than assuming it was performed',()=>{
 const c=core(),s=newCadenceStore(),r=enroll(s,c,records,{accountId:'a',contactId:'pa',asOf:day});
 act(s,c,records,{enrollmentId:r.id,stepToken:r.stepToken,result:'no_answer',asOf:day});act(s,c,records,{enrollmentId:r.id,stepToken:r.stepToken,result:'failed',note:'Profile unavailable',asOf:r.nextDate});
 assert.equal(r.status,'blocked');assert.equal(c.tasks[0].type,'Research');
});
