// My Profile: details are shown read-only; Edit / Change / Delete buttons open the matching form.
let profile = null;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function initials(name) {
  return String(name || '?').trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || '?';
}

const longDate = (value) => formatDate(value, { day: 'numeric', month: 'long', year: 'numeric' });

// ---------- Showing the profile ----------
function renderProfile(user) {
  $('#avatar').textContent = initials(user.name);
  $('#summaryName').textContent = user.name;
  $('#summaryEmail').textContent = user.email;
  const uni = $('#summaryUniversity');
  uni.textContent = user.university || '';
  uni.hidden = !user.university;
  $('#summarySince').textContent = user.createdAt ? `Member since ${formatDate(user.createdAt, { month: 'long', year: 'numeric' })}` : '';

  $('#viewName').textContent = user.name;
  $('#viewEmail').textContent = user.email;
  const viewUni = $('#viewUniversity');
  viewUni.textContent = user.university || 'Not added';
  viewUni.classList.toggle('muted', !user.university);
  $('#viewSince').textContent = user.createdAt ? longDate(user.createdAt) : '–';
  $('#viewPasswordChanged').textContent = user.passwordChangedAt
    ? longDate(user.passwordChangedAt)
    : 'Not changed since you joined';
}

// Keep the user saved in the browser in sync, so the rest of the app shows the new name.
function rememberUser(user, token = Session.token) {
  Session.save(token, user);
  profile = user;
  renderProfile(user);
  refreshUserChip();
}

async function loadProfile() {
  try {
    const { user } = await api.get('/auth/me');
    rememberUser(user);
  } catch (err) {
    toast(err.message || 'Unable to load your profile.', 'error');
  }
}

// ---------- Switching between view and edit ----------
// Each section has a view (read-only), a form and the button that opens the form.
const SECTIONS = {
  details: { view: '#detailsView', form: '#detailsForm', button: '#editDetails', focus: '#name' },
  password: { view: '#passwordView', form: '#passwordForm', button: '#editPassword', focus: '#currentPassword' },
  delete: { view: null, form: '#deleteForm', button: '#showDelete', focus: '#deletePassword' },
};

function setEditing(name, editing) {
  const s = SECTIONS[name];
  if (s.view) $(s.view).classList.toggle('hidden', editing);
  $(s.form).classList.toggle('hidden', !editing);
  $(s.button).classList.toggle('hidden', editing);
  $(s.button).setAttribute('aria-expanded', String(editing));
  // The "Edit profile" button in the summary card opens the same form, so hide it while editing.
  if (name === 'details') $('#summaryEdit').classList.toggle('hidden', editing);
  if (editing) {
    $(s.focus).focus();
  } else {
    $(s.form).reset();
    $(s.button).focus();
  }
}

function startEditingDetails() {
  if (!profile) return;
  $('#name').value = profile.name || '';
  $('#email').value = profile.email || '';
  $('#university').value = profile.university || '';
  $('#emailPassword').value = '';
  $('#emailPasswordField').classList.add('hidden');
  setEditing('details', true);
}

$('#editDetails').addEventListener('click', startEditingDetails);
$('#summaryEdit').addEventListener('click', () => {
  startEditingDetails();
  $('#detailsCard').scrollIntoView({ behavior: 'smooth', block: 'center' });
});
$('#cancelDetails').addEventListener('click', () => setEditing('details', false));

$('#editPassword').addEventListener('click', () => setEditing('password', true));
$('#cancelPassword').addEventListener('click', () => setEditing('password', false));

$('#showDelete').addEventListener('click', () => setEditing('delete', true));
$('#cancelDelete').addEventListener('click', () => setEditing('delete', false));

// Escape closes whichever form is open.
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || document.querySelector('.app-confirm-overlay')) return;
  for (const [name, s] of Object.entries(SECTIONS)) {
    if (!$(s.form).classList.contains('hidden') && $(s.form).contains(document.activeElement)) setEditing(name, false);
  }
});

// Show the "current password" box only when the email is being changed.
$('#email').addEventListener('input', () => {
  const changed = profile && $('#email').value.trim().toLowerCase() !== profile.email;
  $('#emailPasswordField').classList.toggle('hidden', !changed);
});

// ---------- Save personal details ----------
$('#detailsForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!profile) return;

  const name = $('#name').value.trim();
  const email = $('#email').value.trim().toLowerCase();
  const university = $('#university').value.trim();
  const emailChanged = email !== profile.email;

  if (!name) { $('#name').focus(); return toast('Please enter your name.', 'warning'); }
  if (!email) { $('#email').focus(); return toast('Please enter your email address.', 'warning'); }
  if (!EMAIL_PATTERN.test(email)) { $('#email').focus(); return toast('Please enter a valid email address.', 'warning'); }
  if (emailChanged && !$('#emailPassword').value) {
    $('#emailPassword').focus();
    return toast('Please enter your current password to change your email.', 'warning');
  }
  if (name === profile.name && !emailChanged && university === (profile.university || '')) {
    setEditing('details', false);
    return toast('Nothing changed, so there was nothing to save.', 'info');
  }

  const button = $('#saveDetails');
  button.disabled = true;
  button.textContent = 'Saving...';
  try {
    const body = { name, email, university };
    if (emailChanged) body.currentPassword = $('#emailPassword').value;
    const { user } = await api.put('/auth/me', body);
    rememberUser(user);
    setEditing('details', false);
    toast('Your profile has been updated successfully!');
  } catch (err) {
    toast(err.message || 'Unable to update your profile. Please try again.', 'error');
  } finally {
    button.disabled = false;
    button.textContent = 'Save changes';
  }
});

// ---------- Change password ----------
$('#passwordForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const currentPassword = $('#currentPassword').value;
  const newPassword = $('#newPassword').value;
  const confirmPassword = $('#confirmPassword').value;

  let problem = null;
  if (!currentPassword) problem = ['#currentPassword', 'Please enter your current password.'];
  else if (!newPassword) problem = ['#newPassword', 'Please enter a new password.'];
  else if (newPassword.length < 8) problem = ['#newPassword', 'Your new password must be at least 8 characters long.'];
  else if (!(/[A-Za-z]/.test(newPassword) && /\d/.test(newPassword))) problem = ['#newPassword', 'Your new password must contain both letters and numbers.'];
  else if (newPassword === currentPassword) problem = ['#newPassword', 'Your new password must be different from the current one.'];
  else if (!confirmPassword) problem = ['#confirmPassword', 'Please type your new password again to confirm it.'];
  else if (newPassword !== confirmPassword) problem = ['#confirmPassword', 'The new passwords do not match.'];
  if (problem) {
    $(problem[0]).focus();
    return toast(problem[1], 'warning');
  }

  const button = $('#savePassword');
  button.disabled = true;
  button.textContent = 'Saving...';
  try {
    // The server returns a new login token, because older ones stop working after a password change.
    const { token, user } = await api.put('/auth/me/password', { currentPassword, newPassword });
    rememberUser(user, token);
    setEditing('password', false);
    toast('Your password has been changed. Other devices have been logged out.');
  } catch (err) {
    toast(err.message || 'Unable to change your password. Please try again.', 'error');
  } finally {
    button.disabled = false;
    button.textContent = 'Save new password';
  }
});

// Send a reset link to the account email (for students who forgot their current password).
$('#forgotLink').addEventListener('click', async (e) => {
  e.preventDefault();
  if (!profile) return;
  const confirmed = await confirmDialog({
    title: 'Send a reset link?',
    message: `We'll email a password reset link to ${profile.email}.`,
    confirmText: 'Send link',
    icon: '✉',
    danger: false,
  });
  if (!confirmed) return;
  try {
    await api.post('/auth/forgot-password', { email: profile.email });
    toast(`Reset link sent to ${profile.email}. Please check your inbox.`);
  } catch (err) {
    toast(err.message || 'Unable to send the reset link. Please try again.', 'error');
  }
});

// ---------- Delete account ----------
$('#deleteForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const password = $('#deletePassword').value;
  if (!password) {
    $('#deletePassword').focus();
    return toast('Please enter your password to delete your account.', 'warning');
  }

  const confirmed = await confirmDialog({
    title: 'Delete your account?',
    message: 'All your check-ins, journal entries, tasks and chats will be permanently deleted. This cannot be undone.',
    confirmText: 'Yes, delete everything',
    cancelText: 'Keep my account',
  });
  if (!confirmed) return;

  const button = $('#deleteAccount');
  button.disabled = true;
  button.textContent = 'Deleting...';
  try {
    await api.del('/auth/me', { password });
    Session.clear();
    toast('Your account has been deleted. Take care of yourself.');
    setTimeout(() => window.location.replace('/'), 1500);
  } catch (err) {
    toast(err.message || 'Unable to delete your account. Please try again.', 'error');
    button.disabled = false;
    button.textContent = 'Delete my account';
  }
});

loadProfile();
