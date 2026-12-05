import test,{after} from 'node:test';import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';import {mkdtempSync} from 'node:fs';import path from 'node:path';import os from 'node:os';import net from 'node:net';import {once} from 'node:events';
import {fixture} from './fixtures.mjs';import {stopTestServer} from './helpers.mjs';
const root=path.resolve(import.meta.dirname,'..'),tmp=mkdtempSync(path.join(os.tmpdir(),'madebeam-desk-http-')),auth='Basic '+Buffer.from('desk-test:fictional-desk-password-2026').toString('base64');
let port,child;
async function request(url,body,method,authenticated=true){const r=await fetch('http://127.0.0.1:'+port+url,{method:method||(body?'POST':'GET'),headers:{...(authenticated?{Authorization:auth}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});return {status:r.status,body:await r.text().then(text=>{try{return JSON.parse(text)}catch{return text}})};}
async function boot(){port=await new Promise(resolve=>{const s=net.createServer();s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>resolve(p));});});child=spawn(process.execPath,['server/server.mjs'],{cwd:root,env:{...process.env,PORT:String(port),CRM_CONFIG_PATH:path.join(tmp,'no-private-settings'),CRM_DB_PATH:path.join(tmp,'crm.sqlite'),CRM_USERNAME:'desk-test',CRM_PASSWORD:'fictional-desk-password-2026',TELNYX_API_KEY:'',TELNYX_TELEPHONY_CREDENTIAL_ID:'',TELNYX_CALLER_ID:''},stdio:'pipe'});child.stdout.on('data',()=>{});child.stderr.on('data',()=>{});for(let n=0;n<100;n++){try{if((await request('/api/health')).status===200)return;}catch{}await new Promise(r=>setTimeout(r,30));}throw Error('Test server startup failed');}
async function halt(){if(child.exitCode===null){const done=once(child,'exit');child.kill();await done;}}
await boot();after(()=>stopTestServer(child,tmp));
test('HTTP exact-buyer conversation deferral is atomic, revision guarded and durable across restart',async()=>{
 assert.equal((await request('/api/call-desk',null,'GET',false)).status,401);
 const f=fixture(2);assert.equal((await request('/api/workspace/core',{revision:0,data:f.core},'PUT')).status,200);assert.equal((await request('/api/workspace/records',{revision:0,data:f.records},'PUT')).status,200);
 let cad=(await request('/api/cadences')).body;assert.equal((await request('/api/cadences/enroll',{revision:cad.revision,accountId:'fictional-0',contactId:'buyer-0'})).status,201);
 cad=(await request('/api/cadences')).body;const r=cad.all[0],today=new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Casablanca'});
 assert.equal((await request('/api/cadences/action',{enrollmentId:r.id,stepToken:r.stepToken,revision:cad.revision,result:'connected',note:'Fictional buyer confirms production demand for live campaigns',eventId:'conversation-1',asOf:today,touchIntent:'unscheduled'})).status,200);
 let desk=(await request('/api/call-desk')).body;const body={accountId:r.accountId,contactId:r.contactId,due:desk.defaultReviewDate,eventId:'defer-1',revision:desk.revision,coreRevision:desk.coreRevision};
 assert.equal((await request('/api/call-desk/review-deferral',{...body,revision:-1})).status,409);
 assert.equal((await request('/api/call-desk/review-deferral',{...body,contactId:'buyer-0-other'})).status,422);
 assert.equal((await request('/api/call-desk/review-deferral',body)).status,200);
 assert.equal((await request('/api/call-desk/review-deferral',body)).body.duplicate,true);
 const conflict=await request('/api/call-desk/review-deferral',{...body,contactId:'buyer-0-other'});assert.equal(conflict.status,422);
 await halt();await boot();desk=(await request('/api/call-desk')).body;
 const next=desk.nextActions['fictional-0:buyer-0'];assert.equal(next.due,body.due);assert.equal(next.type,'Qualification');assert.equal(desk.nextActions['fictional-0:buyer-0-other'],undefined);
 const core=(await request('/api/workspace/core')).body;assert.equal(core.data.tasks.filter(t=>t.type==='Qualification'&&!t.done).length,1);assert.equal((await request('/api/cadences')).body.all[0].status,'review');
 for(const asset of ['/assets/daily-workspace-v36.js','/assets/daily-workspace-v36.css']){const res=await fetch('http://127.0.0.1:'+port+asset,{headers:{Authorization:auth}});assert.equal(res.status,200);}
});
