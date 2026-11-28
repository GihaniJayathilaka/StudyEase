// Mood and Stress History charts.
const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
let trendChart;
let topicChart;

function setupChartDefaults() {
  Chart.defaults.font.family = css('--font-body');
  Chart.defaults.color = css('--muted');
  Chart.defaults.borderColor = css('--line');
}

async function loadHistory() {
  const days = $('#range').value;
  try {
    const data = await api.get(`/moods/history?days=${days}`);
    const s = data.summary;
    $('#sCheckins').textContent = s.checkIns;
    $('#sMood').textContent = s.averageMood ?? '–';
    $('#sStress').textContent = s.averageStress ?? '–';
    $('#sAcademic').textContent = s.academicStressSignals;

    drawTrend(data.points);
    drawTopics(data.categoryCounts);
    showEmotions(data.emotionCounts, s);
  } catch (err) {
    toast(err.message, 'error');
  }
}

function drawTrend(points) {
  $('#noData').classList.toggle('hidden', points.length > 0);
  const labels = points.map((p) => formatDate(`${p.day}T12:00`, { day: 'numeric', month: 'short' }));
  trendChart?.destroy();
  trendChart = new Chart($('#trendChart'), {
    type: 'line',
    data: {
      labels,
      datasets: [
        { label: 'Mood (1–5)', data: points.map((p) => p.mood), borderColor: css('--primary'), backgroundColor: css('--primary'), yAxisID: 'mood', tension: 0.35, spanGaps: true, pointRadius: 3 },
        { label: 'Stress (0–10)', data: points.map((p) => p.stress), borderColor: css('--accent'), backgroundColor: css('--accent'), yAxisID: 'stress', tension: 0.35, spanGaps: true, pointRadius: 3, borderDash: [5, 4] },
      ],
    },
    options: {
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: { legend: { position: 'bottom' } },
      scales: {
        mood: { position: 'left', min: 1, max: 5, ticks: { stepSize: 1 }, title: { display: true, text: 'Mood' } },
        stress: { position: 'right', min: 0, max: 10, grid: { drawOnChartArea: false }, title: { display: true, text: 'Stress' } },
      },
    },
  });
}

function drawTopics(counts) {
  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 8);
  topicChart?.destroy();
  topicChart = new Chart($('#topicChart'), {
    type: 'bar',
    data: {
      labels: entries.map(([k]) => pretty(k)),
      datasets: [{ label: 'Times mentioned', data: entries.map(([, v]) => v), backgroundColor: css('--calm'), borderRadius: 6 }],
    },
    options: {
      indexAxis: 'y',
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: { x: { beginAtZero: true, ticks: { precision: 0 } } },
    },
  });
}

function showEmotions(counts, summary) {
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  $('#emotionList').innerHTML = sorted.map(([e, n]) => `
    <li class="task"><span class="grow title">${pretty(e)}</span><span class="pill">${Math.round((n / total) * 100)}%</span></li>`).join('')
    || '<li class="empty">No check-ins in this period.</li>';

  let insight = '';
  if (summary.averageStress >= 6) insight = 'Your stress has been high in this period. Regular breathing breaks and talking to someone you trust can help.';
  else if (summary.averageMood && summary.averageMood >= 4) insight = "You've mostly been feeling good. Notice what's helping and keep doing it.";
  else if (total) insight = 'Keep checking in. Patterns become clearer after a few weeks.';
  $('#insight').textContent = insight;
}

setupChartDefaults();
$('#range').addEventListener('change', loadHistory);
loadHistory();