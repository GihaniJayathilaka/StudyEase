
// Mood Tracking: record mood, emotion, stress level and stress factors.
const EMOTIONS = ['happy', 'calm', 'okay', 'tired', 'stressed', 'anxious', 'sad', 'angry'];
const FACTORS = ['exams', 'assignments', 'deadlines', 'study', 'finances', 'relationships', 'family', 'sleep', 'health', 'future'];
const state = { moodScore: null, emotion: null, factors: new Set() };

// Generate mood choices
$('#moodScale').innerHTML = [1, 2, 3, 4, 5]
  .map((n) => `<button type="button" class="choice" data-score="${n}" aria-pressed="false"><span class="face">${MOOD_FACES[n]}</span>${MOOD_WORDS[n]}</button>`)
  .join('');

$('#emotions').innerHTML = EMOTIONS.map((e) =>
  `<button type="button" class="chip" data-emotion="${e}" aria-pressed="false">${pretty(e)}</button>`
).join('');

$('#factors').innerHTML = FACTORS.map((f) =>
  `<button type="button" class="chip" data-factor="${f}" aria-pressed="false">${pretty(f)}</button>`
).join('');

function select(group, attr, value) {
  $$(`${group} [${attr}]`).forEach((b) => {
    const on = b.getAttribute(attr) === String(value);
    b.classList.toggle('selected', on);
    b.setAttribute('aria-pressed', on);
  });
}

// Mood selection
$('#moodScale').addEventListener('click', (e) => {
  const b = e.target.closest('[data-score]');
  if (!b) return;

  state.moodScore = Number(b.dataset.score);
  select('#moodScale', 'data-score', state.moodScore);
});

// Emotion selection
$('#emotions').addEventListener('click', (e) => {
  const b = e.target.closest('[data-emotion]');
  if (!b) return;

  state.emotion = b.dataset.emotion;
  select('#emotions', 'data-emotion', state.emotion);
});

// Stress factor selection
$('#factors').addEventListener('click', (e) => {
  const b = e.target.closest('[data-factor]');
  if (!b) return;

  const f = b.dataset.factor;
  state.factors.has(f) ? state.factors.delete(f) : state.factors.add(f);

  b.classList.toggle('selected', state.factors.has(f));
  b.setAttribute('aria-pressed', state.factors.has(f));
});

// Stress slider
$('#stress').addEventListener('input', (e) => {
  $('#stressValue').textContent = `${e.target.value} / 5`;
});

// Save mood check-in
$('#moodForm').addEventListener('submit', async (e) => {
  e.preventDefault();

  if (!state.moodScore) {
    toast('Please choose how you feel overall.', 'warning');
    return;
  }

  if (!state.emotion) {
    toast('Please select the word that fits best.', 'warning');
    return;
  }

  const saveButton = $('#saveMood');
  saveButton.disabled = true;
  saveButton.textContent = 'Saving...';

  try {
    const { recommendations } = await api.post('/moods', {
      moodScore: state.moodScore,
      emotion: state.emotion,
      stressLevel: Number($('#stress').value),
      factors: [...state.factors],
      note: $('#note').value.trim(),
    });

    toast('Your mood check-in has been saved successfully!', 'success');

    $('#recs').innerHTML = recommendations.map(recCard).join('');
    $('#afterSave').classList.remove('hidden');
    $('#afterSave').scrollIntoView({ behavior: 'smooth', block: 'start' });

    resetForm();
    await loadRecent();

  } catch (err) {
    toast(err.message || 'Unable to save your check-in. Please try again.', 'error');
  } finally {
    saveButton.disabled = false;
    saveButton.textContent = 'Save check-in';
  }
});

// Reset mood form
function resetForm() {
  state.moodScore = null;
  state.emotion = null;
  state.factors.clear();

  $$('#moodForm .selected').forEach((b) => {
    b.classList.remove('selected');
    b.setAttribute('aria-pressed', 'false');
  });

  $('#stress').value = 3;
  $('#stressValue').textContent = '3 / 5';
  $('#note').value = '';
}

// Load recent mood check-ins
async function loadRecent() {
  try {
    const { moods } = await api.get('/moods?days=14');

    $('#recent').innerHTML = moods.slice(0, 10).map((m) => `
      <li class="task">
        <span class="face" style="font-size: 1.6rem">${MOOD_FACES[m.moodScore]}</span>
        <div class="grow">
          <span class="title">${pretty(m.emotion)}</span>
          <span class="pill">Stress ${m.stressLevel}/5</span>
          <div class="small muted">
            ${formatDateTime(m.createdAt)}${m.factors.length ? ' · ' + m.factors.map(pretty).join(', ') : ''}
          </div>
          ${m.note ? `<div class="small">${escapeHtml(m.note)}</div>` : ''}
        </div>
        <button class="btn small ghost" data-delete="${m._id}" type="button" aria-label="Delete check-in">Delete</button>
      </li>
    `).join('') || '<li class="empty">No check-ins yet. Your first one is above.</li>';

  } catch (err) {
    toast(err.message || 'Unable to load recent check-ins.', 'error');
  }
}

// Delete mood check-in
$('#recent').addEventListener('click', async (e) => {
  const button = e.target.closest('[data-delete]');
  const id = button?.dataset.delete;

  if (!id || button.disabled) return;

  const confirmed = await confirmDialog({
    title: 'Delete check-in?',
    message: 'Are you sure you want to delete this mood check-in? This action cannot be undone.',
    confirmText: 'Yes, delete',
  });
  if (!confirmed) return;

  button.disabled = true;
  button.textContent = 'Deleting...';

  try {
    await api.del(`/moods/${id}`);

    toast('Mood check-in deleted successfully.', 'success');
    await loadRecent();

  } catch (err) {
    toast(err.message || 'Unable to delete this check-in. Please try again.', 'error');
    button.disabled = false;
    button.textContent = 'Delete';
  }
});

// Initial load
loadRecent();
