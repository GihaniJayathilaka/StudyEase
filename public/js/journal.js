// Daily Journal: write, save, edit, search and delete private entries.
let editingId = null;

function resetEditor() {
  editingId = null;
  $('#title').value = '';
  $('#content').value = '';
  $('#editorTitle').textContent = 'New entry';
  $('#deleteBtn').classList.add('hidden');
  $('#analysis').classList.add('hidden');
  $('#crisisBox').classList.add('hidden');
}

function showAnalysis(a) {
  if (!a) return;
  const level = a.stressLevel ?? 0;
  const mood = a.sentiment > 0.2 ? 'mostly positive' : a.sentiment < -0.2 ? 'mostly difficult' : 'mixed';
  const box = $('#analysis');
  box.innerHTML = `
    <div class="banner info">
      <strong>What StudyEase noticed</strong>
      <p class="small">This entry feels ${mood}, with a stress level of about ${level} out of 10.
      ${a.academicStress ? 'It looks like your studies are adding pressure.' : ''}</p>
      <div class="chips">${(a.categories || []).map((c) => `<span class="pill accent">${pretty(c)}</span>`).join('')}</div>
      ${level >= 6 ? '<p class="small" style="margin-top: 0.5rem">That sounds like a lot. You could try <a href="/breathing">a breathing exercise</a> or <a href="/talk">talk it through</a>.</p>' : ''}
      ${a.academicStress ? '<p class="small">Breaking work into small tasks in the <a href="/planner">Study Planner</a> can make it feel lighter.</p>' : ''}
    </div>`;
  box.classList.remove('hidden');
}

function showCrisis(helplines) {
  const box = $('#crisisBox');
  box.innerHTML = `<strong>It sounds like you're going through something really painful.</strong>
    <p class="small">You don't have to deal with it alone. Please reach out to someone now:</p>
    ${helplines.map((h) => `<div class="small">${escapeHtml(h.name)}: <a href="tel:${h.number.replace(/\s/g, '')}">${escapeHtml(h.number)}</a></div>`).join('')}`;
  box.classList.remove('hidden');
}

async function loadEntries() {
  const q = $('#search').value.trim();
  try {
    const { journals } = await api.get(`/journals${q ? `?q=${encodeURIComponent(q)}` : ''}`);
    $('#entries').innerHTML = journals.map((j) => `
      <li>
        <a href="#" data-open="${j._id}"><strong>${escapeHtml(j.title)}</strong></a>
        <div class="small muted">${formatDateTime(j.createdAt)}${j.analysis?.academicStress ? ' · <span class="pill accent">Study stress</span>' : ''}</div>
        <div class="small">${escapeHtml(j.preview)}${j.content.length > 160 ? '…' : ''}</div>
      </li>`).join('') || `<li class="empty">${q ? 'No entries match your search.' : 'No entries yet. Write your first one!'}</li>`;
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function openEntry(id) {
  try {
    const { journal } = await api.get(`/journals/${id}`);
    editingId = journal._id;
    $('#title').value = journal.title;
    $('#content').value = journal.content;
    $('#editorTitle').textContent = 'Edit entry';
    $('#deleteBtn').classList.remove('hidden');
    $('#crisisBox').classList.add('hidden');
    showAnalysis(journal.analysis);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (err) {
    toast(err.message, 'error');
  }
}

$('#journalForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const body = { title: $('#title').value.trim(), content: $('#content').value };
  if (!body.content.trim()) return toast('Write something first', 'error');

  $('#saveBtn').disabled = true;
  try {
    const res = editingId ? await api.put(`/journals/${editingId}`, body) : await api.post('/journals', body);
    editingId = res.journal._id;
    $('#editorTitle').textContent = 'Edit entry';
    $('#deleteBtn').classList.remove('hidden');
    toast('Entry saved');
    showAnalysis(res.journal.analysis);
    if (res.crisis) showCrisis(res.helplines);
    loadEntries();
  } catch (err) {
    toast(err.message, 'error');
  } finally {
    $('#saveBtn').disabled = false;
  }
});

$('#deleteBtn').addEventListener('click', async () => {
  if (!editingId || !confirm('Delete this entry? This cannot be undone.')) return;
  await api.del(`/journals/${editingId}`);
  toast('Entry deleted');
  resetEditor();
  loadEntries();
});

$('#entries').addEventListener('click', (e) => {
  const link = e.target.closest('[data-open]');
  if (!link) return;
  e.preventDefault();
  openEntry(link.dataset.open);
});

$('#prompts').addEventListener('click', (e) => {
  const chip = e.target.closest('[data-prompt]');
  if (!chip) return;
  const area = $('#content');
  area.value = area.value ? `${area.value}\n\n${chip.dataset.prompt}` : chip.dataset.prompt;
  area.focus();
});

let searchTimer;
$('#search').addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(loadEntries, 300);
});
$('#newEntry').addEventListener('click', resetEditor);

// Opened from a recommendation like "Write down three good things".
if (new URLSearchParams(location.search).get('prompt') === 'gratitude') {
  $('#title').value = 'Three good things';
  $('#content').value = 'Three good things that happened today:\n1.\n2.\n3.';
}

loadEntries();