import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TASK_PRIORITIES, taskPriority, taskDateStatus, filterTasks, priorityGroups, filterActivity } from '../src/lib/tasks-activity.ts';
const read=p=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');
const t=[
 {id:'a',title:'Critical call',priority:'Urgent',contactId:'c1',done:false,due:'2026-11-17'},
 {id:'b',title:'Write followup',priority:'High',contactId:'c2',done:false,due:'2026-11-20'},
 {id:'c',title:'Check QA',contactId:'',done:true,due:'2026-11-19'},
 {id:'d',title:'Weekly review',contactId:'',done:false,due:'2026-11-19'},
];
assert.deepEqual(TASK_PRIORITIES,['Urgent','High','Medium','Low']);
assert.equal(taskPriority(t[2]),'Medium','Old tasks without priority must still appear');
assert.equal(taskDateStatus(t[0],'2026-11-19'),'Overdue');
assert.equal(taskDateStatus(t[3],'2026-11-19'),'Today');
assert.equal(taskDateStatus(t[1],'2026-11-19'),'Upcoming');
assert.equal(taskDateStatus(t[2],'2026-11-19'),'Completed');
assert.deepEqual(filterTasks(t,'Open','All','').map(v=>v.id),['a','b','d']);
assert.deepEqual(filterTasks(t,'All','Medium','').map(v=>v.id),['c','d']);
assert.deepEqual(filterTasks(t,'All','All','acme',{c1:'Acme'}).map(v=>v.id),['a']);
assert.deepEqual(priorityGroups(filterTasks(t,'Open','All','')).map(g=>g.priority),['Urgent','High','Medium']);
const logs=[{id:'1',title:'Note',detail:'first',time:'2026-11-18T10:00:00',contactId:'c1'},{id:'2',title:'New',detail:'second',time:'2026-11-19T10:00:00',contactId:''}];
assert.deepEqual(filterActivity(logs,'').map(a=>a.id),['2','1']);
const page=read('src/screens/TasksActivity.tsx');const css=read('src/screens/tasks-activity.css');const app=read('src/App.tsx');const model=read('src/data/demo.ts');
for(const label of ['Tasks & activities','Log activity','New task','All priorities','Set priority','Activity log','Task priority'])assert.ok(page.includes(label),`Missing ${label}`);
for(const label of ['onAddTask','onAddActivity','onToggleTask','onChangePriority','onDeleteTask'])assert.ok(page.includes(label),`Missing ${label} handler`);
assert.match(page,/aria-checked=\{task\.done\}/);
assert.match(app, /<TasksActivityPage .*?contacts=\{contacts\} tasks=\{tasks\} activities=\{activities\}/);
assert.match(app, /tasks:'Tasks & activities'/);
assert.match(model,/priority\?: TaskPriority/);
assert.match(css,/\.mb-work-layout\.dual\{display:grid/);
for(const type of ['urgent','high','medium','low']) {
 assert.ok(read('src/components/product-icons.tsx').includes('"priority-'+type+'"'));
 assert.match(read(`src/assets/icons/priority-${type}.svg`),/stroke-width="1\.8"/);
}
assert.equal(TASK_PRIORITIES.length,4);
console.log('PASS Tasks & Activities page grouping, filter, interaction wiring, typography and icon checks.');
