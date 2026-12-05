import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {CONTROL_IDS,CONTROL_NAMES,CONTROL_FAMILIES,controlFamily,controlIconName} from '../web/control-icons.js';
import {CONTROL_ICON_REGISTRY,resolveIcon,renderIcon} from '../web/icons.js';
const input=(id='',name='',dataset={},type='select-one')=>({id,name,dataset,type});
test('approved control icons use field identity and stay independent of labels and contact names',()=>{
 assert.equal(controlFamily(input('','personId')),'contact');
 assert.equal(controlIconName('contact','p-olivia'),'control-teams');
 assert.equal(controlFamily(input('','startTime')),'time');assert.equal(controlFamily(input('','endTime')),'time');
 assert.equal(controlFamily(input('','',{dealStage:'d1'})),'deal-stage');
 assert.equal(controlFamily(input('call-history-outcome')),'outcome');
 assert.equal(controlFamily(input('','',{},'date')),'date');
 assert.equal(controlFamily(input('','', {iconFamily:'owner'})),'owner');
 assert.equal(controlFamily(input('unknown','unknown')),null);assert.equal(controlIconName(null,'Meeting'),null);
 assert.equal(controlFamily(input('constructor','__proto__')),null);assert.equal(controlIconName('__proto__','constructor'),null);
});
test('event and deal selections follow the approved value mapping while contacts and times retain their identity',()=>{
 assert.deepEqual(['Meeting','Call','Follow-up','Focus'].map(v=>controlIconName('event',v)),['calendar','phone','control-checklist','focus']);
 assert.deepEqual(['Lead','Qualified','Proposal','Negotiation','Won'].map(v=>controlIconName('deal-stage',v)),['control-stage-lead','control-stage-qualified','control-stage-proposal','control-stage-negotiation','task-complete']);
 assert.equal(controlIconName('deal-stage','Unfamiliar stage'),'control-status');
 for(const value of ['09:00','24:00'])assert.equal(controlIconName('time',value),'clock');
 for(const value of ['','p-1'])assert.equal(controlIconName('contact',value),'control-teams');
 assert.equal(controlIconName('action','Email'),'mail');assert.equal(controlIconName('color','purple'),'control-paint');
});
test('all declared field families and values resolve without a grid fallback',()=>{
 for(const family of [...Object.values(CONTROL_IDS),...Object.values(CONTROL_NAMES)])assert.ok(CONTROL_FAMILIES[family],family);
 for(const [family,definition] of Object.entries(CONTROL_FAMILIES))for(const value of ['',...Object.keys(definition.values||{})]){
  const name=controlIconName(family,value);assert.ok(resolveIcon(name));assert.notEqual(name,'grid');assert.match(renderIcon(name),name==='sequence'||name==='phone'?/data-icon-origin="custom"/:/data-icon-origin="exact"/);
 }
});
test('nine dropdown additions preserve exact extracted SVG geometry and original viewBoxes',()=>{
 const refs=JSON.parse(fs.readFileSync(new URL('../assets/icon-set/control-source-references.json',import.meta.url),'utf8'));
 assert.equal(Object.keys(CONTROL_ICON_REGISTRY).length,9);
 for(const i of Object.values(CONTROL_ICON_REGISTRY)){
  const source=refs[i.sourceIds[0]];assert.equal(i.kind,'exact');assert.equal(i.viewBox,source.viewBox);
  assert.equal(i.body,source.svg.replace(/^<svg\b[^>]*>/,'').replace(/<\/svg>$/,''));
 }
});

test('outcome and contact-stage controls use value-specific Linear icons in both inspector variants',()=>{
 assert.equal(controlFamily(input('','',{personStage:'p1'})),'contact-stage');
 assert.equal(controlFamily(input('person-stage')),'contact-stage');
 assert.equal(controlIconName('outcome',''),'filter');
 assert.equal(controlIconName('outcome','Connected'),'task-complete');
 assert.equal(controlIconName('outcome','Voicemail'),'headphones');
 assert.equal(controlIconName('contact-stage','New'),'control-stage-qualified');
 assert.equal(controlIconName('contact-stage','Contacted'),'control-stage-proposal');
 assert.equal(controlIconName('contact-stage','Qualified'),'task-complete');
 for(const family of ['outcome','contact-stage'])for(const value of Object.keys(CONTROL_FAMILIES[family].values)){
  const name=controlIconName(family,value);assert.notEqual(name,'control-status');assert.equal(resolveIcon(name).kind,'exact');
 }
});
