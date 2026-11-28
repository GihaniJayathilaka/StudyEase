// Collects a short summary of the student's recent state.
// Used by the dashboard, recommendations, daily plan and supportive talk.
const User = require('../models/User');
const Mood = require('../models/Mood');
const StressLog = require('../models/StressLog');
const Task = require('../models/Task');
const { daysAgo, daysFromNow, dayKey } = require('../utils/dates');

const avg = (nums) => (nums.length ? Number((nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(1)) : null);

async function buildContext(userId) {
  const [user, moods, stressLogs, upcoming, overdue] = await Promise.all([
    User.findById(userId),
    Mood.find({ user: userId, createdAt: { $gte: daysAgo(7) } }).sort({ createdAt: -1 }),
    StressLog.find({ user: userId, createdAt: { $gte: daysAgo(7) } }),
    Task.find({ user: userId, done: false, dueDate: { $gte: new Date(), $lte: daysFromNow(7) } }).sort({ dueDate: 1 }).limit(10),
    Task.countDocuments({ user: userId, done: false, dueDate: { $lt: new Date() } }),
  ]);

  const latestMood = moods[0] || null;
  const today = dayKey();
  const checkedInToday = Boolean(latestMood && dayKey(latestMood.createdAt) === today);

  // Days in the last week where the lowest mood was 1 or 2.
  const lowDays = new Set(moods.filter((m) => m.moodScore <= 2).map((m) => dayKey(m.createdAt)));

  // Combine stress from mood check-ins (1-5, scaled to 0-10) with stress found in text.
  const stressValues = [...moods.map((m) => (m.stressLevel - 1) * 2.5), ...stressLogs.filter((s) => s.source !== 'mood').map((s) => s.level)];

  const categoryCounts = {};
  for (const log of stressLogs) for (const c of log.categories || []) categoryCounts[c] = (categoryCounts[c] || 0) + 1;
  for (const m of moods) for (const f of m.factors || []) categoryCounts[f] = (categoryCounts[f] || 0) + 1;

  return {
    name: user?.name?.split(' ')[0] || 'there',
    latestMood: latestMood && { moodScore: latestMood.moodScore, emotion: latestMood.emotion, stressLevel: latestMood.stressLevel, factors: latestMood.factors },
    checkedInToday,
    avgMood: avg(moods.map((m) => m.moodScore)),
    avgStress: avg(stressValues),
    lowMoodDays: lowDays.size,
    academicStressCount: stressLogs.filter((s) => s.academicStress).length,
    categoryCounts,
    upcoming,
    overdue,
  };
}

// A compact, non-identifying summary that is safe to send to the AI service.
function summaryForAI(ctx) {
  return {
    firstName: ctx.name,
    latestMood: ctx.latestMood,
    averageMoodLast7Days: ctx.avgMood,
    averageStressLast7Days_0to10: ctx.avgStress,
    lowMoodDaysThisWeek: ctx.lowMoodDays,
    stressTopics: Object.keys(ctx.categoryCounts),
    upcoming: ctx.upcoming.map((t) => ({
      type: t.type,
      title: t.title,
      dueInDays: Math.max(0, Math.round((t.dueDate - Date.now()) / 86400000)),
    })),
    overdueTasks: ctx.overdue,
  };
}

module.exports = { buildContext, summaryForAI };