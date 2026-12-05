import assert from 'node:assert/strict';
import { getNextContactId, isCompatibleDisposition, summarizeCallActivity } from '../src/lib/dialer.ts';

assert.equal(getNextContactId([], [], 'c1'), null);
assert.equal(getNextContactId(['c1', 'c2', 'c3'], [], 'c1'), 'c2');
assert.equal(getNextContactId(['c1', 'c2', 'c3'], ['c2'], 'c1'), 'c3');
assert.equal(getNextContactId(['c1', 'c2', 'c3'], ['c1', 'c2'], 'c3'), null);
assert.equal(getNextContactId(['c1', 'c2', 'c3'], ['c2', 'c3'], 'c1'), null);
assert.equal(getNextContactId(['c1', 'c2'], [], 'unknown'), 'c1');
assert.equal(isCompatibleDisposition('connected', false), false);
assert.equal(isCompatibleDisposition('preview', false), false);
assert.equal(isCompatibleDisposition('meeting', true), true);
assert.equal(isCompatibleDisposition('no-answer', true), false);
assert.equal(isCompatibleDisposition('no-answer', false), true);
assert.equal(isCompatibleDisposition('gatekeeper', false), true);
assert.equal(isCompatibleDisposition('dnc', false), true);
assert.equal(isCompatibleDisposition('something-invalid', true), false);
const activity=[
 {type:'call',contactId:'c1',outcome:'Connected · Relevant',connected:true,decisionMaker:true},
 {type:'call',contactId:'c2',outcome:'No answer',connected:false,decisionMaker:false},
 {type:'call',contactId:'c3',outcome:'Gatekeeper',connected:true,decisionMaker:false},
 {type:'call',contactId:'c1',outcome:'Preview accepted',connected:true,decisionMaker:true},
 {type:'call',contactId:'c1',outcome:'Meeting booked',connected:true,decisionMaker:true},
 {type:'note',contactId:'c3',outcome:undefined}
];
assert.deepEqual(summarizeCallActivity(activity),{dials:5,connections:4,decisionMakers:3,qualifiedAccounts:1,activations:1});
console.log('PASS 15 workflow/metric assertions: queue completion, no repeats, connection-state gating, unique qualified accounts.');
