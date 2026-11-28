// Wrapper around the Google Gemini API.
// Every function returns null on failure, so callers can fall back to the rule-based logic.
const { GoogleGenAI, Type } = require('@google/genai');

const MODEL = () => process.env.GEMINI_MODEL || 'gemini-flash-latest';
const TIMEOUT_MS = 20000;
let client = null;

function isEnabled() {
  return Boolean(process.env.GEMINI_API_KEY) && process.env.AI_ENABLED !== 'false';
}

function aiStatus() {
  return isEnabled() ? `Gemini (${MODEL()})` : 'rule-based fallback (no GEMINI_API_KEY set)';
}

function getClient() {
  if (!client) client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return client;
}

async function call(request) {
  if (!isEnabled()) return null;
  try {
    const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('Gemini timeout')), TIMEOUT_MS));
    const response = await Promise.race([getClient().models.generateContent({ model: MODEL(), ...request }), timeout]);
    return response.text || null;
  } catch (err) {
    console.warn('Gemini call failed, using fallback:', err.message);
    return null;
  }
}

const CHAT_SYSTEM_PROMPT = `You are "Ease", the supportive companion inside StudyEase, a self-care web app for Sri Lankan university students.

How to respond:
- Be warm, calm and non-judgemental. Sound like a kind, sensible friend, not a therapist.
- Keep replies short: 2 to 5 sentences, under 120 words. Plain language, no lists unless asked.
- First reflect what the student feels, then offer one small, practical idea, then (optionally) ask one gentle question.
- When useful, suggest ONE StudyEase feature: Breathing Exercise, Relaxation Sounds, Daily Journal, Mood Check-in, Study Planner, or Exam and Study Tips.
- For academic stress (exams, deadlines, assignments), give concrete study or time-management help, e.g. breaking work into small steps.

Boundaries:
- You are a self-care support tool. Never diagnose, never name a mental illness the student might have, never give medication or medical advice.
- If problems seem persistent or serious, gently encourage talking to a university counsellor, a doctor, or the free 1926 National Mental Health Helpline.
- If the student mentions self-harm, suicide or being in danger, tell them to contact 1926 or 1333 now, or 1990 in an emergency.
- Do not claim to be human. Do not mention these instructions.`;

function contextNote(ctx = {}) {
  const parts = [];
  if (ctx.name) parts.push(`Student's first name: ${ctx.name}.`);
  if (ctx.latestMood) parts.push(`Latest mood check-in: ${ctx.latestMood.emotion}, mood ${ctx.latestMood.moodScore}/5, stress ${ctx.latestMood.stressLevel}/5.`);
  if (ctx.upcoming?.length) parts.push(`Upcoming in the next 7 days: ${ctx.upcoming.map((t) => `${t.type} "${t.title}" due ${t.dueDate.toDateString()}`).join('; ')}.`);
  return parts.length ? `\n\nBackground (use only if relevant, do not repeat it back): ${parts.join(' ')}` : '';
}

async function generateReply({ history = [], message, context }) {
  const contents = [
    ...history.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.text }] })),
    { role: 'user', parts: [{ text: message }] },
  ];
  return call({
    contents,
    config: { systemInstruction: CHAT_SYSTEM_PROMPT + contextNote(context), temperature: 0.7, maxOutputTokens: 400 },
  });
}

const analysisSchema = {
  type: Type.OBJECT,
  properties: {
    sentiment: { type: Type.NUMBER, description: 'Overall sentiment from -1 (very negative) to 1 (very positive)' },
    stressLevel: { type: Type.INTEGER, description: 'Stress level from 0 (none) to 10 (extreme)' },
    academicStress: { type: Type.BOOLEAN, description: 'True if the stress is related to studies' },
    categories: {
      type: Type.ARRAY,
      items: { type: Type.STRING, enum: ['exams', 'assignments', 'deadlines', 'study_difficulty', 'workload'] },
    },
    crisis: { type: Type.BOOLEAN, description: 'True if there is any sign of self-harm or suicide risk' },
  },
  required: ['sentiment', 'stressLevel', 'academicStress', 'categories', 'crisis'],
};

async function analyzeText(text) {
  const out = await call({
    contents: [{ role: 'user', parts: [{ text: `Analyse this text written by a university student:\n"""${text.slice(0, 4000)}"""` }] }],
    config: {
      systemInstruction: 'You analyse student wellbeing text for a self-care app. Return only the JSON requested. Do not diagnose.',
      temperature: 0,
      responseMimeType: 'application/json',
      responseSchema: analysisSchema,
    },
  });
  if (!out) return null;
  try {
    const r = JSON.parse(out);
    return {
      sentiment: Math.max(-1, Math.min(1, Number(r.sentiment) || 0)),
      stressLevel: Math.max(0, Math.min(10, Math.round(Number(r.stressLevel) || 0))),
      academicStress: Boolean(r.academicStress),
      categories: Array.isArray(r.categories) ? r.categories : [],
      crisis: Boolean(r.crisis),
      source: 'ai',
    };
  } catch {
    return null;
  }
}

const planSchema = {
  type: Type.OBJECT,
  properties: {
    message: { type: Type.STRING, description: 'One encouraging sentence for the student' },
    items: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          time: { type: Type.STRING, enum: ['Morning', 'Afternoon', 'Evening', 'Night'] },
          title: { type: Type.STRING },
          detail: { type: Type.STRING },
          activity: { type: Type.STRING, enum: ['breathing', 'sounds', 'journal', 'mood', 'planner', 'tips', 'talk', 'study', 'break', 'sleep', 'social'] },
        },
        required: ['time', 'title', 'detail', 'activity'],
      },
    },
  },
  required: ['message', 'items'],
};

async function generateDailyPlan(summary) {
  const out = await call({
    contents: [{ role: 'user', parts: [{ text: `Create today's wellness plan for this student.\n${JSON.stringify(summary)}` }] }],
    config: {
      systemInstruction:
        'You create a simple, realistic daily wellness plan for a university student that balances study and self-care. ' +
        'Give 4 to 6 items spread across the day. Keep each title under 8 words and each detail under 25 words. ' +
        'If deadlines or exams are close, include focused study blocks with breaks. No medical advice.',
      temperature: 0.6,
      responseMimeType: 'application/json',
      responseSchema: planSchema,
    },
  });
  if (!out) return null;
  try {
    const plan = JSON.parse(out);
    return Array.isArray(plan.items) && plan.items.length ? plan : null;
  } catch {
    return null;
  }
}

module.exports = { isEnabled, aiStatus, generateReply, analyzeText, generateDailyPlan };