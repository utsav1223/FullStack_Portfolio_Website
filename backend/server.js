const os = require('os');
const { app, ensureInit, getStorageInfo } = require('./app');

const PREFERRED_PORT = Number(process.env.PORT) || 3000;

function getLanUrls(port) {
  const urls = [];
  const interfaces = os.networkInterfaces();
  for (const [name, entries] of Object.entries(interfaces)) {
    for (const entry of entries || []) {
      if (entry.family === 'IPv4' && !entry.internal) {
        urls.push({ name, url: `http://${entry.address}:${port}` });
      }
    }
  }
  return urls;
}

function listen(port) {
  const server = app.listen(port, '0.0.0.0', () => {
    const info = getStorageInfo();
    console.log(`Local:   http://localhost:${port}`);
    for (const { name, url } of getLanUrls(port)) {
      console.log(`Network (${name}): ${url}`);
    }
    console.log(`Storage: db=${info.database}, media=${info.media}`);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      listen(port + 1);
      return;
    }
    throw err;
  });
}

ensureInit()
  .then(() => listen(PREFERRED_PORT))
  .catch((err) => {
    console.error('Failed to initialize server:', err);
    process.exit(1);
  });
