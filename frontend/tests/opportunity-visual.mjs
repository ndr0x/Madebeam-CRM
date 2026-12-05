import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stages, seedOpportunities } from '../src/data/demo.ts';
import { canonicalOpportunityStage, opportunityColumns, moveOpportunityStage, filterOpportunities } from '../src/lib/opportunity-views.ts';
const css=readFileSync(new URL('../src/screens/opportunities.css',import.meta.url),'utf8');
const source=readFileSync(new URL('../src/screens/Opportunities.tsx',import.meta.url),'utf8');
const icons=readFileSync(new URL('../src/components/product-icons.tsx',import.meta.url),'utf8');
const icon=readFileSync(new URL('../src/assets/icons/wallet.svg',import.meta.url),'utf8');
const analytics=readFileSync(new URL('../src/components/analytics.tsx',import.meta.url),'utf8');
assert.deepEqual(stages,['Qualified','Discovery call','Preview','Pilot','Retainer','Won','Lost']);
const expected={
 'Qualified':['#e9f1ff','#215dc0'],
 'Discovery call':['#f1eafe','#7349aa'],
 'Preview':['#ffe9f2','#b43b77'],
 'Pilot':['#fff0d6','#925f09'],
 'Retainer':['#def8f3','#117d70'],
 'Won':['#dff8e8','#168049'],
 'Lost':['#ffebeb','#bb444b']
};
for(const [stage,[bg,fg]] of Object.entries(expected)) {
 assert.ok(css.includes(`data-stage="${stage}"]{--op-stage-bg:${bg};--op-stage-fg:${fg}}`),`No stage token for ${stage}`);
}
assert.equal(canonicalOpportunityStage('Discovery'),'Discovery call');
assert.equal(canonicalOpportunityStage('Qualified'),'Qualified');
assert.equal(opportunityColumns(seedOpportunities).length,7);
assert.equal(opportunityColumns(seedOpportunities).find(o=>o.stage==='Discovery call')?.count,1);
assert.equal(opportunityColumns(seedOpportunities).find(o=>o.stage==='Discovery call')?.retainerValue,5000);
assert.equal(filterOpportunities(seedOpportunities,[], 'All','discovery call').length,1);
assert.equal(opportunityColumns([...seedOpportunities,{...seedOpportunities[0],id:'legacy',stage:'Prospecting'}]).at(-1)?.stage,'Prospecting');
assert.equal(moveOpportunityStage(seedOpportunities,'o2','Pilot').find(o=>o.id==='o2')?.stage,'Pilot');
assert.match(css,/\.opportunity-deal-card\{[^}]*border:0;/);
assert.match(css,/\.opportunity-deal-footer\{[^}]*border-top:0;/);
assert.match(css,/\.opportunity-column-header\{[^}]*min-height:29px/);
assert.match(css,/\.opportunity-deal-value\{[^}]*font-size:14px;font-weight:400/);
assert.match(css,/\.opportunity-stage-pill\{[^}]*background:var\(--op-stage-bg\);color:var\(--op-stage-fg\)/);
assert.match(source,/className="opportunity-stage-pill"/);
assert.match(source,/data-stage=\{stage\}/);
assert.match(source,/IconWallet size=\{17\}/);
assert.match(source,/data-stage=\{canonicalOpportunityStage\(o\.stage\)\}/);
assert.match(source,/data-stage=\{canonicalOpportunityStage\(opportunity\.stage\)\}/);
assert.match(analytics,/canonicalOpportunityStage\(o\.stage\)===stage/);
assert.match(icons, /"wallet": <>/);
assert.match(icons, /export const IconWallet = makeProductIcon\("wallet"\)/);
for(const d of ['M7.98733 8.7168H16.0125','M7.44031 8.71671V7.34878','M18.9309 12.0908H16.651']){
 assert.ok(icon.includes(d));
 assert.ok(icons.includes(d));
}
assert.equal((icon.match(/stroke-width="1\.5"/g)||[]).length,3);
console.log('PASS 39 opportunity visual, stage palette, wallet icon, no-border/divider, compatibility and analytics assertions.');
