// Samples CPU from its own thread. If this ran on a timer in the main thread it
// would stall exactly when the event loop is saturated, which is the case we
// care about.
const { parentPort, workerData } = require('node:worker_threads');

const { thresholdPct, sampleMs, breachSamples, killAfterMs } = workerData;

let lastUsage = process.cpuUsage(); // process-wide, all threads
let lastTime = process.hrtime.bigint();
let over = 0;
let tripped = false;

setInterval(() => {
  const usage = process.cpuUsage();
  const now = process.hrtime.bigint();
  const cpuMs = (usage.user - lastUsage.user + (usage.system - lastUsage.system)) / 1000;
  const wallMs = Number(now - lastTime) / 1e6;
  lastUsage = usage;
  lastTime = now;

  // share of one core, the same figure top shows for the process
  const percent = Math.round((cpuMs / wallMs) * 1000) / 10;
  parentPort.postMessage({ type: 'sample', percent, at: Date.now() });

  over = percent >= thresholdPct ? over + 1 : 0;
  if (over < breachSamples || tripped) return;

  tripped = true;
  parentPort.postMessage({ type: 'breach', percent });
  // the main thread may be too busy to shut down cleanly; don't wait forever
  setTimeout(() => process.kill(process.pid, 'SIGKILL'), killAfterMs);
}, sampleMs);
