import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const ui=[path.join(root,'public/index.html'),...fs.readdirSync(path.join(root,'public/assets')).filter(x=>/\.(?:css|js)$/.test(x)).map(x=>path.join(root,'public/assets',x))];
const contents=ui.map(p=>fs.readFileSync(p,'utf8')).join('\n');
const allowed=new Set([14,16,18,20,22]);
test('every explicit UI font size uses 14,16,18,20 or 22px',()=>{
 const sizes=[...contents.matchAll(/\bfont-size\s*:\s*(\d+(?:\.\d+)?)\s*px\b/gi)].map(x=>Number(x[1]));
 assert.ok(sizes.length>700,'Expected a complete UI inventory, including inline markup');
 assert.deepEqual([...new Set(sizes)].sort((a,b)=>a-b),[14,16,18,20,22]);
 const shorthand=[...contents.matchAll(/(?<![\w-])font\s*:\s*(?:(?:400|500|600)\s+)?(\d+(?:\.\d+)?)\s*px\b/g)].map(x=>Number(x[1]));
 assert.ok(shorthand.length>0,'Expected body and record font shorthand declarations');
 assert.ok(shorthand.every(x=>allowed.has(x)),`Out-of-scale shorthand values: ${shorthand.join(', ')}`);
});
test('scale defines semantic fallbacks and page headline ceiling',()=>{
 const html=fs.readFileSync(path.join(root,'public/index.html'),'utf8');
 for(const name of ['--type-caption:14px','--type-body:14px','--type-control:14px','--type-strong:16px','--type-section:18px','--type-subhead:20px','--type-page:22px'])assert.ok(html.includes(name),`Missing ${name}`);
 assert.ok(html.includes('id="mb-v31-headline-ceiling"'));
});
