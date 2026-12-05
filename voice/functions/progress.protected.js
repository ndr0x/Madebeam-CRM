exports.handler=async function(context,event,callback){
  const h=require(Runtime.getFunctions()['shared'].path);
  try{if(event.AccountSid!==context.ACCOUNT_SID)throw h.fail('Account mismatch.',403);await h.mutate(context,h.batchName(event.batchId),data=>h.applyProgress(data,event));callback(null,'');}catch(error){callback(error);}
};
