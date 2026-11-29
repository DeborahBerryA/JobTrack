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

// Returns { data } with cleaned values, or { error } with a message
function validateApplication(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Request body must be a JSON object' };
  }

  const errors = [];
  const data = {};

  for (const field of ['company', 'position']) {
    const value = body[field];
    if (typeof value !== 'string' || value.trim() === '') {
      errors.push(`${field} is required`);
    } else {
      data[field] = value.trim();
    }
  }

  if (isEmpty(body.url)) {
    data.url = null;
  } else if (typeof body.url !== 'string' || !isValidUrl(body.url.trim())) {
    errors.push('url must be a valid http or https URL');
  } else {
    data.url = body.url.trim();
  }

  if (isEmpty(body.status)) {
    data.status = 'to_apply';
  } else if (!STATUSES.includes(body.status)) {
    errors.push(`status must be one of: ${STATUSES.join(', ')}`);
  } else {
    data.status = body.status;
  }

  if (isEmpty(body.applied_date)) {
    data.applied_date = null;
  } else if (!isValidDate(body.applied_date)) {
    errors.push('applied_date must be a valid date in the format YYYY-MM-DD');
  } else {
    data.applied_date = body.applied_date;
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

router.post('/', (req, res) => {
  const { data, error } = validateApplication(req.body);
  if (error) {
    return res.status(400).json({ error });
  }

  const { lastInsertRowid } = insertApplication.run(data);
  res.status(201).json(selectApplicationById.get(lastInsertRowid));
});

module.exports = { router, STATUSES };
