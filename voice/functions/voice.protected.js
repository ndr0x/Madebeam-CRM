exports.handler=async function(context,event,callback){
  const h=require(Runtime.getFunctions()['shared'].path);
  try{
    const prepared=await h.getBatch(context,event.batchId);
    h.validateBatch(context,{mode:prepared.mode,contacts:prepared.lines});
    for(const line of prepared.lines){try{await h.fetchDoc(context,'beam_dnc_'+h.hash(line.phone));throw h.fail('Suppressed contact.',409);}catch(error){if(error.status!==404)throw error;}}
    const doc=await h.mutate(context,h.batchName(event.batchId),data=>{
      if(event.AccountSid!==context.ACCOUNT_SID||event.From!=='client:'+data.identity||data.stopRequested||data.ended)throw h.fail('Unauthorized call.',403);
      if(data.parentSid&&data.parentSid!==event.CallSid)throw h.fail('This batch was already used.',409);
      if(!data.parentSid&&Date.now()-data.preparedAt>60000)throw h.fail('The prepared batch has expired.',409);
      data.parentSid=event.CallSid;return data;
    });
    callback(null,h.xmlResponse(h.voiceTwiml(context,doc.data,event)));
  }catch{callback(null,h.xmlResponse('<?xml version="1.0" encoding="UTF-8"?><Response><Hangup/></Response>'));}
};
