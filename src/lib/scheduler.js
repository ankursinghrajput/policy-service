const config = require('../config');
const { ScheduledMessage, Message } = require('../models');

let timer = null;
let busy = false;
let inFlight = Promise.resolve();

async function deliver(job) {
  try {
    // upsert on the schedule id, so re-running a half-finished job is harmless
    await Message.updateOne(
      { schedule: job._id },
      { $setOnInsert: { message: job.message, scheduledFor: job.runAt } },
      { upsert: true }
    );
    await ScheduledMessage.updateOne({ _id: job._id }, { $set: { status: 'done', deliveredAt: new Date() } });
  } catch (err) {
    await ScheduledMessage.updateOne({ _id: job._id }, { $set: { status: 'pending' } }).catch(() => {});
    throw err;
  }
}

async function deliverDue() {
  if (busy) return;
  busy = true;
  try {
    for (;;) {
      const job = await ScheduledMessage.findOneAndUpdate(
        { status: 'pending', runAt: { $lte: new Date() } },
        { $set: { status: 'processing' } },
        { sort: { runAt: 1 } }
      );
      if (!job) break;
      await deliver(job);
    }
  } catch (err) {
    console.error('[scheduler] delivery failed, will retry:', err.message);
  } finally {
    busy = false;
  }
}

async function start() {
  // anything still "processing" was cut off by a restart
  await ScheduledMessage.updateMany({ status: 'processing' }, { $set: { status: 'pending' } });
  const tick = () => {
    inFlight = deliverDue();
  };
  timer = setInterval(tick, config.scheduler.pollMs);
  tick();
}

// resolves once the poll that is currently running (if any) has finished
function stop() {
  clearInterval(timer);
  return inFlight;
}

module.exports = { start, stop };
