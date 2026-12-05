import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {localD1} from '../production/local-d1.mjs';import {handleProduction} from '../production/entry.mjs';import {fixture} from './fixtures.mjs';
function setup(){const DB=localD1();for(const f of ['0030_madebeam_v33.sql','0031_madebeam_auth.sql','0032_madebeam_namespace_chunks.sql'])DB.exec(fs.readFileSync(new URL('../production/migrations/'+f,import.meta.url),'utf8'));const mail=[],files=new Map(),env={DB,CRM_PUBLIC_ORIGIN:'http://localhost:3999',BETTER_AUTH_SECRET:'fictional-auth-secret-2026-only-for-tests-unique',CRM_BOOTSTRAP_TOKEN:'fictional-bootstrap-token',RESEND_API_KEY:'fake',RESEND_FROM_EMAIL:'Madebeam <crm@example.test>',MAIL_FETCH:async(_url,init)=>{mail.push(JSON.parse(init.body));return Response.json({id:'fictional-email'});},BUCKET:{async put(key,value){files.set(key,Buffer.from(value));},async get(key){const value=files.get(key);return value?{body:value,arrayBuffer:async()=>value.buffer.slice(value.byteOffset,value.byteOffset+value.byteLength)}:null;},async delete(key){files.delete(key);}}};const assets={text:async p=>fs.readFileSync(new URL('../public'+p,import.meta.url),'utf8'),response:async()=>new Response('asset'),get:async()=>({status:200,headers:{'Content-Type':'text/javascript'},body:'asset'})};const request=async(p,body,cookie='',method)=>handleProduction(new Request(env.CRM_PUBLIC_ORIGIN+p,{method:method||(body?'POST':'GET'),headers:{origin:env.CRM_PUBLIC_ORIGIN,...(cookie?{cookie}:{}),...(body?{'Content-Type':'application/json'}:{}),...(p==='/api/admin/bootstrap'?{authorization:'Bearer '+env.CRM_BOOTSTRAP_TOKEN}:{})},body:body?JSON.stringify(body):undefined}),env,assets);return{env,mail,request,files};}
const cookieOf=r=>r.headers.getSetCookie().map(s=>s.split(';')[0]).join('; ');
async function setupOwner(s){let r=await s.request('/api/admin/bootstrap',{});assert.equal(r.status,201,await r.clone().text());const token=new URL(s.mail.at(-1).text.match(/http[^\s]+/)[0]).searchParams.get('token');r=await s.request('/api/auth/reset-password',{token,newPassword:'Fictional-secret-password-2026'});assert.equal(r.status,200,await r.clone().text());r=await s.request('/api/auth/sign-in/email',{email:'nordin@madebeam.com',password:'Fictional-secret-password-2026'});assert.equal(r.status,200,await r.clone().text());return cookieOf(r);}

test('React Records preview is opt-in, authenticated, paged and read-only', async () => {
 const s = setup();
 try {
  assert.equal((await s.request('/workspace-v0196')).status, 303);
  const cookie = await setupOwner(s);
  assert.equal((await s.request('/api/app/v1/companies', null, cookie)).status, 404);
  s.env.CRM_V0196_PREVIEW = 'true';
  assert.equal((await s.request('/api/app/v1/companies')).status, 401);
  const f = fixture(3);
  f.core.accounts[1].name = f.core.accounts[0].name;
  f.core.accounts[2].name = 'Other Company';
  f.core.contacts[0].suppressed = true;
  f.core.notes[f.core.accounts[0].id] = [{ id: 'note-one', text: 'First company note', date: '2026-11-01T10:00:00Z' }];
  for (const [name, value] of Object.entries({ core: f.core, records: f.records, ops: f.ops })) {
   const response = await s.request('/api/workspace/' + name, { data: value, revision: 0 }, cookie, 'PUT');
   assert.equal(response.status, 200, await response.clone().text());
  }
  const get = async (path, status = 200) => {
   const response = await s.request('/api/app/v1/' + path, null, cookie);
   assert.equal(response.status, status, await response.clone().text());
   assert.match(response.headers.get('Cache-Control'), /no-store/);
   return response.json();
  };
  const before = await s.env.DB.prepare('SELECT revision FROM mbv33_epoch WHERE id=1').first();
  assert.equal((await get('bootstrap')).capabilities.write, false);
  const first = await get('companies?limit=1');
  const second = await get('companies?limit=1&cursor='+first.nextCursor+'&revision='+first.revision);
  assert.notEqual(first.items[0].id, second.items[0].id);
  assert.equal(first.items[0].name, second.items[0].name);
  assert.equal((await get('companies/'+encodeURIComponent(f.core.accounts[0].name),409)).code, 'ambiguous_company');
  assert.equal((await get('companies/Other%20Company')).record.id, f.core.accounts[2].id);
  assert.equal((await get('companies?limit=1&cursor=1&revision=stale',409)).code, 'stale_page');
  const team = await get('people?companyId='+f.core.accounts[0].id);
  assert.equal(team.items.length,2);
  assert.ok(team.items.every(person => person.companyId === f.core.accounts[0].id));
  assert.equal(team.items[0].status, 'Do not call');
  assert.equal((await get('activities?companyId='+f.core.accounts[0].id)).items[0].detail, 'First company note');
  assert.equal((await get('activities?companyId='+f.core.accounts[1].id)).items.length, 0);
  assert.equal((await s.request('/api/app/v1/companies', {}, cookie)).status, 405);
  assert.equal((await s.env.DB.prepare('SELECT revision FROM mbv33_epoch WHERE id=1').first()).revision, before.revision);
 } finally { s.env.DB.close(); }
});

test('React Records commands save linked records, preserve suppression and replay a committed request', async () => {
 const s = setup();
 try {
  s.env.DB.exec(fs.readFileSync(new URL('../production/migrations/0033_madebeam_mcp.sql', import.meta.url), 'utf8'));
  const cookie = await setupOwner(s);
  s.env.CRM_V0196_PREVIEW = 'true';
  s.env.CRM_V0196_WRITES = 'true';
  const get = async path => {
   const response = await s.request('/api/app/v1/' + path, null, cookie);
   assert.equal(response.status, 200, await response.clone().text());
   return response.json();
  };
  const write = async (method, path, data, key, revision, expected, origin = s.env.CRM_PUBLIC_ORIGIN) => {
   const req = new Request(s.env.CRM_PUBLIC_ORIGIN + '/api/app/v1/' + path, {
    method, headers: { cookie, origin, 'Content-Type': 'application/json', 'Idempotency-Key': key, 'If-Match': revision },
    body: JSON.stringify(data),
   });
   const response = await handleProduction(req, s.env, {});
   assert.equal(response.status, expected, await response.clone().text());
   return response.json();
  };
  const empty = await get('companies');
  assert.equal((await get('bootstrap')).capabilities.write, true);
  const input = { name: 'Fixture Studio', domain: 'fixture-studio.example', countryCode: 'US', timeZone: 'America/New_York' };
  await write('POST', 'companies', input, 'company-create', empty.revision, 403, 'https://different.example');
  const created = await write('POST', 'companies', input, 'company-create', empty.revision, 201);
  assert.deepEqual(await write('POST', 'companies', input, 'company-create', empty.revision, 201), created);
  await write('POST', 'companies', { ...input, name: 'Other' }, 'company-create', empty.revision, 409);
  await write('PATCH', 'companies/'+created.id, { name: 'Changed Studio' }, 'rename-stale', empty.revision, 409);
  const renamed = await write('PATCH', 'companies/'+created.id, { name: 'Changed Studio' }, 'rename', created.revision, 200);
  assert.equal((await get('companies/Fixture%20Studio')).record.id, created.id);
  const added = await write('POST', 'people', { name:'Fixture Person', companyId:created.id, status:'Do not call' }, 'person-create', renamed.revision, 201);
  const changed = await write('PATCH', 'people/'+added.id, { status:'Needs review', linkedin:'linkedin.com/in/fictional-record?trk=1' }, 'person-edit', added.revision, 200);
  const person = (await get('people/'+added.id)).record;
  assert.equal(person.status, 'Do not call');
  assert.equal(person.linkedin, 'https://www.linkedin.com/in/fictional-record');
  await write('POST', 'notes', { companyId:created.id, contactId:'unrelated', text:'Incorrect relationship' }, 'bad-link', changed.revision, 404);
  const note = await write('POST', 'notes', { companyId:created.id, contactId:added.id, text:'Fixture note' }, 'note-create', changed.revision, 201);
  assert.equal((await get('activities?contactId='+added.id)).items[0].detail, 'Fixture note');
  const task = await write('POST', 'tasks', { companyId:created.id, contactId:added.id, title:'Fixture follow-up', due:'2026-12-02' }, 'task-create', note.revision, 201);
  const completed = await write('PATCH', 'tasks/'+task.id, { done:true }, 'task-complete', task.revision, 200);
  assert.equal((await get('tasks?contactId='+added.id)).items[0].done, true);
  const prioritized = await write('PATCH', 'tasks/'+task.id, { priority:'High' }, 'task-priority', completed.revision, 200);
  assert.equal((await get('tasks?contactId='+added.id)).items[0].priority, 'High');
  const general = await write('POST', 'tasks', { title:'General fixture task', due:'2026-12-02' }, 'task-general', prioritized.revision, 201);
  const archived = await write('PATCH', 'tasks/'+general.id, { archive:true }, 'task-archive', general.revision, 200);
  assert.ok(!(await get('tasks')).items.some(item => item.id === general.id));
  await write('POST', 'activities', { type:'call', title:'Manufactured call', detail:'Should be blocked' }, 'invalid-activity', archived.revision, 422);
  const log = await write('POST', 'activities', { type:'note', title:'General fixture note', detail:'Visible in the activity log' }, 'general-activity', archived.revision, 201);
  assert.ok((await get('activities')).items.some(item => item.title === 'General fixture note'));
  const list = await write('POST', 'lists', { name:'Fixture list', personIds:[added.id] }, 'list-create', log.revision, 201);
  assert.deepEqual((await get('lists')).items[0].contactIds, [added.id]);
  const removed = await write('PATCH', 'lists/'+list.id, { action:'remove', personIds:[added.id] }, 'list-remove', list.revision, 200);
  assert.deepEqual((await get('lists')).items[0].contactIds, []);
  const archivedList = await write('PATCH', 'lists/'+list.id, { action:'archive' }, 'list-archive', removed.revision, 200);
  assert.equal((await get('lists')).items.length, 0);
  assert.equal((await get('people/'+added.id)).record.id, added.id);
  const dealInput = { contactId:added.id, name:'Fixture pilot', revenueType:'Pilot', amount:1234.56,
    stage:'Qualified', nextAction:'Review scope and price', nextActionDate:'2026-12-02', closeDate:'2026-12-08' };
  await write('POST', 'opportunities', { ...dealInput, stage:'Won' }, 'direct-won', archivedList.revision, 409);
  const deal = await write('POST', 'opportunities', dealInput, 'deal-create', archivedList.revision, 201);
  assert.deepEqual(await write('POST', 'opportunities', dealInput, 'deal-create', archivedList.revision, 201), deal);
  const dealPath = 'opportunities/'+deal.id;
  await write('PATCH', dealPath, { stage:'Retainer' }, 'wrong-offer', deal.revision, 422);
  const moved = await write('PATCH', dealPath, { stage:'Discovery call' }, 'deal-move', deal.revision, 200);
  await write('PATCH', dealPath, { stage:'Won', paymentEvidence:'Unverified payment' }, 'fabricated-win', moved.revision, 422);
  const beforeEdit = (await get('opportunities')).items.find(item => item.id === deal.id);
  const qualification = { state:'confirmed', note:'Buyer shared volume targets.', source:'note:'+note.id };
  await write('PATCH', dealPath, { meddic:{ metrics:{ ...qualification, source:'activity:unrelated' } } }, 'bad-evidence', moved.revision, 422);
  const updatedDeal = await write('PATCH', dealPath, { amount:1500, meddic:{ metrics:qualification }, nextAction:'Set meeting agenda' }, 'deal-update', moved.revision, 200);
  const projectedDeal = (await get('opportunities?companyId='+created.id)).items.find(item => item.id === deal.id);
  assert.equal(projectedDeal.amount, 1500);
  assert.equal(projectedDeal.stage, 'Discovery call');
  assert.equal(projectedDeal.stageChangedAt, beforeEdit.stageChangedAt);
  assert.equal(projectedDeal.stageHistory.length, 2);
  assert.equal(projectedDeal.nextActionDate, '2026-12-02');
  assert.equal(projectedDeal.meddic.metrics.source, 'note:'+note.id);
  const linkedTask = (await get('tasks?contactId='+added.id)).items.find(item => item.id === 'linked:opportunity:'+deal.id);
  assert.equal(linkedTask.title, 'Set meeting agenda');
  await write('PATCH', 'tasks/'+encodeURIComponent(linkedTask.id), { done:true }, 'linked-task-complete', updatedDeal.revision, 200);
  assert.equal((await get('tasks')).items.find(item => item.id === linkedTask.id).done, true);
  const emptyBatches = await get('batches');
  assert.deepEqual(emptyBatches.items, []);
  const batchInput = { name:'Fixture calling batch' };
  const batch = await write('POST', 'batches', batchInput, 'batch-create', emptyBatches.revision, 201);
  assert.deepEqual(await write('POST', 'batches', batchInput, 'batch-create', emptyBatches.revision, 201), batch);
  await write('POST', 'batches', { name:' fixture CALLING batch ' }, 'batch-duplicate', batch.revision, 409);
  const batchPath = 'batches/'+batch.id;
  await write('PATCH', batchPath, { action:'add', personIds:[added.id] }, 'batch-stale', emptyBatches.revision, 409);
  await write('PATCH', batchPath, { action:'add', personIds:[added.id,'missing'] }, 'batch-missing', batch.revision, 404);
  assert.deepEqual((await get('batches')).items[0].contactIds, []);
  const batchMember = await write('PATCH', batchPath, { action:'add', personIds:[added.id,added.id] }, 'batch-add', batch.revision, 200);
  assert.deepEqual((await get('batches')).items[0].contactIds, [added.id]);
  const batchRemoved = await write('PATCH', batchPath, { action:'remove', personIds:[added.id] }, 'batch-remove', batchMember.revision, 200);
  assert.deepEqual((await get('batches')).items[0].contactIds, []);
  await write('PATCH', batchPath, { action:'archive' }, 'batch-archive', batchRemoved.revision, 200);
  assert.deepEqual((await get('batches')).items, []);
  assert.equal((await get('people/'+added.id)).record.status, 'Do not call');
  assert.equal((await s.env.DB.prepare('SELECT COUNT(*) AS n FROM mbv33_call_attempts').first()).n, 0);
  const audit = await s.env.DB.prepare("SELECT actor FROM mbv33_audit_log WHERE event='app_notes_created'").all();
  assert.equal(audit.results.length, 1);
  assert.ok(audit.results[0].actor);
 } finally { s.env.DB.close(); }
});

test('Calling batch import previews private files and commits reviewed rows atomically', async () => {
 const s = setup();
 try {
  s.env.DB.exec(fs.readFileSync(new URL('../production/migrations/0033_madebeam_mcp.sql', import.meta.url), 'utf8'));
  const cookie = await setupOwner(s);
  s.env.CRM_V0196_PREVIEW = s.env.CRM_V0196_WRITES = 'true';
  const data = fixture(1);
  data.core.contacts[0].suppressed = true;
  assert.equal((await s.request('/api/workspace/core', { data:data.core, revision:0 }, cookie, 'PUT')).status, 200);
  const get = async path => {
   const response = await s.request('/api/app/v1/'+path, null, cookie);
   assert.equal(response.status, 200, await response.clone().text());
   return response.json();
  };
  const upload = async (csv, revision, mapping, { target='', name='Import fixture', origin=s.env.CRM_PUBLIC_ORIGIN, status=201 } = {}) => {
   const body = new FormData();
   body.set('file', new Blob([csv], { type:'text/csv' }), 'fixture.csv');
   body.set('mapping', JSON.stringify(mapping));
   body.set('batchId', target);
   body.set('name', name);
   const request = new Request(s.env.CRM_PUBLIC_ORIGIN+'/api/app/v1/batch-imports', {
    method:'POST', headers:{ cookie, origin, 'If-Match':revision }, body,
   });
   const response = await handleProduction(request, s.env, {});
   assert.equal(response.status, status, await response.clone().text());
   return response.json();
  };
  const command = async (path, revision, data, key, status, method='PATCH') => {
   const request = new Request(s.env.CRM_PUBLIC_ORIGIN+'/api/app/v1/'+path, {
    method, headers:{ cookie, origin:s.env.CRM_PUBLIC_ORIGIN, 'Content-Type':'application/json',
     'If-Match':revision, 'Idempotency-Key':key }, body:JSON.stringify(data),
   });
   const response = await handleProduction(request, s.env, {});
   assert.equal(response.status, status, await response.clone().text());
   return response.json();
  };
  const mapping = { company:0, name:1, domain:2, email:3, phone:4 };
  const csv = [
   'Company;Name;Domain;Email;Phone',
   'Fictional Agency 0;Updated Import Name;fictional-agency-0.co;fictional0@fictional-agency-0.co;+1 (202) 555-0199',
   'New Fixture;New Person;new-fixture.example;new@new-fixture.example;+1 (202) 555-0133',
   'New Fixture;New Person;new-fixture.example;new@new-fixture.example;+12025550133',
   'Missing fixture;;missing-fixture.example;;',
   'Wrong Fixture;No Merge;wrong-fixture.example;fictional0@fictional-agency-0.co;',
  ].join('\n');
  const starting = await get('batches');
  await upload(csv, starting.revision, mapping, { origin:'https://elsewhere.example', status:403 });
  await upload(csv, starting.revision, { ...mapping, evil:0 }, { status:422 });
  const preview = await upload(csv, starting.revision, mapping);
  assert.deepEqual(preview.counts, { newCount:1, existingCount:1, duplicateCount:1 });
  assert.deepEqual(preview.issues.map(issue => issue.line), [5,6]);
  assert.equal(s.files.size, 1);
  assert.equal((await get('batches')).items.length, 0);
  assert.equal((await get('people')).items.length, 2);
  const draft = 'batch-imports/'+preview.id;
  await command(draft, preview.revision, { reviewed:true, acceptSkipped:false }, 'no-ack', 422);
  const input = { reviewed:true, acceptSkipped:true };
  const committed = await command(draft, preview.revision, input, 'import-commit', 200);
  assert.deepEqual(await command(draft, preview.revision, input, 'import-commit', 200), committed);
  assert.equal(s.files.size, 0);
  const people = await get('people');
  const added = people.items.find(person => person.email === 'new@new-fixture.example');
  const existing = people.items.find(person => person.id === 'buyer-0');
  assert.deepEqual((await get('batches')).items[0].contactIds, ['buyer-0',added.id]);
  assert.equal(existing.name, 'Fictional Buyer 0');
  assert.equal(existing.phone, data.core.contacts[0].phone);
  assert.equal(existing.status, 'Do not call');
  assert.equal(added.status, 'Needs review');
  const savedRecords = (await (await s.request('/api/workspace/records', null, cookie)).json()).data;
  assert.deepEqual(Object.keys(savedRecords.appSimulationReviews), [added.id]);
  const options = { target:committed.id, name:'' };
  const append = await upload('Company\tName\tDomain\tEmail\tPhone\nNew Fixture\tAnother Buyer\tnew-fixture.example\tanother@new-fixture.example\t', people.revision, mapping, options);
  const newer = await command('batches', append.revision, { name:'A different batch' }, 'another-batch', 201, 'POST');
  assert.equal((await command('batch-imports/'+append.id, newer.revision, input, 'stale-preview', 409)).code, 'stale_edit');
  const fresh = await upload('Company\tName\tDomain\tEmail\tPhone\nNew Fixture\tAnother Buyer\tnew-fixture.example\tanother@new-fixture.example\t', newer.revision, mapping, options);
  assert.equal((await command('batch-imports/'+fresh.id, fresh.revision, input, 'append-fresh', 200)).id, committed.id);
  assert.equal((await get('batches')).items.find(batch => batch.id === committed.id).contactIds.length, 3);
  const batchPath = 'batches/'+committed.id;
  const { revision } = await get('simulation');
  await command(batchPath, revision, { action:'review', personId:'buyer-0' }, 'suppressed-review', 409);
  const start = { action:'begin', batchId:committed.id };
  await command('simulation', revision, { ...start, contactId:'buyer-0' }, 'suppressed-caller', 409, 'POST');
  const begun = await command('simulation', revision, start, 'simulate-begin', 201, 'POST');
  const path = 'simulation/'+begun.id;
  const dialing = await get('simulation');
  assert.equal(dialing.session.attempt.contactId, added.id);
  assert.equal(dialing.session.attempt.phase, 'dialing');
  const cancelled = await command(path, dialing.revision, { action:'cancel' }, 'simulate-cancel', 200);
  assert.deepEqual((await get('simulation')).activities, []);
  assert.deepEqual((await get('simulation')).session.attemptedIds, []);
  await command(path, cancelled.revision, { action:'dial', contactId:added.id }, 'simulate-dial', 200);
  const retry = await get('simulation');
  const outcome = { action:'outcome', contactId:added.id, attemptId:retry.session.attempt.id,
    dispositionId:'no-answer', note:'', advance:true, assisted:false };
  await command(path, retry.revision, { ...outcome, attemptId:dialing.session.attempt.id }, 'wrong-attempt', 409);
  const missed = await command(path, retry.revision, outcome, 'log-no-answer', 200);
  assert.deepEqual(await command(path, retry.revision, outcome, 'log-no-answer', 200), missed);
  const again = await command('simulation', missed.revision, start, 'begin-again', 201, 'POST');
  const resumedPath = 'simulation/'+again.id;
  const connected = await command(resumedPath, again.revision, { action:'connect' }, 'simulate-connect', 200);
  const ended = await command(resumedPath, connected.revision, { action:'end' }, 'simulate-end', 200);
  const wrap = await get('simulation');
  assert.equal(wrap.session.attempt.phase, 'wrap');
  assert.equal(wrap.session.attempt.connected, true);
  const connectedOutcome = { ...outcome, attemptId:wrap.session.attempt.id, dispositionId:'meeting',
   qualification:'qualified', note:'Fictional wrap-up', followUp:{ title:'Check the meeting', due:'2026-12-01' } };
  await command(resumedPath, ended.revision, { ...connectedOutcome, dispositionId:'no-answer' }, 'incompatible-outcome', 422);
  await command(resumedPath, ended.revision, connectedOutcome, 'save-connected-outcome', 200);
  const complete = await get('simulation');
  assert.equal(complete.session.attempt, null);
  assert.deepEqual(complete.activities.map(row => row.dispositionId), ['no-answer','meeting']);
  assert.equal(complete.tasks[0].title, 'Simulated · Check the meeting');
  assert.ok(!(await get('activities')).items.some(row => row.detail === connectedOutcome.note));
  assert.ok(!(await get('tasks')).items.some(row => row.title.includes('Check the meeting')));
  const nextSession = await command('simulation', complete.revision, start, 'begin-voicemail', 201, 'POST');
  const voicemailPath = 'simulation/'+nextSession.id;
  await command(voicemailPath, nextSession.revision, { action:'voicemail' }, 'voicemail-wrap', 200);
  const voicemailWrap = await get('simulation');
  assert.equal(voicemailWrap.session.attempt.phase, 'wrap');
  assert.equal(voicemailWrap.session.attempt.connected, false);
  const voicemail = { ...outcome, attemptId:voicemailWrap.session.attempt.id, dispositionId:'voicemail',
   followUp:{ title:'Retry after voicemail', due:'2026-12-09' } };
  await command(voicemailPath, voicemailWrap.revision, { ...voicemail, dispositionId:'meeting' }, 'voicemail-as-meeting', 422);
  await command(voicemailPath, voicemailWrap.revision, voicemail, 'save-voicemail', 200);
  const voicemailSaved = await get('simulation');
  assert.equal(voicemailSaved.activities.at(-1).dispositionId, 'voicemail');
  assert.equal(voicemailSaved.activities.at(-1).decisionMaker, false);
  assert.equal(voicemailSaved.tasks.at(-1).due, '2026-12-09');
  const unanswered = await command('simulation', voicemailSaved.revision, start, 'begin-unanswered', 201, 'POST');
  const unansweredPath = 'simulation/'+unanswered.id;
  await command(unansweredPath, unanswered.revision, { action:'no-answer' }, 'no-answer-wrap', 200);
  const unansweredWrap = await get('simulation');
  assert.equal(unansweredWrap.session.attempt.phase, 'wrap');
  assert.equal(unansweredWrap.session.attempt.connected, false);
  assert.equal(unansweredWrap.activities.length, voicemailSaved.activities.length);
  const noAnswer = { ...outcome, attemptId:unansweredWrap.session.attempt.id,
   followUp:{ title:'Retry unanswered call', due:'2026-12-08' } };
  await command(unansweredPath, unansweredWrap.revision, noAnswer, 'save-unanswered', 200);
  const unansweredSaved = await get('simulation');
  assert.equal(unansweredSaved.activities.at(-1).dispositionId, 'no-answer');
  assert.equal(unansweredSaved.activities.at(-1).decisionMaker, false);
  assert.equal(unansweredSaved.tasks.at(-1).due, '2026-12-08');
  assert.ok(!(await get('tasks')).items.some(row => row.title.includes('Retry unanswered call')));
  assert.equal((await s.env.DB.prepare('SELECT COUNT(*) AS n FROM mbv33_call_attempts').first()).n, 0);
 } finally { s.env.DB.close(); }
});

test('Production GET retries a competing workspace update while writes retain their stale-revision conflict',async()=>{
 const s=setup();try{
  const cookie=await setupOwner(s),original=s.env.DB.prepare.bind(s.env.DB);let epochReads=0,inject=true;
  s.env.DB.prepare=sql=>{const statement=original(sql);if(sql==='SELECT revision FROM mbv33_epoch WHERE id=1'){
   const first=statement.first.bind(statement);statement.first=async()=>{epochReads++;if(inject&&epochReads===2){inject=false;await original('UPDATE mbv33_epoch SET revision=revision+1 WHERE id=1').run();}return first();};
  }return statement;};
  let r=await s.request('/',null,cookie);assert.equal(r.status,200,await r.clone().text());assert.ok(epochReads>2);assert.match(await r.text(),/mb-server-bootstrap/);
  epochReads=0;inject=true;r=await s.request('/api/settings',{revision:0,name:'Madebeam',timezone:'Africa/Casablanca'},cookie);assert.equal(r.status,409,await r.clone().text());
  assert.equal(await original("SELECT data FROM mbv33_workspace_stores WHERE namespace='settings'").first(),null);
 }finally{s.env.DB.close();}
});
test('Production auth is invite-only: owner setup, reset, membership, private pages and logout',async()=>{const s=setup();try{assert.equal((await s.request('/login')).status,200);assert.equal((await s.request('/')).status,303);assert.equal((await s.request('/api/lists')).status,401);assert.equal((await s.request('/api/auth/sign-up/email',{email:'intruder@example.test',password:'whatever-password'})).status,404);const cookie=await setupOwner(s);assert.match(cookie,/madebeam/);assert.equal((await s.request('/api/admin/bootstrap',{})).status,409);let r=await s.request('/api/me',null,cookie);assert.equal((await r.json()).member.role,'owner');r=await s.request('/',null,cookie);assert.equal(r.status,200,await r.clone().text());assert.match(await r.text(),/mb-server-bootstrap/);r=await s.request('/api/auth/sign-out',{},cookie);assert.equal(r.status,200);assert.equal((await s.request('/api/me',null,cookie)).status,401);}finally{s.env.DB.close();}});
test('Hosted API preserves Lists import, atomic revisions and live record links',async()=>{const s=setup();try{const cookie=await setupOwner(s),f=fixture(2);let r=await s.request('/api/workspace/core',{data:f.core,revision:0},cookie,'PUT');assert.equal(r.status,200,await r.clone().text());r=await s.request('/api/lists/create',{name:'Fictional list',companyIds:[f.core.accounts[0].id],personIds:[f.core.contacts[0].id],revision:0,eventId:'fictional-list-create'},cookie);assert.equal(r.status,201,await r.clone().text());const id=(await r.json()).listId;r=await s.request('/api/lists/'+id,null,cookie);assert.equal(r.status,200);assert.equal((await r.json()).list.companyCount,1);r=await s.request('/api/lists/import-preview',{csv:'company_name,company_domain,person_name,work_email\nNew Agency,new-agency.test,Test Buyer,buyer@new-agency.test',name:'Imported'},cookie);assert.equal(r.status,200,await r.clone().text());const preview=await r.json();r=await s.request('/api/lists/import-commit',{previewId:preview.previewId,revision:preview.revisions.lists,eventId:'fictional-import'},cookie);assert.equal(r.status,200,await r.clone().text());assert.equal((await s.request('/api/lists',null,cookie)).status,200);}finally{s.env.DB.close();}});

test('Team restrictions prevent privilege escalation, stale edits and reuse after disable',async()=>{const s=setup();try{const ownerCookie=await setupOwner(s);let r=await s.request('/api/team',{action:'invite',email:'member@example.test',name:'Fictional member',role:'member'},ownerCookie);assert.equal(r.status,201,await r.clone().text());const id=(await r.json()).id,token=new URL(s.mail.at(-1).text.match(/http[^\s]+/)[0]).searchParams.get('token');r=await s.request('/api/auth/reset-password',{token,newPassword:'Fictional-member-password-2026'});assert.equal(r.status,200);r=await s.request('/api/auth/sign-in/email',{email:'member@example.test',password:'Fictional-member-password-2026'});assert.equal(r.status,200);const memberCookie=cookieOf(r);assert.equal((await s.request('/api/me',null,memberCookie)).status,200);assert.equal((await s.request('/api/team',null,memberCookie)).status,403);assert.equal((await s.request('/api/settings',{name:'Wrong',timezone:'UTC',revision:0},memberCookie)).status,403);assert.equal((await s.request('/api/cadences/policy',{policies:{}},memberCookie)).status,403);const team=await(await s.request('/api/team',null,ownerCookie)).json(),member=team.members.find(m=>m.id===id),owner=team.members.find(m=>m.role==='owner');assert.equal((await s.request('/api/team',{action:'disable',id:owner.id,revision:owner.revision},ownerCookie)).status,403);assert.equal((await s.request('/api/team',{action:'disable',id,revision:member.revision-1},ownerCookie)).status,409);assert.equal((await s.request('/api/team',{action:'disable',id,revision:member.revision},ownerCookie)).status,200);assert.equal((await s.request('/api/me',null,memberCookie)).status,401);assert.equal((await s.request('/api/auth/reset-password',{token,newPassword:'Another-fake-password-2026'})).status,400);}finally{s.env.DB.close();}});
test('Private R2 attachments reject invalid content, require auth and appear in backup manifest',async()=>{const s=setup();try{const cookie=await setupOwner(s);let r=await s.request('/api/note-attachments',{name:'bad.png',mime:'image/png',data:Buffer.from('not png').toString('base64')},cookie);assert.equal(r.status,422);assert.equal(s.files.size,0);r=await s.request('/api/note-attachments',{name:'notes.txt',mime:'text/plain',data:Buffer.from('Fictional note').toString('base64')},cookie);assert.equal(r.status,201,await r.clone().text());const id=(await r.json()).attachment.id;assert.equal((await s.request('/api/note-attachments/'+id)).status,401);r=await s.request('/api/note-attachments/'+id,null,cookie);assert.equal(r.status,200);assert.equal(await r.text(),'Fictional note');const backup=await(await s.request('/api/backup',null,cookie)).json();assert.equal(backup.privateFiles.length,1);assert.equal(backup.fileBackup.requiresSeparateObjectBackup,true);}finally{s.env.DB.close();}});
test('LinkedIn photo lookup caches valid profile images and preserves manual override',async()=>{const s=setup();try{const cookie=await setupOwner(s),f=fixture(1);await s.request('/api/workspace/core',{data:f.core,revision:0},cookie,'PUT');await s.request('/api/workspace/records',{data:f.records,revision:0},cookie,'PUT');let fetches=0;s.env.PHOTO_FETCH=async()=>{fetches++;return Response.json({data:{photo:{url:'https://media.licdn.com/dms/image/d4e03/profile-displayphoto/fictional.jpg'}}});};let snap=await(await s.request('/api/workspace/records',null,cookie)).json(),r=await s.request('/api/people/linkedin-photo',{contactId:'buyer-0',revision:snap.revision},cookie);assert.equal(r.status,200,await r.clone().text());let out=await r.json();assert.equal(out.state,'captured');r=await s.request('/api/people/linkedin-photo',{contactId:'buyer-0',revision:out.records.revision},cookie);assert.equal(r.status,200);assert.equal(fetches,1);out.records.data.personFields['buyer-0'].headshotSource='manual';out.records.data.personFields['buyer-0'].headshotUrl='https://images.example.test/manual.jpg';await s.request('/api/workspace/records',{data:out.records.data,revision:out.records.revision},cookie,'PUT');snap=await(await s.request('/api/workspace/records',null,cookie)).json();r=await s.request('/api/people/linkedin-photo',{contactId:'buyer-0',revision:snap.revision,refresh:true},cookie);assert.equal(r.status,200);assert.equal((await r.json()).manual,true);assert.equal(fetches,1);}finally{s.env.DB.close();}});

test('Hosted Lists session prepares no call automatically and logs one exact-person failed attempt safely',async()=>{const s=setup();try{const cookie=await setupOwner(s),f=fixture(2);Object.assign(s.env,{TELNYX_API_KEY:'fictional-no-provider-request',TELNYX_TELEPHONY_CREDENTIAL_ID:'fictional',TELNYX_CALLER_ID:'+12025550199'});await s.request('/api/workspace/core',{data:f.core,revision:0},cookie,'PUT');await s.request('/api/workspace/records',{data:f.records,revision:0},cookie,'PUT');const {syntheticCallingWindows}=await import('./helpers.mjs');await s.request('/api/workspace/ops',{data:{...f.ops,callingWindows:syntheticCallingWindows},revision:0},cookie,'PUT');let r=await s.request('/api/lists/create',{name:'Fictional calling list',personIds:['buyer-0','buyer-1'],revision:0,eventId:'list-call-fixture'},cookie);const listId=(await r.json()).listId;const list=await(await s.request('/api/lists/'+listId,null,cookie)).json(),cad=await(await s.request('/api/cadences',null,cookie)).json();r=await s.request('/api/lists/session',{listId,revision:list.revision,coreRevision:list.coreRevision,recordsRevision:list.recordsRevision,cadenceRevision:cad.revision,eventId:'session-call-fixture'},cookie);assert.equal(r.status,201,await r.clone().text());const batchId=(await r.json()).batchId;assert.equal((await s.env.DB.prepare('SELECT count(*) AS n FROM mbv33_call_attempts').first()).n,0);r=await s.request('/api/calls/prepare',{accountId:'fictional-0',contactId:'buyer-0',phone:f.core.contacts[0].phone,batchId},cookie);assert.equal(r.status,201,await r.clone().text());const attemptId=(await r.json()).attemptId;assert.equal((await s.request('/api/calls/prepare',{accountId:'fictional-0',contactId:'buyer-0',phone:f.core.contacts[0].phone,batchId},cookie)).status,409);assert.equal((await s.request('/api/calls/'+attemptId+'/status',{status:'ended'},cookie)).status,200);assert.equal((await s.request('/api/calls/prepare',{accountId:'fictional-1',contactId:'buyer-1',phone:f.core.contacts.find(p=>p.id==='buyer-1').phone,batchId},cookie)).status,409);const outcome={disposition:'No answer',note:'Fictional test only',seconds:10};r=await s.request('/api/calls/'+attemptId+'/disposition',outcome,cookie);assert.equal(r.status,200,await r.clone().text());r=await s.request('/api/calls/'+attemptId+'/disposition',outcome,cookie);assert.equal(r.status,200);const core=await(await s.request('/api/workspace/core',null,cookie)).json();assert.equal(core.data.accounts[0].status,'Prospecting');assert.equal(core.data.callEvents.filter(e=>e.telnyxAttemptId===attemptId).length,1);assert.equal(core.data.batches.find(b=>b.id===batchId).entries[0].contactId,'buyer-0');assert.equal(core.data.batches.find(b=>b.id===batchId).entries[0].status,'worked');assert.equal((await s.env.DB.prepare('SELECT count(*) AS n FROM mbv33_call_attempts').first()).n,1);}finally{s.env.DB.close();}});

test('Production import supports 5,000 rows beyond the D1 row limit without storing CSV bodies in D1',async()=>{const s=setup();try{const cookie=await setupOwner(s),csv='company_name,company_domain,research_note\n'+Array.from({length:5000},(_,i)=>'Fictional '+i+',fixture-'+i+'.test,'+'x'.repeat(430)).join('\n');assert.ok(Buffer.byteLength(csv)>2000000);let r=await s.request('/api/lists/import-preview',{csv,name:'Large fictional import'},cookie);assert.equal(r.status,200,await r.clone().text());const preview=await r.json();assert.equal(preview.counts.New,5000);const raw=await s.env.DB.prepare("SELECT data FROM mbv33_workspace_stores WHERE namespace='listImports'").first();assert.ok(raw.data.length<2000);assert.match(raw.data,/csvKey/);assert.equal(s.files.size,1);r=await s.request('/api/lists/import-commit',{previewId:preview.previewId,revision:preview.revisions.lists,eventId:'large-csv-fixture'},cookie);assert.equal(r.status,200,await r.clone().text());const result=await r.json();r=await s.request('/api/lists/'+result.listId,null,cookie);assert.equal(r.status,200);assert.equal((await r.json()).list.companyCount,5000);assert.equal(s.files.size,0);const chunks=(await s.env.DB.prepare('SELECT length(CAST(data AS BLOB)) AS bytes FROM mbv33_namespace_chunks').all()).results;assert.ok(chunks.length>5);assert.ok(chunks.every(c=>c.bytes<2000000));}finally{s.env.DB.close();}});
