const { Schema, model } = require('mongoose');

const messageSchema = new Schema(
  {
    message: { type: String, required: true },
    scheduledFor: { type: Date, required: true },
    // unique so a job that gets retried after a crash can't insert twice
    schedule: { type: Schema.Types.ObjectId, ref: 'ScheduledMessage', required: true, unique: true },
  },
  { timestamps: { createdAt: 'insertedAt', updatedAt: false } }
);

module.exports = model('Message', messageSchema);
