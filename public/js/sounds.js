// Relaxation Sounds generated with the Web Audio API (no audio files needed).
let audio = null;
const playing = {};
const volumes = {}; // remembers each slider position
// Don't log the student out for inactivity while relaxation sounds are playing.
keepAwakeWhile(() => Object.keys(playing).length > 0);

const SOUNDS = {
  rain: { name: 'Rain', desc: 'Steady, soft rainfall. Good for relaxing and sleep.', build: buildRain },
  waves: { name: 'Ocean waves', desc: 'Slow waves rolling in and out. Breathe along with them.', build: buildWaves },
  focus: { name: 'Focus (brown noise)', desc: 'A deep, even sound that blocks distractions while you study.', build: buildBrown },
  hum: { name: 'Calm tone', desc: 'A gentle, warm hum for meditation or winding down.', build: buildHum },
};

function getAudio() {
  if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
  if (audio.state === 'suspended') audio.resume();
  return audio;
}

// Creates a looping noise source. "pink" and "brown" noise are softer than white noise.
function noise(type) {
  const ctx = getAudio();
  const length = ctx.sampleRate * 4;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  let b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    if (type === 'brown') {
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.5;
    } else if (type === 'pink') {
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.2;
    } else {
      data[i] = white;
    }
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  return src;
}

function filter(type, frequency, Q = 0.7) {
  const f = getAudio().createBiquadFilter();
  f.type = type;
  f.frequency.value = frequency;
  f.Q.value = Q;
  return f;
}

function buildRain(out) {
  const src = noise('pink');
  src.connect(filter('highpass', 500)).connect(filter('lowpass', 7000)).connect(out);
  src.start();
  return [src];
}

function buildWaves(out) {
  const ctx = getAudio();
  const src = noise('brown');
  const swell = ctx.createGain();
  swell.gain.value = 0.5;
  // A slow oscillator moves the volume up and down like waves (one wave every ~9 seconds).
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.11;
  const depth = ctx.createGain();
  depth.gain.value = 0.45;
  lfo.connect(depth).connect(swell.gain);
  src.connect(filter('lowpass', 900)).connect(swell).connect(out);
  src.start();
  lfo.start();
  return [src, lfo];
}

function buildBrown(out) {
  const src = noise('brown');
  src.connect(filter('lowpass', 500)).connect(out);
  src.start();
  return [src];
}

function buildHum(out) {
  const ctx = getAudio();
  const g = ctx.createGain();
  g.gain.value = 0.12;
  const nodes = [196, 293.66, 392].map((freq, i) => {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    osc.detune.value = i * 3;
    osc.connect(g);
    osc.start();
    return osc;
  });
  g.connect(out);
  return nodes;
}

function play(key, volume) {
  const ctx = getAudio();
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, ctx.currentTime);
  gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + 1.5); // fade in
  gain.connect(ctx.destination);
  playing[key] = { gain, nodes: SOUNDS[key].build(gain) };
}

function stop(key) {
  const p = playing[key];
  if (!p) return;
  const ctx = getAudio();
  p.gain.gain.cancelScheduledValues(ctx.currentTime);
  p.gain.gain.setValueAtTime(p.gain.gain.value, ctx.currentTime);
  p.gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 1); // fade out
  setTimeout(() => p.nodes.forEach((n) => n.stop()), 1100);
  delete playing[key];
}

function render() {
  $('#soundGrid').innerHTML = Object.entries(SOUNDS).map(([key, s]) => `
    <div class="card sound-card ${playing[key] ? 'playing' : ''}" data-card="${key}">
      <div class="card-head"><h2>${s.name}</h2><span class="state">${playing[key] ? 'Playing' : ''}</span></div>
      <p class="muted small">${s.desc}</p>
      <div class="row">
        <button class="btn ${playing[key] ? 'secondary' : ''}" type="button" data-toggle="${key}" style="flex: 0 0 auto">${playing[key] ? 'Pause' : 'Play'}</button>
        <label class="sr-only" for="vol-${key}">${s.name} volume</label>
        <input type="range" id="vol-${key}" data-volume="${key}" min="0" max="1" step="0.05" value="${volumes[key] ?? 0.6}" />
      </div>
    </div>`).join('');
}

$('#soundGrid').addEventListener('click', (e) => {
  const key = e.target.closest('[data-toggle]')?.dataset.toggle;
  if (!key) return;
  if (playing[key]) stop(key);
  else play(key, Number($(`#vol-${key}`).value));
  render();
});

$('#soundGrid').addEventListener('input', (e) => {
  const key = e.target.dataset.volume;
  if (key) volumes[key] = Number(e.target.value);
  if (key && playing[key]) playing[key].gain.gain.setTargetAtTime(Number(e.target.value), getAudio().currentTime, 0.1);
});

function stopAll() {
  Object.keys(playing).forEach(stop);
  render();
}
$('#stopAll').addEventListener('click', stopAll);

let sleepTimer = null;
$('#timer').addEventListener('change', (e) => {
  clearTimeout(sleepTimer);
  const minutes = Number(e.target.value);
  $('#timerState').textContent = minutes ? `${minutes} min` : 'Off';
  if (minutes) {
    sleepTimer = setTimeout(() => {
      stopAll();
      $('#timer').value = '0';
      $('#timerState').textContent = 'Off';
    }, minutes * 60000);
  }
});

render();

// Opened from a recommendation (e.g. /sounds?sound=rain): highlight that sound.
const wanted = new URLSearchParams(location.search).get('sound');
if (SOUNDS[wanted]) $(`[data-card="${wanted}"]`).scrollIntoView({ block: 'center' });