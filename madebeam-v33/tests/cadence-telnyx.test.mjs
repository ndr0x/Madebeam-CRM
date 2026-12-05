import {waitForTestServer,stopTestServer,syntheticCallingWindows} from './helpers.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import {mkdtempSync,rmSync} from 'node:fs';import os from 'node:os';import path from 'node:path';import net from 'node:net';import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');const tmp=mkdtempSync(path.join(os.tmpdir(),'madebeam-telnyx-cadence-'));
const port=await new Promise((ok,no)=>{const s=net.createServer();s.listen(0,'127.0.0.1',()=>{let x=s.address().port;s.close(()=>ok(x))});s.on('error',no)});
const auth='Basic '+Buffer.from('test:nonproduction-test-password').toString('base64');
const proc=spawn(process.execPath,['server/server.mjs'],{cwd:root,env:{...process.env,PORT:String(port),CRM_USERNAME:'test',CRM_PASSWORD:'nonproduction-test-password',CRM_DB_PATH:path.join(tmp,'test.sqlite'),TELNYX_API_KEY:'fake-not-used-with-carrier',TELNYX_TELEPHONY_CREDENTIAL_ID:'fake-credential',TELNYX_CALLER_ID:'+12025550199'},stdio:'ignore'});
const req=async (path,body,method)=>{const r=await fetch(`http://127.0.0.1:${port}`+path,{method:method|| (body?'POST':'GET'),headers:{Authorization:auth,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});return {status:r.status,body:await r.json()}};
for(let i=0;i<80;i++){try{if((await req('/api/health')).status===200)break}catch{}await new Promise(r=>setTimeout(r,35))}
test('Telnyx disposition advances one due cadence step and produces one reportable call',async()=>{
 const core={accounts:[{id:'test-account',name:'Example Agency',domain:'exampleagency.io',country:'US',state:'NY',timezone:'America/New_York',location:'Boston',tier:'A',status:'Prospecting'}],contacts:[{id:'test-person',accountId:'test-account',name:'Founder',phone:'+12025550120',email:'founder@exampleagency.io'}],activations:[],opportunities:[],tasks:[],batches:[],callEvents:[],contactOverride:{},notes:{},activity:[]};
 assert.equal((await req('/api/workspace/core',{data:core,revision:0},'PUT')).status,200);
 assert.equal((await req('/api/workspace/ops',{data:{touches:[],callingWindows:syntheticCallingWindows},revision:0},'PUT')).status,200);
 let board=(await req('/api/cadences')).body;assert.equal((await req('/api/cadences/enroll',{revision:board.revision,accountId:'test-account',contactId:'test-person',asOf:'2026-10-30'})).status,201);
 board=(await req('/api/cadences')).body;assert.equal(board.all[0].channel,'call');
 const prepared=await req('/api/calls/prepare',{accountId:'test-account',contactId:'test-person',phone:'+12025550120',batchId:'example-batch'});
 assert.equal(prepared.status,201,JSON.stringify(prepared.body));const id=prepared.body.attemptId;
 assert.equal((await req(`/api/calls/${id}/status`,{status:'ended'})).status,200);
 const finish=await req(`/api/calls/${id}/disposition`,{disposition:'No answer',note:'No response',seconds:20});assert.equal(finish.status,200);assert.equal(finish.body.cadenceAdvanced,true);
 board=(await req('/api/cadences')).body;assert.equal(board.all[0].channel,'research');
 const snapshot=(await req('/api/workspace/core')).body.data;assert.equal(snapshot.callEvents.filter(e=>e.telnyxAttemptId===id).length,1);
 const overview=(await req('/api/overview')).body;assert.equal(overview.metrics.dials,1);assert.equal(overview.workboard.items.filter(t=>t.source==='cadence').length,1);
 const backup=(await req('/api/backup')).body;assert.equal(backup.cadences.data.enrollments.length,1);assert.equal(backup.callAttempts.length,1);
});
test.after(async()=>{await stopTestServer(proc,tmp);});
