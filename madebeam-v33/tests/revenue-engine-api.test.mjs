import {stopTestServer} from './helpers.mjs';
import test,{after} from 'node:test';import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';import {mkdtempSync,rmSync} from 'node:fs';import os from 'node:os';import net from 'node:net';import path from 'node:path';import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const tmp=mkdtempSync(path.join(os.tmpdir(),'madebeam-v25-http-'));
const port=await new Promise(resolve=>{const s=net.createServer();s.listen(0,'127.0.0.1',()=>{const n=s.address().port;s.close(()=>resolve(n))})});
const auth='Basic '+Buffer.from('integration:integration-test-secret-is-long-2026').toString('base64');
const proc=spawn(process.execPath,['server/server.mjs'],{cwd:root,env:{...process.env,PORT:String(port),CRM_USERNAME:'integration',CRM_PASSWORD:'integration-test-secret-is-long-2026',CRM_DB_PATH:path.join(tmp,'db.sqlite')},stdio:'pipe'});
let stderr='';proc.stderr.on('data',b=>stderr+=b.toString());
const call=async(url,method='GET',payload)=>{const r=await fetch('http://127.0.0.1:'+port+url,{method,headers:{Authorization:auth,...(payload?{'Content-Type':'application/json'}:{})},body:payload?JSON.stringify(payload):undefined});return {status:r.status,body:await r.json().catch(()=>({}))}};
for(let i=0;i<90;i++){try{if((await call('/api/health')).status===200)break}catch{}await new Promise(r=>setTimeout(r,30))}
const core={accounts:[],contacts:[],tasks:[],opportunities:[],activations:[],callEvents:[],batches:[],notes:{},activity:[]};for(const [i,z,city] of Array.from({length:6},(_,i)=>[i,['ET','CT','PT'][i%3],['New York','Chicago','Seattle'][i%3]])){core.accounts.push({id:'c'+i,name:'Agency '+i,domain:'agency'+i+'.co',tier:['A','B','C'][i%3],country:'US',location:city,status:'Prospecting'});core.contacts.push({id:'p'+i,accountId:'c'+i,name:'COO '+i,role:'COO',phone:'+1202555'+String(1000+i),email:'coo'+i+'@agency'+i+'.co'})}
const update=async(type,data)=>{const b=(await call('/api/workspace/'+type)).body;return call('/api/workspace/'+type,'PUT',{data,revision:b.revision})};
test('automatic batch compilation, genuine buyer review, classification, kanban move and backup',async()=>{
 assert.equal((await update('core',core)).status,200);
 const a=(await call('/api/workspace/core')).body,cad=(await call('/api/cadences')).body;
 const built=await call('/api/sessions/compile','POST',{zones:{ET:2,CT:2,PT:2},max:120,asOf:'2026-10-30',coreRevision:a.revision,cadenceRevision:cad.revision});assert.equal(built.status,201,JSON.stringify(built.body));assert.equal(built.body.total,6);assert.deepEqual(built.body.shortages,{ET:0,CT:0,PT:0});
 const same=await call('/api/sessions/compile','POST',{zones:{ET:2,CT:2,PT:2},max:120,asOf:'2026-10-30',coreRevision:(await call('/api/workspace/core')).body.revision,cadenceRevision:(await call('/api/cadences')).body.revision});assert.equal(same.status,200);assert.equal(same.body.reused,true);assert.equal((await call('/api/cadences')).body.all.length,6);
 let board=(await call('/api/cadences')).body,row=board.all.find(x=>x.accountId==='c0');
 let r=await call('/api/cadences/action','POST',{revision:board.revision,enrollmentId:row.id,stepToken:row.stepToken,result:'connected',note:'COO confirmed active campaign',asOf:'2026-10-30',eventId:'connect-one'});assert.equal(r.status,200,JSON.stringify(r.body));board=(await call('/api/cadences')).body;row=board.all.find(x=>x.accountId==='c0');assert.equal(row.status,'review');
 r=await call('/api/cadences/classify','POST',{revision:board.revision,enrollmentId:row.id,decision:'qualified',due:'2026-11-03',next:'Fictional buyer commitment review',evidence:'COO confirmed deadline and recurring production problems',signals:{activeCampaign:true,deadline:true,decisionMaker:true,recurringDemand:true},asOf:'2026-10-30',eventId:'class-one'});assert.equal(r.status,200,JSON.stringify(r.body));
 const first=(await call('/api/pipeline')).body,opp=first.opportunities.find(x=>x.accountId==='c0');assert.equal(opp.amount,1200);assert.equal(opp.stage,'Qualified');
 const moved=await call('/api/pipeline/move','POST',{id:opp.id,stage:'Discovery call',next:'Speak with client team',nextDate:'2026-11-03',reason:'Stakeholder meeting requested',asOf:'2026-10-30',revision:first.revision});assert.equal(moved.status,200,JSON.stringify(moved.body));
 const denied=await call('/api/pipeline/move','POST',{id:opp.id,stage:'Won',reason:'',asOf:'2026-10-30',revision:moved.body.revision});assert.equal(denied.status,422);
 const backup=(await call('/api/backup')).body;assert.equal(backup.cadences.data.enrollments.length,6);assert.equal(backup.core.data.opportunities.find(x=>x.id===opp.id).stage,'Discovery call');
});
test('old revisions do not silently overwrite a calling batch',async()=>{const r=await call('/api/sessions/compile','POST',{zones:{ET:1},max:120,asOf:'2026-10-30',coreRevision:0,cadenceRevision:0});assert.equal(r.status,409)});
after(async()=>{await stopTestServer(proc,tmp);});
