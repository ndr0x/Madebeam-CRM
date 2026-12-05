import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const entries=JSON.parse(readFileSync(path.join(root,'src/assets/icons/manifest.json'),'utf8'));
const unique=new Set(entries.map(e=>e.name));
assert.equal(unique.size, entries.length, 'semantic icon ids must be unique');
assert(entries.length>=70, 'curated set should be useful across all CRM screens');
for(const icon of entries){
 const full=path.join(root,'src/assets/icons',`${icon.name}.svg`);
 assert(existsSync(full),`missing ${icon.name}`);
 const svg=readFileSync(full,'utf8');
 assert(svg.includes('viewBox="0 0 24 24"'),`incorrect viewBox ${icon.name}`);
}
const adapter=readFileSync(path.join(root,'src/components/product-icons.tsx'),'utf8');
for(const name of unique)assert(adapter.includes(`"${name}": <>`),`unregistered icon: ${name}`);
console.log(`Custom icon audit: ${entries.length} assets, all SVG sources and inline registry entries valid.`);
