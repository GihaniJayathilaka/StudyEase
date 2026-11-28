const mongoose = require('mongoose');
const { encrypt, decrypt } = require('../utils/crypto');

const EMOTIONS = ['happy', 'calm', 'okay', 'tired', 'stressed', 'anxious', 'sad', 'angry'];
const FACTORS = ['exams', 'assignments', 'deadlines', 'study', 'finances', 'relationships', 'family', 'sleep', 'health', 'future'];

const moodSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    moodScore: { type: Number, required: [true, 'Mood is required'], min: 1, max: 5 }, // 1 = very low, 5 = great
    emotion: { type: String, enum: EMOTIONS, required: true },
    stressLevel: { type: Number, min: 1, max: 5, default: 3 }, // 1 = relaxed, 5 = very stressed
    factors: [{ type: String, enum: FACTORS }],
    // Notes are private, so they are stored encrypted.
    // (Length is checked in the route, because the encrypted value is longer than the original.)
    note: { type: String, set: (v) => (v ? encrypt(v) : ''), get: decrypt },
  },
  { timestamps: true, toJSON: { getters: true, versionKey: false } }
);

module.exports = mongoose.model('Mood', moodSchema);
module.exports.EMOTIONS = EMOTIONS;
module.exports.FACTORS = FACTORS;