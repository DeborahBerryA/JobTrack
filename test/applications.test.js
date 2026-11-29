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
