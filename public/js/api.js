// Shared helpers used by every page: API calls, login session, small UI utilities.
const TOKEN_KEY = 'studyease_token';
const USER_KEY = 'studyease_user';

const Session = {
  get token() { return localStorage.getItem(TOKEN_KEY); },
  get user() {
    try { return JSON.parse(localStorage.getItem(USER_KEY)) || null; } catch { return null; }
  },
  save(token, user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },
  // Call at the top of every logged-in page.
  require() {
    if (!this.token) window.location.replace('/login');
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
  if (res.status === 401 && !url.startsWith('/auth/')) {
    Session.clear();
    window.location.replace('/login');
  }
  if (!res.ok) throw new Error(data.message || 'Something went wrong.');
  return data;
}

const api = {
  get: (url) => request('GET', url),
  post: (url, body) => request('POST', url, body),
  put: (url, body) => request('PUT', url, body),
  del: (url) => request('DELETE', url),
};

// ---------- UI helpers ----------
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function toast(message, type = 'info') {
  $('.toast')?.remove();
  const el = document.createElement('div');
  el.className = `toast ${type === 'error' ? 'error' : ''}`;
  el.setAttribute('role', 'status');
  el.textContent = message;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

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