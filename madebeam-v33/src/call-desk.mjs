import {buildWorkboard,operatingDay,validDate,synchronizeTasks} from './operations.mjs';
import {addWorkdays} from './revenue-cadences.mjs';

const commitments=new Set(['Callback','Preview','Requested email','Follow-up','Qualification','Nurture']);
const closed=a=>a?.suppressed||['Disqualified','Do not call','Do not contact','Client'].includes(a?.status);
export function callDesk({core,ops,cadences,recovery={calls:[],pendingDispositions:[]},now=new Date()}){
 const board=buildWorkboard(core,ops,now,cadences),today=operatingDay(now);
 const accounts=new Map(core.accounts.map(a=>[a.id,a])),people=new Map(core.contacts.map(p=>[p.id,p]));
 const rows=board.items.map(t=>({...t,group:(t.due>today||Date.parse(t.dueAt)>now.getTime())&&!t.overdue?'Upcoming':commitments.has(t.type)&&t.overdue?'Overdue commitments':commitments.has(t.type)&&t.dueToday?'Today’s commitments':t.type==='Qualification'?'Buyer decisions':'Due outreach'}));
 for(const r of cadences.all||[])if(['review','blocked'].includes(r.status)&&!rows.some(t=>t.contactId===r.contactId&&t.source==='cadence'))rows.push({id:'review:'+r.id,accountId:r.accountId,contactId:r.contactId,title:r.reason||'Review buyer next action',type:'Qualification',source:'cadence',sourceId:r.id,due:r.due||'',group:'Buyer decisions'});
 for(const o of core.opportunities||[])if(!['Won','Lost'].includes(o.stage)&&(!o.next?.trim()||!validDate(o.nextDate)))rows.push({id:'gap:opportunity:'+o.id,accountId:o.accountId,contactId:o.contactId||'',title:'Set the next opportunity action',source:'opportunity',sourceId:o.id,type:'Missing next action',due:'',group:'Buyer decisions'});
 for(const r of cadences.all||[])if(['engaged','paused'].includes(r.status)&&!rows.some(t=>t.accountId===r.accountId&&t.contactId===r.contactId)&&!closed(accounts.get(r.accountId)))rows.push({id:'gap:buyer:'+r.id,accountId:r.accountId,contactId:r.contactId,title:'Review buyer: no dated next action',source:'cadence',sourceId:r.id,type:'Missing next action',due:'',group:'Buyer decisions'});
 for(const call of [...(recovery.calls||[]),...(recovery.pendingDispositions||[])])rows.push({id:'recovery:'+call.id,accountId:call.account_id,contactId:call.contact_id,title:'Reconcile interrupted call',source:'recovery',type:'Recovery',due:'',group:'Session recovery'});
 const groups=['Session recovery','Overdue commitments','Today’s commitments','Buyer decisions','Due outreach','Upcoming'];
 const unique=[...new Map(rows.map(r=>[r.id,r])).values()].filter(r=>r.source==='recovery'||!closed(accounts.get(r.accountId))).map(r=>({...r,account:accounts.get(r.accountId)?.name||'Unknown account',person:people.get(r.contactId)?.name||'',tier:accounts.get(r.accountId)?.tier||'B',identityNeedsReview:!r.contactId||people.get(r.contactId)?.accountId!==r.accountId}));
 unique.sort((a,b)=>groups.indexOf(a.group)-groups.indexOf(b.group)||(a.dueAt||a.due||'9999').localeCompare(b.dueAt||b.due||'9999')||a.tier.localeCompare(b.tier)||a.id.localeCompare(b.id));
 const nextActions={};
 for(const r of unique)if(!r.identityNeedsReview&&validDate(r.due)&&!r.id.startsWith('gap:')&&r.source!=='recovery'){
  const k=r.accountId+':'+r.contactId,old=nextActions[k];
  if(!old||commitments.has(r.type)&&!commitments.has(old.type))nextActions[k]=r;
 }
 const buyerAuthority={};for(const [id,signals] of Object.entries(core.buyerSignals||{})){const event=cadences.history?.find(e=>e.id===signals.sourceEventId);if(signals.decisionMaker&&event?.contactId)buyerAuthority[id+':'+event.contactId]=true;}
 return {today,defaultReviewDate:addWorkdays(today,1),groups,items:unique,nextActions,buyerAuthority,counts:Object.fromEntries(groups.map(g=>[g,unique.filter(r=>r.group===g).length]))};
}

export function deferReview(core,cad,{accountId,contactId,due,eventId},now=new Date()){
 if(typeof eventId!=='string'||!eventId||eventId.length>200)throw Error('A stable event ID is required');
 const old=cad.events.find(e=>e.id===eventId);
 if(old){if(old.kind!=='review_deferral'||old.accountId!==accountId||old.contactId!==contactId||old.due!==due)throw Error('Event ID conflicts with an earlier action');return {duplicate:true};}
 if(!validDate(due)||due<operatingDay(now))throw Error('Choose today or a future review date');
 if(!core.contacts.some(p=>p.id===contactId&&p.accountId===accountId))throw Error('Choose the exact buyer');
 const row=cad.enrollments.find(r=>r.accountId===accountId&&r.contactId===contactId&&r.status==='review'&&r.reviewType==='intent');
 if(!row||closed(core.accounts.find(a=>a.id===accountId)))throw Error('This buyer has no open intent review');
 if(!cad.events.some(e=>e.accountId===accountId&&e.contactId===contactId&&['connected','qualified','reply','buyer_conversation'].includes(e.result)))throw Error('Save the buyer conversation first');
 const id='cadence:buyer:'+row.id;core.tasks??=[];
 let task=core.tasks.find(t=>t.id===id);if(!task){task={id,accountId,contactId,sourceType:'cadence',sourceId:row.id,owner:'You'};core.tasks.push(task);}
 Object.assign(task,{type:'Qualification',title:'Review buyer conversation and agree next action',due,done:false,cancelled:false});
 row.nextDate=due;row.reason='Buyer decision explicitly deferred until '+due;
 cad.events.push({id:eventId,kind:'review_deferral',accountId,contactId,enrollmentId:row.id,result:'review_deferred',due,at:operatingDay(now)});
 synchronizeTasks(core);return {taskId:id,due};
}
