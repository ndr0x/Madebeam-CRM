import { d1Session } from './storage.mjs';
import { readAppRecords } from './app-records.mjs';
import { writeAppRecord } from './app-record-commands.mjs';
import { previewBatchImport } from './app-batch-imports.mjs';
import { readJson, readBody } from './entry.mjs';

const noStore = { 'Cache-Control':'private, no-store', 'X-Content-Type-Options':'nosniff' };
const json = (value, status = 200) => Response.json(value, { status, headers:noStore });

export async function handlePrivateStaging(request, env, assets) {
  const url = new URL(request.url);
  const id = request.headers.get('oai-authenticated-user-id');
  const email = request.headers.get('oai-authenticated-user-email')?.trim().toLowerCase();
  const owner = env.CRM_STAGING_OWNER_EMAIL?.trim().toLowerCase();
  if (!owner || !id || email !== owner || url.origin !== env.CRM_STAGING_ORIGIN) {
    return json({ error:'Open the owner-only Sites preview using your ChatGPT account.' }, 403);
  }
  const get = request.method === 'GET';
  if (!get && request.method !== 'HEAD' && request.headers.get('Origin') !== url.origin) {
    return json({ error:'Cross-origin writes denied' }, 403);
  }
  if (get && url.pathname === '/') return Response.redirect(new URL('/workspace-v0196', url), 303);
  if (get && url.pathname === '/workspace-v0196') {
    return new Response(await assets.text('/v0196/index.html'), { headers:{
      ...noStore, 'Content-Type':'text/html; charset=utf-8', 'Referrer-Policy':'no-referrer',
      'Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; object-src 'none'; base-uri 'self'; form-action 'self'",
    } });
  }
  if (!url.pathname.startsWith('/api/app/v1/')) return json({ error:'Not found' }, 404);
  try {
    const db = await d1Session(env.DB);
    const actor = { id, name:'Madebeam staging owner', role:'owner' };
    const response = get
      ? await readAppRecords({ db, request, actor, writeEnabled:true })
      : url.pathname === '/api/app/v1/batch-imports' && request.method === 'POST'
        ? await previewBatchImport({ db, request, env, actor, readBody })
        : await writeAppRecord({ db, request, env, actor, readJson });
    await db.finish();
    return response;
  } catch (error) {
    const status = Number.isInteger(error.status) ? error.status : 500;
    return json({ error:status < 500 ? error.message : 'Staging request failed.',
      ...(error.code && status < 500 ? { code:error.code } : {}) }, status);
  }
}
