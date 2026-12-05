import test from 'node:test';
import assert from 'node:assert/strict';
import {callsView} from '../web/quo.js';
import {createSeed} from '../web/data.js';
import {renderIcon} from '../web/icons.js';
import {normalizePreferences} from '../web/preferences.js';
import {eligibleContacts} from '../web/core.js';
test('new calling UI exposes Telnyx setup, Power only, and an explicitly labeled simulation',()=>{const db=createSeed();db.settings=normalizePreferences(db.settings);const ui={callPhase:'idle',callTab:'dialer',callList:'all',mode:'Parallel',lines:4,voiceTransport:'telnyx',voiceReady:false,callQueue:[],callIndex:0};const c={db,ui,icon:renderIcon,act:(action,label)=>`<button data-action="${action}">${label}</button>`,ib:()=>'',avatar:()=>'',companyAvatar:()=>'',getPerson:id=>db.people.find(p=>p.id===id),configuredQueue:()=>eligibleContacts(db.people),dateLabel:String,timeString:String};let html=callsView(c);assert.match(html,/Connect Telnyx/);assert.match(html,/Power · 1 line/);assert.doesNotMatch(html,/data-mode="Parallel"|Parallel · [2-4] lines|Twilio|Start simulation/);ui.voiceTransport='simulation';html=callsView(c);assert.match(html,/Start simulation/);assert.match(html,/Simulation · no real calls/);});
