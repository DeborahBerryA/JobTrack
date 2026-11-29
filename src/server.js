const app = require('./app');

// Hosting platforms (e.g. Render) provide PORT and need the server
// reachable from outside the container, hence 0.0.0.0
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

app.listen(PORT, HOST, () => {
  console.log(`JobTrack running on http://${HOST}:${PORT}`);
});
