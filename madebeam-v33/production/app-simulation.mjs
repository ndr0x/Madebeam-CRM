import { suppressionReason } from '../src/acquisition-policy.mjs';
import { validDate } from '../src/operations.mjs';
import { failure } from './crm-v1.mjs';

export const SIMULATION_STORE = 'appCallSimulation';
const invalid = message => failure(422, 'invalid_input', message);
const conflict = message => failure(409, 'simulation_conflict', message);
const missing = message => failure(404, 'not_found', message);
const outcomes = {
  connected: 'Connected · Relevant', preview: 'Preview accepted', meeting: 'Meeting booked',
  'no-answer': 'No answer', voicemail: 'Voicemail', gatekeeper: 'Gatekeeper',
  'not-now': 'Not a priority', 'not-fit': 'Not a fit', dnc: 'Do not call',
};
const stopsFollowUp = new Set(['dnc','not-fit']);
const conversationOutcomes = new Set(['connected','preview','meeting','not-now','not-fit']);
const hasPhone = phone => typeof phone === 'string' && /^\+?[\d ().-]+$/.test(phone) && /^\d{7,15}$/.test(phone.replace(/\D/g, ''));

export function simulationReady(core, account, person, records) {
  return hasPhone(person?.phone) && !suppressionReason(core, account, person) &&
    records.appSimulationReviews?.[person.id]?.phone === person.phone;
}

export function reviewSimulationPerson(core, records, batches, batchId, personId, actorId, now) {
  const batch = batches.items?.find(item => item.id === batchId && !item.archivedAt);
  const person = core.contacts.find(item => item.id === personId && batch?.contactIds.includes(item.id));
  const account = core.accounts.find(item => item.id === person?.accountId);
  if (!batch || !person || !account) throw missing('Choose a saved person in this batch.');
  if (!hasPhone(person.phone) || suppressionReason(core, account, person)) {
    throw conflict('This person cannot be marked ready. Check the number and Do Not Call status.');
  }
  records.appSimulationReviews ??= {};
  records.appSimulationReviews[person.id] = { at:now, actorId, phone:person.phone };
  return batchId;
}

export function simulationView(store, actorId) {
  const actor = store.actors?.[actorId];
  return {
    session: actor?.session || null,
    activities: actor?.activities || [],
    tasks: actor?.tasks || [],
    suppressedIds: actor?.suppressedIds || [],
  };
}

export function changeSimulation(store, core, records, batches, actorId, sessionId, input, now) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw invalid('Choose a simulation action.');
  store.actors ??= {};
  const actor = store.actors[actorId] ??= { session:null, activities:[], tasks:[], suppressedIds:[] };
  let session = actor.session;
  const { action, contactId } = input;
  const fields = {
    begin:['action','batchId','contactId'], dial:['action','contactId'], connect:['action'], end:['action'],
    cancel:['action'], 'no-answer':['action'], voicemail:['action'], stop:['action'], pause:['action','value'], select:['action','contactId'],
    outcome:['action','contactId','attemptId','dispositionId','note','qualification','followUp','advance','assisted'],
  };
  if (!Object.hasOwn(fields, action) || Object.keys(input).some(key => !fields[action].includes(key))) throw invalid('Choose a valid simulation action.');
  if (action === 'begin') {
    if (sessionId || session?.attempt) throw conflict('Finish the active simulated call first.');
  } else if (!session || session.id !== sessionId) throw missing('Simulation session not found.');
  const batch = batches.items?.find(item => item.id === (sessionId ? session.batchId : input.batchId) && !item.archivedAt);
  if (!batch && !['stop','cancel','outcome','end'].includes(action)) throw missing('Calling batch not found.');
  const people = new Map(core.contacts.map(person => [person.id, person]));
  const accounts = new Map(core.accounts.map(account => [account.id, account]));
  const suppressed = new Set(actor.suppressedIds);
  const allowed = id => {
    const person = people.get(id);
    return !suppressed.has(id) && simulationReady(core, accounts.get(person?.accountId), person, records);
  };
  const linked = new Set(batch?.contactIds || []);
  const start = id => ({ id:crypto.randomUUID(), contactId:id, phase:'dialing', startedAt:now, connected:false });
  if (action === 'begin') {
    const queue = [...linked].filter(allowed);
    const first = contactId || queue[0];
    if (!queue.includes(first)) throw conflict('Review at least one contact before starting a simulation.');
    session = actor.session = { id:crypto.randomUUID(), batchId:batch.id, selectedId:first, queue,
      attemptedIds:[], paused:false, active:true, attempt:start(first) };
    return session.id;
  }
  const attempt = session.attempt;
  switch (action) {
    case 'dial':
      if (!session.active || attempt || session.paused || session.attemptedIds.includes(contactId) ||
        !session.queue.includes(contactId) || !linked.has(contactId) || !allowed(contactId)) {
        throw conflict('This person is unavailable in the current simulation queue.');
      }
      session.selectedId = contactId;
      session.attempt = start(contactId);
      break;
    case 'connect':
      if (attempt?.phase !== 'dialing' || !linked.has(attempt.contactId) || !allowed(attempt.contactId)) {
        throw conflict('This simulated attempt is no longer eligible to connect.');
      }
      attempt.phase = 'connected';
      attempt.connected = true;
      break;
    case 'end':
      if (attempt?.phase !== 'connected') throw conflict('There is no connected simulated call.');
      attempt.phase = 'wrap';
      attempt.endedAt = now;
      break;
    case 'no-answer':
    case 'voicemail':
      if (attempt?.phase !== 'dialing') throw conflict('There is no unanswered simulated call.');
      attempt.phase = 'wrap';
      attempt.endedAt = now;
      break;
    case 'cancel':
      if (attempt?.phase !== 'dialing') throw conflict('Only an unanswered simulation can be cancelled.');
      session.attempt = null;
      break;
    case 'pause':
      if (!session.active || typeof input.value !== 'boolean') throw conflict('Start a simulation before pausing.');
      session.paused = input.value;
      break;
    case 'select':
      if (attempt || !linked.has(contactId)) throw conflict('Finish the active call before switching people.');
      session.selectedId = contactId;
      break;
    case 'stop':
      if (attempt) throw conflict('Finish the active call before ending the session.');
      actor.session = null;
      break;
    case 'outcome': {
      const { attemptId, dispositionId, note, followUp, qualification, advance, assisted } = input;
      const directNoAnswer = attempt?.phase === 'dialing' && dispositionId === 'no-answer';
      if (!attempt || attempt.id !== attemptId || attempt.contactId !== contactId ||
        (!directNoAnswer && attempt.phase !== 'wrap')) throw conflict('Choose the active simulated attempt.');
      const unanswered = ['no-answer','voicemail'].includes(dispositionId);
      if (!Object.hasOwn(outcomes, dispositionId) || attempt.connected === unanswered) {
        throw invalid('Choose an outcome compatible with the simulated call.');
      }
      if (typeof note !== 'string' || note.length > 4000 || typeof advance !== 'boolean' || typeof assisted !== 'boolean' ||
        qualification !== undefined && (!['qualified','unqualified'].includes(qualification) || !conversationOutcomes.has(dispositionId))) {
        throw invalid('Enter a valid outcome and qualification.');
      }
      if (followUp && (stopsFollowUp.has(dispositionId) || typeof followUp.title !== 'string' || !followUp.title.trim() ||
        followUp.title.length > 160 || !validDate(followUp.due))) throw invalid('Enter a follow-up title and date for a compatible outcome.');
      const activity = { id:attempt.id, contactId, type:'call', title:`Simulated · ${outcomes[dispositionId]}`,
        detail:note.trim() || 'Simulation outcome recorded', time:now, dispositionId, qualification,
        connected:attempt.connected, decisionMaker:attempt.connected && conversationOutcomes.has(dispositionId),
        durationSeconds:Math.max(0, Math.floor((Date.parse(attempt.endedAt || now) - Date.parse(attempt.startedAt))/1000)) };
      actor.activities.push(activity);
      if (followUp) actor.tasks.push({ id:crypto.randomUUID(), contactId, title:`Simulated · ${followUp.title.trim()}`, due:followUp.due, done:false });
      if (dispositionId === 'dnc' && !suppressed.has(contactId)) {
        actor.suppressedIds.push(contactId);
        suppressed.add(contactId);
      }
      session.attemptedIds.push(contactId);
      session.attempt = null;
      const index = session.queue.indexOf(contactId) + 1;
      const next = [...session.queue.slice(index), ...session.queue.slice(0,index)]
        .find(id => !session.attemptedIds.includes(id) && linked.has(id) && allowed(id));
      session.active = Boolean(next);
      if (next && advance && !session.paused) {
        session.selectedId = next;
        if (assisted) session.attempt = start(next);
      }
      break;
    }
  }
  return session.id;
}
