const { test, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// Temporary database in a folder that does not exist yet, to check that
// src/db.js creates it. DB_PATH must be set before src/db.js is loaded.
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jobtrack-seed-test-'));
const dataDir = path.join(tmpDir, 'missing', 'data');
process.env.DB_PATH = path.join(dataDir, 'test.db');
// Even with the flag on, loading the app must not seed (only server.js seeds)
process.env.SEED_DEMO_DATA = 'true';

const app = require('../src/app');
const db = require('../src/db');
const { seedDemoData, DEMO_APPLICATIONS } = require('../src/seed');

const countRows = () => db.prepare('SELECT COUNT(*) AS count FROM applications').get().count;

beforeEach(() => {
  db.exec('DELETE FROM applications');
});

after(() => {
  db.close();
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('the data folder is created at startup if it does not exist', () => {
  assert.ok(fs.existsSync(dataDir));
  assert.equal(db.name, path.join(dataDir, 'test.db'));
});

test('loading the app does not seed, even with SEED_DEMO_DATA=true', () => {
  assert.ok(app);
  assert.equal(countRows(), 0);
});

test('seeds 4 demo applications when SEED_DEMO_DATA=true and the table is empty', () => {
  const inserted = seedDemoData(db, { SEED_DEMO_DATA: 'true' });

  assert.equal(inserted, 4);
  assert.equal(countRows(), 4);
  const companies = db.prepare('SELECT company FROM applications').all().map((r) => r.company);
  assert.ok(companies.every((name) => name.endsWith('(demo)')));
});

test('does not seed when SEED_DEMO_DATA is missing or not exactly "true"', () => {
  for (const env of [{}, { SEED_DEMO_DATA: 'false' }, { SEED_DEMO_DATA: 'TRUE' }, { SEED_DEMO_DATA: '1' }]) {
    assert.equal(seedDemoData(db, env), 0);
  }
  assert.equal(countRows(), 0);
});

test('does not seed when the table already has data', () => {
  db.prepare("INSERT INTO applications (company, position) VALUES ('Real Co', 'Dev')").run();

  assert.equal(seedDemoData(db, { SEED_DEMO_DATA: 'true' }), 0);
  assert.equal(countRows(), 1);
});

test('demo applications use valid statuses and example.com links', () => {
  const { STATUSES } = require('../src/applications');
  for (const demo of DEMO_APPLICATIONS) {
    assert.ok(STATUSES.includes(demo.status));
    assert.match(demo.url, /^https:\/\/example\.com\//);
  }
});
