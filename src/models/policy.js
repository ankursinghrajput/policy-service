const { Schema, model } = require('mongoose');

const policySchema = new Schema(
  {
    policyNumber: { type: String, required: true, unique: true, trim: true },
    policyStartDate: Date,
    policyEndDate: Date,
    policyMode: Number,
    policyType: String,
    premiumAmount: Number,
    premiumAmountWritten: Number,
    producer: String,
    csr: String,

    policyCategory: { type: Schema.Types.ObjectId, ref: 'Lob' },
    carrier: { type: Schema.Types.ObjectId, ref: 'Carrier' },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    agent: { type: Schema.Types.ObjectId, ref: 'Agent' },
    account: { type: Schema.Types.ObjectId, ref: 'Account' },
  },
  { timestamps: true }
);

module.exports = model('Policy', policySchema);
