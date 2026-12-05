import {spawnSync} from 'node:child_process';import path from 'node:path';import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),assets=path.join(root,'assets/icon-set'),dist=path.join(root,'web');
for(const script of ['build.mjs','build-control-icons.mjs','build-atlas.mjs']){const result=spawnSync(process.execPath,[path.join(assets,script),'--dist',dist],{cwd:root,stdio:'inherit'});if(result.status!==0)process.exit(result.status||1);}
