exports.handler=async function(context,event,callback){
  const h=require(Runtime.getFunctions()['shared'].path),response=new Twilio.Response();
  response.appendHeader('Content-Type','application/json');response.appendHeader('Cache-Control','no-store');response.appendHeader('Vary','Origin');
  const origin=event.request?.headers?.origin;
  if(h.origins(context).includes(origin)){response.appendHeader('Access-Control-Allow-Origin',origin);response.appendHeader('Access-Control-Allow-Headers','Content-Type, Authorization');response.appendHeader('Access-Control-Allow-Methods','POST, OPTIONS');}
  try{
    h.authorize(context,event);
    const cfg=h.configuration(context),op=event.op;
    let result;
    if(op==='status')result=cfg;
    else if(op==='token'){
      if(!cfg.ready)throw h.fail('Complete the gateway configuration and enable live calling first.',409);
      const identity='beam_'+h.crypto.randomUUID().replaceAll('-','');
      const token=new h.twilio.jwt.AccessToken(context.ACCOUNT_SID,context.API_KEY_SID,context.API_KEY_SECRET,{identity,ttl:600});
      token.addGrant(new h.twilio.jwt.AccessToken.VoiceGrant({outgoingApplicationSid:context.TWIML_APP_SID,incomingAllow:false}));
      result={token:token.toJwt(),identity,callerId:cfg.callerId};
    }else if(op==='prepare'){
      if(!/^beam_[a-f0-9]{32}$/.test(event.identity||''))throw h.fail('Connect a browser device first.');
      const lines=h.validateBatch(context,event);
      for(const line of lines){try{await h.fetchDoc(context,'beam_dnc_'+h.hash(line.phone));throw h.fail('A phone number is on the server do-not-call list.',409);}catch(error){if(error.status!==404)throw error;}}
      const id=h.crypto.randomUUID();await h.takeLock(context,id);
      try{await h.createDoc(context,h.batchName(id),{id,identity:event.identity,mode:event.mode,lines,parentSid:null,preparedAt:Date.now(),stopRequested:false,ended:false,winnerId:null});}catch(error){await h.releaseLock(context,id);throw error;}
      result={batchId:id};
    }else if(['poll','stop','disposition'].includes(op)){
      let data=await h.getBatch(context,event.batchId);
      if(op==='stop'){
        data=(await h.mutate(context,h.batchName(event.batchId),d=>({...d,stopRequested:true}))).data;
        if(data.parentSid)await context.getTwilioClient().calls(data.parentSid).update({status:'completed'});
        await h.mutate(context,h.batchName(event.batchId),d=>({...d,ended:true}));await h.releaseLock(context,event.batchId);data=await h.getBatch(context,event.batchId);
      }
      if(op==='disposition'){
        if(!data.ended)throw h.fail('Wait for the call to end before saving the outcome.',409);
        if(!['Connected','No answer','Voicemail','Meeting booked','Not interested','Do not call'].includes(event.outcome)||typeof event.note!=='string'||event.note.length>10000)throw h.fail('Invalid disposition.');
        const winner=data.lines.find(p=>p.id===data.winnerId)||data.lines[0];
        if(event.outcome==='Do not call'&&winner){try{await h.createDoc(context,'beam_dnc_'+h.hash(winner.phone),{phone:winner.phone,at:new Date().toISOString()},0);}catch(error){if(error.status!==409)throw error;}}
        await h.mutate(context,h.batchName(event.batchId),d=>({...d,disposition:{outcome:event.outcome,note:event.note,at:new Date().toISOString()}}));
        await h.releaseLock(context,event.batchId);data=await h.getBatch(context,event.batchId);
      }
      // Reconcile against Twilio on every poll; callbacks may be delayed or reordered.
      if(data.parentSid){const children=await context.getTwilioClient().calls.list({parentCallSid:data.parentSid,limit:10});const parent=await context.getTwilioClient().calls(data.parentSid).fetch();data=(await h.mutate(context,h.batchName(event.batchId),d=>{for(const child of children){const line=d.lines.find(p=>p.phone===child.to);if(!line)continue;line.callSid=child.sid;if(h.terminal.has(child.status)||!h.terminal.has(line.status)){line.status=child.status;line.duration=Math.max(line.duration||0,Number(child.duration)||0);}if(child.status==='in-progress'||child.status==='completed'&&Number(child.duration)>0){d.winnerId=line.id;line.answeredAt=child.startTime?new Date(child.startTime).toISOString():line.answeredAt;}}if(h.terminal.has(parent.status))d.ended=true;return d;})).data;}
      result={batchId:data.id,lines:data.lines,winnerId:data.winnerId,ended:data.ended,disposition:data.disposition||null};
    }else throw h.fail('Unknown operation.');
    response.setBody(result);
  }catch(error){response.setStatusCode(error.status>=400&&error.status<500?error.status:502);response.setBody({error:error.status>=400&&error.status<500?error.message:'The Twilio gateway could not complete the request.'});}
  callback(null,response);
};
