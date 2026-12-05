import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const island = readFileSync(new URL('../src/components/call-island.tsx', import.meta.url), 'utf8');
const dialer = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');

assert.match(island, /export function IslandHangUpIcon\(\)/);
assert.match(island, /<svg width="24" height="24" viewBox="0 0 24 24" fill="none"/);
assert.match(island, /M20\.3438 15\.0534C19\.566 15\.8312/);
assert.match(island, /strokeWidth="1\.5" strokeLinecap="round" strokeLinejoin="round" stroke="currentColor"/);
assert.match(island, /className="call-island-control is-hangup"[^>]*aria-label=\{status==='dialing'\?'Cancel unconnected call':'Hang up and log outcome'\}[^>]*onClick=\{onEndCall\}/);
assert.match(island, /call-island-stop-compact"><IslandHangUpIcon\/>/);
assert.doesNotMatch(island, /IconVideo|Video unavailable|is-unavailable/);
assert.match(dialer, /onEndCall=\{\(\)=>phase==='dialing'\?cancelBeforeConnection\(\):setPhase\('wrap'\)\}/);
assert.match(dialer, /open=\{phase==='wrap'&&wrapOpen\}/);
assert.match(css, /\.call-island-control\.is-hangup\s*\{color:var\(--island-red\)\}/);
console.log('PASS 10 Call Island hang-up control regressions.');
