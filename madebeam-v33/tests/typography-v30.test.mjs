import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const assets = path.join(root, 'public/assets');
test('ABC Diatype variable replaces Inter and uses only three numeric weights', () => {
  const files = [path.join(root, 'public/index.html'),
    ...fs.readdirSync(assets).filter(x=>x.endsWith('.css')||x.endsWith('.js')).map(x=>path.join(assets,x))];
  const all = files.map(f=>fs.readFileSync(f,'utf8')).join('\n');
  assert.match(all,/font-family:\s*"ABC Diatype"/);
  assert.match(all,/font-weight:\s*400 600/);
  assert.doesNotMatch(all,/fonts\.googleapis\.com/);
  assert.doesNotMatch(all,/font:\s*[^;\}]*Inter\s*,/);
  const raw = [...all.matchAll(/font-weight\s*:\s*(\d{3})(?!\d)/g)].map(m=>Number(m[1]));
  assert.ok(raw.length>200,'Expected weight declarations across the application');
  assert.ok(raw.every(v=>[400,500,600].includes(v)),`Unexpected weights: ${new Set(raw)}`);
});
test('font files are not shipped inside the source project', () => {
  const files = fs.readdirSync(assets).filter(x=>/\.(woff2?|ttf|otf)$/i.test(x));
  assert.deepEqual(files,[]);
});
