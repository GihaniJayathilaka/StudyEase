
// Mood Tracking: record mood, emotion, stress level and stress factors.
const EMOTIONS = ['happy', 'calm', 'okay', 'tired', 'stressed', 'anxious', 'sad', 'angry'];
const FACTORS = ['exams', 'assignments', 'deadlines', 'study', 'finances', 'relationships', 'family', 'sleep', 'health', 'future'];
const state = { moodScore: null, emotion: null, factors: new Set() };

// Modern notification system
function showMoodAlert(message, type = 'success') {
  let container = document.getElementById('moodAlerts');

  if (!container) {
    container = document.createElement('div');
    container.id = 'moodAlerts';
    container.className = 'mood-alert-container';
    container.setAttribute('aria-live', 'polite');
    document.body.appendChild(container);
  }

  const icons = {
    success: '✓',
    error: '!',
    warning: '!'
  };

  const alert = document.createElement('div');
  alert.className = `mood-alert mood-alert-${type}`;

  const icon = document.createElement('span');
  icon.className = 'mood-alert-icon';
  icon.textContent = icons[type] || '✓';

  const text = document.createElement('span');
  text.className = 'mood-alert-message';
  text.textContent = message;

  const close = document.createElement('button');
  close.className = 'mood-alert-close';
  close.type = 'button';
  close.textContent = '×';
  close.setAttribute('aria-label', 'Close notification');

  alert.append(icon, text, close);
  container.appendChild(alert);

  const removeAlert = () => {
    alert.classList.add('mood-alert-hide');
    setTimeout(() => alert.remove(), 250);
  };

  close.addEventListener('click', removeAlert);
  setTimeout(removeAlert, 3500);
}

// Custom delete confirmation dialog
function confirmMoodDelete() {
  return new Promise((resolve) => {
    let modal = document.getElementById('moodDeleteModal');

    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'moodDeleteModal';
      modal.className = 'mood-confirm-overlay';

      modal.innerHTML = `
        <div class="mood-confirm-box" role="dialog" aria-modal="true" aria-labelledby="moodDeleteTitle">
          <div class="mood-confirm-icon">?</div>
          <h3 id="moodDeleteTitle">Delete check-in?</h3>
          <p>Are you sure you want to delete this mood check-in? This action cannot be undone.</p>
          <div class="mood-confirm-actions">
            <button type="button" class="mood-cancel-btn" id="cancelMoodDelete">Cancel</button>
            <button type="button" class="mood-delete-btn" id="confirmMoodDelete">Delete</button>
          </div>
        </div>
      `;

      document.body.appendChild(modal);
    }

    const cancel = modal.querySelector('#cancelMoodDelete');
    const confirm = modal.querySelector('#confirmMoodDelete');

    modal.classList.add('active');

    const finish = (result) => {
      modal.classList.remove('active');
      cancel.removeEventListener('click', onCancel);
      confirm.removeEventListener('click', onConfirm);
      modal.removeEventListener('click', onOutside);
      resolve(result);
    };

    const onCancel = () => finish(false);
    const onConfirm = () => finish(true);
    const onOutside = (e) => {
      if (e.target === modal) finish(false);
    };

    cancel.addEventListener('click', onCancel);
    confirm.addEventListener('click', onConfirm);
    modal.addEventListener('click', onOutside);
  });
}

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
    showMoodAlert('Please choose how you feel overall.', 'warning');
    return;
  }

  if (!state.emotion) {
    showMoodAlert('Please select the word that fits best.', 'warning');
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

    showMoodAlert('Your mood check-in has been saved successfully!', 'success');

    $('#recs').innerHTML = recommendations.map(recCard).join('');
    $('#afterSave').classList.remove('hidden');
    $('#afterSave').scrollIntoView({ behavior: 'smooth', block: 'start' });

    resetForm();
    await loadRecent();

  } catch (err) {
    showMoodAlert(err.message || 'Unable to save your check-in. Please try again.', 'error');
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
    showMoodAlert(err.message || 'Unable to load recent check-ins.', 'error');
  }
}

// Delete mood check-in
$('#recent').addEventListener('click', async (e) => {
  const button = e.target.closest('[data-delete]');
  const id = button?.dataset.delete;

  if (!id || button.disabled) return;

  const confirmed = await confirmMoodDelete();
  if (!confirmed) return;

  button.disabled = true;
  button.textContent = 'Deleting...';

  try {
    await api.del(`/moods/${id}`);

    showMoodAlert('Mood check-in deleted successfully.', 'success');
    await loadRecent();

  } catch (err) {
    showMoodAlert(err.message || 'Unable to delete this check-in. Please try again.', 'error');
    button.disabled = false;
    button.textContent = 'Delete';
  }
});

// Initial load
loadRecent();
