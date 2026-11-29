const app = require('./app');
const db = require('./db');
const { seedDemoData } = require('./seed');

// Hosting platforms (e.g. Render) provide PORT and need the server
// reachable from outside the container, hence 0.0.0.0
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

const seeded = seedDemoData(db);
if (seeded > 0) {
  console.log(`Inserted ${seeded} demo applications (SEED_DEMO_DATA=true)`);
}

app.listen(PORT, HOST, () => {
  console.log(`JobTrack running on http://${HOST}:${PORT}`);
});
