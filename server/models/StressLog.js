const mongoose = require('mongoose');

// One record each time the system measures stress (from a mood check-in, a journal entry or a chat message).
// This powers Academic Stress Detection and the Mood and Stress History chart.
const stressLogSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    source: { type: String, enum: ['mood', 'journal', 'chat'], required: true },
    level: { type: Number, min: 0, max: 10, required: true },
    sentiment: { type: Number, min: -1, max: 1, default: 0 },
    academicStress: { type: Boolean, default: false },
    categories: [String],
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

module.exports = mongoose.model('StressLog', stressLogSchema);