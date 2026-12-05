import { validDate } from '../src/operations.mjs';
import { changeOpportunityStage, PIPELINE_STAGES } from '../src/revenue-cadences.mjs';
import { recordActivity } from './app-records.mjs';
import { failure } from './crm-v1.mjs';

const invalid = message => failure(422, 'invalid_input', message);
const conflict = message => failure(409, 'conflict', message);
const object = value => value && typeof value === 'object' && !Array.isArray(value);
const closed = stage => stage === 'Won' || stage === 'Lost';
const keys = ['metrics','economicBuyer','decisionCriteria','decisionProcess','identifyPain','champion'];
const limits = { name:160, revenueType:10, stage:20, closeDate:10, nextAction:500, nextActionDate:10, owner:160, blocker:1000, taskTitle:160 };

function validateAssessment(core, deal, value, now) {
  if (!object(value) || Object.keys(value).some(key => !keys.includes(key))) throw invalid('Choose a valid MEDDIC criterion.');
  const companies = new Map(core.accounts.map(account => [account.id, account]));
  const activityIds = new Set(recordActivity(core, companies).filter(row => row.companyId === deal.accountId).map(row => row.id));
  const assessment = { ...deal.meddic };
  for (const [key, entry] of Object.entries(value)) {
    if (!object(entry) || !['unknown','exploring','confirmed','disproved'].includes(entry.state)
      || typeof entry.note !== 'string' || entry.note.length > 4000
      || entry.state === 'confirmed' && entry.note.trim().length < 5) {
      throw invalid('Add specific evidence before confirming a criterion.');
    }
    if (entry.source && (typeof entry.source !== 'string' || !activityIds.has(entry.source))) {
      if (assessment[key]?.source !== entry.source) throw invalid('Choose activity from the linked company.');
    }
    const prior = assessment[key];
    const note = entry.note.trim();
    const source = entry.source || '';
    if (prior?.state === entry.state && prior.note === note && (prior.source || '') === source) continue;
    assessment[key] = { state:entry.state, note, source, updatedAt:now };
  }
  return assessment;
}

export function changeAppOpportunity(core, id, input, now) {
  if (!object(input)) throw invalid('Expected a JSON object.');
  core.opportunities ??= [];
  const deal = id ? core.opportunities.find(row => row.id === id) : {
    id:crypto.randomUUID(), stage:'Qualified', currency:'USD', date:now.slice(0, 10), owner:'You',
  };
  if (!deal) throw failure(404, 'not_found', 'Opportunity not found.');
  const value = {};
  for (const [key, entry] of Object.entries(input)) {
    if (Object.hasOwn(limits, key) && typeof entry === 'string' && entry.length <= limits[key]) {
      value[key] = entry.trim();
      continue;
    }
    if (key === 'amount' && typeof entry === 'number' && entry > 0 && entry <= 1_000_000_000 &&
      Math.abs(Math.round(entry * 100) - entry * 100) < 0.00001) {
      value.amount = Math.round(entry * 100) / 100;
      continue;
    }
    if (!id && key === 'contactId' && typeof entry === 'string' && entry.length <= 200) {
      const contact = core.contacts.find(row => row.id === entry);
      if (!contact || !core.accounts.some(account => account.id === contact.accountId)) throw invalid('Choose a person with a linked company.');
      deal.accountId = contact.accountId;
      deal.contactId = contact.id;
      continue;
    }
    if (id && key === 'meddic') {
      value.meddic = validateAssessment(core, deal, entry, now);
      continue;
    }
    if (id && key === 'qualifiedRequirements' && object(entry)
      && ['decisionMaker','nextStep','evidence'].every(field => typeof entry[field] === 'boolean')
      && Object.keys(entry).length === 3) {
      value.qualifiedRequirements = entry;
      continue;
    }
    throw invalid(`Invalid field: ${key}.`);
  }
  if (value.name === '' || (!id && (!value.name || !value.amount || !value.revenueType || !deal.contactId))) {
    throw invalid('Enter an opportunity name, deal type and positive amount, and choose a linked person.');
  }
  if (value.revenueType && !['Pilot','Retainer'].includes(value.revenueType)) throw invalid('Choose a deal type.');
  for (const date of [value.closeDate, value.nextActionDate]) {
    if (date && !validDate(date)) throw invalid('Choose a valid date.');
  }
  const previousStage = deal.stage;
  const previousStageChangedAt = deal.stageChangedAt;
  const displayStage = previousStage === 'Discovery' ? 'Discovery call' : previousStage;
  const nextStage = value.stage ?? displayStage;
  if (!PIPELINE_STAGES.includes(nextStage)) throw invalid('Choose a valid pipeline stage.');
  if (nextStage !== displayStage && (closed(nextStage) || closed(displayStage))) {
    throw conflict('Use the existing CRM pipeline to close a deal with the required evidence.');
  }
  if (closed(displayStage) && ((value.amount !== undefined && value.amount !== Number(deal.amount ?? deal.value)) ||
    (value.revenueType !== undefined && value.revenueType !== deal.type) || value.taskTitle)) {
    throw conflict('Closed revenue terms are locked.');
  }
  if (id && value.revenueType && deal.type && value.revenueType !== deal.type) {
    throw conflict('Open a separate opportunity for a different offer.');
  }
  const beforeAction = deal.next ?? deal.nextAction ?? '';
  const beforeDate = deal.nextDate ?? deal.nextActionDate ?? deal.nextDue ?? '';
  const nextAction = value.nextAction ?? beforeAction;
  const nextDate = value.nextActionDate ?? beforeDate;
  const updateAction = !id || nextStage !== displayStage || nextAction !== beforeAction || nextDate !== beforeDate || Boolean(value.taskTitle);
  for (const [source, target] of [
    ['name','title'], ['revenueType','type'], ['amount','amount'], ['closeDate','closeDate'],
    ['owner','owner'], ['blocker','blocker'], ['meddic','meddic'], ['qualifiedRequirements','qualifiedRequirements'],
  ]) if (Object.hasOwn(value, source)) deal[target] = value[source];
  if (!id) core.opportunities.push(deal);
  if (updateAction && !closed(displayStage)) {
    if (nextStage === 'Pilot' && deal.type === 'Retainer') throw invalid('Use a pilot opportunity for the Pilot stage.');
    const eventIndex = core.activity.length;
    try { changeOpportunityStage(core, { id:deal.id, stage:nextStage, next:value.taskTitle || nextAction, nextDate, asOf:now.slice(0, 10) }); }
    catch (error) { throw invalid(error.message); }
    const event = core.activity[eventIndex];
    const moved = nextStage !== displayStage;
    event.type = 'opportunity';
    event.title = !id ? 'Opportunity created' : moved ? 'Opportunity stage changed' : 'Opportunity next step updated';
    event.detail = moved ? `${displayStage} → ${nextStage}` : deal.title;
    event.time = now;
    if (!id || moved) {
      deal.stageChangedAt = now;
      (deal.stageHistory ??= []).push({ stage:nextStage, time:now, label:moved ? event.detail : event.title });
    } else {
      // The hosted stage command also synchronizes the linked task. A next-step edit keeps the stage age.
      deal.stageChangedAt = previousStageChangedAt;
      deal.stage = previousStage;
    }
  } else {
    core.activity.push({ id:crypto.randomUUID(), accountId:deal.accountId, contactId:deal.contactId,
      type:'opportunity', title:value.meddic ? 'Qualification evidence updated' : 'Opportunity updated', detail:deal.title, time:now });
  }
  return deal.id;
}
