// Study Planner and Academic Reminders.
let tasks = [];
let editingId = null;

const toLocalInput = (d) => {
  const date = new Date(d);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
};

// Default due time: tomorrow at 9 am.
function defaultDue() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(9, 0, 0, 0);
  return toLocalInput(d);
}
$('#dueDate').value = defaultDue();

function resetForm() {
  editingId = null;
  $('#taskForm').reset();
  $('#dueDate').value = defaultDue();
  $('#formTitle').textContent = 'Add a task';
  $('#saveTask').textContent = 'Add task';
  $('#cancelEdit').classList.add('hidden');
}

async function loadTasks() {
  const filter = $('#filter').value;
  try {
    ({ tasks } = await api.get(`/tasks${filter === 'all' ? '' : `?status=${filter}`}`));
    $('#tasks').innerHTML = tasks.map((t) => {
      const due = dueLabel(t.dueDate);
      return `
      <li class="task ${t.done ? 'done' : ''}">
        <input type="checkbox" data-toggle="${t._id}" ${t.done ? 'checked' : ''} aria-label="Mark ${escapeHtml(t.title)} as done" />
        <div class="grow">
          <span class="title">${escapeHtml(t.title)}</span>
          <div class="small muted">${pretty(t.type)}${t.subject ? ' · ' + escapeHtml(t.subject) : ''} · ${formatDateTime(t.dueDate)}</div>
        </div>
        ${t.priority === 'high' ? '<span class="pill danger">High</span>' : ''}
        ${t.done ? '<span class="pill ok">Done</span>' : `<span class="pill ${due.cls}">${due.text}</span>`}
        ${t.done ? '' : `<button class="btn small ghost" data-edit="${t._id}" type="button">Edit</button>`}
        <button class="btn small ghost" data-delete="${t._id}" type="button">Delete</button>
      </li>`;
    }).join('') || `<li class="empty">${filter === 'done' ? 'Nothing completed yet.' : 'No tasks. Add your exams and assignments to stay on top of them.'}</li>`;
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function loadReminders() {
  try {
    const { reminders } = await api.get('/tasks/reminders');
    const box = $('#reminderBox');
    if (!reminders.length) return box.classList.add('hidden');
    box.innerHTML = `<strong>Coming up soon</strong><br>` +
      reminders.map((r) => `${r.overdue ? '⚠️' : '⏰'} ${escapeHtml(r.title)} <span class="muted">(${r.when})</span>`).join('<br>');
    box.classList.remove('hidden');
  } catch { /* reminders are optional */ }
}

$('#taskForm').addEventListener('submit', async (e) => {
  e.preventDefault();

  const title = $('#title').value.trim();
  const due = new Date($('#dueDate').value);

  if (!title) {
    $('#title').focus();
    return toast('Please add what you need to do before saving the task.', 'warning');
  }
  if (!$('#dueDate').value || Number.isNaN(due.getTime())) {
    $('#dueDate').focus();
    return toast('Please choose a due date and time for this task.', 'warning');
  }

  const body = {
    title,
    type: $('#type').value,
    priority: $('#priority').value,
    subject: $('#subject').value.trim(),
    dueDate: due.toISOString(),
  };

  const wasEditing = Boolean(editingId);
  const saveButton = $('#saveTask');
  saveButton.disabled = true;
  saveButton.textContent = wasEditing ? 'Saving...' : 'Adding...';

  try {
    if (wasEditing) await api.put(`/tasks/${editingId}`, body);
    else await api.post('/tasks', body);
    toast(wasEditing ? 'Task updated successfully!' : 'Task added successfully!');
    resetForm();
    loadTasks();
    loadReminders();
  } catch (err) {
    toast(err.message || 'Unable to save this task. Please try again.', 'error');
    saveButton.textContent = wasEditing ? 'Save changes' : 'Add task';
  } finally {
    saveButton.disabled = false;
  }
});

$('#tasks').addEventListener('click', async (e) => {
  const toggle = e.target.closest('[data-toggle]');
  const edit = e.target.closest('[data-edit]');
  const del = e.target.closest('[data-delete]');
  if (toggle) {
    try {
      await api.put(`/tasks/${toggle.dataset.toggle}`, { done: toggle.checked });
      toast(toggle.checked ? 'Nice work! One less thing to worry about.' : 'Task moved back to your to-do list.');
      // A finished task can't be edited, so close the form if it was open for this task.
      if (toggle.checked && editingId === toggle.dataset.toggle) resetForm();
    } catch (err) {
      toast(err.message || 'Unable to update this task. Please try again.', 'error');
    }
    loadTasks();
    loadReminders();
  } else if (edit) {
    const t = tasks.find((x) => x._id === edit.dataset.edit);
    if (!t) return;
    if (t.done) return toast('Completed tasks can’t be edited. Untick it first to make changes.', 'warning');
    editingId = t._id;
    $('#title').value = t.title;
    $('#type').value = t.type;
    $('#priority').value = t.priority;
    $('#subject').value = t.subject || '';
    $('#dueDate').value = toLocalInput(t.dueDate);
    $('#formTitle').textContent = 'Edit task';
    $('#saveTask').textContent = 'Save changes';
    $('#cancelEdit').classList.remove('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } else if (del) {
    const task = tasks.find((x) => x._id === del.dataset.delete);
    const confirmed = await confirmDialog({
      title: 'Delete task?',
      message: `Are you sure you want to delete "${task?.title || 'this task'}"? This action cannot be undone.`,
      confirmText: 'Yes, delete',
    });
    if (!confirmed) return;

    del.disabled = true;
    del.textContent = 'Deleting...';
    try {
      await api.del(`/tasks/${del.dataset.delete}`);
      toast('Task deleted successfully!');
      if (editingId === del.dataset.delete) resetForm();
      loadTasks();
      loadReminders();
    } catch (err) {
      toast(err.message || 'Unable to delete this task. Please try again.', 'error');
      del.disabled = false;
      del.textContent = 'Delete';
    }
  }
});

$('#cancelEdit').addEventListener('click', resetForm);
$('#filter').addEventListener('change', loadTasks);

// Browser notifications for reminders (shown when StudyEase is opened).
const notifyBtn = $('#notifyBtn');
if (!('Notification' in window) || Notification.permission === 'granted') notifyBtn.classList.add('hidden');
notifyBtn.addEventListener('click', async () => {
  const result = await Notification.requestPermission();
  if (result === 'granted') {
    toast('Browser reminders turned on.');
    notifyBtn.classList.add('hidden');
    sessionStorage.removeItem('studyease_reminded');
    checkReminders();
  } else {
    toast('Reminders are blocked. You can allow notifications in your browser settings.', 'warning');
  }
});

loadTasks();
loadReminders();