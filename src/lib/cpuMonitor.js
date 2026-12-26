const path = require('node:path');
const { Worker } = require('node:worker_threads');
const config = require('../config');

let latest = null;

function start({ onBreach }) {
  const watcher = new Worker(path.join(__dirname, '../workers/cpuWatcher.js'), {
    workerData: { ...config.cpu, killAfterMs: config.shutdownTimeoutMs + 2000 },
  });

  watcher.on('message', (msg) => {
    if (msg.type === 'sample') latest = msg;
    if (msg.type === 'breach') onBreach(msg.percent);
  });
  watcher.on('error', (err) => console.error('[cpu] watcher crashed:', err.message));
  watcher.unref();
}

module.exports = { start, latest: () => latest };
