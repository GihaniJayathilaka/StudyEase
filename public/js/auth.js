// Login and registration forms.
if (Session.isValid) window.location.replace('/dashboard');
else if (Session.token) Session.clear(); // an old, expired login

const form = $('#authForm');
const mode = form.dataset.mode;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

if (mode === 'login') {
  const params = new URLSearchParams(location.search);
  if (params.get('reset') === '1') {
    toast('Your password has been reset. Please log in with your new password.');
    history.replaceState(null, '', location.pathname);
  }
  if (params.get('expired') === '1') {
    toast('You were logged out after 30 minutes without activity. Please log in again.', 'info');
    history.replaceState(null, '', location.pathname);
  }
  if (params.get('session') === 'ended') {
    toast('Your session has ended. Please log in again.', 'info');
    history.replaceState(null, '', location.pathname);
  }
  // Carry the email the student already typed over to the forgot password page.
  const forgotLink = $('a[href="/forgot-password"]');
  forgotLink?.addEventListener('click', (e) => {
    const email = $('#email').value.trim();
    if (email) {
      e.preventDefault();
      window.location.href = `/forgot-password?email=${encodeURIComponent(email)}`;
    }
  });
}

// Returns the first problem with the form as [field, message], or null when it is valid.
function findProblem(data) {
  if (mode === 'register' && !data.name?.trim()) {
    return ['#name', 'Please enter your name.'];
  }
  if (!data.email?.trim()) {
    return ['#email', 'Please enter your email address.'];
  }
  if (!EMAIL_PATTERN.test(data.email.trim())) {
    return ['#email', 'Please enter a valid email address.'];
  }
  if (!data.password) {
    return ['#password', 'Please enter your password.'];
  }
  if (mode === 'register' && data.password.length < 8) {
    return ['#password', 'Your password must be at least 8 characters long.'];
  }
  if (mode === 'register' && !(/[A-Za-z]/.test(data.password) && /\d/.test(data.password))) {
    return ['#password', 'Your password must contain both letters and numbers.'];
  }
  if (mode === 'register' && !$('#agree').checked) {
    return ['#agree', 'Please confirm you understand what StudyEase is for.'];
  }
  return null;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();

  const data = Object.fromEntries(new FormData(form));
  const problem = findProblem(data);
  if (problem) {
    const [field, message] = problem;
    $(field).focus();
    toast(message, 'warning');
    return;
  }
  data.email = data.email.trim();
  if (data.name) data.name = data.name.trim();

  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const { token, user } = await api.post(`/auth/${mode}`, data);
    Session.save(token, user);
    window.location.href = '/dashboard';
  } catch (err) {
    toast(err.message || 'Something went wrong. Please try again.', 'error');
    button.disabled = false;
  }
});
