import {callsView} from './calls-workbench.js';
import {renderIcon} from './icons.js';
import {createSeed} from './data.js';
import {normalizePreferences} from './preferences.js';
import {escapeHtml as e} from './core.js';
const db=createSeed();db.settings=normalizePreferences(db.settings);db.accounts||=[];db.events||=[];
const people=db.people.slice(0,3);const person=people[0];
const outcomes=['Connected','No answer','Voicemail','Meeting booked','Not interested','Do not call','Canceled','Busy','Failed'];
db.calls=outcomes.map((outcome,index)=>({id:'fixture-'+index,personId:people[index%3].id,outcome,mode:index%2?'Parallel':'Power',duration:outcome==='Connected'?84:0,at:'2026-10-25T12:00:00Z',note:'Isolated fixture record.',simulated:true}));
const ui={callPhase:'idle',callTab:'dialer',callDetailTab:'notes',callList:'all',callContact:person.id,callPreviewId:person.id,callQueue:people.map(p=>p.id),callBatch:people.map(p=>p.id),callIndex:0,mode:'Parallel',lines:3,voiceTransport:'twilio',voiceReady:true,voiceMuted:false,callSeconds:84,callNote:'Discussed next steps.',outcome:'Connected',liveSnapshot:{lines:people.map((p,i)=>({id:p.id,status:['in-progress','busy','no-answer'][i]}))}};
// No SDK, gateway, fetch, audio device or workspace storage is used by this module.
const mockTransport={muted:false,mutations:0,mute(value){this.muted=value;this.mutations++;},disconnect(){this.mutations++;}};
const act=(action,label,ico='',cls='',attrs='')=>`<button type="button" class="btn ${cls}" data-action="${action}" ${attrs}>${ico?renderIcon(ico):''}${label}</button>`;
const ib=(action,label,ico,attrs='')=>`<button type="button" class="icon-button" data-action="${action}" aria-label="${e(label)}" ${attrs}>${renderIcon(ico)}</button>`;
const context={db,ui,icon:renderIcon,act,ib,avatar:p=>`<span class="avatar">${e(p.name.split(' ').map(s=>s[0]).slice(0,2).join(''))}</span>`,getPerson:id=>db.people.find(p=>p.id===id),configuredQueue:()=>people,dateLabel:()=> 'Oct 25',timeString:n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0'),companyAvatar:name=>`<span class="company-avatar">${e(name[0])}</span>`,getAccount:()=>null};
function render(){document.getElementById('fixture').innerHTML=callsView(context);document.getElementById('fixture-status').textContent='State: '+(ui.voiceMuted?'muted':ui.callTab==='history'?'history':ui.callPhase)+' · mock actions: '+mockTransport.mutations;}
document.getElementById('fixture-state').addEventListener('change',event=>{const state=event.target.value;ui.callTab=state==='history'?'history':'dialer';ui.callPhase=state==='muted'?'connected':state==='history'?'idle':state;ui.voiceMuted=state==='muted';render();});
document.getElementById('fixture-theme').onclick=()=>{const dark=document.documentElement.dataset.theme!=='dark';document.documentElement.dataset.theme=dark?'dark':'light';document.getElementById('fixture-theme').textContent=dark?'Light preview':'Dark preview';};
document.getElementById('fixture').addEventListener('click',event=>{const action=event.target.closest('[data-action]')?.dataset.action;if(action==='mute-live'){ui.voiceMuted=!ui.voiceMuted;mockTransport.mute(ui.voiceMuted);render();}else if(action==='end-call'){mockTransport.disconnect();ui.callPhase='wrap';render();}else if(action==='stop-session'){mockTransport.disconnect();ui.callPhase='done';render();}else if(action==='start-session'){ui.callPhase='connected';render();}else if(action==='call-dialpad'){document.getElementById('fixture-keys').innerHTML='123456789*0#'.split('').map(key=>`<button class="btn">${key}</button>`).join('');document.getElementById('fixture-dialog').showModal();}});
document.getElementById('fixture-close').onclick=()=>document.getElementById('fixture-dialog').close();
render();
