import {waitForTestServer,stopTestServer} from './helpers.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import net from 'node:net';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const tmp=mkdtempSync(path.join(os.tmpdir(),'madebeam-cadence-api-'));
const port=await new Promise((resolve,reject)=>{const s=net.createServer();s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>resolve(p))});s.on('error',reject)});
const auth='Basic '+Buffer.from('scenario-user:unpublished-integration-password-2026').toString('base64');
const proc=spawn(process.execPath,['server/server.mjs'],{cwd:root,env:{...process.env,PORT:String(port),CRM_USERNAME:'scenario-user',CRM_PASSWORD:'unpublished-integration-password-2026',CRM_DB_PATH:path.join(tmp,'scenario.sqlite'),TELNYX_API_KEY:'',TELNYX_TELEPHONY_CREDENTIAL_ID:''},stdio:'pipe'});
let stderr='';proc.stderr.on('data',b=>{stderr+=b.toString()});
const req=(path,body)=>fetch(`http://127.0.0.1:${port}`+path,{method:body?'POST':'GET',headers:{Authorization:auth,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined}).then(async r=>({status:r.status,body:await r.json().catch(()=>({}))}));
const put=(path,data,revision)=>fetch(`http://127.0.0.1:${port}`+path,{method:'PUT',headers:{Authorization:auth,'Content-Type':'application/json'},body:JSON.stringify({data,revision})}).then(async r=>({status:r.status,body:await r.json()}));
for(let i=0;i<80;i++){try{if((await req('/api/health')).status===200)break}catch{}await new Promise(r=>setTimeout(r,30))}
const snapshot={accounts:[{id:'a',name:'Atlas Demand',domain:'atlasdemand.com',tier:'A',status:'Prospecting',country:'US',location:'Austin'},{id:'b',name:'Beacon Media',domain:'beaconmedia.io',tier:'B',status:'Prospecting',country:'US',location:'New York'},{id:'c',name:'Cedar Growth',domain:'cedargrowth.co',tier:'C',status:'Prospecting',country:'US',location:'Chicago'}],contacts:[{id:'pA',accountId:'a',name:'Alex COO',email:'alex@atlasdemand.com',phone:'+12025550131'},{id:'pB',accountId:'b',name:'Bea COO',email:'bea@beaconmedia.io',phone:'+12025550132'},{id:'pC',accountId:'c',name:'Chris Founder',email:'chris@cedargrowth.co',phone:'+12025550133'}],activations:[],opportunities:[],tasks:[],batches:[],callEvents:[],contactOverride:{},retryIds:[],notes:{},activity:[]};
const peopleExtra={personFields:{pA:{linkedin:'https://linkedin.com/in/alex-coo'},pB:{linkedin:'https://linkedin.com/in/bea-coo'},pC:{linkedin:'https://linkedin.com/in/chris-founder'}}};
test('cadence API loads, enrolls 3 tiers, advances calls and records commercial stages durably',async()=>{
 let out=await put('/api/workspace/core',snapshot,0);assert.equal(out.status,200,JSON.stringify(out.body));
 out=await put('/api/workspace/records',peopleExtra,0);assert.equal(out.status,200);
 let board=(await req('/api/cadences')).body;assert.equal(board.summary.active,0);
 for(const [accountId,contactId] of [['a','pA'],['b','pB'],['c','pC']]){
  out=await req('/api/cadences/enroll',{revision:board.revision,accountId,contactId,asOf:'2026-10-30'});
  assert.equal(out.status,201,JSON.stringify(out.body));board=(await req('/api/cadences')).body;
 }
 assert.equal(board.summary.active,3);assert.equal(board.all.length,3);
 let batch=await req('/api/cadences/prepare-batch',{revision:board.revision});assert.equal(batch.status,201,JSON.stringify(batch.body));assert.equal(batch.body.count,3);
 const opsAfter=(await req('/api/workspace/ops')).body.data;assert.equal(opsAfter.batchMembership[batch.body.batchId].length,3);
 assert.equal((await req('/api/cadences/prepare-batch',{revision:0})).status,409);
 const aa=board.all.find(x=>x.accountId==='a');assert.equal(aa.channel,'call');
 out=await req('/api/cadences/action',{revision:board.revision,enrollmentId:aa.id,stepToken:aa.stepToken,result:'qualified',note:'COO confirms active need with campaign deadline',asOf:'2026-10-30',eventId:'api-a-qualified'});
 assert.equal(out.status,200,JSON.stringify(out.body));board=(await req('/api/cadences')).body;
 assert.equal(board.summary.engaged,0);assert.equal(board.all.find(x=>x.id===aa.id).status,'review');
 out=await req('/api/cadences/classify',{revision:board.revision,enrollmentId:aa.id,decision:'qualified',due:'2026-11-03',next:'Fictional buyer commitment review',evidence:'COO confirmed active demand and production bottleneck',signals:{decisionMaker:true,productionBottleneck:true},asOf:'2026-10-30',eventId:'api-buyer-classified'});assert.equal(out.status,200,JSON.stringify(out.body));board=(await req('/api/cadences')).body;
 assert.equal(board.summary.engaged,1);assert.equal(board.summary.active,2);
 const after=(await req('/api/workspace/core')).body.data;
 assert.equal(after.tasks.filter(x=>x.sourceType==='cadence').length,1);
 assert.equal(after.callEvents.filter(x=>x.id==='cad:api-a-qualified').length,1);
 out=await req('/api/cadences/action',{revision:board.revision,enrollmentId:aa.id,kind:'commercial',result:'preview_accepted',note:'Buyer accepted 12-Hour Preview',due:'2026-11-03',dueAt:'2026-11-03T12:00:00Z',asOf:'2026-11-02',eventId:'preview-1'});
 assert.equal(out.status,200,JSON.stringify(out.body));
 const overview=(await req('/api/overview')).body;assert.equal(overview.cadences.active,2);assert.ok(overview.workboard.items.some(x=>x.type==='Preview'));
 out=await req('/api/backup');assert.equal(out.status,200);assert.equal(out.body.cadences.data.enrollments.length,3,'cadences present in backup');
 const double=(await req('/api/cadences/action',{revision:board.revision,enrollmentId:aa.id,kind:'commercial',result:'preview_accepted',note:'Duplicate',due:'2026-11-03'}));assert.equal(double.status,409);
});
test('stale edits and demo identities are blocked by server',async()=>{
 const board=(await req('/api/cadences')).body;
 const row=board.all.find(x=>x.accountId==='b');
 const duplicate=await req('/api/cadences/enroll',{revision:board.revision,accountId:'b',contactId:'pB',asOf:'2026-10-30'});assert.equal(duplicate.status,422);
 const missing=await req('/api/cadences/action',{revision:board.revision,enrollmentId:row.id,stepToken:'bad',result:'no_answer',asOf:'2026-10-30'});assert.equal(missing.status,422);
});
test('new assets are served and authenticated',async()=>{
 const r=await fetch(`http://127.0.0.1:${port}/assets/revenue-cadences-v24.js`,{headers:{Authorization:auth}});assert.equal(r.status,200);assert.match(await r.text(),/server-owned tier cadences/);
});
test.after(async()=>{await stopTestServer(proc,tmp);if(stderr)process.stderr.write(stderr.slice(-1500))});
