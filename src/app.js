const express = require('express');
const mongoose = require('mongoose');
const multer = require('multer');
const config = require('./config');
const cpuMonitor = require('./lib/cpuMonitor');

const app = express();

app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    pid: process.pid,
    uptimeSec: Math.round(process.uptime()),
    db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    cpu: { percent: cpuMonitor.latest()?.percent ?? null, restartAt: config.cpu.thresholdPct },
  });
});

app.use('/api/upload', require('./routes/upload'));
app.use('/api/policies', require('./routes/policy'));
app.use('/api/messages', require('./routes/message'));
if (config.debugRoutes) app.use('/debug', require('./routes/debug'));

app.use((req, res) => {
  res.status(404).json({ error: `No route for ${req.method} ${req.path}` });
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    return res.status(status).json({ error: err.message });
  }

  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Internal server error' : err.message });
});

module.exports = app;
