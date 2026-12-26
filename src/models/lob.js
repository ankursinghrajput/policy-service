const { Schema, model } = require('mongoose');

// Line of business, i.e. the policy category.
const lobSchema = new Schema(
  {
    categoryName: { type: String, required: true, unique: true, trim: true },
  },
  { timestamps: true }
);

module.exports = model('Lob', lobSchema);
