import { callingIdentity, IMPORT_FIELDS, prepareCallingImport, previewPreparedCallingImport } from '../../frontend/src/lib/calling-import.mjs';
import { normalizeUSPhone, suppressionReason } from '../src/acquisition-policy.mjs';
import { failure, digest } from './crm-v1.mjs';
import { readNamespace } from './app-records.mjs';
import { CALLING_BATCH_STORE, changeAppBatch } from './app-batches.mjs';

export const BATCH_IMPORT_STORE = 'appBatchImports';
const MAX_FILE_BYTES = 6_000_000;
const EXPIRY_MS = 60 * 60 * 1000;
const invalid = message => failure(422, 'invalid_input', message);
const stale = () => failure(409, 'stale_edit', 'Records changed. Preview the file again before importing.');
const expired = () => failure(410, 'import_expired', 'Import preview expired. Preview the file again.');
const text = value => typeof value === 'string' ? value.trim() : '';
const emailKey = value => text(value).toLowerCase();
const domainKey = value => text(value).toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/$/, '');
const phoneKey = value => normalizeUSPhone(value) || text(value).replace(/\D/g, '');
const fields = new Set(IMPORT_FIELDS.map(field => field.key));

function addToIndex(index, key, item) {
  if (!key) return;
  const list = index.get(key);
  if (list) list.push(item);
  else index.set(key, [item]);
}

function linkedInKey(value) {
  if (!value) return '';
  let link;
  try { link = new URL(/^https?:\/\//i.test(value) ? value : 'https://'+value); }
  catch { return ''; }
  if (link.protocol !== 'https:' || link.username || link.password || link.port ||
    !['linkedin.com','www.linkedin.com'].includes(link.hostname) || !/^\/(?:in|pub)\/[^/]+\/?$/i.test(link.pathname)) return '';
  return 'https://www.linkedin.com'+link.pathname.replace(/\/$/, '');
}

function validateRow(row) {
  const limits = { name:160, company:160, role:160, email:254, phone:60, domain:253, website:500, city:120, timeZone:100, linkedin:500 };
  for (const [field, limit] of Object.entries(limits)) if (row[field].length > limit) return `${field} exceeds ${limit} characters`;
  if (!callingIdentity(row.name) || !callingIdentity(row.company)) return 'Name or company is invalid';
  if (row.countryCode && !/^[A-Z]{2}$/.test(row.countryCode)) return 'Use a two-letter country code';
  if (row.timeZone) {
    try { new Intl.DateTimeFormat('en', { timeZone: row.timeZone }); }
    catch { return 'Invalid IANA time zone'; }
  }
  if (row.domain && !/^(?:[a-z\d](?:[a-z\d-]*[a-z\d])?\.)+[a-z\d]{2,}$/i.test(row.domain)) return 'Invalid company domain';
  if (row.linkedin && !linkedInKey(row.linkedin)) return 'Invalid LinkedIn profile URL';
  return '';
}

function planImport(csv, mapping, core, records, now) {
  let preview;
  try { preview = previewPreparedCallingImport(prepareCallingImport(csv), mapping, false); }
  catch (error) { throw invalid(error.message); }
  const byName = new Map(), byDomain = new Map(), byEmail = new Map(), byProfile = new Map();
  const accountPeople = new Map();
  for (const account of core.accounts) {
    const aliases = [account.name, ...(records.companyAliases?.[account.id] || [])];
    for (const name of new Set(aliases.map(value => callingIdentity(text(value))))) addToIndex(byName, name, account);
    addToIndex(byDomain, domainKey(account.domain), account);
  }
  function indexPerson(person) {
    addToIndex(accountPeople, person.accountId, person);
    addToIndex(byEmail, emailKey(person.email), person);
    addToIndex(byProfile, linkedInKey(records.personFields?.[person.id]?.linkedin || person.linkedin)?.toLowerCase(), person);
  }
  for (const person of core.contacts) indexPerson(person);
  const issues = [...preview.issues], linked = new Set(), newAccounts = [], newPeople = [], rows = [];
  let matched = 0, duplicates = 0;
  for (const row of preview.rows) {
    const invalidReason = validateRow(row);
    const reject = reason => issues.push({ line: row.line, reason });
    if (invalidReason) { reject(invalidReason); continue; }
    const nameKey = callingIdentity(row.company);
    const names = byName.get(nameKey) || [];
    const domains = byDomain.get(row.domain) || [];
    const possibleAccounts = domains.length ? domains : names.filter(account => !row.domain || !account.domain);
    const profile = linkedInKey(row.linkedin);
    const uniquePeople = [...new Set([...(byEmail.get(row.email) || []), ...(byProfile.get(profile.toLowerCase()) || [])])];
    const scopedAccounts = uniquePeople.length === 1
      ? possibleAccounts.filter(account => account.id === uniquePeople[0].accountId)
      : possibleAccounts;
    if (scopedAccounts.length > 1 || uniquePeople.length > 1) {
      reject('More than one CRM record matches. Add a unique company domain or person identifier.');
      continue;
    }
    const savedPerson = uniquePeople[0];
    let account = scopedAccounts[0];
    if (savedPerson && account?.id !== savedPerson.accountId) {
      reject('The matching person belongs to a different company.');
      continue;
    }
    const newAccount = !account;
    account ??= { id:crypto.randomUUID(), name:row.company, domain:row.domain, city:row.city,
      country:row.countryCode, timezone:row.timeZone, tier:row.tier, status:'Prospecting', createdAt:now };
    const people = accountPeople.get(account.id) || [];
    const phone = phoneKey(row.phone);
    const name = callingIdentity(row.name);
    const phones = phone ? people.filter(person => phoneKey(person.phone) === phone) : [];
    const named = people.filter(person => callingIdentity(text(person.name)) === name);
    if (phones.length > 1 || (savedPerson && phones.length && phones[0] !== savedPerson)) {
      reject('Person identifiers match different CRM records.');
      continue;
    }
    let person = savedPerson || phones[0];
    if (!person && named.length) {
      if (named.length > 1 || row.email && emailKey(named[0].email) ||
        profile && (records.personFields?.[named[0].id]?.linkedin || named[0].linkedin) ||
        phone && phoneKey(named[0].phone)) {
        reject('A matching name has different or ambiguous identifiers.');
        continue;
      }
      person = named[0];
    }
    if (person && linked.has(person.id)) { duplicates++; continue; }
    if (newAccount) {
      newAccounts.push(account);
      addToIndex(byName, nameKey, account);
      addToIndex(byDomain, row.domain, account);
    }
    if (person) matched++;
    else {
      person = { id:crypto.randomUUID(), accountId:account.id, name:row.name, title:row.role, email:row.email,
        phone:row.phone, country:row.countryCode, timezone:row.timeZone, city:row.city, linkedin:profile, createdAt:now };
      newPeople.push({ person, account });
      indexPerson(person);
    }
    linked.add(person.id);
    rows.push(row);
  }
  return { rows, issues:issues.sort((a, b) => a.line - b.line), total:preview.total, linked:[...linked],
    counts:{ newCount:newPeople.length, existingCount:matched, duplicateCount:duplicates }, newAccounts, newPeople };
}

function batchTarget(batchStore, targetId, name) {
  if (!targetId) {
    if (!name || name.length > 90) throw invalid('Enter a batch name up to 90 characters.');
    if (batchStore.items?.some(batch => !batch.archivedAt && batch.name.toLowerCase() === name.toLowerCase())) {
      throw failure(409, 'conflict', 'A calling batch already has this name.');
    }
    return;
  }
  const batch = batchStore.items?.find(item => item.id === targetId && !item.archivedAt);
  if (!batch) throw failure(404, 'not_found', 'Calling batch not found.');
  return batch;
}

function importBucket(env) {
  if (!env.BUCKET) throw failure(503, 'storage_unavailable', 'Private import storage is unavailable.');
  return env.BUCKET;
}

export async function previewBatchImport({ db, request, env, actor, readBody }) {
  if (request.headers.get('If-Match') !== String(db.revision)) throw stale();
  const contentType = request.headers.get('Content-Type') || '';
  if (!contentType.startsWith('multipart/form-data;')) throw invalid('Choose a CSV or TSV file.');
  let form;
  const bytes = await readBody(request, MAX_FILE_BYTES + 32_768);
  try { form = await new Response(bytes, { headers:{ 'Content-Type':contentType } }).formData(); }
  catch { throw invalid('Could not read the upload.'); }
  const file = form.get('file');
  if (typeof file?.arrayBuffer !== 'function' || !/\.(csv|tsv|txt)$/i.test(file.name) || file.name.length > 255 || file.size > MAX_FILE_BYTES) {
    throw invalid('Choose a CSV or TSV file up to 6 MB.');
  }
  const targetId = text(form.get('batchId'));
  const name = text(form.get('name'));
  if (targetId.length > 200 || name.length > 90) throw invalid('Choose a valid calling batch and name.');
  let mapping;
  try { mapping = JSON.parse(form.get('mapping')); }
  catch { throw invalid('Match the file columns before importing.'); }
  if (!mapping || typeof mapping !== 'object' || Array.isArray(mapping) ||
    Object.entries(mapping).some(([key, value]) => !fields.has(key) || !Number.isInteger(value))) {
    throw invalid('Choose valid file columns.');
  }
  const now = new Date().toISOString();
  const [core, records, batches, drafts] = await Promise.all([
    readNamespace(db, 'core'), readNamespace(db, 'records'), readNamespace(db, CALLING_BATCH_STORE), readNamespace(db, BATCH_IMPORT_STORE),
  ]);
  batchTarget(batches.data, targetId, name);
  let csv;
  try { csv = new TextDecoder('utf-8', { fatal:true }).decode(await file.arrayBuffer()); }
  catch { throw invalid('Save the file as UTF-8 CSV or TSV.'); }
  const report = planImport(csv, mapping, { accounts:[], contacts:[], ...core.data }, records.data, now);
  const { rows, issues, total, counts } = report;
  const bucket = importBucket(env);
  const id = crypto.randomUUID();
  const key = 'v0196/imports/batches/'+id+'.csv';
  const current = drafts.data.items || [];
  const remaining = current.filter(item => item.expiresAt > Date.now()).slice(-49);
  const saved = { id, key, actorId:actor.id, targetId, name, mapping, source:file.name,
    hash:await digest(csv), expiresAt:Date.now() + EXPIRY_MS, revision:String(db.revision + 1) };
  await bucket.put(key, csv, { httpMetadata:{ contentType:'text/csv; charset=utf-8' } });
  try {
    await db.prepare('INSERT INTO workspace_stores(namespace,data,revision,saved_at) VALUES(?,?,1,?) ON CONFLICT(namespace) DO UPDATE SET data=excluded.data,revision=workspace_stores.revision+1,saved_at=excluded.saved_at')
      .run(BATCH_IMPORT_STORE, JSON.stringify({ items:[...remaining, saved] }), now);
  } catch (error) {
    await bucket.delete(key).catch(() => {});
    throw error;
  }
  const retained = new Set(remaining.map(item => item.id));
  await Promise.allSettled(current.filter(item => !retained.has(item.id)).map(item => bucket.delete(item.key)));
  return Response.json({ id, revision:saved.revision, rows:rows.slice(0, 5), validCount:rows.length, issues, total, counts },
    { status:201, headers:{ 'Cache-Control':'private, no-store' } });
}

export async function commitBatchImport({ db, env, actor, draftId, core, records, batches, input, now }) {
  if (!input || Object.keys(input).length !== 2 || typeof input.acceptSkipped !== 'boolean' || typeof input.reviewed !== 'boolean') {
    throw invalid('Review the file and confirm skipped rows before importing.');
  }
  const { data:drafts } = await readNamespace(db, BATCH_IMPORT_STORE);
  const draft = drafts.items?.find(item => item.id === draftId && item.actorId === actor.id);
  if (!draft || draft.expiresAt <= Date.now()) throw expired();
  if (draft.revision !== String(db.revision)) throw stale();
  const bucket = importBucket(env);
  const object = await bucket.get(draft.key);
  if (!object) throw expired();
  const csv = new TextDecoder().decode(await object.arrayBuffer());
  if (await digest(csv) !== draft.hash) throw expired();
  const plan = planImport(csv, draft.mapping, core, records, now);
  if (!plan.linked.length || plan.issues.length && !input.acceptSkipped) throw invalid('Review and acknowledge skipped rows before importing.');
  const existing = batchTarget(batches, draft.targetId, draft.name);
  const id = existing?.id || changeAppBatch(batches, core, undefined, { name:draft.name }, now);
  core.accounts.push(...plan.newAccounts);
  core.contacts.push(...plan.newPeople.map(item => item.person));
  if (input.reviewed) {
    records.appSimulationReviews ??= {};
    for (const { person, account } of plan.newPeople) {
      if (phoneKey(person.phone).length >= 7 && !suppressionReason(core, account, person)) {
        records.appSimulationReviews[person.id] = { at:now, actorId:actor.id, phone:person.phone };
      }
    }
  }
  changeAppBatch(batches, core, id, { action:'add', personIds:plan.linked }, now);
  batches.items.find(item => item.id === id).source = draft.source;
  drafts.items = drafts.items.filter(item => item.id !== draft.id);
  return { id, drafts, counts:plan.counts, cleanup:() => bucket.delete(draft.key) };
}
