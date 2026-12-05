import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {fileURLToPath} from 'node:url';
import {ICON_REGISTRY,ICON_ALIASES,LEGACY_ICON_REGISTRY,resolveIcon,renderIcon,outcomeIcon,phaseIcon} from '../web/icons.js';
import {callsView,callStage} from '../web/calls-workbench.js';
import {createSeed} from '../web/data.js';
import {normalizePreferences} from '../web/preferences.js';
import {settingsView} from '../web/settings-view.js';
import {peopleDrawer} from '../web/people.js';
import {escapeHtml as e} from '../web/core.js';
import {solidHandset} from '../assets/icon-set/source/geometry.mjs';
const crm=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');const root=path.join(crm,'assets/icon-set');
const references=JSON.parse(fs.readFileSync(path.join(root,'source-reference-catalog.json'),'utf8')).icons;
const digest=(viewBox,body)=>crypto.createHash('sha256').update(JSON.stringify({viewBox,body})).digest('hex');
const strip=s=>s.replace(/^<svg\b[^>]*>/,'').replace(/<\/svg>$/,'');
test('80 distinct canonical vector geometries are present with placements and editable files',()=>{
 assert.equal(Object.keys(ICON_REGISTRY).length,80);assert.equal(new Set(Object.values(ICON_REGISTRY).map(i=>i.geometryFingerprint)).size,80);
 for(const i of Object.values(ICON_REGISTRY)){assert.ok(i.placements.length,i.name);assert.equal(digest(i.viewBox,i.body),i.geometryFingerprint);assert.ok(fs.existsSync(path.join(root,'svg',i.name+'.svg')));assert.ok(fs.existsSync(path.join(root,'editable',i.name+'.svg')));assert.doesNotMatch(i.body,/<(?:script|image|use|foreignObject|iframe)\b|\bon\w+=/i);assert.doesNotMatch(i.body,/NaN|undefined/);}
});
test('all 43 retained exact references preserve their complete inner SVG and original viewBox',()=>{
 const exact=Object.values(ICON_REGISTRY).filter(i=>i.kind==='exact');assert.equal(exact.length,43);
 for(const i of exact){const source=references.find(r=>r.id===i.sourceIds[0]);assert.ok(source);assert.equal(i.viewBox,source.viewBox,i.name);assert.equal(i.body,strip(source.svg),i.name);assert.equal(i.geometryFingerprint,digest(source.viewBox,strip(source.svg)));}
});
test('v1.1 uses solid receivers, changes only the requested families, and reuses pinned Linear task/link sources',()=>{
 const previous=JSON.parse(fs.readFileSync(path.join(root,'revisions/v1.0.0/icon-registry.json'),'utf8')).icons;
 const revised='phone sequence parallel-dialer call-end call-outgoing call-ringing call-connected call-no-answer call-busy call-failed call-canceled call-not-interested call-dnc call-queue call-script grid task task-complete external-link sidebar'.split(' ');
 for(const [name,i] of Object.entries(ICON_REGISTRY))assert.equal(i.geometryFingerprint!==previous[name].geometryFingerprint,revised.includes(name),name);
 // Outcome/ending controls retain their approved, distinct telephone semantics.
 const handset=`<path data-part="handset" d="${solidHandset}"/>`;
 for(const name of ['call-outgoing','call-ringing','call-connected','call-no-answer','call-busy','call-failed','call-canceled','call-not-interested','call-dnc'])assert.ok(ICON_REGISTRY[name].body.startsWith(handset),name);
 for(const name of ['parallel-dialer','call-queue','call-script'])assert.ok(ICON_REGISTRY[name].body.includes(handset.match(/d="([^"]+)"/)[1]),name);
 assert.equal(ICON_REGISTRY.task.sourceIds[0],'b50f26b81dc6');assert.equal(ICON_REGISTRY['task-complete'].sourceIds[0],'ab8abe76d2dc');assert.equal(ICON_REGISTRY['external-link'].sourceIds[0],'b32a4295f19a');
});

test('supplied Calling and Campaign artwork preserves shapes and reaches every shared alias',()=>{
 for(const [name,file,aliases] of [['phone','attio-video-icon-original.svg',['calls']],['sequence','attio-icon-filled.svg',['send']]]){
  const svg=fs.readFileSync(path.join(root,'source/supplied',file),'utf8').trim();
  const expected=strip(svg).replace(/<!--[\s\S]*?-->/g,'').replaceAll('var(--color)','currentColor').trim();
  assert.equal(ICON_REGISTRY[name].body,expected);assert.equal(ICON_REGISTRY[name].viewBox,'0 0 16 16');
  for(const alias of [name,...aliases]){assert.equal(resolveIcon(alias).body,expected);assert.ok(renderIcon(alias).includes(expected));}
  assert.doesNotMatch(renderIcon(name),/var\(--color\)|#000000|style=/);
 }
});
test('all previous 70 semantic keys remain resolvable; unknown names throw instead of falling back',()=>{
 const old=JSON.parse(fs.readFileSync(path.join(root,'source/legacy-icons.json'),'utf8')).icons;
 for(const name of Object.keys(old))assert.ok(resolveIcon(name),name);
 for(const target of Object.values(ICON_ALIASES))assert.ok(ICON_REGISTRY[target]);
 assert.throws(()=>renderIcon('missing-icon'),/Unknown Madebeam icon/);
 assert.ok(Object.keys(LEGACY_ICON_REGISTRY).length>0);
});
test('rendering keeps per-icon paint, geometry, decorative accessibility and distinct clipping IDs',()=>{
 const html=renderIcon('search','test-class');assert.match(html,/viewBox="0 0 16 16"/);assert.match(html,/fill="currentColor" stroke="none"/);assert.match(html,/data-icon="search"/);assert.match(html,/aria-hidden="true" focusable="false"/);assert.ok(html.includes(ICON_REGISTRY.search.body));
 const one=renderIcon('calendar-check'),two=renderIcon('calendar-check');assert.notEqual(one.match(/id="([^"]+)"/)[1],two.match(/id="([^"]+)"/)[1]);assert.doesNotMatch(one,/url\(#calendar-check-cut\)/);
});
const fixture=()=>{
 const db=createSeed();db.settings=normalizePreferences(db.settings);db.accounts||=[];db.events||=[];const p=db.people[0];db.calls=[];
 const ui={callPhase:'idle',callTab:'dialer',callDetailTab:'notes',callList:'all',callContact:p.id,callPreviewId:p.id,callQueue:[p.id],callBatch:[p.id],callIndex:0,mode:'Power',lines:2,voiceTransport:'twilio',voiceMuted:false,callSeconds:60,callNote:'Test <script>bad()</script>',outcome:'Connected'};
 const act=(a,label,ico='',cls='',attrs='')=>`<button data-action="${a}" ${attrs}>${ico?renderIcon(ico):''}${label}</button>`;
 const ib=(a,label,ico,attrs='')=>`<button data-action="${a}" aria-label="${e(label)}" ${attrs}>${renderIcon(ico)}</button>`;
 const c={db,ui,icon:renderIcon,act,ib,avatar:()=>'<span>OR</span>',getPerson:id=>db.people.find(p=>p.id===id),configuredQueue:()=>[p],dateLabel:()=> 'Oct 25',timeString:()=> '1:00',companyAvatar:()=>'<span>L</span>',getAccount:()=>null,today:()=> '2026-10-25',taskRow:()=>''};return c;
};
test('calling phases and all provider outcomes have meaningful distinct icon mappings',()=>{
 for(const [phase,name] of Object.entries({idle:'phone',ringing:'call-ringing',connected:'call-connected',wrap:'call-wrap-up',paused:'pause',done:'call-end',failed:'call-failed'}))assert.equal(phaseIcon(phase),name);
 const states=['Connected','No answer','Voicemail','Meeting booked','Not interested','Do not call','Canceled','Busy','Failed'];assert.equal(new Set(states.map(outcomeIcon)).size,states.length);assert.notEqual(outcomeIcon('Canceled'),outcomeIcon('No answer'));
});
test('ringing/connected/muted/paused/wrap/ended/failed UI keeps its labels and controls without invoking a transport',()=>{
 const c=fixture();
 for(const phase of ['ringing','connected','paused','wrap','done','failed']){c.ui.callPhase=phase;const html=callStage(c);assert.match(html,new RegExp('data-icon="'+phaseIcon(phase)+'"'),phase);assert.doesNotMatch(html,/<script>/);}
 c.ui.callPhase='connected';let html=callStage(c);assert.match(html,/data-action="mute-live" aria-label="Mute"/);assert.match(html,/data-icon="microphone"/);assert.match(html,/data-action="call-dialpad" aria-label="Open dialpad"/);assert.match(html,/data-icon="dialpad"/);assert.match(html,/data-action="end-call"/);assert.match(html,/data-icon="call-end"/);
 c.ui.voiceMuted=true;html=callStage(c);assert.match(html,/aria-label="Unmute"/);assert.match(html,/data-icon="microphone-off"/);
 c.ui.callPhase='wrap';html=callStage(c);for(const outcome of ['Connected','No answer','Voicemail','Meeting booked','Not interested','Do not call'])assert.ok(html.includes('data-icon="'+outcomeIcon(outcome)+'"'));assert.match(html,/data-action="save-call"/);
});
test('parallel line status, history outcomes and empty history render without missing glyphs',()=>{
 const c=fixture();c.ui.mode='Parallel';c.ui.callPhase='connected';c.ui.liveSnapshot={lines:[{id:c.ui.callContact,status:'busy'}]};assert.match(callStage(c),/data-icon="call-busy"/);
 c.ui.callTab='history';assert.match(callsView(c),/data-icon="history"/);
 c.db.calls=['Busy','Failed','Canceled','Voicemail'].map((outcome,i)=>({id:'c'+i,personId:c.ui.callContact,outcome,at:'2026-10-25T12:00:00Z',duration:0,note:'',mode:'Power',simulated:true}));const html=callsView(c);for(const o of c.db.calls)assert.match(html,new RegExp('data-icon="'+outcomeIcon(o.outcome)+'"'));
});
test('six settings sections and contact drawer render from the new registry',()=>{
 const c=fixture();c.field=(label)=>`<label>${label}</label>`;c.selectField=c.field;
 for(const section of ['general','appearance','calling','calendar','integrations','data']){c.ui.settingsTab=section;const html=settingsView(c);assert.match(html,/data-icon="settings"/);assert.doesNotMatch(html,/undefined|NaN/);}
 c.ui.drawer=c.db.people[0].id;c.ui.personTab='tasks';c.filteredPeople=()=>c.db.people;c.listName=()=> 'List';assert.match(peopleDrawer(c),/data-icon="person"/);c.ui.personTab='overview';assert.match(peopleDrawer(c),/data-icon="history"/);
});
test('the global fill suppression is removed and icon classes never override production paint',()=>{
 const css=fs.readFileSync(path.join(crm,'web/lightfield.css'),'utf8');assert.doesNotMatch(css,/fill\s*:\s*none\s*!important/);
 const app=fs.readFileSync(path.join(crm,'web/app.js'),'utf8');assert.match(app,/function icon\(name,cls=''\)\{return renderIcon\(name,cls\);\}/);assert.doesNotMatch(app,/ICONS\[name\]\|\|ICONS\.more/);
});
