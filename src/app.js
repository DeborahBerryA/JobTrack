const path = require('node:path');
const express = require('express');
const { router: applicationsRouter } = require('./applications');
const { version } = require('../package.json');

const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

app.get('/health', (req, res) => {
  res.json({ status: 'ok', version });
});

app.use('/api/applications', applicationsRouter);

// Return JSON errors (e.g. malformed JSON body) instead of HTML pages
app.use((err, req, res, next) => {
  const status = err.status || 500;
  const message = status === 500 ? 'Internal server error' : 'Invalid request body';
  if (status === 500) console.error(err);
  res.status(status).json({ error: message });
});

module.exports = app;
