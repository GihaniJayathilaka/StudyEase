// My Profile: view and edit personal details, change password, delete account.
let profile = null;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function initials(name) {
  return String(name || '?').trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || '?';
}

function renderSummary(user) {
  $('#avatar').textContent = initials(user.name);
  $('#summaryName').textContent = user.name;
  $('#summaryEmail').textContent = user.email;
  const uni = $('#summaryUniversity');
  uni.textContent = user.university || '';
  uni.hidden = !user.university;
  $('#summarySince').textContent = user.createdAt ? `Member since ${formatDate(user.createdAt, { month: 'long', year: 'numeric' })}` : '';
}

function fillDetails(user) {
  $('#name').value = user.name || '';
  $('#email').value = user.email || '';
  $('#university').value = user.university || '';
  $('#emailPassword').value = '';
  $('#emailPasswordField').classList.add('hidden');
}

// Keep the user saved in the browser in sync, so the rest of the app shows the new name.
function rememberUser(user, token = Session.token) {
  Session.save(token, user);
  profile = user;
  renderSummary(user);
  refreshUserChip();
}

async function loadProfile() {
  try {
    const { user } = await api.get('/auth/me');
    rememberUser(user);
    fillDetails(user);
  } catch (err) {
    toast(err.message || 'Unable to load your profile.', 'error');
  }
}

// Show the "current password" box only when the email is being changed.
$('#email').addEventListener('input', () => {
  const changed = profile && $('#email').value.trim().toLowerCase() !== profile.email;
  $('#emailPasswordField').classList.toggle('hidden', !changed);
});

$('#resetDetails').addEventListener('click', () => {
  if (!profile) return;
  fillDetails(profile);
  toast('Your changes were undone.', 'info');
});

// ---------- Personal details ----------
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
    return toast('There are no changes to save.', 'info');
  }

  const button = $('#saveDetails');
  button.disabled = true;
  button.textContent = 'Saving...';
  try {
    const body = { name, email, university };
    if (emailChanged) body.currentPassword = $('#emailPassword').value;
    const { user } = await api.put('/auth/me', body);
    rememberUser(user);
    fillDetails(user);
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
  button.textContent = 'Changing...';
  try {
    // The server returns a new login token, because older ones stop working after a password change.
    const { token, user } = await api.put('/auth/me/password', { currentPassword, newPassword });
    rememberUser(user, token);
    $('#passwordForm').reset();
    toast('Your password has been changed. Other devices have been logged out.');
  } catch (err) {
    toast(err.message || 'Unable to change your password. Please try again.', 'error');
  } finally {
    button.disabled = false;
    button.textContent = 'Change password';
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
