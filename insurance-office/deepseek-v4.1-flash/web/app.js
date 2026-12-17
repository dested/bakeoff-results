'use strict';

/* ---------- Utilities ---------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function esc(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function attr(value) { return esc(value); }
function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }

const ICON_PATHS = {
  today: '<path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>',
  claims: '<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/><path d="M3.5 10.5h17"/>',
  customers: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.4-3.1 2.6-5 5.5-5s5.1 1.9 5.5 5"/><path d="M16 5.6a3 3 0 0 1 0 5.8M17.4 14.4c1.8.5 2.9 2.1 3.1 4.6"/>',
  approvals: '<path d="M12 3.5 19 6v5.8c0 4.1-2.7 7-7 8.9-4.3-1.9-7-4.8-7-8.9V6z"/><path d="m8.7 12 2.3 2.3 4.4-4.6"/>',
  reports: '<path d="M4 20V4"/><path d="M4 20h16"/><rect x="7.5" y="11" width="3" height="6" rx=".6"/><rect x="12.5" y="7.5" width="3" height="9.5" rx=".6"/><rect x="17.5" y="13.5" width="2.5" height="3.5" rx=".6"/>',
  health: '<path d="M3.5 12.5h4l1.8-4.5 3.2 9 2.2-6 1.5 3.5h4.3"/><path d="M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v10a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 17V7A1.5 1.5 0 0 1 5 5.5z"/>',
  search: '<circle cx="10.8" cy="10.8" r="6.3"/><path d="m15.6 15.6 4.4 4.4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  download: '<path d="M12 4v11m0 0 4.2-4.2M12 15l-4.2-4.2M5 19.5h14"/>',
  chevronRight: '<path d="m9 5.5 6.5 6.5L9 18.5"/>',
  chevronLeft: '<path d="M15 5.5 8.5 12 15 18.5"/>',
  chevronDown: '<path d="m5.5 9 6.5 6.5L18.5 9"/>',
  arrowRight: '<path d="M4 12h15m0 0-5-5m5 5-5 5"/>',
  arrowLeft: '<path d="M20 12H5m0 0 5-5m-5 5 5 5"/>',
  arrowUpRight: '<path d="M7 17 17 7M8.5 7H17v8.5"/>',
  check: '<path d="m4.5 12.5 4.7 4.7L19.5 6.7"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  alert: '<path d="M12 4 2.8 19.4a1 1 0 0 0 .9 1.5h16.6a1 1 0 0 0 .9-1.5z"/><path d="M12 9.5v4.7M12 17.3h.01"/>',
  info: '<circle cx="12" cy="12" r="8.7"/><path d="M12 11v5M12 7.8h.01"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 1.8"/>',
  shield: '<path d="M12 3.5 19 6v5.8c0 4.1-2.7 7-7 8.9-4.3-1.9-7-4.8-7-8.9V6z"/>',
  note: '<path d="M6 3.5h8l4.5 4.5v11a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 19V5A1.5 1.5 0 0 1 6 3.5z"/><path d="M14 3.5V8h4.5M8 12.5h8M8 16h5.5"/>',
  card: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3 10h18M6.5 14.5h3"/>',
  user: '<circle cx="12" cy="8" r="3.4"/><path d="M5 20c.5-3.6 3-5.7 7-5.7s6.5 2.1 7 5.7"/>',
  logout: '<path d="M10 4.5H6A1.5 1.5 0 0 0 4.5 6v12A1.5 1.5 0 0 0 6 19.5h4"/><path d="M14 8l4 4-4 4M18 12H9.5"/>',
  sliders: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  bookmark: '<path d="M6 4.5h12V20l-6-4-6 4z"/>',
  refresh: '<path d="M19.5 8.5V4.5m0 0h-4m4 0-3.3 3.3a7 7 0 1 0 1.7 7"/>',
  trash: '<path d="M4.5 7h15M9 7V4.5h6V7M6.5 7l.8 12.5h9.4L17.5 7M10 11v5M14 11v5"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  checkCircle: '<circle cx="12" cy="12" r="8.7"/><path d="m8.2 12.2 2.6 2.6 5-5.3"/>',
  xCircle: '<circle cx="12" cy="12" r="8.7"/><path d="m9 9 6 6M15 9l-6 6"/>',
  phone: '<path d="M7.2 4.2 5 5.2c-.8.4-1.2 1.2-1 2.1.9 5.8 5.7 10.6 11.5 11.5.9.2 1.7-.2 2.1-1l1-2.2c.3-.7 0-1.5-.7-1.8l-2.5-1.1c-.6-.3-1.3-.1-1.7.4l-.9 1.1a11.6 11.6 0 0 1-4.3-4.3l1.1-.9c.5-.4.7-1.1.4-1.7L9.8 5c-.3-.7-1.1-1-1.6-.8z"/>',
  mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="m4.5 7 7.5 6 7.5-6"/>',
  pin: '<path d="M12 21s6.5-5.5 6.5-11a6.5 6.5 0 1 0-13 0C5.5 15.5 12 21 12 21z"/><circle cx="12" cy="10" r="2.3"/>',
  send: '<path d="M20.5 3.5 3.5 10.8l6.7 2.9 2.9 6.8z"/><path d="m10.2 13.7 4.6-4.6"/>',
  edit: '<path d="M4.5 19.5h4l10.2-10.2-4-4L4.5 15.5z"/><path d="m12.8 7.3 4 4"/>',
  bank: '<path d="M3.5 9.5 12 4l8.5 5.5M5.5 9.5V19M9.8 9.5V19M14.2 9.5V19M18.5 9.5V19M3.5 19.5h17M3 22h18"/>',
  building: '<path d="M5 21V5.5A1.5 1.5 0 0 1 6.5 4h7A1.5 1.5 0 0 1 15 5.5V21M15 9h3.5A1.5 1.5 0 0 1 20 10.5V21M3 21h18M8 8h4M8 12h4M8 16h4"/>',
  undo: '<path d="M4.5 8.5V4.5m0 0h4m-4 0 3.3 3.3a7 7 0 1 1-1.7 7"/>',
  eye: '<path d="M2.8 12S6.2 5.8 12 5.8 21.2 12 21.2 12 17.8 18.2 12 18.2 2.8 12 2.8 12z"/><circle cx="12" cy="12" r="2.8"/>',
  sort: '<path d="M8 5v14m0 0-3-3m3 3 3-3M16 19V5m0 0-3 3m3-3 3 3"/>',
  filter: '<path d="M4 6h16M6.5 12h11M9.5 18h5"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l2.8-2.8a4 4 0 0 0-5.7-5.7L11.6 6.7"/><path d="M14 10a4 4 0 0 0-5.7 0l-2.8 2.8a4 4 0 0 0 5.7 5.7l1.2-1.2"/>',
  keyboard: '<rect x="2.5" y="5.5" width="19" height="13" rx="2.2"/><path d="M6 10h.01M9.5 10h.01M13 10h.01M16.5 10h.01M7 14h10"/>',
  lockSmall: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  play: '<path d="M7 4.5v15l12-7.5z"/>',
  speaker: '<path d="M4 9.5h3l4-3.5v12l-4-3.5H4z"/><path d="M14.5 9a4.5 4.5 0 0 1 0 6M17 6.5a8 8 0 0 1 0 11"/>',
  film: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M7.5 4.5v15M16.5 4.5v15M3.5 9h4M3.5 15h4M16.5 9h4M16.5 15h4"/>'
};
function icon(name, size = 16, cls = '') {
  const p = ICON_PATHS[name] || ICON_PATHS.info;
  return `<svg class="${cls}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
}

const fmtMoneyFmt = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function fmtMoney(cents) {
  if (cents === null || cents === undefined) return '—';
  const n = Number(cents);
  const sign = n < 0 ? '−' : '';
  return `${sign}$${fmtMoneyFmt.format(Math.abs(n) / 100)}`;
}
function fmtMoneyShort(cents) {
  if (cents === null || cents === undefined) return '—';
  const n = Number(cents) / 100;
  if (Math.abs(n) >= 1000000) return `$${(n / 1000000).toFixed(n % 1000000 === 0 ? 0 : 2)}M`;
  if (Math.abs(n) >= 100000) return `$${Math.round(n / 1000)}k`;
  return fmtMoney(cents);
}
function fmtInt(n) { return Number(n || 0).toLocaleString('en-US'); }
function fmtDate(iso) {
  if (!iso) return '—';
  const s = String(iso).slice(0, 10);
  const d = new Date(s + 'T00:00:00Z');
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}
function fmtDateShort(iso) {
  if (!iso) return '—';
  const s = String(iso).slice(0, 10);
  const d = new Date(s + 'T00:00:00Z');
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}
function fmtDateTime(iso) {
  if (!iso) return '—';
  const [dpart, tpart] = String(iso).split('T');
  if (!tpart) return fmtDate(dpart);
  const [hh, mm] = tpart.split(':').map(Number);
  const ampm = hh >= 12 ? 'PM' : 'AM';
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${fmtDateShort(dpart)}, ${h12}:${String(mm || 0).padStart(2, '0')} ${ampm}`;
}
function timeAgoDays(days) {
  if (days === null || days === undefined) return '';
  if (days === 0) return 'today';
  if (days === 1) return '1 day';
  return `${days} days`;
}
function parseDollarsToCents(raw) {
  const s = String(raw ?? '').replace(/[$,\s]/g, '');
  if (!s) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return NaN;
  return Math.round(Number(s) * 100);
}
function centsToInput(cents) { return (Number(cents || 0) / 100).toFixed(2); }
function initials(name) {
  const parts = String(name || '?').trim().split(/\s+/);
  return ((parts[0]?.[0] || '') + (parts.length > 1 ? parts[parts.length - 1][0] : (parts[0]?.[1] || ''))).toUpperCase();
}
function roleLabel(role) { return { INTAKE: 'Intake', ADJUSTER: 'Adjuster', SUPERVISOR: 'Supervisor', AUDITOR: 'Auditor' }[role] || role; }
function avatarClass(role) { return { INTAKE: 'sky', SUPERVISOR: 'brass', AUDITOR: 'plum' }[role] || ''; }
function avatar(name, role, extra = '') { return `<span class="avatar ${avatarClass(role)} ${extra}">${esc(initials(name))}</span>`; }
function statusLabel(status) { return ({ new: 'New', open: 'Open', decided: 'Decided', closed: 'Closed' })[status] || status; }
function statusPill(status) { return `<span class="pill pill-${esc(status)}"><span class="status-dot ${esc(status)}"></span>${esc(statusLabel(status))}</span>`; }
function payStatusPill(status) { return `<span class="pill pill-${esc(status)}">${esc(({ paid: 'Paid', waiting: 'Waiting', void: 'Void' })[status] || status)}</span>`; }
function flagPill(label, cls = 'pill-alert') { return `<span class="pill ${cls}">${esc(label)}</span>`; }
function plural(n, one, many) { return `${fmtInt(n)} ${n === 1 ? one : (many || one + 's')}`; }

/* ---------- App state ---------- */
const state = {
  me: null, meta: null, dashboard: null, film: false, signinRole: 'ADJUSTER', signinPeople: null,
  claimDetail: null, claimList: null, claimQuery: {}, selectedClaims: new Set(),
  customers: null, customerDetail: null, approvals: null, report: null, health: null,
  savedViews: null, routeSeq: 0, palette: { open: false, q: '', results: null, cursor: 0 }, filmAuto: false, filmSignedOnce: false
};
let metaPeopleByLogin = {};
let routeSeq = 0;

class ApiError extends Error {
  constructor(message, status, data) { super(message); this.name = 'ApiError'; this.status = status; this.data = data || {}; }
}

async function api(path, opts = {}) {
  const init = { method: opts.method || 'GET', headers: {}, credentials: 'same-origin' };
  if (opts.body !== undefined) { init.headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(opts.body); }
  let res;
  try { res = await fetch(path, init); }
  catch (err) { throw new ApiError('Could not reach the claims desk. Check that the server is running and try again.', 0, {}); }
  let data = null;
  const ct = res.headers.get('Content-Type') || '';
  if (ct.includes('application/json')) { try { data = await res.json(); } catch (_) { data = null; } }
  if (!res.ok) {
    const msg = (data && data.error) || `The request failed (${res.status}).`;
    const err = new ApiError(msg, res.status, data || {});
    if (res.status === 401 && state.me && !opts.noAuthRedirect) handleSessionExpired();
    throw err;
  }
  return data;
}

function toast(message, type = 'ok', timeout = 4600) {
  const root = $('#toasts');
  const el = document.createElement('div');
  el.className = `toast ${type === 'ok' ? '' : type}`;
  const ic = type === 'error' ? 'xCircle' : type === 'warn' ? 'alert' : 'checkCircle';
  el.innerHTML = `${icon(ic, 17)}<span>${esc(message)}</span><button class="toast-close" type="button" aria-label="Dismiss">${icon('x', 13)}</button>`;
  el.querySelector('.toast-close').addEventListener('click', () => el.remove());
  root.appendChild(el);
  setTimeout(() => { if (el.isConnected) el.remove(); }, timeout);
}

function captureFocus() {
  const el = document.activeElement;
  if (!el || !el.dataset || !el.dataset.focusKey) return null;
  const out = { key: el.dataset.focusKey };
  try { if (el.selectionStart !== null) { out.start = el.selectionStart; out.end = el.selectionEnd; } } catch (_) {}
  return out;
}
function restoreFocus(snap) {
  if (!snap) return;
  const el = document.querySelector(`[data-focus-key="${CSS.escape(snap.key)}"]`);
  if (!el) return;
  el.focus({ preventScroll: true });
  try { if (snap.start !== undefined && el.setSelectionRange) el.setSelectionRange(snap.start, snap.end); } catch (_) {}
}

function setNavOpen(open) { document.body.classList.toggle('nav-open', open); }

function handleSessionExpired() {
  if (state.film || state.filmAuto) return;
  state.me = null;
  closeModal(); closePalette();
  showSignIn('Your session ended. Choose your name to sign back in.');
}

/* ---------- Sign in ---------- */
const ROLE_ORDER = ['ADJUSTER', 'SUPERVISOR', 'INTAKE', 'AUDITOR'];
const ROLE_BLURB = { ADJUSTER: 'Work your own claims', SUPERVISOR: 'Lead a team and sign payments', INTAKE: 'Open claims and hand them on', AUDITOR: 'Read the whole book' };

async function loadSigninPeople() {
  if (state.signinPeople) return state.signinPeople;
  const data = await api('/api/signin-options', { noAuthRedirect: true });
  state.signinPeople = data.people;
  return data.people;
}

function showSignIn(message) {
  state.me = null;
  $('#app').classList.add('hidden');
  const root = $('#signin');
  root.classList.remove('hidden');
  renderSignIn(message);
  if (!state.signinPeople) {
    loadSigninPeople().then(() => { if (!state.me && state.signinPeople) renderSignIn(message); }).catch(() => {});
  }
}

function renderSignIn(message) {
  const root = $('#signin');
  const people = state.signinPeople || [];
  const role = ROLE_ORDER.includes(state.signinRole) ? state.signinRole : 'ADJUSTER';
  const counts = Object.fromEntries(ROLE_ORDER.map(r => [r, people.filter(p => p.role === r).length]));
  const shown = people.filter(p => p.role === role);
  root.innerHTML = `
    <section class="signin-art">
      <div class="signin-brand">
        <svg viewBox="0 0 40 40" width="38" height="38" aria-hidden="true"><rect width="40" height="40" rx="9" fill="#1f5a49"/><path d="M9 22.5c3.4-5.4 7.7-5.4 11 0 3.3-5.4 7.6-5.4 11 0" fill="none" stroke="#f4e9cf" stroke-width="2.2" stroke-linecap="round"/><path d="M9 28c3.4-4.2 7.7-4.2 11 0 3.3-4.2 7.6-4.2 11 0" fill="none" stroke="#c9a35f" stroke-width="1.8" stroke-linecap="round"/><path d="M20 7.5v8M15.8 11h8.4" stroke="#f4e9cf" stroke-width="2.2" stroke-linecap="round"/><path d="M20 7.2c1.7 1.5 3.4 1.8 4.6 1.5-.7 2-2.2 3.2-4.6 3.3-2.4-.1-3.9-1.3-4.6-3.3 1.2.3 2.9 0 4.6-1.5z" fill="#c9a35f"/></svg>
        <div><strong>Harbor &amp; Pine</strong><small>Mutual Insurance · Since 1948</small></div>
      </div>
      <div class="signin-copy">
        <div class="eyebrow">Claims Desk</div>
        <h1>Every claim, every note, <em>one calm place.</em></h1>
        <p>Twenty-two years of paper, spreadsheets and held-together patience — rebuilt around the people who do the work. Pick up where your desk left off.</p>
      </div>
      <div class="signin-art-foot">
        <div class="signin-stat"><strong>1,150</strong><span>claims in the book</span></div>
        <div class="signin-stat"><strong>3,950</strong><span>policies in force or run off</span></div>
        <div class="signin-stat"><strong>23</strong><span>people at work today</span></div>
      </div>
    </section>
    <section class="signin-panel">
      <div class="signin-panel-head">
        <div class="eyebrow">Wednesday, December 2, 2026</div>
        <h2>Who's at the desk?</h2>
        <p>Choose your name to sign in. What you see next is shaped by your role.</p>
      </div>
      <div class="role-tabs" role="tablist" aria-label="Role">
        ${ROLE_ORDER.map(r => `<button type="button" role="tab" class="role-tab ${r === role ? 'is-active' : ''}" data-action="signin-role" data-role="${r}" aria-selected="${r === role}">${roleLabel(r)}s <span class="n">${counts[r]}</span></button>`).join('')}
      </div>
      <div class="signin-people" data-signin-people>
        ${shown.map(p => `
          <button type="button" class="person-card" data-action="signin" data-id="${attr(p.id)}">
            ${avatar(p.name, p.role)}
            <span class="grow">
              <strong>${esc(p.name)}</strong>
              <small>${p.role === 'ADJUSTER' ? `${esc(p.team || '')} · pays up to ${fmtMoneyShort(p.paysUpToCents)}` : p.role === 'SUPERVISOR' ? `${esc(p.team || '')} · signs up to ${fmtMoneyShort(p.paysUpToCents)}` : ROLE_BLURB[p.role]}</small>
            </span>
            <span class="go">${icon('arrowRight', 16)}</span>
          </button>`).join('')}
      </div>
      <div class="form-error" id="signin-error" role="alert"></div>
      <div class="signin-foot">${icon('shield', 13)} <span>Claims, payments and notes stay inside Harbor &amp; Pine. Every change is logged.</span></div>
    </section>`;
  if (message) { const e = $('#signin-error'); if (e) e.textContent = message; }
}

async function doSignin(userId, opts = {}) {
  const errEl = $('#signin-error');
  if (errEl) errEl.textContent = '';
  $$('.person-card').forEach(b => { b.disabled = true; });
  try {
    const filmMode = state.filmAuto || state.film;
    const data = filmMode
      ? await api('/api/film/session', { method: 'POST', body: { userId, fresh: !state.filmSignedOnce }, noAuthRedirect: true })
      : await api('/api/session', { method: 'POST', body: { userId }, noAuthRedirect: true });
    if (data.film) state.filmSignedOnce = true;
    state.me = data.user;
    state.film = !!data.film;
    await enterApp();
  } catch (err) {
    if (errEl) errEl.textContent = err.message;
    $$('.person-card').forEach(b => { b.disabled = false; });
    if (err.status === 401 || err.status === 403) {
      state.signinPeople = null;
      try { await loadSigninPeople(); } catch (_) {}
      renderSignIn(err.message);
    }
  }
}

async function loadMeta() {
  state.meta = await api('/api/meta');
  state.me = state.meta.user;
  metaPeopleByLogin = {};
  for (const p of state.meta.people || []) metaPeopleByLogin[p.login] = p;
}
function personName(login) {
  if (!login) return '—';
  return (metaPeopleByLogin[login] && metaPeopleByLogin[login].name) || login;
}
function personByLogin(login) { return (state.meta?.people || []).find(p => p.login === login); }
function adjusterName(login) { return login ? personName(login) : 'Unassigned'; }

async function enterApp() {
  $('#signin').classList.add('hidden');
  $('#app').classList.remove('hidden');
  await loadMeta();
  state.dashboard = null;
  state.savedViews = null;
  renderShell();
  if (state.film) document.body.classList.add('film-mode');
  if (!location.hash || location.hash === '#' || location.hash === '#/') {
    history.replaceState(null, '', '#/today');
  }
  await renderRoute();
}

/* ---------- Shell ---------- */
function navItems() {
  const role = state.me.role;
  const items = [
    { id: 'today', label: 'Today', icon: 'today', href: '#/today' },
    { id: 'claims', label: 'Claims', icon: 'claims', href: '#/claims?open=1&sort=priority&dir=desc' },
    { id: 'customers', label: 'Customers', icon: 'customers', href: '#/customers' }
  ];
  if (role !== 'INTAKE') items.push({ id: 'approvals', label: 'Approvals', icon: 'approvals', href: '#/approvals', badge: state.approvalCount });
  if (role !== 'INTAKE') items.push({ id: 'reports', label: 'Reports', icon: 'reports', href: '#/reports' });
  items.push({ id: 'health', label: 'Data health', icon: 'health', href: '#/health', group: 'Reference' });
  return items;
}
function renderShell() {
  const role = state.me.role;
  const items = navItems();
  const navHtml = [];
  let lastGroup = null;
  for (const item of items) {
    if (item.group && item.group !== lastGroup) { navHtml.push(`<div class="nav-label">${esc(item.group)}</div>`); lastGroup = item.group; }
    if (item.id === 'claims' && lastGroup === null) { navHtml.push('<div class="nav-label">Your desk</div>'); lastGroup = 'Your desk'; }
    const badge = item.badge ? `<span class="count-badge">${item.badge}</span>` : '';
    navHtml.push(`<a class="nav-item" data-nav="${item.id}" href="${item.href}">${icon(item.icon, 17)}<span>${esc(item.label)}</span>${badge}</a>`);
  }
  $('#nav').innerHTML = navHtml.join('');
  $('#sidebar-foot').innerHTML = `
    <div class="sidebar-user">
      ${avatar(state.me.name, role)}
      <div><strong>${esc(state.me.name)}</strong><small>${esc(roleLabel(role))}${state.me.team ? ' · ' + esc(state.me.team) : ''}</small></div>
      <button type="button" class="icon-btn" data-action="logout" title="Sign out" aria-label="Sign out">${icon('logout', 16)}</button>
    </div>
    <div class="sidebar-note">${state.me.role === 'AUDITOR' ? 'Read-only view of the whole book.' : state.me.role === 'SUPERVISOR' ? `You see ${esc(state.me.team || 'your')} team's claims and sign payments up to ${fmtMoneyShort(state.me.paysUpToCents)}.` : state.me.role === 'ADJUSTER' ? `You see your own claims. Payments up to ${fmtMoneyShort(state.me.paysUpToCents)} go out without a second signature.` : 'Open claims, gather the facts and hand them to an adjuster.'}</div>`;
  $('#date-chip').textContent = `Business date · ${fmtDate(state.meta.businessDate)}`;
  setActiveNav(currentSection());
}
function setActiveNav(section) {
  const mapped = section === 'claim' ? 'claims' : section;
  $$('.nav-item').forEach(a => a.classList.toggle('is-active', a.dataset.nav === mapped));
}
async function refreshDashboardCounts() {
  if (!state.me || state.me.role === 'INTAKE') return;
  try {
    const d = state.dashboard || await api('/api/dashboard');
    state.dashboard = d;
    state.approvalCount = (d.approvals || []).length;
    const nav = $(`.nav-item[data-nav="approvals"]`);
    if (nav) {
      let b = nav.querySelector('.count-badge');
      if (state.approvalCount > 0) {
        if (!b) { b = document.createElement('span'); b.className = 'count-badge'; nav.appendChild(b); }
        b.textContent = String(state.approvalCount);
      } else if (b) b.remove();
    }
  } catch (_) {}
}
async function doLogout() {
  if (!state.filmAuto) { try { await api('/api/session', { method: 'DELETE', noAuthRedirect: true }); } catch (_) {} }
  state.me = null; state.meta = null; state.dashboard = null; state.savedViews = null; if (!state.filmAuto) state.signinPeople = null;
  closeModal(); closePalette();
  history.replaceState(null, '', location.pathname);
  showSignIn();
}

/* ---------- Router ---------- */
function parseRoute() {
  const raw = location.hash.replace(/^#\/?/, '');
  const qi = raw.indexOf('?');
  const path = qi >= 0 ? raw.slice(0, qi) : raw;
  const qs = qi >= 0 ? raw.slice(qi + 1) : '';
  const parts = path.split('/').filter(Boolean).map(p => { try { return decodeURIComponent(p); } catch (_) { return p; } });
  const params = {};
  for (const [k, v] of new URLSearchParams(qs)) params[k] = v;
  let section = parts[0] || 'today';
  let id = null;
  if (section === 'claims' && parts[1]) { id = parts[1]; section = 'claim'; }
  if (section === 'customers' && parts[1]) { id = parts[1]; section = 'customer'; }
  return { section, id, params, raw };
}
function currentSection() { return parseRoute().section; }
function navigate(hash, opts = {}) {
  if (opts.replace) {
    history.replaceState(null, '', hash);
    renderRoute();
  } else {
    if (location.hash === hash) renderRoute(); else location.hash = hash;
  }
}
function setCrumbs(parts) {
  $('#crumbs').innerHTML = parts.map((p, i) => `${i ? '<span class="sep">/</span>' : ''}${p.href ? `<a href="${p.href}">${esc(p.label)}</a>` : `<strong>${esc(p.label)}</strong>`}`).join('');
}

async function renderRoute() {
  if (!state.me) return;
  const seq = ++routeSeq;
  const route = parseRoute();
  setNavOpen(false);
  setActiveNav(route.section);
  const focusSnap = captureFocus();
  const view = $('#view');
  try {
    if (route.section === 'today') { setCrumbs([{ label: 'Today' }]); await renderToday(view, seq); }
    else if (route.section === 'claims') { setCrumbs([{ label: 'Claims', href: '#/claims' }, { label: 'All claims' }]); await renderClaimsList(view, seq, route); }
    else if (route.section === 'claim') { setCrumbs([{ label: 'Claims', href: '#/claims' }, { label: route.id }]); await renderClaim(view, seq, route); }
    else if (route.section === 'customers') { setCrumbs([{ label: 'Customers' }]); await renderCustomers(view, seq, route); }
    else if (route.section === 'customer') { setCrumbs([{ label: 'Customers', href: '#/customers' }, { label: route.id }]); await renderCustomer(view, seq, route); }
    else if (route.section === 'approvals') { setCrumbs([{ label: 'Approvals' }]); await renderApprovals(view, seq); }
    else if (route.section === 'reports') { setCrumbs([{ label: 'Reports' }]); await renderReports(view, seq); }
    else if (route.section === 'health') { setCrumbs([{ label: 'Data health' }]); await renderHealth(view, seq); }
    else { setCrumbs([{ label: 'Not found' }]); view.innerHTML = errorState('404', 'That page is not on the chart.', 'The link may be old, or the page may have moved.', '#/today', 'Back to Today'); }
  } catch (err) {
    if (seq !== routeSeq) return;
    if (err instanceof ApiError && err.status === 401) return;
    view.innerHTML = errorState(err.status || '!', err.status === 403 ? 'That desk is not yours to see.' : err.status === 404 ? 'We could not find that record.' : 'Something went wrong.', err.message || 'Try again in a moment.', true);
  }
  if (seq === routeSeq) {
    restoreFocus(focusSnap);
    if (!focusSnap) view.scrollTop = 0;
  }
}
function errorState(code, title, msg, href, label) {
  return `<div class="view-inner"><div class="error-state"><div class="code">${esc(code)}</div><h2>${esc(title)}</h2><p>${esc(msg)}</p>${href ? `<a class="btn btn-primary" href="${href}">${esc(label || 'Go back')}</a>` : `<button class="btn btn-primary" data-action="reload-route">${icon('refresh', 15)} Try again</button>`}</div></div>`;
}
function skeletonPage() {
  return `<div class="view-inner"><div class="skeleton sk-title"></div><div class="skeleton sk-card"></div><div class="skeleton sk-card"></div><div class="skeleton sk-card"></div></div>`;
}

/* ---------- Today ---------- */
function greetingWord() {
  if (state.film || state.filmAuto) return 'Good morning';
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}
async function renderToday(view, seq) {
  view.innerHTML = skeletonPage();
  const d = await api('/api/dashboard');
  if (seq !== routeSeq) return;
  state.dashboard = d;
  state.approvalCount = (d.approvals || []).length;
  renderShell();
  setActiveNav('today');
  const role = state.me.role;
  const name = state.me.name.split(' ')[0];
  const c = d.counts || {};
  let sub = '';
  if (role === 'ADJUSTER') sub = `You have ${plural(c.openClaims || 0, 'open claim')} on your desk, ${c.overdueClaims || 0} of them quiet for more than 30 days. Start with these three.`;
  else if (role === 'SUPERVISOR') sub = `Your team has ${plural(c.openClaims || 0, 'open claim')}. ${c.waitingApprovals || 0} ${c.waitingApprovals === 1 ? 'payment is' : 'payments are'} waiting for a signature, and ${c.needsReassignment || 0} ${c.needsReassignment === 1 ? 'claim needs' : 'claims need'} a new owner.`;
  else if (role === 'INTAKE') sub = `${c.newUnassigned || 0} new ${c.newUnassigned === 1 ? 'claim has' : 'claims have'} no adjuster yet. Open the story, check the basics and hand each one on.`;
  else sub = `A read-only view across the whole book: ${plural(c.openClaims || 0, 'open claim')} and ${plural(c.overdueClaims || 0, 'overdue claim')}. Queues below lead straight to the work.`;

  const kpis = role === 'INTAKE' ? [
    { label: 'Open claims', value: fmtInt(c.openClaims || 0), note: 'Everything not closed', href: '#/claims?open=1&sort=priority&dir=desc', accent: true },
    { label: 'New · unassigned', value: fmtInt(c.newUnassigned || 0), note: 'Waiting for an adjuster', href: '#/claims?status=new&adjuster=unassigned&sort=reported&dir=asc' },
    { label: 'Ready to hand on', value: fmtInt(c.readyToHand || 0), note: 'New, already assigned', href: '#/claims?status=new&assigned=1&sort=reported&dir=asc' },
    { label: 'Coverage concerns', value: fmtInt(c.coverageConcerns || 0), note: 'Open and not covered', href: '#/claims?open=1&coveredConcern=1' }
  ] : [
    { label: 'Open claims', value: fmtInt((d.report || {}).openClaims || 0), note: role === 'ADJUSTER' ? 'On your desk' : role === 'SUPERVISOR' ? `${state.me.team} team` : 'Whole book', href: '#/claims?open=1&sort=priority&dir=desc', accent: true },
    { label: 'Open reserve', value: fmtMoneyShort((d.report || {}).openReserveCents || 0), note: 'Set aside on open claims', href: '#/claims?open=1&sort=reserve&dir=desc' },
    { label: 'Paid, net', value: fmtMoneyShort((d.report || {}).paidCents || 0), note: 'After recoveries, all years', href: '#/claims?sort=paid&dir=desc' },
    { label: 'Overdue', value: fmtInt((d.report || {}).overdueClaims || 0), note: 'Quiet for more than 30 days', href: '#/claims?open=1&overdue=1&sort=activity&dir=asc' }
  ];

  const moneyLabel = role === 'INTAKE' ? 'Reserve' : 'Reserve';
  const startHtml = (d.startHere || []).length ? d.startHere.map((i, idx) => {
    const r1 = (i.priorityReasons || [])[0] || { label: 'Open', detail: '' };
    const r2 = (i.priorityReasons || [])[1];
    return `<a class="start-card" href="#/claims/${encodeURIComponent(i.id)}">
      <span class="rank">${idx + 1}</span>
      <div>
        <h3>${esc(i.customerName)}</h3>
        <div class="claim-line"><span class="mono strong">${esc(i.id)}</span> ${statusPill(i.status)} ${i.covered ? '' : flagPill('Not covered')} ${i.possibleDuplicate ? flagPill('Possible duplicate', 'pill-warn') : ''} <span>${esc(i.lossLabel)}</span></div>
      </div>
      <div class="why">
        <div class="reason">${esc(r1.label)}</div>
        <small>${esc(r1.detail || '')}${r2 ? ' · ' + esc(r2.label) : ''}</small>
      </div>
      <div class="money">
        ${role === 'INTAKE' ? `<strong>${esc(i.ageDays)} days old</strong><small>${i.overdue ? `quiet ${esc(i.inactiveDays)}d · reported ${esc(fmtDateShort(i.reportedDate))}` : `reported ${esc(fmtDateShort(i.reportedDate))}`}</small>` : `<strong>${fmtMoney(i.reserveCents)}</strong><small>${esc(role === 'ADJUSTER' ? 'your reserve' : 'reserve')} · ${esc(i.ageDays)}d old</small>`}
      </div>
    </a>`;
  }).join('') : `<div class="panel"><div class="empty"><div class="empty-icon">${icon('checkCircle', 20)}</div><strong>Nothing urgent on your desk</strong>Every open claim is moving along. Browse the full list if you want to pull work forward.</div></div>`;

  const teamHtml = (d.team && d.team.length) ? `
    <div class="panel" style="margin-top:16px">
      <div class="panel-head"><h3>${role === 'AUDITOR' ? 'Adjusters and supervisors by office' : `${esc(state.me.team)} team at a glance`}</h3><span class="small muted">${d.team.length} people</span></div>
      <div style="max-height:360px;overflow:auto">
        <table class="mini-table">
          <thead><tr><th>Person</th><th class="right">Open</th><th class="right">Overdue</th><th class="right">Waiting</th><th class="right">Reserve</th></tr></thead>
          <tbody>
            ${d.team.map(t => `<tr class="${t.active ? '' : 'delayed-row'}">
              <td><div class="row gap-6">${avatar(t.name, t.role)}<div><strong>${esc(t.name)}</strong>${t.active ? '' : ` <span class="pill pill-alert">Left ${esc(fmtDateShort(t.left))}</span>`}<div class="small muted">${esc(roleLabel(t.role))}${t.needsReassignment ? ` · ${t.needsReassignment} to reassign` : ''}</div></div></div></td>
              <td class="right num">${t.openClaims}</td>
              <td class="right num ${t.overdueClaims ? 'delayed-row strong' : ''}">${t.overdueClaims}</td>
              <td class="right num">${t.waitingPayments || '—'}</td>
              <td class="right num">${fmtMoneyShort(t.reserveCents)}</td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>` : '';

  const approvals = d.approvals || [];
  const approvalPanel = role === 'INTAKE' ? `
    <div class="panel queue-card">
      <div class="panel-head"><h3>Ready to hand on</h3><span class="small muted">${(d.queues.readyToHand || []).length} shown</span></div>
      ${(d.queues.readyToHand || []).length ? d.queues.readyToHand.slice(0, 6).map(i => `<a class="queue-row" href="#/claims/${encodeURIComponent(i.id)}">
        <div class="qmain"><strong>${esc(i.customerName)}</strong><small><span class="mono">${esc(i.id)}</span> · ${esc(i.adjusterName || 'Unassigned')} · ${esc(i.ageDays)}d</small></div>
        ${statusPill(i.status)}
      </a>`).join('') : `<div class="empty small">No new claims are waiting to be handed on.</div>`}
      <div class="panel-foot"><a href="#/claims?status=new&sort=reported&dir=asc" class="link-btn">Open new claims ${icon('arrowRight', 12)}</a></div>
    </div>
    <div class="panel queue-card">
      <div class="panel-head"><h3>Coverage worth a second look</h3><span class="small muted">Open · not covered</span></div>
      ${(d.queues.coverageConcerns || []).length ? d.queues.coverageConcerns.slice(0, 5).map(i => `<a class="queue-row" href="#/claims/${encodeURIComponent(i.id)}">
        <div class="qmain"><strong>${esc(i.customerName)}</strong><small><span class="mono">${esc(i.id)}</span> · ${esc(i.coverageSummary)}</small></div>
        <span class="pill pill-alert">Not covered</span>
      </a>`).join('') : `<div class="empty small">No open claims have a coverage concern.</div>`}
    </div>` : `
    <div class="panel queue-card">
      <div class="panel-head"><h3>${role === 'ADJUSTER' ? 'Waiting on a signature' : 'Waiting for your signature'}</h3>${approvals.length ? `<span class="pill pill-waiting">${approvals.length}</span>` : ''}</div>
      ${approvals.length ? approvals.slice(0, 6).map(a => `<a class="queue-row" href="#/approvals">
        <div class="qmain"><strong>${esc(a.payee)}</strong><small><span class="mono">${esc(a.claimId)}</span> · ${esc(a.customerName)} · entered by ${esc(a.enteredByName || a.enteredBy || '—')}</small>${a.reason ? `<small class="warn">${esc(a.reason)}</small>` : ''}</div>
        <div class="qamt">${fmtMoney(a.amountCents)}<small class="muted"> waiting</small></div>
      </a>`).join('') : `<div class="empty"><div class="empty-icon">${icon('checkCircle', 19)}</div><strong>No payments waiting</strong>${role === 'ADJUSTER' ? 'Payments above your limit will appear here once entered.' : 'Everything entered by your team has been signed or paid within limit.'}</div>`}
      <div class="panel-foot"><a href="#/approvals" class="link-btn">Open approvals ${icon('arrowRight', 12)}</a></div>
    </div>
    <div class="panel queue-card">
      <div class="panel-head"><h3>Queues at a glance</h3><span class="small muted">Click to open in Claims</span></div>
      <div class="summary-tiles">
        <a class="summary-tile ${c.decidedClaims ? '' : ''}" href="#/claims?status=decided&sort=priority&dir=desc"><strong>${c.decidedClaims || 0}</strong><span>Decided, ready to pay or close</span></a>
        <a class="summary-tile ${c.needsReassignment ? 'alert' : ''}" href="#/claims?open=1&needsReassignment=1&sort=reported&dir=asc"><strong>${c.needsReassignment || 0}</strong><span>Need a new adjuster</span></a>
        <a class="summary-tile" href="#/claims?open=1&adjuster=unassigned&sort=reported&dir=asc"><strong>${c.unassigned || 0}</strong><span>Open and unassigned</span></a>
        <a class="summary-tile ${c.coverageConcerns ? 'alert' : ''}" href="#/claims?open=1&coveredConcern=1&sort=reported&dir=desc"><strong>${c.coverageConcerns || 0}</strong><span>Open coverage concerns</span></a>
        <a class="summary-tile" href="#/claims?open=1&overLimit=1"><strong>${c.overLimit || 0}</strong><span>Over policy limit</span></a>
        <a class="summary-tile" href="#/claims?open=1&overdue=1&sort=activity&dir=asc"><strong>${c.overdueClaims || 0}</strong><span>Overdue · quiet 30+ days</span></a>
      </div>
    </div>`;

  const intakeQueues = role === 'INTAKE' ? `
    <div class="panel queue-card">
      <div class="panel-head"><h3>New, not yet assigned</h3><a class="small link-btn" href="#/claims?status=new&adjuster=unassigned&sort=reported&dir=asc">See all ${c.newUnassigned || 0}</a></div>
      ${(d.queues.newUnassigned || []).slice(0, 7).map(i => `<a class="queue-row" href="#/claims/${encodeURIComponent(i.id)}">
        <div class="qmain"><strong>${esc(i.customerName)}</strong><small><span class="mono">${esc(i.id)}</span> · ${esc(i.lossLabel)} · reported ${esc(fmtDateShort(i.reportedDate))}</small></div>
        <span class="small muted nowrap">${esc(i.ageDays)}d</span>
      </a>`).join('') || `<div class="empty small">Every new claim has an owner.</div>`}
    </div>` : '';

  view.innerHTML = `<div class="view-inner">
    <section class="greeting-band">
      <div>
        <div class="eyebrow">${esc(fmtDate(d.businessDate))} · ${esc(roleLabel(role))}${state.me.team ? ' · ' + esc(state.me.team) : ''}</div>
        <h1>${greetingWord()}, ${esc(name)}.</h1>
        <p>${esc(sub)}</p>
      </div>
      <div class="greeting-meta">
        <div><strong>${fmtInt(c.openClaims || 0)}</strong><span>Open claims</span></div>
        <div><strong>${fmtDateShort(d.asOf)}</strong><span>Books as of</span></div>
      </div>
    </section>
    <div class="kpi-grid">${kpis.map(k => `<a class="kpi ${k.accent ? 'accent' : ''}" href="${k.href}"><span class="eyebrow">${esc(k.label)}</span><span class="kpi-value">${esc(k.value)}</span><span class="kpi-note">${esc(k.note)}</span></a>`).join('')}</div>
    <div class="dash-grid">
      <div>
        <div class="section-title-row"><h2>Start here<span class="hint">The three claims that most need a hand today</span></h2></div>
        <div class="start-list">${startHtml}</div>
        ${intakeQueues}
        ${teamHtml}
      </div>
      <div>${approvalPanel}</div>
    </div>
  </div>`;
}

/* ---------- Claims list ---------- */
const CLAIM_FILTER_DEFS = [
  ['q', 'Search'], ['open', 'Open only'], ['status', 'Status'], ['overdue', 'Overdue'], ['waiting', 'Waiting payment'],
  ['covered', 'Coverage'], ['coveredConcern', 'Coverage concern'], ['needsAction', 'Needs action'], ['possibleDuplicate', 'Possible duplicate'],
  ['overLimit', 'Over limit'], ['staleReserve', 'Stale reserve'], ['hasPaid', 'Has payments'], ['age', 'Age'], ['product', 'Product'],
  ['loss', 'Loss'], ['office', 'Office'], ['adjuster', 'Adjuster'], ['assigned', 'Assigned']
];
const CLAIM_FLAG_KEYS = ['needsAction', 'possibleDuplicate', 'overLimit', 'staleReserve', 'coveredConcern', 'hasPaid'];
const STOP_WORDS = { open: 'Open only', overdue: 'Overdue', waiting: 'Waiting payment', coveredConcern: 'Coverage concern', needsAction: 'Needs action', possibleDuplicate: 'Possible duplicate', overLimit: 'Over limit', staleReserve: 'Stale reserve', hasPaid: 'Has payments', assigned: 'Has adjuster' };

function claimsHash(q) {
  const sp = new URLSearchParams();
  for (const key of ['q', 'open', 'status', 'overdue', 'waiting', ...CLAIM_FLAG_KEYS, 'covered', 'age', 'product', 'loss', 'office', 'adjuster', 'assigned', 'sort', 'dir', 'page']) {
    const v = q[key];
    if (v === undefined || v === null || v === '' || (key === 'page' && String(v) === '0')) continue;
    sp.set(key, String(v));
  }
  const s = sp.toString();
  return '#/claims' + (s ? '?' + s : '');
}
function updateClaimQuery(patch, opts = {}) {
  const route = parseRoute();
  const q = { ...(route.section === 'claims' ? route.params : {}) };
  for (const [k, v] of Object.entries(patch)) {
    if (v === '' || v === null || v === undefined) delete q[k]; else q[k] = String(v);
  }
  if (!('page' in patch)) q.page = '0';
  if (q.page === '0') delete q.page;
  navigate(claimsHash(q), { replace: opts.replace !== false });
}
function queryWithFilters(params) {
  const q = {};
  for (const [k, v] of Object.entries(params)) if (v !== '') q[k] = v;
  return q;
}
async function ensureSavedViews(force = false) {
  if (state.savedViews && !force) return state.savedViews;
  try { const d = await api('/api/views'); state.savedViews = d.items || []; } catch (_) { state.savedViews = []; }
  return state.savedViews;
}
function claimFilterLabel(key, value) {
  if (key === 'q') return `Search: “${value}”`;
  if (key === 'status') return `Status: ${String(value).split(',').map(statusLabel).join(', ')}`;
  if (key === 'adjuster') {
    if (value === 'unassigned') return 'Adjuster: Unassigned';
    if (value === 'me') return 'Adjuster: Me';
    return `Adjuster: ${String(value).split(',').map(adjusterName).join(', ')}`;
  }
  if (key === 'covered') return value === '1' || value === 'true' ? 'Covered' : 'Not covered';
  if (key === 'age') return `Age: ${String(value).split(',').join(', ')} days`;
  if (key === 'product') return `Product: ${(state.meta.productLabels || {})[value] || value}`;
  if (key === 'loss') return `Loss: ${(state.meta.losses || {})[value] || value}`;
  if (key === 'office') return `Office: ${value}`;
  return STOP_WORDS[key] || key;
}
function claimExtraFilterCount(params) {
  let n = 0;
  for (const k of ['covered', 'age', 'product', 'loss', 'office', 'adjuster', 'assigned', ...CLAIM_FLAG_KEYS]) if (params[k]) n++;
  return n;
}

async function renderClaimsList(view, seq, route) {
  const params = queryWithFilters(route.params);
  const page = Math.max(0, parseInt(params.page || '0', 10) || 0);
  const apiSp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) { if (k !== 'page') apiSp.set(k, v); }
  apiSp.set('limit', '100'); apiSp.set('offset', String(page * 100));
  const [data, views] = await Promise.all([api('/api/claims?' + apiSp.toString()), ensureSavedViews()]);
  if (seq !== routeSeq) return;
  state.claimList = data;
  state.claimQuery = params;
  state.selectedClaims = new Set();
  const items = data.items || [];
  state.currentClaims = new Map(items.map(i => [i.id, i]));
  const total = data.total || 0;
  const size = 100;
  const totalPages = Math.max(1, Math.ceil(total / size));
  const sort = params.sort || 'reported';
  const dir = params.dir || 'desc';
  const extraCount = claimExtraFilterCount(params);
  const isIntake = state.me.role === 'INTAKE';
  const canCreate = state.me.role === 'INTAKE' || state.me.role === 'SUPERVISOR';
  const sum = data.summary || {};
  const activeChips = [];
  for (const [key, _label] of CLAIM_FILTER_DEFS) {
    if (params[key] !== undefined && params[key] !== '') activeChips.push({ key, label: claimFilterLabel(key, params[key]) });
  }
  const selectedFlag = CLAIM_FLAG_KEYS.find(k => params[k] === '1' || params[k] === 'true') || '';
  const selectedAdjuster = params.adjuster || '';
  const adjusterOptions = (state.meta.people || []).filter(p => p.role === 'ADJUSTER');
  const adjusterTeams = [...new Set(adjusterOptions.map(p => p.team))].sort();
  const activeStatus = params.status || '';
  const isAll = !params.q && !params.open && !activeStatus && !params.overdue && !params.waiting && !selectedFlag && !params.covered && !params.age && !params.product && !params.loss && !params.office && !selectedAdjuster && !params.assigned;

  function sortTh(key, label, cls = '') {
    const active = (key === 'reported' && !params.sort) || sort === key;
    const usesDefault = key === 'reported';
    const curDir = params.dir || 'desc';
    const textKeys = ['claim', 'customer', 'policy', 'product', 'loss', 'office', 'adjuster', 'status', 'covered'];
    const nextDir = active ? (curDir === 'asc' ? 'desc' : 'asc') : (textKeys.includes(key) ? 'asc' : 'desc');
    const ind = active ? `<span class="sort-ind">${curDir === 'asc' ? '▲' : '▼'}</span>` : '';
    return `<th class="sortable ${cls}" data-action="claim-sort" data-sort="${key}" data-dir="${nextDir}" title="Sort by ${attr(label)}">${esc(label)}${ind}</th>`;
  }
  function statusChip(label, active, dataAttrs, count) {
    return `<button type="button" class="chip ${active ? 'is-on' : ''}" data-action="claim-chip" ${dataAttrs}>${esc(label)}${count !== undefined ? ` <span class="n">${count}</span>` : ''}</button>`;
  }
  const statusChips = [
    statusChip('All', isAll, 'data-chip="all"'),
    statusChip('Open', params.open === '1', 'data-chip="open"', sum.openClaims),
    statusChip('New', activeStatus === 'new', 'data-chip="status" data-value="new"'),
    statusChip('Decided', activeStatus === 'decided', 'data-chip="status" data-value="decided"'),
    statusChip('Closed', activeStatus === 'closed', 'data-chip="status" data-value="closed"'),
    statusChip('Overdue', params.overdue === '1', 'data-chip="overdue"', sum.overdueClaims),
    statusChip('Waiting', params.waiting === '1', 'data-chip="waiting"', sum.waitingPayments)
  ].join('');

  const rowsHtml = items.map(i => {
    const waiting = i.waiting_count > 0;
    const flags = [
      waiting ? '<span class="row-flag wait" title="Payment waiting for signature">SIG</span>' : '',
      i.possibleDuplicate ? '<span class="row-flag" title="Possible duplicate claim">DUP</span>' : '',
      i.needsReassignment ? '<span class="row-flag" title="Assigned to a former adjuster">MOVE</span>' : '',
      !i.covered ? '<span class="row-flag" title="Loss is not covered">NC</span>' : ''
    ].join('');
    const ageCell = i.status === 'closed'
      ? `<span class="num">${i.ageDays}d</span><small>Closed ${esc(fmtDateShort(i.closedDate))}</small>`
      : `<span class="num">${i.ageDays}d</span><small>${i.overdue ? `Overdue · ${i.inactiveDays}d quiet` : `Active ${esc(fmtDateShort(i.lastActivityDate))}`}</small>`;
    return `<tr data-action="open-claim" data-id="${attr(i.id)}" class="${state.selectedClaims.has(i.id) ? 'is-selected' : ''}">
      <td class="col-check"><input type="checkbox" data-claim-check data-id="${attr(i.id)}" aria-label="Select claim ${attr(i.id)}" ${state.selectedClaims.has(i.id) ? 'checked' : ''}></td>
      <td><span class="col-id">${esc(i.id)}</span>${flags}</td>
      <td>${statusPill(i.status)}${i.overdue ? ' <span class="pill pill-alert">Overdue</span>' : ''}</td>
      <td><span class="cell-main">${esc(i.customerName)}</span><span class="cell-sub">${esc(i.customerTown || '—')}</span></td>
      <td><span class="mono">${esc(i.policyId)}</span><span class="cell-sub">${esc(i.productLabel)}</span></td>
      <td>${esc(i.lossLabel)}<span class="cell-sub">${esc(fmtDateShort(i.lossDate))}</span></td>
      <td>${i.adjusterId ? esc(i.adjusterName || i.adjusterId) : '<span class="muted">Unassigned</span>'}${i.needsReassignment ? ' <span class="pill pill-alert">Left</span>' : ''}<span class="cell-sub">${esc(i.office)}</span></td>
      ${isIntake ? '' : `<td class="money">${fmtMoney(i.reserveCents)}</td>`}
      ${isIntake ? '' : `<td class="money">${i.paidCents ? fmtMoney(i.paidCents) : '<span class="muted">—</span>'}</td>`}
      <td class="age-cell ${i.overdue ? 'is-overdue' : ''}">${ageCell}</td>
    </tr>`;
  }).join('');

  const pageBtn = (label, p, active = false, disabled = false, aria = '') => `<button type="button" class="page-btn ${active ? 'is-active' : ''}" ${disabled ? 'disabled' : `data-action="claim-page" data-page="${p}"`} ${aria ? `aria-label="${attr(aria)}"` : ''}>${label}</button>`;
  function paginationHtml() {
    if (totalPages <= 1) return '';
    const nums = [];
    const start = Math.max(0, Math.min(page - 2, totalPages - 5));
    const end = Math.min(totalPages, start + 5);
    for (let p = start; p < end; p++) nums.push(pageBtn(String(p + 1), p, p === page));
    return `<div class="pagination">${pageBtn(icon('chevronLeft', 14), page - 1, false, page === 0, 'Previous page')}${start > 0 ? pageBtn('1', 0) + (start > 1 ? '<span class="muted small">…</span>' : '') : ''}${nums.join('')}${end < totalPages ? (end < totalPages - 1 ? '<span class="muted small">…</span>' : '') + pageBtn(String(totalPages), totalPages - 1) : ''}${pageBtn(icon('chevronRight', 14), page + 1, false, page >= totalPages - 1, 'Next page')}</div>`;
  }
  const rangeText = total === 0 ? 'No claims' : `Showing ${fmtInt(page * size + 1)}–${fmtInt(Math.min(total, page * size + items.length))} of ${fmtInt(total)}`;
  const savedSelect = `<select class="select" data-claim-view aria-label="Saved views" data-focus-key="saved-view"><option value="">Saved views</option>${views.map(v => `<option value="${v.id}">${esc(v.name)}</option>`).join('')}</select>`;
  const selectedViewId = views.find(v => JSON.stringify(v.query) === JSON.stringify(Object.fromEntries(Object.entries(params).filter(([k]) => k !== 'page'))))?.id;
  const moreOpen = !!state.moreOpenFilters;

  view.innerHTML = `<div class="view-inner">
    <div class="page-head claims-head">
      <div>
        <div class="eyebrow">Claims book</div>
        <h1 class="page-title">Claims</h1>
        <p class="page-sub">${esc(roleLabel(state.me.role))} view · ${isIntake ? 'money columns are hidden for intake' : state.me.role === 'AUDITOR' ? 'all offices, read-only' : state.me.role === 'SUPERVISOR' ? `${esc(state.me.team)} team only` : 'your own desk only'} · books as of ${esc(fmtDate(data.asOf))}</p>
      </div>
      <div class="page-actions">
        ${canCreate ? `<button type="button" class="btn btn-primary" data-action="new-claim">${icon('plus', 15)} New claim</button>` : ''}
        <button type="button" class="btn btn-secondary" data-action="export-claims">${icon('download', 15)} Export view</button>
      </div>
    </div>
    <div class="summary-strip">
      <div class="stat"><span>In this view</span><strong>${fmtInt(sum.count || 0)}</strong></div>
      <div class="stat"><span>Open</span><strong>${fmtInt(sum.openClaims || 0)}</strong></div>
      ${isIntake ? '' : `<div class="stat"><span>Open reserve</span><strong>${fmtMoney(sum.openReserveCents || 0)}</strong></div>`}
      ${isIntake ? '' : `<div class="stat"><span>Paid, net</span><strong>${fmtMoney(sum.paidCents || 0)}</strong></div>`}
      <div class="stat"><span>Overdue</span><strong>${fmtInt(sum.overdueClaims || 0)}</strong></div>
      ${isIntake ? '' : `<div class="stat"><span>Waiting payments</span><strong>${fmtInt(sum.waitingPayments || 0)}</strong></div>`}
    </div>
    <div class="claims-shell">
      <div class="filter-bar">
        <div class="input-wrap filter-search">
          ${icon('search', 15)}
          <input class="input" type="search" placeholder="Search claim, customer, policy, town…" value="${attr(params.q || '')}" data-claim-search data-focus-key="claim-search" autocomplete="off" aria-label="Search claims">
        </div>
        <div class="filter-chips">${statusChips}</div>
        <div class="grow"></div>
        ${savedSelect}
        <button type="button" class="icon-btn" data-action="save-view" title="Save this view" aria-label="Save this view">${icon('bookmark', 16)}</button>
        <button type="button" class="btn btn-secondary btn-sm" data-action="toggle-more-filters" aria-expanded="${moreOpen}">${icon('sliders', 14)} Filters${extraCount ? ` <span class="count-badge">${extraCount}</span>` : ''}</button>
      </div>
      <div class="filter-more ${moreOpen ? '' : 'hidden'}" id="filter-more">
        <div class="field"><label for="fm-covered">Coverage</label><select class="select" id="fm-covered" data-claim-filter="covered"><option value="">Any coverage</option><option value="1" ${params.covered === '1' ? 'selected' : ''}>Covered</option><option value="0" ${params.covered === '0' ? 'selected' : ''}>Not covered</option></select></div>
        <div class="field"><label for="fm-product">Product</label><select class="select" id="fm-product" data-claim-filter="product"><option value="">All products</option>${(state.meta.products || []).map(p => `<option value="${p}" ${params.product === p ? 'selected' : ''}>${esc(state.meta.productLabels[p] || p)}</option>`).join('')}</select></div>
        <div class="field"><label for="fm-loss">Kind of loss</label><select class="select" id="fm-loss" data-claim-filter="loss"><option value="">All losses</option>${(state.meta.codes?.loss || Object.keys(state.meta.losses || {})).map(l => `<option value="${l}" ${params.loss === l ? 'selected' : ''}>${esc(state.meta.losses[l] || l)}</option>`).join('')}</select></div>
        <div class="field"><label for="fm-age">Claim age</label><select class="select" id="fm-age" data-claim-filter="age"><option value="">Any age</option>${(state.meta.ageBuckets || []).map(b => `<option value="${b.key}" ${params.age === b.key ? 'selected' : ''}>${esc(b.label)}</option>`).join('')}</select></div>
        ${state.me.role === 'AUDITOR' ? `<div class="field"><label for="fm-office">Office</label><select class="select" id="fm-office" data-claim-filter="office"><option value="">All offices</option>${(state.meta.offices || []).map(o => `<option value="${o}" ${params.office === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></div>` : ''}
        ${state.me.role !== 'ADJUSTER' ? `<div class="field"><label for="fm-adjuster">Adjuster</label><select class="select" id="fm-adjuster" data-claim-filter="adjuster"><option value="">Anyone</option><option value="me" ${selectedAdjuster === 'me' ? 'selected' : ''}>Me</option><option value="unassigned" ${selectedAdjuster === 'unassigned' ? 'selected' : ''}>Unassigned</option>${adjusterTeams.map(t => `<optgroup label="${attr(t)}">${adjusterOptions.filter(p => p.team === t).map(p => `<option value="${attr(p.login)}" ${selectedAdjuster === p.login ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</optgroup>`).join('')}</select></div>` : ''}
        <div class="field"><label for="fm-flag">Special</label><select class="select" id="fm-flag" data-claim-filter="flag"><option value="">Nothing special</option><option value="needsAction" ${selectedFlag === 'needsAction' ? 'selected' : ''}>Needs action</option><option value="possibleDuplicate" ${selectedFlag === 'possibleDuplicate' ? 'selected' : ''}>Possible duplicate</option>${isIntake ? '' : `<option value="overLimit" ${selectedFlag === 'overLimit' ? 'selected' : ''}>Over policy limit</option><option value="staleReserve" ${selectedFlag === 'staleReserve' ? 'selected' : ''}>Closed with a reserve</option>`}<option value="coveredConcern" ${selectedFlag === 'coveredConcern' ? 'selected' : ''}>Open &amp; not covered</option>${isIntake ? '' : `<option value="hasPaid" ${selectedFlag === 'hasPaid' ? 'selected' : ''}>Has payments</option>`}</select></div>
        <div class="field"><label for="fm-sort">Sort by</label><select class="select" id="fm-sort" data-claim-sort-select><option value="reported" ${sort === 'reported' ? 'selected' : ''}>Reported date</option><option value="priority" ${sort === 'priority' ? 'selected' : ''}>Priority</option><option value="activity" ${sort === 'activity' ? 'selected' : ''}>Last activity</option><option value="age" ${sort === 'age' ? 'selected' : ''}>Age</option>${isIntake ? '' : `<option value="reserve" ${sort === 'reserve' ? 'selected' : ''}>Reserve</option><option value="paid" ${sort === 'paid' ? 'selected' : ''}>Paid, net</option>`}<option value="claim" ${sort === 'claim' ? 'selected' : ''}>Claim number</option><option value="customer" ${sort === 'customer' ? 'selected' : ''}>Customer</option></select></div>
        <div class="field"><label for="fm-dir">Direction</label><select class="select" id="fm-dir" data-claim-dir-select><option value="desc" ${dir === 'desc' ? 'selected' : ''}>Descending</option><option value="asc" ${dir === 'asc' ? 'selected' : ''}>Ascending</option></select></div>
        <div class="filter-more-foot"><span class="small muted">Filters apply to the API query, the summary strip and the export.</span><button type="button" class="btn btn-ghost btn-sm" data-action="claim-clear-filters">${icon('x', 13)} Clear all filters</button></div>
      </div>
      <div class="active-filters">${activeChips.map(ch => `<span class="fchip">${esc(ch.label)}<button type="button" data-action="claim-remove-filter" data-key="${attr(ch.key)}" aria-label="Remove ${attr(ch.label)}">${icon('x', 11)}</button></span>`).join('')}${activeChips.length ? `<button type="button" class="link-btn small" data-action="claim-clear-filters" style="margin-left:4px">Clear all</button>` : ''}</div>
      <div id="bulk-bar"></div>
      <div class="table-wrap">
        ${items.length ? `<table class="claims-table">
          <thead><tr>
            <th class="col-check"><input type="checkbox" id="claim-check-all" aria-label="Select all claims on this page"></th>
            ${sortTh('claim', 'Claim')}${sortTh('status', 'Status')}${sortTh('customer', 'Customer')}${sortTh('policy', 'Policy')}${sortTh('loss', 'Loss')}${sortTh('adjuster', 'Adjuster')}${isIntake ? '' : sortTh('reserve', 'Reserve', 'money')}${isIntake ? '' : sortTh('paid', 'Paid (net)', 'money')}${sortTh('activity', 'Age / last activity')}
          </tr></thead>
          <tbody>${rowsHtml}</tbody>
        </table>` : `<div class="empty"><div class="empty-icon">${icon('search', 19)}</div><strong>No claims match this view</strong>Try a different word, loosen a filter, or clear them all.<div class="mt-12"><button type="button" class="btn btn-secondary btn-sm" data-action="claim-clear-filters">Clear all filters</button></div></div>`}
      </div>
      <div class="table-foot"><span>${esc(rangeText)}${total > size ? ' · exports include every claim in this view' : ''}</span>${paginationHtml()}</div>
    </div>
  </div>`;
  updateBulkUI();
}

/* ---------- Claim workspace ---------- */
function supervisorCanApprovePayment(p) {
  if (state.me.role !== 'SUPERVISOR') return false;
  if (!p || p.status !== 'waiting' || p.kind !== 'payment') return false;
  if (p.enteredBy === state.me.login) return false;
  if (p.claimOffice && p.claimOffice !== state.me.team) return false;
  const lim = state.me.paysUpToCents;
  return lim === null || lim === undefined || p.amountCents <= lim;
}
function claimWaitingPayments(d) { return (d.payments || []).filter(p => p.status === 'waiting'); }

async function renderClaim(view, seq, route) {
  view.innerHTML = `<div class="view-inner"><div class="skeleton sk-title"></div><div class="skeleton sk-card" style="height:150px"></div><div class="skeleton sk-card" style="height:280px"></div></div>`;
  const d = await api('/api/claims/' + encodeURIComponent(route.id) + '/detail');
  if (seq !== routeSeq) return;
  state.claimDetail = d;
  view.innerHTML = `<div class="view-inner" id="claim-workspace" data-claim-id="${attr(d.claim.id)}">${claimDetailHtml(d)}</div>`;
}

function claimDetailHtml(d) {
  const c = d.claim, caps = d.capabilities, lim = d.limits, pol = d.policy, cust = d.customer, flags = d.flags;
  const isIntake = state.me.role === 'INTAKE';
  const isSupervisor = state.me.role === 'SUPERVISOR';
  const waiting = isIntake ? [] : claimWaitingPayments(d);
  const approvable = waiting.find(p => p.enteredBy !== state.me.login && p.amountCents <= (state.me.paysUpToCents ?? Infinity) && state.me.role === 'SUPERVISOR');
  const canWriteHandling = !caps.readOnly && (caps.canPatchReserve || caps.canAssign || caps.canPatchStatus);
  const statusOptions = caps.canPatchStatus ? (isIntake ? ['new', 'open'] : ['new', 'open', 'decided', 'closed']) : [];
  const reserveInput = `<div class="input-money"><span>$</span><input class="input" type="text" inputmode="decimal" name="reserve" value="${attr(centsToInput(c.reserveCents))}" data-focus-key="reserve-input" autocomplete="off" aria-label="Reserve in dollars"></div>`;
  let adjusterField = '';
  if (caps.canAssign) {
    const list = d.assignablePeople || [];
    const currentActive = list.some(p => p.login === c.adjusterId);
    let opts = '';
    if (!c.adjusterId) opts += `<option value="" selected>Unassigned</option>`;
    else if (!currentActive) opts += `<option value="__former__" selected>${esc(c.adjusterName || c.adjusterId)} (former adjuster — choose someone)</option>`;
    opts += list.map(p => `<option value="${attr(p.login)}" ${c.adjusterId === p.login ? 'selected' : ''}>${esc(p.name)}${p.id === state.me.login ? ' (you)' : ''}</option>`).join('');
    if (c.adjusterId && currentActive) opts += `<option value="">Unassigned</option>`;
    adjusterField = `<div class="field"><label for="h-adjuster">Adjuster</label><select class="select" id="h-adjuster" name="adjusterId" data-focus-key="handling-adjuster">${opts}</select>${flags.needsReassignment ? `<span class="hint warn">Currently on a former adjuster's desk. Choose someone to clear the flag.</span>` : ''}</div>`;
  } else {
    adjusterField = `<div class="field"><span class="field-label">Adjuster</span><div class="row" style="min-height:34px">${c.adjusterId ? `${avatar(c.adjusterName || c.adjusterId, 'ADJUSTER')}<div><strong class="small">${esc(c.adjusterName || c.adjusterId)}</strong><div class="xsmall muted">${esc(c.office)} office</div></div>` : '<span class="muted">Unassigned</span>'}</div></div>`;
  }
  let statusField = '';
  if (caps.canPatchStatus) {
    statusField = `<div class="field"><label for="h-status">Status</label><select class="select" id="h-status" name="status" data-focus-key="handling-status">${statusOptions.map(s => `<option value="${s}" ${c.status === s ? 'selected' : ''}>${esc(statusLabel(s))}</option>`).join('')}</select>${isIntake ? '<span class="hint">Intake opens or hands on; the adjuster decides and closes.</span>' : ''}</div>`;
  } else {
    statusField = `<div class="field"><span class="field-label">Status</span><div class="row" style="min-height:34px">${statusPill(c.status)}${isSupervisor || state.me.role === 'AUDITOR' || state.me.role === 'ADJUSTER' ? '<span class="xsmall muted">Only the assigned adjuster or a supervisor can move this claim.</span>' : ''}</div></div>`;
  }

  const alerts = [];
  if (waiting.length) {
    const totalW = waiting.reduce((s, p) => s + p.amountCents, 0);
    const first = waiting[0];
    alerts.push(`<div class="alert alert-warn">${icon('clock', 17)}<div><strong>${waiting.length === 1 ? 'A payment is' : `${waiting.length} payments are`} waiting for a supervisor's signature.</strong> ${fmtMoney(totalW)} held${waiting.length === 1 ? ` for ${esc(first.payee)}` : ''}. The claim cannot close until ${waiting.length === 1 ? 'it is' : 'they are'} approved or voided.</div>${approvable ? `<div class="alert-action"><button type="button" class="btn btn-primary btn-sm" data-action="approve-payment" data-id="${attr(approvable.id)}">${icon('check', 13)} Approve ${fmtMoney(approvable.amountCents)}</button></div>` : ''}</div>`);
  }
  if (!c.covered) {
    alerts.push(`<div class="alert alert-danger">${icon('alert', 17)}<div><strong>Not covered.</strong> ${esc(c.coveredReason)} No payment can be issued on this claim. Record the reason in a note before closing it.</div></div>`);
  }
  if (flags.overLimit && !caps.hideMoney) {
    alerts.push(`<div class="alert alert-danger">${icon('alert', 17)}<div><strong>Legacy payments exceed the policy limit by ${fmtMoney(flags.overLimitCents)}.</strong> The history is preserved as it happened. No further payment can be issued.</div></div>`);
  }
  if (flags.possibleDuplicate && d.relatedClaims.length) {
    alerts.push(`<div class="alert alert-info">${icon('info', 17)}<div><strong>Possible duplicate.</strong> Same policy, loss date and kind of loss as ${d.relatedClaims.map(r => `<a href="#/claims/${encodeURIComponent(r.id)}" class="strong">${esc(r.id)}</a>`).join(', ')}. Nothing has been merged — check before paying twice.</div></div>`);
  }
  if (flags.needsReassignment) {
    alerts.push(`<div class="alert alert-warn">${icon('user', 17)}<div><strong>Assigned to a former adjuster.</strong> ${esc(c.adjusterName || c.adjusterId || 'This person')} has left Harbor &amp; Pine. ${caps.canAssign ? 'Choose a new adjuster under Handling and save.' : 'A supervisor or intake will reassign it.'}</div></div>`);
  }
  if (flags.staleReserve && !caps.hideMoney) {
    alerts.push(`<div class="alert alert-warn">${icon('info', 17)}<div><strong>Closed with a reserve still set.</strong> ${fmtMoney(c.reserveCents)} is on the file but excluded from open reserve. Reopen the claim or clear the reserve if it is no longer needed.</div></div>`);
  }
  if (d.relatedClaims.length && !flags.possibleDuplicate) {
    alerts.push(`<div class="alert alert-info">${icon('link', 17)}<div><strong>Related claim${d.relatedClaims.length > 1 ? 's' : ''}.</strong> Same policy, loss date and kind of loss: ${d.relatedClaims.map(r => `<a href="#/claims/${encodeURIComponent(r.id)}" class="strong">${esc(r.id)}</a>`).join(', ')}.</div></div>`);
  }

  const moneyPanel = caps.hideMoney ? '' : (() => {
    const paid = lim.paidCents || 0;
    const held = lim.waitingCents || 0;
    const limit = lim.limitCents || 0;
    const pctPaid = limit > 0 ? Math.min(100, (paid / limit) * 100) : 0;
    const pctWaiting = limit > 0 ? Math.min(Math.max(0, 100 - pctPaid), (held / limit) * 100) : 0;
    return `<div class="panel">
      <div class="money-cards">
        <div class="money-card primary"><span>Policy limit</span><strong>${fmtMoney(lim.limitCents)}</strong><small>${esc(pol.productLabel)} · deductible ${fmtMoney(lim.deductibleCents)}</small></div>
        <div class="money-card"><span>Paid, net</span><strong>${fmtMoney(lim.paidCents)}</strong><small>${lim.recoveredCents ? `${fmtMoney(lim.recoveredCents)} recovered · gross ${fmtMoney(lim.grossPaidCents)}` : `gross paid ${fmtMoney(lim.grossPaidCents)}`}</small></div>
        <div class="money-card"><span>Reserve</span><strong>${fmtMoney(lim.reserveCents)}</strong><small>${c.status === 'closed' ? 'on a closed claim' : 'set aside for this claim'}</small></div>
        <div class="money-card ${lim.overLimit ? 'alert' : ''}"><span>${lim.overLimit ? 'Over limit by' : 'Available on limit'}</span><strong>${fmtMoney(lim.overLimit ? lim.overLimitCents : Math.max(0, lim.remainingLimitCents))}</strong><small>${lim.overLimit ? 'no further payment' : lim.waitingCents ? `${fmtMoney(lim.waitingCents)} held for signature` : 'before new payments'}</small></div>
      </div>
      <div class="limit-bar-wrap">
        <div class="limit-bar-head"><span><strong>${fmtMoney(paid)}</strong> paid${held ? ` · <strong>${fmtMoney(held)}</strong> waiting` : ''} against ${fmtMoney(limit)}</span><span>${lim.overLimit ? 'Over limit' : `${fmtMoney(Math.max(0, limit - paid))} remaining`}</span></div>
        <div class="limit-bar" role="img" aria-label="Paid and waiting against policy limit"><div class="${lim.overLimit ? 'over' : 'paid'}" style="width:${pctPaid.toFixed(2)}%"></div>${!lim.overLimit && pctWaiting > 0 ? `<div class="waiting" style="width:${pctWaiting.toFixed(2)}%"></div>` : ''}</div>
      </div>
    </div>`;
  })();

  const intakeMoneyNotice = caps.hideMoney ? `<div class="alert alert-info" style="margin-bottom:0">${icon('lock', 16)}<div><strong>Money details stay with the adjuster.</strong> Intake sees the claim, the people and the story — payments, reserves and limits are hidden on this desk.</div></div>` : '';

  const paymentsPanel = caps.hideMoney ? '' : (() => {
    const rows = [...d.payments].reverse();
    const payRows = rows.map(p => {
      const canApproveThis = isSupervisor && p.status === 'waiting' && p.kind === 'payment' && p.enteredBy !== state.me.login && p.amountCents <= (state.me.paysUpToCents ?? Infinity);
      const canVoidThis = caps.canVoid && p.status === 'waiting';
      let actionHtml = '';
      if (canApproveThis) actionHtml += `<button type="button" class="btn btn-primary btn-sm" data-action="approve-payment" data-id="${attr(p.id)}">${icon('check', 12)} Approve</button>`;
      if (canVoidThis) actionHtml += `<button type="button" class="btn btn-ghost btn-sm btn-danger-ghost" data-action="void-payment" data-id="${attr(p.id)}">Void</button>`;
      if (isSupervisor && p.status === 'waiting' && p.kind === 'payment' && p.enteredBy === state.me.login) actionHtml = `<span class="xsmall muted">Your entry — another supervisor signs</span>`;
      else if (isSupervisor && p.status === 'waiting' && p.kind === 'payment' && p.enteredBy !== state.me.login && p.amountCents > (state.me.paysUpToCents ?? Infinity)) actionHtml = `<span class="xsmall warn">Above your limit</span>${canVoidThis ? `<button type="button" class="btn btn-ghost btn-sm btn-danger-ghost" data-action="void-payment" data-id="${attr(p.id)}">Void</button>` : ''}`;
      if (state.me.role === 'ADJUSTER' && p.status === 'waiting') actionHtml = `<span class="xsmall muted">Waiting on supervisor</span>${canVoidThis ? `<button type="button" class="btn btn-ghost btn-sm btn-danger-ghost" data-action="void-payment" data-id="${attr(p.id)}">Void</button>` : ''}`;
      const enters = p.kind === 'recovery' ? 'Recovery' : 'Payment';
      return `<tr class="${p.status === 'waiting' ? 'is-waiting' : p.status === 'void' ? 'is-void' : ''}">
        <td><span class="num">${esc(fmtDate(p.date))}</span></td>
        <td><span class="payee">${esc(p.payee)}</span><span class="sub"><span class="mono">${esc(p.id)}</span> · ${enters}${p.legacy ? ' · migrated' : ''}${p.kind === 'recovery' ? ' · money back' : ''}</span></td>
        <td class="money strong ${p.amountCents < 0 ? 'pos' : ''}">${fmtMoney(p.amountCents)}</td>
        <td>${payStatusPill(p.status)}</td>
        <td><span class="small">${esc(p.enteredByName || p.enteredBy || '—')}</span><span class="sub">${p.signedBy ? `Signed by ${esc(p.signedByName || p.signedBy)} · ${esc(fmtDateTime(p.approvedAt))}` : p.status === 'waiting' ? 'Needs a supervisor' : 'No second signature'}</span></td>
        <td><div class="pay-actions">${actionHtml || '<span class="muted small">—</span>'}</div></td>
      </tr>`;
    }).join('');
    return `<div class="panel">
      <div class="panel-head"><h3>Payments${d.payments.length ? ` <span class="muted" style="font-weight:400">· ${d.payments.length}</span>` : ''}</h3><div class="row gap-6">${caps.canRecover ? `<button type="button" class="btn btn-ghost btn-sm" data-action="open-recovery" data-id="${attr(c.id)}">${icon('undo', 13)} Record recovery</button>` : ''}${caps.canPay ? `<button type="button" class="btn btn-soft btn-sm" data-action="open-pay" data-id="${attr(c.id)}">${icon('plus', 13)} Record payment</button>` : ''}</div></div>
      ${rows.length ? `<div class="pay-table-wrap"><table class="pay-table"><thead><tr><th>Date</th><th>Payee / reference</th><th class="money">Amount</th><th>Status</th><th>Entered / signed</th><th></th></tr></thead><tbody>${payRows}</tbody></table></div>` : `<div class="empty"><div class="empty-icon">${icon('card', 19)}</div><strong>No payments recorded</strong>${c.covered ? 'Nothing has gone out or come back on this claim yet.' : 'This claim is not covered, so no payment can be issued.'}</div>`}
      <div class="panel-foot">${d.payBlockReason ? `<span class="neg">${esc(d.payBlockReason)}</span>` : `Payments above your ${state.me.role === 'AUDITOR' ? 'supervisor’s' : 'own'} limit of <strong>${fmtMoney(state.me.paysUpToCents)}</strong> are held for a second signature. Paid is net of recoveries.`}</div>
    </div>`;
  })();

  const notes = [...d.notes].reverse();
  const notesPanel = `<div class="panel">
    <div class="panel-head"><h3>Notes${d.notes.length ? ` <span class="muted" style="font-weight:400">· ${d.notes.length}</span>` : ''}</h3><span class="small muted">Newest first</span></div>
    ${notes.length ? `<div class="notes-list">${notes.map(n => `<div class="note-item">
      ${avatar(n.authorName || n.authorId || '?', n.authorRole || 'ADJUSTER')}
      <div class="note-body">
        <div class="note-meta"><strong>${esc(n.authorName || n.authorId || 'Unknown author')}</strong><time>${esc(fmtDateTime(n.writtenAt))}</time>${n.source !== 'portal' ? `<span class="pill pill-neutral">${esc(n.source === 'legacy' ? 'Migrated note' : n.source || 'note')}</span>` : ''}</div>
        <div class="note-text">${esc(n.body)}</div>
      </div>
    </div>`).join('')}</div>` : `<div class="empty"><div class="empty-icon">${icon('note', 19)}</div><strong>No notes yet</strong>Write down what you learned, who you spoke to, and what happens next.</div>`}
    ${caps.canNote ? `<form class="note-form" data-form="note-form" data-claim-id="${attr(c.id)}">
      <textarea class="textarea" name="body" placeholder="Add a note — who you spoke to, what you saw, what happens next…" data-focus-key="note-body" maxlength="4000" aria-label="Add a note"></textarea>
      <div class="note-form-foot"><span class="xsmall muted">Notes update the claim's last activity date. They cannot be edited or deleted.</span><button type="submit" class="btn btn-primary btn-sm">${icon('send', 13)} Save note</button></div>
      <div class="form-error" data-form-error></div>
    </form>` : `<div class="panel-foot">${icon('lock', 12)} Auditors can read notes but cannot add or change them.</div>`}
  </div>`;

  const claimFilePanel = `<div class="panel">
    <div class="panel-head"><h3>Claim file</h3><span class="small muted">Reported ${esc(fmtDate(c.reportedDate))} · last activity ${esc(fmtDate(c.lastActivityDate))}</span></div>
    <div class="panel-body">
      <div class="eyebrow mb-8">In the customer's words</div>
      <div class="story">${esc(c.whatHappened)}</div>
      <div class="snapshot-grid mt-16">
        <div class="kv"><span>Where</span><strong>${esc(c.place || '—')}</strong></div>
        <div class="kv"><span>Kind of loss</span><strong>${esc(c.lossLabel)} <span class="muted">(${esc(c.loss)})</span></strong></div>
        <div class="kv"><span>Date of loss</span><strong>${esc(fmtDate(c.lossDate))}</strong></div>
        <div class="kv"><span>Reported</span><strong>${esc(fmtDate(c.reportedDate))}</strong></div>
        <div class="kv"><span>Closed</span><strong>${c.closedDate ? esc(fmtDate(c.closedDate)) : '<span class="muted">Still open</span>'}</strong></div>
        <div class="kv"><span>Policy period</span><strong>${esc(fmtDate(pol.startDate))} – ${pol.endDate ? esc(fmtDate(pol.endDate)) : 'running'}</strong></div>
        <div class="kv"><span>Office</span><strong>${esc(c.office)}</strong></div>
        <div class="kv"><span>Claim age</span><strong>${esc(c.ageDays)} days · ${esc(c.inactiveDays)} quiet</strong></div>
      </div>
    </div>
  </div>`;

  const handlingPanel = `<div class="panel">
    <div class="panel-head"><h3>Handling</h3>${caps.readOnly ? '<span class="pill pill-neutral">Read-only</span>' : `<span class="small muted">Version ${c.version}</span>`}</div>
    <div class="panel-body">
      ${caps.readOnly ? `<div class="snapshot-grid">
        <div class="kv"><span>Reserve</span><strong>${fmtMoney(c.reserveCents)}</strong></div>
        <div class="kv"><span>Status</span><strong>${statusLabel(c.status)}</strong></div>
        <div class="kv"><span>Adjuster</span><strong>${esc(c.adjusterName || 'Unassigned')}</strong></div>
        <div class="kv"><span>Office</span><strong>${esc(c.office)}</strong></div>
      </div><div class="inline-note info mt-12">${icon('lock', 14)}<span>Auditors see the whole book and change nothing.</span></div>` : `<form data-form="handling-form" data-claim-id="${attr(c.id)}">
        <div class="handling-grid">
          ${!isIntake ? `<div class="field"><label for="h-reserve">Reserve</label>${reserveInput}<span class="hint">Whole dollars and cents, never negative. Reserve counts in open reserve until the claim closes.</span></div>` : ''}
          ${statusField}
          <div class="${isIntake ? 'full' : 'full'}">${adjusterField}</div>
        </div>
        <div class="row-between mt-12"><span class="xsmall muted">Saving records each change in History.</span><button type="submit" class="btn btn-primary btn-sm" ${canWriteHandling ? '' : 'disabled'}>Save handling</button></div>
        <div class="form-error" data-form-error></div>
      </form>`}
    </div>
  </div>`;

  const cov = d.coverage;
  const coveragePanel = `<div class="panel">
    <div class="panel-head"><h3>Coverage</h3>${c.covered ? '<span class="pill pill-paid">Covered</span>' : '<span class="pill pill-alert">Not covered</span>'}</div>
    <div class="side-section">
      <div class="side-title">The check</div>
      <div class="coverage-check ${cov.policyActiveOnLoss ? 'ok' : 'bad'}">${icon(cov.policyActiveOnLoss ? 'checkCircle' : 'xCircle', 15)}<div><strong>Policy ${cov.policyActiveOnLoss ? 'was active' : 'was not active'}</strong> on ${esc(fmtDate(c.lossDate))}<div class="small muted">Term ${esc(fmtDate(pol.startDate))} – ${pol.endDate ? esc(fmtDate(pol.endDate)) : 'running'}${pol.endedBecause ? ` · ended because ${esc(pol.endedBecause.replaceAll('_', ' ').toLowerCase())}` : ''}</div></div></div>
      <div class="coverage-check ${cov.lossCovered ? 'ok' : 'bad'}">${icon(cov.lossCovered ? 'checkCircle' : 'xCircle', 15)}<div><strong>${esc(c.lossLabel)} ${cov.lossCovered ? 'is covered' : 'is not covered'}</strong> by this policy${!cov.lossCovered ? `<div class="small muted">Policy covers: ${esc(cov.coverLabels.join(', '))}</div>` : ''}</div></div>
      ${cov.reasons.length ? `<div class="inline-note danger" style="margin:0 15px 12px">${icon('alert', 14)}<span>${esc(cov.reasons.join(' '))}</span></div>` : ''}
    </div>
    <div class="side-section">
      <div class="side-title">Policy</div>
      <dl class="policy-dl">
        <dt>Policy</dt><dd class="mono">${esc(pol.id)}</dd>
        <dt>Product</dt><dd>${esc(pol.productLabel)}</dd>
        <dt>Insured</dt><dd>${esc(pol.insured)}</dd>
        <dt>Office</dt><dd>${esc(pol.office)}</dd>
        ${caps.hideMoney ? '' : `<dt>Limit</dt><dd>${fmtMoney(pol.limitCents)}</dd><dt>Deductible</dt><dd>${fmtMoney(pol.deductibleCents)}</dd><dt>Premium</dt><dd>${fmtMoney(pol.premiumCents)}</dd>`}
        <dt>Covers</dt><dd><div class="covers-chips">${cov.coverLabels.map(l => `<span>${esc(l)}</span>`).join('')}</div></dd>
      </dl>
    </div>
  </div>`;

  const aliasCount = (cust.aliases || []).length - 1;
  const customerPanel = `<div class="panel">
    <div class="panel-head"><h3>Customer</h3>${aliasCount > 0 ? `<span class="pill pill-brass">${aliasCount} other record${aliasCount === 1 ? '' : 's'}</span>` : ''}</div>
    <div class="panel-body">
      <a href="#/customers/${encodeURIComponent(cust.householdId)}" class="strong" style="font-family:var(--serif);font-size:17px;color:var(--ink)">${esc(cust.name)}</a>
      <div class="small muted mt-4">${esc(cust.address || '')}${cust.address && cust.town ? ', ' : ''}${esc(cust.town || '')}</div>
      <div class="small mt-8">${cust.phone ? `<div class="row gap-6">${icon('phone', 13, 'muted')}<span class="mono">${esc(cust.phone)}</span></div>` : ''}${cust.email ? `<div class="row gap-6 mt-4">${icon('mail', 13, 'muted')}<span style="overflow-wrap:anywhere">${esc(cust.email)}</span></div>` : ''}</div>
      <div class="mt-12"><a class="link-btn small" href="#/customers/${encodeURIComponent(cust.householdId)}">Open customer file ${icon('arrowRight', 11)}</a></div>
    </div>
  </div>`;

  const relatedLinks = d.relatedClaims.length ? `<div class="panel"><div class="panel-head"><h3>Same incident</h3><span class="pill pill-warn">Check for duplicate</span></div>${d.relatedClaims.map(r => `<a class="related-link" href="#/claims/${encodeURIComponent(r.id)}"><div><strong>${esc(r.id)}</strong><div class="small muted">${esc(r.whatHappened || '')}</div></div><span class="row gap-6">${statusPill(r.status)}${icon('chevronRight', 14, 'muted')}</span></a>`).join('')}</div>` : '';

  const historyLabels = { claim: 'Claim opened', status: 'Status', reserveCents: 'Reserve', adjusterId: 'Adjuster', paidCents: 'Paid, net', recoveredCents: 'Recovered', note: 'Note added', payment: 'Payment' };
  function histVal(field, v) {
    if (v === null || v === undefined || v === '') return '—';
    if (['reserveCents', 'paidCents', 'recoveredCents'].includes(field)) return fmtMoney(Number(v));
    if (field === 'status') return statusLabel(v);
    if (field === 'adjusterId') return adjusterName(v);
    if (field === 'claim') return v === 'created' ? 'Created' : String(v);
    return String(v);
  }
  const history = [...d.history].reverse();
  const historyRows = history.map(h => {
    let detail;
    if (h.field === 'note') detail = `<p>${esc(h.to || h.from || '')}</p>`;
    else if (h.field === 'payment') detail = `<p>${esc(h.to || h.from || '')}</p>`;
    else if (h.field === 'claim') detail = `<p>Claim created in the Claims Desk.</p>`;
    else detail = `<p><code>${esc(histVal(h.field, h.from))}</code> → <code>${esc(histVal(h.field, h.to))}</code></p>`;
    return `<div class="history-item">
      <div class="history-rail"><span class="history-dot"></span><span class="history-line"></span></div>
      <div class="history-content"><div class="h-top"><strong>${esc(historyLabels[h.field] || h.field)}</strong><time>${esc(fmtDateTime(h.at))}</time></div>${detail}<p class="xsmall">${esc(personName(h.userId))}</p></div>
    </div>`;
  }).join('');
  const historyPanel = `<div class="panel">
    <div class="panel-head"><h3>History</h3><span class="small muted">${d.history.length} ${d.history.length === 1 ? 'entry' : 'entries'} · oldest records kept</span></div>
    ${history.length ? `<div class="history-list">${historyRows}</div>` : `<div class="empty small">No changes logged yet${d.notes.length ? ' in the portal — migrated notes are under Notes.' : '.'}</div>`}
  </div>`;

  const titleActions = [];
  if (state.me.role !== 'AUDITOR' && caps.canNote) titleActions.push(`<button type="button" class="btn btn-secondary" data-action="focus-note">${icon('note', 15)} Add note</button>`);
  if (c.status === 'closed' && caps.canPatchStatus && !isIntake) titleActions.push(`<button type="button" class="btn btn-secondary" data-action="quick-reopen" data-id="${attr(c.id)}">${icon('undo', 15)} Reopen claim</button>`);
  if (caps.canPay) titleActions.push(`<button type="button" class="btn ${approvable ? 'btn-secondary' : 'btn-primary'}" data-action="open-pay" data-id="${attr(c.id)}">${icon('card', 15)} Record payment</button>`);
  if (approvable) titleActions.push(`<button type="button" class="btn btn-primary" data-action="approve-payment" data-id="${attr(approvable.id)}">${icon('check', 15)} Approve ${fmtMoney(approvable.amountCents)}</button>`);

  const badges = [
    statusPill(c.status),
    c.covered ? '' : flagPill('Not covered'),
    c.overdue ? flagPill(`Overdue · ${c.inactiveDays} days quiet`, 'pill-alert') : '',
    c.possibleDuplicate ? flagPill('Possible duplicate', 'pill-warn') : '',
    flags.needsReassignment ? flagPill('Needs reassignment', 'pill-warn') : '',
    flags.overLimit && !caps.hideMoney ? flagPill('Over limit', 'pill-alert') : ''
  ].join('');

  return `<div class="claim-top">
    <a class="back-link" href="#/claims?open=1&sort=priority&dir=desc">${icon('chevronLeft', 13)} Back to claims</a>
    <div class="claim-title-row">
      <div>
        <h1><span class="cid">Claim ${esc(c.id)}</span><span class="row gap-6 wrap">${badges}</span></h1>
        <div class="claim-title-meta">
          <a href="#/customers/${encodeURIComponent(cust.householdId)}" class="strong" style="color:var(--ink-soft)">${esc(c.customerName)}</a><span class="dot">·</span>
          <span class="mono">${esc(c.policyId)}</span><span class="dot">·</span><span>${esc(c.productLabel)}</span><span class="dot">·</span><span>${esc(c.lossLabel)}</span><span class="dot">·</span><span>Loss ${esc(fmtDate(c.lossDate))}</span>
        </div>
      </div>
      <div class="claim-actions">${titleActions.join('')}</div>
    </div>
    ${alerts.join('')}
  </div>
  <div class="claim-layout">
    <div class="col-main">
      ${moneyPanel || `<div class="panel"><div class="panel-body">${intakeMoneyNotice}</div></div>`}
      ${claimFilePanel}
      ${paymentsPanel}
      ${notesPanel}
    </div>
    <div class="col-side">
      ${handlingPanel}
      ${coveragePanel}
      ${customerPanel}
      ${relatedLinks}
      ${historyPanel}
    </div>
  </div>`;
}

/* ---------- Customers ---------- */
function policyLine(p, matched) {
  return `<div class="cust-policy-line"><span class="pid">${esc(p.id)}</span><span>${esc(p.productLabel)}</span>${p.activeNow ? '<span class="pill pill-paid">In force</span>' : '<span class="pill pill-neutral">Ended</span>'}${matched === p.id ? '<span class="pill pill-brass">Matched</span>' : ''}${p.openClaimCount ? `<span class="pill pill-open">${p.openClaimCount} open</span>` : ''}</div>`;
}
function customerCardHtml(c) {
  const pshown = (c.policies || []).slice(-3).reverse();
  return `<a class="customer-card" href="#/customers/${encodeURIComponent(c.id)}">
    <div>
      <h3>${esc(c.name)}${c.aliasCount > 0 ? `<span class="pill pill-brass" title="Old records linked to the same household">${c.aliasCount} alias${c.aliasCount === 1 ? '' : 'es'}</span>` : ''}</h3>
      <div class="cmeta">${esc([c.address, c.town].filter(Boolean).join(', ') || 'No address on file')}</div>
      <div class="cmeta">${c.phone ? `<span class="mono">${esc(c.phone)}</span>` : ''}${c.phone && c.email ? ' · ' : ''}${c.email ? esc(c.email) : ''}</div>
    </div>
    <div class="cpolicies">${pshown.length ? pshown.map(p => policyLine(p, c.matchedPolicy)).join('') : '<span class="small muted">No policies on file</span>'}${(c.policies || []).length > 3 ? `<span class="xsmall muted">+ ${c.policies.length - 3} earlier polic${c.policies.length - 3 === 1 ? 'y' : 'ies'}</span>` : ''}</div>
    <div class="cust-stats">
      <span><strong>${c.openClaimCount || 0}</strong> open claim${c.openClaimCount === 1 ? '' : 's'}</span>
      <span><strong>${c.claimCount || 0}</strong> total</span>
      <span><strong>${c.policyCount || 0}</strong> polic${c.policyCount === 1 ? 'y' : 'ies'}</span>
    </div>
    <span class="cust-arrow">${icon('chevronRight', 18)}</span>
  </a>`;
}

async function renderCustomers(view, seq, route) {
  const q = route.params.q || '';
  const sp = new URLSearchParams(); if (q) sp.set('q', q); sp.set('limit', '80');
  view.innerHTML = skeletonPage();
  const data = await api('/api/customers?' + sp.toString());
  if (seq !== routeSeq) return;
  state.customers = data;
  const items = data.items || [];
  view.innerHTML = `<div class="view-inner">
    <section class="customer-search-hero">
      <div class="eyebrow" style="color:#d8bd87;margin-bottom:5px">Customer &amp; policy finder</div>
      <h1>Find a person, find their policy.</h1>
      <p>Half a name or the last four digits is enough. Search also looks through old names, towns, phone numbers and every policy on the household.</p>
      <div class="customer-search-box">
        ${icon('search', 18)}
        <input type="search" value="${attr(q)}" placeholder="Try “Tuttle”, “HP-C-841526”, “8415”, “Brant” or “555-0142”…" data-customer-search data-focus-key="customer-search" autocomplete="off" aria-label="Search customers and policies">
        ${q ? `<button type="button" class="icon-btn clear-input" data-action="customer-clear-search" aria-label="Clear search">${icon('x', 15)}</button>` : ''}
      </div>
      <div class="customer-hint"><span><b>Half a name</b> works</span><span><b>Last four of a policy</b> works</span><span><b>Old records</b> are linked, not merged</span><span>${fmtInt(data.total || 0)} ${q ? 'matches' : 'households'} in your scope${data.aliasesHidden ? ` · ${fmtInt(data.aliasesHidden)} old records linked` : ''}</span></div>
    </section>
    ${items.length ? `<div class="row-between mb-12"><div class="section-title-row" style="margin:0"><h2>${q ? `Results for “${esc(q)}”` : 'All customers in your scope'}<span class="hint">${plural(data.total || 0, 'household')}${data.total > items.length ? ` · showing first ${items.length}` : ''}</span></h2></div>${q ? `<button type="button" class="btn btn-ghost btn-sm" data-action="customer-clear-search">${icon('x', 13)} Clear search</button>` : ''}</div>
      <div class="customer-cards">${items.map(customerCardHtml).join('')}</div>
      ${data.total > items.length ? `<div class="small muted mt-12">Showing the first ${items.length} of ${fmtInt(data.total)}. Add a name, town or policy digits to narrow it down.</div>` : ''}`
      : `<div class="panel"><div class="empty"><div class="empty-icon">${icon('search', 20)}</div><strong>No one matches “${esc(q)}”</strong>Try fewer letters, a town, a phone number or the last four digits of a policy.<div class="mt-12"><button type="button" class="btn btn-secondary btn-sm" data-action="customer-clear-search">Clear search</button></div></div></div>`}
  </div>`;
}

async function renderCustomer(view, seq, route) {
  view.innerHTML = skeletonPage();
  const d = await api('/api/customers/' + encodeURIComponent(route.id));
  if (seq !== routeSeq) return;
  state.customerDetail = d;
  const isIntake = state.me.role === 'INTAKE';
  const aliases = d.aliases || [];
  const alt = aliases.filter(a => a.customerId !== d.id);
  const policies = [...(d.policies || [])].sort((a, b) => (a.startDate || '').localeCompare(b.startDate || '') || a.id.localeCompare(b.id));
  const claims = d.claims || [];
  view.innerHTML = `<div class="view-inner">
    <a class="back-link" href="#/customers">${icon('chevronLeft', 13)} Back to customers</a>
    <div class="page-head">
      <div>
        <div class="eyebrow">Customer file${d.offices?.length ? ' · ' + esc(d.offices.join(', ')) + ' office' : ''}</div>
        <h1 class="page-title">${esc(d.name)} ${d.aliasCount > 0 ? `<span class="pill pill-brass" style="vertical-align:middle;font-family:var(--sans)">${d.aliasCount} old record${d.aliasCount === 1 ? '' : 's'} linked</span>` : ''}</h1>
        <p class="page-sub">${esc([d.address, d.town].filter(Boolean).join(', ') || 'No address on file')} · customer since ${esc(fmtDate(d.since))} · born ${esc(d.born || '—')}</p>
      </div>
      <div class="page-actions"><span class="pill pill-neutral">ID ${esc(d.id)}</span></div>
    </div>
    ${aliases.length > 1 ? `<div class="alias-banner">${icon('info', 16)}<div><strong>${aliases.length} old customer records belong to this household.</strong> They share a normalized phone number, birth year and town. Policies and claims are shown together here, while every old customer ID stays intact for the audit trail.</div></div>` : ''}
    <div class="customer-detail-grid">
      <div class="col-main">
        <div class="panel">
          <div class="panel-head"><h3>Policies <span class="muted" style="font-weight:400">· ${policies.length}</span></h3><span class="small muted">${d.activePolicyCount || 0} in force on ${esc(fmtDate(state.meta.asOf))}</span></div>
          <div class="panel-body">
            ${policies.length ? policies.map(p => `<div class="policy-card ${p.activeNow ? '' : 'is-muted'}">
              <div class="pc-top"><div><h4>${esc(p.productLabel)} policy</h4><span class="pc-id">${esc(p.id)}</span></div><div class="row gap-6">${p.activeNow ? '<span class="pill pill-paid">In force</span>' : '<span class="pill pill-neutral">Ended</span>'}<span class="pill pill-outline">${esc(p.office)}</span></div></div>
              <div class="row wrap" style="gap:5px">${p.coverLabels.map(l => `<span class="pill pill-neutral" style="font-weight:550">${esc(l)}</span>`).join('')}</div>
              <div class="policy-facts"><span>Term <b>${esc(fmtDate(p.startDate))} – ${p.endDate ? esc(fmtDate(p.endDate)) : 'running'}</b></span>${isIntake ? '' : `<span>Limit <b>${fmtMoney(p.limitCents)}</b></span><span>Deductible <b>${fmtMoney(p.deductibleCents)}</b></span><span>Premium <b>${fmtMoney(p.premiumCents)}</b></span>`}<span>Insured as <b>${esc(p.insured)}</b></span>${p.endedBecause ? `<span>Ended because <b>${esc(p.endedBecause.replaceAll('_', ' ').toLowerCase())}</b></span>` : ''}</div>
            </div>`).join('') : `<div class="empty small">No policies on file for this household.</div>`}
          </div>
        </div>
        <div class="panel">
          <div class="panel-head"><h3>Claims <span class="muted" style="font-weight:400">· ${claims.length}</span></h3><span class="small muted">${claims.filter(c => c.status !== 'closed').length} open</span></div>
          ${claims.length ? `<div class="table-wrap"><table class="claims-table" style="min-width:760px">
            <thead><tr><th>Claim</th><th>Status</th><th>Loss</th><th>Policy</th><th>Adjuster</th>${isIntake ? '' : '<th class="money">Reserve</th><th class="money">Paid, net</th>'}<th>Reported</th></tr></thead>
            <tbody>${claims.map(c => `<tr data-action="open-claim" data-id="${attr(c.id)}"><td><span class="col-id">${esc(c.id)}</span>${c.possibleDuplicate ? '<span class="row-flag">DUP</span>' : ''}</td><td>${statusPill(c.status)}${c.overdue ? ' <span class="pill pill-alert">Overdue</span>' : ''}</td><td>${esc(c.lossLabel)}<span class="cell-sub">${esc(fmtDateShort(c.lossDate))}</span></td><td class="mono">${esc(c.policyId)}</td><td>${esc(c.adjusterName || 'Unassigned')}</td>${isIntake ? '' : `<td class="money">${fmtMoney(c.reserveCents)}</td>`}${isIntake ? '' : `<td class="money">${fmtMoney(c.paidCents)}</td>`}<td>${esc(fmtDateShort(c.reportedDate))}</td></tr>`).join('')}</tbody>
          </table></div>` : `<div class="empty"><div class="empty-icon">${icon('claims', 19)}</div><strong>No claims on this household's policies</strong>${state.me.role === 'ADJUSTER' ? 'Only customers with a claim on your desk are shown to you.' : 'Nothing has been reported under these policies.'}</div>`}
        </div>
      </div>
      <div class="col-side" style="display:flex;flex-direction:column">
        <div class="panel">
          <div class="panel-head"><h3>Contact</h3></div>
          <div class="panel-body">
            <div class="kv mb-12"><span>Phone</span><strong class="mono">${esc(d.phone || '—')}</strong></div>
            <div class="kv mb-12"><span>Email</span><strong style="overflow-wrap:anywhere">${esc(d.email || '—')}</strong></div>
            <div class="kv mb-12"><span>Address</span><strong>${esc(d.address || '—')}${d.town ? `<br>${esc(d.town)}` : ''}</strong></div>
            <div class="kv"><span>Born</span><strong>${esc(d.born || '—')}</strong></div>
            ${(d.otherPhones || []).length || (d.otherEmails || []).length ? `<div class="divider"></div><div class="xsmall muted">Old contact details linked to this household:</div><div class="small mt-4">${[...(d.otherPhones || []), ...(d.otherEmails || [])].map(x => esc(x)).join(' · ')}</div>` : ''}
          </div>
        </div>
        ${alt.length ? `<div class="panel">
          <div class="panel-head"><h3>Also filed as</h3><span class="pill pill-brass">${alt.length} linked</span></div>
          <div class="panel-body"><div class="alias-list">${alt.map(a => `<div class="alias-card"><strong>${esc(a.name)} <span class="mono xsmall muted">${esc(a.customerId)}</span></strong>${a.rawName && a.rawName !== a.name ? `<small>Raw record: ${esc(a.rawName)}</small>` : ''}<small>${esc([a.phone, a.email, a.address, a.town].filter(Boolean).join(' · ') || 'No contact details')}</small><small>Customer since ${esc(fmtDate(a.since))}${a.reason ? ` · linked because ${esc(a.reason)}` : ''}</small></div>`).join('')}</div></div>
        </div>` : ''}
        <div class="panel"><div class="panel-body"><div class="row" style="align-items:flex-start;gap:8px">${icon('shield', 16, 'muted')}<div class="small muted">Claims and payments on this file count toward the ${esc(roleLabel(state.me.role).toLowerCase())} scope: ${claims.length ? plural(claims.length, 'claim') + ' visible to you' : 'no claims visible to you'}.</div></div></div></div>
      </div>
    </div>
  </div>`;
}

/* ---------- Approvals ---------- */
async function renderApprovals(view, seq) {
  if (state.me.role === 'INTAKE') {
    view.innerHTML = errorState('403', 'Intake never sees payments.', 'Approvals belong to adjusters, supervisors and auditors.', '#/today', 'Back to Today');
    return;
  }
  view.innerHTML = skeletonPage();
  const data = await api('/api/approvals');
  if (seq !== routeSeq) return;
  const items = data.items || [];
  state.approvals = items;
  const total = items.reduce((s, a) => s + a.amountCents, 0);
  const mine = items.filter(a => a.canApprove);
  const mineTotal = mine.reduce((s, a) => s + a.amountCents, 0);
  const role = state.me.role;
  const sub = role === 'SUPERVISOR' ? `Payments entered by your ${esc(state.me.team)} team that need a second signature. You can sign up to ${fmtMoney(state.me.paysUpToCents)} and never your own entry.` : role === 'ADJUSTER' ? 'Payments above your limit wait here for a supervisor. You can void a waiting payment while it is unsigned.' : 'Read-only view of payments waiting for a supervisor signature across all offices.';
  view.innerHTML = `<div class="view-inner">
    <div class="page-head">
      <div><div class="eyebrow">Second signatures</div><h1 class="page-title">Approvals</h1><p class="page-sub">${sub}</p></div>
    </div>
    <div class="summary-strip">
      <div class="stat"><span>Waiting</span><strong>${items.length}</strong></div>
      <div class="stat"><span>Total held</span><strong>${fmtMoney(total)}</strong></div>
      ${role === 'SUPERVISOR' ? `<div class="stat"><span>You can sign</span><strong>${mine.length}</strong></div><div class="stat"><span>Within your limit</span><strong>${fmtMoney(mineTotal)}</strong></div>` : `<div class="stat"><span>Your view</span><strong>${role === 'AUDITOR' ? 'Read-only' : 'Waiting on supervisor'}</strong></div>`}
    </div>
    ${items.length ? `<div class="approval-cards">${items.map(a => `<div class="approval-card">
      <div class="approval-main">
        <h3><a href="#/claims/${encodeURIComponent(a.claimId)}">${esc(a.payee)}</a></h3>
        <div class="meta"><span class="mono strong">${esc(a.claimId)}</span><span>${esc(a.customerName)}</span><span class="mono">${esc(a.policyId)}</span><span>${esc(a.lossLabel)}</span>${a.covered ? '' : '<span class="pill pill-alert">Not covered</span>'}${a.claimStatus === 'closed' ? '<span class="pill pill-neutral">Closed shortly after</span>' : ''}</div>
        <div class="small muted mt-8">Entered ${esc(fmtDate(a.date))} by <strong>${esc(a.enteredByName || a.enteredBy || '—')}</strong> · claim reserve ${fmtMoney(a.reserveCents)} · paid so far ${fmtMoney(a.paidCents)}</div>
      </div>
      <div class="approval-amt"><strong>${fmtMoney(a.amountCents)}</strong><small>${esc(a.lossLabel)} · ${esc(a.claimOffice)} office</small></div>
      <div class="approval-side">
        ${a.canApprove ? `<button type="button" class="btn btn-primary" data-action="approve-payment" data-id="${attr(a.id)}" data-claim="${attr(a.claimId)}">${icon('check', 14)} Approve payment</button><a class="small link-btn" href="#/claims/${encodeURIComponent(a.claimId)}">Open claim ${icon('arrowRight', 11)}</a>` : `<span class="why">${esc(a.reason || 'You cannot sign this payment.')}</span><a class="small link-btn" href="#/claims/${encodeURIComponent(a.claimId)}">Open claim ${icon('arrowRight', 11)}</a>`}
      </div>
    </div>`).join('')}</div>` : `<div class="panel"><div class="empty"><div class="empty-icon">${icon('checkCircle', 21)}</div><strong>Nothing is waiting for a second signature</strong>${role === 'SUPERVISOR' ? 'When someone on your team enters a payment above their limit, it will appear here.' : 'Held payments will appear here as soon as an adjuster records one above their limit.'}</div></div>`}
  </div>`;
}

/* ---------- Reports ---------- */
async function renderReports(view, seq) {
  if (state.me.role === 'INTAKE') {
    view.innerHTML = errorState('403', 'Intake does not see money reports.', 'The monthly report is available to adjusters, supervisors and auditors.', '#/today', 'Back to Today');
    return;
  }
  view.innerHTML = skeletonPage();
  const r = await api('/api/reports/overview');
  if (seq !== routeSeq) return;
  state.report = r;
  const base = r.base;
  const role = state.me.role;
  const maxAge = Math.max(1, ...r.byAge.map(a => a.count));
  const maxStatus = Math.max(1, ...r.byStatus.map(s => s.count));
  const maxProdPaid = Math.max(1, ...r.byProduct.map(p => p.paidCents));
  const ageRows = r.byAge.map(a => `<a class="bar-row" href="#/claims?open=1&age=${encodeURIComponent(a.key)}&sort=reported&dir=asc">
    <span class="blabel">${esc(a.label)}<small>${plural(a.count, 'claim')}</small></span>
    <span class="bar-track"><span class="bar-fill ${a.count ? '' : 'zero'}" style="width:${a.count ? Math.max(2, (a.count / maxAge) * 100).toFixed(1) : 0}%;display:block"></span></span>
    <span class="bval">${fmtMoneyShort(a.reserveCents)}<small>${fmtMoneyShort(a.paidCents)} paid</small></span>
  </a>`).join('');
  const statusRows = r.byStatus.map((s, idx) => `<a class="bar-row" href="#/claims?status=${encodeURIComponent(s.key)}">
    <span class="blabel">${esc(s.label)}<small>${plural(s.count, 'claim')}</small></span>
    <span class="bar-track"><span class="bar-fill ${['sky', '', 'plum', ''][idx] || ''}" style="width:${Math.max(2, (s.count / maxStatus) * 100).toFixed(1)}%;display:block"></span></span>
    <span class="bval">${fmtMoneyShort(s.reserveCents)}<small>reserve</small></span>
  </a>`).join('');
  const ratioPill = (ratio, label) => {
    if (ratio === null || ratio === undefined) return `<span class="muted">—</span>`;
    const pct = ratio * 100;
    const cls = ratio >= 0.75 ? 'high' : ratio >= 0.4 ? 'mid' : 'low';
    return `<span class="ratio-pill ${cls}" title="${attr(label)}">${pct.toFixed(1)}%</span>`;
  };
  const prodRows = r.byProduct.map(p => `<tr class="clickable" data-action="go" data-href="#/claims?product=${encodeURIComponent(p.product)}&sort=paid&dir=desc">
    <td><span class="cell-main">${esc(p.label)}</span><span class="cell-sub">${p.claimCount} claims · ${p.openClaims} open</span></td>
    <td>${p.policyCount}<span class="cell-sub">${fmtMoneyShort(p.premiumCents)} premium</span></td>
    <td>${fmtMoney(p.paidCents)}</td>
    <td>${fmtMoney(p.openReserveCents)}</td>
    <td>${fmtMoney(p.incurredCents)}</td>
    <td>${ratioPill(p.lossRatio, 'Paid ÷ premium')}<span class="cell-sub">incurred ${p.incurredRatio === null ? '—' : (p.incurredRatio * 100).toFixed(1) + '%'}</span></td>
  </tr>`).join('');
  const officeRows = r.byOffice.map(o => `<tr class="clickable" data-action="go" data-href="#/claims?office=${encodeURIComponent(o.office)}&sort=priority&dir=desc">
    <td><span class="cell-main">${esc(o.office)}</span></td><td>${o.openClaims}</td><td>${fmtMoney(o.openReserveCents)}</td><td>${fmtMoney(o.paidCents)}</td><td class="${o.overdueClaims ? 'neg strong' : ''}">${o.overdueClaims}</td><td>${icon('chevronRight', 14, 'muted')}</td>
  </tr>`).join('');
  const approvalsPreview = (role !== 'ADJUSTER' && (r.approvals || []).length) ? `<div class="panel"><div class="panel-head"><h3>Waiting for signature</h3><a class="link-btn small" href="#/approvals">Open approvals ${icon('arrowRight', 11)}</a></div>${r.approvals.slice(0, 5).map(a => `<a class="queue-row" href="#/claims/${encodeURIComponent(a.claimId)}"><div class="qmain"><strong>${esc(a.payee)}</strong><small><span class="mono">${esc(a.claimId)}</span> · ${esc(a.enteredByName || a.enteredBy || '')} · ${esc(a.claimOffice)}</small></div><div class="qamt">${fmtMoney(a.amountCents)}</div></a>`).join('')}<div class="panel-foot"><span class="muted">${r.approvals.length} held in total · ${fmtMoney(r.approvals.reduce((s, a) => s + a.amountCents, 0))}</span></div></div>` : '';

  view.innerHTML = `<div class="view-inner">
    <div class="page-head">
      <div><div class="eyebrow">Monthly report · ${esc(roleLabel(role))} scope</div><h1 class="page-title">The book at a glance</h1><p class="page-sub">${role === 'ADJUSTER' ? 'Only claims on your desk are counted.' : role === 'SUPERVISOR' ? `Only claims in the ${esc(state.me.team)} office are counted.` : 'Every claim in the book is counted, read-only.'} Business date ${esc(fmtDate(r.businessDate))}.</p></div>
    </div>
    <div class="report-note">${icon('info', 16)}<div><strong>How the monthly figures are read.</strong> Books as of <strong>${esc(fmtDate(r.asOf))}</strong>. Open means anything not closed. Open reserve counts only open claims. Paid is net of recoveries across all claims, including closed ones. Overdue means open and quiet for more than 30 days, counting notes, payments and the day the claim was reported. Click any total or row to open the matching claims.</div></div>
    <div class="report-kpis">
      <a class="report-kpi primary" href="#/claims?open=1&sort=priority&dir=desc"><span class="eyebrow">Open claims</span><span class="big">${fmtInt(base.openClaims)}</span><span class="why"><span>Anything not closed</span><span class="go">Open list →</span></span></a>
      <a class="report-kpi" href="#/claims?open=1&sort=reserve&dir=desc"><span class="eyebrow">Open reserve</span><span class="big">${fmtMoney(base.openReserveCents)}</span><span class="why"><span>Set aside on open claims</span><span class="go">View →</span></span></a>
      <a class="report-kpi" href="#/claims?sort=paid&dir=desc"><span class="eyebrow">Paid, net</span><span class="big">${fmtMoney(base.paidCents)}</span><span class="why"><span>After recoveries · all claims</span><span class="go">View →</span></span></a>
      <a class="report-kpi ${base.overdueClaims ? 'alert' : ''}" href="#/claims?open=1&overdue=1&sort=activity&dir=asc"><span class="eyebrow">Overdue claims</span><span class="big">${fmtInt(base.overdueClaims)}</span><span class="why"><span>Quiet more than 30 days</span><span class="go">Work queue →</span></span></a>
    </div>
    <div class="report-grid">
      <div class="report-stack">
        <div class="panel">
          <div class="panel-head"><h3>Open claims by age</h3><span class="small muted">Count, open reserve and net paid</span></div>
          <div class="bar-list">${ageRows}</div>
        </div>
        <div class="panel">
          <div class="panel-head"><h3>Claims by product</h3><span class="small muted">Premium basis: ${esc(r.premiumBasis)}</span></div>
          <div class="table-wrap"><table class="report-table">
            <thead><tr><th>Product</th><th>Policies · premium</th><th>Paid, net</th><th>Open reserve</th><th>Incurred</th><th>Loss ratio</th></tr></thead>
            <tbody>${prodRows}<tr><td><span class="cell-main">All products</span></td><td>${r.byProduct.reduce((s, p) => s + p.policyCount, 0)}<span class="cell-sub">${fmtMoney(r.premiumTotalCents)} premium</span></td><td><strong>${fmtMoney(r.paidTotalCents)}</strong></td><td><strong>${fmtMoney(r.openReserveTotalCents)}</strong></td><td><strong>${fmtMoney(r.paidTotalCents + r.openReserveTotalCents)}</strong></td><td>${ratioPill(r.premiumTotalCents ? r.paidTotalCents / r.premiumTotalCents : null, 'Paid ÷ premium')}</td></tr></tbody>
          </table></div>
          <div class="panel-foot">Incurred = paid, net + open reserve. Loss ratio = paid, net ÷ premium for the policies in this basis.</div>
        </div>
        ${r.byOffice.length ? `<div class="panel">
          <div class="panel-head"><h3>By office</h3><span class="small muted">Click a row to open that office's claims</span></div>
          <div class="table-wrap"><table class="report-table"><thead><tr><th>Office</th><th>Open claims</th><th>Open reserve</th><th>Paid, net</th><th>Overdue</th><th></th></tr></thead><tbody>${officeRows}</tbody></table></div>
        </div>` : ''}
      </div>
      <div class="report-stack">
        <div class="panel">
          <div class="panel-head"><h3>Claims by status</h3><span class="small muted">Whole book in scope</span></div>
          <div class="bar-list">${statusRows}</div>
          <div class="panel-foot">New is reported but not started; Decided is waiting to be paid or closed; Closed is finished and never counted as open.</div>
        </div>
        ${approvalsPreview}
        <div class="panel">
          <div class="panel-head"><h3>Reading the ratios</h3></div>
          <div class="panel-body small muted" style="line-height:1.65">
            <p><strong style="color:var(--ink-soft)">Loss ratio</strong> compares net paid with premium. <strong style="color:var(--ink-soft)">Incurred ratio</strong> adds open reserve, so it reflects claims that are still developing.</p>
            <p class="mt-8">Premium for ${role === 'ADJUSTER' ? 'your view counts every policy that sits behind one of your claims — it is a book of work, not a production credit.' : role === 'SUPERVISOR' ? `your view counts every ${esc(state.me.team)} policy in force on ${esc(fmtDate(r.asOf))}.` : `the whole book counts every policy in force on ${esc(fmtDate(r.asOf))}.`}</p>
            <p class="mt-8">Rows are clickable all the way down to the claim list.</p>
          </div>
        </div>
      </div>
    </div>
  </div>`;
}

/* ---------- Data health ---------- */
async function renderHealth(view, seq) {
  view.innerHTML = skeletonPage();
  const d = await api('/api/data-health');
  if (seq !== routeSeq) return;
  state.health = d;
  const notes = d.notes || [];
  const sevClass = s => ({ danger: 'high', warning: 'medium', info: 'info', high: 'high', medium: 'medium', low: 'low' }[s] || 'info');
  const counts = { high: 0, medium: 0, info: 0 };
  for (const n of notes) { const k = sevClass(n.severity); counts[k] = (counts[k] || 0) + 1; }
  const orders = { danger: 0, high: 0, warning: 1, medium: 1, info: 2, low: 2 };
  const sorted = [...notes].sort((a, b) => (orders[a.severity] ?? 3) - (orders[b.severity] ?? 3));
  const sevLabel = { danger: 'Needs attention', warning: 'Worth knowing', info: 'For reference', high: 'Needs attention', medium: 'Worth knowing', low: 'For reference' };
  const sevPill = { high: 'pill-alert', medium: 'pill-warn', info: 'pill-info' };
  view.innerHTML = `<div class="view-inner">
    <div class="page-head">
      <div><div class="eyebrow">About the data</div><h1 class="page-title">Data health</h1><p class="page-sub">The 2004 system and the spreadsheets disagreed in a few places. Nothing was quietly overwritten: each issue below is either normalized with a rule or left visible with a flag, and every one is recorded in DATA.md.</p></div>
      <div class="page-actions"><span class="pill pill-neutral">Books as of ${esc(fmtDate(d.asOf))}</span></div>
    </div>
    <div class="health-summary">
      <span class="health-pill">${icon('checkCircle', 15, 'pos')} ${notes.length} recorded issue${notes.length === 1 ? '' : 's'}</span>
      <span class="health-pill">${icon('alert', 15, 'neg')} ${counts.high || 0} needing attention</span>
      <span class="health-pill">${icon('info', 15, 'warn')} ${counts.medium || 0} worth knowing</span>
      <span class="health-pill">${icon('lock', 15, 'muted')} ${d.showAdmin ? 'Supervisor / auditor detail is visible to you' : 'Some commercial detail is hidden on your desk'}</span>
    </div>
    <div class="health-grid">
      ${sorted.map(n => { const sc = sevClass(n.severity); return `<article class="health-note sev-${sc}">
        <div class="hn-top"><h3>${esc(n.title)}</h3>${n.count ? `<span class="count">${fmtInt(n.count)} affected</span>` : ''}<span class="pill ${sevPill[sc] || 'pill-info'}">${esc(sevLabel[n.severity] || n.severity)}</span></div>
        <div class="row gap-6 mb-8"><span class="pill pill-neutral">${esc(n.category || 'general')}</span>${n.amountCents !== null && n.amountCents !== undefined ? `<span class="pill pill-outline">${fmtMoney(n.amountCents)}</span>` : ''}</div>
        <p>${esc(n.detail)}</p>
        ${n.resolution ? `<div class="resolution"><b>What we did:</b> ${esc(n.resolution)}</div>` : ''}
      </article>`; }).join('')}
    </div>
    ${d.showAdmin && (d.unmatchedPayments || []).length ? `<div class="panel health-detail">
      <div class="panel-head"><h3>Payment with no claim on file</h3><span class="pill pill-alert">${d.unmatchedPayments.length} orphan${d.unmatchedPayments.length === 1 ? '' : 's'} · excluded from every total</span></div>
      <div class="table-wrap"><table class="report-table"><thead><tr><th>Payment</th><th>Claim it names</th><th>Date</th><th>Payee</th><th>Entered by</th><th>Amount</th></tr></thead><tbody>${d.unmatchedPayments.map(p => `<tr><td class="mono">${esc(p.id)}</td><td class="mono">${esc(p.claimId)}</td><td>${esc(fmtDate(p.date))}</td><td>${esc(p.payee)}</td><td>${esc(personName(p.enteredBy))}</td><td>${fmtMoney(p.amountCents)}</td></tr>`).join('')}</tbody></table></div>
      <div class="panel-foot">Kept exactly as found in the 2004 extract so the money can be traced. It is not attached to any claim and never counts in paid, reserve or limits.</div>
    </div>` : ''}
    <div class="panel health-detail"><div class="panel-body"><div class="row" style="align-items:flex-start;gap:9px">${icon('shield', 17, 'muted')}<div class="small muted"><strong style="color:var(--ink-soft)">A note on the rules.</strong> Duplicate customers are linked by canonical household while every old customer ID stays intact. Amounts are kept as whole cents, dates as ISO dates, and no closed claim or payment was rewritten. Legacy over-limit and out-of-coverage payments stay in history as facts about the past; the desk blocks new ones.</div></div></div></div>
  </div>`;
}

/* ---------- Command palette ---------- */
function quickPaletteItems() {
  const role = state.me.role;
  const items = [
    { icon: 'today', title: 'Today', sub: 'Your morning dashboard', href: '#/today' },
    { icon: 'claims', title: 'Open claims', sub: 'Priority order', href: '#/claims?open=1&sort=priority&dir=desc' },
    { icon: 'claims', title: 'All claims', sub: 'Full claims book in your scope', href: '#/claims' },
    { icon: 'customers', title: 'Customers', sub: 'Find by half a name or policy digits', href: '#/customers' }
  ];
  if (role !== 'INTAKE') items.push({ icon: 'approvals', title: 'Approvals', sub: 'Payments waiting for a signature', href: '#/approvals' });
  if (role !== 'INTAKE') items.push({ icon: 'reports', title: 'Monthly report', sub: 'Open, reserve, paid and overdue', href: '#/reports' });
  items.push({ icon: 'health', title: 'Data health', sub: 'What we found and how it is handled', href: '#/health' });
  return items;
}
function paletteItemHtml(item, idx) {
  return `<a class="palette-item" href="${attr(item.href)}" data-palette-index="${idx}"><span class="pi-icon">${icon(item.icon, 15)}</span><span class="pi-main"><strong>${esc(item.title)}</strong><small>${esc(item.sub || '')}</small></span>${item.side ? `<span class="pi-side">${esc(item.side)}</span>` : ''}</a>`;
}
function paletteQuickHtml() {
  const items = quickPaletteItems();
  state.palette.items = items;
  return `<div class="palette-section">Jump to</div>${items.map((it, i) => paletteItemHtml(it, i)).join('')}`;
}
function renderPaletteResults() {
  const box = $('#palette-results'); if (!box) return;
  const r = state.palette.results;
  if (!state.palette.q.trim()) { box.innerHTML = paletteQuickHtml(); return; }
  if (!r) { box.innerHTML = `<div class="palette-empty">Searching the book…</div>`; state.palette.items = []; return; }
  const items = [];
  let html = '';
  if ((r.customers || []).length) {
    html += `<div class="palette-section">Customers</div>`;
    for (const c of r.customers) items.push({ icon: 'customers', title: c.name, sub: `${c.town || '—'} · ${c.phone || c.email || 'no contact'}${c.aliasCount ? ` · ${c.aliasCount} alias${c.aliasCount === 1 ? '' : 'es'}` : ''}`, side: c.matchedPolicy ? c.matchedPolicy : `${c.openClaimCount} open`, href: `#/customers/${encodeURIComponent(c.id)}` });
  }
  if ((r.policies || []).length) {
    html += `<div class="palette-section">Policies</div>`;
    for (const p of r.policies) items.push({ icon: 'claims', title: p.matchedPolicy || 'Policy', sub: `${p.name} · ${p.town || '—'} · ${p.phone || ''}`, side: 'Open file', href: `#/customers/${encodeURIComponent(p.id)}` });
  }
  if ((r.claims || []).length) {
    html += `<div class="palette-section">Claims</div>`;
    for (const c of r.claims) items.push({ icon: 'claims', title: `${c.id} · ${c.customerName}`, sub: `${c.statusLabel} · ${c.policyId} · ${c.lossLabel}${c.overdue ? ' · overdue' : ''}`, side: state.me.role === 'INTAKE' ? (c.overdue ? 'Overdue' : c.statusLabel) : fmtMoney(c.reserveCents), href: `#/claims/${encodeURIComponent(c.id)}` });
  }
  state.palette.items = items;
  state.palette.cursor = 0;
  if (!items.length) html = `<div class="palette-empty"><strong>No matches for “${esc(state.palette.q.trim())}”</strong><br>Try half a name, a town, a claim number or the last four digits of a policy.</div>`;
  else html += `<div class="palette-section">${items.length} result${items.length === 1 ? '' : 's'} · press Enter to open</div>${items.map(paletteItemHtml).join('')}`;
  box.innerHTML = html;
}
let paletteSearchTimer = null;
async function paletteSearchNow() {
  const q = state.palette.q.trim();
  if (!q) { state.palette.results = null; renderPaletteResults(); return; }
  try {
    const res = await api('/api/search?q=' + encodeURIComponent(q));
    if (state.palette.q.trim() !== q || !state.palette.open) return;
    state.palette.results = res;
    renderPaletteResults();
  } catch (err) {
    if (state.palette.open) { const box = $('#palette-results'); if (box) box.innerHTML = `<div class="palette-empty">${esc(err.message)}</div>`; }
  }
}
function openPalette() {
  if (!state.me) return;
  state.palette = { open: true, q: '', results: null, cursor: 0, items: [] };
  const layer = $('#palette');
  layer.classList.remove('hidden');
  layer.innerHTML = `<div class="palette" role="document">
    <div class="palette-input-wrap">${icon('search', 20)}<input id="palette-input" type="text" placeholder="Search claims, customers, policies, towns…" autocomplete="off" spellcheck="false" aria-label="Search everything"><kbd class="esc">Esc</kbd></div>
    <div class="palette-results" id="palette-results">${paletteQuickHtml()}</div>
    <div class="palette-foot"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>Enter</kbd> open</span><span><kbd>Esc</kbd> close</span><span style="margin-left:auto">${esc(roleLabel(state.me.role))} scope · ${esc(state.me.name)}</span></div>
  </div>`;
  const input = $('#palette-input');
  input.addEventListener('input', () => {
    state.palette.q = input.value;
    state.palette.results = null; state.palette.cursor = 0;
    renderPaletteResults();
    clearTimeout(paletteSearchTimer);
    if (input.value.trim()) paletteSearchTimer = setTimeout(paletteSearchNow, 150); else { state.palette.results = null; renderPaletteResults(); }
  });
  input.focus();
}
function closePalette() {
  const layer = $('#palette'); if (!layer) return;
  layer.classList.add('hidden'); layer.innerHTML = '';
  state.palette.open = false;
}
function movePaletteCursor(delta) {
  const items = $$('#palette .palette-item'); if (!items.length) return;
  state.palette.cursor = (state.palette.cursor + delta + items.length) % items.length;
  items.forEach((el, i) => el.classList.toggle('is-cursor', i === state.palette.cursor));
  const el = items[state.palette.cursor]; if (el) el.scrollIntoView({ block: 'nearest' });
}


/* ---------- Modal helpers ---------- */
function openModal({ eyebrow = '', title = '', subtitle = '', body = '', foot = '', wide = false }) {
  const root = $('#modal-root');
  root.innerHTML = `<div class="modal-backdrop" data-modal-backdrop>
    <div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${attr(title)}">
      <div class="modal-head"><div><div class="eyebrow">${esc(eyebrow)}</div><h2>${esc(title)}</h2>${subtitle ? `<p>${esc(subtitle)}</p>` : ''}</div><button type="button" class="icon-btn" data-action="close-modal" aria-label="Close">${icon('x', 18)}</button></div>
      <div class="modal-body">${body}</div>
      ${foot ? `<div class="modal-foot">${foot}</div>` : ''}
    </div>
  </div>`;
  setTimeout(() => { const el = root.querySelector('[data-autofocus]') || root.querySelector('input:not([type=hidden]),textarea,select'); if (el) { el.focus(); try { if (el.select && el.tagName === 'INPUT' && el.type !== 'checkbox') el.select(); } catch (_) {} } }, 30);
}
function closeModal() { const root = $('#modal-root'); if (root) root.innerHTML = ''; }
function formBusy(form, busy) {
  const btn = (form.id && document.querySelector(`button[form="${form.id}"]`)) || form.querySelector('button[type="submit"]');
  if (!btn) return;
  if (busy) { btn.dataset.origHtml = btn.innerHTML; btn.disabled = true; btn.innerHTML = `<span class="spinner"></span> Working…`; }
  else { btn.disabled = false; if (btn.dataset.origHtml) { btn.innerHTML = btn.dataset.origHtml; delete btn.dataset.origHtml; } }
}
function setFormError(form, msg) { const el = form.querySelector('[data-form-error]'); if (el) el.textContent = msg || ''; else if (msg) toast(msg, 'error'); }
function setModalError(msg) { const el = $('#modal-root [data-modal-error]'); if (el) el.textContent = msg || ''; if (msg) toast(msg, 'error'); }
async function afterMutation() {
  state.dashboard = null;
  await renderRoute();
  await refreshDashboardCounts();
}
function showConflict(err) {
  const cur = err && err.data && err.data.currentVersion;
  openModal({
    eyebrow: 'Claim changed', title: 'Someone else got there first',
    subtitle: 'This claim was updated since you opened it. Your change was not saved.',
    body: `<div class="inline-note warn">${icon('alert', 15)}<span>${esc((err && err.message) || 'The claim has a newer version.')}${cur !== undefined ? ` The current version is <strong>${esc(cur)}</strong>.` : ''}</span></div><p class="small muted mt-12">Reload the claim to see the latest status, reserve, payments and history before trying again.</p>`,
    foot: `<button type="button" class="btn btn-secondary" data-action="close-modal">Stay here</button><button type="button" class="btn btn-primary" data-action="reload-claim">${icon('refresh', 14)} Reload claim</button>`
  });
}

/* ---------- Payments ---------- */
function newIdemKey(prefix, claimId) {
  const rand = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `${prefix}-${claimId}-${rand}`;
}
function updatePaymentPreview(form) {
  const box = form.querySelector('[data-pay-preview]'); if (!box) return;
  const amt = parseDollarsToCents(form.querySelector('[name="amount"]').value);
  const lim = state.claimDetail ? state.claimDetail.limits : null;
  if (!lim) { box.innerHTML = ''; return; }
  const available = Math.max(0, lim.limitCents - (lim.paidCents || 0));
  if (amt === null || Number.isNaN(amt) || amt <= 0) { box.innerHTML = `<div class="inline-note info">${icon('info', 14)}<span>Enter the amount going out. The policy limit is ${fmtMoney(lim.limitCents)}; <strong>${fmtMoney(available)}</strong> is available after payments already made.</span></div>`; return; }
  const userLimit = state.me.paysUpToCents;
  if (amt > available) { box.innerHTML = `<div class="inline-note danger">${icon('alert', 14)}<span><strong>More than the remaining limit.</strong> Only ${fmtMoney(available)} is available on this claim, so this payment would be refused.</span></div>`; return; }
  if (userLimit !== null && userLimit !== undefined && amt > userLimit) { box.innerHTML = `<div class="inline-note warn">${icon('clock', 14)}<span><strong>This will be held for a second signature.</strong> ${fmtMoney(amt)} is above your ${fmtMoney(userLimit)} limit. It becomes paid only after a supervisor approves it.</span></div>`; return; }
  box.innerHTML = `<div class="inline-note info">${icon('checkCircle', 14)}<span><strong>This will be recorded as paid.</strong> ${fmtMoney(amt)} is within your ${fmtMoney(userLimit)} limit, and the claim will show ${fmtMoney((lim.paidCents || 0) + amt)} paid, net.</span></div>`;
}
function openPaymentModal(claimId) {
  const d = state.claimDetail;
  if (!d || d.claim.id !== claimId) { toast('Reload the claim before recording a payment.', 'warn'); return; }
  const c = d.claim, lim = d.limits, caps = d.capabilities;
  if (!caps.canPay) { toast(d.payBlockReason || 'A payment cannot be recorded on this claim.', 'warn'); return; }
  const available = Math.max(0, lim.limitCents - (lim.paidCents || 0));
  const suggested = lim.suggestedPaymentCents;
  const key = newIdemKey('pay', c.id);
  const body = `<form id="payment-form" data-form="payment-form" data-claim-id="${attr(c.id)}" data-key="${attr(key)}" novalidate>
    <div class="modal-summary">
      <span class="ms-label">Claim</span><span class="ms-val">${esc(c.id)} · ${esc(c.customerName)}</span>
      <span class="ms-label">Policy limit</span><span class="ms-val">${fmtMoney(lim.limitCents)}</span>
      <span class="ms-label">Paid, net so far</span><span class="ms-val">${fmtMoney(lim.paidCents)}</span>
      <span class="ms-label">Available now</span><span class="ms-val big">${fmtMoney(available)}</span>
    </div>
    <div class="field"><label for="pay-amount">Amount <span class="req">*</span></label>
      <div class="row gap-6"><div class="input-money grow"><span>$</span><input class="input" id="pay-amount" name="amount" type="text" inputmode="decimal" placeholder="0.00" autocomplete="off" data-autofocus></div>${suggested > 0 ? `<button type="button" class="btn btn-secondary btn-sm nowrap" data-action="use-suggested" data-cents="${suggested}">Use suggested ${fmtMoneyShort(suggested)}</button>` : ''}</div>
      <span class="hint">${suggested > 0 ? `Suggested ${fmtMoney(suggested)} = estimate ${fmtMoney(lim.estimateCents)} − deductible ${fmtMoney(lim.deductibleCents)} − paid ${fmtMoney(lim.grossPaidCents)}, within the limit.` : 'Enter the outgoing amount. The deductible was never paid out, so do not subtract it again.'}</span>
    </div>
    <div class="field mt-12"><label for="pay-payee">Payee <span class="req">*</span></label><input class="input" id="pay-payee" name="payee" type="text" placeholder="Who is being paid?" maxlength="200" autocomplete="off"><span class="hint">The person or business receiving the money.</span></div>
    <div class="mt-12" data-pay-preview></div>
    <div class="inline-note info">${icon('shield', 14)}<span>Every payment carries a unique key, so retrying a slow request cannot pay twice. Your limit is ${fmtMoney(state.me.paysUpToCents)}.</span></div>
    <div class="form-error" data-modal-error role="alert"></div>
  </form>`;
  openModal({
    eyebrow: `Record payment · ${c.id}`, title: 'Send a payment', subtitle: 'Money leaves the claim up to the policy limit. A payment above your signing limit waits for a supervisor.',
    body,
    foot: `<button type="button" class="btn btn-secondary" data-action="close-modal">Cancel</button><button type="submit" form="payment-form" class="btn btn-primary">${icon('card', 15)} Record payment</button>`
  });
  const form = $('#payment-form'); if (form) { form.addEventListener('input', () => updatePaymentPreview(form)); updatePaymentPreview(form); }
}
async function submitPayment(form) {
  setFormError(form, ''); setModalError('');
  const d = state.claimDetail; if (!d) return;
  const amount = parseDollarsToCents(form.querySelector('[name="amount"]').value);
  const payee = form.querySelector('[name="payee"]').value.trim();
  if (!Number.isInteger(amount) || amount <= 0) { setModalError('Enter a positive dollar amount, like 1250 or 1250.50.'); return; }
  if (!payee) { setModalError('Add who the payment is going to.'); form.querySelector('[name="payee"]').focus(); return; }
  const available = Math.max(0, d.limits.limitCents - d.limits.paidCents);
  if (amount > available) { setModalError(`This payment would take the claim past its ${fmtMoney(d.limits.limitCents)} policy limit. Only ${fmtMoney(available)} is still available.`); return; }
  formBusy(form, true);
  try {
    const res = await api('/api/claims/' + encodeURIComponent(form.dataset.claimId) + '/payments', { method: 'POST', body: { amountCents: amount, payee, key: form.dataset.key } });
    closeModal();
    if (res.status === 'waiting') toast(`Payment ${res.id} for ${fmtMoney(amount)} is waiting for a supervisor's signature.`, 'ok', 5200);
    else toast(`Payment ${res.id} for ${fmtMoney(amount)} to ${payee} is recorded as paid.`);
    await afterMutation();
  } catch (err) {
    formBusy(form, false);
    setModalError(err.message);
  }
}
function openRecoveryModal(claimId) {
  const d = state.claimDetail;
  if (!d || d.claim.id !== claimId) { toast('Reload the claim before recording a recovery.', 'warn'); return; }
  if (!d.capabilities.canRecover) { toast('A recovery cannot be recorded from this desk.', 'warn'); return; }
  const c = d.claim;
  const key = newIdemKey('rec', c.id);
  openModal({
    eyebrow: `Record recovery · ${c.id}`, title: 'Money coming back',
    subtitle: 'A recovery reduces paid, net. It is recorded as a negative paid item straight away and may be added even when the claim is closed.',
    body: `<form id="recovery-form" data-form="recovery-form" data-claim-id="${attr(c.id)}" data-key="${attr(key)}" novalidate>
      <div class="field"><label for="rec-amount">Recovery amount <span class="req">*</span></label><div class="input-money"><span>$</span><input class="input" id="rec-amount" name="amount" type="text" inputmode="decimal" placeholder="0.00" autocomplete="off" data-autofocus></div><span class="hint">Enter a positive amount. It will be stored and shown as a negative payment.</span></div>
      <div class="field mt-12"><label for="rec-payee">Received from <span class="req">*</span></label><input class="input" id="rec-payee" name="payee" type="text" placeholder="Who returned the money?" maxlength="200" autocomplete="off"></div>
      <div class="inline-note info">${icon('undo', 14)}<span>Recoveries are not checked against the policy limit or coverage. The claim's paid, net figure falls by the amount returned.</span></div>
      <div class="form-error" data-modal-error role="alert"></div>
    </form>`,
    foot: `<button type="button" class="btn btn-secondary" data-action="close-modal">Cancel</button><button type="submit" form="recovery-form" class="btn btn-primary">${icon('undo', 15)} Record recovery</button>`
  });
}
async function submitRecovery(form) {
  setModalError('');
  const amount = parseDollarsToCents(form.querySelector('[name="amount"]').value);
  const payee = form.querySelector('[name="payee"]').value.trim();
  if (!Number.isInteger(amount) || amount <= 0) { setModalError('Enter a positive recovery amount, like 420 or 420.75.'); return; }
  if (!payee) { setModalError('Add who returned the money.'); form.querySelector('[name="payee"]').focus(); return; }
  formBusy(form, true);
  try {
    const res = await api('/api/claims/' + encodeURIComponent(form.dataset.claimId) + '/recoveries', { method: 'POST', body: { amountCents: amount, payee, key: form.dataset.key } });
    closeModal();
    toast(`Recovery ${res.id} recorded: ${fmtMoney(amount)} returned by ${payee}.`);
    await afterMutation();
  } catch (err) { formBusy(form, false); setModalError(err.message); }
}

/* ---------- Notes & handling ---------- */
async function submitNote(form) {
  setFormError(form, '');
  const text = form.querySelector('[name="body"]').value.trim();
  if (!text) { setFormError(form, 'Write a note before saving.'); form.querySelector('[name="body"]').focus(); return; }
  formBusy(form, true);
  try {
    await api('/api/claims/' + encodeURIComponent(form.dataset.claimId) + '/notes', { method: 'POST', body: { body: text } });
    toast('Note saved. Last activity is now today.');
    await afterMutation();
  } catch (err) {
    formBusy(form, false);
    if (err.status === 409) showConflict(err); else setFormError(form, err.message);
  }
}
async function submitHandling(form) {
  setFormError(form, '');
  const d = state.claimDetail; if (!d) return;
  const c = d.claim, caps = d.capabilities;
  const payload = { version: c.version };
  const reserveEl = form.querySelector('[name="reserve"]');
  if (reserveEl) {
    const cents = parseDollarsToCents(reserveEl.value);
    if (!Number.isInteger(cents) || cents < 0) { setFormError(form, 'Reserve must be a dollar amount of 0 or more, with no more than two decimals.'); reserveEl.focus(); return; }
    if (cents !== c.reserveCents) payload.reserveCents = cents;
  }
  const adjEl = form.querySelector('[name="adjusterId"]');
  if (adjEl && caps.canAssign) {
    const val = adjEl.value;
    if (val === '__former__') {
      // leave the former adjuster unchanged unless the user picks a real person
    } else if (val === '' && c.adjusterId === null) {
      // already unassigned; nothing to send
    } else {
      const target = val || null;
      if (target !== c.adjusterId) payload.adjusterId = target;
    }
  }
  const stEl = form.querySelector('[name="status"]');
  if (stEl && caps.canPatchStatus && stEl.value !== c.status) payload.status = stEl.value;
  if (Object.keys(payload).length === 1) { toast('Nothing changed on this claim.', 'ok', 2600); return; }
  formBusy(form, true);
  try {
    const res = await api('/api/claims/' + encodeURIComponent(c.id), { method: 'PATCH', body: payload });
    if (res.status === 'closed' && c.status !== 'closed') toast(`Claim ${c.id} closed.`);
    else if (c.status === 'closed' && res.status !== 'closed') toast(`Claim ${c.id} reopened as ${statusLabel(res.status)}.`);
    else toast(`Claim ${c.id} updated.`);
    await afterMutation();
  } catch (err) {
    formBusy(form, false);
    if (err.status === 409) showConflict(err); else setFormError(form, err.message);
  }
}
function openReopenModal(claimId) {
  const d = state.claimDetail; if (!d || d.claim.id !== claimId) return;
  const c = d.claim;
  openModal({
    eyebrow: `Reopen claim · ${c.id}`, title: 'Put this claim back on the desk?',
    subtitle: 'Status moves back to Open and the closed date is cleared. The change is recorded in History.',
    body: `<div class="modal-summary"><span class="ms-label">Customer</span><span class="ms-val">${esc(c.customerName)}</span><span class="ms-label">Current status</span><span class="ms-val">${esc(statusLabel(c.status))}</span><span class="ms-label">Reserve</span><span class="ms-val">${fmtMoney(c.reserveCents)}</span><span class="ms-label">Paid, net</span><span class="ms-val">${fmtMoney(c.paidCents)}</span></div><div class="inline-note info">${icon('info', 14)}<span>Reopening does not change the reserve or any payment. It makes the claim open again for handling and reports.</span></div><div class="form-error" data-modal-error></div>`,
    foot: `<button type="button" class="btn btn-secondary" data-action="close-modal">Keep closed</button><button type="button" class="btn btn-primary" data-action="confirm-reopen" data-id="${attr(c.id)}">${icon('undo', 14)} Reopen claim</button>`
  });
}
async function confirmReopen(claimId, btn) {
  const d = state.claimDetail; if (!d) return;
  btn.disabled = true; setModalError('');
  try {
    await api('/api/claims/' + encodeURIComponent(claimId), { method: 'PATCH', body: { version: d.claim.version, status: 'open' } });
    closeModal(); toast(`Claim ${claimId} reopened.`);
    await afterMutation();
  } catch (err) {
    btn.disabled = false;
    if (err.status === 409) { closeModal(); showConflict(err); } else setModalError(err.message);
  }
}

/* ---------- Approve / void payments ---------- */
function findPaymentContext(paymentId) {
  if (state.claimDetail) {
    const d = state.claimDetail;
    const p = (d.payments || []).find(x => x.id === paymentId);
    if (p) return { id: p.id, claimId: d.claim.id, customerName: d.claim.customerName, payee: p.payee, amountCents: p.amountCents, date: p.date, enteredBy: p.enteredBy, enteredByName: p.enteredByName, status: p.status, kind: p.kind, office: d.claim.office, claimStatus: d.claim.status, paidCents: d.limits.paidCents, reserveCents: d.limits.reserveCents, limitCents: d.limits.limitCents, covered: d.claim.covered, pay: p };
  }
  const lists = [state.approvals || [], (state.dashboard && state.dashboard.approvals) || []];
  for (const list of lists) {
    const a = list.find(x => x.id === paymentId);
    if (a) return { id: a.id, claimId: a.claimId, customerName: a.customerName, payee: a.payee, amountCents: a.amountCents, date: a.date, enteredBy: a.enteredBy, enteredByName: a.enteredByName, status: 'waiting', kind: 'payment', office: a.claimOffice, claimStatus: a.claimStatus, paidCents: a.paidCents, reserveCents: a.reserveCents, limitCents: null, covered: a.covered, pay: null };
  }
  return null;
}
function openApproveModal(paymentId) {
  const ctx = findPaymentContext(paymentId);
  if (!ctx) { toast('Reload before approving this payment.', 'warn'); return; }
  if (state.me.role !== 'SUPERVISOR') { toast('Only a supervisor can approve a payment.', 'warn'); return; }
  if (ctx.enteredBy === state.me.login) { toast('You entered this payment; another supervisor must sign it.', 'warn'); return; }
  const lim = state.me.paysUpToCents;
  if (lim !== null && lim !== undefined && ctx.amountCents > lim) { toast(`This payment is above your signing limit of ${fmtMoney(lim)}.`, 'warn'); return; }
  const afterPaid = ctx.paidCents !== null && ctx.paidCents !== undefined ? ctx.paidCents + ctx.amountCents : null;
  openModal({
    eyebrow: `Second signature · ${ctx.id}`, title: 'Approve this payment?',
    subtitle: 'Approving turns the held payment into money paid today under your signature. It cannot be undone.',
    body: `<div class="modal-summary">
      <span class="ms-label">Payee</span><span class="ms-val">${esc(ctx.payee)}</span>
      <span class="ms-label">Claim</span><span class="ms-val"><a href="#/claims/${encodeURIComponent(ctx.claimId)}" class="link-btn">${esc(ctx.claimId)}</a> · ${esc(ctx.customerName)}</span>
      <span class="ms-label">Entered by</span><span class="ms-val">${esc(ctx.enteredByName || ctx.enteredBy || '—')} on ${esc(fmtDate(ctx.date))}</span>
      <span class="ms-label">Payment</span><span class="ms-val big">${fmtMoney(ctx.amountCents)}</span>
      ${afterPaid !== null ? `<span class="ms-label">Paid, net after approval</span><span class="ms-val">${fmtMoney(afterPaid)}</span>` : ''}
    </div>
    <div class="inline-note warn">${icon('shield', 14)}<span>By approving you confirm the payee, amount, coverage and remaining ${ctx.limitCents !== null ? 'policy limit of ' + fmtMoney(ctx.limitCents) : 'policy limit'} have been checked. Your name and the time are recorded in History.</span></div>
    <div class="form-error" data-modal-error role="alert"></div>`,
    foot: `<button type="button" class="btn btn-secondary" data-action="close-modal">Cancel</button><button type="button" class="btn btn-primary" data-action="confirm-approve" data-id="${attr(ctx.id)}">${icon('check', 15)} Approve ${fmtMoney(ctx.amountCents)}</button>`
  });
}
async function confirmApprove(paymentId, btn) {
  btn.disabled = true; setModalError('');
  try {
    const res = await api('/api/payments/' + encodeURIComponent(paymentId) + '/approve', { method: 'POST' });
    const ctx = findPaymentContext(paymentId);
    closeModal();
    toast(`Payment ${res.id} approved${ctx ? ` for ${fmtMoney(ctx.amountCents)}` : ''}. It is now paid.`);
    await afterMutation();
  } catch (err) { btn.disabled = false; setModalError(err.message); }
}
function openVoidModal(paymentId) {
  const ctx = findPaymentContext(paymentId);
  if (!ctx) { toast('Reload before voiding this payment.', 'warn'); return; }
  openModal({
    eyebrow: `Void payment · ${ctx.id}`, title: 'Stop this payment?',
    subtitle: 'Voiding can only be done while a payment is waiting for a signature. The record stays in history, crossed out, and never counts as paid.',
    body: `<div class="modal-summary"><span class="ms-label">Payee</span><span class="ms-val">${esc(ctx.payee)}</span><span class="ms-label">Claim</span><span class="ms-val">${esc(ctx.claimId)} · ${esc(ctx.customerName)}</span><span class="ms-label">Amount</span><span class="ms-val big">${fmtMoney(ctx.amountCents)}</span></div><div class="inline-note danger">${icon('alert', 14)}<span>This cannot be reversed. To pay the payee after voiding, record a new payment with a new key.</span></div><div class="form-error" data-modal-error></div>`,
    foot: `<button type="button" class="btn btn-secondary" data-action="close-modal">Keep it waiting</button><button type="button" class="btn btn-danger" data-action="confirm-void" data-id="${attr(ctx.id)}">Void payment</button>`
  });
}
async function confirmVoid(paymentId, btn) {
  btn.disabled = true; setModalError('');
  try {
    const res = await api('/api/payments/' + encodeURIComponent(paymentId) + '/void', { method: 'POST' });
    closeModal(); toast(`Payment ${res.id} was voided and no longer counts as paid.`);
    await afterMutation();
  } catch (err) { btn.disabled = false; setModalError(err.message); }
}

/* ---------- Bulk actions ---------- */
function updateBulkUI() {
  const bar = $('#bulk-bar'); if (!bar) return;
  const n = state.selectedClaims.size;
  const role = state.me.role;
  if (!n) { bar.innerHTML = ''; }
  else {
    const canAssign = role === 'INTAKE' || role === 'SUPERVISOR';
    const canStatus = role === 'SUPERVISOR' || role === 'ADJUSTER';
    bar.innerHTML = `<div class="bulk-bar"><strong>${n} selected</strong><span style="color:#b9c9c0">on this page</span><span class="spacer"></span>${canAssign ? `<button type="button" class="btn btn-sm" data-action="bulk-assign">${icon('user', 13)} Assign adjuster</button>` : ''}${canStatus ? `<button type="button" class="btn btn-sm" data-action="bulk-status">${icon('refresh', 13)} Change status</button>` : ''}${role === 'AUDITOR' ? '<span style="color:#b9c9c0">Auditors can look but not change claims.</span>' : ''}<button type="button" class="btn btn-sm" data-action="bulk-clear">${icon('x', 13)} Clear</button></div>`;
  }
  const items = (state.claimList && state.claimList.items) || [];
  items.forEach(i => {
    const cb = document.querySelector(`[data-claim-check][data-id="${CSS.escape(i.id)}"]`);
    const tr = cb ? cb.closest('tr') : null;
    if (cb) cb.checked = state.selectedClaims.has(i.id);
    if (tr) tr.classList.toggle('is-selected', state.selectedClaims.has(i.id));
  });
  const all = $('#claim-check-all');
  if (all) {
    const count = items.filter(i => state.selectedClaims.has(i.id)).length;
    all.checked = items.length > 0 && count === items.length;
    all.indeterminate = count > 0 && count < items.length;
  }
}
function openBulkAssignModal() {
  if (!state.selectedClaims.size) return;
  if (!['INTAKE', 'SUPERVISOR'].includes(state.me.role)) { toast('Only intake and supervisors can reassign claims.', 'warn'); return; }
  let people = (state.meta.people || []).filter(p => p.role === 'ADJUSTER');
  if (state.me.role === 'SUPERVISOR') people = people.filter(p => p.team === state.me.team);
  const teams = [...new Set(people.map(p => p.team))].sort();
  openModal({
    eyebrow: 'Bulk action', title: `Assign ${state.selectedClaims.size} claim${state.selectedClaims.size === 1 ? '' : 's'}`,
    subtitle: 'Every selected claim moves to one active adjuster in the same office. Reassignment flags clear; each change is logged separately.',
    body: `<form id="bulk-assign-form" data-form="bulk-assign-form"><div class="field"><label for="bulk-adj">New adjuster <span class="req">*</span></label><select class="select" id="bulk-adj" name="adjusterId" data-autofocus><option value="">Choose an adjuster…</option>${teams.map(t => `<optgroup label="${attr(t)}">${people.filter(p => p.team === t).map(p => `<option value="${attr(p.login)}">${esc(p.name)} — pays up to ${fmtMoneyShort(p.paysUpToCents)}</option>`).join('')}</optgroup>`).join('')}</select><span class="hint">Only active adjusters appear. Closed claims can be reassigned for record-keeping too.</span></div><div class="form-error" data-form-error></div></form>`,
    foot: `<button type="button" class="btn btn-secondary" data-action="close-modal">Cancel</button><button type="submit" form="bulk-assign-form" class="btn btn-primary">Assign ${state.selectedClaims.size} claim${state.selectedClaims.size === 1 ? '' : 's'}</button>`
  });
}
function openBulkStatusModal() {
  if (!state.selectedClaims.size) return;
  if (!['SUPERVISOR', 'ADJUSTER'].includes(state.me.role)) { toast('Only adjusters and supervisors can change claim status.', 'warn'); return; }
  openModal({
    eyebrow: 'Bulk action', title: `Change status on ${state.selectedClaims.size} claim${state.selectedClaims.size === 1 ? '' : 's'}`,
    subtitle: 'Status changes are saved one claim at a time. A claim with a payment waiting for signature will refuse to close; you will be told which ones did.',
    body: `<form id="bulk-status-form" data-form="bulk-status-form"><div class="field"><label for="bulk-status">New status <span class="req">*</span></label><select class="select" id="bulk-status" name="status" data-autofocus><option value="">Choose a status…</option><option value="open">Open — being worked on</option><option value="decided">Decided — ready to pay or close</option><option value="closed">Closed — finished</option></select><span class="hint">Closing sets the closed date to the business date and leaves any reserve as it was.</span></div><div class="form-error" data-form-error></div></form>`,
    foot: `<button type="button" class="btn btn-secondary" data-action="close-modal">Cancel</button><button type="submit" form="bulk-status-form" class="btn btn-primary">Apply status</button>`
  });
}
async function runBulkPatch(field, value, form) {
  const ids = [...state.selectedClaims];
  if (!ids.length) { closeModal(); return; }
  formBusy(form, true); setFormError(form, '');
  let ok = 0; const errs = [];
  for (const id of ids) {
    const item = state.currentClaims ? state.currentClaims.get(id) : null;
    if (!item) { errs.push(`${id}: no longer in this view`); continue; }
    try {
      await api('/api/claims/' + encodeURIComponent(id), { method: 'PATCH', body: { version: item.version, [field]: value } });
      ok++;
    } catch (err) { errs.push(`${id}: ${err.message}`); }
  }
  closeModal();
  state.selectedClaims = new Set();
  if (ok) toast(`${ok} claim${ok === 1 ? '' : 's'} updated${errs.length ? ` · ${errs.length} could not be changed` : ''}.`, errs.length ? 'warn' : 'ok', 5600);
  if (errs.length) toast(errs.slice(0, 2).join(' ') + (errs.length > 2 ? ` (+${errs.length - 2} more)` : ''), 'error', 7000);
  await afterMutation();
}
async function submitBulkAssign(form) {
  const val = form.querySelector('[name="adjusterId"]').value;
  if (!val) { setFormError(form, 'Choose an adjuster first.'); return; }
  await runBulkPatch('adjusterId', val, form);
}
async function submitBulkStatus(form) {
  const val = form.querySelector('[name="status"]').value;
  if (!val) { setFormError(form, 'Choose a status first.'); return; }
  await runBulkPatch('status', val, form);
}

/* ---------- New claim ---------- */
function openNewClaimModal() {
  if (!['INTAKE', 'SUPERVISOR'].includes(state.me.role)) { toast('Only intake and supervisors can open a new claim.', 'warn'); return; }
  const today = state.meta.businessDate;
  const losses = state.meta.losses || {};
  openModal({
    wide: true, eyebrow: 'New claim', title: 'Open a claim',
    subtitle: state.me.role === 'SUPERVISOR' ? `Claims you open belong to the ${state.me.team} office. Leave the adjuster empty to assign it under Handling.` : 'Gather the facts in the customer’s words. The claim opens as New with no reserve; an adjuster takes it from there.',
    body: `<form id="new-claim-form" data-form="new-claim-form" novalidate>
      <div class="form-grid-2">
        <div class="field"><label for="nc-policy">Policy number <span class="req">*</span></label><input class="input mono" id="nc-policy" name="policyId" type="text" placeholder="HP-C-417841" autocomplete="off" data-autofocus><span class="hint">Find it first under Customers if you need to.</span></div>
        <div class="field"><label for="nc-loss">Kind of loss <span class="req">*</span></label><select class="select" id="nc-loss" name="loss"><option value="">Choose the kind of loss…</option>${Object.entries(losses).map(([k, v]) => `<option value="${attr(k)}">${esc(v)} (${esc(k)})</option>`).join('')}</select></div>
        <div class="field"><label for="nc-loss-date">Date of loss <span class="req">*</span></label><input class="input" id="nc-loss-date" name="lossDate" type="date" value="${attr(today)}" max="${attr(today)}"></div>
        <div class="field"><label for="nc-reported-date">Date reported</label><input class="input" id="nc-reported-date" name="reportedDate" type="date" value="${attr(today)}" max="${attr(today)}"><span class="hint">Defaults to today, ${esc(fmtDate(today))}. Cannot be before the loss.</span></div>
      </div>
      <div class="field mt-12"><label for="nc-place">Where it happened <span class="req">*</span></label><input class="input" id="nc-place" name="place" type="text" maxlength="300" placeholder="Street, town or place"></div>
      <div class="field mt-12"><label for="nc-story">What happened <span class="req">*</span></label><textarea class="textarea" id="nc-story" name="whatHappened" maxlength="4000" placeholder="In the customer’s words: what happened, when they noticed, what was damaged…"></textarea></div>
      <div class="inline-note info">${icon('info', 14)}<span>The claim number is allocated automatically. Coverage is worked out from the policy term and the loss code when the claim opens.</span></div>
      <div class="form-error" data-form-error></div>
    </form>`,
    foot: `<button type="button" class="btn btn-secondary" data-action="close-modal">Cancel</button><button type="submit" form="new-claim-form" class="btn btn-primary">${icon('plus', 15)} Open claim</button>`
  });
}
async function submitNewClaim(form) {
  setFormError(form, '');
  const body = {
    policyId: form.querySelector('[name="policyId"]').value.trim(), loss: form.querySelector('[name="loss"]').value,
    lossDate: form.querySelector('[name="lossDate"]').value, reportedDate: form.querySelector('[name="reportedDate"]').value,
    place: form.querySelector('[name="place"]').value.trim(), whatHappened: form.querySelector('[name="whatHappened"]').value.trim()
  };
  if (!body.policyId) { setFormError(form, 'Enter the policy number.'); return; }
  if (!body.loss) { setFormError(form, 'Choose the kind of loss.'); return; }
  if (!body.lossDate) { setFormError(form, 'Add the date of loss.'); return; }
  if (!body.place) { setFormError(form, 'Add where the loss happened.'); return; }
  if (!body.whatHappened) { setFormError(form, 'Write down what happened.'); return; }
  formBusy(form, true);
  try {
    const res = await api('/api/claims', { method: 'POST', body });
    closeModal(); state.dashboard = null;
    toast(`Claim ${res.id} opened as New.`);
    if (parseRoute().section === 'claim') await afterMutation(); else navigate('#/claims/' + encodeURIComponent(res.id));
    refreshDashboardCounts();
  } catch (err) { formBusy(form, false); setFormError(form, err.message); }
}

/* ---------- Saved views & export ---------- */
function currentSavedMatch() {
  const route = parseRoute(); if (route.section !== 'claims') return null;
  const q = Object.fromEntries(Object.entries(route.params).filter(([k]) => k !== 'page'));
  return (state.savedViews || []).find(v => JSON.stringify(v.query) === JSON.stringify(q)) || null;
}
function openSaveViewModal() {
  const existing = currentSavedMatch();
  openModal({
    eyebrow: 'Saved view', title: existing ? 'Update this saved view' : 'Save this view',
    subtitle: 'Saved views keep the search, chips, filters and sort order — not the page. They are stored on your account and work on any computer.',
    body: `<form id="save-view-form" data-form="save-view-form"><div class="field"><label for="sv-name">View name <span class="req">*</span></label><input class="input" id="sv-name" name="name" type="text" maxlength="60" value="${attr(existing ? existing.name : '')}" placeholder="e.g. South Shore payments to review" autocomplete="off" data-autofocus></div><span class="hint">Saving under an existing name replaces that view's filters.</span><div class="form-error" data-form-error></div></form>`,
    foot: `${existing ? `<button type="button" class="btn btn-danger-ghost" style="margin-right:auto" data-action="delete-view" data-id="${existing.id}">${icon('trash', 14)} Delete view</button>` : ''}<button type="button" class="btn btn-secondary" data-action="close-modal">Cancel</button><button type="submit" form="save-view-form" class="btn btn-primary">${icon('bookmark', 14)} ${existing ? 'Update view' : 'Save view'}</button>`
  });
}
async function submitSaveView(form) {
  setFormError(form, '');
  const name = form.querySelector('[name="name"]').value.trim();
  if (!name) { setFormError(form, 'Give this view a name.'); form.querySelector('[name="name"]').focus(); return; }
  const route = parseRoute(); if (route.section !== 'claims') { setFormError(form, 'Open the claims list before saving a view.'); return; }
  const query = Object.fromEntries(Object.entries(route.params).filter(([k]) => k !== 'page'));
  formBusy(form, true);
  try {
    await api('/api/views', { method: 'POST', body: { name, query } });
    await ensureSavedViews(true);
    closeModal(); toast(`View “${name}” saved.`);
    await afterMutation();
  } catch (err) { formBusy(form, false); setFormError(form, err.message); }
}
async function deleteSavedView(id) {
  try {
    await api('/api/views/' + encodeURIComponent(id), { method: 'DELETE' });
    await ensureSavedViews(true); closeModal(); toast('Saved view deleted.');
    await afterMutation();
  } catch (err) { toast(err.message, 'error'); }
}
async function exportClaims() {
  const route = parseRoute();
  const q = route.section === 'claims' ? { ...route.params } : {};
  delete q.page;
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) sp.set(k, v);
  const isIntake = state.me.role === 'INTAKE';
  sp.set('cols', isIntake ? 'claim,status,covered,customer,policy,product,loss,loss_date,reported_date,office,adjuster,activity,overdue' : 'claim,status,covered,customer,policy,product,loss,loss_date,reported_date,adjuster,reserve,paid,waiting,activity,overdue');
  try {
    const res = await fetch('/api/claims/export?' + sp.toString(), { credentials: 'same-origin' });
    if (!res.ok) { let msg = `Export failed (${res.status}).`; try { const j = await res.json(); if (j.error) msg = j.error; } catch (_) {} throw new Error(msg); }
    const blob = await res.blob();
    const cd = res.headers.get('Content-Disposition') || '';
    const m = /filename="([^"]+)"/.exec(cd);
    const filename = m ? m[1] : 'harbor-pine-claims.csv';
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    const count = state.claimList && parseRoute().section === 'claims' ? state.claimList.total : null;
    toast(`Exported ${filename}${count !== null ? ` · ${fmtInt(count)} claim${count === 1 ? '' : 's'}` : ''}. Every row in the current view is included.`);
  } catch (err) { toast(err.message || 'The export could not be produced.', 'error'); }
}

/* ---------- Keyboard help ---------- */
function openShortcutsModal() {
  openModal({
    eyebrow: 'Keyboard', title: 'Shortcuts worth knowing',
    subtitle: 'The desk is built for a keyboard and a dense list. Everything also works with a mouse.',
    body: `<div class="modal-summary" style="grid-template-columns:auto 1fr">
      <span><kbd>⌘</kbd> <kbd>K</kbd> / <kbd>Ctrl</kbd> <kbd>K</kbd></span><span>Open search from anywhere</span>
      <span><kbd>/</kbd></span><span>Search everything (outside a text box)</span>
      <span><kbd>↑</kbd> <kbd>↓</kbd> then <kbd>Enter</kbd></span><span>Move through search results and open one</span>
      <span><kbd>?</kbd></span><span>Open this shortcut sheet</span>
      <span><kbd>Esc</kbd></span><span>Close a sheet, search or menu</span>
      <span><kbd>Tab</kbd></span><span>Move through filters, checkboxes and actions</span>
    </div><p class="small muted">In search, try half a customer name, a claim number, a policy number, any two digits of a policy or a phone number, or a town. Old customer names are searched too.</p>`,
    foot: `<button type="button" class="btn btn-primary" data-action="close-modal">Got it</button>`
  });
}

/* ---------- Event wiring ---------- */
let claimSearchTimer = null;
let customerSearchTimer = null;

async function handleClick(e) {
  if (e.target.id === 'palette') { closePalette(); return; }
  if (e.target.closest('.palette-item')) {
    e.preventDefault();
    const href = e.target.closest('.palette-item').getAttribute('href');
    closePalette();
    if (href) navigate(href);
    return;
  }
  if (e.target.matches && e.target.matches('[data-modal-backdrop]')) { closeModal(); return; }
  if (e.target.closest('#menu-toggle')) { setNavOpen(!document.body.classList.contains('nav-open')); return; }
  if (e.target.closest('#search-trigger')) { openPalette(); return; }
  if (e.target.closest('#help-btn')) { openShortcutsModal(); return; }
  if (e.target.closest('.nav-item')) { setNavOpen(false); }
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const action = el.dataset.action;
  if (action === 'open-claim' && e.target.closest('input,button,a,select,label')) return;
  switch (action) {
    case 'signin-role': state.signinRole = el.dataset.role; renderSignIn(); break;
    case 'signin': doSignin(el.dataset.id); break;
    case 'logout': doLogout(); break;
    case 'close-modal': closeModal(); break;
    case 'reload-route': renderRoute(); break;
    case 'reload-claim': closeModal(); toast('Claim reloaded from the server.'); renderRoute(); break;
    case 'go': if (el.dataset.href) { e.preventDefault(); navigate(el.dataset.href); } break;
    case 'open-claim': navigate('#/claims/' + encodeURIComponent(el.dataset.id)); break;
    case 'claim-sort': updateClaimQuery({ sort: el.dataset.sort, dir: el.dataset.dir, page: '0' }, { replace: true }); break;
    case 'claim-page': {
      const r = parseRoute(); const q = { ...(r.section === 'claims' ? r.params : {}) };
      const p = String(el.dataset.page || '0'); if (p === '0') delete q.page; else q.page = p;
      navigate(claimsHash(q));
      break;
    }
    case 'claim-chip': {
      const chip = el.dataset.chip; const r = parseRoute(); const cur = r.params;
      if (chip === 'all') updateClaimQuery({ open: '', status: '', overdue: '', waiting: '' });
      else if (chip === 'open') updateClaimQuery({ open: cur.open === '1' ? '' : '1', status: '' });
      else if (chip === 'status') { const v = el.dataset.value; updateClaimQuery({ status: cur.status === v ? '' : v, open: '' }); }
      else if (chip === 'overdue') updateClaimQuery({ overdue: cur.overdue === '1' ? '' : '1' });
      else if (chip === 'waiting') updateClaimQuery({ waiting: cur.waiting === '1' ? '' : '1' });
      break;
    }
    case 'claim-remove-filter': updateClaimQuery({ [el.dataset.key]: '' }); break;
    case 'claim-clear-filters': navigate('#/claims'); break;
    case 'toggle-more-filters': {
      state.moreOpenFilters = !state.moreOpenFilters;
      const box = $('#filter-more'); if (box) box.classList.toggle('hidden', !state.moreOpenFilters);
      el.setAttribute('aria-expanded', String(!!state.moreOpenFilters));
      break;
    }
    case 'new-claim': openNewClaimModal(); break;
    case 'save-view': openSaveViewModal(); break;
    case 'delete-view': deleteSavedView(el.dataset.id); break;
    case 'export-claims': exportClaims(); break;
    case 'bulk-assign': openBulkAssignModal(); break;
    case 'bulk-status': openBulkStatusModal(); break;
    case 'bulk-clear': state.selectedClaims = new Set(); updateBulkUI(); break;
    case 'open-pay': openPaymentModal(el.dataset.id || (state.claimDetail && state.claimDetail.claim.id)); break;
    case 'use-suggested': {
      const form = $('#payment-form'); if (!form) break;
      const input = form.querySelector('[name="amount"]'); input.value = (Number(el.dataset.cents) / 100).toFixed(2); updatePaymentPreview(form); const payee = form.querySelector('[name="payee"]'); if (payee) payee.focus();
      break;
    }
    case 'open-recovery': openRecoveryModal(el.dataset.id || (state.claimDetail && state.claimDetail.claim.id)); break;
    case 'focus-note': {
      const ta = $('[data-focus-key="note-body"]'); if (ta) { ta.scrollIntoView({ block: 'center', behavior: 'smooth' }); ta.focus({ preventScroll: true }); }
      break;
    }
    case 'quick-reopen': openReopenModal(el.dataset.id || (state.claimDetail && state.claimDetail.claim.id)); break;
    case 'confirm-reopen': confirmReopen(el.dataset.id, el); break;
    case 'approve-payment': openApproveModal(el.dataset.id); break;
    case 'confirm-approve': confirmApprove(el.dataset.id, el); break;
    case 'void-payment': openVoidModal(el.dataset.id); break;
    case 'confirm-void': confirmVoid(el.dataset.id, el); break;
    case 'customer-clear-search': navigate('#/customers'); break;
    default: break;
  }
}

function handleChange(e) {
  const t = e.target;
  if (t.matches('[data-claim-check]')) {
    const id = t.dataset.id;
    if (t.checked) state.selectedClaims.add(id); else state.selectedClaims.delete(id);
    updateBulkUI(); return;
  }
  if (t.id === 'claim-check-all') {
    const items = (state.claimList && state.claimList.items) || [];
    if (t.checked) items.forEach(i => state.selectedClaims.add(i.id)); else state.selectedClaims = new Set();
    updateBulkUI(); return;
  }
  const filterEl = t.closest('[data-claim-filter]');
  if (filterEl) {
    const key = filterEl.dataset.claimFilter, val = filterEl.value;
    if (key === 'flag') {
      const patch = {}; for (const f of CLAIM_FLAG_KEYS) patch[f] = ''; if (val) patch[val] = '1';
      updateClaimQuery(patch);
    } else updateClaimQuery({ [key]: val });
    return;
  }
  if (t.matches('[data-claim-sort-select]')) { updateClaimQuery({ sort: t.value, page: '0' }); return; }
  if (t.matches('[data-claim-dir-select]')) { updateClaimQuery({ dir: t.value, page: '0' }); return; }
  if (t.matches('[data-claim-view]')) {
    const id = t.value; if (!id) return;
    const v = (state.savedViews || []).find(x => String(x.id) === String(id));
    if (v) navigate(claimsHash({ ...v.query, page: '0' })); else toast('That saved view is no longer available.', 'warn');
    return;
  }
}

function handleInput(e) {
  const t = e.target;
  if (t.matches('[data-claim-search]')) {
    clearTimeout(claimSearchTimer);
    const val = t.value;
    claimSearchTimer = setTimeout(() => {
      if (!location.hash.startsWith('#/claims')) return;
      updateClaimQuery({ q: val, page: '0' }, { replace: true });
    }, 280);
    return;
  }
  if (t.matches('[data-customer-search]')) {
    clearTimeout(customerSearchTimer);
    const val = t.value;
    customerSearchTimer = setTimeout(() => {
      if (!location.hash.startsWith('#/customers')) return;
      const q = val.trim();
      navigate('#/customers' + (q ? '?q=' + encodeURIComponent(q) : ''), { replace: true });
    }, 220);
    return;
  }
}

function handleSubmit(e) {
  const form = e.target.closest('form[data-form]'); if (!form) return;
  e.preventDefault();
  switch (form.dataset.form) {
    case 'payment-form': submitPayment(form); break;
    case 'recovery-form': submitRecovery(form); break;
    case 'note-form': submitNote(form); break;
    case 'handling-form': submitHandling(form); break;
    case 'bulk-assign-form': submitBulkAssign(form); break;
    case 'bulk-status-form': submitBulkStatus(form); break;
    case 'new-claim-form': submitNewClaim(form); break;
    case 'save-view-form': submitSaveView(form); break;
    default: break;
  }
}

function handleKeydown(e) {
  const key = e.key;
  const mod = e.metaKey || e.ctrlKey;
  if (state.palette.open) {
    if (key === 'ArrowDown') { e.preventDefault(); movePaletteCursor(1); return; }
    if (key === 'ArrowUp') { e.preventDefault(); movePaletteCursor(-1); return; }
    if (key === 'Enter') {
      e.preventDefault();
      const items = $$('#palette .palette-item'); const el = items[state.palette.cursor];
      if (el) { const href = el.getAttribute('href'); closePalette(); if (href) navigate(href); }
      return;
    }
    if (key === 'Escape') { e.preventDefault(); closePalette(); return; }
    if (mod && key.toLowerCase() === 'k') { e.preventDefault(); closePalette(); return; }
  }
  if (mod && key.toLowerCase() === 'k') {
    if (!state.me) return;
    e.preventDefault();
    if (state.palette.open) closePalette(); else openPalette();
    return;
  }
  if (key === 'Escape') {
    if ($('#modal-root').children.length) { closeModal(); return; }
    if (document.body.classList.contains('nav-open')) { setNavOpen(false); return; }
    return;
  }
  if (!state.me || $('#modal-root').children.length) return;
  const tag = (e.target.tagName || '').toLowerCase();
  const typing = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable;
  if (typing) return;
  if (key === '/') { e.preventDefault(); openPalette(); }
  else if (key === '?') { e.preventDefault(); openShortcutsModal(); }
}

let listenersBound = false;
function initEventListeners() {
  if (listenersBound) return; listenersBound = true;
  document.addEventListener('click', handleClick);
  document.addEventListener('change', handleChange);
  document.addEventListener('input', handleInput);
  document.addEventListener('submit', handleSubmit);
  document.addEventListener('keydown', handleKeydown);
  window.addEventListener('hashchange', () => { if (state.me) renderRoute(); });
}

/* ---------- Film & boot ---------- */
async function filmSignIn(userId, opts = {}) {
  const data = await api('/api/film/session', { method: 'POST', body: { userId, fresh: !!opts.fresh }, noAuthRedirect: true });
  state.me = data.user; state.film = true; state.dashboard = null; state.savedViews = null; state.claimDetail = null;
  await enterApp();
  return data;
}
function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script'); s.src = src; s.async = true;
    s.onload = () => resolve(); s.onerror = () => reject(new Error('Could not load ' + src));
    document.body.appendChild(s);
  });
}
async function startFilm() {
  state.filmAuto = true;
  document.body.classList.add('film-mode');
  try { await loadSigninPeople(); } catch (_) {}
  showSignIn();
  try {
    await loadScript('/film.js');
    if (typeof window.runHarborPineFilm === 'function') { await window.runHarborPineFilm(); return; }
  } catch (err) { console.error('Film script unavailable', err); }
  try { await filmSignIn('gadeyemi', { fresh: true }); navigate('#/today'); }
  catch (err) { showSignIn(err.message); }
}

async function initAppBoot() {
  const params = new URLSearchParams(location.search);
  state.film = params.get('film') === '1';
  initEventListeners();
  if (state.film) { await startFilm(); return; }
  try {
    const me = await api('/api/me', { noAuthRedirect: true });
    if (me && me.user) { state.me = me.user; state.film = !!me.film; await enterApp(); }
    else { try { await loadSigninPeople(); } catch (_) {} showSignIn(); }
  } catch (err) {
    try { await loadSigninPeople(); } catch (_) {}
    if (err.status === 401) showSignIn(); else showSignIn(err.message);
  }
}

window.HP = {
  state, api, icon, esc, attr, fmtMoney, fmtMoneyShort, fmtDate, fmtDateShort, fmtDateTime, statusPill, toast, navigate, renderRoute, parseRoute,
  enterApp, filmSignIn, doSignin, doLogout, showSignIn, renderSignIn, openPalette, closePalette, openModal, closeModal, openPaymentModal, openRecoveryModal,
  openApproveModal, openVoidModal, openReopenModal, openNewClaimModal, afterMutation, refreshDashboardCounts, updatePaymentPreview, claimDetailHtml
};

document.addEventListener('DOMContentLoaded', initAppBoot);
