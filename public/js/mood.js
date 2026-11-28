// Mood Tracking: record mood, emotion, stress level and stress factors.
const EMOTIONS = ['happy', 'calm', 'okay', 'tired', 'stressed', 'anxious', 'sad', 'angry'];
const FACTORS = ['exams', 'assignments', 'deadlines', 'study', 'finances', 'relationships', 'family', 'sleep', 'health', 'future'];
const state = { moodScore: null, emotion: null, factors: new Set() };

$('#moodScale').innerHTML = [1, 2, 3, 4, 5]
  .map((n) => `<button type="button" class="choice" data-score="${n}" aria-pressed="false"><span class="face">${MOOD_FACES[n]}</span>${MOOD_WORDS[n]}</button>`)
  .join('');
$('#emotions').innerHTML = EMOTIONS.map((e) => `<button type="button" class="chip" data-emotion="${e}" aria-pressed="false">${pretty(e)}</button>`).join('');
$('#factors').innerHTML = FACTORS.map((f) => `<button type="button" class="chip" data-factor="${f}" aria-pressed="false">${pretty(f)}</button>`).join('');

function select(group, attr, value) {
  $$(`${group} [${attr}]`).forEach((b) => {
    const on = b.getAttribute(attr) === String(value);
    b.classList.toggle('selected', on);
    b.setAttribute('aria-pressed', on);
  });
}

$('#moodScale').addEventListener('click', (e) => {
  const b = e.target.closest('[data-score]');
  if (!b) return;
  state.moodScore = Number(b.dataset.score);
  select('#moodScale', 'data-score', state.moodScore);
});
$('#emotions').addEventListener('click', (e) => {
  const b = e.target.closest('[data-emotion]');
  if (!b) return;
  state.emotion = b.dataset.emotion;
  select('#emotions', 'data-emotion', state.emotion);
});
$('#factors').addEventListener('click', (e) => {
  const b = e.target.closest('[data-factor]');
  if (!b) return;
  const f = b.dataset.factor;
  state.factors.has(f) ? state.factors.delete(f) : state.factors.add(f);
  b.classList.toggle('selected', state.factors.has(f));
  b.setAttribute('aria-pressed', state.factors.has(f));
});
$('#stress').addEventListener('input', (e) => ($('#stressValue').textContent = `${e.target.value} / 5`));

$('#moodForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!state.moodScore) return toast('Choose how you feel overall', 'error');
  if (!state.emotion) return toast('Choose the word that fits best', 'error');

  $('#saveMood').disabled = true;
  try {
    const { recommendations } = await api.post('/moods', {
      moodScore: state.moodScore,
      emotion: state.emotion,
      stressLevel: Number($('#stress').value),
      factors: [...state.factors],
      note: $('#note').value.trim(),
    });
    toast('Check-in saved');
    $('#recs').innerHTML = recommendations.map(recCard).join('');
    $('#afterSave').classList.remove('hidden');
    $('#afterSave').scrollIntoView({ behavior: 'smooth', block: 'start' });
    resetForm();
    loadRecent();
  } catch (err) {
    toast(err.message, 'error');
  } finally {
    $('#saveMood').disabled = false;
  }
});

function resetForm() {
  state.moodScore = null;
  state.emotion = null;
  state.factors.clear();
  $$('#moodForm .selected').forEach((b) => b.classList.remove('selected'));
  $('#stress').value = 3;
  $('#stressValue').textContent = '3 / 5';
  $('#note').value = '';
}

async function loadRecent() {
  try {
    const { moods } = await api.get('/moods?days=14');
    $('#recent').innerHTML = moods.slice(0, 10).map((m) => `
      <li class="task">
        <span class="face" style="font-size: 1.6rem">${MOOD_FACES[m.moodScore]}</span>
        <div class="grow">
          <span class="title">${pretty(m.emotion)}</span> <span class="pill">Stress ${m.stressLevel}/5</span>
          <div class="small muted">${formatDateTime(m.createdAt)}${m.factors.length ? ' · ' + m.factors.map(pretty).join(', ') : ''}</div>
          ${m.note ? `<div class="small">${escapeHtml(m.note)}</div>` : ''}
        </div>
        <button class="btn small ghost" data-delete="${m._id}" type="button" aria-label="Delete check-in">Delete</button>
      </li>`).join('') || '<li class="empty">No check-ins yet. Your first one is above.</li>';
  } catch (err) {
    toast(err.message, 'error');
  }
}

$('#recent').addEventListener('click', async (e) => {
  const id = e.target.closest('[data-delete]')?.dataset.delete;
  if (!id || !confirm('Delete this check-in?')) return;
  await api.del(`/moods/${id}`);
  loadRecent();
});

loadRecent();