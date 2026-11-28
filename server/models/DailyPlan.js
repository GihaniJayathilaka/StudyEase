const mongoose = require('mongoose');

// The personalized daily wellness plan is generated once per day and cached here.
const dailyPlanSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    day: { type: String, required: true }, // YYYY-MM-DD
    plan: { type: mongoose.Schema.Types.Mixed, required: true },
    source: { type: String, enum: ['ai', 'rules'], default: 'rules' },
  },
  { timestamps: true }
);

dailyPlanSchema.index({ user: 1, day: 1 }, { unique: true });

module.exports = mongoose.model('DailyPlan', dailyPlanSchema);