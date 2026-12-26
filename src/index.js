// Entry point. The primary only babysits: it forks the actual server and
// forks a new one whenever that process goes away, whether it exited on its
// own because CPU crossed the threshold or simply crashed.
const cluster = require('node:cluster');

if (cluster.isPrimary) {
  let stopping = false;
  let backoff = 0;

  const spawn = () => {
    const startedAt = Date.now();
    const worker = cluster.fork();

    worker.on('exit', (code, signal) => {
      if (stopping) return process.exit(0);

      // dying straight after boot usually means Mongo is unreachable; slow down
      const diedEarly = Date.now() - startedAt < 5000;
      backoff = diedEarly ? Math.min((backoff || 500) * 2, 15000) : 0;

      console.log(`[supervisor] server ${worker.process.pid} exited (${signal || code}), restarting`);
      setTimeout(spawn, backoff);
    });
  };

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => {
      stopping = true;
      const workers = Object.values(cluster.workers);
      if (!workers.length) process.exit(0);
      workers.forEach((worker) => worker.kill(signal));
    });
  }

  spawn();
} else {
  require('./server').start();
}
