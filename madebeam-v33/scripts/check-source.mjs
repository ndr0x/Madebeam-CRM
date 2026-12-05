import fs from 'node:fs';import path from 'node:path';import vm from 'node:vm';import {spawnSync} from 'node:child_process';
const root=path.resolve(import.meta.dirname,'..');let files=0;
for(const dir of ['server','src','scripts','tests','public/assets','production'])for(const f of fs.readdirSync(path.join(root,dir),{withFileTypes:true})){
 if(!f.isFile()||!/[.](?:mjs|js)$/.test(f.name))continue;
 const result=spawnSync(process.execPath,['--check',path.join(root,dir,f.name)],{encoding:'utf8'});if(result.status!==0)throw Error(result.stderr);files++;
}
const bridge=spawnSync(process.execPath,['--check',path.join(root,'public/runtime-bridge.js')],{encoding:'utf8'});if(bridge.status!==0)throw Error(bridge.stderr);files++;
const html=fs.readFileSync(path.join(root,'public/index.html'),'utf8');let inline=0;
for(const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi))if(!/\bsrc\s*=|application\/json/.test(match[1])){new vm.Script(match[2],{filename:'index-inline-'+(++inline)});}
console.log(`Syntax verified: ${files} source files and ${inline} inline scripts.`);
