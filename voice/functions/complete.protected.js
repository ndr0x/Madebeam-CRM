exports.handler=async function(context,event,callback){
    const h=require(Runtime.getFunctions()['shared'].path);
  try{await h.mutate(context,h.batchName(event.batchId),data=>{if(event.AccountSid!==context.ACCOUNT_SID||event.CallSid!==data.parentSid)throw h.fail('Account mismatch.',403);data.ended=true;const winner=data.lines.find(p=>p.callSid===event.DialCallSid);if(winner&&event.DialCallStatus==='completed'){data.winnerId=winner.id;winner.duration=Number(event.DialCallDuration)||0;}return data;});callback(null,h.xmlResponse('<?xml version="1.0" encoding="UTF-8"?><Response><Hangup/></Response>'));}catch(error){callback(error);}
};
