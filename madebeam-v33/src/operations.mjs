/** CRM operating projections. These are pure functions so the UI and backend can share rules. */
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const terminalActivations = new Set(['Fulfilled', 'Declined']);
const terminalStages = new Set(['Won', 'Lost']);
export const validDate = value => typeof value === 'string' && ISO_DATE.test(value) && !Number.isNaN(Date.parse(value + 'T12:00:00Z')) && new Date(value+'T12:00:00Z').toISOString().slice(0,10)===value;
export function operatingDay(now=new Date()){return new Intl.DateTimeFormat('en-CA',{timeZone:process.env.CRM_TIMEZONE||'Africa/Casablanca',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);}

export function businessDayDates(count = 22, at = new Date()) {
  const date = new Date(operatingDay(at)+'T12:00:00Z');
  const result = [];
  while (result.length < count) {
    if (date.getUTCDay() !== 0 && date.getUTCDay() !== 6) result.unshift(date.toISOString().slice(0, 10));
    date.setUTCDate(date.getUTCDate() - 1);
  }
  return result;
}

function upsertLinkedTask(core, source, task, active) {
  const index = core.tasks.findIndex(t => t.id === source);
  if (index < 0) {
    if (active) core.tasks.push({ ...task, id: source, linkedSource: source, done: false, owner: 'You' });
    return;
  }
  const previous = core.tasks[index];
  if (!active) {
    if (!previous.done) Object.assign(previous, { done: true, autoClosed: true });
    return;
  }
  const modified = previous.due !== task.due || previous.title !== task.title;
  Object.assign(previous, task, { linkedSource: source });
  if (modified) Object.assign(previous, { done: false, autoClosed: false });
}

/** Ensures each buyer promise and active opportunity appears exactly once in Activity. */
export function synchronizeTasks(core) {
  if (!Array.isArray(core.tasks)) core.tasks = [];
  for(const t of core.tasks)if(t.id?.startsWith('opp:next:')){t.done=true;t.autoClosed=true;t.migratedTo='linked:opportunity:'+t.sourceId;}
  for (const a of core.activations || []) {
    if (!a?.id) continue;
    const source = 'linked:activation:' + a.id;
    const active = !terminalActivations.has(a.status) && validDate(a.due) && !!a.accountId;
    upsertLinkedTask(core, source, {
      accountId: a.accountId, title: String(a.next || 'Follow up on ' + (a.type || 'buyer commitment')),
      due: a.due, dueAt:a.dueAt||'', contactId:a.contactId, type: a.type === 'Post-Click Preview' ? 'Preview' : 'Follow-up',
      notes: a.evidence || '', sourceType: 'activation', sourceId: a.id,
    }, active);
  }
  // Recover a callback after the carrier disposition was saved but the browser closed before task creation.
  for (const c of core.callEvents || []) {
    if (!c?.telnyxAttemptId || c.disposition !== 'Callback' || !validDate(c.due) || !c.accountId) continue;
    const source = 'linked:call:' + c.telnyxAttemptId;
    const resolved=core.callEvents.slice(core.callEvents.indexOf(c)+1).some(e=>e.accountId===c.accountId&&e.contactId===c.contactId)||['Qualified','Activated','Nurture','Disqualified','Client','Do not call'].includes(core.accounts?.find(a=>a.id===c.accountId)?.status);
    const equivalent = core.tasks.some(t => t.id !== source && !t.done && t.accountId === c.accountId && t.contactId === c.contactId && t.due === c.due && t.type === 'Callback');
    upsertLinkedTask(core, source, {
      accountId: c.accountId, contactId: c.contactId, title: 'Return requested call', due: c.due, dueAt:c.dueAt||'', timezone:c.timezone||'',
      type: 'Callback', notes: c.note || '', sourceType: 'call', sourceId: c.telnyxAttemptId,
    }, !equivalent&&!resolved);
  }
  for (const o of core.opportunities || []) {
    if (!o?.id) continue;
    const source = 'linked:opportunity:' + o.id;
    const active = !terminalStages.has(o.stage) && validDate(o.nextDate) && !!o.accountId && !!o.next;
    upsertLinkedTask(core, source, {
      accountId: o.accountId, contactId:o.contactId, title: String(o.next || 'Advance opportunity'), due: o.nextDate,
      type: 'Follow-up', sourceType: 'opportunity', sourceId: o.id,
      notes: `${o.type || 'Opportunity'}: ${o.title || 'Untitled'}`,
    }, active);
  }
  for(const t of core.tasks){
    if(t.sourceType==='cadence'&&t.type==='Qualification'&&core.accounts?.some(a=>a.id===t.accountId&&['Qualified','Nurture','Disqualified','Client','Do not call'].includes(a.status)))t.done=true;
    if(['cadence','routing','commitment'].includes(t.sourceType)&&core.accounts?.some(a=>a.id===t.accountId&&(a.suppressed||['Disqualified','Do not call','Do not contact'].includes(a.status)))){t.done=true;t.cancelled=true;}
  }
  return core;
}

/** One workboard from manual tasks, buyer promises, opportunity actions, and routing touches. */
export function buildWorkboard(core, ops, now = new Date(), cadenceBoard = null) {
  const today = operatingDay(now);
  const cloned = structuredClone(core);
  synchronizeTasks(cloned);
  const accounts = new Map((cloned.accounts || []).map(a => [a.id, a.name]));
  const rows = (cloned.tasks || []).filter(t => !t.done && validDate(t.due)).map(t => ({
    id: t.id, source: t.sourceType || 'task', accountId: t.accountId || '',
    account: accounts.get(t.accountId) || '', title: t.title || 'Follow up', due: t.due,
    contactId:t.contactId||'',dueAt:t.dueAt||'',timezone:t.timezone||'',type: t.type || 'Task', overdue: t.dueAt?Date.parse(t.dueAt)<now.getTime():t.due < today, dueToday: t.due === today&&(!t.dueAt||Date.parse(t.dueAt)<=now.getTime()),
  }));
  // Routing touches stay in ops because their resolution is managed by the routing engine.
  const enrolledAccountIds=new Set((cadenceBoard?.all||[]).map(x=>x.accountId));
  for (const t of ops.touches || []) {
    if(enrolledAccountIds.has(t.accountId))continue;
    if (t.status !== 'open' || !validDate(t.due) || (cloned.tasks || []).some(x=>x.id==='linked:route:'+t.id)) continue;
    rows.push({ id: t.id, source: 'routing', accountId: t.accountId || '',
      account: accounts.get(t.accountId) || '', title: t.description || t.type || 'Follow up',
      due: t.due, type: t.type || 'Routing', overdue: t.due < today, dueToday: t.due === today });
  }
  for(const c of cadenceBoard?.all||[]){
    if(c.status!=='active'||!validDate(c.due))continue;
    rows.push({id:'cadence:'+c.id,source:'cadence',accountId:c.accountId,contactId:c.contactId,account:c.account,title:`${c.channel==='call'?'Call':c.channel==='linkedin'?'LinkedIn':'Research'} ${c.person} · Tier ${c.tier}`,why:c.reason,due:c.due,type:c.channel,priority:c.priority,intentScore:c.intentScore,overdue:c.due<today,dueToday:c.due===today});
  }
  const rank=t=>t.overdue&&['Callback','Preview','Requested email','Follow-up','Qualification'].includes(t.type)?0:['Callback','Preview','Requested email'].includes(t.type)?1:t.type==='call'?2:t.type==='linkedin'?3:4;
  const bucket=t=>t.due>today||Date.parse(t.dueAt)>now.getTime()?3:['Callback','Preview','Requested email','Follow-up','Qualification'].includes(t.type)?t.overdue?0:1:2;
  rows.sort((a,b) => bucket(a)-bucket(b)||rank(a)-rank(b)||a.due.localeCompare(b.due)||(a.dueAt||'').localeCompare(b.dueAt||'')||(b.intentScore||0)-(a.intentScore||0)||a.account.localeCompare(b.account)||a.id.localeCompare(b.id));
  return { today, outstanding: rows.length, overdue: rows.filter(x => x.overdue).length,
    dueToday: rows.filter(x => x.dueToday).length, items: rows };
}

/** Disposition is counted once per attempt, with carrier ledger fallback after a browser crash. */
export function mergeCallEvents(core, ledger) {
  const seen=new Set();const output = (core.callEvents || []).filter(c=>{const id=c.telnyxAttemptId||c.id;if(seen.has(id))return false;seen.add(id);return true;});
  const linked = new Set(output.map(c => c.telnyxAttemptId).filter(Boolean));
  for (const r of ledger || []) {
    if (!r.disposition || linked.has(r.id)) continue;
    output.push({ id:'recovered:'+r.id, date:r.created_at.slice(0,10), time:r.created_at,
      accountId:r.account_id, contactId:r.contact_id, batchId:r.batch_id,
      disposition:r.disposition, dm:r.disposition === 'Decision-maker', qualified:!!r.qualified,
      note:r.note || '', due:r.follow_up_due || '', telnyxAttemptId:r.id, source:'telnyx-ledger-recovery' });
    linked.add(r.id);
  }
  return output;
}

export function buildCycleMetrics(core, ledger, now = new Date()) {
  const dates = businessDayDates(22, now);
  const beginning = dates[0], ending = operatingDay(now);
  const within = date => validDate(date) && date >= beginning && date <= ending;
  const calls = mergeCallEvents(core, ledger).filter(c => within(c.date));
  const connections = calls.filter(c => ['Decision-maker', 'Gatekeeper','Wrong stakeholder','Callback','Not interested'].includes(c.disposition));
  const dm = calls.filter(c => c.disposition === 'Decision-maker' || c.dm === true);
  const qualified = new Set([...(core.qualificationEvents||[]).filter(e=>within(e.date)).map(e=>e.accountId),...Object.entries(core.buyerSignals||{}).filter(([,s])=>within(s.lastQualifiedAt)&&s.sourceEventId&&s.decision==='qualified').map(([id])=>id)]);
  const activations = (core.activations || []).filter(a => within(a.date) && a.status !== 'Declined');
  const unique=[...new Map((core.opportunities||[]).map(o=>[o.id,o])).values()];
  const pilots = unique.filter(o => o.type === 'Pilot' && o.stage === 'Won' && o.paymentEvidence && within(o.closedAt || o.stageChangedAt));
  const retainers = unique.filter(o => o.type === 'Retainer' && o.stage === 'Won' && o.agreementEvidence && validDate(o.mrrStartDate) && within(o.closedAt || o.stageChangedAt));
  const activeRetainers=unique.filter(o=>o.type==='Retainer'&&o.stage==='Won'&&o.agreementEvidence&&validDate(o.mrrStartDate)&&o.mrrStartDate<=ending&&(!o.endedAt||o.endedAt>ending));
  return { period: { type:'22 working days', from:beginning, to:ending },
    dials: calls.length, startedAttempts: (ledger || []).filter(r => within(r.created_at.slice(0,10))).length,
    connections:connections.length, decisionMakerConversations:dm.length, qualifiedAccounts:qualified.size,
    buyerActivations:activations.length, paidPilotsWon:pilots.length, retainersWon:retainers.length,
    pilotRevenue:pilots.reduce((n,o)=>n+Number(o.amount||0),0),newSignedMRR:retainers.reduce((n,o)=>n+Number(o.amount||0),0),activeMRR:activeRetainers.reduce((n,o)=>n+Number(o.amount||0),0),historicalWinsNeedingEvidence:unique.filter(o=>o.stage==='Won'&&!(o.type==='Pilot'?o.paymentEvidence:o.agreementEvidence)).length,
    retainerTarget:3, retainerProgress:retainers.length/3 };
}

/** Only explicit buyer-backed cash expectations; no arbitrary stage probabilities. */
export function revenueForecast(core,now=new Date()){
 const today=operatingDay(now),open=(core.opportunities||[]).filter(o=>!terminalStages.has(o.stage));
 const backed=open.filter(o=>(!o.currency||o.currency==='USD')&&o.forecastEvidence&&validDate(o.expectedCashDate)&&o.expectedCashDate>=today&&Number.isFinite(o.expectedCashAmount)&&o.expectedCashAmount>=0);
 return {currency:'USD',basis:'Buyer-attested expected cash; not booked revenue or guaranteed collection',horizons:[7,30,60].map(days=>{const end=new Date(now.getTime()+days*86400000).toISOString().slice(0,10),included=backed.filter(o=>o.expectedCashDate<=end);return {days,amount:included.reduce((n,o)=>n+o.expectedCashAmount,0),opportunityIds:included.map(o=>o.id)};}),excludedWithoutEvidence:open.length-backed.length,risks:open.map(o=>({id:o.id,accountId:o.accountId,missingNextAction:!o.next||!validDate(o.nextDate),overdue:validDate(o.nextDate)&&o.nextDate<today,stageAgeDays:Math.max(0,Math.floor((now-Date.parse((o.stageChangedAt||o.date)+'T12:00:00Z'))/86400000))})),stages:Object.fromEntries([...new Set(open.map(o=>o.stage))].map(stage=>[stage,open.filter(o=>o.stage===stage).length]))};
}

export function acquisitionReport(core,cadences,now=new Date()){
 const dates=businessDayDates(22,now),from=dates[0],to=operatingDay(now),within=d=>d>=from&&d<=to;
 const events=(cadences.events||[]).filter(e=>within(e.at)),social=events.filter(e=>e.kind==='social');
 const cohort=new Set((cadences.enrollments||[]).filter(r=>within(r.startDate)).map(r=>r.accountId));
 const all=(cadences.events||[]).filter(e=>cohort.has(e.accountId)&&e.at<=to);
 const touched=new Set(all.filter(e=>e.kind==='touch'&&e.channel==='call').map(e=>e.accountId));
 const meaningful=new Set(all.filter(e=>['connected','qualified','buyer_conversation'].includes(e.result)).map(e=>e.accountId));
 const qualified=new Set(all.filter(e=>e.kind==='classification'&&e.result==='qualified').map(e=>e.accountId));
 const previews=new Set((core.activations||[]).filter(a=>cohort.has(a.accountId)&&a.date<=to).map(a=>a.accountId));
 const pilots=new Set((core.opportunities||[]).filter(o=>cohort.has(o.accountId)&&o.type==='Pilot'&&o.stage==='Won'&&o.paymentEvidence&&o.closedAt<=to).map(o=>o.accountId));
 const retainers=new Set((core.opportunities||[]).filter(o=>cohort.has(o.accountId)&&o.type==='Retainer'&&o.stage==='Won'&&o.agreementEvidence&&o.closedAt<=to).map(o=>o.accountId));
 return {period:{from,to},basis:'Recorded events for agencies first scheduled in this 22-working-day cohort; snapshot counts are not predicted conversions',cohort:{targeted:cohort.size,attempted:touched.size,meaningfulConversations:meaningful.size,qualified:qualified.size,previews:previews.size,paidPilots:pilots.size,signedRetainers:retainers.size},social:Object.fromEntries([...new Set(social.map(e=>e.result))].map(result=>[result,social.filter(e=>e.result===result).length])),waiting:{firstAttempt:[...cohort].filter(id=>!touched.has(id)).length,conversation:[...touched].filter(id=>!meaningful.has(id)).length,intentDecision:(core.accounts||[]).filter(a=>a.status==='Intent review').length},disqualifiedReasons:(core.accounts||[]).filter(a=>a.status==='Disqualified').map(a=>({accountId:a.id,reason:a.disqualificationReason||'Historical reason not recorded'})),lostReasons:(core.opportunities||[]).filter(o=>o.stage==='Lost'&&within(o.closedAt)).map(o=>({id:o.id,reason:o.blocker||o.evidence||'Historical reason not recorded'}))};
}
