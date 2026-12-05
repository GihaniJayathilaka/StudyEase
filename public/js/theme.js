// Light / dark theme. Loaded in <head> on every page so the saved choice applies before the page is drawn.
// With no saved choice, StudyEase follows the device setting (light or dark mode).
(function () {
  const KEY = 'studyease_theme';
  const root = document.documentElement;
  const darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function saved() {
    try { return localStorage.getItem(KEY); } catch { return null; }
  }

  // Apply the saved choice straight away.
  const choice = saved();
  if (choice === 'light' || choice === 'dark') root.setAttribute('data-theme', choice);

  function current() {
    const set = root.getAttribute('data-theme');
    if (set === 'light' || set === 'dark') return set;
    return darkQuery && darkQuery.matches ? 'dark' : 'light';
  }

  const ICONS = {
    // Shown in light mode: switch to dark
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>',
    // Shown in dark mode: switch to light
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  };

  function updateButtons() {
    const dark = current() === 'dark';
    document.querySelectorAll('.theme-toggle').forEach((btn) => {
      btn.innerHTML = dark ? ICONS.sun : ICONS.moon;
      const label = dark ? 'Switch to light mode' : 'Switch to dark mode';
      btn.setAttribute('aria-label', label);
      btn.title = label;
      btn.setAttribute('aria-pressed', String(dark));
    });
  }

  function toggle() {
    const next = current() === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem(KEY, next); } catch { /* private window: the choice lasts for this page only */ }
    updateButtons();
  }

  function makeButton(extraClass) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `theme-toggle ${extraClass || ''}`.trim();
    btn.addEventListener('click', toggle);
    return btn;
  }

  // Put a toggle button in the right place for the kind of page.
  function placeButtons() {
    // Logged-in pages: next to the logo at the top of the sidebar.
    const sidebarBrand = document.querySelector('.sidebar > .brand');
    if (sidebarBrand && !sidebarBrand.parentElement.querySelector('.theme-toggle')) {
      const row = document.createElement('div');
      row.className = 'sidebar-top';
      sidebarBrand.replaceWith(row);
      row.append(sidebarBrand, makeButton());
    }

    // Home page: in the top navigation.
    const publicNav = document.querySelector('.public-nav');
    if (publicNav && !publicNav.querySelector('.theme-toggle')) {
      publicNav.querySelector('nav')?.prepend(makeButton());
    }

    // Login, register and password pages: beside the Home button.
    const homeBtn = document.querySelector('.home-btn');
    if (homeBtn && !homeBtn.parentElement.classList.contains('auth-corner')) {
      const corner = document.createElement('div');
      corner.className = 'auth-corner';
      homeBtn.replaceWith(corner);
      corner.append(makeButton(), homeBtn);
    }

    updateButtons();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', placeButtons);
  else placeButtons();

  // If the student hasn't picked a theme, follow the device when it switches between light and dark.
  darkQuery?.addEventListener?.('change', updateButtons);
})();
