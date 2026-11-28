// Unit tests for the parts of the system that make decisions.
// Run with: npm test
const test = require('node:test');
const assert = require('node:assert');
const { analyzeText } = require('../server/services/analyzer');
const { detectCrisis } = require('../server/services/safety');
const { getRecommendations, buildRulePlan } = require('../server/services/recommender');

const baseContext = (overrides = {}) => ({
  name: 'Kasun',
  latestMood: null,
  checkedInToday: true,
  avgMood: null,
  avgStress: null,
  lowMoodDays: 0,
  categoryCounts: {},
  upcoming: [],
  overdue: 0,
  ...overrides,
});

test('detects academic stress about exams and deadlines', () => {
  const r = analyzeText('I am so stressed, my exam is next week and the assignment deadline is tomorrow');
  assert.ok(r.academicStress);
  assert.ok(r.categories.includes('exams'));
  assert.ok(r.categories.includes('deadlines'));
  assert.ok(r.stressLevel >= 5, `stress was ${r.stressLevel}`);
  assert.ok(r.sentiment < 0);
});

test('positive text gives low stress and positive sentiment', () => {
  const r = analyzeText('Today was great, I feel calm and happy and I am proud of my work');
  assert.strictEqual(r.academicStress, false);
  assert.ok(r.stressLevel <= 1);
  assert.ok(r.sentiment > 0);
});

test('negation is handled ("not happy" is negative)', () => {
  const r = analyzeText('I am not happy at all');
  assert.ok(r.sentiment < 0);
});

test('crisis messages are detected', () => {
  assert.ok(detectCrisis('sometimes I want to die'));
  assert.ok(detectCrisis('I keep thinking I might hurt myself'));
  assert.ok(detectCrisis("I don't want to live anymore"));
  assert.ok(!detectCrisis('this exam is killing me but I will survive'));
  assert.ok(!detectCrisis('I am tired after the lecture'));
});

test('anxious student gets 4-7-8 breathing first', () => {
  const recs = getRecommendations(baseContext({ latestMood: { moodScore: 2, emotion: 'anxious', stressLevel: 5, factors: [] } }));
  assert.strictEqual(recs[0].id, 'calm478');
  assert.ok(recs.every((r) => r.reason));
});

test('upcoming exam leads to exam tips and planner', () => {
  const soon = new Date(Date.now() + 86400000);
  const recs = getRecommendations(
    baseContext({
      upcoming: [
        { type: 'exam', title: 'DBMS final', dueDate: soon },
        { type: 'assignment', title: 'OOP report', dueDate: soon },
      ],
    })
  ).map((r) => r.id);
  assert.ok(recs.includes('examTips'));
  assert.ok(recs.includes('planner'));
});

test('several low-mood days suggest reaching out to someone', () => {
  const recs = getRecommendations(baseContext({ lowMoodDays: 4 })).map((r) => r.id);
  assert.strictEqual(recs[0], 'connect');
});

test('rule-based daily plan always has a morning and night item', () => {
  const plan = buildRulePlan(baseContext());
  assert.ok(plan.items.length >= 5);
  assert.strictEqual(plan.items[0].time, 'Morning');
  assert.strictEqual(plan.items.at(-1).time, 'Night');
});