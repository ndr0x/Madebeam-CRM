import {sessionReadiness} from '../src/session-readiness.mjs';
import {callDesk,deferReview} from '../src/call-desk.mjs';
import {newListStore} from '../src/lists.mjs';
import {listRoutes} from './list-routes.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import os from 'node:os';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { buildWorkboard, buildCycleMetrics, mergeCallEvents, synchronizeTasks, validDate,revenueForecast,acquisitionReport } from '../src/operations.mjs';
import { lookupApolloHeadshot } from '../src/headshots.mjs';
import { planRecordDeletion } from '../src/bulk-delete.mjs';
import {compileManualList,updateCallingList} from '../src/manual-batches.mjs';
import {migrateDatabase} from '../src/migrations.mjs';
import {logSocial} from '../src/social-selling.mjs';
import {callEligibility,validatePolicies,normalizeUSPhone} from '../src/acquisition-policy.mjs';
import {validateCoreWrite} from '../src/state-guards.mjs';
import {verifyTelnyxEvent,applyProviderStatus} from '../src/provider-events.mjs';
import {accountAttemptCounts,accountDialCounts} from '../src/account-dials.mjs';
import {dailySnapshot} from '../src/backups.mjs';
import { newCadenceStore, enroll as enrollCadence, act as actCadence, reconcile as reconcileCadences, cadenceBoard, recordCommitment, compileSession, classifyBuyer, changeOpportunityStage, PIPELINE_STAGES,currentDay } from '../src/revenue-cadences.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// A single private credentials file in the operator's home directory survives
// replacing the project with future version ZIPs. Do not bundle this file.
// For development, project-local .env supplies non-secret settings as before.
// Explicit environment variables always take precedence for hosted deployments.
function readEnv(file) {
  if (!fs.existsSync(file)) return {};
  const values = {};
  for (const raw of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = raw.trim(); if (!line || line.startsWith('#')) continue;
    const match = /^([A-Z][A-Z0-9_]*)=(.*)$/.exec(line);
    if (match) values[match[1]] = match[2].replace(/^['"]|['"]$/g, '');
  }
  return values;
}
const localSettings = readEnv(path.join(root, '.env'));
const credentialsFile = process.env.CRM_CONFIG_PATH || path.join(os.homedir(), '.madebeam-crm', 'credentials.env');
const privateCredentials = readEnv(credentialsFile);
const fileSettings = { ...localSettings };
for (const key of ['CRM_USERNAME', 'CRM_PASSWORD']) {
  if (privateCredentials[key]) fileSettings[key] = privateCredentials[key];
}
for (const [key, value] of Object.entries(fileSettings)) {
  if (process.env[key] === undefined) process.env[key] = value;
}
const config = {
  user: process.env.CRM_USERNAME || '',
  password: process.env.CRM_PASSWORD || '',
  port: Number(process.env.PORT || 3100),
  caller: process.env.TELNYX_CALLER_ID || '',
  telnyxKey: process.env.TELNYX_API_KEY || '',
  credential: process.env.TELNYX_TELEPHONY_CREDENTIAL_ID || '',
  onlyUS: process.env.TELNYX_ONLY_US !== 'false',
  apolloKey: process.env.APOLLO_API_KEY || '',
};
if (!config.user || !config.password || config.password === 'REPLACE_WITH_A_LONG_RANDOM_PASSWORD' || config.password.length < 16) {
  console.error('CRM login missing. Install your private credentials with npm run credentials:install -- <credentials-file>, or set CRM_USERNAME and CRM_PASSWORD as environment variables.');
  process.exit(1);
}
const dbLocation = path.resolve(root, process.env.CRM_DB_PATH || './data/madebeam.sqlite');
fs.mkdirSync(path.dirname(dbLocation), { recursive: true });
const db = new DatabaseSync(dbLocation);
db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000;
CREATE TABLE IF NOT EXISTS workspace_stores(namespace TEXT PRIMARY KEY, data TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 0, saved_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS call_attempts(
 id TEXT PRIMARY KEY, account_id TEXT NOT NULL, contact_id TEXT NOT NULL, phone TEXT NOT NULL,
 batch_id TEXT, status TEXT NOT NULL, client_call_id TEXT, created_at TEXT NOT NULL,
 connected_at TEXT, ended_at TEXT, disposition TEXT, note TEXT, duration_seconds INTEGER,
 CHECK (status IN ('prepared','dialing','ringing','connected','ended','failed'))
);
CREATE INDEX IF NOT EXISTS idx_call_account ON call_attempts(account_id, created_at);
CREATE TABLE IF NOT EXISTS note_attachments(
 id TEXT PRIMARY KEY, name TEXT NOT NULL, mime TEXT NOT NULL, data BLOB NOT NULL,
 created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_log(id INTEGER PRIMARY KEY AUTOINCREMENT, event TEXT NOT NULL, ref TEXT, details TEXT, at TEXT NOT NULL);`);
db.exec('CREATE TABLE IF NOT EXISTS provider_events(id TEXT PRIMARY KEY,call_id TEXT,payload TEXT NOT NULL,occurred_at TEXT NOT NULL,received_at TEXT NOT NULL)');
db.exec('CREATE TABLE IF NOT EXISTS note_drafts(account_id TEXT PRIMARY KEY,text TEXT NOT NULL,revision INTEGER NOT NULL,updated_at TEXT NOT NULL)');
for (const [field, sql] of [['qualified','ALTER TABLE call_attempts ADD COLUMN qualified INTEGER DEFAULT 0'],['follow_up_due','ALTER TABLE call_attempts ADD COLUMN follow_up_due TEXT']]) {
 if (!db.prepare('PRAGMA table_info(call_attempts)').all().some(x => x.name === field)) db.exec(sql);
}
for(const field of ['provider_leg_id','provider_session_id'])if(!db.prepare('PRAGMA table_info(call_attempts)').all().some(c=>c.name===field))db.exec('ALTER TABLE call_attempts ADD COLUMN '+field+' TEXT');
const expectedAuthHash=crypto.createHash('sha256').update(config.user+'\0'+config.password).digest();
const stmts = {
  get: db.prepare('SELECT data,revision FROM workspace_stores WHERE namespace=?'),
  put: db.prepare('INSERT INTO workspace_stores(namespace,data,revision,saved_at) VALUES(?,?,1,?) ON CONFLICT(namespace) DO UPDATE SET data=excluded.data,revision=workspace_stores.revision+1,saved_at=excluded.saved_at'),
  audit: db.prepare('INSERT INTO audit_log(event,ref,details,at) VALUES(?,?,?,?)'),
  insCall: db.prepare('INSERT INTO call_attempts(id,account_id,contact_id,phone,batch_id,status,created_at) VALUES(?,?,?,?,?,?,?)'),
  call: db.prepare('SELECT * FROM call_attempts WHERE id=?'),
  attemptsForContact: db.prepare("SELECT COUNT(*) AS count FROM call_attempts WHERE contact_id=? AND created_at>=? AND status NOT IN ('failed')"),
  pastDnc: db.prepare("SELECT id FROM call_attempts WHERE contact_id=? AND disposition='Do not call' LIMIT 1"),
  openCalls: db.prepare("SELECT id FROM call_attempts WHERE status IN ('prepared','dialing','ringing','connected') AND created_at > ? LIMIT 1"),
  status: db.prepare('UPDATE call_attempts SET status=?,client_call_id=COALESCE(?,client_call_id),connected_at=CASE WHEN ?=\'connected\' THEN COALESCE(connected_at,?) ELSE connected_at END,ended_at=CASE WHEN ? IN (\'ended\',\'failed\') THEN COALESCE(ended_at,?) ELSE ended_at END WHERE id=?'),
  dispo: db.prepare('UPDATE call_attempts SET disposition=?,note=?,duration_seconds=?,qualified=?,follow_up_due=? WHERE id=?'),
  allCalls: db.prepare('SELECT * FROM call_attempts ORDER BY created_at DESC'),
  allAudits: db.prepare('SELECT * FROM audit_log ORDER BY id'),
  latestCalls: db.prepare('SELECT * FROM call_attempts ORDER BY created_at DESC LIMIT ?'),
  activeCalls: db.prepare("SELECT * FROM call_attempts WHERE status IN ('prepared','dialing','ringing','connected') ORDER BY created_at DESC"),
  cancelCall: db.prepare("UPDATE call_attempts SET status='failed', ended_at=? WHERE id=? AND status='prepared'"),
};
const emptyCore = () => ({accounts:[],contacts:[],activations:[],opportunities:[],tasks:[],batches:[{id:'b1',name:'Prospecting',description:'Imported and manually added accounts',created:currentDay()}],callEvents:[],contactOverride:{},retryIds:[],notes:{},activity:[],batchCursor:{},preferences:{}});
const emptyOps = () => ({events:[],touches:[],sessions:[],batchMembership:{},policy:{voiceMax:3,emailAfter:2,cooldown:2,socialAfter:3},activeSession:null,accountSet:'existing',volume:{attempts:70,manualPercent:0,targetAccounts:0}});
const defaults = { core:emptyCore, ops:emptyOps, records:()=>({}), cadences:newCadenceStore, lists:newListStore, listImports:()=>({drafts:[]}) };
function getStore(name) {
 const row=stmts.get.get(name);
 const result=row ? {data:JSON.parse(row.data),revision:row.revision} : {data:defaults[name](),revision:0};
 if(name==='core') { result.data={...emptyCore(),...result.data};result.data.callEvents=mergeCallEvents(result.data,stmts.allCalls.all()).filter(event=>result.data.accounts.some(a=>a.id===event.accountId)&&(!event.contactId||result.data.contacts.some(c=>c.id===event.contactId)));synchronizeTasks(result.data); }
 return result;
}
function audit(event,ref,details='') {stmts.audit.run(event,ref,details,new Date().toISOString());}
function saveStoreWithoutAudit(name,data){stmts.put.run(name,JSON.stringify(data),new Date().toISOString());}
function saveCadence(data,event,ref,details){saveStoreWithoutAudit('cadences',data);audit('cadence_'+event,ref,details);}
function getCadenceBoard(core){
 const stored=getStore('cadences'),fresh=structuredClone(stored.data);
 const changed=reconcileCadences(fresh,core);
 if(changed){db.exec('BEGIN IMMEDIATE');try{saveCadence(fresh,'reconcile','',String(changed));synchronizeTasks(core);saveStoreWithoutAudit('core',core);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}}
 return cadenceBoard(changed?fresh:stored.data,core,getStore('records').data);
}
migrateDatabase(db,dbLocation);
let lastBackup={created:false};
function runBackup(){try{lastBackup={...dailySnapshot(db,dbLocation),ok:true};}catch(e){lastBackup={ok:false,error:e.message};console.error('Automatic local backup failed:',e.message);}}
runBackup();const backupTimer=setInterval(runBackup,3600000);backupTimer.unref();
// No unobserved active call is silently expired after a browser restart.
function retryResponse(res,body,cad){
 if(!body.eventId)return false;
 const existing=cad.data.events.find(e=>e.id===body.eventId);if(!existing)return false;
 const row=cad.data.enrollments.find(r=>r.id===body.enrollmentId);
 if((body.accountId&&existing.accountId!==body.accountId)||(row&&row.accountId!==existing.accountId)||existing.result!==(body.result||body.decision)||(existing.note||'').trim()!==String(body.evidence??body.note??'').trim())reject(res,409,'Event ID conflicts with an earlier action');
 else json(res,200,{ok:true,duplicate:true});return true;
}

function json(res,code,payload) { res.writeHead(code, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(payload)); }
function reject(res,code,message){json(res,code,{error:message});}
function auth(req) {
 const match=/^Basic\s+(.+)$/i.exec(req.headers.authorization||'');
 if (!match) return false;
 let value=''; try {value=Buffer.from(match[1],'base64').toString('utf8');} catch{return false;}
 const sep=value.indexOf(':'); if(sep<0)return false;
 const gotUser=value.slice(0,sep), gotPassword=value.slice(sep+1);
 const actualHash=crypto.createHash('sha256').update(gotUser+'\0'+gotPassword).digest();
 return crypto.timingSafeEqual(expectedAuthHash,actualHash);
}
function jsonBody(req,max=12*1024*1024){return new Promise((resolve,reject)=>{
 let size=0,parts=[];req.on('data',chunk=>{size+=chunk.length;if(size>max){reject(Object.assign(new Error('Payload exceeds limit'),{status:413}));req.destroy();return;}parts.push(chunk)});
 req.on('end',()=>{try{resolve(JSON.parse(Buffer.concat(parts).toString('utf8')))}catch{reject(Object.assign(new Error('Invalid JSON'),{status:400}))}});req.on('error',reject);
});}
const configured = () => Boolean(config.telnyxKey && config.credential && /^\+?[1-9]\d{7,14}$/.test(config.caller));
function phoneNormalize(value){const s=String(value||'').trim();const x=s.replace(/[\s().-]/g,'');if(/^\+1\d{10}$/.test(x))return x;if(/^1\d{10}$/.test(x))return '+'+x;if(/^\d{10}$/.test(x))return '+1'+x; if(/^\+[1-9]\d{7,14}$/.test(x))return x;return null;}
function allowPhone(contact,records,requested){
 const fields=records?.personFields?.[contact.id]||{};
 const extra=Array.isArray(fields.phoneNumbers)?fields.phoneNumbers:[];
 const allowed=[contact.phone,fields.preferredPhone,...extra.map(p=>typeof p==='string'?p:p.number)].map(phoneNormalize).filter(Boolean);
 const phone=phoneNormalize(requested);
 return phone&&allowed.includes(phone) ? phone : null;
}
function page(res) {
 let html=fs.readFileSync(path.join(root,'public/index.html'),'utf8');
 getCadenceBoard(getStore('core').data);
 const bootstrap={core:getStore('core'),ops:getStore('ops'),records:getStore('records'),noteDrafts:Object.fromEntries(db.prepare('SELECT account_id,text,revision FROM note_drafts').all().map(d=>[d.account_id,{text:d.text,revision:d.revision}])),telnyxConfigured:configured(),apolloConfigured:Boolean(config.apolloKey)};
 const text=JSON.stringify(bootstrap).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026');
 html=html.replace('<!-- MADEBEAM_BOOTSTRAP -->',`<script id="mb-server-bootstrap" type="application/json">${text}</script>`);
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'});res.end(html);
}
// Licensed fonts are supplied by the operator, outside downloaded source ZIPs.
// The private font directory is shared by all local CRM project versions.
const fontLocation = process.env.CRM_FONT_PATH || path.join(os.homedir(), '.madebeam-crm', 'fonts', 'abc-diatype-variable.woff2');
function serveFont(res) {
  if (!fs.existsSync(fontLocation)) return reject(res, 404, 'ABC Diatype font not installed. Use npm run font:install.');
  res.writeHead(200, {
    'Content-Type': 'font/woff2',
    'Cache-Control': 'private, max-age=86400',
    'X-Content-Type-Options': 'nosniff',
    'Cross-Origin-Resource-Policy': 'same-origin'
  });
  fs.createReadStream(fontLocation).pipe(res);
}
function galleryPage(res){
 const html=fs.readFileSync(path.join(root,'public/component-gallery.html'),'utf8');
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff',
  'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'none'; form-action 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"});
 res.end(html);
}
function staticFile(res,urlPath){
 const rel=urlPath.replace(/^\//,'');if(!/^(?:assets\/(?:telnyx-sdk\.js|(?:boot-v38|lists-v37|daily-workspace-v36|record-toolbar-v20|record-composers-v23|revenue-cadences-v24|revenue-engine-v25|records-workflow-v26|acquisition-v34|note-drafts-v34|interaction-system-v35|component-gallery-v35|interaction-guard-v35|crm-interactions-v35)\.(?:js|css))|runtime-bridge\.js)$/.test(rel))return reject(res,404,'Not found');
 const file=path.join(root,'public',rel);if(!fs.existsSync(file))return reject(res,404,'Asset missing. Run npm install and npm run build:telnyx.');
 res.writeHead(200,{'Content-Type':rel.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});fs.createReadStream(file).pipe(res);
}
async function telnyxToken(){
 const resp=await fetch(`https://api.telnyx.com/v2/telephony_credentials/${encodeURIComponent(config.credential)}/token`,{method:'POST',signal:AbortSignal.timeout(12000),headers:{Authorization:`Bearer ${config.telnyxKey}`,Accept:'text/plain'}});
 const body=(await resp.text()).trim();if(!resp.ok)throw Object.assign(new Error(`Telnyx rejected token request (HTTP ${resp.status}).`),{status:502});
 let token=body; if(body.startsWith('{')){const data=JSON.parse(body);token=data.data?.token||data.token||data.data?.jwt||'';}
 if(!token||token.length<20)throw Object.assign(new Error('Unexpected Telnyx token response.'),{status:502});
 return token;
}
const server=http.createServer(async (req,res)=>{
 try{
  if(req.method==='POST'&&req.url==='/api/telephony/webhook'){
   let raw;try{raw=await new Promise((resolve,reject)=>{let n=0;const chunks=[];req.on('data',b=>{n+=b.length;if(n>100000){reject(Error('Webhook too large'));req.destroy();}else chunks.push(b);});req.on('end',()=>resolve(Buffer.concat(chunks)));req.on('error',reject);});
    const event=verifyTelnyxEvent(raw,req.headers,process.env.TELNYX_PUBLIC_KEY);
    db.exec('BEGIN IMMEDIATE');try{const outcome=applyProviderStatus(db,event);audit('provider_event',event.id,JSON.stringify(outcome));db.exec('COMMIT');return json(res,200,{ok:true,...outcome});}catch(e){db.exec('ROLLBACK');throw e;}
   }catch(e){return reject(res,401,e.message);}
  }
  if(!auth(req)){res.writeHead(401,{'WWW-Authenticate':'Basic realm="Madebeam CRM", charset="UTF-8"','Content-Type':'text/plain','Cache-Control':'no-store'});res.end('Authentication required');return;}
  const url=new URL(req.url,'http://localhost');const p=url.pathname;
  if(req.method==='GET'&&p==='/')return page(res);
  if(req.method==='GET'&&p==='/component-gallery')return galleryPage(res);
  if(req.method==='GET'&&p==='/assets/abc-diatype-variable.woff2')return serveFont(res);
  if(req.method==='GET'&&(p==='/assets/boot-v38.js'||p==='/assets/boot-v38.css'||p==='/assets/lists-v37.js'||p==='/assets/lists-v37.css'||p==='/assets/daily-workspace-v36.js'||p==='/assets/daily-workspace-v36.css'||p==='/runtime-bridge.js'||p==='/assets/telnyx-sdk.js'||p==='/assets/record-toolbar-v20.js'||p==='/assets/record-toolbar-v20.css'||p==='/assets/record-composers-v23.js'||p==='/assets/record-composers-v23.css'||p==='/assets/revenue-cadences-v24.js'||p==='/assets/revenue-cadences-v24.css'||p==='/assets/revenue-engine-v25.js'||p==='/assets/revenue-engine-v25.css'||p==='/assets/records-workflow-v26.js'||p==='/assets/records-workflow-v26.css'||p==='/assets/acquisition-v34.js'||p==='/assets/note-drafts-v34.js'||p==='/assets/interaction-system-v35.js'||p==='/assets/interaction-system-v35.css'||p==='/assets/component-gallery-v35.js'||p==='/assets/component-gallery-v35.css'||p==='/assets/interaction-guard-v35.js'||p==='/assets/crm-interactions-v35.js'||p==='/assets/crm-interactions-v35.css'))return staticFile(res,p);
  // Browser writes must be same-origin. Basic auth alone does not prevent CSRF.
  if(req.method!=='GET'&&req.method!=='HEAD'){
   const origin=req.headers.origin; const host=req.headers.host;
   if(origin&&new URL(origin).host!==host)return reject(res,403,'Cross-origin writes denied');
   if(req.headers['sec-fetch-site']==='cross-site')return reject(res,403,'Cross-site writes denied');
   if(req.headers['content-type']?.split(';')[0]!=='application/json')return reject(res,415,'JSON required');
  }
  if(await listRoutes({req,res,p,url,getStore,db,saveStoreWithoutAudit,audit,jsonBody,json,reject}))return;
  // Account-note uploads are private, authenticated, content-limited and served as downloads.
  if(req.method==='POST'&&p==='/api/note-drafts'){
   const b=await jsonBody(req,25000);
   if(typeof b.text!=='string'||b.text.length>5000||!Number.isInteger(b.revision)||!getStore('core').data.accounts.some(a=>a.id===b.accountId))return reject(res,422,'Saved company, draft text and revision required');
   const old=db.prepare('SELECT revision FROM note_drafts WHERE account_id=?').get(b.accountId);
   if((old?.revision||0)!==b.revision)return reject(res,409,'This note draft changed in another tab. Copy your text before refreshing');
   db.prepare('INSERT INTO note_drafts(account_id,text,revision,updated_at) VALUES(?,?,1,?) ON CONFLICT(account_id) DO UPDATE SET text=excluded.text,revision=note_drafts.revision+1,updated_at=excluded.updated_at').run(b.accountId,b.text,new Date().toISOString());
   return json(res,200,{ok:true,revision:(old?.revision||0)+1});
  }
  if(req.method==='POST'&&p==='/api/note-attachments'){
   const b=await jsonBody(req,1_600_000);
   if(!b||typeof b.name!=='string'||typeof b.mime!=='string'||typeof b.data!=='string')return reject(res,422,'Invalid attachment');
   const mime=b.mime;
   if(!['image/png','image/jpeg','image/webp','application/pdf','text/plain'].includes(mime))return reject(res,422,'File type not supported');
   if(b.data.length>1_398_104||!(/^[A-Za-z0-9+/]*={0,2}$/.test(b.data)))return reject(res,422,'Invalid file data');
   const bytes=Buffer.from(b.data,'base64');if(!bytes.length||bytes.length>1_048_576)return reject(res,413,'Files must be under 1 MB');
   const ok=(mime==='image/png'&&bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')))||
       (mime==='image/jpeg'&&bytes.subarray(0,3).equals(Buffer.from('ffd8ff','hex')))||
       (mime==='image/webp'&&bytes.subarray(0,4).toString()==='RIFF'&&bytes.subarray(8,12).toString()==='WEBP')||
       (mime==='application/pdf'&&bytes.subarray(0,5).toString()==='%PDF-')||
       (mime==='text/plain'&&!bytes.includes(0));
   if(!ok)return reject(res,422,'File content does not match its type');
   const name=b.name.replace(/[\/\\\x00-\x1f\x7f]/g,'').trim().slice(0,120)||'attachment';
   const id=crypto.randomUUID();
   db.prepare('INSERT INTO note_attachments(id,name,mime,data,created_at) VALUES(?,?,?,?,?)').run(id,name,mime,bytes,new Date().toISOString());
   audit('note_attachment_uploaded',id,name);
   return json(res,201,{attachment:{id,name,mime,size:bytes.length}});
  }
  if(req.method==='GET'&&/^\/api\/note-attachments\/[0-9a-f-]{36}$/i.test(p)){
   const id=p.split('/').pop();const file=db.prepare('SELECT name,mime,data FROM note_attachments WHERE id=?').get(id);
   if(!file)return reject(res,404,'Attachment not found');
   const asciiName=file.name.replace(/[^a-zA-Z0-9._-]/g,'_');
   res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Length':file.data.length,
     'Content-Disposition':`attachment; filename="${asciiName}"`,'Cache-Control':'private, no-store',
     'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY'});res.end(file.data);return;
  }
  if(req.method==='GET'&&p==='/api/health')return json(res,200,{ok:true,database:true,telnyxConfigured:configured(),localBackup:lastBackup});
  if(req.method==='POST'&&p==='/api/people/headshot'){
   if(!config.apolloKey)return reject(res,503,'Configure APOLLO_API_KEY to look up headshots.');
   const {contactId}=await jsonBody(req,10_000);
   if(typeof contactId!=='string'||contactId.length>150)return reject(res,422,'Invalid contact ID');
   const core=getStore('core').data, records=getStore('records').data;
   const person=core.contacts.find(x=>x.id===contactId);
   if(!person)return reject(res,404,'Person not found');
   const profile=records.personFields?.[contactId]?.linkedin;
   if(!profile)return reject(res,422,'Add a LinkedIn person URL before looking up the headshot');
   const photo=await lookupApolloHeadshot({apiKey:config.apolloKey,linkedinUrl:profile,name:person.name,fetchImpl:fetch});
   return json(res,200,photo);
  }
  if(req.method==='GET'&&p==='/api/telephony/config')return json(res,200,{configured:configured(),mode:'progressive',caller:configured()?config.caller:null});
  if(req.method==='GET'&&['/api/calls/account-dials','/api/outreach/account-attempts'].includes(p)){
   const core=getStore('core').data;
   const attempts=db.prepare("SELECT id,account_id FROM call_attempts WHERE status IN ('dialing','ringing','connected','ended') OR (status='failed' AND (client_call_id IS NOT NULL OR provider_leg_id IS NOT NULL))").all();
   const counts=p==='/api/outreach/account-attempts'
    ? accountAttemptCounts(attempts,core,getStore('cadences').data.events||[])
    : accountDialCounts(attempts,core.callEvents||[]);
   return json(res,200,{counts});
  }
  if(req.method==='GET'&&p==='/api/telephony/token'){
   if(!configured())return reject(res,503,'Telnyx is not configured');
   return json(res,200,{token:await telnyxToken()});
  }
  if(req.method==='GET'&&p==='/api/call-desk'){
   const c=getStore('core'),o=getStore('ops'),board=getCadenceBoard(c.data),cad=getStore('cadences');
   const recovery={calls:stmts.activeCalls.all(),pendingDispositions:db.prepare("SELECT * FROM call_attempts WHERE (status='ended' OR (status='failed' AND client_call_id IS NOT NULL)) AND disposition IS NULL").all()};
   const projection=callDesk({core:c.data,ops:o.data,cadences:{...board,history:cad.data.events},recovery});
   const readiness=sessionReadiness({core:c.data,records:getStore('records').data,ops:o.data,batchId:url.searchParams.get('batchId')||'',contactId:url.searchParams.get('contactId')||'',configured:configured(),callerId:config.caller,pending:recovery.calls.length+recovery.pendingDispositions.length});
   return json(res,200,{...projection,revision:cad.revision,coreRevision:c.revision,readiness,recovery});
  }
  if(req.method==='POST'&&p==='/api/call-desk/review-deferral'){
   const b=await jsonBody(req,8000),c=getStore('core'),cad=getStore('cadences');
   const core=structuredClone(c.data),fresh=structuredClone(cad.data);let result;
   if(!fresh.events.some(e=>e.id===b.eventId)&&(b.revision!==cad.revision||b.coreRevision!==c.revision))return reject(res,409,'Buyer state changed. Refresh before deferring review');
   try{result=deferReview(core,fresh,b)}catch(e){return reject(res,422,e.message)}
   if(!result.duplicate){db.exec('BEGIN IMMEDIATE');try{saveStoreWithoutAudit('core',core);saveStoreWithoutAudit('cadences',fresh);audit('review_deferred',b.contactId,b.due);db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}}
   return json(res,200,{ok:true,...result});
  }
  if(req.method==='GET'&&p==='/api/overview'){
   const core=getStore('core').data, ops=getStore('ops').data, ledger=stmts.allCalls.all();
   const cadences=getCadenceBoard(core);
   const workboard=buildWorkboard(core,ops,new Date(),cadences);
   for(const item of workboard.items)if(item.type==='call'){
    const gate=callEligibility(core,core.accounts.find(a=>a.id===item.accountId),core.contacts.find(c=>c.id===item.contactId),getStore('records').data,{windows:ops.callingWindows||{}});
    item.callEligible=gate.eligible;if(!gate.eligible)item.why=gate.reason;
   }
   workboard.eligibleCalls=workboard.items.filter(i=>i.type==='call'&&i.callEligible).length;
   return json(res,200,{metrics:buildCycleMetrics(core,ledger),forecast:revenueForecast(core),acquisition:acquisitionReport(core,getStore('cadences').data),workboard,cadences:cadences.summary});
  }
  if(req.method==='GET'&&p==='/api/cadences'){
   const core=getStore('core').data;
   const board=getCadenceBoard(core),snapshot=getStore('cadences');
   return json(res,200,{...board,revision:snapshot.revision,history:snapshot.data.events.slice(-500)});
  }
  if(req.method==='GET'&&p==='/api/pipeline'){
   const core=getStore('core');return json(res,200,{opportunities:core.data.opportunities||[],revision:core.revision,stages:PIPELINE_STAGES});
  }
  if(req.method==='POST'&&p==='/api/social/log'){
   const b=await jsonBody(req,16000),cadNow=getStore('cadences'),coreNow=getStore('core');
   if(retryResponse(res,b,cadNow))return;
   if(b.revision!==cadNow.revision||b.coreRevision!==coreNow.revision)return reject(res,409,'Buyer state changed. Refresh before logging social activity');
   if(typeof b.eventId!=='string'||!b.eventId||b.eventId.length>200)return reject(res,422,'A stable event ID is required');
   const cad=structuredClone(cadNow.data),core=structuredClone(coreNow.data);let outcome;
   try{outcome=logSocial(cad,core,getStore('records').data,b);synchronizeTasks(core);}catch(e){return reject(res,422,e.message);}
   db.exec('BEGIN IMMEDIATE');try{saveStoreWithoutAudit('core',core);saveStoreWithoutAudit('cadences',cad);audit('social_logged',b.eventId,b.result);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}
   return json(res,200,{ok:true,status:outcome.enrollment?.status});
  }
  if(req.method==='POST'&&p==='/api/cadences/policy'){
   const b=await jsonBody(req,16000),snap=getStore('cadences');if(b.revision!==snap.revision)return reject(res,409,'Policy changed; refresh first');
   let policies;try{policies=validatePolicies(b.policies);}catch(e){return reject(res,422,e.message);}
   const cad=structuredClone(snap.data);cad.policies=policies;cad.policyRevision=(cad.policyRevision||0)+1;
   // Enrollments keep their policy snapshot; edits only affect new enrollments.
   db.exec('BEGIN IMMEDIATE');try{saveCadence(cad,'policy','',JSON.stringify(policies));db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}
   return json(res,200,{ok:true,revision:snap.revision+1});
  }
  if(req.method==='POST'&&p==='/api/calling-policy'){
   const b=await jsonBody(req,12000),c=getStore('core'),o=getStore('ops'),r=getStore('records');
   if(b.coreRevision!==c.revision||b.opsRevision!==o.revision||b.recordsRevision!==r.revision)return reject(res,409,'Calling metadata changed. Refresh before saving');
   const states=new Set('AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' '));
   try{new Intl.DateTimeFormat('en-US',{timeZone:b.timezone}).format();}catch{return reject(res,422,'Record the actual IANA time zone');}
   if(!states.has(b.state)||!b.timezone||!String(b.reviewedBy||'').trim()||!String(b.reference||'').trim()||!Number.isInteger(b.startMinute)||!Number.isInteger(b.endMinute)||b.startMinute<0||b.endMinute>1440||b.startMinute>=b.endMinute)return reject(res,422,'Verified state, actual time zone, reviewed window and review reference are required');
   const core=structuredClone(c.data),ops=structuredClone(o.data),records=structuredClone(r.data),a=core.accounts.find(a=>a.id===b.accountId);if(!a)return reject(res,404,'Company not found');
   Object.assign(a,{country:'US',state:b.state,timezone:b.timezone});records.companyFields??={};records.companyFields[a.id]={...(records.companyFields[a.id]||{}),timezone:b.timezone};
   ops.callingWindows??={};ops.callingWindows[b.state]={startMinute:b.startMinute,endMinute:b.endMinute,weekdays:['Mon','Tue','Wed','Thu','Fri'],reviewedAt:new Date().toISOString(),reviewedBy:b.reviewedBy,reference:b.reference};
   db.exec('BEGIN IMMEDIATE');try{saveStoreWithoutAudit('core',core);saveStoreWithoutAudit('ops',ops);saveStoreWithoutAudit('records',records);audit('calling_policy_reviewed',a.id,b.reference);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}
   return json(res,200,{ok:true});
  }
  if(req.method==='POST'&&p==='/api/sessions/update'){
   const b=await jsonBody(req,20000),c=getStore('core'),o=getStore('ops');
   if(b.coreRevision!==c.revision||b.opsRevision!==o.revision)return reject(res,409,'Calling list changed. Refresh first');
   if(stmts.activeCalls.all().some(x=>x.batch_id===b.batchId))return reject(res,409,'Resolve the active call before editing this list');
   const core=structuredClone(c.data),ops=structuredClone(o.data);let batch;
   try{batch=updateCallingList(core,ops,b);}catch(e){return reject(res,422,e.message);}
   db.exec('BEGIN IMMEDIATE');try{saveStoreWithoutAudit('core',core);saveStoreWithoutAudit('ops',ops);audit('list_updated',b.batchId,b.action);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}
   return json(res,200,{ok:true,batch});
  }
  if(req.method==='POST'&&p==='/api/cadences/resume'){
   const b=await jsonBody(req,12000),c=getStore('core'),s=getStore('cadences');
   if(b.revision!==s.revision)return reject(res,409,'Sequence changed. Refresh first');
   const core=structuredClone(c.data),cad=structuredClone(s.data),row=cad.enrollments.find(r=>r.id===b.enrollmentId),account=core.accounts.find(a=>a.id===row?.accountId),person=core.contacts.find(p=>p.id===b.contactId&&p.accountId===row?.accountId);
   const emailReentry=row?.status==='paused'&&row.reason?.toLowerCase().includes('email')&&!core.tasks?.some(t=>t.accountId===row.accountId&&t.type==='Requested email'&&!t.done)&&core.tasks?.some(t=>t.accountId===row.accountId&&t.type==='Buyer review'&&t.due<=currentDay());
   if(!row||!account||!person||(!['blocked','review'].includes(row.status)&&!emailReentry)||row.reviewType==='intent'||account.suppressed||['Do not call','Disqualified','Client'].includes(account.status)||person.suppressed||person.phoneInvalid||!String(b.note||'').trim())return reject(res,422,'Review research/revisit, choose a repaired stakeholder and record the reason before resuming');
   if(row.nurtureDue&&row.nurtureDue>currentDay())return reject(res,422,'Nurture revisit is not due');
   row.contactId=person.id;row.status='active';row.step=0;row.stepToken=crypto.randomUUID();row.nextDate=currentDay();row.reason=b.note;row.reviewType='';account.status='Prospecting';
   const task=core.tasks?.find(t=>t.id==='cadence:buyer:'+row.id);if(task)task.done=true;
   db.exec('BEGIN IMMEDIATE');try{saveStoreWithoutAudit('core',core);saveStoreWithoutAudit('cadences',cad);audit('sequence_resumed',row.id,b.note);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}
   return json(res,200,{ok:true});
  }
  if(req.method==='POST'&&p==='/api/contacts/repair-phone'){
   const b=await jsonBody(req,10000),s=getStore('core');if(b.coreRevision!==s.revision)return reject(res,409,'Contact changed; refresh');
   const core=structuredClone(s.data),person=core.contacts.find(p=>p.id===b.contactId),phone=normalizeUSPhone(b.phone);
   if(!person||!phone||person.invalidPhones?.includes(phone)||String(b.evidence||'').trim().length<8)return reject(res,422,'A newly verified US phone and repair evidence are required');
   Object.assign(person,{phone,phoneInvalid:false,phoneVerification:{evidence:b.evidence,at:new Date().toISOString(),actor:'operator'}});
   db.exec('BEGIN IMMEDIATE');try{saveStoreWithoutAudit('core',core);audit('phone_repaired',person.id,b.evidence);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}
   return json(res,200,{ok:true});
  }
  if(req.method==='POST'&&p==='/api/accounts/research-decision'){
   const b=await jsonBody(req,12000),s=getStore('core'),cd=getStore('cadences');if(retryResponse(res,b,cd))return;
   if(b.coreRevision!==s.revision)return reject(res,409,'Company changed. Refresh before recording the decision');
   if(!['disqualified','do_not_contact'].includes(b.decision)||typeof b.eventId!=='string'||!b.eventId||String(b.evidence||'').trim().length<8)return reject(res,422,'Record the factual research reason or contact preference');
   const core=structuredClone(s.data),cad=structuredClone(cd.data),a=core.accounts.find(a=>a.id===b.accountId);if(!a)return reject(res,404,'Company not found');
   if(b.decision==='disqualified'&&core.opportunities.some(o=>o.accountId===a.id&&!['Won','Lost'].includes(o.stage)))return reject(res,422,'Record the commercial outcome before disqualifying an active opportunity');
   a.status=b.decision==='disqualified'?'Disqualified':'Do not call';a.disqualificationReason=b.evidence;
   if(b.decision==='do_not_contact'){a.suppressed=true;for(const p of core.contacts)if(p.accountId===a.id)p.suppressed=true;}
   for(const row of cad.enrollments)if(row.accountId===a.id){row.status='suppressed';row.reason=b.evidence;row.nextDate='';row.stepToken=crypto.randomUUID();}
   const at=currentDay();cad.events.push({id:b.eventId,version:2,kind:'research_decision',channel:'research',accountId:a.id,result:b.decision,note:b.evidence,at,actor:'operator'});
   core.activity.push({id:b.eventId,accountId:a.id,text:'Research/contact-preference decision: '+b.evidence,date:at});synchronizeTasks(core);
   db.exec('BEGIN IMMEDIATE');try{saveStoreWithoutAudit('core',core);saveStoreWithoutAudit('cadences',cad);audit('research_decision',a.id,b.evidence);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}
   return json(res,200,{ok:true});
  }
  if(req.method==='POST'&&p==='/api/pipeline/forecast'){
   const b=await jsonBody(req,10000),s=getStore('core');if(b.revision!==s.revision)return reject(res,409,'Pipeline changed; refresh');
   const core=structuredClone(s.data),o=core.opportunities.find(o=>o.id===b.id);
   if(!o||['Won','Lost'].includes(o.stage)||!validDate(b.expectedCashDate)||!Number.isFinite(b.expectedCashAmount)||b.expectedCashAmount<0||String(b.forecastEvidence||'').trim().length<8)return reject(res,422,'Open opportunity, expected cash date/amount and buyer evidence required');
   Object.assign(o,{expectedCashDate:b.expectedCashDate,expectedCashAmount:b.expectedCashAmount,forecastEvidence:b.forecastEvidence,currency:o.currency||'USD'});
   db.exec('BEGIN IMMEDIATE');try{saveStoreWithoutAudit('core',core);audit('forecast_attested',o.id,b.forecastEvidence);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}
   return json(res,200,{ok:true});
  }
  if(req.method==='POST'&&p==='/api/tasks/requested-email-complete'){
   const b=await jsonBody(req,12000),s=getStore('core');if(b.revision!==s.revision)return reject(res,409,'Task changed. Refresh before recording completion');
   const core=structuredClone(s.data),task=core.tasks?.find(t=>t.id===b.id);
   if(!task?.buyerRequested||task.type!=='Requested email'||!String(b.evidence||'').trim()||!validDate(b.nextDate))return reject(res,422,'Buyer-requested email, actual action evidence and dated next review required');
   if(task.done)return json(res,200,{ok:true,duplicate:true});
   task.done=true;task.deliveryStatus='operator-confirmed-sent';task.completionEvidence=b.evidence;
   core.tasks.push({id:'email-review:'+task.id,accountId:task.accountId,contactId:task.contactId,title:'Review response to buyer-requested email',type:'Buyer review',due:b.nextDate,done:false,owner:'You',sourceType:'commitment',sourceId:task.id});
   db.exec('BEGIN IMMEDIATE');try{saveStoreWithoutAudit('core',core);audit('requested_email_completed',task.id,b.evidence);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}
   return json(res,200,{ok:true});
  }
  if(req.method==='GET'&&p==='/api/calls/readiness'){
   const pending=Number(db.prepare("SELECT COUNT(*) AS n FROM call_attempts WHERE disposition IS NULL AND status NOT IN ('cancelled','failed')").get().n)+Number(db.prepare("SELECT COUNT(*) AS n FROM call_attempts WHERE status='failed' AND client_call_id IS NOT NULL AND disposition IS NULL").get().n);
   return json(res,200,sessionReadiness({core:getStore('core').data,records:getStore('records').data,ops:getStore('ops').data,batchId:url.searchParams.get('batchId'),contactId:url.searchParams.get('contactId'),configured:configured(),callerId:config.caller,pending}));
  }
  if(req.method==='GET'&&p==='/api/calls/eligibility'){

   const core=getStore('core').data,a=core.accounts.find(a=>a.id===url.searchParams.get('accountId')),c=core.contacts.find(c=>c.id===url.searchParams.get('contactId'));
   return json(res,200,callEligibility(core,a,c,getStore('records').data,{windows:getStore('ops').data.callingWindows||{},sourceTaskId:url.searchParams.get('sourceTaskId')||''}));
  }
  if(req.method==='POST'&&p==='/api/sessions/next-action'){
   const b=await jsonBody(req,10000),s=getStore('core'),o=getStore('ops');
   if(b.coreRevision!==s.revision||b.opsRevision!==o.revision)return reject(res,409,'Next action changed. Refresh first');
   const core=structuredClone(s.data),ops=structuredClone(o.data),task=core.tasks?.find(t=>t.id===b.taskId&&!t.done&&!t.cancelled&&t.type==='Callback');
   if(!task||!task.contactId)return reject(res,422,'An outstanding buyer callback linked to an exact person is required');
   const id='callback:'+task.id;let batch=core.batches.find(x=>x.id===id);
   if(!batch){batch={id,name:'Requested callback',source:'buyer-callback',sourceTaskId:task.id,status:'active',entries:[{accountId:task.accountId,contactId:task.contactId,status:'waiting'}],created:currentDay()};core.batches.push(batch);}
   ops.batchMembership??={};ops.batchMembership[id]=[task.accountId];ops.activeCadenceBatchId=id;
   db.exec('BEGIN IMMEDIATE');try{saveStoreWithoutAudit('core',core);saveStoreWithoutAudit('ops',ops);audit('callback_list_opened',id,task.id);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}
   return json(res,200,{ok:true,batchId:id});
  }
  if(req.method==='POST'&&p==='/api/calls/manual'){
   const b=await jsonBody(req,16000),s=getStore('core'),cd=getStore('cadences');
   if(retryResponse(res,b,cd))return;
   if(b.coreRevision!==s.revision||b.revision!==cd.revision)return reject(res,409,'Records changed; refresh before logging this call');
   if(typeof b.eventId!=='string'||!b.eventId||b.eventId.length>200||!validDate(b.asOf)||b.asOf>currentDay())return reject(res,422,'A stable event ID and actual call date are required');
   const core=structuredClone(s.data),cad=structuredClone(cd.data),p=core.contacts.find(p=>p.id===b.contactId&&p.accountId===b.accountId);
   if(!p)return reject(res,422,'Select the exact saved person called');
   let row=cad.enrollments.find(r=>r.accountId===b.accountId),out;
   try{
    if(!row)row=enrollCadence(cad,core,getStore('records').data,{accountId:b.accountId,contactId:b.contactId,asOf:b.asOf});
    row.contactId=b.contactId;
    out=actCadence(cad,core,getStore('records').data,{...b,enrollmentId:row.id,stepToken:row.stepToken,channel:'call'});
    const disposition={no_answer:'No answer',voicemail:'Voicemail',busy:'Busy',gatekeeper:'Gatekeeper',wrong_stakeholder:'Wrong stakeholder',connected:'Decision-maker',qualified:'Decision-maker',callback:'Callback',requested_email:'Requested email',wrong_number:'Wrong number',not_interested:'Not interested',opt_out:'Do not call'}[b.result];
    core.callEvents.push({id:b.eventId,accountId:b.accountId,contactId:b.contactId,date:b.asOf,time:b.occurredAt||new Date().toISOString(),disposition,dm:b.result==='connected',qualified:false,note:b.note||'',due:b.due||'',dueAt:b.dueAt||'',timezone:b.timezone||'',source:'operator-manual'});
    core.activity??=[];core.activity.push({id:b.eventId,accountId:b.accountId,contactId:b.contactId,date:b.asOf,text:`Manual call · ${disposition} · ${b.note||''}`});synchronizeTasks(core);
   }catch(e){return reject(res,422,e.message);}
   db.exec('BEGIN IMMEDIATE');try{saveStoreWithoutAudit('core',core);saveStoreWithoutAudit('cadences',cad);audit('manual_call',b.eventId,b.result);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}
   return json(res,200,{ok:true,status:out.enrollment.status});
  }
  if(req.method==='POST'&&p==='/api/pipeline/move'){
   const b=await jsonBody(req,12000),snapshot=getStore('core');
   if(snapshot.revision!==b.revision)return reject(res,409,'Pipeline changed. Refresh before moving the card');
   const core=structuredClone(snapshot.data);
   let opp;try{opp=changeOpportunityStage(core,b);synchronizeTasks(core)}catch(e){return reject(res,422,e.message)}
   db.exec('BEGIN IMMEDIATE');try{saveStoreWithoutAudit('core',core);audit('pipeline_move',opp.id,JSON.stringify({stage:opp.stage,reason:b.reason||''}));db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}
   return json(res,200,{ok:true,opportunity:opp,revision:snapshot.revision+1});
  }
  if(req.method==='POST'&&p==='/api/sessions/manual'){
   const b=await jsonBody(req,15000);
   const coreNow=getStore('core'),opsNow=getStore('ops'),cadNow=getStore('cadences'),records=getStore('records');
   if(b.coreRevision!==coreNow.revision||b.opsRevision!==opsNow.revision||b.cadenceRevision!==cadNow.revision)
    return reject(res,409,'Records or calling lists changed. Refresh before creating the batch');
   const core=structuredClone(coreNow.data),ops=structuredClone(opsNow.data),cad=structuredClone(cadNow.data);
   let result;try{result=compileManualList(core,ops,cad,records.data,b)}catch(e){return reject(res,422,e.message)}
   db.exec('BEGIN IMMEDIATE');try{
    saveStoreWithoutAudit('core',core);saveStoreWithoutAudit('ops',ops);saveStoreWithoutAudit('cadences',cad);
    audit('manual_calling_list',result.batchId,JSON.stringify({total:result.total,excluded:result.excluded.length,enrolled:result.enrolled}));
    db.exec('COMMIT');
   }catch(e){db.exec('ROLLBACK');throw e}
   return json(res,result.reused?200:201,{ok:true,...result,requiresManualCallInitiation:true});
  }
  if(req.method==='POST'&&p==='/api/sessions/compile'){
   const b=await jsonBody(req,25000);const coreNow=getStore('core'),opsNow=getStore('ops'),records=getStore('records'),cadNow=getStore('cadences');
   if(b.cadenceRevision!==cadNow.revision||b.coreRevision!==coreNow.revision)return reject(res,409,'Records changed. Refresh before compiling the session');
   const core=structuredClone(coreNow.data),ops=structuredClone(opsNow.data),cad=structuredClone(cadNow.data);
   let result;try{result=compileSession(cad,core,records.data,{zones:b.zones,accountIds:b.accountIds||null,asOf:b.asOf,max:b.max||120})}catch(e){return reject(res,422,e.message)}
   if(!result.total)return reject(res,422,'No eligible contacts. Check timezone, suppression, phone numbers and existing commitments');
   // Reusing the same waiting session is safer than silently creating duplicate queues.
   const chosen=result.selected.map(x=>x.accountId);
   const previous=(coreNow.data.batches||[]).find(b=>b.source==='session'&&b.created===result.asOf&&Array.isArray(b.entries)&&JSON.stringify(b.entries.map(e=>[e.accountId,e.contactId]))===JSON.stringify(result.selected.map(e=>[e.accountId,e.contactId]))&&
      Array.isArray(opsNow.data.batchMembership?.[b.id])&&
      JSON.stringify(opsNow.data.batchMembership[b.id])===JSON.stringify(chosen));
   if(previous)return json(res,200,{ok:true,reused:true,batchId:previous.id,...result,requiresManualCallInitiation:true});
   core.contactOverride??={};for(const selected of result.selected)core.contactOverride[selected.accountId]=selected.contactId;
   const batchId=crypto.randomUUID();core.batches??=[];
   core.batches.push({id:batchId,name:'US calling session · '+result.asOf,description:result.total+' saved contacts with timezone quotas',created:result.asOf,source:'session',status:'active',entries:result.selected.map(e=>({accountId:e.accountId,contactId:e.contactId,status:'waiting'})),zoneCounts:Object.fromEntries(Object.entries(result.shortages).map(([k,v])=>[k,Number(b.zones[k])-v]))});
   ops.batchMembership??={};ops.batchMembership[batchId]=result.selected.map(x=>x.accountId);ops.activeCadenceBatchId=batchId;
   db.exec('BEGIN IMMEDIATE');try{saveStoreWithoutAudit('cadences',cad);saveStoreWithoutAudit('core',core);saveStoreWithoutAudit('ops',ops);audit('session_compiled',batchId,JSON.stringify({count:result.total,shortages:result.shortages}));db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}
   return json(res,201,{ok:true,batchId,...result,requiresManualCallInitiation:true});
  }
  if(req.method==='POST'&&p==='/api/cadences/classify'){
   const b=await jsonBody(req,16000),snapshot=getStore('core'),cadNow=getStore('cadences');
   if(retryResponse(res,b,cadNow))return;
   if(b.revision!==cadNow.revision)return reject(res,409,'Cadence changed. Refresh and try again');
   if(typeof b.eventId!=='string'||!b.eventId||b.eventId.length>200)return reject(res,422,'A stable event ID is required');
   if(b.decision==='qualified'&&(!String(b.next||'').trim()||!validDate(b.due)))return reject(res,422,'Qualification requires the actual next action and its date');
   const core=structuredClone(snapshot.data),cad=structuredClone(cadNow.data);
   let result;try{result=classifyBuyer(cad,core,b);synchronizeTasks(core)}catch(e){return reject(res,422,e.message)}
   if(!result.duplicate){db.exec('BEGIN IMMEDIATE');try{saveStoreWithoutAudit('core',core);saveStoreWithoutAudit('cadences',cad);audit('buyer_classification',b.enrollmentId,b.decision);db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}}
   return json(res,200,{ok:true,...result});
  }
  if(req.method==='POST'&&p==='/api/cadences/prepare-batch'){
   const body=await jsonBody(req,8000);
   const coreNow=getStore('core'),opsNow=getStore('ops'),recordsNow=getStore('records'),board=getCadenceBoard(coreNow.data),cadNow=getStore('cadences');
   if(body.revision!==cadNow.revision)return reject(res,409,'Sequence board changed. Refresh before preparing the batch.');
   const eligible=board.due.filter(x=>x.channel==='call'&&x.phone&&x.status==='active'&&
     coreNow.data.accounts.some(a=>a.id===x.accountId&&!a.suppressed)&&coreNow.data.contacts.some(c=>c.id===x.contactId&&!c.suppressed));
   const ids=[...new Set(eligible.map(x=>x.accountId))].slice(0,100);
   if(!ids.length)return reject(res,422,'No eligible, due phone touches. Use the sequence board to identify the next available channel.');
   const batchId=crypto.randomUUID(),core=structuredClone(coreNow.data),ops=structuredClone(opsNow.data);
   core.batches??=[];core.batches.push({id:batchId,name:'Due cadence calls · '+currentDay(),description:ids.length+' scheduled calls from saved company cadences',created:currentDay(),source:'cadences',status:'active',entries:ids.map(id=>{const row=eligible.find(x=>x.accountId===id);return {accountId:id,contactId:row.contactId,status:'waiting'};})});
   ops.batchMembership??={};ops.batchMembership[batchId]=ids;ops.activeCadenceBatchId=batchId;
   db.exec('BEGIN IMMEDIATE');try{saveStoreWithoutAudit('core',core);saveStoreWithoutAudit('ops',ops);audit('cadence_batch_prepared',batchId,JSON.stringify({count:ids.length}));db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}
   return json(res,201,{ok:true,batchId,count:ids.length,requiresManualCallInitiation:true});
  }
  if(req.method==='POST'&&p==='/api/cadences/enroll'){
   const body=await jsonBody(req,12000);
   const current=getStore('core'),records=getStore('records'),cadences=getStore('cadences');
   if(!Number.isInteger(body.revision)||body.revision!==cadences.revision)return reject(res,409,'The cadence board changed. Reload before enrolling.');
   const fresh=structuredClone(cadences.data);
   let row;try{row=enrollCadence(fresh,current.data,records.data,{accountId:body.accountId,contactId:body.contactId,asOf:body.asOf})}
   catch(e){return reject(res,422,e.message)}
   saveCadence(fresh,'enroll',row.id,JSON.stringify({accountId:row.accountId,tier:row.tier}));
   return json(res,201,{ok:true,id:row.id,revision:cadences.revision+1});
  }
  if(req.method==='POST'&&p==='/api/cadences/action'){
   const body=await jsonBody(req,16000);
   const coreNow=getStore('core'),recordsNow=getStore('records'),cadencesNow=getStore('cadences');
   if(retryResponse(res,body,cadencesNow))return;
   if(body.revision!==cadencesNow.revision)return reject(res,409,'Cadence changed. Refresh to avoid duplicate actions.');
   if(typeof body.eventId!=='string'||!body.eventId||body.eventId.length>200)return reject(res,422,'A stable event ID is required');
   if(body.kind==='commercial'&&body.result==='preview_accepted'&&(!body.dueAt||!Number.isFinite(Date.parse(body.dueAt))))return reject(res,422,'Record the agreed preview delivery date and exact UTC time');
   const core=structuredClone(coreNow.data),cadences=structuredClone(cadencesNow.data);
   let outcome;try{
    outcome=body.kind==='commercial'?recordCommitment(cadences,core,{...body,kind:body.result}):actCadence(cadences,core,recordsNow.data,body);
    if(!outcome.duplicate&&outcome.event?.channel==='call'){
     const disposition={no_answer:'No answer',voicemail:'Voicemail',busy:'Busy',gatekeeper:'Gatekeeper',wrong_stakeholder:'Wrong stakeholder',connected:'Decision-maker',callback:'Callback',qualified:'Decision-maker',requested_email:'Requested email',wrong_number:'Wrong number',not_interested:'Not interested',opt_out:'Do not call'}[outcome.event.result];
     core.callEvents??=[];core.callEvents.push({id:'cad:'+outcome.event.id,date:outcome.event.at,time:new Date().toISOString(),accountId:outcome.event.accountId,contactId:outcome.event.contactId,disposition,dm:['connected','qualified'].includes(outcome.event.result),qualified:false,note:outcome.event.note,source:'manual-cadence',due:body.due||'',dueAt:body.dueAt||'',timezone:body.timezone||''});
    }
    if(!outcome.duplicate){
     synchronizeTasks(core);
    }
   }catch(e){return reject(res,422,e.message)}
   if(outcome.duplicate)return json(res,200,{ok:true,duplicate:true});
   db.exec('BEGIN IMMEDIATE');try{
    saveStoreWithoutAudit('cadences',cadences);saveStoreWithoutAudit('core',core);
    audit('cadence_action',body.enrollmentId,JSON.stringify({kind:body.kind||'touch',result:body.result||body.kind,eventId:body.eventId}));db.exec('COMMIT');
   }catch(e){db.exec('ROLLBACK');throw e}
   return json(res,200,{ok:true,revision:cadencesNow.revision+1,status:outcome.enrollment?.status||null});
  }
  if(req.method==='POST'&&p==='/api/cadences/reconcile'){
   const cadences=getStore('cadences'),fresh=structuredClone(cadences.data),changed=reconcileCadences(fresh,getStore('core').data);
   if(changed)saveCadence(fresh,'reconcile','',String(changed));
   return json(res,200,{ok:true,changed,revision:cadences.revision+(changed?1:0)});
  }
  if(req.method==='GET'&&p==='/api/calls'){
   const limit=Math.min(500,Math.max(1,Number(url.searchParams.get('limit'))||100));
   return json(res,200,{calls:stmts.latestCalls.all(limit)});
  }
  if(req.method==='GET'&&p==='/api/calls/active')return json(res,200,{calls:stmts.activeCalls.all(),pendingDispositions:db.prepare("SELECT * FROM call_attempts WHERE (status='ended' OR (status='failed' AND client_call_id IS NOT NULL)) AND disposition IS NULL").all(),unmatchedProviderEvents:db.prepare('SELECT id,occurred_at FROM provider_events WHERE call_id IS NULL').all()});
  if(req.method==='GET'&&p==='/api/backup')return json(res,200,{exportedAt:new Date().toISOString(),schema:'madebeam-crm-v2',lists:getStore('lists'),listImports:getStore('listImports'),core:getStore('core'),ops:getStore('ops'),records:getStore('records'),cadences:getStore('cadences'),callAttempts:stmts.allCalls.all(),auditLog:stmts.allAudits.all(),noteDrafts:db.prepare('SELECT * FROM note_drafts').all(),providerEvents:db.prepare('SELECT * FROM provider_events').all(),noteAttachments:db.prepare('SELECT id,name,mime,data,created_at FROM note_attachments').all().map(f=>({id:f.id,name:f.name,mime:f.mime,data:Buffer.from(f.data).toString('base64'),created_at:f.created_at}))});
  if(req.method==='POST'&&p==='/api/records/bulk-delete'){
   const body=await jsonBody(req,80_000);
   if(!body || !body.expected || typeof body.expected!=='object')return reject(res,422,'Expected store revisions are required');
   const {type,ids,expected}=body;
   const active=stmts.activeCalls.all();
   const coreNow=getStore('core'),opsNow=getStore('ops'),recordsNow=getStore('records');
   if(active.some(call => ids?.includes(call.contact_id) || (type==='Companies'&&ids?.includes(call.account_id)) || (type==='Companies'&&coreNow.data.contacts.some(c=>c.accountId===call.account_id&&ids?.includes(c.accountId)))))return reject(res,409,'End the active call before deleting its contact or company');
   for(const [key,value] of Object.entries({core:coreNow,ops:opsNow,records:recordsNow})) {
     if(expected[key]!==value.revision)return reject(res,409,'Records were edited elsewhere. Reload before deleting.');
   }
   let result;
   try{result=planRecordDeletion(coreNow.data,opsNow.data,recordsNow.data,type,ids)}
   catch(e){return reject(res,422,e.message)}
   db.exec('BEGIN IMMEDIATE');
   try {
     for(const key of ['core','ops','records'])stmts.put.run(key,JSON.stringify(result[key]),new Date().toISOString());
     audit('bulk_delete_records',type,JSON.stringify({ids,removed:result.removed}));
     db.exec('COMMIT');
   }catch(e){db.exec('ROLLBACK');throw e}
   return json(res,200,{ok:true,removed:result.removed,
     core:getStore('core'),ops:getStore('ops'),records:getStore('records')});
  }
  const storeMatch=/^\/api\/workspace\/(core|ops|records)$/.exec(p);
  if(storeMatch){const name=storeMatch[1];if(req.method==='GET')return json(res,200,getStore(name));
   if(req.method==='PUT'){
    const payload=await jsonBody(req);if(typeof payload.data!=='object'||!payload.data||Array.isArray(payload.data)||!Number.isInteger(payload.revision))return reject(res,422,'Invalid workspace payload');
    if(name==='core'&&(!Array.isArray(payload.data.accounts)||!Array.isArray(payload.data.contacts)||!Array.isArray(payload.data.callEvents)))return reject(res,422,'Core collections required');
    const current=getStore(name);if(current.revision!==payload.revision)return json(res,409,{error:'Workspace changed in another session. Reload before editing further.',revision:current.revision});
    if(name==='core'){try{validateCoreWrite(current.data,payload.data,getStore('cadences').data);synchronizeTasks(payload.data);}catch(e){return reject(res,422,e.message);}}
    db.exec('BEGIN IMMEDIATE');try{
     stmts.put.run(name,JSON.stringify(payload.data),new Date().toISOString());
     if(name==='core'){const cad=getStore('cadences').data;if(reconcileCadences(cad,payload.data))saveStoreWithoutAudit('cadences',cad);}
     audit('workspace_saved',name,'Revision '+(current.revision+1));db.exec('COMMIT');
    }catch(e){db.exec('ROLLBACK');throw e;}
    return json(res,200,{revision:current.revision+1});
   }
  }
  if(req.method==='POST'&&p==='/api/calls/prepare'){
   if(!configured())return reject(res,503,'Configure Telnyx credentials before placing live calls');
   const {accountId,contactId,phone:askedPhone,batchId}=await jsonBody(req,10_000);
   const core=getStore('core').data, records=getStore('records').data;
   const account=core.accounts.find(x=>x.id===accountId),contact=core.contacts.find(x=>x.id===contactId&&x.accountId===accountId);
   if(!account||!contact)return reject(res,404,'Account or contact missing');
   if(account.suppressed||['Do not call','Disqualified'].includes(account.status)||contact.suppressed)return reject(res,403,'Calling suppressed for this record');
   const phone=allowPhone(contact,records,askedPhone);if(!phone)return reject(res,422,'Phone is not a verified saved contact number');
   if(config.onlyUS&&!/^\+1\d{10}$/.test(phone))return reject(res,403,'Only +1 numbers allowed in current configuration');
   const batch=core.batches?.find(b=>b.id===batchId),sourceTaskId=batch?.sourceTaskId||'';
   const buyerCallback=core.tasks?.find(t=>t.id===sourceTaskId&&!t.done&&t.type==='Callback'&&t.contactId===contactId&&t.accountId===accountId);
   const gate=callEligibility(core,account,contact,records,{phone,windows:getStore('ops').data.callingWindows||{},sourceTaskId});
   if(!gate.eligible)return reject(res,403,gate.reason);
   const cadence=getStore('cadences'),row=cadence.data.enrollments.find(r=>r.accountId===accountId);
   if(row&&!buyerCallback&&(!['active','callback','blocked'].includes(row.status)||(row.status==='blocked'&&row.contactId===contactId)))return reject(res,403,'Buyer conversation or paused sequence owns the next action');
   if(batch&&(batch.status==='paused'||batch.identityNeedsReview||batch.entries&&!batch.entries.some(e=>e.accountId===accountId&&e.contactId===contactId&&e.status==='waiting')))return reject(res,403,'This list is paused, worked, or does not contain that exact person');
   if(stmts.activeCalls.all().length)return reject(res,409,'Another call is still open. Resolve it before continuing');
   if(db.prepare("SELECT id FROM call_attempts WHERE (status='ended' OR (status='failed' AND client_call_id IS NOT NULL)) AND disposition IS NULL LIMIT 1").get())return reject(res,409,'Save or reconcile the previous call outcome before starting another call');
   const latest=stmts.latestCalls.all(500).find(c=>c.contact_id===contactId);
   if(latest&&Date.now()-Date.parse(latest.created_at)<Number(getStore('ops').data.policy?.cooldownHours||24)*3600000&&row?.status!=='callback'&&!buyerCallback)return reject(res,429,'Contact is within the calling cooldown');
   if(stmts.pastDnc.get(contactId))return reject(res,403,'Contact previously requested do not call');
   const maxCalls=Math.max(1,Math.min(10,Number(getStore('ops').data.policy?.voiceMax)||3));
   if(stmts.attemptsForContact.get(contactId,new Date(Date.now()-30*86400_000).toISOString()).count >= maxCalls&&!buyerCallback)return reject(res,429,'Contact reached voice attempt limit over the last 30 days');
   if(stmts.activeCalls.all().length)return reject(res,409,'Another call is still open. Reconcile its real status before continuing');
   const id=crypto.randomUUID();
   db.exec('BEGIN IMMEDIATE');try{
    if(!row){enrollCadence(cadence.data,core,records,{accountId,contactId});saveStoreWithoutAudit('cadences',cadence.data);}
    else if(row.contactId!==contactId){row.contactId=contactId;if(row.status==='blocked')row.status='active';row.stepToken=crypto.randomUUID();saveStoreWithoutAudit('cadences',cadence.data);audit('explicit_stakeholder_selected',row.id,contactId);}
    stmts.insCall.run(id,accountId,contactId,phone,batchId||null,'prepared',new Date().toISOString());audit('call_prepared',id,`${accountId}:${contactId}`);db.exec('COMMIT');
   }catch(e){db.exec('ROLLBACK');throw e;}
   return json(res,201,{attemptId:id,phone,caller:phoneNormalize(config.caller)});
  }
  const callMatch=/^\/api\/calls\/([0-9a-f-]{36})\/(status|disposition|cancel)$/.exec(p);
  if(callMatch&&req.method==='POST'){
   const call=stmts.call.get(callMatch[1]);if(!call)return reject(res,404,'Call attempt missing');
   const b=await jsonBody(req,15_000);
   if(callMatch[2]==='cancel'){
    if(call.status!=='prepared')return reject(res,409,'Only prepared calls can be cancelled safely. Verify any connected call with Telnyx.');
    const changed=stmts.cancelCall.run(new Date().toISOString(),call.id);
    audit('call_cancelled',call.id,'Prepared call cancelled before dialing');
    return json(res,200,{ok:changed.changes===1,status:'failed'});
   }
   if(callMatch[2]==='status'){
    if(!['dialing','ringing','connected','ended','failed'].includes(b.status))return reject(res,422,'Invalid call state');
    if(['ended','failed'].includes(call.status)&&!['ended','failed'].includes(b.status))return reject(res,409,'Call already finished');
    const ranks={prepared:0,dialing:1,ringing:2,connected:3,ended:4,failed:4};if(ranks[b.status]<ranks[call.status])return json(res,200,{ok:true,status:call.status,ignored:true});
    db.exec('BEGIN IMMEDIATE');try{
     stmts.status.run(b.status,String(b.clientCallId||'').slice(0,160)||null,b.status,new Date().toISOString(),b.status,new Date().toISOString(),call.id);
     if(b.providerLegId){
      const same=db.prepare('SELECT id FROM call_attempts WHERE provider_leg_id=? AND id<>?').get(String(b.providerLegId),call.id);if(same)throw Error('Provider leg already bound to another call');
      db.prepare('UPDATE call_attempts SET provider_leg_id=?,provider_session_id=? WHERE id=?').run(String(b.providerLegId).slice(0,200),String(b.providerSessionId||'').slice(0,200),call.id);
      for(const row of db.prepare('SELECT id,payload FROM provider_events WHERE call_id IS NULL').all()){
       const event=JSON.parse(row.payload);if(event.payload?.call_leg_id===b.providerLegId){db.prepare('DELETE FROM provider_events WHERE id=?').run(row.id);applyProviderStatus(db,event);}
      }
     }
     db.exec('COMMIT');
    }catch(e){db.exec('ROLLBACK');throw e;}
    return json(res,200,{ok:true,status:b.status});
   }
   if(!['ended','failed'].includes(call.status))return reject(res,409,'End the call before logging disposition');
   if(call.disposition){
    if(call.disposition===b.disposition&&String(call.note||'')===String(b.note||''))return json(res,200,{ok:true,duplicate:true,cadenceAdvanced:true});
    return reject(res,409,'A different disposition is already logged');
   }
   if(!['Decision-maker','Gatekeeper','Wrong stakeholder','No answer','Voicemail','Callback','Requested email','Not interested','Wrong number','Do not call','Busy'].includes(b.disposition))return reject(res,422,'Invalid disposition');
   if(b.followUpDue&&!validDate(b.followUpDue))return reject(res,422,'Invalid follow-up date');
   if(b.disposition==='Callback'&&(!b.followUpDue||!b.followUpAt||!b.timezone))return reject(res,422,'Record the exact callback date, time and time zone');
   const cdNow=getStore('cadences'),record=structuredClone(cdNow.data),core=structuredClone(getStore('core').data);
   const batch=core.batches?.find(x=>x.id===call.batch_id);
   let nextTouch;
   if(b.nextTouchAt){
    const when=new Date(typeof b.nextTouchAt==='string'?b.nextTouchAt:NaN);
    if(!batch?.sourceListId||['Callback','Do not call'].includes(b.disposition)||!(when.getTime()>Date.now()))return reject(res,422,'Choose a future next touch for this list call');
    nextTouch={id:'next-touch:'+call.id,accountId:call.account_id,contactId:call.contact_id,title:'Follow up after call',type:'Follow-up',due:currentDay(when),dueAt:when.toISOString(),owner:'You',done:false,sourceId:call.id};
   }
   let active=record.enrollments.find(row=>row.accountId===call.account_id);
   const resultMap={'Decision-maker':'connected','Gatekeeper':'gatekeeper','Wrong stakeholder':'wrong_stakeholder','No answer':'no_answer','Voicemail':'voicemail','Callback':'callback','Requested email':'requested_email','Not interested':'not_interested','Wrong number':'wrong_number','Do not call':'opt_out','Busy':'busy'};
   const result=resultMap[b.disposition];
   let output;
   try{
    if(!active)active=enrollCadence(record,core,getStore('records').data,{accountId:call.account_id,contactId:call.contact_id});
    // Disposition belongs to the exact person dialed, including explicit list overrides.
    active.contactId=call.contact_id;
    output=actCadence(record,core,getStore('records').data,{enrollmentId:active.id,stepToken:active.stepToken,result,phone:call.phone,channel:'call',note:String(b.note||'')||(result==='opt_out'?'Do not call confirmed by operator':''),due:b.followUpDue||'',dueAt:b.followUpAt||'',timezone:b.timezone||'',eventId:'telnyx:'+call.id});
    core.callEvents??=[];core.callEvents.push({id:'telnyx:'+call.id,telnyxAttemptId:call.id,accountId:call.account_id,contactId:call.contact_id,batchId:call.batch_id,disposition:b.disposition,date:currentDay(new Date(call.created_at)),time:call.created_at,note:String(b.note||''),dm:result==='connected',qualified:false,due:b.followUpDue||'',dueAt:b.followUpAt||'',timezone:b.timezone||'',source:'operator-telnyx',connectedAt:call.connected_at});
     const entry=batch?.entries?.find(e=>e.contactId===call.contact_id);if(entry)entry.status='worked';if(batch?.sourceTaskId){const promised=core.tasks.find(t=>t.id===batch.sourceTaskId);if(promised){promised.done=true;promised.completedBy='telnyx:'+call.id;}}
    synchronizeTasks(core);
     if(nextTouch)core.tasks.push(nextTouch);
   }catch(e){return reject(res,422,e.message);}
   db.exec('BEGIN IMMEDIATE');try{
    stmts.dispo.run(b.disposition,String(b.note||'').slice(0,4000),Math.max(0,Math.round(Number(b.seconds)||0)),0,b.followUpDue||null,call.id);
    saveStoreWithoutAudit('cadences',record);saveStoreWithoutAudit('core',core);audit('call_disposition',call.id,JSON.stringify({disposition:b.disposition,eventId:'telnyx:'+call.id}));db.exec('COMMIT');
   }catch(e){db.exec('ROLLBACK');throw e;}
   return json(res,200,{ok:true,cadenceAdvanced:true,cadenceAttention:''});
  }
  return reject(res,404,'Not found');
 }catch(e){console.error(e); if(!res.headersSent)reject(res,e.status||500,e.status?e.message:'Request failed');else res.end();}
});
server.listen(config.port,process.env.CRM_HOST||'127.0.0.1',()=>console.log(`Madebeam CRM running at http://localhost:${config.port} (DB: ${dbLocation})`));

for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>{server.close(()=>{db.close();process.exit(0)});server.closeAllConnections();});
