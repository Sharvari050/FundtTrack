// Draws the sidebar, top bar and footer, which are the same on every page.
import { api } from './api.js';
import { esc } from './format.js';

const icon = (path) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;

const PUBLIC_LINKS = [
  ['index.html', 'Dashboard', '<path d="M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-3H4zM14 7h6V4h-6z"/>'],
  ['departments.html', 'Departments', '<path d="M3 21h18M5 21V8l7-4 7 4v13M9 21v-5h6v5M9 11h.01M15 11h.01"/>'],
  ['projects.html', 'Projects', '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'],
  ['vendors.html', 'Vendors', '<path d="M4 10v10h16V10M3 10l2-6h14l2 6zM9 20v-6h6v6"/>'],
  ['transactions.html', 'Transactions', '<path d="M4 8h14l-3-3M20 16H6l3 3"/>'],
  ['alerts.html', 'Budget alerts', '<path d="M12 4 2.8 20h18.4zM12 10v4M12 17h.01"/>'],
  ['feedback.html', 'Feedback', '<path d="M4 5h16v11H9l-5 4z"/>'],
];
const ADMIN_LINKS = [
  ['allocations.html', 'Fund allocations', '<path d="M12 3v18M16.5 7.5C15.5 6 14 5.5 12 5.5c-2.5 0-4.500 1.200-4.500 3.200 0 4.300 9 2.300 9 6.600 0 2-2 3.200-4.500 3.200-2 0-3.500-.5-4.500-2"/>'],
  ['verification.html', 'Verification', '<path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6zM9 12l2 2 4-4"/>'],
  ['admin-feedback.html', 'Manage feedback', '<path d="M4 5h16v11H9l-5 4zM8 9h8M8 12h5"/>'],
];

function navLinks(links, current) {
  return links.map(([href, label, path]) => `
    <a class="nav-link" href="${href}" ${href === current ? 'aria-current="page"' : ''}>
      ${icon(path)}<span>${label}</span></a>`).join('');
}

// Every page script calls this first. Returns the session: { user, institution, ... }
// With { adminOnly: true } other visitors are sent to the login page.
export async function startPage({ adminOnly = false } = {}) {
  const session = await api.get('/auth/session');
  const isAdmin = session.user?.role === 'admin';
  const current = location.pathname.split('/').pop() || 'index.html';
  if (adminOnly && !isAdmin) {
    location.replace(`login.html?next=${encodeURIComponent(current)}`);
    return new Promise(() => {}); // stop here while the browser changes page
  }

  const main = document.querySelector('.main');
  main.insertAdjacentHTML('beforebegin', `
    <nav class="sidebar" id="sidebar" aria-label="Main navigation">
      <a class="brand" href="index.html">
        <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#0f8587"/><path d="M8 9h7c6 0 4 14 9 14M8 16h16M8 23h7c6 0 4-14 9-14" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>
        FundtTrack</a>
      ${navLinks(PUBLIC_LINKS, current)}
      ${isAdmin ? `<div class="nav-title">Administration</div>${navLinks(ADMIN_LINKS, current)}` : ''}
    </nav>`);

  const account = session.user
    ? `<span class="user-name">${esc(session.user.full_name)}${isAdmin ? ' <span class="badge neutral">Administrator</span>' : ''}</span>
       <button class="btn btn-small" id="logout" type="button">Log out</button>`
    : current === 'login.html' ? '' : '<a class="btn btn-small" href="login.html">Log in</a>';
  main.insertAdjacentHTML('afterbegin', `
    <header class="topbar">
      <button class="icon-button menu-button" id="menu" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="sidebar">
        <svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>
      <span class="institution">${esc(session.institution)}</span>
      <div class="account">${account}</div>
    </header>
    ${session.demoMode ? '<div class="demo-notice" role="note"><strong>Demonstration data.</strong> All names and amounts are fictional and have not been officially audited.</div>' : ''}`);
  main.insertAdjacentHTML('beforeend', `
    <footer class="footer">“Verified” means a portal administrator has checked the record. It is not an official audit.</footer>`);

  document.getElementById('logout')?.addEventListener('click', async () => {
    await api.post('/auth/logout', {});
    location.href = 'index.html';
  });
  setUpMobileMenu();
  showAlertCount();
  return { ...session, isAdmin };
}

function setUpMobileMenu() {
  const button = document.getElementById('menu');
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.createElement('div');
  backdrop.className = 'backdrop';
  backdrop.hidden = true;
  document.body.append(backdrop);
  const toggle = (open) => {
    sidebar.classList.toggle('open', open);
    backdrop.hidden = !open;
    button.setAttribute('aria-expanded', open);
  };
  button.addEventListener('click', () => { toggle(true); sidebar.querySelector('a').focus(); });
  backdrop.addEventListener('click', () => toggle(false));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && sidebar.classList.contains('open')) { toggle(false); button.focus(); }
  });
}

async function showAlertCount() {
  const alerts = await api.get('/dashboard/alerts').catch(() => []);
  if (!alerts.length) return;
  document.querySelector('.nav-link[href="alerts.html"]')
    .insertAdjacentHTML('beforeend', `<span class="nav-count">${alerts.length}<span class="visually-hidden"> active alerts</span></span>`);
}
