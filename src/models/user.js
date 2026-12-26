const { Schema, model } = require('mongoose');

const userSchema = new Schema(
  {
    firstName: { type: String, required: true, trim: true },
    dob: { type: Date, default: null },
    address: String,
    city: String,
    state: String,
    zip: String,
    phone: String,
    email: { type: String, lowercase: true, trim: true, default: null },
    gender: String,
    userType: String,
  },
  { timestamps: true }
);

// The sheet has no user id, so name + email + dob is what identifies a person.
userSchema.index({ firstName: 1, email: 1, dob: 1 }, { unique: true });

module.exports = model('User', userSchema);
