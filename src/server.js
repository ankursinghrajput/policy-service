const http = require('node:http');
const mongoose = require('mongoose');
const config = require('./config');
const app = require('./app');
const models = require('./models');
const scheduler = require('./lib/scheduler');
const cpuMonitor = require('./lib/cpuMonitor');

let server;
let shuttingDown = false;

async function shutdown(reason) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[server ${process.pid}] shutting down: ${reason}`);

  setTimeout(() => process.exit(1), config.shutdownTimeoutMs).unref();

  await scheduler.stop();
  await new Promise((resolve) => {
    server.close(resolve);
    server.closeIdleConnections();
  });
  await mongoose.disconnect();
  process.exit(0);
}

async function start() {
  try {
    await mongoose.connect(config.mongoUri);
    // unique indexes have to be in place before the first import
    await Promise.all(Object.values(models).map((Model) => Model.init()));
    await scheduler.start();

    server = http.createServer(app);
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(config.port, resolve);
    });

    cpuMonitor.start({ onBreach: (percent) => shutdown(`cpu at ${percent}%`) });
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

    console.log(`[server ${process.pid}] listening on :${config.port}`);
  } catch (err) {
    console.error(`[server ${process.pid}] failed to start:`, err.message);
    process.exit(1);
  }
}

if (require.main === module) start();

module.exports = { start };
