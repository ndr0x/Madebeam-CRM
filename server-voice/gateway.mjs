import {parsePhoneNumberFromString} from 'libphonenumber-js/max';

const ORIGIN='https://madebeam-crm-studio.able-myna-0176.chatgpt.site';
const OUTCOMES=new Set(['Connected','No answer','Voicemail','Meeting booked','Not interested','Do not call','Busy','Failed']);
const required={TELNYX_API_KEY:'Telnyx API key',TELNYX_PUBLIC_KEY:'Webhook verification key',TELNYX_SIP_CONNECTION_ID:'Parked SIP connection',TELNYX_CREDENTIAL_ID:'Browser credential',TELNYX_VOICE_APPLICATION_ID:'Voice API application',TELNYX_CALLER_ID:'Voice-enabled caller ID',BEAM_VOICE_ACCESS_KEY:'Operator access key',DB:'Call-state storage'};
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const fail=(message,status=400)=>Object.assign(Error(message),{status});
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const encode=s=>btoa(JSON.stringify(s));
const origin=env=>env.BEAM_SITE_ORIGIN||ORIGIN;
const webhook=env=>origin(env)+'/api/voice/webhook';
const eq=(a,b)=>{a=String(a||'');b=String(b||'');let n=a.length^b.length;for(let i=0;i<Math.max(a.length,b.length);i++)n|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);return n===0;};
async function limitedBody(request,limit){const reader=request.body?.getReader();if(!reader)return '';const chunks=[];let length=0;for(;;){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>limit){await reader.cancel();throw fail('Request is too large.',413);}chunks.push(value);}const result=new Uint8Array(length);let offset=0;for(const chunk of chunks){result.set(chunk,offset);offset+=chunk.length;}return new TextDecoder().decode(result);}
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))).map(n=>n.toString(16).padStart(2,'0')).join('');
const stmt=(db,sql,...args)=>db.prepare(sql).bind(...args);
const get=async(db,id)=>stmt(db,'SELECT * FROM voice_sessions WHERE id = ?',id).first();
const changes=r=>Number(r?.meta?.changes||0);
export function readiness(env){const missing=Object.entries(required).filter(([key])=>!env[key]).map(([,label])=>label);if(env.BEAM_VOICE_ACCESS_KEY&&env.BEAM_VOICE_ACCESS_KEY.length<32)missing.push('Operator key must contain at least 32 characters');if(env.TELNYX_CALLER_ID&&!/^\+[1-9]\d{7,14}$/.test(env.TELNYX_CALLER_ID))missing.push('Caller ID must use international format');return {provider:'telnyx',mode:'Power',ready:!missing.length,missing};}
export function phoneFor(contact){if(!contact||typeof contact.id!=='string'||!contact.id||contact.id.length>120)throw fail('Choose a saved contact.');if(['Do not call','Unqualified'].includes(contact.status))throw fail('This contact is excluded from calling.');const phone=parsePhoneNumberFromString(String(contact.phone||''),'US');if(!phone?.isValid()||phone.country!=='US')throw fail('Use a valid U.S. phone number.');if(/^\+1\d{3}55501\d{2}$/.test(phone.number))throw fail('Sample phone numbers cannot be dialed.');return phone.number;}
async function telnyx(env,path,body,method=body===undefined?'GET':'POST',text=false){if(body?.command_id){const h=await hash(body.command_id);body={...body,command_id:h.slice(0,8)+'-'+h.slice(8,12)+'-4'+h.slice(13,16)+'-a'+h.slice(17,20)+'-'+h.slice(20,32)};}let response;try{response=await fetch('https://api.telnyx.com/v2'+path,{method,headers:{Authorization:'Bearer '+env.TELNYX_API_KEY,'Content-Type':'application/json',Accept:text?'text/plain':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(8000)});}catch{throw fail('Telnyx did not respond. Check the connection before continuing.',502);}const data=text?await response.text():await response.json().catch(()=>({}));if(!response.ok){const code=data?.errors?.[0]?.code;throw Object.assign(fail('Telnyx could not complete the request'+(code?' ('+code+')':'')+'. Check your voice configuration.',502),{providerStatus:response.status});}return data;}
const preflights=new WeakMap();
async function preflight(env){const cached=preflights.get(env);if(cached&&cached.until>Date.now())return cached.value;const status=readiness(env);if(!status.ready)throw fail('Complete setup: '+status.missing.join(', ')+'.',503);try{if(bytes(env.TELNYX_PUBLIC_KEY).length!==32)throw Error();}catch{throw fail('Use the Ed25519 public key from your Telnyx account.',409);}const [sip,credential,app,numbers]=await Promise.all([
  telnyx(env,'/credential_connections/'+encodeURIComponent(env.TELNYX_SIP_CONNECTION_ID)),telnyx(env,'/telephony_credentials/'+encodeURIComponent(env.TELNYX_CREDENTIAL_ID)),telnyx(env,'/call_control_applications/'+encodeURIComponent(env.TELNYX_VOICE_APPLICATION_ID)),telnyx(env,'/phone_numbers?filter%5Bphone_number%5D='+encodeURIComponent(env.TELNYX_CALLER_ID)+'&page%5Bsize%5D=10')]);
  if(!sip.data?.active||sip.data.outbound?.call_parking_enabled!==true||sip.data.webhook_event_url!==webhook(env))throw fail('Enable Park Outbound Calls and the Madebeam webhook on the active SIP connection.',409);
  if(String(credential.data?.resource_id)!=='connection:'+env.TELNYX_SIP_CONNECTION_ID||credential.data?.expired||credential.data?.expires_at&&Date.parse(credential.data.expires_at)<=Date.now())throw fail('The browser credential must be active and belong to this SIP connection.',409);
  if(!app.data?.active||!app.data.outbound?.outbound_voice_profile_id||app.data.webhook_event_url!==webhook(env))throw fail('Activate the Voice API application, select an outbound voice profile, and set its Madebeam webhook.',409);
  if(!numbers.data?.some(n=>n.phone_number===env.TELNYX_CALLER_ID&&n.status==='active'))throw fail('Choose an active Telnyx number owned by this account as caller ID.',409);
  preflights.set(env,{until:Date.now()+30000,value:status});return status;
}
export function snapshot(row){const duration=row.answered_at?Math.max(0,Math.floor(((row.ended_at||Date.now())-row.answered_at)/1000)):0;const ended=['wrap','saved'].includes(row.state);return {batchId:row.id,provider:'telnyx',mode:'Power',ended,stopping:row.state==='stopping',winnerId:row.answered_at?row.contact_id:null,lines:[{id:row.contact_id,phone:row.phone,callSid:row.call_id||'',status:ended?(row.answered_at?'completed':row.cause||'no-answer'):row.state==='connected'?'in-progress':row.state,answeredAt:row.answered_at?new Date(row.answered_at).toISOString():null,duration}],outcome:row.outcome||'',note:row.note||''};}
async function owned(db,id,owner){if(typeof id!=='string'||id.length>100)throw fail('Choose a calling session.');const row=await get(db,id);if(!row||row.owner!==owner)throw fail('Calling session not found.',404);return row;}
async function hangup(env,id,command){if(!id)return;try{await telnyx(env,'/calls/'+encodeURIComponent(id)+'/actions/hangup',{command_id:command});}catch(error){
  // A successful status response showing a dead leg is also authoritative.
  const result=await telnyx(env,'/calls/'+encodeURIComponent(id));if(result.data?.is_alive!==false)throw error;
}}
async function finishStop(env,row){await Promise.all([hangup(env,row.agent_id,row.id+'-end-agent'),hangup(env,row.call_id,row.id+'-end-contact')]);
  // A dial request may be in flight in a webhook. Keep the lock until that
  // request has returned or the late call.initiated event is canceled.
  const fresh=await get(env.DB,row.id);if(fresh.dial_started&&!fresh.call_id)return fresh;
  await stmt(env.DB,"UPDATE voice_sessions SET state='wrap', ended_at=COALESCE(ended_at,?), cause=COALESCE(cause,'canceled') WHERE id=? AND state!='saved'",Date.now(),row.id).run();return get(env.DB,row.id);
}
const reconciled=new Map();
async function recover(env,row){if(row.state==='stopping')return finishStop(env,row);if(['wrap','saved'].includes(row.state))return row;
  if(Date.now()-row.created_at>90_000&&!row.answered_at){await stmt(env.DB,"UPDATE voice_sessions SET stopped=1,state='stopping' WHERE id=?",row.id).run();return finishStop(env,await get(env.DB,row.id));}
  // Polling never guesses that a call ended. Reconcile a missing hang-up event
  // against the provider before releasing the one-call lock.
  if(row.call_id&&(reconciled.get(row.id)||0)<Date.now()){if(reconciled.size>500)reconciled.clear();reconciled.set(row.id,Date.now()+10000);const live=await telnyx(env,'/calls/'+encodeURIComponent(row.call_id));if(live.data?.is_alive===false){await stmt(env.DB,"UPDATE voice_sessions SET stopped=1,state='stopping' WHERE id=?",row.id).run();return finishStop(env,await get(env.DB,row.id));}}
  return row;
}
export async function voiceRequest(request,env){try{if(request.method==='GET')return json(readiness(env));if(request.method!=='POST')return json({error:'Method not allowed.'},405);
  if(request.headers.get('Origin')!==new URL(request.url).origin||new URL(request.url).origin!==origin(env)&&!env.BEAM_LOCAL_PREVIEW)throw fail('Open the CRM on its configured address.',403);
  if(!request.headers.get('Content-Type')?.startsWith('application/json'))throw fail('Use a JSON request.',415);
  const raw=await limitedBody(request,20000);let data;try{data=JSON.parse(raw);}catch{throw fail('Invalid request.');}if(!data||Array.isArray(data)||typeof data!=='object')throw fail('Invalid request.');
  if(!env.BEAM_VOICE_ACCESS_KEY||env.BEAM_VOICE_ACCESS_KEY.length<32)throw fail('Telnyx setup is not complete.',503);
  if(!eq(data.accessKey,env.BEAM_VOICE_ACCESS_KEY))throw fail('The operator access key is incorrect.',401);
  if(!env.DB)throw fail('Calling storage is not available.',503);const db=env.DB,owner=await hash(data.accessKey);
  if(data.op==='status'){const result=await preflight(env);const lock=await stmt(db,'SELECT session_id FROM voice_lock WHERE id=1').first();return json({...result,callerId:env.TELNYX_CALLER_ID,active:lock?snapshot(await owned(db,lock.session_id,owner)):null});}
  if(data.op==='token'){await preflight(env);const token=await telnyx(env,'/telephony_credentials/'+encodeURIComponent(env.TELNYX_CREDENTIAL_ID)+'/token',undefined,'POST',true);return json({token:token.trim(),callerId:env.TELNYX_CALLER_ID});}
  if(data.op==='prepare'){
    if(data.mode!=='Power'||!Array.isArray(data.contacts)||data.contacts.length!==1)throw fail('Power dialing requires exactly one contact.');await preflight(env);
    const phone=phoneFor(data.contacts[0]);if(await stmt(db,'SELECT phone FROM voice_suppression WHERE phone=?',phone).first())throw fail('This number is on the do-not-call list.',409);
    const id=data.requestId;if(typeof id!=='string'||!/^[-a-zA-Z0-9]{16,80}$/.test(id))throw fail('A unique call request is required.');
    const existing=await get(db,id);if(existing){if(existing.owner!==owner||existing.phone!==phone||existing.contact_id!==data.contacts[0].id)throw fail('Call request does not match.',409);return json({...snapshot(existing),callerId:env.TELNYX_CALLER_ID,phone});}
    try{await db.batch([stmt(db,"INSERT INTO voice_sessions(id,contact_id,phone,owner,state,created_at) VALUES(?,?,?,?,'starting',?)",id,data.contacts[0].id,phone,owner,Date.now()),stmt(db,'INSERT INTO voice_lock(id,session_id) VALUES(1,?)',id)]);}catch{throw fail('A previous call needs wrap-up. Reconnect to recover it before dialing again.',409);}
    return json({batchId:id,callerId:env.TELNYX_CALLER_ID,phone});
  }
  const row=await owned(db,data.batchId,owner);
  if(data.op==='poll')return json(snapshot(await recover(env,row)));
  if(data.op==='stop'){await stmt(db,"UPDATE voice_sessions SET stopped=1,state=CASE WHEN state='saved' THEN state ELSE 'stopping' END WHERE id=?",row.id).run();return json(snapshot(await finishStop(env,await get(db,row.id))));}
  if(data.op==='disposition'){
    if(!OUTCOMES.has(data.outcome)||typeof data.note!=='string'||data.note.length>10000)throw fail('Choose an outcome and keep notes under 10,000 characters.');
    const fresh=await recover(env,row);if(!['wrap','saved'].includes(fresh.state))throw fail('End the call and wait for confirmation before saving.',409);
    if(fresh.state==='saved')return json(snapshot(fresh));const statements=[stmt(db,"UPDATE voice_sessions SET state='saved',outcome=?,note=? WHERE id=? AND state='wrap'",data.outcome,data.note,row.id),stmt(db,'DELETE FROM voice_lock WHERE session_id=?',row.id)];
    if(data.outcome==='Do not call')statements.push(stmt(db,'INSERT OR IGNORE INTO voice_suppression(phone,created_at) VALUES(?,?)',row.phone,Date.now()));await db.batch(statements);return json(snapshot(await get(db,row.id)));
  }
  throw fail('Unknown calling action.');
}catch(error){return json({error:error.status?error.message:'Calling could not complete this action. Reconnect and recover the existing session before trying again.'},error.status||500);}}

export async function verifyWebhook(request,publicKey,now=Date.now()){try{const timestamp=request.headers.get('telnyx-timestamp'),signature=request.headers.get('telnyx-signature-ed25519');if(!/^\d{10}$/.test(timestamp||'')||Math.abs(now-Number(timestamp)*1000)>300000||!signature)return null;const raw=await limitedBody(request,100000);const key=await crypto.subtle.importKey('raw',bytes(publicKey),{name:'Ed25519'},false,['verify']);if(!await crypto.subtle.verify('Ed25519',key,bytes(signature),new TextEncoder().encode(timestamp+'|'+raw)))return null;return JSON.parse(raw);}catch{return null;}}
function sessionFrom(payload){try{const s=JSON.parse(atob(payload.client_state||''));if(typeof s.beam==='string')return s.beam;}catch{}return payload.custom_headers?.find(h=>String(h.name||h.header_name).toLowerCase()==='x-beam-session')?.value||payload.custom_headers?.find(h=>String(h.name||h.header_name).toLowerCase()==='x-beam-session')?.header_value;}
export async function processEvent(event,env){const data=event.data,p=data?.payload;if(!data?.id||!p?.call_control_id)return;const db=env.DB;
  let row;const sid=sessionFrom(p);if(sid)row=await get(db,sid);if(!row)row=await stmt(db,'SELECT * FROM voice_sessions WHERE agent_id=? OR call_id=?',p.call_control_id,p.call_control_id).first();
  if(!row)return;const agent=String(p.connection_id)===String(env.TELNYX_SIP_CONNECTION_ID),pstn=String(p.connection_id)===String(env.TELNYX_VOICE_APPLICATION_ID);if(!agent&&!pstn)return;
  if(agent&&p.to!==row.phone)return;if(pstn&&p.to!==row.phone)return;
  if(agent&&data.event_type==='call.initiated'){
    if(p.state!=='parked'){await hangup(env,p.call_control_id,row.id+'-reject-agent');throw fail('The browser call was not parked.',409);}
    if(row.agent_id&&row.agent_id!==p.call_control_id){await hangup(env,p.call_control_id,row.id+'-reject-extra');return;}
    await stmt(db,'UPDATE voice_sessions SET agent_id=COALESCE(agent_id,?) WHERE id=?',p.call_control_id,row.id).run();row=await get(db,row.id);
    if(row.stopped||['wrap','saved'].includes(row.state)){await hangup(env,p.call_control_id,row.id+'-end-agent');return;}if(row.call_id)return;
    if(await stmt(db,'SELECT phone FROM voice_suppression WHERE phone=?',row.phone).first()){await stmt(db,"UPDATE voice_sessions SET stopped=1,state='stopping',cause='blocked' WHERE id=?",row.id).run();await finishStop(env,await get(db,row.id));return;}
    await stmt(db,'UPDATE voice_sessions SET dial_started=1 WHERE id=? AND stopped=0',row.id).run();row=await get(db,row.id);if(row.stopped){await finishStop(env,row);return;}
    let result;try{result=await telnyx(env,'/calls',{connection_id:env.TELNYX_VOICE_APPLICATION_ID,to:row.phone,from:env.TELNYX_CALLER_ID,webhook_url:webhook(env),client_state:encode({beam:row.id}),command_id:row.id+'-dial',timeout_secs:35,bridge_on_answer:true,link_to:p.call_control_id});}catch(error){if(error.providerStatus>=400&&error.providerStatus<500&&error.providerStatus!==429){await stmt(db,"UPDATE voice_sessions SET dial_started=0,stopped=1,state='stopping',cause='failed' WHERE id=?",row.id).run();await finishStop(env,await get(db,row.id));return;}throw error;}
    if(!result.data?.call_control_id)throw fail('Telnyx did not return a call identifier.',502);
    await stmt(db,"UPDATE voice_sessions SET call_id=COALESCE(call_id,?),state=CASE WHEN stopped=1 THEN 'stopping' WHEN state='starting' THEN 'ringing' ELSE state END WHERE id=?",result.data.call_control_id,row.id).run();row=await get(db,row.id);if(row.stopped)await finishStop(env,row);return;
  }
  if(pstn){if(row.call_id&&row.call_id!==p.call_control_id){await hangup(env,p.call_control_id,row.id+'-reject-extra-pstn');return;}await stmt(db,'UPDATE voice_sessions SET call_id=COALESCE(call_id,?) WHERE id=?',p.call_control_id,row.id).run();}
  row=await get(db,row.id);if(row.stopped&&data.event_type!=='call.hangup'){await finishStop(env,row);return;}
  if(pstn&&data.event_type==='call.bridged'&&row.call_id===p.call_control_id){const at=Date.parse(data.occurred_at)||Date.now();await stmt(db,"UPDATE voice_sessions SET state='connected',answered_at=COALESCE(answered_at,?) WHERE id=? AND stopped=0 AND state IN ('starting','ringing','connected')",at,row.id).run();}
  if(data.event_type==='call.hangup'&&(row.agent_id===p.call_control_id||row.call_id===p.call_control_id)&&row.state!=='saved'){
    const cause={no_answer:'no-answer',timeout:'no-answer',user_busy:'busy',call_rejected:'failed',normal_clearing:row.answered_at?'completed':'no-answer'}[p.hangup_cause]||'failed';await stmt(db,"UPDATE voice_sessions SET stopped=1,state='stopping',ended_at=COALESCE(ended_at,?),cause=COALESCE(cause,?) WHERE id=? AND state!='saved'",Date.parse(data.occurred_at)||Date.now(),cause,row.id).run();await finishStop(env,await get(db,row.id));
  }
}
export async function voiceWebhook(request,env){if(!env.TELNYX_PUBLIC_KEY||!env.DB)return json({error:'Voice setup is incomplete.'},503);const event=await verifyWebhook(request,env.TELNYX_PUBLIC_KEY);if(!event)return json({error:'Invalid webhook signature.'},401);const id=event.data?.id;if(typeof id!=='string'||id.length>200)return json({error:'Invalid event.'},400);
  try{await stmt(env.DB,'INSERT OR IGNORE INTO voice_events(id,received_at) VALUES(?,?)',id,Date.now()).run();const existing=await stmt(env.DB,'SELECT processed FROM voice_events WHERE id=?',id).first();if(existing?.processed)return json({received:true});await processEvent(event,env);await stmt(env.DB,'UPDATE voice_events SET processed=1 WHERE id=?',id).run();return json({received:true});}catch{return json({error:'Event will be retried.'},503);}}
