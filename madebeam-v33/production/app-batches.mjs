import { failure } from './crm-v1.mjs';

export const CALLING_BATCH_STORE = 'appCallingBatches';

const invalid = message => failure(422, 'invalid_input', message);
const missing = message => failure(404, 'not_found', message);
const nameKey = name => name.trim().toLowerCase();

export function changeAppBatch(store, core, id, input, now) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw invalid('Expected a JSON object.');
  store.items ??= [];
  if (!id) {
    if (Object.keys(input).length !== 1 || typeof input.name !== 'string' || !input.name.trim() || input.name.length > 90) {
      throw invalid('Enter a batch name up to 90 characters.');
    }
    const name = input.name.trim();
    if (store.items.some(batch => !batch.archivedAt && nameKey(batch.name) === nameKey(name))) {
      throw failure(409, 'conflict', 'A calling batch already has this name.');
    }
    const batch = { id: crypto.randomUUID(), name, contactIds: [], createdAt: now };
    store.items.push(batch);
    return batch.id;
  }

  const batch = store.items.find(item => item.id === id && !item.archivedAt);
  if (!batch) throw missing('Calling batch not found.');
  const { action, personIds } = input;
  if (action === 'archive' && Object.keys(input).length === 1) {
    batch.archivedAt = now;
    return batch.id;
  }
  if (Object.keys(input).length !== 2 || !['add', 'remove'].includes(action) || !Array.isArray(personIds) ||
      !personIds.length || personIds.length > 2000 ||
      personIds.some(personId => typeof personId !== 'string' || !personId || personId.length > 200)) {
    throw invalid('Choose people to add or remove.');
  }
  const selected = new Set(personIds);
  if (action === 'add') {
    const savedIds = new Set(core.contacts.map(person => person.id));
    if (personIds.some(personId => !savedIds.has(personId))) throw missing('One or more selected people could not be found.');
    batch.contactIds = [...new Set([...batch.contactIds, ...selected])];
  } else {
    batch.contactIds = batch.contactIds.filter(personId => !selected.has(personId));
  }
  return batch.id;
}
