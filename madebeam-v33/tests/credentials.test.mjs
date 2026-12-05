import {stopTestServer} from './helpers.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { fileURLToPath } from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const randomPort=()=>new Promise((resolve,reject)=>{
  const s=net.createServer();s.listen(0,'127.0.0.1',()=>{const n=s.address().port;s.close(()=>resolve(n));});s.on('error',reject);
});

test('a private login installs once, cannot be overwritten, and authenticates without project credentials',async()=>{
 const tmp=mkdtempSync(path.join(os.tmpdir(),'madebeam-private-login-'));
 const installed=path.join(tmp,'profile','credentials.env');
 const supplied=path.join(tmp,'downloaded.env');
 const username='madebeam-admin';
 const password='generated-test-secret-keep-private-0385';
 writeFileSync(supplied,`CRM_USERNAME=${username}\nCRM_PASSWORD=${password}\n`);
 const env={...process.env,CRM_CONFIG_PATH:installed};
 delete env.CRM_USERNAME;delete env.CRM_PASSWORD;
 const install=()=>spawnSync(process.execPath,['scripts/install-credentials.mjs',supplied],{cwd:root,env,encoding:'utf8'});
 let server;
 try{
   assert.equal(install().status,0);
   assert.equal(install().status,0,'installing the same credentials should not rotate the password');
   assert.equal(readFileSync(installed,'utf8'),readFileSync(supplied,'utf8'));
   writeFileSync(supplied,'CRM_USERNAME=madebeam-admin\nCRM_PASSWORD=another-strong-test-password-123\n');
   assert.notEqual(install().status,0,'a future build must never overwrite a different password');
   assert.match(readFileSync(installed,'utf8'), /generated-test-secret/);
   const port=await randomPort();
   server=spawn(process.execPath,['--disable-warning=ExperimentalWarning','server/server.mjs'],{
     cwd:root,env:{...env,PORT:String(port),CRM_DB_PATH:path.join(tmp,'database.sqlite'),TELNYX_API_KEY:'',TELNYX_TELEPHONY_CREDENTIAL_ID:'',TELNYX_CALLER_ID:''},stdio:'ignore'
   });
   const url=`http://127.0.0.1:${port}/api/health`;
   const auth='Basic '+Buffer.from(`${username}:${password}`).toString('base64');
   let response;
   for(let i=0;i<80;i++) {
     try {response=await fetch(url,{headers:{Authorization:auth}});if(response.status===200)break;} catch {}
     await new Promise(r=>setTimeout(r,50));
   }
   assert.equal(response?.status,200,'server must load the installed private credentials file');
   assert.equal((await fetch(url)).status,401);
   assert.equal((await fetch(url,{headers:{Authorization:'Basic '+Buffer.from(`${username}:bad`).toString('base64')}})).status,401);
 } finally {
   await stopTestServer(server,tmp);
 }
});
