// Safety layer. This runs BEFORE any AI call and does not depend on the AI being available.
// If a message suggests the student may be at risk, the system shows a fixed, reviewed
// response with Sri Lankan helplines instead of an AI-generated reply.

const CRISIS_PATTERNS = [
  /\bsuicid(e|al)\b/i,
  /\b(kill|hurt|harm)\s+(myself|me)\b/i,
  /\bself[\s-]?harm/i,
  /\bcut(ting)?\s+myself\b/i,
  /\b(want|wanna|going)\s+(to\s+)?die\b/i,
  /\bbetter\s+off\s+dead\b/i,
  /\bend\s+(my\s+life|it\s+all|everything)\b/i,
  /\btake\s+my\s+(own\s+)?life\b/i,
  /\b(no|any)\s+reason\s+to\s+live\b/i,
  /\bdon'?t\s+want\s+to\s+(live|be\s+alive|wake\s+up|exist)\b/i,
  /\boverdose\b/i,
];

const HELPLINES = [
  { name: 'National Mental Health Helpline (NIMH)', number: '1926', note: 'Free, 24/7. You can call or send a text.' },
  { name: 'CCCline', number: '1333', note: 'Free, 24/7 confidential emotional support.' },
  { name: 'Sri Lanka Sumithrayo', number: '011 2 692 909', note: 'Someone to listen when you feel low or hopeless.' },
  { name: 'Suwa Seriya ambulance', number: '1990', note: 'If you or someone else is in immediate danger.' },
];

const CRISIS_REPLY =
  "I'm really glad you told me, and I'm sorry you're carrying this much right now. " +
  "What you're feeling matters, and you deserve support from a real person who can help. " +
  'Please reach out now to the National Mental Health Helpline on 1926 (free, any time, call or text) ' +
  'or CCCline on 1333. If you are in immediate danger, call 1990 or go to the nearest hospital. ' +
  "If you can, also tell someone you trust, like a friend, family member or your university counsellor, how you're feeling. " +
  "I'm still here if you want to keep talking.";

function detectCrisis(text = '') {
  return CRISIS_PATTERNS.some((re) => re.test(text));
}

module.exports = { detectCrisis, HELPLINES, CRISIS_REPLY };