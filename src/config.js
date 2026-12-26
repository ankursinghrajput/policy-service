require('dotenv').config({ quiet: true });

const num = (value, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

module.exports = {
  port: num(process.env.PORT, 3000),
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/policy_service',
  timezone: process.env.TIMEZONE || Intl.DateTimeFormat().resolvedOptions().timeZone,
  shutdownTimeoutMs: num(process.env.SHUTDOWN_TIMEOUT_MS, 10000),
  debugRoutes: process.env.ENABLE_DEBUG_ROUTES === 'true',

  upload: {
    maxBytes: num(process.env.UPLOAD_MAX_MB, 25) * 1024 * 1024,
    batchSize: num(process.env.IMPORT_BATCH_SIZE, 500),
  },

  cpu: {
    thresholdPct: num(process.env.CPU_THRESHOLD, 70),
    sampleMs: num(process.env.CPU_SAMPLE_MS, 1000),
    // consecutive samples over the threshold before we restart
    breachSamples: num(process.env.CPU_BREACH_SAMPLES, 3),
  },

  scheduler: {
    pollMs: num(process.env.SCHEDULER_POLL_MS, 1000),
  },
};
