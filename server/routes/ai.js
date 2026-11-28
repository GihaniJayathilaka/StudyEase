const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const ChatMessage = require('../models/ChatMessage');
const StressLog = require('../models/StressLog');
const DailyPlan = require('../models/DailyPlan');
const requireAuth = require('../middleware/auth');
const { HttpError } = require('../middleware/error');
const gemini = require('../services/gemini');
const rules = require('../services/analyzer');
const { detectCrisis, HELPLINES, CRISIS_REPLY } = require('../services/safety');
const { buildContext, summaryForAI } = require('../services/context');
const { getRecommendations, buildRulePlan } = require('../services/recommender');
const { dayKey } = require('../utils/dates');

router.use(requireAuth);

// Protects the free Gemini quota: at most 15 chat messages per minute per student.
const chatLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 15,
  keyGenerator: (req) => req.userId,
  message: { message: "You're sending messages quickly. Take a slow breath and try again in a minute." },
});

// Used when the AI service is not available. Picks a supportive reply that fits the message.
function fallbackReply(analysis) {
  const c = analysis.categories;
  if (c.includes('exams')) return "Exams can feel really heavy, and it makes sense that you're feeling the pressure. Try picking just one topic to revise for the next 25 minutes, then take a 5-minute break. The Exam and Study Tips page has a simple revision plan if you'd like one. Which subject is worrying you most?";
  if (c.includes('deadlines') || c.includes('assignments') || c.includes('workload')) return "That sounds like a lot to handle at once. When everything feels urgent, it helps to write each task down and break the biggest one into small steps. You could add them to the Study Planner so you can see what's due first. What's the next small step you could take?";
  if (c.includes('study_difficulty')) return "It's frustrating when studying doesn't seem to stick. Short focused sessions with a focus sound in the background can help, and it's okay to ask a lecturer or friend to explain a hard part. What topic are you finding hardest?";
  if (analysis.stressLevel >= 5) return "I can hear that you're under a lot of stress right now. Let's slow things down for a moment: try the Box Breathing exercise for two minutes. After that, would you like to tell me what's been weighing on you most?";
  if (analysis.sentiment < 0) return "Thank you for sharing that with me. Your feelings are valid, and it's okay not to be okay sometimes. Writing in your journal can help you make sense of things. Would you like to tell me a bit more about what happened?";
  if (analysis.sentiment > 0) return "That's really good to hear! Moments like this are worth noticing. You could write down what went well in your journal so you remember it. What made today feel good?";
  return "I'm here and listening. Tell me a little more about how you're feeling, and we can figure out something that might help.";
}

router.post('/chat', chatLimiter, async (req, res) => {
  const message = String(req.body?.message || '').trim();
  if (!message) throw new HttpError(400, 'Type a message first.');
  if (message.length > 2000) throw new HttpError(400, 'Please keep messages under 2000 characters.');

  const crisis = detectCrisis(message);
  const analysis = rules.analyzeText(message);

  // Load earlier messages before saving the new one, so it isn't sent to the AI twice.
  const history = (await ChatMessage.find({ user: req.userId }).sort({ createdAt: -1 }).limit(12)).reverse().map((m) => m.toJSON());
  await ChatMessage.create({ user: req.userId, role: 'user', text: message, crisis });

  if (analysis.stressLevel > 0 || analysis.academicStress) {
    await StressLog.create({ user: req.userId, source: 'chat', level: analysis.stressLevel, sentiment: analysis.sentiment, academicStress: analysis.academicStress, categories: analysis.categories });
  }

  const ctx = await buildContext(req.userId);
  let reply;
  let source = 'safety';
  if (crisis) {
    reply = CRISIS_REPLY;
  } else {
    reply = await gemini.generateReply({ history, message, context: ctx });
    source = reply ? 'ai' : 'rules';
    if (!reply) reply = fallbackReply(analysis);
  }

  const saved = await ChatMessage.create({ user: req.userId, role: 'assistant', text: reply, crisis });
  res.json({
    reply: saved.toJSON(),
    source,
    crisis,
    helplines: crisis ? HELPLINES : undefined,
    analysis: { stressLevel: analysis.stressLevel, academicStress: analysis.academicStress, categories: analysis.categories },
    suggestions: crisis ? [] : getRecommendations(ctx, 2),
  });
});

router.get('/chat', async (req, res) => {
  const messages = (await ChatMessage.find({ user: req.userId }).sort({ createdAt: -1 }).limit(60)).reverse();
  res.json({ messages, aiEnabled: gemini.isEnabled() });
});

router.delete('/chat', async (req, res) => {
  await ChatMessage.deleteMany({ user: req.userId });
  res.json({ message: 'Conversation cleared' });
});

router.get('/recommendations', async (req, res) => {
  res.json({ recommendations: getRecommendations(await buildContext(req.userId), 4) });
});

// Personalized Daily Wellness Plan: generated once per day (AI or rules), then cached.
router.get('/plan', async (req, res) => {
  const day = dayKey();
  if (req.query.refresh !== '1') {
    const cached = await DailyPlan.findOne({ user: req.userId, day });
    if (cached) return res.json({ plan: cached.plan, source: cached.source, day });
  }

  const ctx = await buildContext(req.userId);
  const aiPlan = await gemini.generateDailyPlan(summaryForAI(ctx));
  const plan = aiPlan || buildRulePlan(ctx);
  const source = aiPlan ? 'ai' : 'rules';
  await DailyPlan.findOneAndUpdate({ user: req.userId, day }, { plan, source }, { upsert: true });
  res.json({ plan, source, day });
});

// Academic Stress Detection on any text (used by the "Check my stress" box and for evaluation).
router.post('/analyze', async (req, res) => {
  const text = String(req.body?.text || '').trim();
  if (!text) throw new HttpError(400, 'Enter some text to analyse.');
  const analysis = (await gemini.analyzeText(text)) || rules.analyzeText(text);
  const crisis = detectCrisis(text) || analysis.crisis === true;
  delete analysis.crisis;
  res.json({ analysis, crisis, helplines: crisis ? HELPLINES : undefined });
});

module.exports = router;