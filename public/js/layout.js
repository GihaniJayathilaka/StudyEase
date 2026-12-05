// Builds the sidebar, mobile menu and "Get help now" panel on every logged-in page.
Session.require();

// ---------- Automatic logout after 30 minutes without use ----------
const IDLE_LIMIT_MS = 30 * 60 * 1000;   // log out after 30 minutes
const IDLE_WARNING_MS = 60 * 1000;      // warn 1 minute before

function logoutForInactivity() {
  Session.clear();
  window.location.replace('/login?expired=1');
}

// Opening a page after a long break (e.g. the laptop was closed): log out straight away.
if (Session.token) {
  if (!Session.lastActive) Session.touch(); // logged in before this feature existed
  else if (Date.now() - Session.lastActive >= IDLE_LIMIT_MS) logoutForInactivity();
}

const ICON_PATHS = {
  home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  talk: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
  mood: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0"/><path d="M9 9.5h.01M15 9.5h.01"/>',
  journal: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/><path d="M9 8h6"/>',
  history: '<path d="M4 19h16"/><path d="M6 15l4-5 3 3 5-7"/>',
  planner: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/><path d="M9 14l2 2 4-4"/>',
  breathing: '<path d="M3 8h11a3 3 0 1 0-3-3"/><path d="M3 12h15a3 3 0 1 1-3 3"/><path d="M3 16h7"/>',
  sounds: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  tips: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>',
  help: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M5.6 5.6l3.6 3.6M14.8 14.8l3.6 3.6M18.4 5.6l-3.6 3.6M9.2 14.8l-3.6 3.6"/>',
  logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 16l-4-4 4-4"/><path d="M6 12h10"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  leaf: '<path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14"/><path d="M5 19l7-7"/>',
  break: '<circle cx="13" cy="4.5" r="1.5"/><path d="M10 21l2-6 3 3v3"/><path d="M8 11l3-3 3 2 3 1"/>',
  social: '<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0"/><path d="M16 5a3 3 0 0 1 0 6M21 20a6 6 0 0 0-4-5.6"/>',
  study: '<path d="M3 7l9-4 9 4-9 4z"/><path d="M7 9v5c0 1.7 2.2 3 5 3s5-1.3 5-3V9"/>',
  sleep: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
};

function icon(name) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] || ICON_PATHS.leaf}</svg>`;
}

// Turns a recommendation or plan "activity" into an icon name.
const ACTIVITY_ICON = { mood: 'mood', breathing: 'breathing', sounds: 'sounds', journal: 'journal', talk: 'talk', planner: 'planner', tips: 'tips', break: 'break', social: 'social', study: 'study', sleep: 'sleep' };
const ACTIVITY_LINK = { mood: '/mood', breathing: '/breathing', sounds: '/sounds', journal: '/journal', talk: '/talk', planner: '/planner', tips: '/tips', sleep: '/tips#sleep', social: '/tips#support', study: '/planner' };

const NAV = [
  { section: 'Today' },
  { href: '/dashboard', label: 'Dashboard', icon: 'home' },
  { href: '/talk', label: 'Supportive Talk', icon: 'talk' },
  { section: 'Track' },
  { href: '/mood', label: 'Mood Check-in', icon: 'mood' },
  { href: '/journal', label: 'Daily Journal', icon: 'journal' },
  { href: '/history', label: 'Mood & Stress History', icon: 'history' },
  { section: 'Study' },
  { href: '/planner', label: 'Study Planner', icon: 'planner' },
  { href: '/tips', label: 'Exam & Study Tips', icon: 'tips' },
  { section: 'Relax' },
  { href: '/breathing', label: 'Breathing Exercise', icon: 'breathing' },
  { href: '/sounds', label: 'Relaxation Sounds', icon: 'sounds' },
  { section: 'Account' },
  { href: '/profile', label: 'My Profile', icon: 'user' },
];

// Illustration shown in the header banner of each page. tone sets the banner colour.
const PAGE_ART = {
  '/dashboard': { src: '/images/hero-study.svg', tone: 'primary' },
  '/talk': { src: '/images/banner-talk.svg', tone: 'calm', compact: true },
  '/mood': { src: '/images/step-checkin.svg', tone: 'primary' },
  '/journal': { src: '/images/step-talk.svg', tone: 'calm' },
  '/history': { src: '/images/banner-history.svg', tone: 'primary' },
  '/planner': { src: '/images/step-plan.svg', tone: 'accent' },
  '/tips': { src: '/images/tile-study.svg', tone: 'accent' },
  '/breathing': { src: '/images/tile-breathe.svg', tone: 'calm' },
  '/sounds': { src: '/images/tile-relax.svg', tone: 'primary' },
  '/profile': { src: '/images/banner-profile.svg', tone: 'primary' },
};

// Small "you" chip at the bottom of the sidebar that links to the profile page.
function refreshUserChip() {
  const chip = $('#userChip');
  if (!chip) return;
  const user = Session.user || {};
  const name = user.name || 'My profile';
  const letters = String(user.name || '?').trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || '?';
  $('.user-chip-avatar', chip).textContent = letters;
  $('.user-chip-name', chip).textContent = name;
  $('.user-chip-email', chip).textContent = user.email || '';
}

function addPageBanner(topbar, path) {
  const art = PAGE_ART[path];
  if (!topbar || !art) return;
  topbar.classList.add('page-banner', `tone-${art.tone}`);
  if (art.compact) topbar.classList.add('compact');
  const img = document.createElement('img');
  img.className = 'page-banner-art';
  img.src = art.src;
  img.alt = ''; // decorative: the page title already says what the page is
  img.setAttribute('aria-hidden', 'true');
  topbar.appendChild(img);
}

function renderLayout() {
  const path = window.location.pathname.replace(/\.html$/, '');
  const sidebar = $('#sidebar');
  sidebar.className = 'sidebar';
  sidebar.innerHTML = `
    <a class="brand" href="/dashboard"><span class="brand-mark">${icon('leaf')}</span>StudyEase</a>
    <nav aria-label="Main">
      ${NAV.map((n) =>
        n.section
          ? `<div class="nav-section">${n.section}</div>`
          : `<a class="nav-link ${path === n.href ? 'active' : ''}" href="${n.href}" ${path === n.href ? 'aria-current="page"' : ''}>${icon(n.icon)}${n.label}</a>`
      ).join('')}
    </nav>
    <div class="sidebar-bottom">
      <a class="user-chip ${path === '/profile' ? 'active' : ''}" id="userChip" href="/profile" aria-label="Open my profile">
        <span class="user-chip-avatar" aria-hidden="true"></span>
        <span class="user-chip-text"><span class="user-chip-name"></span><span class="user-chip-email"></span></span>
      </a>
      <button class="btn help-btn" id="helpBtn" type="button">${icon('help')} Get help now</button>
      <button class="btn ghost" id="logoutBtn" type="button">${icon('logout')} Log out</button>
    </div>`;

  refreshUserChip();

  const topbar = $('.topbar');
  if (topbar) {
    const btn = document.createElement('button');
    btn.className = 'menu-btn';
    btn.type = 'button';
    btn.setAttribute('aria-label', 'Open menu');
    btn.innerHTML = icon('menu');
    btn.addEventListener('click', () => sidebar.classList.toggle('open'));
    topbar.prepend(btn);
    addPageBanner(topbar, path);
  }

  const footer = document.createElement('footer');
  footer.className = 'disclaimer';
  footer.innerHTML = 'StudyEase is a self-care support tool. It does not diagnose or treat mental health conditions and is not a replacement for professional help. If you are in crisis, call the free <strong>1926</strong> National Mental Health Helpline (24/7).';
  $('.main').appendChild(footer);

  $('#helpBtn').addEventListener('click', showHelp);
  $('#logoutBtn').addEventListener('click', () => {
    Session.clear();
    window.location.href = '/';
  });
  document.addEventListener('click', (e) => {
    if (sidebar.classList.contains('open') && !sidebar.contains(e.target) && !e.target.closest('.menu-btn')) sidebar.classList.remove('open');
  });
}

function showHelp() {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `
    <div class="modal" role="dialog" aria-modal="true" aria-labelledby="helpTitle">
      <h2 id="helpTitle">You don't have to go through this alone</h2>
      <p class="muted">If you're struggling or thinking about hurting yourself, please talk to someone now. These services are free and confidential.</p>
      ${HELPLINES.map((h) => `
        <div class="helpline">
          <div><strong>${escapeHtml(h.name)}</strong><div class="small muted">${escapeHtml(h.note)}</div></div>
          <a href="tel:${h.number.replace(/\s/g, '')}">${escapeHtml(h.number)}</a>
        </div>`).join('')}
      <p class="small muted">You can also speak to your university counselling service or go to the nearest hospital.</p>
      <button class="btn block" type="button" id="closeHelp">Close</button>
    </div>`;
  document.body.appendChild(backdrop);
  const close = () => backdrop.remove();
  $('#closeHelp', backdrop).addEventListener('click', close);
  backdrop.addEventListener('click', (e) => e.target === backdrop && close());
  document.addEventListener('keydown', function esc(e) {
    if (e.key === 'Escape') { close(); document.removeEventListener('keydown', esc); }
  });
  $('#closeHelp', backdrop).focus();
}

// Small card linking to a recommended activity.
function recCard(rec) {
  const tag = rec.link ? 'a' : 'div';
  return `<${tag} class="rec" ${rec.link ? `href="${rec.link}"` : ''}>
    <span class="rec-icon">${icon(ACTIVITY_ICON[rec.type] || 'leaf')}</span>
    <div><strong>${escapeHtml(rec.title)}</strong><span>${escapeHtml(rec.reason || '')}</span></div>
  </${tag}>`;
}

// Academic Reminders: once per browser session, tell the student about tasks due soon.
async function checkReminders() {
  if (sessionStorage.getItem('studyease_reminded')) return;
  sessionStorage.setItem('studyease_reminded', '1');
  try {
    const { reminders } = await api.get('/tasks/reminders');
    if (!reminders.length) return;
    const overdue = reminders.filter((r) => r.overdue).length;
    const text = overdue
      ? `You have ${overdue} overdue task(s) and ${reminders.length - overdue} due soon.`
      : `Reminder: ${reminders.length} task(s) due in the next 3 days.`;
    toast(text, overdue ? 'warning' : 'info');
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification('StudyEase reminder', { body: reminders.slice(0, 3).map((r) => `${r.title} (${r.when})`).join('\n'), icon: '/favicon.svg' });
    }
  } catch { /* reminders are optional */ }
}

renderLayout();
checkReminders();

// ---------- Inactivity watcher ----------
// Pages can say "the student is still using me" even without clicks,
// e.g. while relaxation sounds are playing or a breathing exercise is running.
const idleBusyChecks = [];
function keepAwakeWhile(check) { idleBusyChecks.push(check); }

const idle = { warning: null, countdownTimer: null, lastTouch: 0, refreshing: false };

// The server login lasts 35 minutes. While the student is active we swap it for a fresh one
// once it is more than 5 minutes old, so the server ends the session only when StudyEase isn't used.
const REFRESH_AFTER_MS = 5 * 60 * 1000;

async function refreshLogin(force = false) {
  const times = Session.tokenTimes;
  if (idle.refreshing || !times) return;
  if (!force && Date.now() - times.issuedAt < REFRESH_AFTER_MS) return;
  idle.refreshing = true;
  try {
    const { token, user } = await api.post('/auth/refresh');
    Session.save(token, user); // shared with every open tab
  } catch {
    // If the login has already ended, api.js sends the student to the login page.
  } finally {
    idle.refreshing = false;
  }
}

function recordActivity() {
  if (idle.warning) return; // while the warning is open, only "Stay logged in" counts
  const now = Date.now();
  if (now - idle.lastTouch < 15000) return; // save at most every 15 seconds
  idle.lastTouch = now;
  Session.touch();
}

['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'].forEach((type) =>
  document.addEventListener(type, recordActivity, { passive: true, capture: true }));
document.addEventListener('scroll', recordActivity, { passive: true, capture: true });

function closeIdleWarning() {
  clearInterval(idle.countdownTimer);
  idle.warning?.remove();
  idle.warning = null;
}

function showIdleWarning() {
  const overlay = document.createElement('div');
  overlay.className = 'app-confirm-overlay active';
  overlay.innerHTML = `
    <div class="app-confirm-box" role="alertdialog" aria-modal="true" aria-labelledby="idleTitle" aria-describedby="idleText">
      <div class="app-confirm-icon neutral" aria-hidden="true">⏱</div>
      <h3 id="idleTitle">Are you still there?</h3>
      <p id="idleText">For your privacy, you'll be logged out in <strong id="idleCountdown">60</strong> seconds because StudyEase hasn't been used for a while.</p>
      <div class="app-confirm-actions">
        <button type="button" class="app-cancel-btn" id="idleLogout">Log out now</button>
        <button type="button" class="app-confirm-btn neutral" id="idleStay">Stay logged in</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);
  idle.warning = overlay;

  $('#idleStay', overlay).addEventListener('click', () => {
    closeIdleWarning();
    idle.lastTouch = Date.now();
    Session.touch();
    refreshLogin(true);
    toast("Welcome back! You're still logged in.", 'info');
  });
  $('#idleLogout', overlay).addEventListener('click', logoutForInactivity);
  $('#idleStay', overlay).focus();

  const tick = () => {
    const left = Math.max(0, Math.ceil((IDLE_LIMIT_MS - (Date.now() - Session.lastActive)) / 1000));
    const el = $('#idleCountdown', overlay);
    if (el) el.textContent = String(left);
  };
  tick();
  idle.countdownTimer = setInterval(tick, 1000);
}

function checkIdle() {
  if (!Session.token) return window.location.replace('/login');
  if (!Session.isValid) return logoutForInactivity();

  // Sounds playing, breathing exercise running, etc. count as being in use.
  if (idleBusyChecks.some((check) => { try { return check(); } catch { return false; } })) {
    if (idle.warning) closeIdleWarning();
    idle.lastTouch = Date.now();
    Session.touch();
    refreshLogin();
    return;
  }

  const idleFor = Date.now() - Session.lastActive;
  if (idleFor >= IDLE_LIMIT_MS) return logoutForInactivity();
  // Active in the last couple of minutes: keep the server login fresh.
  if (idleFor < 2 * 60 * 1000) refreshLogin();
  if (idleFor >= IDLE_LIMIT_MS - IDLE_WARNING_MS) {
    if (!idle.warning) showIdleWarning();
  } else if (idle.warning) {
    closeIdleWarning(); // the student was active in another tab
  }
}

setInterval(checkIdle, 5000);
// Check straight away when the student comes back to the tab or wakes the laptop.
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkIdle(); });

// Logging out (or being logged out) in one tab logs out every other open tab too.
window.addEventListener('storage', (e) => {
  if (e.key === TOKEN_KEY && !e.newValue) window.location.replace('/login');
});