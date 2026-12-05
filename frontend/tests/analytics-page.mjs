import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildAcquisitionReport,DEFAULT_ANALYTICS_TARGETS,metricPercent } from '../src/lib/analytics-page.ts';
const now=new Date('2026-11-19T12:00:00');
const contacts=[{id:'a',company:'Agency One'},{id:'b',company:'Agency One'},{id:'c',company:'Agency Two'}];
const activities=[
 {id:'1',type:'call',contactId:'a',time:'2026-11-18T14:00:00',connected:true,decisionMaker:true,dispositionId:'preview'},
 {id:'2',type:'call',contactId:'b',time:'2026-11-18T14:30:00',connected:true,decisionMaker:true,dispositionId:'meeting'},
 {id:'3',type:'call',contactId:'c',time:'2026-11-19T14:30:00',connected:false,decisionMaker:false,dispositionId:'no-answer'},
 {id:'4',type:'task',title:'Action completed',contactId:'a',time:'2026-11-18T15:30:00'},
 {id:'5',type:'task',title:'Follow-up scheduled',contactId:'a',time:'2026-11-18T15:31:00'},
 {id:'6',type:'call',contactId:'c',time:'2026-11-01T11:30:00',connected:true,decisionMaker:true,dispositionId:'preview'},
];
const opportunities=[
 {id:'o1',stage:'Won',revenueType:'Retainer',stageHistory:[{stage:'Won',time:'2026-11-18T18:00:00'}]},
 {id:'o2',stage:'Won',revenueType:'Pilot',stageHistory:[{stage:'Won',time:'2026-11-18T18:00:00'}]},
 {id:'o3',stage:'Won',revenueType:'Retainer'}, // Historical legacy deal: no period attribution
 {id:'o4',stage:'Qualified',revenueType:'Retainer',stageHistory:[{stage:'Won',time:'2026-11-18T18:00:00'}]},
];
const report=buildAcquisitionReport(activities,contacts,opportunities,'7d',now);
assert.equal(report.dials,3);
assert.equal(report.connections,2);
assert.equal(report.decisionMakers,2);
assert.equal(report.uniqueAccountsReached,2);
assert.equal(report.activeCallingDays,2);
assert.equal(report.completedActions,1);
assert.equal(report.scheduledCallbacks,1);
assert.equal(report.qualifiedAccounts,1,'Two contacts at one account count once');
assert.equal(report.previewsAccepted,1);
assert.equal(report.meetingsBooked,1);
assert.equal(report.dailyCommitments.reduce((sum,r)=>sum+r.previews,0),1);
assert.equal(report.dailyCommitments.reduce((sum,r)=>sum+r.meetings,0),1);
assert.equal(report.wonPilotsInPeriod,1);
assert.equal(report.wonRetainersInPeriod,1);
assert.equal(report.unattributedWonDeals,1);
assert.equal(report.workdays,5);
assert.equal(metricPercent(2,3),'67%');
assert.equal(metricPercent(0,0),'N/A');
assert.deepEqual(DEFAULT_ANALYTICS_TARGETS,{dialsPerDay:120,conversationsPerDay:15,retainersPerCycle:3});
const cycle=buildAcquisitionReport(activities,contacts,opportunities,'cycle',now);
assert.equal(cycle.workdays,22);
assert.equal(cycle.dials,4,'November 1 call belongs to cycle only');
const app=readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');
const page=readFileSync(new URL('../src/screens/Analytics.tsx',import.meta.url),'utf8');
const charts=readFileSync(new URL('../src/components/analytics.tsx',import.meta.url),'utf8');
assert.ok(app.includes("label:'Analytics'")&&app.includes("page==='analytics'")&&app.includes("'overview','analytics','dialer'"),'Analytics routing is wired for sidebar and hash');
for(const text of ["AnalyticsTab = 'input'|'output'",'CallsChart','CommitmentChart','RevenueOverviewPanel','PeriodControl','onOpenCallDesk','onOpenPipeline','mb-analytics-targets-v1'])assert.ok(page.includes(text),`Missing ${text}`);
assert.ok(charts.includes('export function CommitmentChart'),'Shared interactive chart is exported');
console.log('PASS: 29 reporting assertions including period filtering, distinct accounts, dated wins, shared charts and navigation.');
