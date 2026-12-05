import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../public/index.html',import.meta.url), 'utf8');
const css = readFileSync(new URL('../public/assets/revenue-engine-v25.css',import.meta.url), 'utf8');
test('restored Kanban has no empty-column rule beneath the stages', () => {
 assert.doesNotMatch(html, /border-top:1px solid var\(--line2\);height:30px/);
 assert.match(html, /class="kanban-board"/);
 assert.match(html, /class="deal-card" draggable="true"/);
});
test('each current opportunity stage has its own colored header', () => {
 for (const stage of ['Qualified','Discovery call','Preview','Pilot','Retainer','Won','Lost']) {
   assert.ok(css.includes(`.kanban-col[data-stage="${stage}"] .kanban-col-head .tag`),stage);
 }
 assert.match(css, /\.kanban-col\.mb25-over\{outline:0/);
});
