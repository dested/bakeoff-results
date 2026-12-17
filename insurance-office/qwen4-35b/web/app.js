// The shell: who you are, where you are, and the keys that get you around.

import { api, listQuery } from './api.js';
import { esc, fmtDay, toast, initials, qs, qsa } from './util.js';
import { renderSignin } from './views/signin.js';
import { renderMorning } from './views/morning.js';
import { renderList } from './views/list.js';
import { renderClaim } from './views/claim.js';
import { renderReport } from './views/report.js';
import { renderSearch } from './views/search.js';
import { renderProblems } from './views/problems.js';
import { renderNewClaim } from './views/newclaim.js';

export const state = {
  person: null,
  meta: null,
  report: null,
  morning: null,
  route: { name: 'morning', params: {}, query: {} },
  selected: new Set(),
  focusIndex: 0,
  helpOpen: false,
  film: false,
};

const app = qs('#app');

// ---------------------------------------------------------------- routing

const ROUTES = [
  { re: /^\/signin$/, name: 'signin' },
  { re: /^\/$/, name: 'morning' },
  { re: /^\/morning$/, name: 'morning' },
  { re: /^\/claims$/, name: 'list' },
  { re: /^\/claims\/([^/]+)$/, name: 'claim', param: 'id' },
  { re: /^\/new$/, name: 'new' },
  { re: /^\/report$/, name: 'report' },
  { re: /^\/search$/, name: 'search' },
  { re: /^\/problems$/, name: 'problems' },
];

function parseHash() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [path, query] = raw.split('?');
  const q = Object.fromEntries(new URLSearchParams(query || ''));
  for (const r of ROUTES) {
    const m = r.re.exec(path);
    if (m) {
      const params = {};
      if (r.param) params[r.param] = decodeURIComponent(m[1]);
      return { name: r.name, params, query: q, path };
    }
  }
  return { name: 'morning', params: {}, query: q, path: '/' };
}

export function navigate(to, replace) {
  const hash = '#' + (to.startsWith('/') ? to : '/' + to);
  if (location.hash === hash) { render(); return; }
  if (replace) location.replace(hash); else location.hash = hash;
}

window.addEventListener('hashchange', () => { state.selected.clear(); render(); });

// ---------------------------------------------------------------- boot

export async function boot() {
  state.film = new URLSearchParams(location.search).get('film') === '1';
  if (state.film) document.cookie = 'hp_film=1; path=/';
  try {
    state.person = await api.session();
  } catch {
    state.person = null;
  }
  try { state.meta = await api.meta(); } catch { state.meta = null; }
  if (state.person) await refreshReport();
  if (!state.person && !state.film) {
    renderSignin(app, boot);
    return;
  }
  if (state.film && !state.person) {
    // the film plays the door itself: it picks a name from the roster
    render();
    startKeyboard();
    window.__hp = { state, api, navigate, render, refreshReport, reload, toast };
    const { startFilmSafe } = await import('./film.js');
    startFilmSafe();
    return;
  }
  render();
  startKeyboard();
  window.__hp = { state, api, navigate, render, refreshReport, reload, toast };
  if (state.film) {
    const { startFilmSafe } = await import('./film.js');
    startFilmSafe();
  }
}

export async function refreshReport() {
  try { state.report = await api.report(); } catch { state.report = null; }
  return state.report;
}

export async function reload() {
  try { state.meta = await api.meta(); } catch { /* ignore */ }
  await refreshReport();
  render();
}

// ---------------------------------------------------------------- shell

const NAV = [
  { name: 'morning', label: 'Morning', hash: '/', key: 'M' },
  { name: 'list', label: 'Claims', hash: '/claims', key: 'C' },
  { name: 'report', label: 'Numbers', hash: '/report', key: 'R' },
  { name: 'search', label: 'Find', hash: '/search', key: 'F' },
  { name: 'problems', label: 'Data problems', hash: '/problems', key: 'P' },
];

function shellHtml(inner, crumbs) {
  const p = state.person;
  const roleLabel = { INTAKE: 'Intake', ADJUSTER: 'Adjuster', SUPERVISOR: 'Supervisor', AUDITOR: 'Auditor' }[p.role] || p.role;
  const badge = state.report && state.report.waitingPayments && p.role === 'SUPERVISOR'
    ? `<span class="badge">${state.report.waitingPayments}</span>` : '';
  return `
<div class="shell">
  <aside class="sidebar">
    <div class="brand">
      <div class="mark">
        <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#2c6b52"/><path d="M16 6c4 4 6 7 6 11a6 6 0 0 1-12 0c0-4 2-7 6-11z" fill="#f6f5f1"/></svg>
        <div><div class="name">Harbor &amp; Pine</div><div class="sub">Claims</div></div>
      </div>
    </div>
    <nav class="nav">
      ${NAV.map((n) => `<a href="#${n.hash}" class="${state.route.name === n.name || (n.name === 'list' && state.route.name === 'claim') ? 'on' : ''}">${esc(n.label)}<span class="key">${n.key}</span>${n.name === 'list' ? badge : ''}</a>`).join('')}
      <div class="group">Shortcuts</div>
      <a href="#/" data-act="help">What do I do first<span class="key">?</span></a>
    </nav>
    <div class="sidefoot">
      <div class="who">${esc(p.name)}</div>
      <div>${esc(roleLabel)}${p.team ? ' · ' + esc(p.team) : ''}</div>
      ${p.paysUpToCents != null ? `<div class="tiny" style="margin-top:4px">May pay up to $${(p.paysUpToCents / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })} alone</div>` : '<div class="tiny" style="margin-top:4px">No payment authority</div>'}
      ${p.leftOn ? `<div class="tiny" style="margin-top:6px;color:#e8b4b4">Left on ${esc(p.leftOn)}</div>` : ''}
      <button class="btn sm ghost" data-act="signout" style="color:#c3d5cb">Sign out</button>
    </div>
  </aside>
  <div class="main">
    <header class="topbar">
      <div class="crumbs">${crumbs}</div>
      <div class="spacer"></div>
      <div class="searchbox">
        <span class="icon">⌕</span>
        <input id="global-search" type="search" placeholder="Search claims, customers, policies, people" autocomplete="off">
        <span class="slash">/</span>
      </div>
      <button class="btn sm ghost" data-act="help" title="Keyboard">?</button>
    </header>
    <main class="content ${state.route.name === 'list' ? 'flush' : ''}" id="content">${inner}</main>
  </div>
</div>`;
}

function crumbsFor() {
  const r = state.route;
  if (r.name === 'morning') return `<b>Morning</b> <span class="muted">${esc(fmtDay(state.meta ? state.meta.asOf : new Date().toISOString().slice(0, 10)))}</span>`;
  if (r.name === 'list') return `<b>Claims</b>`;
  if (r.name === 'claim') return `<a href="#/claims">Claims</a> <span class="muted">/</span> <b class="num">${esc(r.params.id)}</b>`;
  if (r.name === 'report') return `<b>Numbers</b>`;
  if (r.name === 'search') return `<b>Find</b>`;
  if (r.name === 'problems') return `<b>Data problems</b>`;
  if (r.name === 'new') return `<a href="#/claims">Claims</a> <span class="muted">/</span> <b>Open one</b>`;
  return '';
}

let currentHtml = '';
export function render() {
  state.route = parseHash();
  if (!state.person) { renderSignin(app, boot); return; }
  let inner = '';
  let after = null;
  try {
    const out = VIEW[state.route.name] ? VIEW[state.route.name](state) : '<div class="empty"><b>Nothing here</b></div>';
    if (typeof out === 'string') inner = out;
    else { inner = out.html; after = out.after; }
  } catch (e) {
    console.error(e);
    inner = `<div class="banner bad"><b>That did not work.</b><span class="grow">${esc(e.message)}</span></div>`;
  }
  app.innerHTML = shellHtml(inner, crumbsFor());
  currentHtml = inner;
  wireShell();
  if (after) { try { after(qs('#content')); } catch (e) { console.error(e); } }
}

const VIEW = {
  morning: renderMorning,
  list: renderList,
  claim: renderClaim,
  report: renderReport,
  search: renderSearch,
  problems: renderProblems,
  new: renderNewClaim,
};

function wireShell() {
  qsa('[data-act="signout"]').forEach((b) => b.addEventListener('click', async () => {
    await api.logout().catch(() => {});
    state.person = null;
    location.hash = '';
    renderSignin(app, boot);
  }));
  qsa('[data-act="help"]').forEach((b) => b.addEventListener('click', () => toggleHelp()));
  const gs = qs('#global-search');
  if (gs) {
    gs.value = state.route.query.q || '';
    gs.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const v = gs.value.trim();
        navigate('/claims' + (v ? '?q=' + encodeURIComponent(v) : ''));
        gs.blur();
      }
      if (e.key === 'Escape') { gs.blur(); }
    });
  }
}

// ---------------------------------------------------------------- keyboard

let gPrefix = false;
function startKeyboard() {
  window.addEventListener('keydown', (e) => {
    if (state.film && window.__filmLock) return;
    const tag = (e.target.tagName || '').toLowerCase();
    const typing = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable;
    if (e.key === 'Escape') {
      if (state.helpOpen) { toggleHelp(false); e.preventDefault(); return; }
      if (typing) { e.target.blur(); return; }
      if (state.route.name === 'claim') { navigate('/claims'); e.preventDefault(); }
      return;
    }
    if (typing) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (gPrefix) {
      gPrefix = false;
      const map = { m: '/', c: '/claims', r: '/report', f: '/search', p: '/problems', n: '/new' };
      if (map[k]) { navigate(map[k]); e.preventDefault(); }
      return;
    }
    if (k === 'g') { gPrefix = true; setTimeout(() => { gPrefix = false; }, 1200); return; }
    if (k === '?') { toggleHelp(); e.preventDefault(); return; }
    if (k === '/') { const gs = qs('#global-search'); if (gs) { gs.focus(); gs.select(); } e.preventDefault(); return; }
    if (k === 'j' || k === 'arrowdown') { moveFocus(1); e.preventDefault(); return; }
    if (k === 'k' || k === 'arrowup') { moveFocus(-1); e.preventDefault(); return; }
    if (k === 'o' || k === 'enter') { openFocused(); e.preventDefault(); return; }
    if (k === 'x' || k === ' ') { toggleFocusedSelect(); e.preventDefault(); return; }
    if (k === 'e') { doExport(); e.preventDefault(); return; }
    if (k === 'n' && state.route.name === 'claim') { focusNote(); e.preventDefault(); return; }
    if (k === 'p' && state.route.name === 'claim') { focusPay(); e.preventDefault(); return; }
    if (k === 'r' && state.route.name === 'claim') { focusReserve(); e.preventDefault(); return; }
    if (k === 'a' && state.route.name === 'claim') { focusAssign(); e.preventDefault(); return; }
  });
}

export function rows() { return qsa('table.grid tbody tr'); }

function moveFocus(delta) {
  const rs = rows();
  if (!rs.length) return;
  state.focusIndex = Math.max(0, Math.min(rs.length - 1, state.focusIndex + delta));
  paintFocus();
  const r = rs[state.focusIndex];
  if (r) r.scrollIntoView({ block: 'nearest' });
}

function paintFocus() {
  const rs = rows();
  rs.forEach((r, i) => r.classList.toggle('focus', i === state.focusIndex));
}

function openFocused() {
  const rs = rows();
  const r = rs[state.focusIndex];
  if (r) navigate('/claims/' + encodeURIComponent(r.dataset.id));
}

function toggleFocusedSelect() {
  const rs = rows();
  const r = rs[state.focusIndex];
  if (!r) return;
  const box = r.querySelector('.selbox');
  if (box) { box.checked = !box.checked; box.dispatchEvent(new Event('change', { bubbles: true })); }
  moveFocus(1);
}

function doExport() {
  const q = state.route.query;
  const params = listQuery({ ...q, size: 500, page: 1 });
  window.open(api.exportUrl(params), '_blank');
  toast('Exporting what is on the screen.');
}

function focusNote() { const n = qs('#note-text'); if (n) { n.focus(); n.scrollIntoView({ block: 'center' }); } }
function focusPay() { const n = qs('#pay-amount'); if (n) { n.focus(); n.scrollIntoView({ block: 'center' }); } else { toast('This claim is closed, or your role does not pay on it.'); } }
function focusReserve() { const n = qs('#reserve-input'); if (n) { n.focus(); n.select(); } }
function focusAssign() { const n = qs('#assign-select'); if (n) { n.focus(); } }

export function toggleHelp(force) {
  state.helpOpen = force === undefined ? !state.helpOpen : force;
  if (!state.helpOpen) { qs('.overlay')?.remove(); return; }
  const o = document.createElement('div');
  o.className = 'overlay';
  o.innerHTML = `<div class="sheet">
    <div class="head"><h3>The keyboard does all of it</h3><div class="spacer" style="flex:1"></div><button class="btn sm ghost" data-close>Close</button></div>
    <div class="body">
      <div class="helpgrid">
        <span><span class="kbd">/</span></span><span>Search everything — a claim number, a customer from half a name, the last four of a policy</span>
        <span><span class="kbd">g</span> <span class="kbd">m</span></span><span>Morning · <span class="kbd">g</span><span class="kbd">c</span> claims · <span class="kbd">g</span><span class="kbd">r</span> numbers · <span class="kbd">g</span><span class="kbd">f</span> find · <span class="kbd">g</span><span class="kbd">p</span> data problems</span>
        <span><span class="kbd">j</span> <span class="kbd">k</span></span><span>Down and up the list</span>
        <span><span class="kbd">o</span></span><span>Open the claim you are on</span>
        <span><span class="kbd">x</span></span><span>Mark the row, then mark another — the bar at the top works on all of them</span>
        <span><span class="kbd">e</span></span><span>Export exactly what is on the screen</span>
        <span><span class="kbd">n</span> <span class="kbd">p</span> <span class="kbd">r</span> <span class="kbd">a</span></span><span>On a claim: note, pay, reserve, hand it on</span>
        <span><span class="kbd">Esc</span></span><span>Back out of anything</span>
        <span><span class="kbd">?</span></span><span>This</span>
      </div>
    </div>
  </div>`;
  o.addEventListener('click', (e) => { if (e.target === o || e.target.dataset.close !== undefined) toggleHelp(false); });
  document.body.appendChild(o);
}

await boot();
