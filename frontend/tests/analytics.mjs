import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { aggregateDailyCalls,cycleDates,dayKey,eventDayKey,workingCycleStart } from '../src/lib/analytics.ts';
const now=new Date('2026-11-13T12:00:00');
assert.equal(dayKey(workingCycleStart(now)),'2026-10-15','22-weekday window must start October 15');
assert.equal(cycleDates(now,'cycle').length,30,'22 weekdays include a 30-day calendar span');
assert.equal(cycleDates(now,'7d').length,7);
assert.equal(cycleDates(now,'30d').length,30);
assert.equal(eventDayKey('2026-11-12T16:30:00'),'2026-11-12');
const records=[
 {id:'1',type:'call',time:'2026-11-12T15:00:00',contactId:'a',connected:true,decisionMaker:true},
 {id:'2',type:'call',time:'2026-11-12T16:00:00',contactId:'b',connected:false,decisionMaker:false},
 {id:'3',type:'note',time:'2026-11-12T17:00:00',contactId:'a'},
 {id:'4',type:'call',time:'2026-11-13T14:00:00',contactId:'a',connected:true,decisionMaker:false},
 {id:'5',type:'call',time:'2026-10-30T14:00:00',contactId:'a',connected:true,decisionMaker:true},
];
const chart=aggregateDailyCalls(records,cycleDates(now,'7d'));
assert.equal(chart.length,7);
assert.deepEqual(chart.find(x=>x.date==='2026-11-12'),{date:'2026-11-12',dials:2,connections:1,decisionMakers:1});
assert.deepEqual(chart.find(x=>x.date==='2026-11-13'),{date:'2026-11-13',dials:1,connections:1,decisionMakers:0});
assert.equal(chart.reduce((n,x)=>n+x.dials,0),3,'Out of range calls are excluded');
const src=readFileSync(new URL('../src/components/analytics.tsx',import.meta.url),'utf8');
const app=readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');
const catalog=readFileSync(new URL('../src/screens/DesignSystem.tsx',import.meta.url),'utf8');
for(const pattern of ['export function MetricGroup','export function CallsChart','export function AcquisitionActivityPanel','export function RevenueOverviewPanel','export function OpportunityDonut','export function PipelineStageChart'])assert.ok(src.includes(pattern),`Missing ${pattern}`);
assert.ok(src.includes('not evidence'),'Revenue integrity guardrail');
assert.ok(app.includes('<AcquisitionActivityPanel ')&&app.includes('<RevenueOverviewPanel '),'Dashboard composition');
assert.ok(catalog.includes("key:'segmented-metrics'")&&catalog.includes("key:'daily-calls-chart'")&&catalog.includes("key:'revenue-composition'"),'Catalog specimens');
console.log('PASS 12 analytics/date/component assertions');
