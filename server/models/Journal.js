const mongoose = require('mongoose');
const { encrypt, decrypt } = require('../utils/crypto');

const journalSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, trim: true, maxlength: 120, default: 'Untitled entry' },
    // Journal text is stored encrypted; the getter decrypts it when sent to the owner.
    content: { type: String, required: [true, 'Write something first'], set: encrypt, get: decrypt },
    analysis: {
      sentiment: Number, // -1 (negative) to 1 (positive)
      stressLevel: Number, // 0 to 10
      academicStress: Boolean,
      categories: [String],
      source: String, // "ai" or "rules"
    },
  },
  { timestamps: true, toJSON: { getters: true, versionKey: false } }
);

module.exports = mongoose.model('Journal', journalSchema);