import fs from 'node:fs';
import {fixture,day} from '../tests/fixtures.mjs';
import {enroll,act,classifyBuyer,recordCommitment,cadenceBoard,changeOpportunityStage,addWorkdays} from '../src/revenue-cadences.mjs';
import {logSocial} from '../src/social-selling.mjs';
import {synchronizeTasks,buildWorkboard,buildCycleMetrics} from '../src/operations.mjs';
const f=fixture(18),{core,records,store,ops}=f;
const at='2026-11-30',snap=date=>{synchronizeTasks(core);const board=cadenceBoard(store,core,records,{asOf:date});return buildWorkboard(core,ops,new Date(date+'T20:00:00Z'),board);};
for(const a of core.accounts)enroll(store,core,records,{accountId:a.id,contactId:core.contacts.find(p=>p.accountId===a.id).id,asOf:day});
const before=snap(day);
function touch(row,result,date,note='Fictional operator call outcome',extra={}){const out=act(store,core,records,{enrollmentId:row.id,stepToken:row.stepToken,result,note,asOf:date,eventId:row.id+':'+result+':'+date,...extra});if(out.event?.channel==='call')core.callEvents.push({id:out.event.id,date,accountId:row.accountId,contactId:row.contactId,disposition:({no_answer:'No answer',voicemail:'Voicemail',gatekeeper:'Gatekeeper',wrong_stakeholder:'Wrong stakeholder',connected:'Decision-maker',opt_out:'Do not call'})[result]||result,dm:result==='connected',note});}
for(const row of store.enrollments)touch(row,row.accountId==='fictional-17'?'opt_out':'no_answer',day);
for(const index of [0,3,6]){
 const row=store.enrollments[index];
 logSocial(store,core,records,{accountId:row.accountId,contactId:row.contactId,result:'profile_researched',performed:true,note:'Fictional operator researched the buyer profile',asOf:row.nextDate,eventId:'social:'+index});
 touch(row,'connected',row.nextDate,'Fictional COO confirmed urgent campaign bottleneck');
 classifyBuyer(store,core,{enrollmentId:row.id,decision:'qualified',evidence:'Fictional COO confirmed recurring production demand and a live campaign',signals:{decisionMaker:true,productionBottleneck:true,recurringDemand:true,deadline:true},asOf:'2026-11-06',eventId:'classify:'+index});
 for(const [kind,date,due]of [['preview_accepted','2026-11-09','2026-11-10'],['preview_delivered','2026-11-10',''],['pilot_started','2026-11-11','2026-11-12'],['pilot_won','2026-11-13',''],['retainer_started','2026-11-17','2026-11-20'],['retainer_won','2026-11-23','']])recordCommitment(store,core,{enrollmentId:row.id,kind,note:'Fictional human-attested '+kind,due,asOf:date,eventId:index+':'+kind,paymentEvidence:kind==='pilot_won'?'Fictional invoice receipt '+index:'',agreementEvidence:kind==='retainer_won'?'Fictional signed contract '+index:'',mrrStartDate:kind==='retainer_won'?'2026-11-23':''});
}
const b=store.enrollments[1];touch(b,'gatekeeper',b.nextDate);touch(b,'wrong_stakeholder',b.nextDate,'Fictional analyst identified the correct COO',{channel:'call'});
logSocial(store,core,records,{accountId:b.accountId,contactId:'buyer-1-other',result:'buyer_conversation',performed:true,note:'Fictional founder discusses recurring campaign production next quarter',asOf:'2026-11-16',eventId:'b-social'});
classifyBuyer(store,core,{enrollmentId:b.id,decision:'qualified',evidence:'Fictional founder confirms recurring production requirement',signals:{decisionMaker:true,recurringDemand:true},asOf:'2026-11-16',eventId:'b-qualified'});
const opp=core.opportunities.find(o=>o.accountId===b.accountId);
changeOpportunityStage(core,{id:opp.id,stage:'Discovery call',next:'Fictional stakeholder discussion',nextDate:'2026-11-18',asOf:'2026-11-16'});
classifyBuyer(store,core,{enrollmentId:b.id,decision:'nurture',evidence:'Fictional buyer deferred budget to next quarter',due:'2027-01-11',asOf:'2026-11-18',eventId:'b-nurture'});
const c=store.enrollments[2];touch(c,'no_answer',c.nextDate);touch(c,'researched',c.nextDate);
const after=snap(at),metrics=buildCycleMetrics(core,[],new Date(at+'T20:00:00Z'));
if(metrics.retainersWon!==3||metrics.pilotRevenue!==3600||metrics.activeMRR!==15000||core.accounts[2].status!=='Prospecting'||c.reviewType!=='research')throw Error('Scenario invariant failed');
const result={scenario:'Fictional deterministic logic simulation. No real outreach or conversion prediction.',before,after,metrics,tiers:{A:6,B:6,C:6},socialActions:store.events.filter(e=>e.kind==='social').length,events:store.events.length};
fs.writeFileSync(new URL('../22_DAY_SCENARIO_RESULTS.json',import.meta.url),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({fictional:true,accounts:18,beforeItems:before.outstanding,afterItems:after.outstanding,metrics},null,2));
