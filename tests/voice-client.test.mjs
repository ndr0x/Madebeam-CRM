import test from 'node:test';
import assert from 'node:assert/strict';
import {TwilioDialer} from '../web/voice-client.js';
test('Keypad tones require a connected winning line and only allow DTMF characters',()=>{const dialer=new TwilioDialer(()=>{},()=>{});assert.throws(()=>dialer.sendDigits('1'),/Connect/);let sent='';dialer.call={sendDigits:value=>sent+=value};dialer.snapshot={winnerId:'p1'};dialer.sendDigits('12*#');assert.equal(sent,'12*#');assert.throws(()=>dialer.sendDigits('invalid'),/Invalid/);});
test('Browser dialer only sends its operator key to HTTPS Twilio gateway origins',()=>{
  assert.equal(TwilioDialer.gateway('https://beam-test.twil.io/path'),'https://beam-test.twil.io');
  for(const value of ['http://beam.twil.io','https://twil.io.evil.example','https://user:password@beam.twil.io','https://beam.twil.io?key=secret'])assert.throws(()=>TwilioDialer.gateway(value));
});
test('Stopping while a batch is being prepared prevents the SDK from placing a late call',async()=>{
  const dialer=new TwilioDialer(()=>{},()=>{});let resolvePrepare,dialed=false,stopped=false;
  dialer.device={connect:async()=>{dialed=true;return{};},disconnectAll:()=>{}};
  dialer.api=async op=>{if(op==='prepare')return new Promise(resolve=>resolvePrepare=resolve);if(op==='stop'){stopped=true;return{};}};
  const pending=dialer.start([{id:'p-1',phone:'+12025551234'}],'Power');
  await dialer.stop();resolvePrepare({batchId:'prepared-only'});await pending;
  assert.equal(dialed,false);assert.equal(stopped,true);assert.equal(dialer.batchId,null);
});
test('An old batch poll cannot overwrite a new live session',async()=>{
  let resolvePoll,updates=0;const dialer=new TwilioDialer(()=>updates++,()=>{});dialer.batchId='old';dialer.api=()=>new Promise(resolve=>resolvePoll=resolve);
  const pending=dialer.refresh();dialer.batchId='new';resolvePoll({ended:true});await pending;assert.equal(updates,0);assert.equal(dialer.batchId,'new');
});
