const express = require('express');
const config = require('../config');
const { Message, ScheduledMessage } = require('../models');
const httpError = require('../lib/httpError');
const { resolveRunAt } = require('../lib/scheduleTime');

const router = express.Router();

// POST /api/messages  { message, day, time, timezone? }
router.post('/', async (req, res) => {
  const { message, day, time } = req.body || {};
  const timezone = req.body?.timezone || config.timezone;

  if (typeof message !== 'string' || !message.trim()) throw httpError(400, '"message" is required');
  if (!day || !time) throw httpError(400, '"day" and "time" are required');

  const runAt = resolveRunAt({ day, time, timezone });
  const job = await ScheduledMessage.create({ message: message.trim(), runAt, timezone });

  res.status(201).json({
    id: job._id,
    message: job.message,
    scheduledFor: job.runAt,
    timezone,
    status: job.status,
  });
});

// what has actually been inserted so far
router.get('/', async (req, res) => {
  const messages = await Message.find().sort({ insertedAt: -1 }).limit(100).select('-__v').lean();
  res.json({ count: messages.length, messages });
});

// the queue, including what is still waiting
router.get('/scheduled', async (req, res) => {
  const filter = req.query.status ? { status: String(req.query.status) } : {};
  const jobs = await ScheduledMessage.find(filter).sort({ runAt: 1 }).limit(100).select('-__v').lean();
  res.json({ count: jobs.length, scheduled: jobs });
});

module.exports = router;
