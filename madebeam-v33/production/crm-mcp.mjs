import {crmIcon} from './crm-mcp-icon.mjs';
import {d1Session} from './storage.mjs';
import {digest,executeOperation,failure,resolveRest} from './crm-v1.mjs';
import {invalid,mcpInput,operations,validate} from './crm-v1-contract.mjs';

const json=(value,status=200,headers={})=>Response.json(value,{status,headers:{'Cache-Control':'no-store',...headers}});
const forbidden=()=>failure(403,'forbidden','Owner access or the required grant is missing.');
const unauthenticated=()=>failure(401,'unauthenticated','A verified connection is required.');
const disabled=()=>failure(503,'mcp_disabled','The CRM MCP connection is disabled.');
const enabled=env=>env.CRM_MCP_ENABLED==='true';
const ownerOnly=actor=>{
  if(!actor)throw unauthenticated();
  if(actor.role!=='owner')throw forbidden();
};
function publicError(error){
  const status=error.status||500;
  return {status, error:{code:error.code||(status===409?'conflict':'request_failed'),
    message:status<500||error.code?error.message:'The CRM could not complete the request.',requestId:crypto.randomUUID()}};
}
async function rateLimit(env,identity){
  const key='crm-v1:'+identity,now=Date.now();
  const row=await env.DB.prepare(`INSERT INTO mbv33_rate_limits(key,count,reset_at) VALUES(?,1,?)
    ON CONFLICT(key) DO UPDATE SET count=CASE WHEN reset_at<=? THEN 1 ELSE count+1 END,
    reset_at=CASE WHEN reset_at<=? THEN excluded.reset_at ELSE reset_at END RETURNING count`)
    .bind(key,now+60000,now,now).first();
  if(row.count>60)throw failure(429,'rate_limited','Too many requests. Try again shortly.');
}

export async function crmRest(request,env,actor,readBody){
  try{
    ownerOnly(actor);
    const url=new URL(request.url);
    if(request.method!=='GET'&&request.headers.get('origin')!==url.origin)throw forbidden();
    await rateLimit(env,actor.id);
    const db=await d1Session(env.DB);
    if(url.pathname==='/api/v1/mcp-connection')return await manageLink(request,env,db,actor,readBody);
    const {route,params}=resolveRest(url,request.method);
    const input=route.write?await readBody(request):Object.fromEntries(url.searchParams);
    if(!input||typeof input!=='object'||Array.isArray(input))throw invalid('Expected an object.');
    if(Object.keys(params).some(name=>Object.hasOwn(input,name)))throw invalid('Path parameters cannot also be supplied in the payload.');
    if(!route.write && Object.hasOwn(input,'limit') && /^\d+$/.test(input.limit))input.limit=Number(input.limit);
    const args={...input,...params};
    const result=await executeOperation({db,actor,source:'api',operation:route,args,key:request.headers.get('Idempotency-Key')||undefined});
    await db.finish();
    return json(result,route.status);
  }catch(error){
    const result=publicError(error);
    return json({error:result.error},result.status,result.status===429?{'Retry-After':'60'}:{});
  }
}

async function auditedLinkChange(db,actor,action,change){
  await db.exec('BEGIN');
  try{
    await change();
    await db.prepare('INSERT INTO audit_log(event,ref,details,at,actor) VALUES(?,?,?,?,?)')
      .run('mcp_'+action,actor.id,'Owner updated the MCP connection',new Date().toISOString(),actor.id);
    await db.exec('COMMIT');
  }catch(error){
    await db.exec('ROLLBACK');
    throw error;
  }
}

async function manageLink(request,env,db,actor,readBody){
  const link=await db.prepare('SELECT site_email,read_granted,write_granted FROM mbv33_mcp_links WHERE member_id=?').get(actor.id);
  if(request.method==='GET')return json({available:enabled(env),paired:!!link,siteEmail:link?.site_email||null,read:!!link?.read_granted,write:!!link?.write_granted});
  if(request.method!=='POST')throw failure(405,'method_not_allowed','Use GET or POST.');
  const input=await readBody(request),action=input?.action;
  if(action==='pair'||action==='preview-pairing'){
    if(!enabled(env))throw disabled();
    if(typeof input.code!=='string'||!/^MB-[0-9A-F]{16}$/i.test(input.code.trim()))throw invalid('Enter the pairing code from ChatGPT or Codex.');
    const codeHash=await digest(input.code.trim().toUpperCase());
    const pairing=await db.prepare('SELECT site_user_id,email,expires_at FROM mbv33_mcp_pairings WHERE code_hash=?').get(codeHash);
    if(!pairing||pairing.expires_at<=Date.now())throw invalid('The pairing code is invalid or expired.');
    if(action==='preview-pairing')return json({siteEmail:pairing.email});
    await auditedLinkChange(db,actor,'pair',async()=>{
      await db.prepare('DELETE FROM mbv33_mcp_pairings WHERE code_hash=?').run(codeHash);
      await db.prepare(`INSERT INTO mbv33_mcp_links(member_id,site_user_id,site_email,read_granted,write_granted) VALUES(?,?,?,1,0)
        ON CONFLICT(member_id) DO UPDATE SET site_user_id=excluded.site_user_id,site_email=excluded.site_email,read_granted=1,write_granted=0`).run(actor.id,pairing.site_user_id,pairing.email);
    });
    return json({paired:true,read:true,write:false});
  }
  if(!['enable-writes','disable-writes','disconnect'].includes(action))throw invalid('Choose a connection action.');
  if(!link)throw failure(404,'not_found','Pair the CRM connection first.');
  if(action==='enable-writes'&&(!enabled(env)||!link.read_granted))throw forbidden();
  await auditedLinkChange(db,actor,action,async()=>{
    if(action==='disconnect'){
      await db.prepare('DELETE FROM mbv33_mcp_pairings WHERE site_user_id IN (SELECT site_user_id FROM mbv33_mcp_links WHERE member_id=?)').run(actor.id);
      await db.prepare('DELETE FROM mbv33_mcp_links WHERE member_id=?').run(actor.id);
    }else{
      await db.prepare('UPDATE mbv33_mcp_links SET write_granted=? WHERE member_id=?').run(action==='enable-writes'?1:0,actor.id);
    }
  });
  return json({saved:true});
}

const protocol='2026-07-28';
const serverInfo={name:'madebeam-crm',version:'1.0.0',icons:[crmIcon]};
const capabilities={tools:{}};
const emptyInput={type:'object',properties:{},additionalProperties:false,required:[]};
const tools=[
  {name:'request_crm_pairing',description:'Get a one-time code for the signed-in Madebeam CRM owner to approve in Settings → Integrations. Do not share the code outside this conversation.',inputSchema:emptyInput,annotations:{readOnlyHint:false,destructiveHint:false,openWorldHint:false}},
  ...operations.map(operation=>({
    name:operation.name,
    description:operation.description+(operation.write?' Show the exact intended change and wait for explicit user confirmation in chat before invoking. Use the same idempotencyKey on retries.':''),
    inputSchema:mcpInput(operation),
    annotations:{readOnlyHint:!operation.write,destructiveHint:false,idempotentHint:true,openWorldHint:false}
  }))
];

function sitesIdentity(request){
  const id=request.headers.get('oai-authenticated-user-id'),email=request.headers.get('oai-authenticated-user-email');
  if(!id||id.length>256||!email||email.length>254)throw unauthenticated();
  return {id,email:email.toLowerCase()};
}
async function requestPairing(db,identity){
  const code='MB-'+crypto.randomUUID().replaceAll('-','').slice(0,16).toUpperCase();
  const codeHash=await digest(code),expiresAt=Date.now()+5*60000;
  await db.prepare(`INSERT INTO mbv33_mcp_pairings(site_user_id,email,code_hash,expires_at) VALUES(?,?,?,?)
    ON CONFLICT(site_user_id) DO UPDATE SET email=excluded.email,code_hash=excluded.code_hash,expires_at=excluded.expires_at`)
    .run(identity.id,identity.email,codeHash,expiresAt);
  return {code,expiresAt:new Date(expiresAt).toISOString(),instruction:'Enter this code in Madebeam CRM Settings → Integrations while signed in as the owner.'};
}

const rpc=(id,result)=>json({jsonrpc:'2.0',id,result});
const rpcError=(id,code,message)=>json({jsonrpc:'2.0',id,error:{code,message}});
export async function handleMcp(request,env,readBody){
  if(request.method!=='POST')return json({error:'Method not allowed'},405,{Allow:'POST'});
  const origin=request.headers.get('origin');
  if(origin&&origin!==new URL(request.url).origin&&origin!=='https://chatgpt.com')return json({error:'Origin not allowed'},403);
  let message;
  try{message=await readBody(request);}catch(error){
    if(error.status===413)return json({error:'Payload exceeds limit'},413);
    return rpcError(null,-32700,'Invalid JSON');
  }
  if(!message||message.jsonrpc!=='2.0'||typeof message.method!=='string'||(message.id!==undefined&&!['number','string'].includes(typeof message.id)))return rpcError(null,-32600,'Invalid request');
  const {id,method,params}=message;
  if(id===undefined)return new Response(null,{status:202});
  if(method==='server/discover')return rpc(id,{supportedVersions:[protocol],capabilities,serverInfo});
  if(method==='initialize')return rpc(id,{protocolVersion:protocol,capabilities,serverInfo});
  if(method==='ping')return rpc(id,{});
  if(method==='tools/list')return rpc(id,{tools});
  if(method!=='tools/call')return rpcError(id,-32601,'Method not found');
  const operation=operations.find(item=>item.name===params?.name);
  if(!operation&&params?.name!=='request_crm_pairing')return rpcError(id,-32602,'Unknown tool');
  try{
    const identity=sitesIdentity(request);
    if(!enabled(env))throw disabled();
    await rateLimit(env,'sites:'+identity.id);
    const db=await d1Session(env.DB);
    let result;
    if(!operation){
      validate(params.arguments??{},emptyInput);
      result=await requestPairing(db,identity);
    }else{
      const actor=await db.prepare(`SELECT m.id,m.role,m.email,l.read_granted,l.write_granted
        FROM mbv33_mcp_links l JOIN mbv33_members m ON m.id=l.member_id
        WHERE l.site_user_id=? AND m.status='active' AND m.role='owner'`).get(identity.id);
      if(!actor||!actor.read_granted||(operation.write&&!actor.write_granted))throw forbidden();
      const {idempotencyKey:key,...args}=validate(params.arguments??{},mcpInput(operation));
      result=await executeOperation({db,actor,source:'mcp',operation,args,key});
    }
    await db.finish();
    return rpc(id,{content:[{type:'text',text:JSON.stringify(result)}],structuredContent:result});
  }catch(error){
    const result=publicError(error).error;
    return rpc(id,{isError:true,content:[{type:'text',text:JSON.stringify(result)}],structuredContent:{error:result}});
  }
}
