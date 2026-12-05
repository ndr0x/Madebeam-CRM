import {env} from 'cloudflare:workers';
import {handlePrivateStaging} from '../madebeam-v33/production/private-staging.mjs';
const files=import.meta.glob('../madebeam-v33/public/**/*',{eager:true,query:'?raw',import:'default'}) as Record<string,string>;
const reactShell=import.meta.glob('../frontend/dist/index.html',{eager:true,query:'?raw',import:'default'}) as Record<string,string>;
const key=(p:string)=>'../madebeam-v33/public'+p;
const mime=(p:string)=>p.endsWith('.js')?'text/javascript; charset=utf-8':p.endsWith('.css')?'text/css; charset=utf-8':p.endsWith('.svg')?'image/svg+xml':'text/html; charset=utf-8';
const assets={async text(p:string){const value=p==='/v0196/index.html'?reactShell['../frontend/dist/index.html']:files[key(p)];if(value===undefined)throw Object.assign(Error('Asset not found'),{status:404});return value;},async get(p:string){return files[key(p)]===undefined?{status:404,headers:{},body:'Not found'}:{status:200,headers:{'Content-Type':mime(p)},body:files[key(p)]};},async response(p:string){const out=await assets.get(p);return new Response(out.body,{status:out.status,headers:out.headers});}};
export const crmRequest=(request:Request)=>handlePrivateStaging(request,env,assets);
