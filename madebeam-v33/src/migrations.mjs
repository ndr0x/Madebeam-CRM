import path from 'node:path';
import fs from 'node:fs';
import {migrateCadences,newCadenceStore} from './revenue-cadences.mjs';
import {synchronizeTasks} from './operations.mjs';

export function migrateDatabase(db,dbPath){
 db.exec('CREATE TABLE IF NOT EXISTS schema_migrations(version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL, backup_path TEXT)');
 if(db.prepare('SELECT version FROM schema_migrations WHERE version=2').get())return {changed:false};
 const rows=db.prepare('SELECT namespace,data,revision FROM workspace_stores').all();
 let backupPath=null;
 if(rows.length){
  backupPath=dbPath+'.pre-v34-'+Date.now()+'.sqlite';
  if(path.dirname(path.resolve(backupPath))!==path.dirname(path.resolve(dbPath))||fs.existsSync(backupPath))throw Error('Unsafe migration snapshot path');
  db.exec("VACUUM INTO '"+backupPath.replaceAll("'","''")+"'");
 }
 const data=Object.fromEntries(rows.map(r=>[r.namespace,JSON.parse(r.data)])),core=data.core||{accounts:[],contacts:[],tasks:[],callEvents:[]},cad=data.cadences||newCadenceStore();
 if(data.cadences)migrateCadences(cad,core,data.records||{});
 for(const b of core.batches||[])if(!b.entries&&b.source==='manual-records'){b.identityNeedsReview=true;b.status='paused';}
 synchronizeTasks(core);
 db.exec('BEGIN IMMEDIATE');
 try{
  const put=db.prepare('INSERT INTO workspace_stores(namespace,data,revision,saved_at) VALUES(?,?,1,?) ON CONFLICT(namespace) DO UPDATE SET data=excluded.data,revision=workspace_stores.revision+1,saved_at=excluded.saved_at');
  const at=new Date().toISOString();
  if(data.core)put.run('core',JSON.stringify(core),at);
  if(data.cadences)put.run('cadences',JSON.stringify(cad),at);
  db.prepare('INSERT INTO schema_migrations VALUES(2,?,?)').run(at,backupPath);
  db.prepare('INSERT INTO audit_log(event,ref,details,at) VALUES(?,?,?,?)').run('migration','v34','Calling + Social; original SQLite snapshot retained',at);
  db.exec('COMMIT');
 }catch(e){db.exec('ROLLBACK');throw e;}
 return {changed:true,backupPath};
}
