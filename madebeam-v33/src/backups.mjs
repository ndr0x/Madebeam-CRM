import fs from 'node:fs';import path from 'node:path';
/** At most one local SQLite recovery snapshot per UTC date. No automatic deletions. */
export function dailySnapshot(db,dbPath,now=new Date()){
 const directory=path.join(path.dirname(dbPath),'backups'),file=path.join(directory,'madebeam-'+now.toISOString().slice(0,10)+'.sqlite');
 if(fs.existsSync(file)||!db.prepare('SELECT 1 FROM workspace_stores LIMIT 1').get())return {created:false,file};
 fs.mkdirSync(directory,{recursive:true});db.exec("VACUUM INTO '"+file.replaceAll("'","''")+"'");return {created:true,file};
}
