const { test, before, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { once } = require('node:events');

// Use a temporary database: DB_PATH must be set before src/db.js is loaded
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jobtrack-test-'));
process.env.DB_PATH = path.join(tmpDir, 'test.db');

const app = require('../src/app');
const db = require('../src/db');

let server;
let baseUrl;

before(async () => {
  server = app.listen(0);
  await once(server, 'listening');
  baseUrl = `http://localhost:${server.address().port}`;
});

beforeEach(() => {
  db.exec('DELETE FROM applications');
});

after(() => {
  server.closeAllConnections();
  server.close();
  db.close();
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

function createApplication(body) {
  return fetch(`${baseUrl}/api/applications`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

test('uses a temporary database', () => {
  assert.equal(db.name, path.join(tmpDir, 'test.db'));
});

test('POST /api/applications creates a valid application', async () => {
  const res = await createApplication({
    company: 'Acme',
    position: 'Backend developer',
    url: 'https://acme.example/jobs/1',
    applied_date: '2026-11-20',
  });

  assert.equal(res.status, 201);
  const body = await res.json();
  assert.equal(typeof body.id, 'number');
  assert.equal(body.company, 'Acme');
  assert.equal(body.position, 'Backend developer');
  assert.equal(body.url, 'https://acme.example/jobs/1');
  assert.equal(body.status, 'to_apply');
  assert.equal(body.applied_date, '2026-11-20');
  assert.ok(body.created_at);
});

test('POST /api/applications returns 400 when company is missing', async () => {
  const res = await createApplication({ position: 'Backend developer' });

  assert.equal(res.status, 400);
  const body = await res.json();
  assert.match(body.error, /company is required/);
});

test('POST /api/applications returns 400 when company or position is too long', async () => {
  const longCompany = await createApplication({ company: 'a'.repeat(101), position: 'Dev' });
  assert.equal(longCompany.status, 400);
  assert.match((await longCompany.json()).error, /company must be at most 100 characters/);

  const longPosition = await createApplication({ company: 'Acme', position: 'p'.repeat(101) });
  assert.equal(longPosition.status, 400);
  assert.match((await longPosition.json()).error, /position must be at most 100 characters/);

  const atLimit = await createApplication({ company: 'a'.repeat(100), position: 'p'.repeat(100) });
  assert.equal(atLimit.status, 201);
});

test('POST /api/applications returns 400 when url is too long', async () => {
  const url = `https://example.com/${'x'.repeat(2048)}`;
  const res = await createApplication({ company: 'Acme', position: 'Dev', url });

  assert.equal(res.status, 400);
  assert.match((await res.json()).error, /url must be at most 2048 characters/);
});

test('PATCH /api/applications/:id applies the same length limits', async () => {
  const created = await (await createApplication({ company: 'Acme', position: 'Dev' })).json();

  const res = await updateApplication(created.id, { company: 'a'.repeat(101) });

  assert.equal(res.status, 400);
  assert.match((await res.json()).error, /company must be at most 100 characters/);
});

test('GET /api/applications lists all applications, newest first', async () => {
  await createApplication({ company: 'First', position: 'Dev' });
  await createApplication({ company: 'Second', position: 'Dev' });

  const res = await fetch(`${baseUrl}/api/applications`);

  assert.equal(res.status, 200);
  const body = await res.json();
  assert.deepEqual(body.map((a) => a.company), ['Second', 'First']);
});

test('GET /api/applications?status= filters by status', async () => {
  await createApplication({ company: 'A', position: 'Dev', status: 'applied' });
  await createApplication({ company: 'B', position: 'Dev', status: 'interview' });
  await createApplication({ company: 'C', position: 'Dev', status: 'applied' });

  const res = await fetch(`${baseUrl}/api/applications?status=applied`);

  assert.equal(res.status, 200);
  const body = await res.json();
  assert.deepEqual(body.map((a) => a.company), ['C', 'A']);
  assert.ok(body.every((a) => a.status === 'applied'));
});

test('GET /api/applications returns 400 for an invalid status', async () => {
  const res = await fetch(`${baseUrl}/api/applications?status=hired`);

  assert.equal(res.status, 400);
  const body = await res.json();
  assert.match(body.error, /status must be one of/);
});

function updateApplication(id, body) {
  return fetch(`${baseUrl}/api/applications/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

test('PATCH /api/applications/:id updates the status', async () => {
  const created = await (await createApplication({ company: 'Acme', position: 'Dev' })).json();

  const res = await updateApplication(created.id, { status: 'interview' });

  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.id, created.id);
  assert.equal(body.status, 'interview');
  assert.equal(body.company, 'Acme');
  assert.equal(body.position, 'Dev');
});

test('PATCH /api/applications/:id returns 400 for an invalid status', async () => {
  const created = await (await createApplication({ company: 'Acme', position: 'Dev' })).json();

  const res = await updateApplication(created.id, { status: 'hired' });

  assert.equal(res.status, 400);
  const body = await res.json();
  assert.match(body.error, /status must be one of/);
});

test('PATCH /api/applications/:id returns 404 for an unknown id', async () => {
  const res = await updateApplication(9999, { status: 'applied' });

  assert.equal(res.status, 404);
  const body = await res.json();
  assert.match(body.error, /not found/);
});

function deleteApplication(id) {
  return fetch(`${baseUrl}/api/applications/${id}`, { method: 'DELETE' });
}

test('DELETE /api/applications/:id deletes the application', async () => {
  const created = await (await createApplication({ company: 'Acme', position: 'Dev' })).json();

  const res = await deleteApplication(created.id);

  assert.equal(res.status, 204);
  assert.equal(await res.text(), '');
});

test('DELETE /api/applications/:id returns 404 for an unknown id', async () => {
  const res = await deleteApplication(9999);

  assert.equal(res.status, 404);
  const body = await res.json();
  assert.match(body.error, /not found/);
});

test('a deleted application no longer appears in the list', async () => {
  const kept = await (await createApplication({ company: 'Kept', position: 'Dev' })).json();
  const removed = await (await createApplication({ company: 'Removed', position: 'Dev' })).json();

  await deleteApplication(removed.id);
  const list = await (await fetch(`${baseUrl}/api/applications`)).json();

  assert.deepEqual(list.map((a) => a.id), [kept.id]);
});

// ---------- Error cases ----------

test('POST /api/applications returns 400 for an invalid url', async () => {
  for (const url of ['not a url', 'javascript:alert(1)', 'ftp://example.com/job']) {
    const res = await createApplication({ company: 'Acme', position: 'Dev', url });

    assert.equal(res.status, 400, `url "${url}" should be rejected`);
    assert.match((await res.json()).error, /url must be a valid http or https URL/);
  }
});

test('POST /api/applications returns 400 for an invalid date', async () => {
  for (const applied_date of ['2026-02-30', '27/11/2026', 'yesterday']) {
    const res = await createApplication({ company: 'Acme', position: 'Dev', applied_date });

    assert.equal(res.status, 400, `date "${applied_date}" should be rejected`);
    assert.match((await res.json()).error, /applied_date must be a valid date/);
  }
});

test('POST /api/applications returns 400 for an invalid status', async () => {
  const res = await createApplication({ company: 'Acme', position: 'Dev', status: 'hired' });

  assert.equal(res.status, 400);
  assert.match((await res.json()).error, /status must be one of/);
});

test('POST /api/applications returns a JSON 400 for malformed JSON', async () => {
  const res = await fetch(`${baseUrl}/api/applications`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{"company": "Acme",',
  });

  assert.equal(res.status, 400);
  assert.match(res.headers.get('content-type'), /application\/json/);
  assert.equal((await res.json()).error, 'Invalid request body');
});

test('PATCH /api/applications/:id returns 400 for an empty body', async () => {
  const created = await (await createApplication({ company: 'Acme', position: 'Dev' })).json();

  const res = await updateApplication(created.id, {});

  assert.equal(res.status, 400);
  assert.match((await res.json()).error, /Provide at least one field to update/);
});

test('PATCH and DELETE return 404 for a non-numeric id', async () => {
  const patch = await updateApplication('abc', { status: 'applied' });
  assert.equal(patch.status, 404);
  assert.match((await patch.json()).error, /not found/);

  const del = await deleteApplication('abc');
  assert.equal(del.status, 404);
  assert.match((await del.json()).error, /not found/);
});

test('GET /health returns ok and the app version', async () => {
  const res = await fetch(`${baseUrl}/health`);

  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.status, 'ok');
  assert.equal(body.version, require('../package.json').version);
});
