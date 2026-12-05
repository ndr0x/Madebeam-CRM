import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const dotEnv=path.join(root,'.env');
if(fs.existsSync(dotEnv))for(const raw of fs.readFileSync(dotEnv,'utf8').split(/\r?\n/)){
 const match=/^([A-Z][A-Z0-9_]*)=(.*)$/.exec(raw.trim());
 if(match&&process.env[match[1]]===undefined)process.env[match[1]]=match[2].replace(/^['"]|['"]$/g,'');
}
const args=process.argv.slice(2);
const filename=args.find(a=>!a.startsWith('--'));
const dryRun=args.includes('--dry-run');
if(!filename){console.error('Usage: npm run restore -- backup.json [--dry-run]\nStop the CRM server before running a real restore.');process.exit(1)}
const raw=JSON.parse(fs.readFileSync(path.resolve(filename),'utf8'));
for(const namespace of ['core','ops','records']){
 if(!raw[namespace]||typeof raw[namespace].data!=='object'||raw[namespace].data===null||Array.isArray(raw[namespace].data))throw Error('Invalid '+namespace+' workspace in backup');
}
if(!Array.isArray(raw.core.data.accounts)||!Array.isArray(raw.core.data.contacts)||!Array.isArray(raw.core.data.callEvents))throw Error('Core workspace is missing required collections');
if(raw.callAttempts!==undefined&&!Array.isArray(raw.callAttempts))throw Error('Invalid callAttempts in backup');
if(raw.auditLog!==undefined&&!Array.isArray(raw.auditLog))throw Error('Invalid auditLog in backup');
if(raw.noteAttachments!==undefined&&!Array.isArray(raw.noteAttachments))throw Error('Invalid noteAttachments in backup');
const dbPath=path.resolve(root,process.env.CRM_DB_PATH||'./data/madebeam.sqlite');
const calls=raw.callAttempts||[],logs=raw.auditLog||[];
console.log(`Restore preview: ${raw.core.data.accounts.length} accounts, ${raw.core.data.contacts.length} contacts, ${(raw.core.data.tasks||[]).length} tasks, ${calls.length} calls, ${logs.length} audit entries`);
if(dryRun){console.log('Dry run complete, no changes made.');process.exit(0)}
if(raw.schema!=='madebeam-crm-v2')throw Error('Full restore requires a madebeam-crm-v2 backup, including the call ledger.');
if(!fs.existsSync(dbPath))throw Error('CRM database not found: '+dbPath+'. Start the application once before restoring.');
const db=new DatabaseSync(dbPath);
db.exec("VACUUM INTO '"+(dbPath+'.pre-restore-'+Date.now()+'.sqlite').replaceAll("'","''")+"'");
db.exec('PRAGMA busy_timeout=1500; BEGIN IMMEDIATE;');
try {
 const previousRevisions=Object.fromEntries(db.prepare('SELECT namespace,revision FROM workspace_stores').all().map(r=>[r.namespace,r.revision]));
 const put=db.prepare('INSERT INTO workspace_stores(namespace,data,revision,saved_at) VALUES(?,?,?,?)');
 db.exec('CREATE TABLE IF NOT EXISTS note_attachments(id TEXT PRIMARY KEY,name TEXT NOT NULL,mime TEXT NOT NULL,data BLOB NOT NULL,created_at TEXT NOT NULL)');
 db.exec('DELETE FROM workspace_stores; DELETE FROM call_attempts; DELETE FROM audit_log; DELETE FROM note_attachments; DELETE FROM provider_events; DELETE FROM note_drafts; DELETE FROM schema_migrations;');
 const at=new Date().toISOString();
 for(const name of ['core','ops','records'])put.run(name,JSON.stringify(raw[name].data),Math.max(Number(raw[name].revision)||0,previousRevisions[name]||0)+1,at);
 if(raw.cadences?.data)put.run('cadences',JSON.stringify(raw.cadences.data),Math.max(Number(raw.cadences.revision)||0,previousRevisions.cadences||0)+1,at);
 for(const name of ['lists','listImports'])if(raw[name]?.data)put.run(name,JSON.stringify(raw[name].data),Math.max(Number(raw[name].revision)||0,previousRevisions[name]||0)+1,at);
 const cols=['id','account_id','contact_id','phone','batch_id','status','client_call_id','created_at','connected_at','ended_at','disposition','note','duration_seconds','qualified','follow_up_due','provider_leg_id','provider_session_id'];
 const ins=db.prepare(`INSERT INTO call_attempts(${cols.join(',')}) VALUES(${cols.map(()=>'?').join(',')})`);
 for(const c of calls)ins.run(...cols.map(k=>c[k]??null));
 const draft=db.prepare('INSERT INTO note_drafts(account_id,text,revision,updated_at) VALUES(?,?,?,?)');
 for(const d of raw.noteDrafts||[]){if(typeof d.text!=='string'||d.text.length>5000)throw Error('Invalid note draft');draft.run(d.account_id,d.text,(Number(d.revision)||0)+1,d.updated_at);}
 const provider=db.prepare('INSERT INTO provider_events(id,call_id,payload,occurred_at,received_at) VALUES(?,?,?,?,?)');
 for(const e of raw.providerEvents||[])provider.run(e.id,e.call_id||null,e.payload,e.occurred_at,e.received_at);
 const audit=db.prepare('INSERT INTO audit_log(id,event,ref,details,at) VALUES(?,?,?,?,?)');
 for(const a of logs)audit.run(a.id,a.event,a.ref??null,a.details??null,a.at);
 const attach=db.prepare('INSERT INTO note_attachments(id,name,mime,data,created_at) VALUES(?,?,?,?,?)');
 for(const a of raw.noteAttachments||[]){
  if(!/^[0-9a-f-]{36}$/i.test(a.id)||typeof a.name!=='string'||typeof a.mime!=='string'||typeof a.data!=='string')throw Error('Invalid backup attachment');
  const binary=Buffer.from(a.data,'base64');if(binary.length>1_048_576)throw Error('Backup attachment is too large');
  attach.run(a.id,a.name,a.mime,binary,a.created_at||new Date().toISOString());
 }
 db.exec('COMMIT;');
 console.log('Restore complete. Restart the CRM server.');
} catch(e){db.exec('ROLLBACK;');throw e} finally{db.close()}
