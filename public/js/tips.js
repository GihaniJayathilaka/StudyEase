// Quick study stress check (Academic Stress Detection) on the tips page.
const ADVICE = {
  exams: { text: 'Exam pressure: make a topic list and practise with past papers.', link: '#exam' },
  assignments: { text: 'Assignments: split each one into small steps with mini-deadlines.', link: '#time' },
  deadlines: { text: 'Deadlines: list everything by due date and do the closest first.', link: '/planner' },
  study_difficulty: { text: 'Hard to focus or understand: try short Pomodoro sessions and ask for help early.', link: '#study' },
  workload: { text: 'Heavy workload: pick three priorities a day and protect your breaks.', link: '#time' },
};

$('#checkForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = $('#checkText').value.trim();
  if (!text) {
    $('#checkText').value = '';
    $('#checkText').focus();
    return toast('Please write a sentence or two about how your studies feel before checking.', 'warning');
  }

  $('#checkBtn').disabled = true;
  try {
    const { analysis: a, crisis, helplines } = await api.post('/ai/analyze', { text });
    const level = a.stressLevel;
    const label = level >= 7 ? ['High', 'danger'] : level >= 4 ? ['Moderate', 'accent'] : ['Low', 'ok'];
    const tips = a.categories.map((c) => ADVICE[c]).filter(Boolean);

    $('#checkResult').innerHTML = `
      ${crisis ? `<div class="banner"><strong>Please reach out for support now.</strong> ${helplines.map((h) => `${escapeHtml(h.name)}: <a href="tel:${h.number.replace(/\s/g, '')}">${escapeHtml(h.number)}</a>`).join(' · ')}</div>` : ''}
      <p><span class="pill ${label[1]}">Stress: ${label[0]} (${level}/10)</span>
      ${a.academicStress ? '<span class="pill accent">Study-related stress detected</span>' : '<span class="pill">No clear study-related stress</span>'}</p>
      ${tips.length ? `<ul>${tips.map((t) => `<li>${escapeHtml(t.text)} <a href="${t.link}">See more</a></li>`).join('')}</ul>` : ''}
      ${level >= 6 ? '<p class="small">Before you start, try two minutes of <a href="/breathing">breathing</a> to settle your mind.</p>' : ''}
      <p class="small muted">${a.source === 'ai' ? 'Analysed by AI.' : 'Analysed with built-in keyword rules.'} This is a self-care guide, not a diagnosis.</p>`;
  } catch (err) {
    toast(err.message || 'Unable to check your stress right now. Please try again.', 'error');
  } finally {
    $('#checkBtn').disabled = false;
  }
});