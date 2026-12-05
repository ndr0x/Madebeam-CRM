import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url));
const catalog=JSON.parse(fs.readFileSync(path.join(root,'source-reference-catalog.json'),'utf8')).icons;
const approved=JSON.parse(fs.readFileSync(path.join(root,'source/control-reference-map.json'),'utf8'));
const fingerprint=(viewBox,body)=>crypto.createHash('sha256').update(JSON.stringify({viewBox,body})).digest('hex');
const refs={},registry={};
for(const [name,{id,slot}] of Object.entries(approved)){
 const source=catalog.find(r=>r.id===id);if(!source)throw Error('Missing control source '+id);
 refs[id]=source;const body=source.svg.replace(/^<svg\b[^>]*>/,'').replace(/<\/svg>$/,'');
 registry[name]={name,family:'Approved dropdown references',viewBox:source.viewBox,body,fill:'currentColor',stroke:'none',kind:'exact',sourceIds:[id],sourceLabel:source.name,geometryFingerprint:fingerprint(source.viewBox,body),placements:[{area:'Dropdown controls',routes:['all'],slot}]};
 const dir=path.join(root,'svg/controls');fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,name+'.svg'),source.svg+'\n');
}
fs.writeFileSync(path.join(root,'control-icon-registry.json'),JSON.stringify({version:'1.2.0',approved:true,icons:registry},null,2));
fs.writeFileSync(path.join(root,'control-source-references.json'),JSON.stringify(refs,null,2));
let runtime=fs.readFileSync(path.join(root,'icons.js'),'utf8');
runtime='export const CONTROL_ICON_REGISTRY='+JSON.stringify(registry)+';\n'+runtime;
runtime=runtime.replace('Object.fromEntries([...Object.entries(ICON_REGISTRY)','Object.fromEntries([...Object.entries(CONTROL_ICON_REGISTRY).map(([n,i])=>[n,i.body]),...Object.entries(ICON_REGISTRY)');
runtime=runtime.replace('const icon=ICON_REGISTRY[canonical]||LEGACY_ICON_REGISTRY[canonical]','const icon=ICON_REGISTRY[canonical]||CONTROL_ICON_REGISTRY[canonical]||LEGACY_ICON_REGISTRY[canonical]');
fs.writeFileSync(path.join(root,'icons.js'),runtime);
const at=process.argv.indexOf('--dist'),dist=at>=0?path.resolve(process.argv[at+1]):path.resolve(root,'../../dist');
fs.writeFileSync(path.join(dist,'icons.js'),runtime);
fs.copyFileSync(path.join(root,'source/control-policy.mjs'),path.join(dist,'control-icons.js'));
fs.copyFileSync(path.join(root,'source/design-view.mjs'),path.join(dist,'design.js'));
console.log('Registered '+Object.keys(registry).length+' approved exact Linear dropdown references; 80-icon core retained.');
