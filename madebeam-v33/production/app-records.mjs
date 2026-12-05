import { callEligibility } from '../src/acquisition-policy.mjs';
import { mergeCallEvents, synchronizeTasks } from '../src/operations.mjs';
import { failure } from './crm-v1.mjs';
import { CALLING_BATCH_STORE } from './app-batches.mjs';
import { SIMULATION_STORE, simulationReady, simulationView } from './app-simulation.mjs';

const json = value => Response.json(value, { headers: { 'Cache-Control': 'private, no-store' } });
const asArray = value => Array.isArray(value) ? value : [];
const text = value => typeof value === 'string' ? value : '';
const lower = value => text(value).trim().toLowerCase();
const tier = value => ['A', 'B', 'C'].includes(value) ? value : 'B';
const priority = value => ['Urgent', 'High', 'Medium', 'Low'].includes(value) ? value : undefined;
const country = value => ({ 'united states': 'US', uk: 'GB', 'united kingdom': 'GB', canada: 'CA' }[lower(value)] || (/^[a-z]{2}$/i.test(value) ? value.toUpperCase() : ''));
const stage = value => value === 'Discovery' ? 'Discovery call' : text(value);

export async function readNamespace(db, name, fallback = {}) {
  const row = await db.prepare('SELECT data,revision FROM workspace_stores WHERE namespace=?').get(name);
  return row ? { data: JSON.parse(row.data), revision: row.revision } : { data: fallback, revision: 0 };
}

function companyRecord(account, aliases) {
  return {
    id: account.id, name: text(account.name), domain: text(account.domain),
    city: text(account.city), countryCode: country(account.countryCode || account.country),
    timeZone: text(account.timezone || account.timeZone), industry: text(account.industry || account.category),
    tier: tier(account.tier), createdAt: text(account.createdAt || account.created), aliases: asArray(aliases),
  };
}

function personRecord(core, person, account, records, ops, now) {
  const fields = records.personFields?.[person.id] || {};
  const override = core.contactOverride?.[person.id] || {};
  const phone = text(override.phone || person.phone);
  const suppressed = person.suppressed || account?.suppressed || person.suppressedChannels?.includes('call') ||
    account?.suppressedChannels?.includes('call') || ['Do not call', 'Do not contact'].includes(account?.status) ||
    asArray(core.callEvents).some(event => event.disposition === 'Do not call' && (event.contactId === person.id || (account && event.accountId === account.id)));
  const ready = account && !suppressed && callEligibility(core, account, person, records, {
    windows: ops.callingWindows || {}, now, phone
  }).eligible;
  return {
    id: person.id, companyId: account?.id || '', company: text(account?.name), name: text(person.name),
    role: text(person.title || person.role), domain: text(account?.domain), phone, email: text(person.email),
    website: text(account?.website || account?.domain), city: text(fields.city || person.city || account?.city),
    tier: tier(account?.tier), status: suppressed ? 'Do not call' : ready ? 'Ready' : 'Needs review',
    simulationReady: !suppressed && simulationReady(core, account, person, records),
    initials: text(person.name).trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase(),
    avatar: text(fields.headshotUrl || person.avatar), brandColor: text(account?.brandColor) || '#222222',
    signal: text(account?.signal), pain: text(account?.pain), lastTouch: '', batch: text(person.batch), notes: '',
    industry: text(account?.industry || account?.category), buyerStage: text(fields.buyerStage || person.buyerStage || account?.status),
    linkedin: text(fields.linkedin || person.linkedin), countryCode: country(fields.country || person.country || account?.country),
    timeZone: text(fields.timezone || person.timezone || account?.timezone),
  };
}

export function recordActivity(core, companies) {
  const personCompanies = new Map(asArray(core.contacts).map(person => [person.id, person.accountId]));
  const accountFor = item => item.accountId || personCompanies.get(item.contactId);
  const activity = (row, id, type, title, detail, time, companyId = accountFor(row)) => ({
    id: String(id), contactId: text(row.contactId), companyId: text(companyId), accountName: companies.get(companyId)?.name || '',
    type, title: text(title), detail: text(detail), time: text(time),
  });
  const calls = asArray(core.callEvents).map(call => ({
    ...activity(call, `call:${call.id}`, 'call', call.disposition || 'Call', call.note, call.time || call.date),
    outcome: text(call.disposition), connected: Boolean(call.connectedAt || call.connected || call.dm ||
      ['Decision-maker', 'Gatekeeper', 'Wrong stakeholder', 'Callback', 'Not interested'].includes(call.disposition)),
    decisionMaker: Boolean(call.dm), qualification: call.qualified ? 'qualified' : undefined
  }));
  const notes = [...companies.values()].flatMap(account => {
    const values = [...asArray(account.notes), ...asArray(core.notes?.[account.id])];
    return values.map((entry, index) => activity(entry || {}, `note:${entry?.id || `${account.id}:${index}`}`,
      'note', 'Note', typeof entry === 'string' ? entry : entry?.text, entry?.date || entry?.createdAt, account.id));
  });
  const existing = asArray(core.activity).filter(row => row?.id && row.type !== 'call').map(row =>
    activity(row, `activity:${row.id}`, ['note', 'task', 'preview', 'opportunity'].includes(row.type) ? row.type : 'note',
      row.title || row.action, row.detail || row.text, row.time || row.date || row.createdAt));
  return [...new Map([...calls, ...notes, ...existing].map(row => [row.id, row])).values()];
}

function recordTasks(core, companies) {
  return asArray(core.tasks).filter(row => row.id && !row.cancelled).map(row => ({
    id: row.id, contactId: text(row.contactId), companyId: text(row.accountId),
    accountName: companies.get(row.accountId)?.name || '', title: text(row.title),
    due: text(row.due), done: Boolean(row.done), priority: priority(row.priority),
  }));
}

function recordDeals(core) {
  return asArray(core.opportunities).filter(row => row.id).map(row => ({
    id: row.id, contactId: text(row.contactId || row.buyerId), companyId: text(row.accountId), name: text(row.title || row.name),
    revenueType: /retainer/i.test(row.revenueType || row.kind || row.type || row.stage) ? 'Retainer' : 'Pilot',
    amount: Number(row.amount ?? row.value ?? 0), stage: stage(row.stage), closeDate: text(row.closeDate ?? row.close),
    nextAction: text(row.next ?? row.nextAction), nextActionDate: text(row.nextDate ?? row.nextActionDate ?? row.nextDue),
    owner: text(row.owner), blocker: text(row.blocker), stageChangedAt: text(row.stageChangedAt),
    stageHistory: asArray(row.stageHistory).map(event => ({ stage: stage(event.stage), time: text(event.time || event.at), label: text(event.label) })),
    qualifiedRequirements: row.qualifiedRequirements, meddic: row.meddic,
  }));
}

export function resolveCompany(companies, value) {
  const exact = companies.find(company => company.id === value);
  if (exact) return exact;
  const matches = companies.filter(company => [company.name, ...asArray(company.aliases)].some(name => lower(name) === lower(value)));
  if (matches.length > 1) throw failure(409, 'ambiguous_company', 'Several companies have this name. Open it from Records.');
  return matches[0] || null;
}

function page(items, url, revision) {
  const limit = Number(url.searchParams.get('limit') ?? 50);
  const start = Number(url.searchParams.get('cursor') ?? 0);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100 || !Number.isSafeInteger(start) || start < 0) {
    throw failure(422, 'invalid_page', 'Choose a valid page size and cursor.');
  }
  const expected = url.searchParams.get('revision');
  if (start > 0 && expected !== revision) throw failure(409, 'stale_page', 'Records changed while loading. Refresh the directory.');
  const ordered = [...items].sort((left, right) => left.id < right.id ? -1 : left.id > right.id ? 1 : 0);
  return json({ items: ordered.slice(start, start + limit), nextCursor: start + limit < items.length ? start + limit : null, revision });
}

export async function readAppRecords({ db, request, actor, writeEnabled = false }) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/api\/app\/v1/, '');
  if (request.method !== 'GET') throw failure(405, 'read_only', 'The Records preview is read-only.');
  if (path === '/bootstrap') return json({ actor: { id: actor.id, name: actor.name, role: actor.role }, capabilities: { records: true, write: writeEnabled, liveCalling: false } });
  if (path === '/simulation') {
    const { data } = await readNamespace(db, SIMULATION_STORE);
    return json({ ...simulationView(data, actor.id), revision:String(db.revision) });
  }
  const route = /^\/(companies|people|activities|tasks|opportunities|lists|batches)(?:\/([^/]+))?$/.exec(path);
  if (!route || (route[2] && !['companies', 'people'].includes(route[1]))) throw failure(404, 'not_found', 'Not found.');
  if (route[1] === 'batches') {
    const { data } = await readNamespace(db, CALLING_BATCH_STORE);
    return page(asArray(data.items).filter(batch => !batch.archivedAt), url, String(db.revision));
  }
  const core = await readNamespace(db, 'core');
  const records = await readNamespace(db, 'records');
  const ops = await readNamespace(db, 'ops');
  const revision = String(db.revision);
  const data = core.data;
  const rawCompanies = new Map(asArray(data.accounts).map(account => [account.id, account]));
  const companies = [...rawCompanies.values()].map(company => companyRecord(company, records.data.companyAliases?.[company.id]));
  const people = () => asArray(data.contacts).map(person => personRecord(data, person,
    rawCompanies.get(person.accountId), records.data, ops.data, new Date()));
  if (route[2]) {
    let id;
    try { id = decodeURIComponent(route[2]); } catch { throw failure(422, 'invalid_record_id', 'Invalid record ID.'); }
    const record = route[1] === 'companies' ? resolveCompany(companies, id) : people().find(person => person.id === id);
    if (!record) throw failure(404, 'not_found', 'Record not found.');
    return json({ record, revision });
  }
  let items;
  switch (route[1]) {
    case 'companies': items = companies; break;
    case 'people': items = people(); break;
    case 'activities': {
      const ledger = await db.prepare('SELECT * FROM call_attempts ORDER BY created_at DESC').all();
      items = recordActivity({ ...data, callEvents: mergeCallEvents(data, ledger) }, rawCompanies);
      break;
    }
    case 'tasks':
      synchronizeTasks(data);
      items = recordTasks(data, rawCompanies);
      break;
    case 'opportunities': items = recordDeals(data); break;
    case 'lists': {
      const lists = await readNamespace(db, 'lists');
      items = asArray(lists.data.items).filter(list => list.id && !list.archived).map(list => ({
        id: list.id, name: text(list.name), createdAt: text(list.createdAt),
        contactIds: [...new Set(asArray(list.members).map(member => member.contactId).filter(Boolean))],
      }));
      break;
    }
  }
  const companyId = url.searchParams.get('companyId');
  const contactId = url.searchParams.get('contactId');
  if (companyId && route[1] !== 'companies') items = items.filter(item => item.companyId === companyId);
  if (contactId && !['companies', 'people'].includes(route[1])) items = items.filter(item => item.contactId === contactId);
  const q = lower(url.searchParams.get('q'));
  if (q && ['companies', 'people'].includes(route[1])) items = items.filter(item => [item.name, item.domain, item.company, item.role, item.email].some(value => lower(value).includes(q)));
  return page(items, url, revision);
}
