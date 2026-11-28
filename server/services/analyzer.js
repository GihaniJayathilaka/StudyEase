// Rule-based text analysis (lexicon approach).
// Used for Academic Stress Detection, and as a fallback whenever the Gemini API is unavailable,
// so the system keeps working offline or without an API key.

const ACADEMIC_KEYWORDS = {
  exams: ['exam', 'exams', 'midterm', 'mid exam', 'finals', 'final exam', 'quiz', 'viva', 'test', 'paper'],
  assignments: ['assignment', 'assignments', 'report', 'project', 'coursework', 'lab sheet', 'presentation', 'proposal'],
  deadlines: ['deadline', 'deadlines', 'due', 'submit', 'submission', 'late', 'running out of time', 'no time'],
  study_difficulty: ['understand', "can't focus", 'cannot focus', 'concentrate', 'revision', 'revise', 'lecture', 'module', 'fail', 'failing', 'repeat', 'gpa', 'grades', 'marks', 'results'],
  workload: ['workload', 'too much work', 'so much to do', 'overloaded', 'behind', 'backlog', 'too many'],
};

const NEGATIVE_WORDS = [
  'stress', 'stressed', 'stressful', 'anxious', 'anxiety', 'overwhelmed', 'panic', 'pressure', 'worried', 'worry',
  'nervous', 'scared', 'afraid', 'exhausted', 'tired', 'burnout', 'burnt out', "can't sleep", 'insomnia', 'hopeless',
  'sad', 'depressed', 'down', 'lonely', 'alone', 'cry', 'crying', 'angry', 'frustrated', 'upset', 'useless',
  'give up', 'hate', 'terrible', 'awful', 'bad', 'worse', 'struggling', 'lost', 'confused', 'fail', 'failing',
];

const POSITIVE_WORDS = [
  'happy', 'calm', 'relaxed', 'good', 'great', 'proud', 'excited', 'grateful', 'thankful', 'confident',
  'motivated', 'better', 'peaceful', 'enjoyed', 'fun', 'productive', 'hopeful', 'love', 'relieved', 'okay',
];

const POSITIVE_SET = new Set(POSITIVE_WORDS);
const NEGATIVE_SET = new Set(NEGATIVE_WORDS.filter((w) => !w.includes(' ')));

const INTENSIFIERS = ['very', 'so', 'really', 'extremely', 'too', 'super', 'totally'];
const NEGATIONS = ['not', "don't", 'dont', 'never', 'no', "isn't", "wasn't", "can't"];

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const countPhrase = (text, phrase) => (text.match(new RegExp(`\\b${escapeRe(phrase)}\\b`, 'g')) || []).length;

function analyzeText(raw = '') {
  const text = ` ${raw.toLowerCase().replace(/[’]/g, "'")} `;

  const categories = Object.entries(ACADEMIC_KEYWORDS)
    .filter(([, words]) => words.some((w) => countPhrase(text, w) > 0))
    .map(([cat]) => cat);

  let negative = 0;
  for (const w of NEGATIVE_WORDS) negative += countPhrase(text, w);

  // Handle negation by looking at the two words before each emotion word:
  // "not happy" counts as negative, "not stressed" cancels the negative word.
  const tokens = text.split(/[^a-z']+/).filter(Boolean);
  const negated = (i) => NEGATIONS.includes(tokens[i - 1]) || NEGATIONS.includes(tokens[i - 2]);
  let positive = 0;
  tokens.forEach((t, i) => {
    if (POSITIVE_SET.has(t)) {
      if (negated(i)) negative += 1;
      else positive += 1;
    } else if (NEGATIVE_SET.has(t) && negated(i)) {
      negative -= 1;
    }
  });
  negative = Math.max(0, negative);

  let intensity = 0;
  for (const w of INTENSIFIERS) intensity += countPhrase(text, w);

  const raw10 = negative * 1.8 + categories.length * 1.2 + Math.min(intensity, 3) * 0.5 - positive * 1.0;
  const stressLevel = Math.max(0, Math.min(10, Math.round(raw10)));
  const total = positive + negative;
  const sentiment = total === 0 ? 0 : Number(((positive - negative) / total).toFixed(2));
  const academicStress = categories.length > 0 && (negative > 0 || stressLevel >= 3);

  return { sentiment, stressLevel, academicStress, categories, source: 'rules' };
}

module.exports = { analyzeText, ACADEMIC_KEYWORDS };