// Guided breathing with an expanding and shrinking circle.
const PATTERNS = {
  box: {
    name: 'Box breathing',
    use: 'Steady and focusing. Good before an exam or presentation.',
    phases: [['Breathe in', 4, 1.6], ['Hold', 4, 1.6], ['Breathe out', 4, 1], ['Hold', 4, 1]],
  },
  478: {
    name: '4-7-8 breathing',
    use: 'Calming. Helpful when you feel anxious or cannot sleep.',
    phases: [['Breathe in', 4, 1.6], ['Hold', 7, 1.6], ['Breathe out', 8, 1]],
  },
  calm: {
    name: 'Calm breathing',
    use: 'Simple and gentle. A longer out-breath relaxes the body.',
    phases: [['Breathe in', 4, 1.6], ['Breathe out', 6, 1]],
  },
};

let selected = new URLSearchParams(location.search).get('pattern');
if (!PATTERNS[selected]) selected = 'box';
let timer = null;
// Don't log the student out for inactivity while they are doing an exercise.
keepAwakeWhile(() => timer !== null);

const circle = $('#circle');

function renderPatterns() {
  $('#patterns').innerHTML = Object.entries(PATTERNS).map(([key, p]) => `
    <button type="button" class="card sound-card ${key === selected ? 'playing' : ''}" data-pattern="${key}" aria-pressed="${key === selected}">
      <strong>${p.name}</strong>
      <div class="small muted">${p.phases.map((ph) => ph[1]).join(' – ')} seconds</div>
      <div class="small">${p.use}</div>
    </button>`).join('');
}

function stop(message = 'Choose a pattern and press Start.') {
  clearInterval(timer);
  timer = null;
  circle.style.transitionDuration = '1s';
  circle.style.transform = 'scale(1)';
  $('#phase').textContent = 'Ready';
  $('#count').textContent = '';
  $('#progress').textContent = message;
  $('#startBtn').disabled = false;
  $('#stopBtn').disabled = true;
}

function start() {
  const { phases } = PATTERNS[selected];
  const rounds = Number($('#rounds').value);
  let round = 1;
  let phaseIndex = 0;
  let remaining = 0;

  const beginPhase = () => {
    const [label, secs, scale] = phases[phaseIndex];
    remaining = secs;
    $('#phase').textContent = label;
    $('#count').textContent = remaining;
    circle.style.transitionDuration = `${secs}s`;
    circle.style.transform = `scale(${scale})`;
    $('#progress').textContent = `Round ${round} of ${rounds}`;
  };

  $('#startBtn').disabled = true;
  $('#stopBtn').disabled = false;
  beginPhase();
  timer = setInterval(() => {
    remaining -= 1;
    if (remaining > 0) {
      $('#count').textContent = remaining;
      return;
    }
    phaseIndex += 1;
    if (phaseIndex >= phases.length) {
      phaseIndex = 0;
      round += 1;
      if (round > rounds) return stop('Well done. Notice how your body feels now. 🌿');
    }
    beginPhase();
  }, 1000);
}

$('#patterns').addEventListener('click', (e) => {
  const b = e.target.closest('[data-pattern]');
  if (!b) return;
  selected = b.dataset.pattern;
  if (timer) stop();
  renderPatterns();
});
$('#startBtn').addEventListener('click', start);
$('#stopBtn').addEventListener('click', () => stop());

renderPatterns();