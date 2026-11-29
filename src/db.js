const fs = require('node:fs');
const path = require('node:path');
const Database = require('better-sqlite3');

const dbPath = process.env.DB_PATH || './data/jobtrack.db';

fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const db = new Database(dbPath);

db.exec(`
  CREATE TABLE IF NOT EXISTS applications (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    company      TEXT NOT NULL,
    position     TEXT NOT NULL,
    url          TEXT,
    status       TEXT NOT NULL DEFAULT 'to_apply',
    applied_date TEXT,
    created_at   TEXT NOT NULL DEFAULT (datetime('now'))
  )
`);

module.exports = db;
