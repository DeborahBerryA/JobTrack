const express = require('express');
const db = require('./db');

const STATUSES = ['to_apply', 'applied', 'interview', 'offer', 'rejected'];

const router = express.Router();

function isEmpty(value) {
  return value === undefined || value === null || value === '';
}

function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function isValidUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

const FIELDS = ['company', 'position', 'url', 'status', 'applied_date'];

// Maximum lengths, in characters (counted after trimming)
const MAX_LENGTH = { company: 100, position: 100, url: 2048 };

function length(value) {
  return Array.from(value).length; // counts emoji and accents as one character
}

// Returns { data } with cleaned values, or { error } with a message.
// With { partial: true } (updates), only the fields present in body are
// validated and returned; absent fields are left unchanged.
function validateApplication(body, { partial = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Request body must be a JSON object' };
  }
  if (partial && !FIELDS.some((field) => body[field] !== undefined)) {
    return { error: `Provide at least one field to update: ${FIELDS.join(', ')}` };
  }

  const errors = [];
  const data = {};
  const skip = (field) => partial && body[field] === undefined;

  for (const field of ['company', 'position']) {
    if (skip(field)) continue;
    const value = body[field];
    if (typeof value !== 'string' || value.trim() === '') {
      errors.push(`${field} is required`);
    } else if (length(value.trim()) > MAX_LENGTH[field]) {
      errors.push(`${field} must be at most ${MAX_LENGTH[field]} characters`);
    } else {
      data[field] = value.trim();
    }
  }

  if (!skip('url')) {
    if (isEmpty(body.url)) {
      data.url = null;
    } else if (typeof body.url === 'string' && length(body.url.trim()) > MAX_LENGTH.url) {
      errors.push(`url must be at most ${MAX_LENGTH.url} characters`);
    } else if (typeof body.url !== 'string' || !isValidUrl(body.url.trim())) {
      errors.push('url must be a valid http or https URL');
    } else {
      data.url = body.url.trim();
    }
  }

  if (!skip('status')) {
    if (isEmpty(body.status) && !partial) {
      data.status = 'to_apply';
    } else if (!STATUSES.includes(body.status)) {
      errors.push(`status must be one of: ${STATUSES.join(', ')}`);
    } else {
      data.status = body.status;
    }
  }

  if (!skip('applied_date')) {
    if (isEmpty(body.applied_date)) {
      data.applied_date = null;
    } else if (!isValidDate(body.applied_date)) {
      errors.push('applied_date must be a valid date in the format YYYY-MM-DD');
    } else {
      data.applied_date = body.applied_date;
    }
  }

  return errors.length > 0 ? { error: errors.join('; ') } : { data };
}

const insertApplication = db.prepare(`
  INSERT INTO applications (company, position, url, status, applied_date)
  VALUES (@company, @position, @url, @status, @applied_date)
`);
const selectApplicationById = db.prepare('SELECT * FROM applications WHERE id = ?');
// id breaks ties when several rows share the same created_at second
const selectAllApplications = db.prepare(
  'SELECT * FROM applications ORDER BY created_at DESC, id DESC'
);
const selectApplicationsByStatus = db.prepare(
  'SELECT * FROM applications WHERE status = ? ORDER BY created_at DESC, id DESC'
);

router.get('/', (req, res) => {
  const { status } = req.query;

  if (status === undefined) {
    return res.json(selectAllApplications.all());
  }
  if (!STATUSES.includes(status)) {
    return res.status(400).json({ error: `status must be one of: ${STATUSES.join(', ')}` });
  }
  res.json(selectApplicationsByStatus.all(status));
});

// Returns the application with this id, or undefined if the id is unknown or not a number
function findApplication(id) {
  if (!/^\d+$/.test(id)) return undefined;
  return selectApplicationById.get(Number(id));
}

router.patch('/:id', (req, res) => {
  const existing = findApplication(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: 'Application not found' });
  }

  const { data, error } = validateApplication(req.body, { partial: true });
  if (error) {
    return res.status(400).json({ error });
  }

  // Column names come from the fixed FIELDS list, never from user input
  const columns = Object.keys(data).filter((key) => FIELDS.includes(key));
  const setClause = columns.map((column) => `${column} = @${column}`).join(', ');
  db.prepare(`UPDATE applications SET ${setClause} WHERE id = @id`).run({ ...data, id: existing.id });

  res.json(selectApplicationById.get(existing.id));
});

const deleteApplicationById = db.prepare('DELETE FROM applications WHERE id = ?');

router.delete('/:id', (req, res) => {
  const existing = findApplication(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: 'Application not found' });
  }

  deleteApplicationById.run(existing.id);
  res.status(204).end();
});

router.post('/', (req, res) => {
  const { data, error } = validateApplication(req.body);
  if (error) {
    return res.status(400).json({ error });
  }

  const { lastInsertRowid } = insertApplication.run(data);
  res.status(201).json(selectApplicationById.get(lastInsertRowid));
});

module.exports = { router, STATUSES };
