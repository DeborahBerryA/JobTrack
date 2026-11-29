// Demo data for a public deployment, so the app is not empty after a restart.
// Only used when SEED_DEMO_DATA=true; called from server.js, never from app.js,
// so the tests (which load app.js) never seed.

const DEMO_APPLICATIONS = [
  {
    company: 'Placeholder Inc (demo)',
    position: 'Junior Web Developer',
    url: 'https://example.com/jobs/placeholder-web-developer',
    status: 'to_apply',
    applied_date: null,
  },
  {
    company: 'Fictional Labs (demo)',
    position: 'Data Analyst',
    url: 'https://example.com/jobs/fictional-data-analyst',
    status: 'offer',
    applied_date: '2026-10-28',
  },
  {
    company: 'Sample Startup (demo)',
    position: 'Backend Developer',
    url: 'https://example.com/jobs/sample-backend-developer',
    status: 'interview',
    applied_date: '2026-11-12',
  },
  {
    company: 'Example Corp (demo)',
    position: 'Full Stack Developer',
    url: 'https://example.com/jobs/example-full-stack',
    status: 'applied',
    applied_date: '2026-11-20',
  },
];

// Inserts the demo applications if SEED_DEMO_DATA is exactly "true" and the
// table is empty. Returns the number of inserted rows.
function seedDemoData(db, env = process.env) {
  if (env.SEED_DEMO_DATA !== 'true') return 0;

  const { count } = db.prepare('SELECT COUNT(*) AS count FROM applications').get();
  if (count > 0) return 0;

  const insert = db.prepare(`
    INSERT INTO applications (company, position, url, status, applied_date)
    VALUES (@company, @position, @url, @status, @applied_date)
  `);
  const insertAll = db.transaction((rows) => {
    for (const row of rows) insert.run(row);
  });
  insertAll(DEMO_APPLICATIONS);
  return DEMO_APPLICATIONS.length;
}

module.exports = { seedDemoData, DEMO_APPLICATIONS };
