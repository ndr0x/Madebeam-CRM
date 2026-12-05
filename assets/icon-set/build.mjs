import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {groups,exact,derivedSources,aliases,reviewNames,revisionNames,customDefinitions} from './source/definitions.mjs';
import {placementGroups} from './source/placements.mjs';
const root=path.dirname(fileURLToPath(import.meta.url));
const referenceFile=fs.existsSync(path.join(root,'../research/reference-library.json'))?path.join(root,'../research/reference-library.json'):path.join(root,'source-reference-catalog.json');
const atlas=JSON.parse(fs.readFileSync(referenceFile,'utf8'));
const references=new Map(atlas.icons.map(x=>[x.id,x]));
const body=s=>s.replace(/^<svg\b[^>]*>/,'').replace(/<\/svg>$/,'');
export const fingerprint=(viewBox,content)=>crypto.createHash('sha256').update(JSON.stringify({viewBox,body:content})).digest('hex');
const getRef=name=>{const r=references.get(exact[name]||derivedSources[name]);if(!r)throw Error('Missing exact source '+name);return {...r,body:body(r.svg)};};
const extensions=customDefinitions(getRef);
// User-supplied artwork replaces the shared semantic keys, including aliases.
// Keep the source files untouched; only contextual paint is normalized.
const supplied={phone:'attio-video-icon-original.svg',sequence:'attio-icon-filled.svg'};
const suppliedDefinitions=Object.fromEntries(Object.entries(supplied).map(([name,file])=>{
  const svg=fs.readFileSync(path.join(root,'source/supplied',file),'utf8').trim();
  const viewBox=svg.match(/\bviewBox="([^"]+)"/)?.[1];
  const content=body(svg).replace(/<!--[\s\S]*?-->/g,'').replaceAll('var(--color)','currentColor').trim();
  if(!viewBox||/<(?:script|image|use|foreignObject|iframe)\b|\bon\w+=|url\(/i.test(content))throw Error('Unsupported supplied SVG '+file);
  return [name,{viewBox,body:content,editable:content,kind:'custom',sourceIds:[],sourceFile:'source/supplied/'+file,meaning:name==='phone'?'Calling and call actions — supplied Attio artwork':'Campaigns and sequences — supplied Attio artwork'}];
}));
const icons={};
for(const [family,names] of Object.entries(groups))for(const name of names.split(' ')){
  const source=exact[name]?getRef(name):null,extension=extensions[name];
  if(!source&&!extension)throw Error('Missing drawing '+name);
  const definition=suppliedDefinitions[name]||(source?{viewBox:source.viewBox,body:source.body,kind:'exact',sourceIds:[source.id],sourceLabel:source.name}:{viewBox:'0 0 16 16',...extension,sourceIds:extension.sourceIds||[]});
  const placements=Object.entries(placementGroups).filter(([,p])=>p.icons[name]).map(([area,p])=>({area,routes:p.routes,slot:p.icons[name]}));
  icons[name]={name,family,...definition,fill:'currentColor',stroke:'none',geometryFingerprint:fingerprint(definition.viewBox,definition.body),placements,review:reviewNames.includes(name),revised:revisionNames.includes(name)};
  if(!placements.length)throw Error('Unplaced icon '+name);
}
if(Object.keys(icons).length!==80)throw Error('Expected 80 canonical icons');
if(new Set(Object.values(icons).map(i=>i.geometryFingerprint)).size!==80)throw Error('Duplicate canonical geometry');
for(const [alias,name] of Object.entries(aliases))if(!icons[name])throw Error('Broken alias '+alias);
const svg=i=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${i.viewBox}" fill="currentColor" stroke="none" aria-hidden="true">${i.body}</svg>\n`;
for(const dir of ['svg','editable'])fs.mkdirSync(path.join(root,dir),{recursive:true});
for(const i of Object.values(icons)){
  fs.writeFileSync(path.join(root,'svg',i.name+'.svg'),svg(i));
  fs.writeFileSync(path.join(root,'editable',i.name+'.svg'),svg({...i,body:i.editable||i.body}));
}
// Editable constructions are not duplicated in the runtime registry.
const registry=Object.fromEntries(Object.entries(icons).map(([name,{editable,...i}])=>[name,i]));
const old=JSON.parse(fs.readFileSync(path.join(root,'source/legacy-icons.json'),'utf8'));
const legacy=Object.fromEntries(Object.entries(old.icons).filter(([name])=>!registry[name]&&!aliases[name]).map(([name,body])=>[name,{name,body,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',kind:'legacy',source:old.names[name]}]));
const summary={version:'1.2.0',date:'2026-10-25',canonical:80,exact:Object.values(icons).filter(x=>x.kind==='exact').length,derived:Object.values(icons).filter(x=>x.kind==='derived').length,custom:Object.values(icons).filter(x=>x.kind==='custom').length};
fs.writeFileSync(path.join(root,'icon-registry.json'),JSON.stringify({summary,icons:registry,aliases},null,2));
fs.writeFileSync(path.join(root,'placement-manifest.json'),JSON.stringify({summary,areas:placementGroups,icons:Object.fromEntries(Object.entries(registry).map(([name,i])=>[name,{kind:i.kind,sourceIds:i.sourceIds,geometryFingerprint:i.geometryFingerprint,placements:i.placements}]))},null,2));
fs.writeFileSync(path.join(root,'source-references.json'),JSON.stringify(Object.fromEntries([...new Set(Object.values(icons).flatMap(i=>i.sourceIds))].map(id=>[id,references.get(id)])),null,2));
const runtime=`// Madebeam icon production set v1. Generated by production/build.mjs.\nexport const ICON_REGISTRY=${JSON.stringify(registry)};\nexport const ICON_ALIASES=${JSON.stringify(aliases)};\nexport const ICON_SUMMARY=${JSON.stringify(summary)};\nexport const LEGACY_ICON_REGISTRY=${JSON.stringify(legacy)};\nexport const ICONS=Object.fromEntries([...Object.entries(ICON_REGISTRY).map(([n,i])=>[n,i.body]),...Object.entries(ICON_ALIASES).map(([n,target])=>[n,ICON_REGISTRY[target].body]),...Object.entries(LEGACY_ICON_REGISTRY).map(([n,i])=>[n,i.body])]);\nexport const ICON_NAMES=Object.fromEntries(Object.keys(ICONS).map(n=>[n,LEGACY_ICON_REGISTRY[n]?'legacy/'+n:'madebeam/'+(ICON_ALIASES[n]||n)]));\nlet instance=0;\nexport function resolveIcon(name){const canonical=ICON_ALIASES[name]||name;const icon=ICON_REGISTRY[canonical]||LEGACY_ICON_REGISTRY[canonical];if(!icon)throw new Error('Unknown Madebeam icon: '+name);return icon;}\nexport function renderIcon(name,cls=''){const i=resolveIcon(name);const prefix='mbi-'+(++instance)+'-';let content=i.body.replace(/\\bid="([^\"]+)"/g,(_,id)=>'id="'+prefix+id+'"').replace(/url\\(#([^)]+)\\)/g,(_,id)=>'url(#'+prefix+id+')');const safe=String(cls).replace(/[&<>\"]/g,'');return '<svg class="icon '+safe+'" data-icon="'+i.name+'" data-icon-origin="'+i.kind+'" viewBox="'+i.viewBox+'" fill="'+i.fill+'" stroke="'+i.stroke+'" aria-hidden="true" focusable="false">'+content+'</svg>';}\nconst outcomeMap={'connected':'call-connected','in-progress':'call-connected','answered':'call-connected','meeting booked':'calendar-check','no answer':'call-no-answer','no-answer':'call-no-answer','voicemail':'voicemail','busy':'call-busy','failed':'call-failed','error':'call-failed','canceled':'call-canceled','cancelled':'call-canceled','not interested':'call-not-interested','do not call':'call-dnc','completed':'call-end','ringing':'call-ringing','connecting':'call-ringing','initiated':'call-ringing'};\nexport const outcomeIcon=value=>outcomeMap[String(value||'').toLowerCase()]||'phone';\nexport const phaseIcon=value=>({idle:'phone',ringing:'call-ringing',connected:'call-connected',wrap:'call-wrap-up',paused:'pause',done:'call-end',failed:'call-failed',error:'call-failed',connecting:'call-ringing'}[value]||'phone');\n`;
fs.writeFileSync(path.join(root,'icons.js'),runtime);
const distIndex=process.argv.indexOf('--dist');
const stage=distIndex>=0?path.resolve(process.argv[distIndex+1]):path.join(root,'../staging/crm/dist');
if(fs.existsSync(stage))fs.writeFileSync(path.join(stage,'icons.js'),runtime);
console.log(JSON.stringify({...summary,semanticPlacements:Object.values(icons).reduce((n,i)=>n+i.placements.length,0)},null,2));
