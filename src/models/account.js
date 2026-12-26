const { Schema, model } = require('mongoose');

const accountSchema = new Schema(
  {
    accountName: { type: String, required: true, trim: true },
    accountType: String,
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

accountSchema.index({ user: 1, accountName: 1 }, { unique: true });

module.exports = model('Account', accountSchema);
