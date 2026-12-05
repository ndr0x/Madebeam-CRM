import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');
const app=read('src/App.tsx');
const page=read('src/screens/TasksActivity.tsx');
const adapter=read('src/components/product-icons.tsx');
const navIcon=read('src/assets/icons/tasks-activities.svg');
const manifest=JSON.parse(read('src/assets/icons/manifest.json'));
assert.match(app, /id:'tasks',label:'Tasks & activities',icon:<IconTasksActivities size=\{20\}/);
assert.match(page, /IconTasksActivities size=\{19\}/);
assert.ok(navIcon.includes('M19.2 12.9998C19.2 16.9763'));
assert.ok(navIcon.includes('M12 9.5V13L14.3 14.4'));
for(const name of ['tasks-activities','priority-urgent','priority-high','priority-medium','priority-low']){
 assert.ok(manifest.some(item=>item.name===name),`Missing manifest entry for ${name}`);
 assert.ok(adapter.includes(`"${name}": <>`),`Missing inline icon for ${name}`);
}
assert.match(read('src/assets/icons/priority-high.svg'),/16.5957 13.8996/);
assert.match(read('src/assets/icons/priority-medium.svg'),/13.3173 7.03296/);
assert.match(read('src/assets/icons/priority-urgent.svg'),/18.75 8.45/);
assert.match(read('src/assets/icons/priority-low.svg'),/stroke-dasharray=/);
assert.match(page,/Urgent:IconPriorityUrgent/);
assert.match(page,/High:IconPriorityHigh/);
assert.match(page,/Medium:IconPriorityMedium/);
assert.match(page,/Low:IconPriorityLow/);
const priorityCSS=read('src/screens/tasks-activity.css');
for(const [priority,hex] of Object.entries({urgent:'#f43f5e',high:'#d97706',medium:'#2563eb',low:'#16a34a'})) {
 assert.ok(priorityCSS.includes(`.mb-task-priority-mark.priority-${priority}{color:${hex}}`),`Missing vivid ${priority} icon treatment`);
}
// All priority buttons, filters, group headings and task rows use one shared PriorityMark.
assert.match(page,/function PriorityMark/);
assert.match(page,/className={`mb-task-priority-mark priority-\${priority.toLowerCase\(\)}`}/);
assert.match(page,/mb-work-priority-trigger[^>]+.*PriorityMark priority=/);
assert.ok(!priorityCSS.includes('.mb-task-priority-mark{color:#292929}'),'Legacy monochrome override must be removed');
console.log('PASS owner Tasks & activities SVGs and visually distinct priority colors.');
