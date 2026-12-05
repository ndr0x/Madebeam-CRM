import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const components=readFileSync(new URL('../src/components/analytics.tsx',import.meta.url),'utf8');
const styles=readFileSync(new URL('../src/index.css',import.meta.url),'utf8');
const page=readFileSync(new URL('../src/screens/Analytics.tsx',import.meta.url),'utf8');
assert.ok(components.includes('function ChartTooltip('),'Daily charts share a tooltip renderer');
assert.ok(components.includes('className="mb-chart-tooltip-dot"'),'Each tooltip metric has a marker');
assert.ok(components.includes('aria-hidden="true"'),'Decorative dots are hidden from screen readers');
assert.ok(components.includes("total: '#D6D6D6'"),'Total dial attempts use neutral grey');
for(const [label,value,color] of [
 ['Dials','record.dials','total'],
 ['Connections','record.connections','primary'],
 ['Decision makers','record.decisionMakers','secondary'],
 ['Previews','record.previews','primary'],
 ['Meetings','record.meetings','secondary']
]) assert.ok(components.includes(`label:'${label}',value:${value},color:ANALYTICS_COLORS.${color}`),`${label} marker uses expected semantic tone`);
assert.ok(styles.includes('.mb-chart-tooltip-dot{display:inline-block;width:8px;height:8px;border-radius:50%'),'Dots use the consistent compact round style');
assert.ok(styles.includes('.mb-chart-tooltip-label{display:inline-flex;align-items:center;gap:8px'),'Dots align with the row text');
assert.ok(styles.includes('width:194px;pointer-events:none'),'Tooltip has room for all labels');
for(const text of ['>Activity</button>','>Results</button>','aria-label="Activity metrics"','aria-label="Results metrics"'])assert.ok(page.includes(text),`Analytics uses ${text}`);
console.log('PASS: Analytics Activity/Results labels and 5 semantic tooltip markers.');
