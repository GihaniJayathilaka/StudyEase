const router = require('express').Router();
const Mood = require('../models/Mood');
const StressLog = require('../models/StressLog');
const requireAuth = require('../middleware/auth');
const { HttpError } = require('../middleware/error');
const { buildContext } = require('../services/context');
const { getRecommendations } = require('../services/recommender');
const { daysAgo, dayKey } = require('../utils/dates');

const ACADEMIC_FACTORS = ['exams', 'assignments', 'deadlines', 'study'];

router.use(requireAuth);

// List mood records, newest first.
router.get('/', async (req, res) => {
  const days = Math.min(Number(req.query.days) || 30, 365);
  const moods = await Mood.find({ user: req.userId, createdAt: { $gte: daysAgo(days) } }).sort({ createdAt: -1 });
  res.json({ moods });
});

// Record a mood check-in. Returns fresh recommendations based on it.
router.post('/', async (req, res) => {
  const { moodScore, emotion, stressLevel, note = '' } = req.body || {};
  const factors = Array.isArray(req.body?.factors) ? req.body.factors : [];
  if (String(note).length > 2000) throw new HttpError(400, 'Note must be under 2000 characters.');

  const mood = await Mood.create({ user: req.userId, moodScore, emotion, stressLevel, factors, note });

  const academic = factors.filter((f) => ACADEMIC_FACTORS.includes(f));
  await StressLog.create({
    user: req.userId,
    source: 'mood',
    level: (mood.stressLevel - 1) * 2.5,
    sentiment: (mood.moodScore - 3) / 2,
    academicStress: academic.length > 0 && mood.stressLevel >= 3,
    categories: academic,
  });

  const recommendations = getRecommendations(await buildContext(req.userId));
  res.status(201).json({ mood, recommendations });
});

router.delete('/:id', async (req, res) => {
  const deleted = await Mood.findOneAndDelete({ _id: req.params.id, user: req.userId });
  if (!deleted) throw new HttpError(404, 'Mood record not found');
  res.json({ message: 'Deleted' });
});

// Mood and Stress History: one point per day for the chart, plus a summary.
router.get('/history', async (req, res) => {
  const days = Math.min(Number(req.query.days) || 30, 365);
  const since = daysAgo(days);
  const [moods, logs] = await Promise.all([
    Mood.find({ user: req.userId, createdAt: { $gte: since } }).sort({ createdAt: 1 }),
    StressLog.find({ user: req.userId, createdAt: { $gte: since } }).sort({ createdAt: 1 }),
  ]);

  const byDay = {};
  const bucket = (d) => (byDay[d] ||= { day: d, moods: [], stress: [], academic: 0 });
  moods.forEach((m) => bucket(dayKey(m.createdAt)).moods.push(m.moodScore));
  logs.forEach((l) => {
    const b = bucket(dayKey(l.createdAt));
    b.stress.push(l.level);
    if (l.academicStress) b.academic += 1;
  });

  const avg = (a) => (a.length ? Number((a.reduce((x, y) => x + y, 0) / a.length).toFixed(1)) : null);
  const points = Object.values(byDay)
    .sort((a, b) => a.day.localeCompare(b.day))
    .map((b) => ({ day: b.day, mood: avg(b.moods), stress: avg(b.stress), academicSignals: b.academic, entries: b.moods.length }));

  const emotionCounts = {};
  moods.forEach((m) => (emotionCounts[m.emotion] = (emotionCounts[m.emotion] || 0) + 1));
  const categoryCounts = {};
  logs.forEach((l) => (l.categories || []).forEach((c) => (categoryCounts[c] = (categoryCounts[c] || 0) + 1)));
  moods.forEach((m) => (m.factors || []).forEach((f) => (categoryCounts[f] = (categoryCounts[f] || 0) + 1)));

  res.json({
    days,
    points,
    emotionCounts,
    categoryCounts,
    summary: {
      checkIns: moods.length,
      averageMood: avg(moods.map((m) => m.moodScore)),
      averageStress: avg(logs.map((l) => l.level)),
      academicStressSignals: logs.filter((l) => l.academicStress).length,
    },
  });
});

module.exports = router;