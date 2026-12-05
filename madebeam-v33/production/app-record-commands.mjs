import { synchronizeTasks, validDate } from '../src/operations.mjs';
import { createList, newListStore, updateList } from '../src/lists.mjs';
import { digest, failure } from './crm-v1.mjs';
import { readNamespace } from './app-records.mjs';
import { changeAppOpportunity } from './app-opportunities.mjs';
import { CALLING_BATCH_STORE, changeAppBatch } from './app-batches.mjs';
import { BATCH_IMPORT_STORE, commitBatchImport } from './app-batch-imports.mjs';
import { SIMULATION_STORE, changeSimulation, reviewSimulationPerson } from './app-simulation.mjs';

const reply = (value, status = 200) => Response.json(value, { status, headers: { 'Cache-Control': 'private, no-store' } });
const invalid = message => failure(422, 'invalid_input', message);
const missing = message => failure(404, 'not_found', message);
const conflict = message => failure(409, 'conflict', message);
const own = (object, key) => Object.hasOwn(object, key);
const values = {
  company: { name: 160, domain: 253, city: 120, countryCode: 2, timeZone: 100, industry: 120, tier: 1, signal: 500 },
  person: { name: 160, role: 160, email: 254, phone: 60, city: 120, countryCode: 2, timeZone: 100, linkedin: 500, status: 20 },
  note: { companyId: 200, contactId: 200, text: 4000 },
  task: { companyId: 200, contactId: 200, title: 160, due: 10, priority: 10 },
  activity: { companyId: 200, contactId: 200, title: 160, detail: 4000, type: 10 },
};

function fields(input, allowed, required = []) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw invalid('Expected a JSON object.');
  const result = {};
  for (const [key, value] of Object.entries(input)) {
    if (!own(allowed, key) || typeof value !== 'string' || value.length > allowed[key]) throw invalid(`Invalid field: ${key}.`);
    result[key] = value.trim();
  }
  for (const key of required) if (!result[key]) throw invalid(`Enter ${key}.`);
  return result;
}

function location(input) {
  if (input.countryCode && !/^[A-Z]{2}$/i.test(input.countryCode)) throw invalid('Enter a two-letter country code.');
  if (input.timeZone) {
    try { new Intl.DateTimeFormat('en', { timeZone: input.timeZone }); }
    catch { throw invalid('Enter a valid IANA time zone.'); }
  }
  const patch = {};
  if (own(input, 'city')) patch.city = input.city;
  if (own(input, 'countryCode')) patch.country = input.countryCode.toUpperCase();
  if (own(input, 'timeZone')) patch.timezone = input.timeZone;
  return patch;
}

function accountFields(input) {
  const patch = location(input);
  if (own(input, 'name')) {
    if (!input.name) throw invalid('Enter a company name.');
    patch.name = input.name;
  }
  if (own(input, 'domain')) {
    const domain = input.domain.toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/$/, '');
    if (domain && !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9]{2,}$/i.test(domain)) throw invalid('Enter a valid company domain.');
    patch.domain = domain;
  }
  if (own(input, 'tier')) {
    if (!['A', 'B', 'C'].includes(input.tier)) throw invalid('Choose tier A, B, or C.');
    patch.tier = input.tier;
  }
  for (const key of ['industry', 'signal']) if (own(input, key)) patch[key] = input[key];
  return patch;
}

function profile(value) {
  if (!value) return '';
  let link;
  try { link = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`); }
  catch { throw invalid('Use a valid LinkedIn profile URL.'); }
  if (link.protocol !== 'https:' || !['linkedin.com','www.linkedin.com'].includes(link.hostname) || link.username || link.password || link.port || !/^\/(?:in|pub)\/[^/]+\/?$/i.test(link.pathname)) {
    throw invalid('Use a valid LinkedIn profile URL.');
  }
  return `https://www.linkedin.com${link.pathname.replace(/\/$/, '')}`;
}

function personFields(input) {
  const patch = location(input);
  if (own(input, 'name')) {
    if (!input.name) throw invalid('Enter a person name.');
    patch.name = input.name;
  }
  if (own(input, 'role')) patch.title = input.role;
  if (own(input, 'email')) {
    if (input.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) throw invalid('Enter a valid email address.');
    patch.email = input.email;
  }
  if (own(input, 'phone')) patch.phone = input.phone;
  if (own(input, 'status')) {
    if (!['Needs review', 'Do not call'].includes(input.status)) throw invalid('A record cannot be made callable by editing its status.');
    if (input.status === 'Do not call') patch.suppressed = true;
  }
  return patch;
}

function company(core, id) {
  const account = core.accounts.find(item => item.id === id);
  if (!account) throw missing('Company not found.');
  return account;
}

function person(core, id, companyId) {
  const contact = core.contacts.find(item => item.id === id);
  if (!contact || (companyId && contact.accountId !== companyId)) throw missing('Person not found for this company.');
  return contact;
}

function changeList(store, core, id, input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw invalid('Expected a list command.');
  const { name, personIds, action } = input;
  if (Object.keys(input).some(key => !['name','personIds','action'].includes(key))) throw invalid('Invalid list field.');
  if (personIds !== undefined && (!Array.isArray(personIds) || personIds.length > 10000 || personIds.some(id => typeof id !== 'string' || !id || id.length > 200))) {
    throw invalid('Choose valid saved people.');
  }
  const ids = [...new Set(personIds || [])];
  if (!id || action === 'rename') {
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 60) throw invalid('Choose a list name of 1–60 characters.');
    if (store.items.some(list => list.id !== id && !list.archived && list.name.toLowerCase() === name.trim().toLowerCase())) throw conflict('An active list already has this name.');
  }
  if (id && !store.items.some(list => list.id === id && !list.archived)) throw missing('List not found.');
  try {
    if (!id) return createList(store, core, { name, personIds: ids }).id;
    const list = store.items.find(item => item.id === id);
    switch (action) {
      case 'rename': return updateList(store, core, { listId: id, action, name }).id;
      case 'archive': return updateList(store, core, { listId: id, action, value: true }).id;
      case 'add': return updateList(store, core, { listId: id, action, members: ids.map(contactId => ({ contactId, accountId: person(core, contactId).accountId })) }).id;
      case 'remove': return updateList(store, core, { listId: id, action, memberIds: list.members.filter(member => ids.includes(member.contactId)).map(member => member.id) }).id;
      default: throw invalid('Unknown list action.');
    }
  } catch (error) {
    if (error.status) throw error;
    throw invalid(error.message);
  }
}

function applyCommand(core, records, route, id, input, now) {
  if (route === 'opportunities') return changeAppOpportunity(core, id, input, now);
  if (route === 'companies') {
    const patch = accountFields(fields(input, values.company, id ? [] : ['name']));
    const current = id ? company(core, id) : { id: crypto.randomUUID(), status: 'Prospecting', createdAt: now };
    if (patch.domain && core.accounts.some(account => account.id !== current.id && account.domain?.toLowerCase() === patch.domain.toLowerCase())) {
      throw conflict('A company already has this domain. Review the existing record.');
    }
    if (id && patch.name && patch.name !== current.name) {
      records.companyAliases ??= {};
      records.companyAliases[id] = [...new Set([...(records.companyAliases[id] || []), current.name])];
    }
    Object.assign(current, patch);
    if (!id) core.accounts.push(current);
    return current.id;
  }
  if (route === 'people') {
    const value = fields(input, id ? values.person : { ...values.person, companyId: 200 }, id ? [] : ['name', 'companyId']);
    const current = id ? person(core, id) : { id: crypto.randomUUID(), accountId: company(core, value.companyId).id, createdAt: now };
    const patch = personFields(value);
    if (patch.email && core.contacts.some(contact => contact.id !== current.id && contact.email?.toLowerCase() === patch.email.toLowerCase())) {
      throw conflict('A person already has this email address. Review the existing record.');
    }
    Object.assign(current, patch);
    if (own(value, 'linkedin') || own(patch, 'timezone') || own(patch, 'country') || own(patch, 'city')) {
      records.personFields ??= {};
      const details = records.personFields[current.id] ??= {};
      for (const key of ['timezone','country','city']) if (own(patch, key)) details[key] = patch[key];
      if (own(value, 'linkedin')) {
        const url = profile(value.linkedin);
        if (details.linkedin !== url) {
          details.linkedin = url;
          current.linkedin = url;
          if (details.headshotSource !== 'manual') {
            delete details.headshotUrl;
            delete details.headshotSource;
          }
        }
      }
    }
    if (!id) core.contacts.push(current);
    return current.id;
  }
  if (route === 'notes' || route === 'activities' || route === 'tasks' && !id) {
    const fieldSet = route === 'notes' ? values.note : route === 'activities' ? values.activity : values.task;
    const required = route === 'notes' ? ['companyId','text'] : route === 'activities' ? ['title','detail','type'] : ['title'];
    const value = fields(input, fieldSet, required);
    const account = value.companyId ? company(core, value.companyId) : null;
    if (value.contactId && !account) throw invalid('Choose the linked company for this person.');
    if (value.contactId) person(core, value.contactId, account.id);
    const createdId = crypto.randomUUID();
    if (route === 'notes') {
      core.notes ??= {};
      (core.notes[account.id] ??= []).push({ id: createdId, contactId: value.contactId || null, text: value.text, date: now });
    } else if (route === 'activities') {
      if (!['note', 'preview'].includes(value.type)) throw invalid('Choose a supported activity type.');
      core.activity.push({ id: createdId, accountId: account?.id || null, contactId: value.contactId || null,
        type: value.type, title: value.title, detail: value.detail, time: now, source: 'operator-app' });
    } else {
      if (value.due && !validDate(value.due)) throw invalid('Choose a valid due date.');
      if (value.priority && !['Urgent','High','Medium','Low'].includes(value.priority)) throw invalid('Choose a valid task priority.');
      core.tasks.push({ id: createdId, accountId: account?.id || null, contactId: value.contactId || null,
        title: value.title, due: value.due || '', priority: value.priority || 'Medium', type: 'Follow-up', owner: 'You', createdAt: now, done: false });
      core.activity.push({ id: crypto.randomUUID(), accountId: account?.id || null, contactId: value.contactId || null,
        type: 'task', title: 'Next action created', detail: value.title, time: now });
    }
    return createdId;
  }
  const action = typeof input?.done === 'boolean' && Object.keys(input).length === 1;
  const opportunityId = id?.startsWith('linked:opportunity:') ? id.slice('linked:opportunity:'.length) : '';
  const activeOpportunity = action && Boolean(opportunityId) && core.opportunities?.some(deal =>
    deal.id === opportunityId && !['Won','Lost'].includes(deal.stage) && deal.next && validDate(deal.nextDate));
  if (activeOpportunity) synchronizeTasks(core);
  const task = core.tasks.find(item => item.id === id && !item.cancelled);
  if (!task) throw missing('Task not found.');
  if (!activeOpportunity && (task.linkedSource || task.sourceType || task.sourceEventId || /^(linked:|cadence:|promise:|email-review:|opp:next:)/.test(task.id) ||
    ['Callback','Requested email','Qualification','Buyer review','Preview'].includes(task.type))) {
    throw conflict('This task belongs to an existing workflow. Update it through that workflow.');
  }
  if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).length !== 1) throw invalid('Choose an action for the task.');
  let title;
  if (typeof input.done === 'boolean') {
    if (task.done !== input.done) {
      task.done = input.done;
      task.completedAt = input.done ? now : '';
      title = input.done ? 'Action completed' : 'Action reopened';
    }
  } else if (['Urgent','High','Medium','Low'].includes(input.priority)) {
    if (task.priority !== input.priority) { task.priority = input.priority; title = 'Task priority changed'; }
  } else if (input.archive === true) {
    task.cancelled = true;
    task.cancelledAt = now;
    title = 'Task archived';
  } else throw invalid('Choose an action for the task.');
  if (title) core.activity.push({ id: crypto.randomUUID(), accountId: task.accountId, contactId: task.contactId,
    type: 'task', title, detail: task.title, time: now });
  return task.id;
}

export async function writeAppRecord({ db, request, env, actor, readJson }) {
  const url = new URL(request.url);
  const match = /^\/api\/app\/v1\/(companies|people|notes|tasks|lists|activities|opportunities|batches|batch-imports|simulation)(?:\/([^/]+))?$/.exec(url.pathname);
  if (!match || (match[2] && ['notes', 'activities'].includes(match[1])) ||
    (match[1] === 'batch-imports' && !match[2])) throw missing('Not found.');
  const [, route, encodedId] = match;
  if (request.method !== (encodedId ? 'PATCH' : 'POST')) throw failure(405, 'method_not_allowed', 'Method not allowed.');
  let id;
  try { id = encodedId ? decodeURIComponent(encodedId) : undefined; }
  catch { throw invalid('Invalid record ID.'); }
  const key = request.headers.get('Idempotency-Key');
  if (!key || !/^[a-z0-9._:-]{1,128}$/i.test(key)) throw invalid('A valid Idempotency-Key is required.');
  const expectedRevision = request.headers.get('If-Match');
  const body = await readJson(request);
  const payloadForHash = body && typeof body === 'object' && !Array.isArray(body) ? Object.fromEntries(Object.entries(body).sort(([a],[b]) => a.localeCompare(b))) : body;
  const requestHash = await digest(JSON.stringify(payloadForHash));
  const operation = `app:${request.method}:${route}:${id || ''}`;
  const stored = await db.prepare('SELECT request_hash,response FROM mbv33_api_replays WHERE member_id=? AND operation=? AND key=?').get(actor.id, operation, key);
  const status = id ? 200 : 201;
  if (stored) {
    if (stored.request_hash !== requestHash) throw conflict('This idempotency key already belongs to a different request.');
    return reply(JSON.parse(stored.response), status);
  }
  if (expectedRevision !== String(db.revision)) throw failure(409, 'stale_edit', 'Records changed. Review the latest data and save again.');
  const namespace = await readNamespace(db, 'core');
  const recordStore = await readNamespace(db, 'records');
  const core = { accounts: [], contacts: [], tasks: [], activity: [], ...namespace.data };
  const records = recordStore.data;
  const originalRecords = JSON.stringify(records);
  const now = new Date().toISOString();
  const listStore = route === 'lists' ? (await readNamespace(db, 'lists', newListStore())).data : null;
  const batchStore = ['batches','batch-imports','simulation'].includes(route) ? (await readNamespace(db, CALLING_BATCH_STORE)).data : null;
  const simStore = route === 'simulation' ? (await readNamespace(db, SIMULATION_STORE)).data : null;
  const imported = route === 'batch-imports'
    ? await commitBatchImport({ db, env, actor, draftId:id, core, records, batches:batchStore, input:body, now }) : null;
  let resultId;
  if (simStore) resultId = changeSimulation(simStore, core, records, batchStore, actor.id, id, body, now);
  else if (imported) resultId = imported.id;
  else if (id && batchStore && body?.action === 'review') {
    if (Object.keys(body).length !== 2 || typeof body.personId !== 'string' || body.personId.length > 200) throw invalid('Choose a valid saved person.');
    resultId = reviewSimulationPerson(core, records, batchStore, id, body.personId, actor.id, now);
  } else if (batchStore) resultId = changeAppBatch(batchStore, core, id, body, now);
  else if (listStore) resultId = changeList(listStore, core, id, body);
  else resultId = applyCommand(core, records, route, id, body, now);
  const response = { id: resultId, revision: String(db.revision + 1), ...(imported ? { counts:imported.counts } : {}) };
  const put = db.prepare('INSERT INTO workspace_stores(namespace,data,revision,saved_at) VALUES(?,?,1,?) ON CONFLICT(namespace) DO UPDATE SET data=excluded.data,revision=workspace_stores.revision+1,saved_at=excluded.saved_at');
  await db.exec('BEGIN');
  try {
    await put.run(simStore ? SIMULATION_STORE : batchStore ? CALLING_BATCH_STORE : listStore ? 'lists' : 'core',
      JSON.stringify(simStore || batchStore || listStore || core), now);
    if (imported) {
      await put.run('core', JSON.stringify(core), now);
      await put.run(BATCH_IMPORT_STORE, JSON.stringify(imported.drafts), now);
    }
    const updatedRecords = JSON.stringify(records);
    if (originalRecords !== updatedRecords) await put.run('records', updatedRecords, now);
    await db.prepare('INSERT INTO mbv33_api_replays(member_id,operation,key,request_hash,response) VALUES(?,?,?,?,?)').run(actor.id, operation, key, requestHash, JSON.stringify(response));
    await db.prepare('INSERT INTO audit_log(event,ref,details,at,actor) VALUES(?,?,?,?,?)').run(`app_${route}_${id ? 'updated' : 'created'}`, resultId, '', now, actor.id);
    await db.exec('COMMIT');
  } catch (error) {
    await db.exec('ROLLBACK');
    throw error;
  }
  if (imported) await imported.cleanup().catch(() => {});
  return reply(response, status);
}
