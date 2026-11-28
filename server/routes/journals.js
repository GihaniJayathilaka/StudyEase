const router = require('express').Router();
const Journal = require('../models/Journal');
const StressLog = require('../models/StressLog');
const requireAuth = require('../middleware/auth');
const { HttpError } = require('../middleware/error');
const rules = require('../services/analyzer');
const gemini = require('../services/gemini');
const { detectCrisis, HELPLINES } = require('../services/safety');

const MAX_LENGTH = 10000;

router.use(requireAuth);

// AI analysis first; if it is unavailable, use the rule-based analyzer.
async function analyse(text) {
  const ai = await gemini.analyzeText(text);
  return ai || rules.analyzeText(text);
}

function validate(content, title) {
  if (!content || !String(content).trim()) throw new HttpError(400, 'Write something first.');
  if (String(content).length > MAX_LENGTH) throw new HttpError(400, `Entries must be under ${MAX_LENGTH} characters.`);
  if (title && String(title).length > 120) throw new HttpError(400, 'Title must be under 120 characters.');
}

// List entries. Content is encrypted in the database, so search happens after decrypting.
router.get('/', async (req, res) => {
  const q = String(req.query.q || '').toLowerCase().trim();
  const entries = await Journal.find({ user: req.userId }).sort({ createdAt: -1 }).limit(200);
  const list = entries
    .map((e) => e.toJSON())
    .filter((e) => !q || e.title.toLowerCase().includes(q) || e.content.toLowerCase().includes(q))
    .map((e) => ({ ...e, preview: e.content.slice(0, 160) }));
  res.json({ journals: list });
});

router.get('/:id', async (req, res) => {
  const entry = await Journal.findOne({ _id: req.params.id, user: req.userId });
  if (!entry) throw new HttpError(404, 'Entry not found');
  res.json({ journal: entry });
});

router.post('/', async (req, res) => {
  const { title, content } = req.body || {};
  validate(content, title);

  const analysis = await analyse(content);
  const crisis = detectCrisis(content) || analysis.crisis === true;
  delete analysis.crisis;

  const journal = await Journal.create({ user: req.userId, title: title || undefined, content, analysis });
  await StressLog.create({
    user: req.userId,
    source: 'journal',
    level: analysis.stressLevel,
    sentiment: analysis.sentiment,
    academicStress: analysis.academicStress,
    categories: analysis.categories,
  });

  res.status(201).json({ journal, crisis, helplines: crisis ? HELPLINES : undefined });
});

router.put('/:id', async (req, res) => {
  const { title, content } = req.body || {};
  validate(content, title);

  const entry = await Journal.findOne({ _id: req.params.id, user: req.userId });
  if (!entry) throw new HttpError(404, 'Entry not found');

  const analysis = await analyse(content);
  const crisis = detectCrisis(content) || analysis.crisis === true;
  delete analysis.crisis;

  entry.title = title || entry.title;
  entry.content = content;
  entry.analysis = analysis;
  await entry.save();
  res.json({ journal: entry, crisis, helplines: crisis ? HELPLINES : undefined });
});

router.delete('/:id', async (req, res) => {
  const deleted = await Journal.findOneAndDelete({ _id: req.params.id, user: req.userId });
  if (!deleted) throw new HttpError(404, 'Entry not found');
  res.json({ message: 'Deleted' });
});

module.exports = router;