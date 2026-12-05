import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(path.join(root,p),'utf8');
const registry=read('src/components/product-icons.tsx');
const app=read('src/App.tsx');
const gallery=read('src/screens/DesignSystem.tsx');
const manifest=JSON.parse(read('src/assets/icons/manifest.json'));
const exactPaths={
 grid:[
  'M10.75 7.75C10.75 9.40685 9.40685 10.75 7.75 10.75C6.09315 10.75 4.75 9.40685 4.75 7.75C4.75 6.09315 6.09315 4.75 7.75 4.75C9.40685 4.75 10.75 6.09315 10.75 7.75Z',
  'M19.25 7.75C19.25 9.40685 17.9069 10.75 16.25 10.75C14.5931 10.75 13.25 9.40685 13.25 7.75C13.25 6.09315 14.5931 4.75 16.25 4.75C17.9069 4.75 19.25 6.09315 19.25 7.75Z',
  'M10.75 16.25C10.75 17.9069 9.40685 19.25 7.75 19.25C6.09315 19.25 4.75 17.9069 4.75 16.25C4.75 14.5931 6.09315 13.25 7.75 13.25C9.40685 13.25 10.75 14.5931 10.75 16.25Z',
  'M19.25 16.25C19.25 17.9069 17.9069 19.25 16.25 19.25C14.5931 19.25 13.25 17.9069 13.25 16.25C13.25 14.5931 14.5931 13.25 16.25 13.25C17.9069 13.25 19.25 14.5931 19.25 16.25Z'
 ],
 calendar:[
  'M7.43713 6.39648H16.5628C17.9197 6.39648 19.0197 7.49648 19.0197 8.85339V16.6629C19.0197 18.0198 17.9197 19.1198 16.5628 19.1198H7.43713C6.08022 19.1198 4.98022 18.0198 4.98022 16.6629V8.85339C4.98022 7.49648 6.08022 6.39648 7.43713 6.39648Z',
  'M8.92883 4.9043V7.5367M15.0711 4.9043V7.5367',
  'M4.98022 10.3447H19.0197',
  'M9.01656 15.4347C9.64656 15.4347 10.1573 14.9241 10.1573 14.294C10.1573 13.664 9.64656 13.1533 9.01656 13.1533C8.38657 13.1533 7.87585 13.664 7.87585 14.294C7.87585 14.9241 8.38657 15.4347 9.01656 15.4347Z'
 ],
 accounts:[
  'M8.75757 19.1146V6.59595C8.75757 6.37123 8.80183 6.14872 8.88782 5.9411C8.97383 5.73349 9.09987 5.54486 9.25876 5.38596C9.41766 5.22706 9.6063 5.10101 9.81391 5.01502C10.0215 4.92902 10.244 4.88477 10.4687 4.88477H13.5309C13.9847 4.88477 14.42 5.06505 14.7408 5.38596C15.0617 5.70687 15.242 6.14211 15.242 6.59595V19.1146',
  'M8.7578 10.0186H6.50625C6.0763 10.0186 5.66396 10.1894 5.35995 10.4934C5.05593 10.7974 4.88513 11.2097 4.88513 11.6397V17.4937C4.88513 17.9237 5.05593 18.336 5.35995 18.64C5.51048 18.7905 5.68919 18.9099 5.88587 18.9914C6.08255 19.0729 6.29336 19.1148 6.50625 19.1148H17.4938C17.9238 19.1148 18.3361 18.9441 18.6401 18.64C18.9442 18.336 19.1149 17.9237 19.1149 17.4937V13.0807C19.1149 12.6507 18.9442 12.2384 18.6401 11.9344C18.3361 11.6303 17.9238 11.4595 17.4938 11.4595H15.2423',
  'M12 15.7832V19.1155'
 ]
};
for(const [name,expected] of Object.entries(exactPaths)){
 const svg=read(`src/assets/icons/${name}.svg`);
 const block=registry.match(new RegExp(`  "${name}": <>\\n([\\s\\S]*?)\\n  </>,`))?.[1];
 assert(block,`${name} missing in registry`);
 const paths=[...svg.matchAll(/<path d="([^"]+)"/g)].map(m=>m[1]);
 const pathInRegistry=[...block.matchAll(/<path d="([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(paths,expected,`${name}: original source path geometry changed`);
 assert.deepEqual(pathInRegistry,expected,`${name}: registry path geometry changed`);
 assert.equal((svg.match(/stroke-width="1.5"/g)||[]).length,name==='calendar'?3:expected.length,`${name}: unexpected source strokes`);
 assert(!block.includes('stroke="black"'),`${name}: registry should inherit currentColor`);
 assert.equal(manifest.find(x=>x.name===name)?.source,'User-supplied inline SVG · 2026-11-18');
}
assert(registry.includes('export const IconAccounts = makeProductIcon("accounts")'));
assert(registry.includes('export const IconCalendar = makeProductIcon("calendar")'));
assert(registry.includes('export const IconLayoutGrid = makeProductIcon("grid")'));
assert(app.includes("id:'accounts',label:'Records',icon:<IconAccounts"),'global Records nav must retain the supplied accounts icon');
assert(gallery.includes("[<IconAccounts size={19}/>, 'Accounts']"),'design system rail should match');
console.log('Owner-provided Grid, Calendar and Accounts SVGs: exact path geometry, registry and primary placements verified.');
