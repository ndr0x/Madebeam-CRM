import {operatingDay,validDate} from '../src/operations.mjs';
import {idempotencyKey,invalid,operations,validate} from './crm-v1-contract.mjs';

export const failure = (status, code, message) => Object.assign(Error(message), {status,code});
const missing = (kind) => failure(404,'not_found',kind+' not found.');
const conflict = (message) => failure(409,'conflict',message);
const encoder = new TextEncoder();
export async function digest(value){
  const bytes = await crypto.subtle.digest('SHA-256',encoder.encode(value));
  return Array.from(new Uint8Array(bytes),byte=>byte.toString(16).padStart(2,'0')).join('');
}

// The revision incorporates changes made by legacy browser writers.
function stable(value){
  if(Array.isArray(value))return '['+value.map(stable).join(',')+']';
  if(value && typeof value==='object')return '{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+stable(value[key])).join(',')+'}';
  return JSON.stringify(value);
}

const accountSummary = (account) => ({
  id:account.id, name:account.name||'', domain:account.domain||'', status:account.status||''
});
function taskStatus(task, now){
  if(task.done)return 'completed';
  const due = Date.parse(task.dueAt);
  return (Number.isFinite(due) ? due<=now.getTime() : task.due<=operatingDay(now)) ? 'due' : 'upcoming';
}
async function taskSummary(task,now){
  return {id:task.id, accountId:task.accountId, contactId:task.contactId||null,
    title:task.title||'', dueAt:task.dueAt||null, dueDate:task.due||null,
    status:taskStatus(task,now), revision:await digest(stable(task))};
}
const findAccount = (core,id) => core.accounts.find(account=>account.id===id);
function requireAccount(core,id){
  const account=findAccount(core,id);
  if(!account)throw missing('Account');
  return account;
}
function requireContact(core,contactId,accountId){
  if(!contactId)return;
  const contact=core.contacts.find(person=>person.id===contactId);
  if(!contact)throw missing('Person');
  if(accountId && contact.accountId!==accountId)throw invalid('The person does not belong to the account.');
}
const comparable = (left,right) => left===right ? 0 : left<right ? -1 : 1;
const cursorEncode = (value) => btoa(String.fromCharCode(...encoder.encode(JSON.stringify(value))));
const cursorDecode = (value) => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(value),c=>c.charCodeAt(0))));
async function paginate(items,input,actor,name,key){
  const {cursor,limit=20,...filters}=input;
  const scope=await digest(stable([actor.id,name,filters]));
  let after=null;
  if(cursor){
    try{
      const [binding,anchor]=cursorDecode(cursor);
      if(binding!==scope || typeof anchor!=='string')throw Error();
      after=anchor;
    }catch{throw invalid('Invalid cursor for this query.');}
  }
  const ordered=items.map(item=>({item,key:key(item)})).sort((a,b)=>comparable(a.key,b.key));
  const page=ordered.filter(row=>after===null||row.key>after).slice(0,limit+1);
  const more=page.length>limit;
  if(more)page.pop();
  return {items:page.map(row=>row.item),nextCursor:more?cursorEncode([scope,page.at(-1).key]):null};
}

function activity(core,{accountId,contactId}){
  const matches=row=>row.accountId===accountId&&(!contactId||row.contactId===contactId);
  const account=findAccount(core,accountId);
  const notes=[...(account.notes||[]),...(core.notes?.[accountId]||[])];
  return [
    ...(core.callEvents||[]).filter(matches).map(call=>({id:'call:'+call.id,kind:'call',timestamp:call.time||call.date||null,summary:String(call.disposition||'Call')})),
    ...notes.map((note,index)=>({note,index})).filter(({note})=>!contactId||note?.contactId===contactId).map(({note,index})=>({
      id:'note:'+(note?.id||accountId+':'+index),kind:'note',timestamp:note?.date||null,summary:String(typeof note==='string'?note:note?.text||'')
    })),
    ...(core.tasks||[]).filter(matches).map(task=>({id:'task:'+task.id,kind:'task',timestamp:task.createdAt||task.dueAt||task.due||null,summary:String(task.title||'')}))
  ];
}
function activityKey(item){
  const timestamp=Date.parse(item.timestamp);
  // Reverse chronological order with a stable tiebreaker. Undated notes follow dated records.
  return (Number.isFinite(timestamp)?String(8640000000000000-timestamp).padStart(17,'0'):'99999999999999999')+'|'+item.id;
}
const isWorkflowTask = (task) => task.linkedSource || task.sourceType || task.sourceEventId ||
  /^(linked:|cadence:|promise:|email-review:|opp:next:)/.test(task.id) || ['Callback','Requested email','Qualification','Buyer review','Preview'].includes(task.type);
function futureInstant(value,now){
  const match=/^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.exec(value);
  const parsed=Date.parse(value);
  if(!match||!validDate(match[1])||!(parsed>now.getTime()))throw invalid('Choose a future date and time with a time zone offset.');
  return new Date(parsed).toISOString();
}

async function readOperation(name,core,input,actor,now){
  if(input.accountId)requireAccount(core,input.accountId);
  requireContact(core,input.contactId,input.accountId);
  switch(name){
    case 'search_accounts': {
      const term=input.q.toLowerCase();
      const found=core.accounts.filter(a=>[a.name,a.domain].some(value=>String(value||'').toLowerCase().includes(term)));
      const page=await paginate(found,input,actor,name,a=>a.id);
      return {...page,items:page.items.map(accountSummary)};
    }
    case 'get_account': {
      const id=input.accountId;
      return {...accountSummary(findAccount(core,id)),people:core.contacts.filter(p=>p.accountId===id).map(p=>({id:p.id,name:p.name||'',role:p.title||p.role||''})),
        opportunities:(core.opportunities||[]).filter(o=>o.accountId===id&&!['Won','Lost'].includes(o.stage)).map(o=>({id:o.id,title:o.title||'',stage:o.stage||''}))};
    }
    case 'list_account_activity': {
      const page=await paginate(activity(core,input),input,actor,name,activityKey);
      return {...page,items:page.items.map(item=>({...item,summary:item.summary.slice(0,4000)}))};
    }
    case 'list_tasks': {
      const found=(core.tasks||[]).filter(t=>!t.cancelled&&(!input.accountId||t.accountId===input.accountId)&&
        (!input.contactId||t.contactId===input.contactId)&&(!input.status||taskStatus(t,now)===input.status));
      const page=await paginate(found,input,actor,name,t=>(t.due||'9999-99-99')+'|'+t.id);
      return {...page,items:await Promise.all(page.items.map(task=>taskSummary(task,now)))};
    }
    default: throw missing('Operation');
  }
}

async function mutate(name,core,input,now){
  if(name==='complete_task'){
    const task=(core.tasks||[]).find(t=>t.id===input.taskId);
    if(!task)throw missing('Task');
    if(await digest(stable(task))!==input.expectedRevision)throw conflict('The task changed. Refresh it before completing it.');
    if(isWorkflowTask(task))throw invalid('Complete this task through its original CRM workflow.');
    if(task.done||task.cancelled)throw conflict('The task is no longer open.');
    Object.assign(task,{done:true,completedAt:now.toISOString()});
    return taskSummary(task,now);
  }
  const account=requireAccount(core,input.accountId);
  requireContact(core,input.contactId,account.id);
  const id=crypto.randomUUID(),contactId=input.contactId||null;
  if(name==='add_account_note'){
    const createdAt=now.toISOString();
    core.notes??={};
    (core.notes[account.id]??=[]).push({id,text:input.text,date:createdAt,contactId});
    return {id,accountId:account.id,contactId,text:input.text,createdAt};
  }
  const dueAt=futureInstant(input.dueAt,now);
  const task={id,accountId:account.id,contactId,title:input.title,dueAt,due:operatingDay(new Date(dueAt)),
    createdAt:now.toISOString(),type:'Follow-up',owner:'You',done:false};
  (core.tasks??=[]).push(task);
  return taskSummary(task,now);
}

export async function executeOperation({db,actor,source,operation,args,key}){
  const input=validate(args,operation.input),now=new Date();
  if(!operation.write){
    const row=await db.prepare('SELECT data FROM workspace_stores WHERE namespace=?').get('core');
    return readOperation(operation.name,row?JSON.parse(row.data):{accounts:[],contacts:[]},input,actor,now);
  }
  const requestHash=await digest(stable(input));
  validate({key},{properties:{key:idempotencyKey},required:['key']});
  const prior=await db.prepare('SELECT request_hash,response FROM mbv33_api_replays WHERE member_id=? AND operation=? AND key=?').get(actor.id,operation.name,key);
  if(prior){
    if(prior.request_hash!==requestHash)throw conflict('This idempotency key already belongs to a different request.');
    return JSON.parse(prior.response);
  }
  const row=await db.prepare('SELECT data FROM workspace_stores WHERE namespace=?').get('core');
  const core=row?JSON.parse(row.data):{accounts:[],contacts:[]};
  const result=await mutate(operation.name,core,input,now);
  const timestamp=now.toISOString();
  await db.exec('BEGIN');
  try{
    await db.prepare('INSERT INTO workspace_stores(namespace,data,revision,saved_at) VALUES(?,?,1,?) ON CONFLICT(namespace) DO UPDATE SET data=excluded.data,revision=workspace_stores.revision+1,saved_at=excluded.saved_at').run('core',JSON.stringify(core),timestamp);
    await db.prepare('INSERT INTO mbv33_api_replays(member_id,operation,key,request_hash,response) VALUES(?,?,?,?,?)').run(actor.id,operation.name,key,requestHash,JSON.stringify(result));
    await db.prepare('INSERT INTO audit_log(event,ref,details,at,actor) VALUES(?,?,?,?,?)').run(operation.name,result.id,JSON.stringify({source,accountId:result.accountId}),timestamp,actor.id);
    await db.exec('COMMIT');
  }catch(error){
    await db.exec('ROLLBACK');
    throw error;
  }
  return result;
}

export function resolveRest(url,method){
  const route=operations.find(operation=>operation.method===method&&operation.route.test(url.pathname));
  if(!route)throw missing('Endpoint');
  const [, ...matches]=route.route.exec(url.pathname);
  let params;
  try{params=Object.fromEntries(route.params.map((name,i)=>[name,decodeURIComponent(matches[i])]));}
  catch{throw invalid('Invalid path parameter.');}
  return {route,params};
}
