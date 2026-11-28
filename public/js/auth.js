// Login and registration forms.
if (Session.token) window.location.replace('/dashboard');

const form = $('#authForm');
const errorBox = $('#formError');
const mode = form.dataset.mode;

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  errorBox.textContent = '';
  errorBox.style.color = 'var(--danger)';

  const data = Object.fromEntries(new FormData(form));
  if (mode === 'register' && !$('#agree').checked) {
    errorBox.textContent = 'Please confirm you understand what StudyEase is for.';
    return;
  }

  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const { token, user } = await api.post(`/auth/${mode}`, data);
    Session.save(token, user);
    window.location.href = '/dashboard';
  } catch (err) {
    errorBox.textContent = err.message;
    button.disabled = false;
  }
});