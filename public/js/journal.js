
// Daily Journal: write, save, edit, search and delete private entries.

let editingId = null;

// ========================================
// CUSTOM DELETE CONFIRMATION MODAL
// ========================================

function confirmJournalDelete() {
  return new Promise((resolve) => {
    let modal = document.getElementById('journalDeleteModal');

    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'journalDeleteModal';
      modal.className = 'journal-confirm-overlay';

      modal.innerHTML = `
        <div class="journal-confirm-box"
             role="dialog"
             aria-modal="true"
             aria-labelledby="journalDeleteTitle">

          <div class="journal-confirm-icon">!</div>

          <h3 id="journalDeleteTitle">Delete journal entry?</h3>

          <p>
            Are you sure you want to delete this journal entry?
            This action cannot be undone.
          </p>

          <div class="journal-confirm-actions">
            <button type="button"
                    class="journal-cancel-btn"
                    id="cancelJournalDelete">
              Cancel
            </button>

            <button type="button"
                    class="journal-delete-btn"
                    id="confirmJournalDelete">
              Yes, delete
            </button>
          </div>
        </div>
      `;

      document.body.appendChild(modal);
    }

    const cancel = modal.querySelector('#cancelJournalDelete');
    const confirm = modal.querySelector('#confirmJournalDelete');

    modal.classList.add('active');

    const finish = (result) => {
      modal.classList.remove('active');

      cancel.removeEventListener('click', onCancel);
      confirm.removeEventListener('click', onConfirm);
      modal.removeEventListener('click', onOutside);
      document.removeEventListener('keydown', onEscape);

      resolve(result);
    };

    const onCancel = () => finish(false);
    const onConfirm = () => finish(true);

    const onOutside = (e) => {
      if (e.target === modal) finish(false);
    };

    const onEscape = (e) => {
      if (e.key === 'Escape') finish(false);
    };

    cancel.addEventListener('click', onCancel);
    confirm.addEventListener('click', onConfirm);
    modal.addEventListener('click', onOutside);
    document.addEventListener('keydown', onEscape);
  });
}

// ========================================
// RESET JOURNAL EDITOR
// ========================================

function resetEditor() {
  editingId = null;

  $('#title').value = '';
  $('#content').value = '';

  $('#editorTitle').textContent = 'New entry';

  $('#deleteBtn').classList.add('hidden');
  $('#analysis').classList.add('hidden');
  $('#crisisBox').classList.add('hidden');
}

// ========================================
// DISPLAY AI JOURNAL ANALYSIS
// ========================================

function showAnalysis(a) {
  if (!a) return;

  const level = a.stressLevel ?? 0;

  const mood =
    a.sentiment > 0.2
      ? 'mostly positive'
      : a.sentiment < -0.2
        ? 'mostly difficult'
        : 'mixed';

  const box = $('#analysis');

  box.innerHTML = `
    <div class="banner info">
      <strong>What StudyEase noticed</strong>

      <p class="small">
        This entry feels ${mood}, with a stress level of about
        ${level} out of 10.
        ${a.academicStress
          ? 'It looks like your studies are adding pressure.'
          : ''}
      </p>

      <div class="chips">
        ${(a.categories || [])
          .map((c) => `<span class="pill accent">${pretty(c)}</span>`)
          .join('')}
      </div>

      ${level >= 6
        ? `<p class="small" style="margin-top: 0.5rem">
            That sounds like a lot. You could try
            <a href="/breathing">a breathing exercise</a> or
            <a href="/talk">talk it through</a>.
          </p>`
        : ''}

      ${a.academicStress
        ? `<p class="small">
            Breaking work into small tasks in the
            <a href="/planner">Study Planner</a> can make it feel lighter.
          </p>`
        : ''}
    </div>
  `;

  box.classList.remove('hidden');
}

// ========================================
// DISPLAY CRISIS SUPPORT INFORMATION
// ========================================

function showCrisis(helplines) {
  const box = $('#crisisBox');

  box.innerHTML = `
    <strong>It sounds like you're going through something really painful.</strong>

    <p class="small">
      You don't have to deal with it alone.
      Please reach out to someone now:
    </p>

    ${helplines.map((h) => `
      <div class="small">
        ${escapeHtml(h.name)}:
        <a href="tel:${h.number.replace(/\s/g, '')}">
          ${escapeHtml(h.number)}
        </a>
      </div>
    `).join('')}
  `;

  box.classList.remove('hidden');
}

// ========================================
// LOAD JOURNAL ENTRIES
// ========================================

async function loadEntries() {
  const q = $('#search').value.trim();

  try {
    const { journals } = await api.get(
      `/journals${q ? `?q=${encodeURIComponent(q)}` : ''}`
    );

    $('#entries').innerHTML = journals.map((j) => `
      <li>
        <a href="#" data-open="${j._id}">
          <strong>${escapeHtml(j.title)}</strong>
        </a>

        <div class="small muted">
          ${formatDateTime(j.createdAt)}
          ${j.analysis?.academicStress
            ? ' · <span class="pill accent">Study stress</span>'
            : ''}
        </div>

        <div class="small">
          ${escapeHtml(j.preview)}${j.content.length > 160 ? '…' : ''}
        </div>
      </li>
    `).join('') || `
      <li class="empty">
        ${q
          ? 'No entries match your search.'
          : 'No entries yet. Write your first one!'}
      </li>
    `;

  } catch (err) {
    toast(err.message || 'Unable to load journal entries.', 'error');
  }
}

// ========================================
// OPEN JOURNAL ENTRY FOR EDITING
// ========================================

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

    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });

  } catch (err) {
    toast(err.message || 'Unable to open this journal entry.', 'error');
  }
}

// ========================================
// SAVE OR UPDATE JOURNAL ENTRY
// ========================================


$('#journalForm').addEventListener('submit', async (e) => {
  e.preventDefault();

  const body = {
    title: $('#title').value.trim(),
    content: $('#content').value
  };

  if (!body.content.trim()) {
    return toast('Please write something before saving.', 'error');
  }

  const wasEditing = Boolean(editingId);
  const saveButton = $('#saveBtn');

  saveButton.disabled = true;
  saveButton.textContent = wasEditing ? 'Updating...' : 'Saving...';

  try {
    let res;

    if (wasEditing) {
      // Update existing journal entry
      res = await api.put(`/journals/${editingId}`, body);

      toast('Journal entry updated successfully!');

      // Keep the entry open in edit mode
      showAnalysis(res.journal.analysis);

      if (res.crisis) {
        showCrisis(res.helplines);
      }

    } else {
      // Create a new journal entry
      res = await api.post('/journals', body);

      toast('New journal entry saved successfully!');

      // Clear the form and return to New entry mode
      resetEditor();
    }

    await loadEntries();

  } catch (err) {
    toast(
      err.message || 'Unable to save your journal entry. Please try again.',
      'error'
    );

  } finally {
    saveButton.disabled = false;
    saveButton.textContent = 'Save entry';
  }
});


// ========================================
// DELETE JOURNAL ENTRY
// ========================================

$('#deleteBtn').addEventListener('click', async () => {
  if (!editingId) return;

  const confirmed = await confirmJournalDelete();

  if (!confirmed) return;

  const deleteButton = $('#deleteBtn');

  deleteButton.disabled = true;
  deleteButton.textContent = 'Deleting...';

  try {
    await api.del(`/journals/${editingId}`);

    toast('Journal entry deleted successfully!');

    resetEditor();

    await loadEntries();

  } catch (err) {
    toast(
      err.message || 'Unable to delete this journal entry. Please try again.',
      'error'
    );

  } finally {
    deleteButton.disabled = false;
    deleteButton.textContent = 'Delete';
  }
});

// ========================================
// OPEN ENTRY FROM JOURNAL LIST
// ========================================

$('#entries').addEventListener('click', (e) => {
  const link = e.target.closest('[data-open]');

  if (!link) return;

  e.preventDefault();

  openEntry(link.dataset.open);
});

// ========================================
// JOURNAL WRITING PROMPTS
// ========================================

$('#prompts').addEventListener('click', (e) => {
  const chip = e.target.closest('[data-prompt]');

  if (!chip) return;

  const area = $('#content');

  area.value = area.value
    ? `${area.value}\n\n${chip.dataset.prompt}`
    : chip.dataset.prompt;

  area.focus();
});

// ========================================
// SEARCH JOURNAL ENTRIES
// ========================================

let searchTimer;

$('#search').addEventListener('input', () => {
  clearTimeout(searchTimer);

  searchTimer = setTimeout(loadEntries, 300);
});

// ========================================
// CREATE NEW JOURNAL ENTRY
// ========================================

$('#newEntry').addEventListener('click', resetEditor);

// ========================================
// GRATITUDE PROMPT
// ========================================

if (new URLSearchParams(location.search).get('prompt') === 'gratitude') {
  $('#title').value = 'Three good things';

  $('#content').value =
    'Three good things that happened today:\n1.\n2.\n3.';
}

// ========================================
// INITIAL LOAD
// ========================================

loadEntries();
