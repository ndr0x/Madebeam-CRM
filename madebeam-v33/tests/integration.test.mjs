import {stopTestServer,syntheticCallingWindows} from './helpers.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import net from 'node:net';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const tmp=mkdtempSync(path.join(os.tmpdir(),'madebeam-integration-'));
const port=await new Promise((resolve,reject)=>{const s=net.createServer();s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>resolve(p))});s.on('error',reject)});
const user='owner', pass='integration_test_password_123456';
const auth='Basic '+Buffer.from(user+':'+pass).toString('base64');
const server=spawn(process.execPath,['--disable-warning=ExperimentalWarning','server/server.mjs'],{cwd:root,env:{...process.env,PORT:String(port),CRM_USERNAME:user,CRM_PASSWORD:pass,CRM_DB_PATH:path.join(tmp,'db.sqlite'),TELNYX_API_KEY:'',TELNYX_TELEPHONY_CREDENTIAL_ID:'',TELNYX_CALLER_ID:''},stdio:'ignore'});
for(let i=0;i<70;i++){try{const r=await fetch(`http://127.0.0.1:${port}/api/health`,{headers:{Authorization:auth}});if(r.ok)break;}catch{}await new Promise(r=>setTimeout(r,50));}
const base=`http://127.0.0.1:${port}`;
const request=(route,opts={})=>fetch(base+route,{...opts,headers:{Authorization:auth,...(opts.body?{'Content-Type':'application/json'}:{}),...(opts.headers||{})}});
const core={accounts:[],contacts:[],activations:[],opportunities:[],tasks:[],batches:[],callEvents:[],contactOverride:{},retryIds:[],notes:{},activity:[],batchCursor:{},preferences:{}};
test('authentication and bootstrapping',async()=>{
 const r=await fetch(base+'/');assert.equal(r.status,401);
 const page=await request('/');assert.equal(page.status,200);
 const html=await page.text();assert.match(html,/Madebeam CRM V2\.3/);assert.match(html,/mb-server-bootstrap/);
 const data=JSON.parse(html.match(/<script id="mb-server-bootstrap" type="application\/json">([^<]+)<\/script>/)[1]);
 assert.equal(data.core.data.accounts.length,0);assert.equal(data.telnyxConfigured,false);
});
test('database writes are durable and version-checked',async()=>{
 const a=await request('/api/workspace/core');const before=await a.json();assert.equal(before.revision,0);
 core.accounts.push({id:'a1',name:'Test Agency',domain:'test.example',suppressed:true});
 core.contacts.push({id:'p1',accountId:'a1',name:'Test Person',phone:'+12125551234'});
 const put=await request('/api/workspace/core',{method:'PUT',body:JSON.stringify({data:core,revision:0})});assert.equal(put.status,200);assert.equal((await put.json()).revision,1);
 const same=await request('/api/workspace/core',{method:'PUT',body:JSON.stringify({data:core,revision:0})});assert.equal(same.status,409);
 const fetched=await (await request('/api/workspace/core')).json();assert.equal(fetched.data.accounts[0].name,'Test Agency');
});
test('dashboard and work queue use real persisted records',async()=>{
 const data=structuredClone(core);
 data.activations=[{id:'act001',accountId:'a1',status:'Accepted',type:'Post-Click Preview',evidence:'Accepted preview',date:'2026-10-30',due:'2026-10-31',next:'Deliver preview'}];
 const current=await (await request('/api/workspace/core')).json();
 const put=await request('/api/workspace/core',{method:'PUT',body:JSON.stringify({data,revision:current.revision})});
 assert.equal(put.status,200);
 const after=await (await request('/api/workspace/core')).json();
 assert.equal(after.data.tasks.filter(t=>t.id==='linked:activation:act001').length,1);
 const projection=await (await request('/api/overview')).json();
 assert.equal(projection.workboard.outstanding,1);
 assert.equal(projection.metrics.dials,0);
});
test('telnyx disabled until provisioned and server does not dial',async()=>{
 const cfg=await (await request('/api/telephony/config')).json();assert.equal(cfg.configured,false);
 assert.equal((await request('/api/telephony/token')).status,503);
 const r=await request('/api/calls/prepare',{method:'POST',body:JSON.stringify({accountId:'a1',contactId:'p1',phone:'+12125551234'})});assert.equal(r.status,503);
});
test('cross-origin mutation protection and authenticated unencrypted backup',async()=>{
 const blocked=await request('/api/workspace/ops',{method:'PUT',headers:{Origin:'https://example.net'},body:JSON.stringify({data:{events:[]},revision:0})});assert.equal(blocked.status,403);
 const backup=await request('/api/backup');assert.equal(backup.status,200);
 const b=await backup.json();assert.equal(b.core.data.accounts.length,1);
 const unauth=await fetch(base+'/api/backup');assert.equal(unauth.status,401);
});
test.after(async()=>{await stopTestServer(server,tmp);});

test('configured-call API validates saved numbers, suppressions, and single-call state',async()=>{
 const temp=mkdtempSync(path.join(os.tmpdir(),'madebeam-dial-'));
 const p=await new Promise((resolve,reject)=>{const s=net.createServer();s.listen(0,'127.0.0.1',()=>{const n=s.address().port;s.close(()=>resolve(n))});s.on('error',reject)});
 const proc=spawn(process.execPath,['--disable-warning=ExperimentalWarning','server/server.mjs'],{cwd:root,env:{...process.env,PORT:String(p),CRM_USERNAME:user,CRM_PASSWORD:pass,CRM_DB_PATH:path.join(temp,'dial.sqlite'),TELNYX_API_KEY:'integration-test-secret',TELNYX_TELEPHONY_CREDENTIAL_ID:'example-credential',TELNYX_CALLER_ID:'+12125550999'},stdio:'ignore'});
 const call=async(route,options={})=>fetch(`http://127.0.0.1:${p}${route}`,{...options,headers:{Authorization:auth,...(options.body?{'Content-Type':'application/json'}:{})}});
 try{
  for(let i=0;i<70;i++){try{const r=await call('/api/health');if(r.ok)break;}catch{}await new Promise(r=>setTimeout(r,50));}
  const payload=structuredClone(core);payload.accounts[0].suppressed=false;Object.assign(payload.accounts[0],{domain:'fictionalagency.co',country:'US',state:'NY',timezone:'America/New_York'});await call('/api/workspace/ops',{method:'PUT',body:JSON.stringify({revision:0,data:{touches:[],callingWindows:syntheticCallingWindows}})});
  const save=await call('/api/workspace/core',{method:'PUT',body:JSON.stringify({revision:0,data:payload})});assert.equal(save.status,200);
  let r=await call('/api/calls/prepare',{method:'POST',body:JSON.stringify({accountId:'a1',contactId:'p1',phone:'+12125550000'})});assert.equal(r.status,422,'unknown phone must fail');
  const body={accountId:'a1',contactId:'p1',phone:'+12125551234',batchId:'b1'};
  r=await call('/api/calls/prepare',{method:'POST',body:JSON.stringify(body)});assert.equal(r.status,201);
  const result=await r.json();assert.equal(result.phone,body.phone);assert.ok(result.attemptId);assert.equal(result.caller,'+12125550999');
  r=await call('/api/calls/prepare',{method:'POST',body:JSON.stringify(body)});assert.equal(r.status,409,'second parallel call must fail');
  r=await call(`/api/calls/${result.attemptId}/disposition`,{method:'POST',body:JSON.stringify({disposition:'Do not call',note:'Asked to stop',seconds:4})});assert.equal(r.status,409,'cannot dispose before hangup');
  r=await call(`/api/calls/${result.attemptId}/status`,{method:'POST',body:JSON.stringify({status:'ended'})});assert.equal(r.status,200);
  r=await call(`/api/calls/${result.attemptId}/disposition`,{method:'POST',body:JSON.stringify({disposition:'Do not call',note:'Asked to stop',seconds:4})});assert.equal(r.status,200);
  r=await call('/api/calls/prepare',{method:'POST',body:JSON.stringify(body)});assert.equal(r.status,403,'recorded DNC must suppress subsequent calls');
  const history=await (await call('/api/calls')).json();assert.equal(history.calls.length,1);
  assert.equal(history.calls[0].disposition,'Do not call');
  const exported=await (await call('/api/backup')).json();assert.equal(exported.schema,'madebeam-crm-v2');
  assert.equal(exported.callAttempts.length,1,'backup includes carrier ledger');
  assert.equal((await (await call('/api/calls/active')).json()).calls.length,0);
 }finally{await stopTestServer(proc,temp);}
});
