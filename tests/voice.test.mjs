import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),h=require('../voice/functions/shared.private.js');
const cfg={ACCOUNT_SID:'AC'+'a'.repeat(32),AUTH_TOKEN:'test-only',API_KEY_SID:'SK'+'b'.repeat(32),API_KEY_SECRET:'test-only',TWIML_APP_SID:'AP'+'c'.repeat(32),CALLER_ID:'+12025551234',SYNC_SERVICE_SID:'IS'+'d'.repeat(32),BEAM_ACCESS_KEY:'test-only-access-key-'.repeat(3),BEAM_ALLOWED_ORIGINS:'https://crm.example',BEAM_COUNTRIES:'US',BEAM_CALLING_TIMEZONE:'America/New_York',BEAM_CALLING_START:'9',BEAM_CALLING_END:'17',BEAM_LIVE_ENABLED:'true',DOMAIN_NAME:'test-only.twil.io'};
const input={mode:'Power',contacts:[{id:'p-1',phone:'+12025551234',status:'Qualified'}]};
const noon=new Date('2026-10-24T16:00:00Z');
test('Live gateway fails closed without credentials, explicit enable, correct origin and operator key',()=>{
  assert.equal(h.configuration({}).ready,false);assert.equal(h.configuration({...cfg,BEAM_LIVE_ENABLED:'false'}).ready,false);
  const event={accessKey:cfg.BEAM_ACCESS_KEY,request:{headers:{origin:'https://crm.example','content-type':'application/json'}}};
  assert.doesNotThrow(()=>h.authorize(cfg,event));
  assert.throws(()=>h.authorize(cfg,{...event,accessKey:'invalid'}),/invalid/);
  assert.throws(()=>h.authorize(cfg,{...event,request:{headers:{origin:'https://other.example','content-type':'application/json'}}}),/not allowed/);
  assert.throws(()=>h.authorize(cfg,{...event,request:{headers:{origin:'https://crm.example','content-type':'text/plain'}}}),/JSON/);
});
test('Live dialing rejects sample numbers, non-US destinations, DNC, duplicate lines, oversized batches and out-of-window attempts',()=>{
  assert.equal(h.validateBatch(cfg,input,noon)[0].phone,'+12025551234');
  for(const phone of ['+14155550100','+14155550199','911','+442079460018','+14165551234'])assert.throws(()=>h.validateBatch(cfg,{...input,contacts:[{...input.contacts[0],phone}]},noon));
  assert.throws(()=>h.validateBatch(cfg,{...input,contacts:[{...input.contacts[0],status:'Do not call'}]},noon),/suppressed/);
  assert.throws(()=>h.validateBatch(cfg,{mode:'Parallel',contacts:[input.contacts[0],{...input.contacts[0],id:'p-2'}]},noon),/Duplicate phone/);
  assert.throws(()=>h.validateBatch(cfg,{mode:'Power',contacts:[input.contacts[0],{id:'p-2',phone:'+12125551234'}]},noon),/Power accepts/);
  assert.throws(()=>h.validateBatch(cfg,input,new Date('2026-10-24T04:00:00Z')),/Outside/);
});
test('Power and parallel TwiML enforce caller ID, no recording, answer-on-bridge and protected callbacks',()=>{
  const data={id:'a'.repeat(36),identity:'beam_test',parentSid:'CA'+'e'.repeat(32),lines:[{id:'p-1',phone:'+12025551234'},{id:'p-2',phone:'+12125551234'}]};
  const event={From:'client:beam_test',AccountSid:cfg.ACCOUNT_SID,CallSid:data.parentSid};
  const xml=h.voiceTwiml(cfg,data,event);
  assert.equal((xml.match(/<Number /g)||[]).length,2);assert.match(xml,/callerId="\+12025551234"/);assert.match(xml,/answerOnBridge="true"/);assert.match(xml,/record="do-not-record"/);assert.match(xml,/timeLimit="900"/);assert.match(xml,/\/progress\?batchId=/);assert.doesNotMatch(xml,/test-only-access-key/);
  assert.equal((h.voiceTwiml(cfg,{...data,lines:data.lines.slice(0,1)},event).match(/<Number /g)||[]).length,1);
  assert.throws(()=>h.voiceTwiml(cfg,{...data,stopRequested:true},event),/does not belong/);
  assert.throws(()=>h.voiceTwiml(cfg,data,{...event,From:'client:other'}),/does not belong/);
});
test('Out-of-order and duplicate provider events cannot regress a finished line or select a fake winner',()=>{
  const data={parentSid:'CA'+'a'.repeat(32),lines:[{id:'p-1',sequence:-1,status:'pending',duration:0}]};
  const base={ParentCallSid:data.parentSid,CallSid:'CA'+'b'.repeat(32),contactId:'p-1'};
  h.applyProgress(data,{...base,SequenceNumber:'2',CallStatus:'in-progress'});assert.equal(data.winnerId,'p-1');
  h.applyProgress(data,{...base,SequenceNumber:'1',CallStatus:'ringing'});assert.equal(data.lines[0].status,'in-progress');
  h.applyProgress(data,{...base,SequenceNumber:'3',CallStatus:'completed',CallDuration:'12'});
  h.applyProgress(data,{...base,SequenceNumber:'4',CallStatus:'ringing'});assert.equal(data.lines[0].status,'completed');assert.equal(data.lines[0].duration,12);
  assert.throws(()=>h.applyProgress(data,{...base,ParentCallSid:'CA'+'c'.repeat(32),SequenceNumber:5}),/mismatch/);
});
test('Sync revisions are retried on conflict, so simultaneous updates preserve both mutations',async()=>{
  let record={revision:'1',data:{count:0}},tries=0;
  const context={SYNC_SERVICE_SID:'test',getTwilioClient:()=>({sync:{v1:{services:()=>({documents:()=>({fetch:async()=>structuredClone(record),update:async({data,ifMatch})=>{tries++;if(tries===1){record={revision:'2',data:{count:10}};throw {status:412};}assert.equal(ifMatch,'2');record={revision:'3',data};return record;}})})}}})};
  const doc=await h.mutate(context,'test',data=>({count:data.count+1}));assert.equal(doc.data.count,11);assert.equal(tries,2);
});

test('Twilio Function flow claims a batch once, prevents a second parent call, and stores a server-side DNC disposition',async()=>{
  const records=new Map();let counter=0;
  const documents=name=>({fetch:async()=>{if(!records.has(name))throw {status:404};return structuredClone(records.get(name));},update:async({data,ifMatch})=>{const old=records.get(name);if(old.revision!==ifMatch)throw {status:412};const next={data,revision:String(++counter)};records.set(name,next);return structuredClone(next);}});
  documents.create=async({uniqueName,data})=>{if(records.has(uniqueName))throw {status:409};const doc={data,revision:String(++counter)};records.set(uniqueName,doc);return structuredClone(doc);};
  const calls=()=>({update:async()=>({}),fetch:async()=>({status:'completed'})});calls.list=async()=>[];
  const context={...cfg,BEAM_CALLING_START:'0',BEAM_CALLING_END:'24',BEAM_CALLING_TIMEZONE:'UTC',getTwilioClient:()=>({sync:{v1:{services:()=>({documents})}},calls})};
  class Response{constructor(){this.status=200;this.headers={};}appendHeader(k,v){this.headers[k]=v;}setStatusCode(value){this.status=value;}setBody(value){this.body=value;}}
  globalThis.Twilio={Response};globalThis.Runtime={getFunctions:()=>({shared:{path:require.resolve('../voice/functions/shared.private.js')}})};
  const api=require('../voice/functions/api.js').handler,voice=require('../voice/functions/voice.protected.js').handler;
  const invoke=(handler,event)=>new Promise((resolve,reject)=>handler(context,event,(error,response)=>error?reject(error):resolve(response)));
  const envelope={accessKey:cfg.BEAM_ACCESS_KEY,request:{headers:{origin:'https://crm.example','content-type':'application/json'}}};
  const tokenResponse=await invoke(api,{...envelope,op:'token'});assert.equal(tokenResponse.status,200);const token=JSON.parse(Buffer.from(tokenResponse.body.token.split('.')[1],'base64url').toString());assert.equal(token.exp-token.iat,600);assert.equal(token.grants.voice.outgoing.application_sid,cfg.TWIML_APP_SID);
  const prepare=await invoke(api,{...envelope,op:'prepare',identity:tokenResponse.body.identity,...input});assert.equal(prepare.status,200);const batchId=prepare.body.batchId;
  const secondPrepare=await invoke(api,{...envelope,op:'prepare',identity:tokenResponse.body.identity,...input});assert.equal(secondPrepare.status,409);
  const callEvent={batchId,AccountSid:cfg.ACCOUNT_SID,From:'client:'+tokenResponse.body.identity,CallSid:'CA'+'e'.repeat(32)};
  assert.match((await invoke(voice,callEvent)).body,/<Number /);
  assert.doesNotMatch((await invoke(voice,{...callEvent,CallSid:'CA'+'f'.repeat(32)})).body,/<Number /);
  const stopped=await invoke(api,{...envelope,op:'stop',batchId});assert.equal(stopped.body.ended,true);
  assert.doesNotMatch((await invoke(voice,callEvent)).body,/<Number /);
  const saved=await invoke(api,{...envelope,op:'disposition',batchId,outcome:'Do not call',note:'Test only'});assert.equal(saved.body.disposition.outcome,'Do not call');assert.ok(records.has('beam_dnc_'+h.hash(input.contacts[0].phone)));
  const suppressed=await invoke(api,{...envelope,op:'prepare',identity:tokenResponse.body.identity,...input});assert.equal(suppressed.status,409);assert.match(suppressed.body.error,/server do-not-call/);
  delete globalThis.Twilio;delete globalThis.Runtime;
});
