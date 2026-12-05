import {once} from 'node:events';
import {rm} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
export const syntheticCallingWindows={NY:{startMinute:0,endMinute:1440,weekdays:['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],reviewedBy:'synthetic test fixture',reviewedAt:'2026-10-30',reference:'Fictional test only; not a real calling policy'}};
export async function stopTestServer(child, directory) {
 if(child&&child.exitCode===null&&child.signalCode===null){const done=once(child,'exit');child.kill('SIGTERM');await done;}
 const resolved=path.resolve(directory),temp=path.resolve(os.tmpdir())+path.sep;
 if(!resolved.startsWith(temp)||!path.basename(resolved).startsWith('madebeam-'))throw Error('Refusing cleanup outside an isolated Madebeam test directory');
 await rm(resolved,{recursive:true,force:true,maxRetries:15,retryDelay:100});
}

export async function waitForTestServer(child, probe, timeoutMs=20000) {
 const deadline=Date.now()+timeoutMs;
 while(Date.now()<deadline){
  if(child.exitCode!==null||child.signalCode!==null)throw Error('Test server exited before readiness: '+child.exitCode);
  try{if((await probe()).status===200)return;}catch{}
  await new Promise(resolve=>setTimeout(resolve,50));
 }
 throw Error('Test server did not become ready within '+timeoutMs+'ms');
}
