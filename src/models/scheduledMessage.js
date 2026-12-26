const { Schema, model } = require('mongoose');

// Queue of messages waiting for their slot. Kept in Mongo rather than in
// timers so a restart (which this service does on purpose) doesn't drop them.
const scheduledMessageSchema = new Schema(
  {
    message: { type: String, required: true },
    runAt: { type: Date, required: true },
    timezone: String,
    status: { type: String, enum: ['pending', 'processing', 'done'], default: 'pending' },
    deliveredAt: Date,
  },
  { timestamps: true }
);

scheduledMessageSchema.index({ status: 1, runAt: 1 });

module.exports = model('ScheduledMessage', scheduledMessageSchema);
