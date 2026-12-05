// Forgot password (request a reset email) and reset password (choose a new one from the emailed link).
const form = $('#recoveryForm');
const mode = form.dataset.mode;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function setBusy(busy, text) {
  const button = form.querySelector('button[type="submit"]');
  button.disabled = busy;
  if (text) button.textContent = text;
}

// ---------- Forgot password ----------
if (mode === 'forgot') {
  // If the user typed their email on the login page, start with it filled in.
  const preset = new URLSearchParams(location.search).get('email');
  if (preset) $('#email').value = preset;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('#email').value.trim();
    if (!email) {
      $('#email').focus();
      return toast('Please enter your email address.', 'warning');
    }
    if (!EMAIL_PATTERN.test(email)) {
      $('#email').focus();
      return toast('Please enter a valid email address.', 'warning');
    }

    setBusy(true, 'Sending...');
    try {
      const { message } = await api.post('/auth/forgot-password', { email });
      $('#sentMessage').textContent = message;
      $('#requestStep').classList.add('hidden');
      $('#sentStep').classList.remove('hidden');
      toast('Reset link requested. Please check your email.');
    } catch (err) {
      toast(err.message || 'Unable to send the reset link. Please try again.', 'error');
    } finally {
      setBusy(false, 'Send reset link');
    }
  });

  $('#tryAgain').addEventListener('click', () => {
    $('#sentStep').classList.add('hidden');
    $('#requestStep').classList.remove('hidden');
    $('#email').focus();
  });
}

// ---------- Reset password ----------
if (mode === 'reset') {
  const token = new URLSearchParams(location.search).get('token') || '';
  // Remove the token from the address bar and browser history once we have read it.
  if (token) history.replaceState(null, '', location.pathname);

  if (!/^[a-f0-9]{64}$/i.test(token)) {
    setBusy(true);
    toast('This reset link is not valid. Please request a new one.', 'error');
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const password = $('#password').value;
    const confirmPassword = $('#confirmPassword').value;

    let problem = null;
    if (!password) problem = ['#password', 'Please enter a new password.'];
    else if (password.length < 8) problem = ['#password', 'Your password must be at least 8 characters long.'];
    else if (!(/[A-Za-z]/.test(password) && /\d/.test(password))) problem = ['#password', 'Your password must contain both letters and numbers.'];
    else if (!confirmPassword) problem = ['#confirmPassword', 'Please type your new password again to confirm it.'];
    else if (password !== confirmPassword) problem = ['#confirmPassword', 'The two passwords do not match.'];
    if (problem) {
      $(problem[0]).focus();
      return toast(problem[1], 'warning');
    }

    setBusy(true, 'Resetting...');
    try {
      await api.post('/auth/reset-password', { token, password });
      Session.clear();
      window.location.replace('/login?reset=1');
    } catch (err) {
      toast(err.message || 'Unable to reset your password. Please try again.', 'error');
      setBusy(false, 'Reset password');
    }
  });
}
