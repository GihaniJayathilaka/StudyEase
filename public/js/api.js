// Shared helpers used by every page: API calls, login session, small UI utilities.
const TOKEN_KEY = 'studyease_token';
const USER_KEY = 'studyease_user';
const ACTIVE_KEY = 'studyease_last_active'; // shared by all open tabs, for the 30-minute auto logout

const Session = {
  get token() { return localStorage.getItem(TOKEN_KEY); },
  get user() {
    try { return JSON.parse(localStorage.getItem(USER_KEY)) || null; } catch { return null; }
  },
  save(token, user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    this.touch();
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(ACTIVE_KEY);
  },
  // Last time the student used StudyEase (in any tab), as a timestamp in ms; 0 if unknown.
  get lastActive() { return Number(localStorage.getItem(ACTIVE_KEY)) || 0; },
  touch() { localStorage.setItem(ACTIVE_KEY, String(Date.now())); },
  // When the current login was issued / expires, in ms (read from the token; null if unknown).
  get tokenTimes() {
    try {
      const part = this.token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      const { iat, exp } = JSON.parse(atob(part));
      return { issuedAt: iat * 1000, expiresAt: exp ? exp * 1000 : null };
    } catch {
      return null;
    }
  },
  // True when there is a login that hasn't expired yet.
  get isValid() {
    if (!this.token) return false;
    const times = this.tokenTimes;
    return !times?.expiresAt || times.expiresAt > Date.now();
  },
  // Call at the top of every logged-in page.
  require() {
    if (!this.token) window.location.replace('/login');
    else if (!this.isValid) {
      this.clear();
      window.location.replace('/login?expired=1');
    }
  },
};

async function request(method, url, body) {
  const headers = { 'Content-Type': 'application/json' };
  if (Session.token) headers.Authorization = `Bearer ${Session.token}`;

  let res;
  try {
    res = await fetch(`/api${url}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  } catch {
    throw new Error('Cannot reach the server. Check your connection.');
  }

  const data = await res.json().catch(() => ({}));
  // A 401 from login/register just means wrong details; anywhere else it means the session ended.
  const isLoginForm = url.startsWith('/auth/') && !url.startsWith('/auth/me');
  if (res.status === 401 && !isLoginForm) {
    Session.clear();
    window.location.replace('/login?session=ended');
  }
  if (!res.ok) throw new Error(data.message || 'Something went wrong.');
  return data;
}

const api = {
  get: (url) => request('GET', url),
  post: (url, body) => request('POST', url, body),
  put: (url, body) => request('PUT', url, body),
  del: (url, body) => request('DELETE', url, body),
};

// ---------- UI helpers ----------
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

// Alert card shown in the top-right corner. type: 'success' | 'error' | 'warning' | 'info'.
const ALERT_ICONS = { success: '✓', error: '!', warning: '!', info: 'i' };

function toast(message, type = 'success') {
  if (!ALERT_ICONS[type]) type = 'success';

  let container = document.getElementById('appAlerts');
  if (!container) {
    container = document.createElement('div');
    container.id = 'appAlerts';
    container.className = 'app-alert-container';
    container.setAttribute('aria-live', 'polite');
    document.body.appendChild(container);
  }

  const alert = document.createElement('div');
  alert.className = `app-alert app-alert-${type}`;
  alert.setAttribute('role', type === 'error' ? 'alert' : 'status');

  const icon = document.createElement('span');
  icon.className = 'app-alert-icon';
  icon.textContent = ALERT_ICONS[type];

  const text = document.createElement('span');
  text.className = 'app-alert-message';
  text.textContent = message;

  const close = document.createElement('button');
  close.className = 'app-alert-close';
  close.type = 'button';
  close.textContent = '×';
  close.setAttribute('aria-label', 'Close notification');

  alert.append(icon, text, close);
  container.appendChild(alert);

  // Keep at most three alerts on screen.
  while (container.children.length > 3) container.firstElementChild.remove();

  let removed = false;
  const removeAlert = () => {
    if (removed) return;
    removed = true;
    alert.classList.add('app-alert-hide');
    setTimeout(() => alert.remove(), 250);
  };

  close.addEventListener('click', removeAlert);
  setTimeout(removeAlert, 3500);
}

// Styled confirmation dialog. Resolves true when the user confirms, false otherwise.
function confirmDialog({
  title = 'Are you sure?',
  message = 'This action cannot be undone.',
  confirmText = 'Delete',
  cancelText = 'Cancel',
  icon = '!',
  danger = true,
} = {}) {
  return new Promise((resolve) => {
    const previousFocus = document.activeElement;
    const overlay = document.createElement('div');
    overlay.className = 'app-confirm-overlay active';
    overlay.innerHTML = `
      <div class="app-confirm-box" role="dialog" aria-modal="true" aria-labelledby="appConfirmTitle" aria-describedby="appConfirmText">
        <div class="app-confirm-icon ${danger ? '' : 'neutral'}">${escapeHtml(icon)}</div>
        <h3 id="appConfirmTitle">${escapeHtml(title)}</h3>
        <p id="appConfirmText">${escapeHtml(message)}</p>
        <div class="app-confirm-actions">
          <button type="button" class="app-cancel-btn">${escapeHtml(cancelText)}</button>
          <button type="button" class="app-confirm-btn ${danger ? '' : 'neutral'}">${escapeHtml(confirmText)}</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);

    const cancelBtn = $('.app-cancel-btn', overlay);
    const confirmBtn = $('.app-confirm-btn', overlay);

    const finish = (result) => {
      document.removeEventListener('keydown', onKey);
      overlay.remove();
      previousFocus?.focus?.();
      resolve(result);
    };

    const onKey = (e) => {
      if (e.key === 'Escape') finish(false);
      // Keep keyboard focus inside the dialog.
      if (e.key === 'Tab') {
        e.preventDefault();
        (document.activeElement === cancelBtn ? confirmBtn : cancelBtn).focus();
      }
    };

    cancelBtn.addEventListener('click', () => finish(false));
    confirmBtn.addEventListener('click', () => finish(true));
    overlay.addEventListener('click', (e) => e.target === overlay && finish(false));
    document.addEventListener('keydown', onKey);
    cancelBtn.focus();
  });
}

// ---------- Show / hide password (eye button) ----------
const EYE_ICONS = {
  show: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  hide: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 5.1A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.2M6.6 6.6C3.9 8.4 2 12 2 12s3.6 7 10 7a9.8 9.8 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>',
};

function setPasswordVisible(input, button, visible) {
  input.type = visible ? 'text' : 'password';
  button.innerHTML = visible ? EYE_ICONS.hide : EYE_ICONS.show;
  button.setAttribute('aria-label', visible ? 'Hide password' : 'Show password');
  button.title = visible ? 'Hide password' : 'Show password';
  button.setAttribute('aria-pressed', String(visible));
}

// Adds an eye button to every password box on the page.
function addPasswordToggles(root = document) {
  $$('input[type="password"]', root).forEach((input) => {
    if (input.dataset.eye) return;
    input.dataset.eye = '1';

    const wrap = document.createElement('div');
    wrap.className = 'password-wrap';
    input.replaceWith(wrap);
    wrap.appendChild(input);

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'password-toggle';
    if (input.id) button.setAttribute('aria-controls', input.id);
    setPasswordVisible(input, button, false);
    wrap.appendChild(button);

    button.addEventListener('click', () => {
      setPasswordVisible(input, button, input.type === 'password');
      // Keep typing where you were.
      input.focus();
      const end = input.value.length;
      try { input.setSelectionRange(end, end); } catch { /* not supported on some inputs */ }
    });

    // Hide the password again when its form is cleared (e.g. after saving or Cancel).
    input.form?.addEventListener('reset', () => setPasswordVisible(input, button, false));
  });
}

addPasswordToggles();

function formatDate(value, opts = { day: 'numeric', month: 'short', year: 'numeric' }) {
  return new Date(value).toLocaleDateString(undefined, opts);
}

function formatDateTime(value) {
  return new Date(value).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

function dueLabel(value) {
  const hours = (new Date(value) - Date.now()) / 3600000;
  if (hours < 0) return { text: 'Overdue', cls: 'danger' };
  if (hours < 24) return { text: 'Due today', cls: 'danger' };
  if (hours < 72) return { text: `In ${Math.ceil(hours / 24)} days`, cls: 'accent' };
  return { text: formatDate(value, { day: 'numeric', month: 'short' }), cls: '' };
}

const MOOD_FACES = { 1: '😞', 2: '🙁', 3: '😐', 4: '🙂', 5: '😄' };
const MOOD_WORDS = { 1: 'Very low', 2: 'Low', 3: 'Okay', 4: 'Good', 5: 'Great' };
const pretty = (s) => String(s).replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

const HELPLINES = [
  { name: 'National Mental Health Helpline (NIMH)', number: '1926', note: 'Free, 24/7. Call or text.' },
  { name: 'CCCline', number: '1333', note: 'Free, 24/7 confidential support.' },
  { name: 'Sri Lanka Sumithrayo', number: '011 2 692 909', note: 'Emotional support when you feel low.' },
  { name: 'Suwa Seriya ambulance', number: '1990', note: 'If someone is in immediate danger.' },
];