import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import { createAuth, OWNER_EMAIL } from '../madebeam-v33/production/auth.mjs';
import { bootstrapOwner } from '../madebeam-v33/production/team.mjs';
import { fixture } from '../madebeam-v33/tests/fixtures.mjs';

const resolve = path => fileURLToPath(new URL(path, import.meta.url));
const port = Number(process.env.MADEBEAM_PREVIEW_PORT || 5198);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw Error('Choose a preview port from 1024 to 65535.');
const origin = `http://127.0.0.1:${port}`;
const secret = crypto.randomUUID() + crypto.randomUUID();
const bootToken = crypto.randomUUID();
const password = 'Madebeam-local-preview-only-2026';
const config = JSON.parse(await readFile(resolve('../dist/server/wrangler.json'), 'utf8'));
const modules = (await readdir(resolve('../dist/server/'), { recursive: true }))
 .filter(path => /\.(?:mjs|js)$/.test(path) && path !== 'index.js');
const worker = new Miniflare(convertV4MiniflareOptions({
 host: '127.0.0.1', port,
 name: 'records-preview',
 modules: ['index.js', ...modules].map(path => ({ type: 'ESModule', path: resolve('../dist/server/' + path.replaceAll('\\','/')) })),
 modulesRoot: resolve('../dist/server/'),
 compatibilityDate: config.compatibility_date,
 compatibilityFlags: config.compatibility_flags,
 assets: { directory: resolve('../dist/client/'), routerConfig: { has_user_worker: true } },
 d1Databases: { DB: 'records-preview-db' },
 r2Buckets: { BUCKET: 'records-preview-files' },
 bindings: { CRM_PUBLIC_ORIGIN: origin, BETTER_AUTH_SECRET: secret, CRM_V0196_PREVIEW: 'true', CRM_V0196_WRITES: 'true' },
}));

try {
 const db = await worker.getD1Database('DB');
 const migrations = JSON.parse(await readFile(resolve('../drizzle/meta/_journal.json'), 'utf8'));
 for (const { tag } of migrations.entries) {
  const sql = await readFile(resolve(`../drizzle/${tag}.sql`), 'utf8');
  const statements = sql.split(/--> statement-breakpoint/).map(value => value.trim()).filter(Boolean);
  await db.batch(statements.map(statement => db.prepare(statement)));
 }
 const data = fixture(3);
 data.core.accounts[1].name = data.core.accounts[0].name;
 data.core.accounts[2].name = 'Independent Fixture Studio';
 data.core.contacts = data.core.contacts.filter(person => person.accountId !== data.core.accounts[2].id);
 data.core.contacts[0].suppressed = true;
 data.core.notes[data.core.accounts[0].id] = [{ id: 'fixture-note', text: 'This fictional note is loaded from D1.', date: '2026-11-01T10:00:00Z' }];
 const stores = { core: data.core, records: data.records, ops: data.ops, cadences: data.store };
 await db.batch(Object.entries(stores).map(([name, value]) => db.prepare(
  'INSERT INTO mbv33_workspace_stores(namespace,data,revision,saved_at) VALUES(?,?,1,?)'
 ).bind(name, JSON.stringify(value), new Date().toISOString())));
 if (process.env.MADEBEAM_PREVIEW_FONT) {
  const bucket = await worker.getR2Bucket('BUCKET');
  const font = await readFile(process.env.MADEBEAM_PREVIEW_FONT);
  if (font.subarray(0, 4).toString() !== 'wOF2') throw Error('The preview font must be a WOFF2 file.');
  await bucket.put('v0196/brand/PortSans-Regular.woff2', font, { httpMetadata: { contentType: 'font/woff2' } });
 }

 let resetUrl;
 const env = { DB: db, CRM_PUBLIC_ORIGIN: origin, BETTER_AUTH_SECRET: secret, CRM_BOOTSTRAP_TOKEN: bootToken,
  RESEND_API_KEY: 'preview-only', RESEND_FROM_EMAIL: 'Madebeam <preview@example.test>',
  MAIL_FETCH: async (_url, request) => {
   resetUrl = JSON.parse(request.body).text.match(/https?:\/\/\S+/)?.[0];
   return Response.json({ id: 'preview-mail' });
  }
 };
 const auth = createAuth(env);
 await bootstrapOwner(env, auth, new Request(origin+'/api/admin/bootstrap', { method: 'POST', headers: { Authorization: `Bearer ${bootToken}` } }));
 const reset = await auth.handler(new Request(origin+'/api/auth/reset-password', { method: 'POST',
  headers: { 'Content-Type': 'application/json', Origin: origin },
  body: JSON.stringify({ token: new URL(resetUrl).searchParams.get('token'), newPassword: password })
 }));
 if (!reset.ok) throw Error('Unable to seed the local test account.');
 console.log(`Records preview: ${origin}/workspace-v0196`);
 console.log(`Local fixture sign-in: ${OWNER_EMAIL} / ${password}`);
} catch (error) {
 await worker.dispose();
 throw error;
}

for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => { void worker.dispose(); });
