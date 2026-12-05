import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const index = readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
const engine = readFileSync(new URL('../public/assets/revenue-engine-v25.js',import.meta.url),'utf8');
test('restored original opportunity board renderer and table toggle', () => {
 assert.match(index, /class="kanban-board"/);
 assert.match(index, /class="kanban-col" data-stage=/);
 assert.match(index, /class="deal-card" draggable="true"/);
 assert.match(index, /data-action="opp-view" data-value="Table"/);
 assert.match(engine, /const html=priorPipeline\(\)/);
 assert.doesNotMatch(engine, /mb25-pipeline-page/);
});
test('restored cards and columns delegate stage moves to transaction-backed dialog', () => {
 assert.match(engine, /data-v25-drop/);
 assert.match(engine, /data-v25-drag/);
 assert.match(engine, /stageEditor\(id,col\.dataset\.v25Drop\)/);
 assert.match(engine, /api\('\/api\/pipeline\/move'/);
 assert.match(engine, /stopImmediatePropagation\(\)/);
});
