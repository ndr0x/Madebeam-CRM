import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import net from 'node:net';
import {spawn} from 'node:child_process';
import {DatabaseSync} from 'node:sqlite';
import {stopTestServer} from './helpers.mjs';
import {OverlayManager,parseISODate,addCalendarDays,instantToWall,wallTimeCandidates,parseClockTime,formatClockTime,escapeHTML,icons,icon,iconSources} from '../public/assets/interaction-system-v35.js';

test('gallery calendar keeps date-only values stable across leap years and month boundaries',()=>{
 assert.equal(addCalendarDays('2028-02-28',1),'2028-02-29');assert.equal(addCalendarDays('2026-12-31',1),'2027-01-01');
 assert.equal(addCalendarDays('2026-03-01',-1),'2026-02-28');assert.equal(parseISODate('2026-02-29'),null);assert.equal(parseISODate('2026-13-01'),null);
});
test('exact callback conversion preserves the intended buyer time and UTC instant',()=>{
 assert.deepEqual(wallTimeCandidates('2026-11-03','10:30','America/New_York'),['2026-11-03T15:30:00.000Z']);
 assert.deepEqual(instantToWall('2026-11-03T15:30:00.000Z','America/New_York'),{date:'2026-11-03',time:'10:30'});
 assert.deepEqual(wallTimeCandidates('2026-11-03','10:30','America/Los_Angeles'),['2026-11-03T18:30:00.000Z']);
});
test('callback scheduling rejects DST gaps and exposes both ambiguous occurrences',()=>{
 assert.deepEqual(wallTimeCandidates('2026-03-08','02:30','America/New_York'),[]);
 assert.deepEqual(wallTimeCandidates('2026-11-01','01:30','America/New_York'),['2026-11-01T05:30:00.000Z','2026-11-01T06:30:00.000Z']);
 assert.throws(()=>wallTimeCandidates('2026-11-03','24:30','America/New_York'),/valid date and time/);
 assert.throws(()=>wallTimeCandidates('2026-11-03','10:30','Not/A_Zone'),/IANA/);
});
test('local SVG icons are accessible decoration and dynamic text cannot introduce markup',()=>{
 assert.equal(escapeHTML('<img src=x onerror="alert(1)">'),'&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
 for(const name of icons){const svg=icon(name);assert.match(svg,/width="16" height="16"/);assert.match(svg,/aria-hidden="true"/);assert.doesNotMatch(svg,/https?:|<use|onload/);}
});
test('custom time entry supports exact minutes, AM/PM and 24-hour input without rounding',()=>{
 assert.equal(parseClockTime('10:07 AM'),'10:07');assert.equal(parseClockTime('2:37 pm'),'14:37');assert.equal(parseClockTime('23:59'),'23:59');
 assert.equal(parseClockTime('12 AM'),'00:00');assert.equal(parseClockTime('12 PM'),'12:00');assert.equal(formatClockTime('00:00'),'12:00 AM');assert.equal(formatClockTime('23:59'),'11:59 PM');
 for(const invalid of ['24:00','13:00 PM','10:60','9:5','bad',''])assert.equal(parseClockTime(invalid),null);
 const gallery=fs.readFileSync(new URL('../public/assets/component-gallery-v35.js',import.meta.url),'utf8');assert.doesNotMatch(gallery,/type="time"/);assert.match(gallery,/openTimePicker\(overlays,input/);
});
test('official Iconoir icons use 2px strokes, preserve both shapes and match the supplied filter, attachment and cash icons',()=>{
 for(const name of Object.keys(iconSources).filter(name=>name!=='note')){assert.match(icon(name),/viewBox="0 0 24 24"/);assert.match(icon(name),/stroke-width="2"/);assert.doesNotMatch(icon(name),/stroke-width="1\.5"/);assert.match(icon(name),/data-icon-source="iconoir"/);}
 assert.match(icon('company-picker'),/M3 14V2h10v12M1 14h14/);assert.equal((icon('board').match(/<rect /g)||[]).length,3);assert.match(icon('board'),/height="13"/);
 assert.match(icon('cash'),/M4 18V10C4 8\.89543/);assert.match(icon('cash'),/M13 16C11\.8954/);assert.equal((icon('cash').match(/<path /g)||[]).length,5);
 assert.equal(iconSources.upload,'upload');assert.equal(iconSources.smile,'emoji');
 assert.equal(iconSources.filter,'filter-list');assert.equal((icon('filter').match(/<path /g)||[]).length,3);
 for(const d of ['M3 6H21','M7 12L17 12','M11 18L13 18'])assert.ok(icon('filter').includes(d));
 assert.match(icon('attach'),/M21\.4383 11\.6622L12\.2483 20\.8522/);assert.match(icon('attach'),/L15\.0683 6\.71222/);
 const gallery=fs.readFileSync(new URL('../public/assets/component-gallery-v35.js',import.meta.url),'utf8');assert.match(gallery,/'attach','attach','ghost icon'/);
});

const root=path.resolve(import.meta.dirname,'..'),directory=fs.mkdtempSync(path.join(os.tmpdir(),'madebeam-gallery-'));
const dbPath=path.join(directory,'gallery.sqlite');
const port=await new Promise(resolve=>{const listener=net.createServer();listener.listen(0,'127.0.0.1',()=>{const p=listener.address().port;listener.close(()=>resolve(p));});});
const user='gallery-test',password='fictional-gallery-test-password-2026',auth='Basic '+Buffer.from(user+':'+password).toString('base64');
const server=spawn(process.execPath,['--disable-warning=ExperimentalWarning','server/server.mjs'],{cwd:root,env:{...process.env,PORT:String(port),CRM_HOST:'127.0.0.1',CRM_CONFIG_PATH:path.join(directory,'no-private-credentials'),CRM_USERNAME:user,CRM_PASSWORD:password,CRM_DB_PATH:dbPath,TELNYX_API_KEY:'',TELNYX_TELEPHONY_CREDENTIAL_ID:'',TELNYX_CALLER_ID:'',APOLLO_API_KEY:''},stdio:'ignore'});
const base='http://127.0.0.1:'+port;
for(let i=0;i<100;i++){try{if((await fetch(base+'/api/health',{headers:{Authorization:auth}})).ok)break;}catch{}await new Promise(resolve=>setTimeout(resolve,50));}
const get=route=>fetch(base+route,{headers:{Authorization:auth}});

test('gallery and all four new assets require existing CRM authentication',async()=>{
 for(const route of ['/component-gallery','/assets/interaction-system-v35.css','/assets/interaction-system-v35.js','/assets/component-gallery-v35.css','/assets/component-gallery-v35.js','/assets/interaction-guard-v35.js','/assets/crm-interactions-v35.js','/assets/crm-interactions-v35.css']){
  assert.equal((await fetch(base+route)).status,401,route);const res=await get(route);assert.equal(res.status,200,route);
  assert.match(res.headers.get('content-type'),route.endsWith('.css')?/text\/css/:route.endsWith('.js')?/javascript/:/text\/html/);
 }
 assert.equal((await get('/assets/private-file.js')).status,404);
});
test('V3.3 integration loads its early guard once and uses the supported icon extension without owning business writes',async()=>{
 const html=await(await get('/')).text();assert.equal((html.match(/src="\/assets\/interaction-guard-v35.js"/g)||[]).length,1);
 assert.ok(html.indexOf('/assets/interaction-guard-v35.js')<html.indexOf('/runtime-bridge.js'));
 assert.equal((html.match(/src="\/assets\/crm-interactions-v35.js"/g)||[]).length,1);
 const adapter=await(await get('/assets/crm-interactions-v35.js')).text();assert.match(adapter,/Object.assign\(window.MB_ICON_MAP/);assert.doesNotMatch(adapter,/\nicon\s*=/);
 assert.doesNotMatch(adapter,/\bfetch\s*\(|localStorage|sessionStorage|MadebeamStore\.(?:save|write)|\/api\//);
 assert.match(adapter,/input.dispatchEvent\(new Event\('change'/);assert.match(adapter,/marker.isConnected/);
});
test('task menus use one shared date/record path and record-list edits retain the original membership save contract',()=>{
 const adapter=fs.readFileSync(new URL('../public/assets/crm-interactions-v35.js',import.meta.url),'utf8');
 assert.match(adapter,/mb24CloseMenus\(\)/);assert.match(adapter,/onSelect:date=>mb24SetDate\(date\)/);assert.match(adapter,/onSelect:r=>mb24PickRecord\(r.accountId,r.personId\)/);
 assert.match(adapter,/\.\.\.current/);assert.match(adapter,/data-rw-list/);assert.match(adapter,/rwSaveForm\(\)/);assert.match(adapter,/#mb23Portal:has\(#mb24TaskComposer\)/);
});
test('gallery is a data-free page with browser-enforced network and submission isolation',async()=>{
 const response=await get('/component-gallery'),html=await response.text(),policy=response.headers.get('content-security-policy');
 assert.match(policy,/connect-src 'none'/);assert.match(policy,/form-action 'none'/);assert.match(policy,/script-src 'self';/);
 assert.match(policy,/frame-ancestors 'none'/);assert.equal(response.headers.get('cache-control'),'no-store');
 assert.doesNotMatch(html,/mb-server-bootstrap|runtime-bridge|telnyx|acquisition-v34|<script[^>]*>[^<]+<\/script>/i);
 const gallery=fs.readFileSync(path.join(root,'public/assets/component-gallery-v35.js'),'utf8');
 assert.doesNotMatch(gallery,/\bfetch\s*\(|XMLHttpRequest|WebSocket|localStorage|sessionStorage|sendBeacon|\/api\//);
});
test('opening the gallery and assets leaves all persisted CRM rows and revisions unchanged',async()=>{
 const snapshot=()=>{const db=new DatabaseSync(dbPath,{readOnly:true});try{return JSON.stringify(Object.fromEntries(['workspace_stores','audit_log','call_attempts','note_drafts','note_attachments'].map(table=>[table,db.prepare('SELECT * FROM '+table).all()])));}finally{db.close();}};
 const before=snapshot();for(const route of ['/component-gallery','/assets/interaction-system-v35.js','/assets/component-gallery-v35.js'])await(await get(route)).text();
 assert.equal(snapshot(),before);
});
test.after(async()=>stopTestServer(server,directory));

test('Escape skips transient tooltips and dismisses only the nested picker',()=>{
 const manager=Object.create(OverlayManager.prototype),closed=[];
 const layer=(name,tooltip=false)=>({tooltip,close(reason){closed.push([name,reason]);manager.stack.pop();}});
 const modal=layer('form'),picker=layer('picker'),tooltip=layer('tooltip',true);manager.stack=[modal,picker,tooltip];
 let prevented=false,stopped=false;manager.keydown({key:'Escape',preventDefault(){prevented=true;},stopImmediatePropagation(){stopped=true;}});
 assert.deepEqual(closed,[['tooltip','escape'],['picker','escape']]);assert.deepEqual(manager.stack,[modal]);assert.ok(prevented&&stopped);
});

test('clearing an older tooltip does not close an independently opened settings dialog',()=>{
 const manager=Object.create(OverlayManager.prototype);let tooltipRemoved=false,dialogClosed=false;
 const tooltip={tooltip:true,root:{remove(){tooltipRemoved=true;}}},dialog={modal:true,close(){dialogClosed=true;}};
 manager.stack=[tooltip,dialog];manager.syncInert=()=>{};
 assert.equal(manager.close(tooltip,'tooltip'),true);assert.equal(tooltipRemoved,true);assert.equal(dialogClosed,false);assert.deepEqual(manager.stack,[dialog]);
});

test('closing a dialog returns focus to its current trigger after a background rerender',()=>{
 const manager=Object.create(OverlayManager.prototype);let focused=false;
 const replacement={isConnected:true,focus(options){focused=options.preventScroll;}};
 const dialog={root:{remove(){}},trigger:{isConnected:false,setAttribute(){},removeAttribute(){}},returnFocus:()=>replacement};
 manager.stack=[dialog];manager.syncInert=()=>{};
 assert.equal(manager.close(dialog,'escape'),true);assert.equal(focused,true);assert.equal(manager.stack.length,0);
});

test('supplied record icons keep their intended geometry and filled favorite',()=>{
 assert.match(icon('folder'),/M2 11V4\.6/);assert.match(icon('folder'),/M2 11H22/);
 assert.match(icon('domain-globe'),/M21\.8789 17\.9174/);assert.match(icon('domain-globe'),/M2\.62964 8\.5H21\.3704/);
 assert.match(icon('star-filled'),/fill="currentColor"/);assert.match(icon('star-filled'),/stroke-width="2"/);
});

test('connection quality uses interval loss and does not invent missing measurements',async()=>{
 const {callQualitySample:q}=await import('../public/assets/interaction-system-v35.js');
 const rows=(received,lost,jitter=.01,rtt=.05)=>[{id:'audio1',type:'inbound-rtp',kind:'audio',packetsReceived:received,packetsLost:lost,jitter},{type:'candidate-pair',state:'succeeded',nominated:true,currentRoundTripTime:rtt}];
 assert.equal(q(null).quality,'Measuring');
 const first=q(rows(1000,100));assert.equal(first.loss,null);
 const good=q(rows(1100,100),first.baseline);assert.equal(good.loss,0);assert.equal(good.quality,'Good');
 assert.equal(q(rows(1190,110),good.baseline).quality,'Poor');
 assert.equal(q(rows(1200,100,.04),good.baseline).quality,'Unstable');
 assert.equal(q(rows(10,0),good.baseline).quality,'Measuring');
 assert.equal(q(rows(1100,100),good.baseline).quality,'Measuring');
 assert.equal(q(rows(1100,100).map(r=>({...r,id:'replacement'})),first.baseline).loss,null);
});

test('all shared note aliases use the supplied folded-corner SVG at 1.5px',()=>{
 const svg=icon('note');assert.match(svg,/data-icon-source="user-supplied"/);assert.match(svg,/stroke-width="1\.5"/);assert.match(svg,/M13 20l7 -7/);assert.match(svg,/M13 20v-6a1 1 0 0 1 1 -1h6/);
 const adapter=fs.readFileSync(path.join(root,'public/assets/crm-interactions-v35.js'),'utf8');assert.match(adapter,/'notes':'note'/);
 const page=fs.readFileSync(path.join(root,'public/index.html'),'utf8');assert.match(page,/note:'notes'/);assert.doesNotMatch(page,/<div class="mb08-event-icon">\$\{ic\('edit-pencil'\)\}/);
});
