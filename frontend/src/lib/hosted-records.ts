import type { Activity, Contact, Opportunity, Task } from '../data/demo';
import type { CompanyRecord } from './records';
import type { RecordList } from './record-lists';
import type { CallingBatch, ImportMapping, ImportPreview } from './calling-batches';

export type HostedRecords = {
 companies: CompanyRecord[];
 people: Contact[];
 activities: Activity[];
 tasks: Task[];
 opportunities: Opportunity[];
 lists: RecordList[];
 batches: CallingBatch[];
 simulation: HostedSimulation;
 revision: string;
 writable: boolean;
};
export type HostedSimulation = {
 session: {
  id:string; batchId:string; selectedId:string; queue:string[]; attemptedIds:string[]; active:boolean; paused:boolean;
  attempt:null|{ id:string; contactId:string; phase:'dialing'|'connected'|'wrap'; startedAt:string; connected:boolean; endedAt?:string };
 } | null;
 activities:Activity[]; tasks:Task[]; suppressedIds:string[]; revision:string;
};

export type RecordCommand = { method: 'POST' | 'PATCH'; path: string; data: Record<string, unknown> };
export type BatchImportCounts = { newCount: number; existingCount: number; duplicateCount: number };
export type BatchImportReport = ImportPreview & { id: string; revision: string; validCount: number; counts: BatchImportCounts };
export type BatchImportInput = { file: File; name: string; batchId: string | null; mapping: ImportMapping };
export type PreviewBatchImport = (input: BatchImportInput) => Promise<BatchImportReport>;
type RecordResult = { id: string; counts?: BatchImportCounts };
export type SendRecordCommand = (command: RecordCommand) => Promise<RecordResult>;

type RecordItem = { id: string };
type Page<T> = { items: T[]; nextCursor: number | null; revision: string };

export class HostedRecordsError extends Error {
 constructor(readonly status: number, message: string, readonly code?: string) { super(message); }
}

async function read<T>(path: string, signal: AbortSignal): Promise<T> {
 const response = await fetch(`/api/app/v1/${path}`, {
  credentials: 'same-origin', cache: 'no-store', signal,
  headers: { Accept: 'application/json' },
 });
 if (!response.ok) {
  const body = await response.json().catch(() => ({}));
  throw new HostedRecordsError(response.status, body.error || 'Could not load hosted records.', body.code);
 }
 return response.json() as Promise<T>;
}

async function collect<T extends RecordItem>(resource: string, signal: AbortSignal) {
 const items: T[] = [];
 let cursor = 0;
 let revision = '';
 do {
  const params = new URLSearchParams({ limit: '100', cursor: String(cursor), revision });
  const page = await read<Page<T>>(`${resource}?${params}`, signal);
  if (!Array.isArray(page.items) || typeof page.revision !== 'string' ||
      page.items.some(item => typeof item?.id !== 'string') ||
      (page.nextCursor !== null && (!Number.isSafeInteger(page.nextCursor) || page.nextCursor <= cursor))) {
   throw new Error('The CRM returned an invalid record page.');
  }
  if (revision && revision !== page.revision) throw new HostedRecordsError(409, 'The workspace changed while loading.');
  revision = page.revision;
  items.push(...page.items);
  cursor = page.nextCursor ?? 0;
 } while (cursor > 0);
 return { items, revision };
}

export async function loadHostedRecords(signal: AbortSignal): Promise<HostedRecords> {
 const bootstrap = await read<{ capabilities?: { records?: boolean; write?: boolean } }>('bootstrap', signal);
 if (!bootstrap.capabilities?.records) throw new Error('The Records preview is unavailable.');
 for (let attempt = 0; ; attempt++) {
  try {
   const [companies, people, activities, tasks, opportunities, lists, batches, simulation] = await Promise.all([
    collect<CompanyRecord>('companies', signal), collect<Contact>('people', signal),
    collect<Activity>('activities', signal), collect<Task>('tasks', signal), collect<Opportunity>('opportunities', signal), collect<RecordList>('lists', signal),
    collect<CallingBatch>('batches', signal),
    read<HostedSimulation>('simulation', signal),
   ]);
   if (new Set([companies.revision, people.revision, activities.revision, tasks.revision, opportunities.revision, lists.revision, batches.revision, simulation.revision]).size !== 1) {
    throw new HostedRecordsError(409, 'The workspace changed while loading.');
   }
   return { companies: companies.items, people: people.items, activities: activities.items, tasks: tasks.items,
    opportunities: opportunities.items, lists: lists.items, batches: batches.items, simulation, revision: companies.revision, writable: Boolean(bootstrap.capabilities.write) };
  } catch (error) {
   if (!(error instanceof HostedRecordsError) || error.status !== 409 || attempt >= 1) throw error;
  }
 }
}

export async function saveHostedRecord(command: RecordCommand, revision: string, key: string): Promise<RecordResult> {
 const response = await fetch(`/api/app/v1/${command.path}`, {
  method: command.method, credentials: 'same-origin', cache: 'no-store',
  headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key, 'If-Match': revision },
  body: JSON.stringify(command.data), signal: AbortSignal.timeout(20_000),
 });
 const body = await response.json();
 if (!response.ok) throw new HostedRecordsError(response.status, body.error || 'Could not save the record.', body.code);
 if (typeof body.id !== 'string') throw new Error('The CRM returned an invalid save response.');
 return body;
}

export async function previewHostedBatchImport(input: BatchImportInput, revision: string): Promise<BatchImportReport> {
 const body = new FormData();
 body.set('file', input.file);
 body.set('name', input.name);
 body.set('batchId', input.batchId || '');
 body.set('mapping', JSON.stringify(input.mapping));
 const response = await fetch('/api/app/v1/batch-imports', {
  method: 'POST', credentials: 'same-origin', cache: 'no-store',
  headers: { 'If-Match': revision }, body, signal: AbortSignal.timeout(40_000),
 });
 const result = await response.json();
 if (!response.ok) throw new HostedRecordsError(response.status, result.error || 'Could not preview the file.', result.code);
 if (typeof result.id !== 'string' || typeof result.revision !== 'string' || !Array.isArray(result.rows) || !Array.isArray(result.issues)) {
  throw new Error('The CRM returned an invalid import preview.');
 }
 return result;
}
