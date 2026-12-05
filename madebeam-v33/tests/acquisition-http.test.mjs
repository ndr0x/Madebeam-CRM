import test,{after} from 'node:test';import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';import {once} from 'node:events';import {mkdtempSync,writeFileSync} from 'node:fs';import path from 'node:path';import os from 'node:os';import net from 'node:net';import crypto from 'node:crypto';
import {fixture} from './fixtures.mjs';import {waitForTestServer,stopTestServer,syntheticCallingWindows} from './helpers.mjs';
const root=path.resolve(import.meta.dirname,'..'),tmp=mkdtempSync(path.join(os.tmpdir(),'madebeam-http-v34-')),dbPath=path.join(tmp,'crm.sqlite');
const {publicKey,privateKey}=crypto.generateKeyPairSync('ed25519');
const auth='Basic '+Buffer.from('fictional-test:fictional-test-password-2026').toString('base64');
let child,port,board,batch,row,attempt,backup;
async function boot(){port=await new Promise(ok=>{const s=net.createServer();s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>ok(p));});});child=spawn(process.execPath,['server/server.mjs'],{cwd:root,env:{...process.env,PORT:String(port),CRM_CONFIG_PATH:path.join(tmp,'not-user-credentials.env'),CRM_USERNAME:'fictional-test',CRM_PASSWORD:'fictional-test-password-2026',CRM_DB_PATH:dbPath,TELNYX_API_KEY:'fake-no-provider-requests',TELNYX_TELEPHONY_CREDENTIAL_ID:'fake-credential',TELNYX_CALLER_ID:'+12025550199',TELNYX_PUBLIC_KEY:publicKey.export({format:'der',type:'spki'}).subarray(-32).toString('base64')},stdio:'pipe'});child.stdout.on('data',()=>{});child.stderr.on('data',()=>{});await waitForTestServer(child,()=>req('/api/health'));}
async function halt(){if(child.exitCode===null&&child.signalCode===null){const done=once(child,'exit');child.kill('SIGTERM');await done;}}
async function req(url,body,method){const r=await fetch('http://127.0.0.1:'+port+url,{method:method||(body?'POST':'GET'),headers:{Authorization:auth,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});return {status:r.status,body:await r.json()};}
async function mutate(url,body){board=(await req('/api/cadences')).body;const c=(await req('/api/workspace/core')).body;return req(url,{...body,revision:board.revision,coreRevision:c.revision});}
async function webhook(data){const raw=JSON.stringify({data}),stamp=String(Math.floor(Date.now()/1000)),sig=crypto.sign(null,Buffer.from(stamp+'|'+raw),privateKey).toString('base64'),r=await fetch('http://127.0.0.1:'+port+'/api/telephony/webhook',{method:'POST',headers:{'Content-Type':'application/json','telnyx-timestamp':stamp,'telnyx-signature-ed25519':sig},body:raw});return {status:r.status,body:await r.json()};}
await boot();
test('HTTP 75 exact selected people persist, reopening same list has no ghost work',async()=>{
 const f=fixture(75);assert.equal((await req('/api/workspace/core',{revision:0,data:f.core},'PUT')).status,200);assert.equal((await req('/api/workspace/records',{revision:0,data:f.records},'PUT')).status,200);assert.equal((await req('/api/workspace/ops',{revision:0,data:{...f.ops,callingWindows:syntheticCallingWindows}},'PUT')).status,200);
 const create=async()=>{const c=(await req('/api/workspace/core')).body,o=(await req('/api/workspace/ops')).body,cd=(await req('/api/cadences')).body;return req('/api/sessions/manual',{coreRevision:c.revision,opsRevision:o.revision,cadenceRevision:cd.revision,name:'Fictional calling day',personIds:f.core.contacts.filter(p=>p.id.endsWith('-other')).map(p=>p.id),asOf:'2026-10-30'});};
 let out=await create();assert.equal(out.status,201,JSON.stringify(out.body));batch=out.body.batchId;assert.equal(out.body.total,75);out=await create();assert.equal(out.status,200);assert.equal(out.body.reused,true);assert.equal((await req('/api/cadences')).body.all.length,75);
});
test('HTTP signed carrier status is durable, out-of-order/duplicate webhook cannot regress or double-count',async()=>{
 let out=await req('/api/calls/prepare',{batchId:batch,accountId:'fictional-0',contactId:'buyer-0-other',phone:'+12025551001'});assert.equal(out.status,201,JSON.stringify(out.body));attempt=out.body.attemptId;
 assert.equal((await req('/api/calls/prepare',{accountId:'fictional-1',contactId:'buyer-1-other',phone:'+12025551003'})).status,409);
 assert.equal((await req('/api/calls/'+attempt+'/status',{status:'dialing',clientCallId:'fictional-browser-call',providerLegId:'fictional-leg-1',providerSessionId:'fictional-session-1'})).status,200);
 const event={id:'fictional-carrier-end',event_type:'call.hangup',occurred_at:new Date().toISOString(),payload:{call_leg_id:'fictional-leg-1'}};
 assert.equal((await webhook(event)).status,200);assert.equal((await webhook(event)).body.duplicate,true);
 assert.equal((await webhook({...event,id:'fictional-late-ring',event_type:'call.ringing'})).status,200);
 const calls=(await req('/api/calls')).body.calls;assert.equal(calls[0].status,'ended');assert.equal(calls[0].disposition,null);assert.equal((await req('/api/calls/active')).body.pendingDispositions.length,1);
});
test('HTTP disposition atomically advances one action, exact person and idempotent retry survive stale revision',async()=>{
 let out=await req('/api/calls/'+attempt+'/disposition',{disposition:'No answer',note:'Fictional unanswered test call',seconds:15});assert.equal(out.status,200,JSON.stringify(out.body));assert.equal(out.body.cadenceAdvanced,true);
 out=await req('/api/calls/'+attempt+'/disposition',{disposition:'No answer',note:'Fictional unanswered test call',seconds:15});assert.equal(out.body.duplicate,true);
 const c=(await req('/api/workspace/core')).body.data;assert.equal(c.callEvents.filter(e=>e.telnyxAttemptId===attempt).length,1);assert.equal(c.accounts[0].status,'Prospecting');assert.equal(c.batches.find(b=>b.id===batch).entries[0].status,'worked');
 board=(await req('/api/cadences')).body;row=board.all.find(r=>r.accountId==='fictional-0');assert.equal(row.contactId,'buyer-0-other');assert.equal(row.channel,'linkedin');
 out=await req('/api/cadences/action',{revision:board.revision,enrollmentId:row.id,stepToken:row.stepToken,result:'sent',note:'Fictional manually performed profile research',eventId:'http-touch-once'});assert.equal(out.status,200);out=await req('/api/cadences/action',{revision:board.revision,enrollmentId:row.id,stepToken:row.stepToken,result:'sent',note:'Fictional manually performed profile research',eventId:'http-touch-once'});assert.equal(out.body.duplicate,true);
});
test('HTTP human LinkedIn conversation pauses old lists; classification creates exactly one qualified opportunity',async()=>{
 let out=await mutate('/api/social/log',{accountId:'fictional-0',contactId:'buyer-0-other',result:'connection_accepted',performed:true,note:'Fictional operator confirmed acceptance',eventId:'http-accept'});assert.equal(out.status,200);assert.equal((await req('/api/pipeline')).body.opportunities.length,0);
 out=await mutate('/api/social/log',{accountId:'fictional-0',contactId:'buyer-0-other',result:'buyer_conversation',performed:true,note:'Fictional COO discussed live campaign production bottleneck',eventId:'http-conversation'});assert.equal(out.status,200);
 out=await req('/api/calls/prepare',{batchId:batch,accountId:'fictional-0',contactId:'buyer-0-other',phone:'+12025551001'});assert.equal(out.status,403);
 const data={enrollmentId:row.id,decision:'qualified',due:'2026-11-03',next:'Fictional buyer commitment review',evidence:'Fictional COO confirmed actual production demand',signals:{decisionMaker:true,productionBottleneck:true},eventId:'http-classified'};
 board=(await req('/api/cadences')).body;out=await req('/api/cadences/classify',{...data,revision:board.revision});assert.equal(out.status,200,JSON.stringify(out.body));out=await req('/api/cadences/classify',{...data,revision:board.revision});assert.equal(out.body.duplicate,true);assert.equal((await req('/api/pipeline')).body.opportunities.length,1);
});
test('HTTP stale/offline tab and broad legacy forms cannot overwrite authoritative buyer state',async()=>{
 const c=(await req('/api/workspace/core')).body;const stale=structuredClone(c.data);stale.accounts[0].status='Prospecting';assert.equal((await req('/api/workspace/core',{revision:c.revision,data:stale},'PUT')).status,422);assert.equal((await req('/api/workspace/core',{revision:0,data:c.data},'PUT')).status,409);
 const bad=await mutate('/api/cadences/action',{enrollmentId:row.id,kind:'commercial',result:'pilot_won',note:'Fictional optimism without payment',eventId:'bad-win'});assert.equal(bad.status,422);
});
test('HTTP preview, paid pilot and signed retainer retain independent tasks/revenue; no duplicate next action',async()=>{
 const now=new Date().toISOString().slice(0,10),future=new Date(Date.now()+86400000).toISOString().slice(0,10);
 for(const [kind,extra]of [['preview_accepted',{due:future,dueAt:future+'T12:00:00Z'}],['preview_delivered',{}],['pilot_started',{due:future}],['pilot_won',{paymentEvidence:'Fictional receipt HTTP-1'}],['retainer_started',{due:future}],['retainer_won',{agreementEvidence:'Fictional signed contract HTTP-1',mrrStartDate:now}]]){
  const out=await mutate('/api/cadences/action',{enrollmentId:row.id,kind:'commercial',result:kind,note:'Fictional buyer attestation for '+kind,eventId:'http-'+kind,...extra});assert.equal(out.status,200,JSON.stringify(out.body));
 }
 const summary=(await req('/api/overview')).body;assert.equal(summary.metrics.pilotRevenue,1200);assert.equal(summary.metrics.activeMRR,5000);const c=(await req('/api/workspace/core')).body.data;assert.equal(c.opportunities.length,2);assert.equal(c.tasks.filter(t=>t.sourceType==='opportunity'&&!t.done).length,0);
 backup=(await req('/api/backup')).body;assert.equal(backup.providerEvents.length,2);assert.equal(backup.cadences.data.events.filter(e=>e.id==='telnyx:'+attempt).length,1);
});
test('HTTP manual record composer outcome uses the same intent-review route and cannot create automatic qualification',async()=>{
 const now=new Date().toISOString(),data={accountId:'fictional-3',contactId:'buyer-3-other',result:'connected',note:'Fictional manually logged COO conversation',eventId:'manual-record-conversation',asOf:now.slice(0,10),occurredAt:now};
 let out=await mutate('/api/calls/manual',data);assert.equal(out.status,200,JSON.stringify(out.body));assert.equal(out.body.status,'review');out=await mutate('/api/calls/manual',data);assert.equal(out.body.duplicate,true);
 const core=(await req('/api/workspace/core')).body.data;assert.equal(core.callEvents.filter(e=>e.id===data.eventId).length,1);assert.equal(core.accounts.find(a=>a.id===data.accountId).status,'Intent review');assert.equal(core.opportunities.filter(o=>o.accountId===data.accountId).length,0);
 backup=(await req('/api/backup')).body;
});
test('HTTP due callback opens an exact-person calling list and its disposition closes the promise once',async()=>{
 const dueAt=new Date(Date.now()-60000).toISOString(),data={accountId:'fictional-2',contactId:'buyer-2-other',result:'callback',note:'Fictional buyer-requested exact callback',eventId:'manual-callback-request',asOf:dueAt.slice(0,10),due:dueAt.slice(0,10),dueAt,timezone:'America/Los_Angeles'};
 assert.equal((await mutate('/api/calls/manual',data)).status,200);
 const c=(await req('/api/workspace/core')).body,o=(await req('/api/workspace/ops')).body,task=c.data.tasks.find(t=>t.sourceEventId===data.eventId);
 const list=await req('/api/sessions/next-action',{taskId:task.id,coreRevision:c.revision,opsRevision:o.revision});assert.equal(list.status,200,JSON.stringify(list.body));
 const prepared=await req('/api/calls/prepare',{batchId:list.body.batchId,accountId:data.accountId,contactId:data.contactId,phone:'+12025551005'});assert.equal(prepared.status,201,JSON.stringify(prepared.body));
 const id=prepared.body.attemptId;await req('/api/calls/'+id+'/status',{status:'ended'});const done=await req('/api/calls/'+id+'/disposition',{disposition:'No answer',note:'Fictional requested callback attempted'});assert.equal(done.status,200,JSON.stringify(done.body));
 const after=(await req('/api/workspace/core')).body.data;assert.equal(after.tasks.find(t=>t.id===task.id).done,true);assert.equal(after.callEvents.filter(e=>e.telnyxAttemptId===id).length,1);backup=(await req('/api/backup')).body;
});
test('HTTP unsent note drafts persist independently and reject stale-tab replacements',async()=>{
 const first=await req('/api/note-drafts',{accountId:'fictional-1',text:'Fictional private note draft, not a performed action',revision:0});assert.equal(first.status,200);
 assert.equal((await req('/api/note-drafts',{accountId:'fictional-1',text:'Stale replacement',revision:0})).status,409);
 backup=(await req('/api/backup')).body;assert.equal(backup.noteDrafts[0].text,'Fictional private note draft, not a performed action');
});
test('HTTP research disqualification requires explicit evidence and never follows a failed call automatically',async()=>{
 const payload={accountId:'fictional-4',decision:'disqualified',evidence:'Fictional research confirms this is a direct brand rather than an agency',eventId:'research-not-icp'};
 let c=(await req('/api/workspace/core')).body;let out=await req('/api/accounts/research-decision',{...payload,coreRevision:c.revision,evidence:''});assert.equal(out.status,422);
 c=(await req('/api/workspace/core')).body;out=await req('/api/accounts/research-decision',{...payload,coreRevision:c.revision});assert.equal(out.status,200,JSON.stringify(out.body));const after=(await req('/api/workspace/core')).body.data;assert.equal(after.accounts.find(a=>a.id==='fictional-4').status,'Disqualified');assert.equal(after.accounts.find(a=>a.id==='fictional-2').status,'Prospecting');backup=(await req('/api/backup')).body;
});
test('HTTP reviewed calling settings update core, record metadata and window policy atomically',async()=>{
 const c=(await req('/api/workspace/core')).body,o=(await req('/api/workspace/ops')).body,r=(await req('/api/workspace/records')).body,data={accountId:'fictional-5',state:'NY',timezone:'America/New_York',startMinute:540,endMinute:1020,reviewedBy:'Fictional QA operator',reference:'Fictional review fixture only',coreRevision:c.revision,opsRevision:o.revision,recordsRevision:r.revision};
 const bad=await req('/api/calling-policy',{...data,state:'ZZ'});assert.equal(bad.status,422);assert.deepEqual((await req('/api/workspace/core')).body.data,c.data);
 const saved=await req('/api/calling-policy',data);assert.equal(saved.status,200,JSON.stringify(saved.body));assert.equal((await req('/api/workspace/core')).body.data.accounts.find(a=>a.id==='fictional-5').timezone,data.timezone);assert.equal((await req('/api/workspace/records')).body.data.companyFields['fictional-5'].timezone,data.timezone);assert.equal((await req('/api/workspace/ops')).body.data.callingWindows.NY.reference,data.reference);backup=(await req('/api/backup')).body;
});
test('HTTP restart returns trustworthy next-morning state; backup/restore round-trip preserves records/history/attachments',async()=>{
 const before=structuredClone(backup);await halt();await boot();const restarted=(await req('/api/backup')).body;assert.deepEqual(restarted.core.data,before.core.data);assert.deepEqual(restarted.cadences.data,before.cadences.data);assert.equal((await req('/api/overview')).body.metrics.activeMRR,5000);
 await halt();const filename=path.join(tmp,'backup.json');writeFileSync(filename,JSON.stringify(before));const restored=spawnSync(process.execPath,['scripts/restore.mjs',filename],{cwd:root,env:{...process.env,CRM_DB_PATH:dbPath},encoding:'utf8'});assert.equal(restored.status,0,restored.stderr);await boot();const after=(await req('/api/backup')).body;assert.deepEqual(after.core.data,before.core.data);assert.deepEqual(after.cadences.data,before.cadences.data);assert.equal(after.providerEvents.length,2);assert.deepEqual(after.noteAttachments,before.noteAttachments);assert.equal(after.noteDrafts[0].text,before.noteDrafts[0].text);assert.ok(after.core.revision>before.core.revision);
});
after(async()=>{await stopTestServer(child,tmp);});

test('HTTP readiness is a read-only, exact-person preflight without credential disclosure',async()=>{
 const before=(await req('/api/workspace/core')).body;
 const result=await req('/api/calls/readiness?batchId=missing&contactId=buyer-0');assert.equal(result.status,200);assert.equal(result.body.ready,false);assert.ok(result.body.blockers.some(b=>b.kind==='eligibility'));assert.ok(!JSON.stringify(result.body).includes('fake-no-provider-requests'));assert.deepEqual((await req('/api/workspace/core')).body,before);
});

test('HTTP future planned outcome is rejected without consuming a cadence step',async()=>{
 const board=(await req('/api/cadences')).body,row=board.all.find(r=>r.status==='active'&&r.due);assert.ok(row);
 const previous=new Date(row.due+'T12:00:00Z');previous.setUTCDate(previous.getUTCDate()-1);
 const before=(await req('/api/workspace/core')).body;
 const result=await req('/api/cadences/action',{revision:board.revision,enrollmentId:row.id,stepToken:row.stepToken,touchIntent:'planned',asOf:previous.toISOString().slice(0,10),result:'no_answer',eventId:'http-future-planned'});
 assert.equal(result.status,422);assert.match(result.body.error,/not due/);const after=(await req('/api/cadences')).body.all.find(r=>r.id===row.id);assert.equal(after.stepToken,row.stepToken);assert.equal(after.due,row.due);assert.deepEqual((await req('/api/workspace/core')).body,before);
});

test('HTTP compiled sessions persist exact per-list person identities for readiness',async()=>{
 const c=(await req('/api/workspace/core')).body,cd=(await req('/api/cadences')).body;
 const result=await req('/api/sessions/compile',{zones:{ET:3,CT:3,PT:3},asOf:'2026-11-30',max:3,coreRevision:c.revision,cadenceRevision:cd.revision});assert.ok([200,201].includes(result.status),JSON.stringify(result.body));assert.ok(result.body.selected.length>0);
 const core=(await req('/api/workspace/core')).body.data,batch=core.batches.find(b=>b.id===result.body.batchId);assert.deepEqual(batch.entries.map(e=>[e.accountId,e.contactId]),result.body.selected.map(e=>[e.accountId,e.contactId]));assert.ok(batch.entries.every(e=>e.status==='waiting'));
});
