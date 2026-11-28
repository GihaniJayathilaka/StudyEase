// Personalized recommendation engine (rule-based scoring).
// Each rule looks at the student's mood, stress, academic situation and deadlines,
// and adds points to suitable activities. The highest-scoring activities are recommended,
// each with a reason so the student understands why it was suggested.

const ACTIVITIES = {
  checkin: { title: 'Do a quick mood check-in', link: '/mood', type: 'mood' },
  box: { title: 'Box breathing for 2 minutes', link: '/breathing?pattern=box', type: 'breathing' },
  calm478: { title: '4-7-8 breathing to calm your body', link: '/breathing?pattern=478', type: 'breathing' },
  rain: { title: 'Relax with rain sounds', link: '/sounds?sound=rain', type: 'sounds' },
  focus: { title: 'Study with a focus sound', link: '/sounds?sound=focus', type: 'sounds' },
  journal: { title: 'Write your thoughts in the journal', link: '/journal', type: 'journal' },
  gratitude: { title: 'Write down three good things', link: '/journal?prompt=gratitude', type: 'journal' },
  talk: { title: 'Talk it through with Ease', link: '/talk', type: 'talk' },
  planner: { title: 'Break your work into small tasks', link: '/planner', type: 'planner' },
  examTips: { title: 'Read exam preparation tips', link: '/tips#exam', type: 'tips' },
  timeTips: { title: 'Try the Pomodoro technique', link: '/tips#time', type: 'tips' },
  sleepTips: { title: 'Wind down for better sleep', link: '/tips#sleep', type: 'tips' },
  walk: { title: 'Take a 10-minute walk or stretch', link: null, type: 'break' },
  connect: { title: 'Reach out to someone you trust', link: '/tips#support', type: 'social' },
};

function getRecommendations(ctx, limit = 4) {
  const scores = {};
  // Points add up when several rules agree; the reason shown comes from the strongest rule.
  const add = (key, points, reason) => {
    const s = scores[key];
    if (!s) scores[key] = { points, best: points, reason };
    else {
      s.points += points;
      if (points > s.best) Object.assign(s, { best: points, reason });
    }
  };

  const mood = ctx.latestMood;
  const cats = ctx.categoryCounts || {};
  const exams = ctx.upcoming.filter((t) => t.type === 'exam');
  const dueSoon = ctx.upcoming.filter((t) => t.dueDate - Date.now() < 3 * 86400000);

  if (!ctx.checkedInToday) add('checkin', 5, "You haven't checked in today. It only takes 20 seconds.");

  if (mood) {
    if (mood.stressLevel >= 4) {
      add('box', 8, 'Your stress level is high. Slow breathing can calm your body quickly.');
      add('rain', 6, 'Calming sounds can help you unwind when stress is high.');
      add('walk', 4, 'A short break away from your desk helps reset your mind.');
    }
    if (mood.emotion === 'anxious') add('calm478', 12, 'You said you feel anxious. 4-7-8 breathing is designed to settle anxious feelings.');
    if (mood.emotion === 'angry') add('walk', 7, 'Moving your body is a healthy way to release frustration.');
    if (mood.moodScore <= 2 || mood.emotion === 'sad') {
      add('journal', 7, 'Writing about how you feel can make difficult feelings easier to understand.');
      add('talk', 7, 'Talking things through can help when you feel low.');
      add('walk', 5, 'Gentle movement and fresh air can lift your mood a little.');
    }
    if (mood.emotion === 'tired' || (mood.factors || []).includes('sleep')) add('sleepTips', 7, 'You seem tired. Better sleep makes everything else easier.');
    if (mood.moodScore >= 4 && mood.stressLevel <= 2) {
      add('gratitude', 6, "You're feeling good. Noting what went well helps that feeling last.");
      add('focus', 4, 'A good mood is a great time for a focused study session.');
    }
  }

  if (ctx.lowMoodDays >= 3) add('connect', 9, `You've recorded low moods on ${ctx.lowMoodDays} days this week. Talking to a friend or your university counsellor can really help.`);
  if (ctx.avgStress !== null && ctx.avgStress >= 6) add('box', 6, 'Your stress has been high this week. Short daily breathing breaks can help.');

  if (exams.length || cats.exams) add('examTips', 8, exams.length ? `You have ${exams.length} exam(s) coming up this week.` : 'Exams have been on your mind lately.');
  if (dueSoon.length >= 2 || cats.deadlines || cats.workload || cats.assignments || ctx.overdue) {
    const why = ctx.overdue ? `You have ${ctx.overdue} overdue task(s).` : dueSoon.length >= 2 ? `${dueSoon.length} tasks are due in the next 3 days.` : 'Deadlines and workload seem to be stressing you.';
    add('planner', 8, `${why} Breaking them into small steps makes them easier to start.`);
    add('timeTips', 6, 'The Pomodoro technique helps you get through a heavy workload without burning out.');
  }
  if (cats.study_difficulty || cats.study) add('focus', 6, 'Focus sounds can help when it is hard to concentrate.');
  if (cats.sleep) add('sleepTips', 6, 'Sleep came up as a stress factor recently.');
  if (cats.finances || cats.relationships || cats.family) add('talk', 5, 'Personal worries can be lighter when you talk them through.');

  // Gentle defaults so there is always something to suggest.
  add('box', 2, 'A two-minute breathing break is a simple way to look after yourself.');
  add('journal', 2, 'A few lines in your journal helps you notice patterns in how you feel.');
  add('walk', 1, 'Regular short breaks keep your mind fresh.');

  return Object.entries(scores)
    .sort((a, b) => b[1].points - a[1].points)
    .slice(0, limit)
    .map(([key, { reason }]) => ({ id: key, ...ACTIVITIES[key], reason }));
}

// Fallback daily plan when the AI is not available.
function buildRulePlan(ctx) {
  const items = [];
  const mood = ctx.latestMood;
  const stressed = (mood && mood.stressLevel >= 4) || (ctx.avgStress ?? 0) >= 6;
  const next = ctx.upcoming[0];

  items.push({ time: 'Morning', title: 'Check in with yourself', detail: 'Record your mood and stress so StudyEase can support you better.', activity: 'mood' });
  items.push(
    stressed
      ? { time: 'Morning', title: 'Box breathing, 2 minutes', detail: 'Breathe in 4, hold 4, out 4, hold 4. Start the day calmer.', activity: 'breathing' }
      : { time: 'Morning', title: 'Plan your three priorities', detail: 'Pick the three most important tasks for today in the Study Planner.', activity: 'planner' }
  );
  if (next) {
    items.push({ time: 'Morning', title: `Focused study: ${next.title}`.slice(0, 60), detail: 'Two 25-minute Pomodoro blocks with a 5-minute break between them.', activity: 'study' });
    items.push({ time: 'Afternoon', title: 'Move and refresh', detail: 'Take a 10-minute walk, drink water and step away from screens.', activity: 'break' });
    items.push({ time: 'Afternoon', title: 'Second study block', detail: 'Use a focus sound and work on one small, clear part of the task.', activity: 'sounds' });
  } else {
    items.push({ time: 'Afternoon', title: 'Light review session', detail: 'Spend 30 minutes reviewing today’s lectures while they are fresh.', activity: 'study' });
    items.push({ time: 'Afternoon', title: 'Take a real break', detail: 'Do something you enjoy for 20 minutes: music, a walk or a chat.', activity: 'break' });
  }
  items.push(
    mood && mood.moodScore <= 2
      ? { time: 'Evening', title: 'Write it out', detail: 'Write about what is weighing on you. Getting it out of your head helps.', activity: 'journal' }
      : { time: 'Evening', title: 'Three good things', detail: 'Write down three things that went well today, however small.', activity: 'journal' }
  );
  items.push({ time: 'Night', title: 'Wind down for sleep', detail: 'No screens 30 minutes before bed. Try rain sounds to relax.', activity: 'sleep' });

  const message = stressed
    ? `${ctx.name}, it looks like a stressful time. Take it one small step at a time today.`
    : `Here's a balanced plan for today, ${ctx.name}. Small steps add up.`;
  return { message, items };
}

module.exports = { getRecommendations, buildRulePlan, ACTIVITIES };