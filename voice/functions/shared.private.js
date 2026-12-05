const crypto=require('node:crypto');
const {parsePhoneNumberFromString}=require('libphonenumber-js/max');
const twilio=require('twilio');
const terminal=new Set(['completed','busy','failed','no-answer','canceled']);
const hash=value=>crypto.createHash('sha256').update(value).digest('hex');
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
function constantEqual(a,b){const aa=Buffer.from(String(a||'')),bb=Buffer.from(String(b||''));return aa.length===bb.length&&crypto.timingSafeEqual(aa,bb);}
function origins(context){return String(context.BEAM_ALLOWED_ORIGINS||'').split(',').map(s=>s.trim()).filter(Boolean);}
function authorize(context,event){
  const headers=event.request?.headers||{},origin=headers.origin;
  if(!origin||!origins(context).includes(origin))throw fail('This CRM origin is not allowed.',403);
  if(!String(headers['content-type']||'').startsWith('application/json'))throw fail('JSON requests are required.',415);
  if(String(context.BEAM_ACCESS_KEY||'').length<32||!constantEqual(event.accessKey,context.BEAM_ACCESS_KEY))throw fail('The gateway access key is invalid.',401);
}
function configuration(context){
  const required=['ACCOUNT_SID','AUTH_TOKEN','API_KEY_SID','API_KEY_SECRET','TWIML_APP_SID','CALLER_ID','SYNC_SERVICE_SID','BEAM_ACCESS_KEY'];
  const missing=required.filter(k=>!context[k]);
  if(context.BEAM_ACCESS_KEY&&context.BEAM_ACCESS_KEY.length<32)missing.push('BEAM_ACCESS_KEY (32+ characters)');
  if(!/^\+[1-9]\d{7,14}$/.test(context.CALLER_ID||'')&&!missing.includes('CALLER_ID'))missing.push('Valid CALLER_ID');
  const enabled=context.BEAM_LIVE_ENABLED==='true';
  return {ready:missing.length===0&&enabled,missing,enabled,callerId:context.CALLER_ID||'',countries:String(context.BEAM_COUNTRIES||'US').split(',').map(x=>x.trim()),timezone:context.BEAM_CALLING_TIMEZONE||'America/New_York',start:Number(context.BEAM_CALLING_START||9),end:Number(context.BEAM_CALLING_END||17)};
}
function normalizedNumber(raw,countries=['US']){
  const p=parsePhoneNumberFromString(String(raw||''),'US');
  if(!p?.isValid()||!countries.includes(p.country))throw fail('A number is invalid or outside the allowed countries.');
  if(p.country==='US'&&/^\d{3}55501\d{2}$/.test(p.nationalNumber))throw fail('Sample 555 numbers cannot be called.');
  return p.number;
}
function validateBatch(context,input,now=new Date()){
  const cfg=configuration(context);if(!cfg.ready)throw fail('Live calling is not enabled or its configuration is incomplete.',409);
  if(!['Power','Parallel'].includes(input.mode))throw fail('Invalid dialing mode.');
  if(!Array.isArray(input.contacts)||!input.contacts.length||input.contacts.length>(input.mode==='Power'?1:4))throw fail('Power accepts one contact; parallel accepts up to four.');
  if(!Number.isInteger(cfg.start)||!Number.isInteger(cfg.end)||cfg.start<0||cfg.end>24||cfg.start>=cfg.end)throw fail('The calling window is invalid.',409);
  let hour;try{hour=Number(new Intl.DateTimeFormat('en-US',{timeZone:cfg.timezone,hour:'numeric',hourCycle:'h23'}).format(now));}catch{throw fail('The calling timezone is invalid.',409);}
  if(hour<cfg.start||hour>=cfg.end)throw fail(`Outside the configured ${cfg.start}:00–${cfg.end}:00 calling window (${cfg.timezone}).`,409);
  const ids=new Set(),numbers=new Set();
  return input.contacts.map(p=>{if(!p||typeof p.id!=='string'||!p.id||p.id.length>200||ids.has(p.id))throw fail('Invalid contact identity.');if(['Do not call','Unqualified'].includes(p.status))throw fail('A contact is suppressed.');const phone=normalizedNumber(p.phone,cfg.countries);if(numbers.has(phone))throw fail('Duplicate phone numbers in the same batch.');ids.add(p.id);numbers.add(phone);return {id:p.id,phone,status:'pending',sequence:-1,duration:0};});
}
function service(context){return context.getTwilioClient().sync.v1.services(context.SYNC_SERVICE_SID);}
async function fetchDoc(context,name){return service(context).documents(name).fetch();}
async function createDoc(context,name,data,ttl=86400){return service(context).documents.create({uniqueName:name,data,ttl});}
async function mutate(context,name,fn){
  for(let attempt=0;attempt<6;attempt++){
    const doc=await fetchDoc(context,name),data=fn(structuredClone(doc.data));
    if(data===null)return doc;
    try{return await service(context).documents(name).update({data,ifMatch:doc.revision});}catch(error){if(error.status!==412||attempt===5)throw error;}
  }
}
const lockName=context=>'beam_active_'+hash(context.BEAM_ACCESS_KEY).slice(0,24);
async function takeLock(context,id){const name=lockName(context);try{await createDoc(context,name,{batchId:'',expires:0},86400);}catch(error){if(error.status!==409)throw error;}await mutate(context,name,data=>{if(data.batchId&&data.expires>Date.now())throw fail('Another live session is active. Finish or stop it first.',409);return {batchId:id,expires:Date.now()+20*60*1000};});}
async function releaseLock(context,id){try{await mutate(context,lockName(context),data=>data.batchId===id?{batchId:'',expires:0}:null);}catch(error){if(error.status!==404)throw error;}}
function batchName(id){if(!/^[a-f0-9-]{36}$/.test(id||''))throw fail('Invalid batch ID.');return 'beam_batch_'+id;}
async function getBatch(context,id){return (await fetchDoc(context,batchName(id))).data;}
function applyProgress(data,event){
  if(event.ParentCallSid!==data.parentSid||!/^CA[a-f\d]{32}$/i.test(event.CallSid||''))throw fail('Call identity mismatch.',403);
  const line=data.lines.find(p=>p.id===event.contactId);if(!line)throw fail('Unknown call line.',404);
  const seq=Number(event.SequenceNumber);if(!Number.isInteger(seq)||seq<0)return data;
  if(line.callSid&&line.callSid!==event.CallSid)throw fail('Call line mismatch.',403);
  if(seq<=line.sequence||terminal.has(line.status))return data;
  line.callSid=event.CallSid;line.sequence=seq;line.status=event.CallStatus;
  if(event.CallStatus==='in-progress'){line.answeredAt=new Date().toISOString();data.winnerId=line.id;}
  if(terminal.has(event.CallStatus))line.duration=Math.max(0,Number(event.CallDuration)||0);
  return data;
}
function voiceTwiml(context,data,event){
  if(data.stopRequested||data.parentSid!==event.CallSid||event.From!=='client:'+data.identity||event.AccountSid!==context.ACCOUNT_SID)throw fail('Voice request does not belong to this session.',403);
  const response=new twilio.twiml.VoiceResponse();
  const base='https://'+context.DOMAIN_NAME;
  const dial=response.dial({callerId:context.CALLER_ID,answerOnBridge:true,timeout:25,timeLimit:900,record:'do-not-record',action:base+'/complete?batchId='+data.id,method:'POST'});
  for(const line of data.lines)dial.number({statusCallback:base+'/progress?batchId='+data.id+'&contactId='+encodeURIComponent(line.id),statusCallbackMethod:'POST',statusCallbackEvent:'initiated ringing answered completed'},line.phone);
  response.hangup();return response.toString();
}
function xmlResponse(xml){const response=new Twilio.Response();response.appendHeader('Content-Type','text/xml');response.setBody(xml);return response;}
module.exports={twilio,crypto,hash,fail,terminal,origins,authorize,configuration,normalizedNumber,validateBatch,fetchDoc,createDoc,mutate,takeLock,releaseLock,batchName,getBatch,applyProgress,voiceTwiml,xmlResponse};
