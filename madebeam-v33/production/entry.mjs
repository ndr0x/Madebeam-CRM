import {Buffer} from 'node:buffer';
import {d1Session} from './storage.mjs';
import {createHostedAPI} from './runtime.generated.mjs';
import {createAuth,membership,authRateLimit} from './auth.mjs';
import {teamRoutes,bootstrapOwner} from './team.mjs';
import {settingsRoutes} from './settings.mjs';
import {crmRest,handleMcp} from './crm-mcp.mjs';
import {readAppRecords} from './app-records.mjs';
import {writeAppRecord} from './app-record-commands.mjs';
import {previewBatchImport} from './app-batch-imports.mjs';
const publicPages=new Set(['/login','/forgot-password','/reset-password','/accept-invite']);
const authPaths=new Set(['/api/auth/sign-in/email','/api/auth/sign-out','/api/auth/get-session','/api/auth/request-password-reset','/api/auth/reset-password']);
const errorResponse=(e)=>{const status=Number.isInteger(e.status)?e.status:Number.isInteger(e.statusCode)?e.statusCode:500;return Response.json({error:status<500||Number.isInteger(e.status)?e.message:'Request failed',...(e.code&&status<500?{code:e.code}:{})},{status,headers:{'Cache-Control':'no-store'}});};
async function productionRequest(request,env,assets){
 try{const url=new URL(request.url),p=url.pathname;if(publicPages.has(p)&&request.method==='GET')return new Response(await assets.text('/login.html'),{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
 if(p==='/mcp')return handleMcp(request,env,readJson);
 if(request.method==='GET'&&['/assets/auth-v38.css','/assets/auth-v38.js','/assets/madebeam-symbol.svg','/assets/abc-diatype-variable.woff2'].includes(p)){if(p.endsWith('.woff2')){const font=await env.BUCKET?.get('v33/brand/abc-diatype-variable.woff2');if(font)return new Response(font.body,{headers:{'Content-Type':'font/woff2','Cache-Control':'public,max-age=86400'}});}return assets.response(p);}
 const auth=createAuth(env);
 if(p.startsWith('/api/v1/'))return crmRest(request,env,await membership(env,auth,request),readJson);
 if(p.startsWith('/api/auth/')){if(!authPaths.has(p))return Response.json({error:'Not found'},{status:404});if(request.method==='POST'&&request.headers.get('origin')!==url.origin)return Response.json({error:'Cross-origin writes denied'},{status:403});if(!await authRateLimit(env,request))return Response.json({error:'Too many attempts. Try again shortly.'},{status:429,headers:{'Retry-After':'60'}});if(p==='/api/auth/request-password-reset'&&(!env.RESEND_API_KEY||!env.RESEND_FROM_EMAIL))return Response.json({error:'Account email is not configured'},{status:503});return auth.handler(request);}
 if(p==='/api/admin/bootstrap'){if(!await authRateLimit(env,request))return Response.json({error:'Try again later'},{status:429});return await bootstrapOwner(env,auth,request);}
 const webhook=p==='/api/telephony/webhook';const actor=webhook?{id:'telnyx-webhook',role:'service'}:await membership(env,auth,request);if(!actor)return p.startsWith('/api/')?Response.json({error:'Sign in to continue'},{status:401}):Response.redirect(new URL(p==='/workspace-v0196'&&env.CRM_V0196_PREVIEW==='true'?'/login?workspace=v0196':'/login',url),303);
 if(request.method!=='GET'&&request.method!=='HEAD'&&!webhook&&request.headers.get('origin')!==url.origin)return Response.json({error:'Cross-origin writes denied'},{status:403});
 if(p==='/workspace-v0196'||p.startsWith('/api/app/v1/')||p==='/fonts/PortSans-Regular.woff2'){
  if(env.CRM_V0196_PREVIEW!=='true')return Response.json({error:'Not found'},{status:404});
  if(p==='/workspace-v0196'&&request.method==='GET')return new Response(await assets.text('/v0196/index.html'),{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store'}});
  if(p==='/fonts/PortSans-Regular.woff2'&&request.method==='GET'){
   const font=await env.BUCKET?.get('v0196/brand/PortSans-Regular.woff2');
   return font?new Response(font.body,{headers:{'Content-Type':'font/woff2','Cache-Control':'private, max-age=300'}}):new Response(null,{status:404});
  }
  if(!p.startsWith('/api/app/v1/'))return Response.json({error:'Method not allowed'},{status:405});
  const recordsDb=await d1Session(env.DB);
  const writeEnabled=env.CRM_V0196_WRITES==='true';
  const result=writeEnabled&&request.method!=='GET'&&request.method!=='HEAD'
   ?p==='/api/app/v1/batch-imports'&&request.method==='POST'
    ?await previewBatchImport({db:recordsDb,request,env,actor,readBody})
    :await writeAppRecord({db:recordsDb,request,env,actor,readJson})
   :await readAppRecords({db:recordsDb,request,actor,writeEnabled});
  await recordsDb.finish();
  return result;
 }
 const db=await d1Session(env.DB);
 if(p==='/api/admin/brand-font'&&request.method==='POST'){if(!['owner','admin'].includes(actor.role))return Response.json({error:'Administrator access required'},{status:403});if(!env.BUCKET)return Response.json({error:'Private file storage is not configured'},{status:503});const bytes=await readBody(request,2000000);if(bytes.length<48||Buffer.from(bytes.subarray(0,4)).toString()!=='wOF2')return Response.json({error:'Choose the licensed WOFF2 font file'},{status:422});await env.BUCKET.put('v33/brand/abc-diatype-variable.woff2',bytes,{httpMetadata:{contentType:'font/woff2'}});await db.prepare('INSERT INTO audit_log(event,ref,details,at,actor) VALUES(?,?,?,?,?)').run('brand_font_installed','abc-diatype','Licensed font asset',new Date().toISOString(),actor.id);await db.finish();return Response.json({saved:true});}
 const team=await teamRoutes({request:request.clone(),env,auth,actor,db});if(team){await db.finish();return team;}
 const settings=await settingsRoutes({request:request.clone(),db,actor});if(settings){await db.finish();return settings;}
 if(p==='/api/me')return Response.json({member:actor});
 if(p==='/api/production-health'){if(!['owner','admin'].includes(actor.role))return Response.json({error:'Administrator access required'},{status:403});return Response.json({database:true,files:!!env.BUCKET,brandFontReady:!!(await env.BUCKET?.get('v33/brand/abc-diatype-variable.woff2')),accountEmailConfigured:!!(env.RESEND_API_KEY&&env.RESEND_FROM_EMAIL),telephonyConfigured:!!(env.TELNYX_API_KEY&&env.TELNYX_TELEPHONY_CREDENTIAL_ID&&env.TELNYX_CALLER_ID),origin:env.CRM_PUBLIC_ORIGIN||'https://crm.madebeam.com'});}
 if(actor.role==='member'&&(/^\/api\/(backup|cadences\/policy|calling-policy|settings)/.test(p)))return Response.json({error:'Administrator access required'},{status:403});
 if(/^\/api\/(crm|voice)(\/|$)/.test(p))return Response.json({error:'Legacy endpoint retired'},{status:410});
 const config={caller:env.TELNYX_CALLER_ID||'',telnyxKey:env.TELNYX_API_KEY||'',credential:env.TELNYX_TELEPHONY_CREDENTIAL_ID||'',onlyUS:env.TELNYX_ONLY_US!=='false',apolloKey:env.APOLLO_API_KEY||''};
 const bytes=await readBody(request,12*1024*1024+4096),headers=Object.fromEntries(request.headers),raw=Buffer.from(bytes);headers.host=url.host;const req={method:request.method,url:p+url.search,headers,on(event,callback){if(event==='data')queueMicrotask(()=>callback(raw));if(event==='end')queueMicrotask(callback);return this;},destroy(){}};let status=200,responseHeaders={},body=null;const res={headersSent:false,writeHead(code,h){status=code;responseHeaders=h||{};this.headersSent=true;},end(value){body=value??'';}};
 await createHostedAPI({db,config,env,actor,assets})(req,res);if(p==='/api/backup'&&status===200){const snapshot=JSON.parse(body);snapshot.privateFiles=(await db.prepare('SELECT id,name,mime,size,kind,record_id,created_at FROM mbv33_files').all());snapshot.fileBackup={storage:'R2',prefix:'v33/files/',requiresSeparateObjectBackup:true};body=JSON.stringify(snapshot);}await db.finish();return new Response(body,{status,headers:{...responseHeaders,'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'}});
 }catch(e){return errorResponse(e);}
}
export async function readJson(request){
 const bytes=await readBody(request,32*1024);
 try{return JSON.parse(new TextDecoder().decode(bytes));}
 catch{throw Object.assign(Error('Invalid JSON'),{status:422,code:'invalid_input'});}
}
export async function readBody(request,max){if(!request.body)return new Uint8Array();const reader=request.body.getReader(),chunks=[];let n=0;for(;;){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>max){await reader.cancel();throw Object.assign(Error('Payload exceeds limit'),{status:413});}chunks.push(value);}const out=new Uint8Array(n);let at=0;for(const chunk of chunks){out.set(chunk,at);at+=chunk.length;}return out;}

export async function handleProduction(request,env,assets){
 let response;
 for(let attempt=0;attempt<3;attempt++){
  response=await productionRequest(request.clone(),env,assets);
  if(request.method!=='GET'||response.status!==409||attempt===2)break;
  let body;try{body=await response.clone().json();}catch{break;}
  if(body.error!=='Workspace changed during this request. Refresh before retrying.')break;
  await response.arrayBuffer();
 }
 const headers=new Headers(response.headers);headers.set('X-Content-Type-Options','nosniff');headers.set('Referrer-Policy','no-referrer');headers.set('X-Frame-Options','DENY');if((headers.get('Content-Type')||'').includes('text/html'))headers.set('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self'; connect-src 'self' https://*.telnyx.com wss://*.telnyx.com; media-src 'self' blob: https://*.telnyx.com; frame-src https://app.cal.com https://*.cal.com https://calendly.com https://*.calendly.com; worker-src 'self' blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");return new Response(response.body,{status:response.status,headers});}
