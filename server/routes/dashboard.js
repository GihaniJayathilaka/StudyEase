const router = require('express').Router();
const Mood = require('../models/Mood');
const Journal = require('../models/Journal');
const requireAuth = require('../middleware/auth');
const { buildContext } = require('../services/context');
const { getRecommendations } = require('../services/recommender');
const { isEnabled } = require('../services/gemini');
const { daysAgo, dayKey } = require('../utils/dates');

router.use(requireAuth);

// Number of days in a row (ending today or yesterday) with at least one mood check-in.
async function checkInStreak(userId) {
  const moods = await Mood.find({ user: userId, createdAt: { $gte: daysAgo(90) } }).select('createdAt');
  const days = new Set(moods.map((m) => dayKey(m.createdAt)));
  let streak = 0;
  let offset = days.has(dayKey()) ? 0 : 1;
  while (days.has(dayKey(daysAgo(offset)))) {
    streak += 1;
    offset += 1;
  }
  return streak;
}

router.get('/', async (req, res) => {
  const [ctx, streak, journalCount] = await Promise.all([
    buildContext(req.userId),
    checkInStreak(req.userId),
    Journal.countDocuments({ user: req.userId }),
  ]);

  const academicTopics = Object.entries(ctx.categoryCounts)
    .filter(([k]) => ['exams', 'assignments', 'deadlines', 'study', 'study_difficulty', 'workload'].includes(k))
    .sort((a, b) => b[1] - a[1])
    .map(([k]) => k);

  res.json({
    name: ctx.name,
    aiEnabled: isEnabled(),
    checkedInToday: ctx.checkedInToday,
    latestMood: ctx.latestMood,
    averageMood: ctx.avgMood,
    averageStress: ctx.avgStress,
    lowMoodDays: ctx.lowMoodDays,
    streak,
    journalCount,
    academicStress: {
      detected: ctx.academicStressCount > 0 || academicTopics.length > 0,
      signals: ctx.academicStressCount,
      topics: academicTopics.slice(0, 3),
    },
    upcoming: ctx.upcoming.slice(0, 5),
    overdue: ctx.overdue,
    recommendations: getRecommendations(ctx, 4),
  });
});

module.exports = router;