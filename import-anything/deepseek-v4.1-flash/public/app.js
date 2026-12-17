const PARAMS = new URLSearchParams(location.search);
const FILM = PARAMS.get('film') === '1';
const SESSION = FILM ? 'film' : 'default';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const ICONS = {
  file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M8.5 13h7M8.5 16.5h4.5"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.2 4.2L19 7"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/><circle cx="12" cy="15.5" r="1.2" fill="currentColor" stroke="none"/></svg>',
  undo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h10a5.5 5.5 0 0 1 0 11h-4"/><path d="M8 5L4 9l4 4"/></svg>',
  upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4"/><path d="M7.5 8.5L12 4l4.5 4.5"/><path d="M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 5.5A2.5 2.5 0 0 1 7.5 3H19v15H7.5A2.5 2.5 0 0 0 5 20.5z"/><path d="M5 20.5A2.5 2.5 0 0 0 7.5 23H19v-5"/><path d="M9 7.5h6M9 11h4"/></svg>',
  leaf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19c0-8 5-13 14-14 0 9-4 14-11 14-1.5 0-2.3 0-3 0z"/><path d="M5 19c3-4 7-7 11-9"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4l9 16H3z"/><path d="M12 10v4.5"/><circle cx="12" cy="17.2" r=".6" fill="currentColor"/></svg>',
  spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/></svg>'
};
const icon = (name) => ICONS[name] || '';

const FIELD_OPTIONS = [
  ['name', 'Full name'],
  ['firstName', 'First name'],
  ['lastName', 'Last name'],
  ['email', 'Email'],
  ['phone', 'Phone'],
  ['street', 'Street'],
  ['city', 'Town / city'],
  ['postcode', 'Postcode'],
  ['since', 'Customer since'],
  ['owesCents', 'Owes (money)'],
  ['mayEmail', 'May we email?'],
  ['extra', 'Keep as an extra'],
];

const state = {
  view: 'home',
  customers: [],
  history: [],
  currentView: null,
  currentViewId: null,
  receipt: null,
  undoNotice: null,
  bookSearch: '',
  previewSearch: '',
  previewLimit: 70,
  bookLimit: 90,
  pending: false,
  busy: false,
};

function esc(v) {
  return String(v ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
const fmtInt = (n) => Number(n || 0).toLocaleString('en-US');
const moneyFmt = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
function fmtMoney(cents) {
  if (cents == null) return '—';
  if (cents === 0) return '$0';
  return moneyFmt.format(cents / 100).replace('-', '−');
}
function plural(n, one, many) { return `${fmtInt(n)} ${Number(n) === 1 ? one : (many || one + 's')}`; }

async function api(path, { method = 'GET', body, raw } = {}) {
  const headers = { 'X-Foxglove-Session': SESSION };
  const opts = { method, headers };
  if (raw !== undefined) { opts.body = raw; headers['Content-Type'] = 'application/octet-stream'; }
  else if (body !== undefined) { opts.body = JSON.stringify(body); headers['Content-Type'] = 'application/json'; }
  let res;
  try { res = await fetch(path, opts); }
  catch { throw new Error("We couldn't reach the local Foxglove server."); }
  let data = null;
  try { data = await res.json(); } catch {}
  if (!res.ok) throw new Error((data && data.error) || `Request failed (${res.status})`);
  return data;
}

function toast(message, kind = '', ms = 2800) {
  const root = $('#toastRoot');
  if (!root) return;
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  const ico = kind === 'warn' ? icon('warn') : kind === 'plum' ? icon('undo') : icon('check');
  el.innerHTML = `${ico}<span>${esc(message)}</span>`;
  root.appendChild(el);
  while (root.children.length > 2) root.firstElementChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 280); }, ms);
}
function clearToasts() { const r = $('#toastRoot'); if (r) r.innerHTML = ''; }

/* ---------- Reading overlay ---------- */
const READING_STEPS = [
  { title: 'Reading your customers…', sub: 'Sniffing the encoding and layout — no settings needed.' },
  { title: 'Working out the columns…', sub: 'Matching headings and values to the right fields.' },
  { title: 'Checking every row…', sub: 'Finding duplicates, odd dates and anything that needs a hand.' },
];
function showReading(name) {
  const ov = $('#readingOverlay');
  if (!ov) return;
  $('#readingFile').textContent = name || 'your file';
  setReadingStep(0, 10, null, true);
  ov.hidden = false;
}
function hideReading() { const ov = $('#readingOverlay'); if (ov) ov.hidden = true; }
function setReadingStep(idx, progress, subOverride, initial = false) {
  const ov = $('#readingOverlay');
  if (!ov) return;
  const step = READING_STEPS[idx] || READING_STEPS[2];
  const titleEl = $('.reading-title', ov);
  const subEl = $('#readingSub', ov);
  if (titleEl) titleEl.textContent = step.title;
  if (subEl) subEl.textContent = subOverride || step.sub;
  $$('.rstep', ov).forEach((el, i) => el.classList.toggle('on', i <= idx));
  const fill = $('#readingBarFill', ov);
  if (fill) fill.style.width = `${progress}%`;
  if (initial) { ov.dataset.stage = '0'; }
}

/* ---------- Import ---------- */
async function importFile(file, opts = {}) {
  if (!file) return null;
  if (state.busy) return null;
  state.busy = true;
  clearToasts();
  const readingMs = opts.readingMs ?? 1250;
  showReading(file.name);
  const req = (async () => {
    const buf = await file.arrayBuffer();
    const data = await api(`/api/imports?name=${encodeURIComponent(file.name)}`, { method: 'POST', raw: buf });
    return data.id;
  })();
  const t1 = sleep(readingMs * 0.36).then(() => { if (state.busy) setReadingStep(1, 42); });
  const t2 = sleep(readingMs * 0.7).then(() => { if (state.busy) setReadingStep(2, 74); });
  try {
    const [id] = await Promise.all([req, sleep(readingMs)]);
    await Promise.all([t1, t2]);
    setReadingStep(2, 100, 'Almost there — putting your preview together.');
    await sleep(170);
    const view = await api(`/api/imports/${encodeURIComponent(id)}/view?limit=2000`);
    hideReading();
    state.currentView = view;
    state.currentViewId = id;
    state.previewSearch = '';
    state.previewLimit = opts.previewLimit ?? 70;
    state.receipt = null;
    state.undoNotice = null;
    state.view = 'review';
    await refreshBook();
    render();
    return view;
  } catch (err) {
    hideReading();
    toast(err.message || "We couldn't read that file. Is it a plain-text export?", 'warn', 3600);
    return null;
  } finally {
    state.busy = false;
  }
}

async function importSample(opts = {}) {
  const res = await fetch('/demo/saltbox-accounts-export.csv');
  if (!res.ok) { toast("The sample file couldn't be loaded.", 'warn'); return null; }
  const text = await res.text();
  const file = new File([text], 'saltbox-accounts-export.csv', { type: 'text/csv' });
  return importFile(file, opts);
}

/* ---------- Data refresh ---------- */
async function refreshBook() {
  const [customers, history] = await Promise.all([api('/api/customers'), api('/api/imports')]);
  state.customers = Array.isArray(customers) ? customers : [];
  state.history = Array.isArray(history) ? history : [];
  updateChrome();
}

function updateChrome() {
  const count = state.customers.length;
  const countEl = $('#navBookCount');
  if (countEl) countEl.textContent = fmtInt(count);
  const status = $('#bookStatus');
  const statusText = $('#bookStatusText');
  if (status && statusText) {
    status.classList.toggle('empty', count === 0);
    statusText.textContent = count === 0 ? 'Your book is empty' : `${plural(count, 'customer')} in your book`;
  }
  const navImport = $('#navImport');
  const navBook = $('#navBook');
  if (navImport) navImport.classList.toggle('active', state.view === 'home' || state.view === 'review');
  if (navBook) navBook.classList.toggle('active', state.view === 'book');
  const topBtn = $('#topImportBtn');
  if (topBtn) topBtn.innerHTML = state.view === 'home' ? `${icon('upload')}<span>Add a file</span>` : `<span aria-hidden="true">↑</span> Add a file`;
}

async function refreshHistoryOnly() {
  try { state.history = await api('/api/imports'); } catch {}
}

/* ---------- Navigation ---------- */
function goHome() {
  if (state.busy) return;
  state.view = 'home';
  render();
}
function goImport() {
  if (state.busy) return;
  const v = state.currentView;
  if (v && !v.undone && ((!v.committed) || (v.committed && v.stats.waiting > 0))) {
    return openReview(v.id);
  }
  goHome();
}
async function showBook() {
  if (state.busy) return;
  try {
    if (state.pending) return;
    await refreshBook();
    state.view = 'book';
    render();
  } catch (err) { toast(err.message, 'warn'); }
}
async function openReview(id) {
  if (state.pending) return;
  try {
    if (!state.currentView || (id && id !== state.currentViewId)) {
      const view = await api(`/api/imports/${encodeURIComponent(id)}/view?limit=2000`);
      state.currentView = view;
      state.currentViewId = view.id;
      state.previewSearch = '';
      state.previewLimit = 70;
    }
    if (!state.currentView) return goHome();
    state.view = 'review';
    render();
  } catch (err) { toast(err.message, 'warn'); }
}

/* ---------- Shared render helpers ---------- */
function render() {
  updateChrome();
  if (state.view === 'home') renderHome();
  else if (state.view === 'review') renderReview();
  else renderBook();
}

function foxgloveArt() {
  return `
  <svg viewBox="0 0 220 205" aria-hidden="true">
    <defs>
      <linearGradient id="fgBellA" x1="0" y1="0" x2="0.25" y2="1">
        <stop offset="0" stop-color="#a84c83"/><stop offset="0.55" stop-color="#c76894"/><stop offset="1" stop-color="#e7a1b9"/>
      </linearGradient>
      <linearGradient id="fgBellB" x1="0" y1="0" x2="0.2" y2="1">
        <stop offset="0" stop-color="#8c3d76"/><stop offset="0.6" stop-color="#ba5a8a"/><stop offset="1" stop-color="#e094b0"/>
      </linearGradient>
      <linearGradient id="fgLeaf" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#8fae86"/><stop offset="1" stop-color="#5c7d5f"/>
      </linearGradient>
      <radialGradient id="fgGlow" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stop-color="#f6d7c4" stop-opacity=".8"/><stop offset="1" stop-color="#f6d7c4" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <circle cx="112" cy="108" r="94" fill="url(#fgGlow)"/>
    <ellipse cx="112" cy="191" rx="74" ry="11" fill="#e7dcc8" opacity=".85"/>
    <ellipse cx="112" cy="190" rx="48" ry="6" fill="#d8cbb4" opacity=".55"/>
    <path d="M107 189 C 101 163 117 143 112 116 C 108 95 113 74 123 48" fill="none" stroke="#5c7d5f" stroke-width="3.6" stroke-linecap="round"/>
    <path d="M120 140 C 132 134 145 128 154 118" fill="none" stroke="#6f9170" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M108 166 C 92 164 76 170 58 162 C 70 152 94 150 111 160 Z" fill="url(#fgLeaf)"/>
    <path d="M113 170 C 130 160 150 162 172 152 C 164 172 142 184 116 180 Z" fill="url(#fgLeaf)" opacity=".92"/>
    <path d="M65 163 C 82 158 98 157 110 162" fill="none" stroke="#d7e4cd" stroke-width="1.3" opacity=".5" stroke-linecap="round"/>
    <path d="M118 176 C 134 168 150 164 166 158" fill="none" stroke="#d7e4cd" stroke-width="1.3" opacity=".4" stroke-linecap="round"/>
    <g transform="translate(154 118) rotate(-58)">
      <path d="M0 0 C -7 -2 -10 -10 -7 -18 C -3 -14 0 -8 0 0 Z" fill="#e7a1b9"/>
      <path d="M0 0 C 7 -2 10 -10 7 -18 C 3 -14 0 -8 0 0 Z" fill="#c76894"/>
    </g>
    <g transform="translate(123 48) rotate(-18)">
      <path d="M0 0 C -8 -4 -10 -14 -4 -25 C 2 -20 5 -10 0 0 Z" fill="#c76894"/>
      <path d="M0 0 C 8 -4 10 -14 4 -25 C -2 -20 -5 -10 0 0 Z" fill="#8c3d76"/>
    </g>
    <g transform="translate(111 78) rotate(34) scale(.8)">
      <path d="M-7 3 C -9 -7 2 -13 9 -6 C 15 -1 15 11 13 21 C 21 27 27 39 26 51 C 17 52 9 48 3 44 C -3 49 -12 51 -19 48 C -17 37 -13 27 -9 21 C -12 14 -11 7 -7 3 Z" fill="url(#fgBellA)"/>
      <path d="M2 7 C 6 15 6 24 4 33" fill="none" stroke="#f4c9d7" stroke-width="1.6" stroke-linecap="round" opacity=".55"/>
      <path d="M-15 45 C -5 44 12 45 23 50" fill="none" stroke="#f6d4df" stroke-width="1.7" stroke-linecap="round" opacity=".65"/>
      <circle cx="-2" cy="39" r="1.8" fill="#fbe3ec" opacity=".85"/><circle cx="7" cy="40" r="1.5" fill="#fbe3ec" opacity=".8"/><circle cx="15" cy="42" r="1.6" fill="#fbe3ec" opacity=".7"/>
    </g>
    <g transform="translate(113 107) rotate(-31) scale(.9)">
      <path d="M-7 3 C -9 -7 2 -13 9 -6 C 15 -1 15 11 13 21 C 21 27 27 39 26 51 C 17 52 9 48 3 44 C -3 49 -12 51 -19 48 C -17 37 -13 27 -9 21 C -12 14 -11 7 -7 3 Z" fill="url(#fgBellB)"/>
      <path d="M2 7 C 6 15 6 24 4 33" fill="none" stroke="#f4c9d7" stroke-width="1.6" stroke-linecap="round" opacity=".5"/>
      <path d="M-15 45 C -5 44 12 45 23 50" fill="none" stroke="#f6d4df" stroke-width="1.7" stroke-linecap="round" opacity=".6"/>
      <circle cx="-2" cy="39" r="1.8" fill="#fbe3ec" opacity=".8"/><circle cx="7" cy="40" r="1.5" fill="#fbe3ec" opacity=".75"/><circle cx="15" cy="42" r="1.6" fill="#fbe3ec" opacity=".65"/>
    </g>
    <g transform="translate(111 131) rotate(33) scale(1.03)">
      <path d="M-7 3 C -9 -7 2 -13 9 -6 C 15 -1 15 11 13 21 C 21 27 27 39 26 51 C 17 52 9 48 3 44 C -3 49 -12 51 -19 48 C -17 37 -13 27 -9 21 C -12 14 -11 7 -7 3 Z" fill="url(#fgBellA)"/>
      <path d="M3 7 C 7 15 7 25 5 34" fill="none" stroke="#f8d2df" stroke-width="1.7" stroke-linecap="round" opacity=".6"/>
      <path d="M-15 45 C -5 44 12 45 23 50" fill="none" stroke="#f8d2df" stroke-width="1.8" stroke-linecap="round" opacity=".7"/>
      <circle cx="-2" cy="39" r="2" fill="#fde9f0" opacity=".9"/><circle cx="7" cy="40" r="1.7" fill="#fde9f0" opacity=".85"/><circle cx="15" cy="42" r="1.7" fill="#fde9f0" opacity=".75"/>
    </g>
    <g transform="translate(115 153) rotate(-29) scale(.96)">
      <path d="M-7 3 C -9 -7 2 -13 9 -6 C 15 -1 15 11 13 21 C 21 27 27 39 26 51 C 17 52 9 48 3 44 C -3 49 -12 51 -19 48 C -17 37 -13 27 -9 21 C -12 14 -11 7 -7 3 Z" fill="url(#fgBellB)"/>
      <path d="M3 8 C 7 16 7 26 5 35" fill="none" stroke="#f8d2df" stroke-width="1.7" stroke-linecap="round" opacity=".55"/>
      <path d="M-15 45 C -5 44 12 45 23 50" fill="none" stroke="#f8d2df" stroke-width="1.8" stroke-linecap="round" opacity=".65"/>
      <circle cx="-1" cy="39" r="2" fill="#fde9f0" opacity=".85"/><circle cx="8" cy="40" r="1.6" fill="#fde9f0" opacity=".8"/><circle cx="15" cy="42" r="1.6" fill="#fde9f0" opacity=".7"/>
    </g>
    <g fill="#e7a1b9" opacity=".8">
      <circle cx="48" cy="70" r="2.5"/><circle cx="172" cy="54" r="2"/><circle cx="186" cy="96" r="3" opacity=".55"/><circle cx="38" cy="112" r="1.8" opacity=".7"/>
    </g>
    <g fill="none" stroke="#c76894" stroke-width="1.3" stroke-linecap="round" opacity=".5">
      <path d="M42 82l-4-3M46 62l-1-5M178 74l4-3"/>
    </g>
  </svg>`;
}

/* ---------- Home ---------- */
function renderHome() {
  const latest = state.history[0];
  let fourth;
  if (latest) {
    let title, sub, action;
    if (latest.undone) { title = 'Latest import was undone'; sub = `${latest.name} — nothing from it is in your book.`; action = 'book'; }
    else if (latest.committed) {
      const lc = latest.lastCommit || { added: 0 };
      title = `Last import added ${plural(lc.added || 0, 'customer')}`;
      sub = `${latest.name}${latest.waiting ? ` · ${latest.waiting} row${latest.waiting === 1 ? '' : 's'} still waiting` : ''}`;
      action = 'book';
    } else { title = 'An import is waiting for you'; sub = `${latest.name} — ${plural(latest.rows - latest.waiting, 'row')} ready to review.`; action = 'review'; }
    fourth = `<button class="home-history" data-action="home-latest" data-id="${esc(latest.id)}" data-target="${action}" title="Open in your book">
      <span class="hist-ico">${icon(action === 'review' ? 'file' : 'clock')}</span>
      <span style="flex:1;min-width:0"><b>${esc(title)}</b><span>${esc(sub)}</span></span>
      <span style="font-size:16px;color:var(--ink-3)">→</span>
    </button>`;
  } else {
    fourth = `<div class="mini-feature"><span class="mini-icon">↩</span><div><b>Undo any import</b><span>Changed your mind? Take the whole thing back out.</span></div></div>`;
  }
  $('#screen').innerHTML = `
  <section class="screen-inner home-screen">
    <div class="home-hero">
      <div class="hero-copy">
        <div class="eyebrow"><span class="eyebrow-line"></span> For small shops with long memories</div>
        <h1>Bring your <em>customers</em> with&nbsp;you.</h1>
        <p class="hero-lead">Foxglove reads the customer list from whatever old thing it came out of — wonky dates, strange encodings, names with their accents intact. You check the people, fix anything odd, and add them to your book.</p>
        <div class="hero-points">
          <div class="hero-point"><span class="point-ico">1</span><div><b>We work out the messy parts</b><span>Encoding, columns, dates and money — read automatically, never guessed.</span></div></div>
          <div class="hero-point"><span class="point-ico">2</span><div><b>You see every person before they go in</b><span>What's new, who's already here, and which rows need a quick hand.</span></div></div>
          <div class="hero-point"><span class="point-ico">3</span><div><b>Nothing is final</b><span>Add the file when it looks right, and undo the whole import in one click.</span></div></div>
        </div>
        <div class="hero-trust">${icon('lock')} <span>Stays on this machine. Nothing is added to your book until you say so.</span></div>
      </div>
      <div class="drop-wrap">
        <div class="drop-shadow-card" aria-hidden="true"></div>
        <div class="drop-card" id="dropZone">
          <div class="drop-art">${foxgloveArt()}</div>
          <h2>Drop your customer file here</h2>
          <p>CSV or TSV — any plain-text export, however odd.</p>
          <input type="file" id="fileInput" accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain" hidden>
          <button class="btn btn-primary btn-big" id="chooseFileBtn" type="button">Choose a file</button>
          <button class="sample-link" id="sampleBtn" type="button">or try a messy sample — Saltbox accounts export</button>
          <div class="drop-foot"><span>No settings to fill in</span><span class="dot">·</span><span>Stays on this machine</span></div>
        </div>
      </div>
    </div>
    <div class="home-lower">
      <div class="mini-feature"><span class="mini-icon">${icon('leaf')}</span><div><b>Nothing lost, nothing doubled</b><span>People already in your book are matched, merged and never duplicated.</span></div></div>
      <div class="mini-feature"><span class="mini-icon">${icon('spark')}</span><div><b>Odd rows wait, not vanish</b><span>Bad emails and impossible dates wait in a tidy queue for a human.</span></div></div>
      <div class="mini-feature"><span class="mini-icon">${icon('book')}</span><div><b>One clean customer book</b><span>Searchable, complete, with every extra column kept safe.</span></div></div>
      ${fourth}
    </div>
  </section>`;
  bindHome();
}

function bindHome() {
  const input = $('#fileInput');
  const choose = $('#chooseFileBtn');
  const sample = $('#sampleBtn');
  const zone = $('#dropZone');
  if (choose && input) choose.addEventListener('click', (e) => { e.stopPropagation(); input.click(); });
  if (input) input.addEventListener('change', () => { const f = input.files && input.files[0]; if (f) importFile(f); input.value = ''; });
  if (sample) sample.addEventListener('click', (e) => { e.stopPropagation(); importSample(); });
  if (zone) zone.addEventListener('click', (e) => { if (e.target.closest('button, input')) return; if (input) input.click(); });
  const hist = $('[data-action="home-latest"]');
  if (hist) hist.addEventListener('click', () => {
    const id = hist.dataset.id;
    if (hist.dataset.target === 'review') openReview(id); else showBook();
  });
}

/* ---------- Review ---------- */
function summaryInner(view) {
  const s = view.stats;
  const total = Math.max(0, s.totalRows);
  const pct = (n) => total > 0 ? ((n / total) * 100).toFixed(2) + '%' : '0%';
  const addsUp = (s.rowNew + s.rowJoined + s.rowWaiting) === total;
  const nw = s.rowNew, join = s.rowJoined, wait = s.rowWaiting, added = s.added, changed = s.changed;
  let proj;
  if (added === 0 && changed === 0) {
    proj = wait > 0 ? 'Fix a waiting row below and it will rejoin the preview straight away.' : 'Every row is already in your book — nothing left to add.';
  } else {
    if (added > 0 && changed > 0) proj = `When you add this: <b>${plural(added, 'new customer')}</b> join your book and <b>${plural(changed, 'existing customer')}</b> get updated.`;
    else if (added > 0) proj = `When you add this: <b>${plural(added, 'new customer')}</b> go into your book.`;
    else proj = `When you add this: <b>${plural(changed, 'existing customer')}</b> in your book get updated.`;
    if (wait > 0) proj += ` <span class="proj-warn">${plural(wait, 'waiting row')} stay out unless fixed.</span>`;
  }
  return `
    <div class="summary-eq">
      <div class="eq-piece eq-total"><span class="eq-num">${fmtInt(total)}</span><span class="eq-label">rows in this file</span></div>
      <div class="eq-op">=</div>
      <div class="eq-piece eq-new"><span class="eq-dot"></span><div><span class="eq-num">${fmtInt(nw)}</span><span class="eq-label">coming in as new</span></div></div>
      <div class="eq-op">+</div>
      <div class="eq-piece eq-join"><span class="eq-dot"></span><div><span class="eq-num">${fmtInt(join)}</span><span class="eq-label">joining someone already here</span></div></div>
      <div class="eq-op">+</div>
      <div class="eq-piece eq-wait"><span class="eq-dot"></span><div><span class="eq-num">${fmtInt(wait)}</span><span class="eq-label">waiting for a hand</span></div></div>
      <div class="adds-up ${addsUp ? '' : 'bad'}">${addsUp ? icon('check') + ' Adds up' : 'Check counts'}</div>
    </div>
    <div class="summary-lower">
      <div class="bar-track" aria-hidden="true">
        <span class="bar-new" style="width:${pct(nw)}"></span>
        <span class="bar-join" style="width:${pct(join)}"></span>
        <span class="bar-wait" style="width:${pct(wait)}"></span>
      </div>
      <div class="projection">${proj}</div>
    </div>`;
}

function commitCopy(view) {
  const s = view.stats;
  const added = s.added, changed = s.changed, waiting = s.waiting;
  if (added === 0 && changed === 0) {
    return {
      main: waiting > 0 ? 'Nothing ready yet' : 'Nothing new to add',
      sub: waiting > 0 ? 'Fix a row below to add customers' : 'Every row is already in your book',
      disabled: true, pulse: false,
    };
  }
  let main, sub = [];
  if (added > 0) {
    main = `Add ${plural(added, 'customer')}`;
    if (changed > 0) sub.push(`and update ${fmtInt(changed)}`);
    if (waiting > 0) sub.push(`${plural(waiting, 'row')} can wait`);
    else sub.push(changed > 0 ? 'every row will be used' : 'all rows are ready');
  } else {
    main = `Update ${plural(changed, 'customer')}`;
    if (waiting > 0) sub.push(`${plural(waiting, 'row')} can wait`);
    else sub.push('all rows are ready');
  }
  return { main, sub: sub.join(' · '), disabled: false, pulse: waiting === 0 };
}

function columnsInner(view) {
  return view.columns.map((c, i) => {
    const current = c.internalField || c.field;
    const opts = FIELD_OPTIONS.map(([v, label]) => `<option value="${v}" ${v === current ? 'selected' : ''}>${esc(label)}</option>`).join('');
    const tag = c.inverted ? 'flipped' : c.mappedToExtra ? 'kept as extra' : 'column';
    const samples = (c.samples || []).filter((x) => x != null && String(x).trim() !== '').slice(0, 2);
    const sampleHtml = samples.length ? samples.map((s) => `<span title="${esc(s)}">${esc(s)}</span>`).join('') : '<span>—</span>';
    return `<div class="col-card ${c.mappedToExtra ? 'extra-col' : ''}" data-col-index="${c.index}">
      <div class="col-top"><span>Col ${String(i + 1).padStart(2, '0')}</span><span>${esc(tag)}</span></div>
      <div class="col-heading" title="${esc(c.heading)}">${esc(c.heading || `Column ${i + 1}`)}</div>
      <select class="field-select ${c.mappedToExtra ? 'is-extra' : ''}" data-col-index="${c.index}" aria-label="Meaning of column ${esc(c.heading)}">${opts}</select>
      <div class="col-samples">${sampleHtml}</div>
    </div>`;
  }).join('');
}

function statusBadge(v) {
  if (v._state === 'new') return '<span class="badge-soft badge-new">New</span>';
  if (v._state === 'changed') return '<span class="badge-soft badge-changed">Updates</span>';
  return '<span class="badge-soft badge-same">Already here</span>';
}
function lineNote(v) {
  const lines = v._lines || [];
  if (!lines.length) return '';
  if (lines.length === 1) return `Line ${lines[0]}`;
  return lines.length <= 2 ? `Lines ${lines.join(' + ')}` : `${lines.length} rows merged`;
}
function mailPill(mayEmail, long = true) {
  if (mayEmail === true) return `<span class="mail-pill">${long ? 'OK to email' : 'Yes'}</span>`;
  if (mayEmail === false) return `<span class="mail-pill no">${long ? 'No email please' : 'No'}</span>`;
  return `<span class="mail-pill no">${long ? 'Email preference unknown' : '—'}</span>`;
}
function extraChips(extra, max = 2) {
  const entries = Object.entries(extra || {}).filter(([, v]) => v != null && String(v).trim() !== '');
  if (!entries.length) return '<span style="color:var(--ink-3)">—</span>';
  const shown = entries.slice(0, max).map(([k, v]) => `<span class="extra-chip" title="${esc(k)}: ${esc(v)}">${esc(v)}</span>`).join('');
  const rest = entries.length > max ? `<span class="extra-more">+${entries.length - max}</span>` : '';
  return `<div class="extra-chips">${shown}${rest}</div>`;
}
function upstreamMail(c, withPhone = true) {
  const email = c.email ? `<span title="${esc(c.email)}">${esc(c.email)}</span>` : '<span class="muted">No email</span>';
  const phone = withPhone ? (c.phone ? ` · ${esc(c.phone)}` : ' · no phone') : '';
  return `<div class="cell-stack">${email}<span class="muted">${phone ? phone.replace(/^ · /, '') : '&nbsp;'}</span></div>`;
}
function contactCell(c, preview = false) {
  const mail = c.email ? `<span class="contact-email" title="${esc(c.email)}">${esc(c.email)}</span>` : '<span class="contact-email muted">No email</span>';
  const pill = preview ? mailPill(c.mayEmail) : '';
  const subParts = [];
  if (c.phone) subParts.push(esc(c.phone));
  if (pill) subParts.push(pill);
  const sub = subParts.length ? subParts.join(' ') : '<span style="color:var(--ink-3)">no phone</span>';
  return `<div class="contact-stack"><span class="contact-line">${mail}</span><span class="contact-sub">${sub}</span></div>`;
}
function addressCell(c, short = false) {
  const parts = [];
  if (c.street) parts.push(`<span title="${esc(c.street)}">${esc(c.street)}</span>`);
  const line2 = [c.city, c.postcode].filter(Boolean).join(short ? ' ' : ', ');
  if (line2) parts.push(`<span class="muted">${esc(line2)}</span>`);
  if (!parts.length) return '<span style="color:var(--ink-3)">—</span>';
  return `<div class="cell-stack address-stack">${parts.join('')}</div>`;
}
function moneyHtml(cents) {
  const cls = cents == null ? 'zero' : cents < 0 ? 'neg' : cents === 0 ? 'zero' : '';
  return `<span class="money ${cls}">${fmtMoney(cents)}</span>`;
}

function filterPreview(view) {
  const q = state.previewSearch.trim().toLowerCase();
  if (!q) return view.preview;
  return view.preview.filter((c) => {
    const hay = [c.name, c.email, c.phone, c.street, c.city, c.postcode, c.since, ...Object.values(c.extra || {})]
      .filter((x) => x != null).join(' ').toLowerCase();
    return hay.includes(q);
  });
}
function previewInner(view) {
  const list = filterPreview(view);
  if (!list.length) {
    return `<div class="table-empty">No customers match “${esc(state.previewSearch.trim())}”.<br><span style="font-size:11.5px">Try part of a name, email, town or extra.</span></div>`;
  }
  const shown = list.slice(0, state.previewLimit);
  const rows = shown.map((c, i) => `
    <tr style="animation-delay:${Math.min(i, 12) * 12}ms">
      <td><div class="cust-name">${esc(c.name || 'Unnamed')}</div><div class="cust-sub">${statusBadge(c)} ${esc(lineNote(c))}</div></td>
      <td>${contactCell(c, true)}</td>
      <td>${addressCell(c, true)}</td>
      <td>${c.since ? `<span class="date-cell">${esc(c.since)}</span>` : '<span style="color:var(--ink-3)">—</span>'}</td>
      <td>${moneyHtml(c.owesCents)}</td>
      <td>${extraChips(c.extra, 2)}</td>
    </tr>`).join('');
  const rest = list.length - shown.length;
  const filtered = !!state.previewSearch.trim();
  let foot = '';
  if (rest > 0) {
    foot = `<div class="preview-foot"><span class="preview-count">Showing ${fmtInt(shown.length)} of ${fmtInt(list.length)}${filtered ? ' matching' : ' preview'} customer${list.length === 1 ? '' : 's'}</span><button class="btn btn-soft btn-small" data-more-preview="1" type="button">Show ${Math.min(70, rest)} more</button></div>`;
  } else if (filtered && list.length > 6) {
    foot = `<div class="preview-foot"><span class="preview-count">${plural(list.length, 'matching customer')}</span></div>`;
  }
  return `<table class="cust-table">
    <thead><tr><th>Customer</th><th>Contact</th><th>Lives at</th><th>Since</th><th>Owes</th><th>Also kept from the file</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>${foot}`;
}

function waitingKind(d) {
  const r = String(d.reason || '').toLowerCase();
  if (r.includes('email address or phone') || r.includes('reach')) return 'contact';
  if (d.field === 'since' || r.includes('date')) return 'date';
  if (d.field === 'name') return 'name';
  if (d.field === 'email') return 'email';
  if (d.field === 'phone') return 'phone';
  return 'other';
}
const WAIT_META = {
  email: { ico: '@', title: "Email address isn't quite right", desc: 'Type the address as it should be — the rest of this row is already fine.', placeholder: 'name@example.com', mode: 'email' },
  date: { ico: '◷', title: "Date isn't a real day", desc: "Use the same day / month / year order as the file — we'll tidy it into 2020-02-28.", placeholder: 'Day / month / year', mode: 'text' },
  name: { ico: 'Aa', title: 'A row is missing a name', desc: 'Every customer needs a name before they can join your book.', placeholder: 'First and last name', mode: 'text' },
  phone: { ico: '☎', title: 'Phone number was cut short', desc: 'The spreadsheet shortened these numbers. Type the full number and we’ll clean it up.', placeholder: 'Full phone number', mode: 'tel' },
  contact: { ico: '✉', title: "We can't reach this customer", desc: 'Add an email address or a phone number, then they can join your book.', placeholder: 'Email or phone number', mode: 'text' },
  other: { ico: '!', title: 'A row needs a hand', desc: 'Type the missing or corrected value and it will rejoin the preview.', placeholder: 'Type the fix', mode: 'text' },
};
function groupWaiting(view) {
  const map = new Map();
  for (const d of (view.waitingDetails || [])) {
    const kind = waitingKind(d);
    const key = `${kind}|${d.field}`;
    if (!map.has(key)) map.set(key, { kind, field: d.field, items: [] });
    map.get(key).items.push(d);
  }
  const order = { email: 1, date: 2, name: 3, phone: 4, contact: 5, other: 6 };
  return [...map.values()].sort((a, b) => (order[a.kind] - order[b.kind]));
}
function waitingBodyInner(view) {
  const wait = view.waiting || [];
  if (!wait.length) {
    return `<div class="all-clear">
      <div class="all-clear-ico">${icon('check')}</div>
      <h4>Every row is ready</h4>
      <p>Nothing is waiting for a hand. Every row in this file has a name and a way to reach them${view.stats.added + view.stats.changed === 0 ? ' — and it’s all in your book.' : '.'}</p>
    </div>`;
  }
  const groups = groupWaiting(view);
  const cards = groups.map((g) => {
    const m = WAIT_META[g.kind] || WAIT_META.other;
    const rows = g.items.map((d) => {
      const raw = (d.raw || '').trim();
      const name = (d.name || '').trim() || 'Unnamed row';
      const rawHtml = raw ? `<span class="wait-raw" title="${esc(raw)}">${esc(raw)}</span>` : '';
      const label = g.kind === 'contact' ? 'Email or phone' : g.kind === 'name' ? 'Name' : g.kind === 'date' ? 'Date' : g.kind === 'phone' ? 'Phone' : 'Email';
      return `<div class="wait-row" data-line="${d.line}" data-field="${esc(d.field)}" data-kind="${g.kind}">
        <div class="wait-top"><span class="line-pill">Line ${d.line}</span><span class="wait-name">${esc(name)}</span>${rawHtml}</div>
        <div class="wait-fix">
          <input class="fix-input" type="text" inputmode="${m.mode === 'email' ? 'email' : m.mode === 'tel' ? 'tel' : 'text'}" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${esc(m.placeholder)}" aria-label="${esc(label)} for line ${d.line}">
          <button class="btn-fix" type="button">Fix</button>
        </div>
        <div class="wait-reason">${esc(d.reason || '')}</div>
      </div>`;
    }).join('');
    return `<div class="job-card" data-kind="${g.kind}">
      <div class="job-head"><span class="job-ico">${esc(m.ico)}</span><div><h4>${esc(m.title)} <span class="job-count">${g.items.length} row${g.items.length === 1 ? '' : 's'}</span></h4><p>${esc(m.desc)}</p></div></div>
      <div class="job-rows">${rows}</div>
    </div>`;
  }).join('');
  return `${cards}<div class="waiting-note">A fixed row rejoins the preview straight away. Nothing is saved to your book until you add this file.</div>`;
}

function renderReview() {
  const v = state.currentView;
  if (!v) return goHome();
  const s = v.stats;
  const file = v.file || {};
  const waitBadge = v.waiting.length
    ? `<span class="wait-count" id="waitCount">${v.waiting.length} waiting</span>`
    : `<span class="wait-count zero" id="waitCount">${icon('check')} All clear</span>`;
  const subline = v.committed
    ? `${plural(s.added, 'row')} ready to add${v.waiting.length ? ` · ${plural(v.waiting.length, 'row')} still waiting` : ''}`
    : `${plural(v.rows, 'row')} found · ${plural(v.columns.length, 'column')} ${file.headerless ? '(no header row — read from values)' : 'read automatically'} · nothing added yet`;
  $('#screen').innerHTML = `
  <section class="screen-inner review-screen">
    <div class="review-head">
      <div class="file-ident">
        <div class="file-badge">${icon('file')}</div>
        <div style="min-width:0">
          <div class="file-name-row">
            <h1 class="file-title" title="${esc(v.name)}">${esc(v.name)}</h1>
            <span class="chip chip-encoding">${esc(file.encodingLabel || 'Text')}</span>
            <span class="chip">${esc(file.delimiterLabel || 'Delimited')}</span>
            <span class="chip chip-auto">${icon('check')} Worked out automatically</span>
          </div>
          <div class="file-sub">${esc(subline)}</div>
        </div>
      </div>
      <div class="review-actions">
        <button class="btn btn-ghost" id="reviewCancel" type="button">${v.committed ? 'Back to book' : 'Back'}</button>
        <button class="btn btn-primary btn-commit" id="commitBtn" type="button"></button>
      </div>
    </div>

    <div class="summary-card" id="summaryCard">${summaryInner(v)}</div>

    <div class="columns-card">
      <div class="panel-head">
        <div style="display:flex;align-items:baseline;gap:12px;flex-wrap:wrap">
          <h3>What each column is</h3>
          <p>Chosen by reading the headings and the values. Change any of them with one click.</p>
        </div>
        <span class="panel-side">${plural(v.columns.length, 'column')} · extras kept, not thrown away</span>
      </div>
      <div class="columns-rail" id="columnsRail">${columnsInner(v)}</div>
    </div>

    <div class="workspace">
      <div class="panel preview-card">
        <div class="panel-head">
          <div><h3>Customers we found</h3><p id="previewSub"></p></div>
          <div class="preview-tools"><label class="search-box">${icon('search')}<input id="previewSearch" type="search" placeholder="Find in preview…" autocomplete="off" aria-label="Find in preview"></label></div>
        </div>
        <div class="preview-scroll" id="previewScroll"></div>
      </div>
      <aside class="panel waiting-card">
        <div class="panel-head">
          <div><h3>Rows that need a hand ${waitBadge}</h3><p>Small fixes only — everything else in the row is kept as it is.</p></div>
        </div>
        <div class="waiting-body" id="waitingBody">${waitingBodyInner(v)}</div>
      </aside>
    </div>
  </section>`;
  bindReview();
  updateCommitControls(v);
  const ps = $('#previewSearch'); if (ps) ps.value = state.previewSearch;
  updatePreview();
}

function bindReview() {
  const v = state.currentView;
  if (!v) return;
  const cancel = $('#reviewCancel');
  if (cancel) cancel.addEventListener('click', () => { if (v.committed) showBook(); else goHome(); });
  const commitBtn = $('#commitBtn');
  if (commitBtn) commitBtn.addEventListener('click', () => commitImport());
  const search = $('#previewSearch');
  if (search) search.addEventListener('input', () => {
    state.previewSearch = search.value;
    state.previewLimit = 70;
    updatePreview();
    const sc = $('#previewScroll'); if (sc) sc.scrollTop = 0;
  });
  const rail = $('#columnsRail');
  if (rail) rail.addEventListener('change', (e) => {
    const sel = e.target.closest('.field-select');
    if (sel) remapColumn(Number(sel.dataset.colIndex), sel.value);
  });
  const pscroll = $('#previewScroll');
  if (pscroll) pscroll.addEventListener('click', (e) => {
    if (e.target.closest('[data-more-preview]')) {
      state.previewLimit += 70;
      updatePreview({ keepScroll: true });
    }
  });
  const body = $('#waitingBody');
  if (body) {
    body.addEventListener('click', (e) => {
      const btn = e.target.closest('.btn-fix');
      if (!btn) return;
      const row = btn.closest('.wait-row');
      if (row) submitFixFromRow(row);
    });
    body.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      const inp = e.target.closest('.fix-input');
      if (!inp) return;
      e.preventDefault();
      const row = inp.closest('.wait-row');
      if (row) submitFixFromRow(row);
    });
  }
}

function updateSummary(bump = false) {
  const v = state.currentView; if (!v) return;
  const card = $('#summaryCard');
  if (card) {
    card.innerHTML = summaryInner(v);
    if (bump) $$('.eq-num', card).forEach((el) => el.classList.add('count-bump'));
  }
  updateCommitControls(v);
}
function updateCommitControls(v) {
  const btn = $('#commitBtn');
  if (!btn) return;
  const copy = commitCopy(v);
  btn.disabled = copy.disabled || state.pending;
  btn.classList.toggle('pulse', !!copy.pulse && !state.pending);
  btn.innerHTML = `<span class="commit-main">${esc(copy.main)}</span><small>${esc(copy.sub)}</small>`;
}
function updatePreview(opts = {}) {
  const v = state.currentView; if (!v) return;
  const sc = $('#previewScroll'); if (!sc) return;
  const top = sc.scrollTop;
  sc.innerHTML = previewInner(v);
  const sub = $('#previewSub');
  if (sub) {
    const q = state.previewSearch.trim();
    const total = v.previewTotal != null ? v.previewTotal : v.preview.length;
    sub.textContent = q
      ? `${filterPreview(v).length} of ${fmtInt(total)} preview customers match “${q}”.`
      : `${fmtInt(total)} customer${total === 1 ? '' : 's'} ready, exactly as they'll look in your book.`;
  }
  if (opts.keepScroll) sc.scrollTop = top;
}
function updateWaitingHead(v) {
  const el = $('#waitCount');
  if (!el) return;
  if (v.waiting.length) {
    el.className = 'wait-count';
    el.innerHTML = `${v.waiting.length} waiting`;
  } else {
    el.className = 'wait-count zero';
    el.innerHTML = `${icon('check')} All clear`;
  }
}
function updateWaiting(animateLine = null) {
  const v = state.currentView; if (!v) return;
  const body = $('#waitingBody'); if (!body) return;
  updateWaitingHead(v);
  if (animateLine != null) {
    const row = body.querySelector(`.wait-row[data-line="${animateLine}"]`);
    const stillThere = v.waiting.some((w) => w.line === animateLine);
    if (row && !stillThere) {
      row.classList.add('done');
      setTimeout(() => { if (state.currentView === v) body.innerHTML = waitingBodyInner(v); }, 470);
      return;
    }
  }
  body.innerHTML = waitingBodyInner(v);
}

async function remapColumn(index, field) {
  const v = state.currentView; if (!v || state.pending) return;
  const col = v.columns.find((c) => c.index === index);
  const label = (FIELD_OPTIONS.find(([val]) => val === field) || [, field])[1];
  state.pending = true;
  try {
    await api(`/api/imports/${encodeURIComponent(v.id)}/columns/${index}`, { method: 'PATCH', body: { field } });
    const view = await api(`/api/imports/${encodeURIComponent(v.id)}/view?limit=2000`);
    if (state.currentViewId !== v.id) return;
    state.currentView = view;
    renderReview();
    const card = $(`.col-card[data-col-index="${index}"]`);
    if (card) card.classList.add('mapping-changed');
    toast(`“${col ? col.heading : 'Column'}” is now read as ${label}.`);
  } catch (err) {
    toast(err.message || "That column couldn't be changed.", 'warn');
    renderReview();
  } finally { state.pending = false; }
}

function submitFixFromRow(row) {
  const line = Number(row.dataset.line);
  const inp = $('.fix-input', row);
  submitFix(line, inp ? inp.value : '');
}

async function submitFix(line, rawValue) {
  const v = state.currentView;
  if (!v || state.pending) return null;
  const d = (v.waitingDetails || []).find((w) => w.line === line);
  if (!d) return null;
  const rowEl = $(`.wait-row[data-line="${line}"]`);
  const inp = rowEl ? $('.fix-input', rowEl) : null;
  const value = String(rawValue ?? '').trim();
  if (!value) {
    if (inp) { inp.classList.remove('shake'); void inp.offsetWidth; inp.classList.add('shake'); inp.focus(); }
    return null;
  }
  const kind = waitingKind(d);
  let patch;
  if (kind === 'contact') patch = value.includes('@') ? { email: value } : { phone: value };
  else if (kind === 'name') patch = { name: value };
  else patch = { [d.field]: value };

  state.pending = true;
  if (rowEl) { const b = $('.btn-fix', rowEl); if (b) { b.disabled = true; b.textContent = '…'; } }
  try {
    await api(`/api/imports/${encodeURIComponent(v.id)}/rows/${line}`, { method: 'PATCH', body: patch });
    const view = await api(`/api/imports/${encodeURIComponent(v.id)}/view?limit=2000`);
    if (state.currentViewId !== v.id) return { stillWaiting: true };
    const stillWaiting = view.waiting.some((w) => w.line === line);
    const wasZero = v.waiting.length === 0;
    state.currentView = view;
    updateSummary(true);
    updatePreview({ keepScroll: true });
    if (stillWaiting) {
      updateWaiting();
      const newRow = $(`.wait-row[data-line="${line}"]`);
      const newInp = newRow ? $('.fix-input', newRow) : null;
      if (newInp) { newInp.classList.add('shake'); newInp.focus(); }
      const still = (view.waitingDetails || []).find((w) => w.line === line);
      toast(`That still isn't right for line ${line} — ${still ? still.reason : 'try a different value'}.`, 'warn', 3200);
      return { stillWaiting: true, view };
    }
    updateWaiting(line);
    if (view.waiting.length === 0 && !wasZero) {
      setTimeout(() => toast('Every row is ready — nothing is waiting now.', '', 2200), 380);
    }
    return { stillWaiting: false, view };
  } catch (err) {
    toast(err.message || "That fix couldn't be saved. Please try again.", 'warn');
    updateWaiting();
    return { stillWaiting: true, error: err.message };
  } finally {
    state.pending = false;
    if (state.view === 'review') updateCommitControls(state.currentView);
  }
}

async function commitImport() {
  const v = state.currentView;
  if (!v || state.pending || state.busy) return null;
  const s = v.stats;
  if (s.added + s.changed === 0) {
    toast('Nothing is ready to add yet — fix a waiting row first.', 'warn');
    return null;
  }
  state.pending = true;
  const btn = $('#commitBtn');
  if (btn) {
    btn.disabled = true;
    btn.classList.remove('pulse');
    btn.innerHTML = `<span class="commit-main">Adding to your book…</span><small>Just a moment</small>`;
    btn.classList.add('is-busy');
  }
  try {
    const result = await api(`/api/imports/${encodeURIComponent(v.id)}/commit`, { method: 'POST' });
    await refreshBook();
    try {
      state.currentView = await api(`/api/imports/${encodeURIComponent(v.id)}/view?limit=2000`);
    } catch {}
    state.receipt = {
      id: v.id, name: v.name, added: result.added, changed: result.changed, waiting: result.waiting,
      rows: v.rows, at: Date.now(),
    };
    state.undoNotice = null;
    state.view = 'book';
    state.bookSearch = '';
    state.bookLimit = 90;
    render();
    return result;
  } catch (err) {
    toast(err.message || "We couldn't add this file just now. Nothing was changed.", 'warn', 3400);
    if (state.view === 'review') renderReview();
    return null;
  } finally {
    state.pending = false;
  }
}

/* ---------- Book ---------- */
function activeImportsCount() {
  return state.history.filter((h) => h.committed && !h.undone).length;
}
function filterCustomers() {
  const q = state.bookSearch.trim().toLowerCase();
  if (!q) return state.customers;
  return state.customers.filter((c) => {
    const hay = [c.id, c.name, c.email, c.phone, c.street, c.city, c.postcode, c.since, ...Object.values(c.extra || {})]
      .filter((x) => x != null).join(' ').toLowerCase();
    return hay.includes(q);
  });
}
function bookTableHtml() {
  const all = filterCustomers();
  const shown = all.slice(0, state.bookLimit);
  const rows = shown.map((c) => `
    <tr>
      <td><span class="hist-status" style="background:rgba(34,51,42,.05)">#${c.id}</span></td>
      <td><div class="cust-name">${esc(c.name)}</div></td>
      <td>${contactCell(c, false)}</td>
      <td>${addressCell(c, false)}</td>
      <td>${c.since ? `<span class="date-cell">${esc(c.since)}</span>` : '<span style="color:var(--ink-3)">—</span>'}</td>
      <td>${moneyHtml(c.owesCents)}</td>
      <td>${c.mayEmail === true ? '<span class="mail-pill">Yes</span>' : c.mayEmail === false ? '<span class="mail-pill no">No</span>' : '<span style="color:var(--ink-3)">—</span>'}</td>
      <td>${extraChips(c.extra, 2)}</td>
    </tr>`).join('');
  const rest = all.length - shown.length;
  const q = state.bookSearch.trim();
  let foot = '';
  if (rest > 0) {
    foot = `<div class="preview-foot"><span class="preview-count">Showing ${fmtInt(shown.length)} of ${fmtInt(all.length)}${q ? ' matching' : ''} customer${all.length === 1 ? '' : 's'}</span><button class="btn btn-soft btn-small" data-more-book="1" type="button">Show 90 more</button></div>`;
  } else if (all.length > 8) {
    foot = `<div class="preview-foot"><span class="preview-count">${q ? plural(all.length, 'matching customer') : `All ${fmtInt(all.length)} customer${all.length === 1 ? '' : 's'}`}</span></div>`;
  }
  return `<table class="cust-table book-table">
    <thead><tr><th>#</th><th>Customer</th><th>Contact</th><th>Lives at</th><th>Since</th><th>Owes</th><th>May email</th><th>Also kept</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>${foot}`;
}
function bookEmptyHtml() {
  return `<div class="book-empty-state">
    <div class="book-empty-art" aria-hidden="true">${foxgloveArt()}</div>
    <h3>No one here yet</h3>
    <p>Your customer book is empty. Import a list and the people in it will appear here, clean and searchable.</p>
    <button class="btn btn-primary" data-action="empty-import" type="button">${icon('upload')} Import your first list</button>
  </div>`;
}
function receiptBannerHtml() {
  if (state.undoNotice) {
    const u = state.undoNotice;
    const remaining = state.customers.length;
    const sub = remaining === 0
      ? 'Everything that import added or changed has been taken back out. Your book is empty again.'
      : `Everything that import added or changed has been taken back out. ${plural(remaining, 'customer')} from other imports remain in your book.`;
    return `<div class="receipt-banner undo-banner" id="receiptBanner">
      <div class="receipt-ico">${icon('undo')}</div>
      <div class="receipt-copy"><b>Undone — “${esc(u.name)}” is out of your book.</b><span>${esc(sub)}</span></div>
      <div class="receipt-actions">
        <button class="btn btn-small btn-soft" data-action="banner-import" type="button">Import another file</button>
        <button class="btn btn-small btn-ghost" data-action="dismiss-banner" type="button">Dismiss</button>
      </div>
    </div>`;
  }
  const r = state.receipt;
  if (!r) return '';
  let main;
  if (r.added > 0 && r.changed > 0) main = `Added ${plural(r.added, 'customer')} and updated ${fmtInt(r.changed)}.`;
  else if (r.added > 0) main = `Added ${plural(r.added, 'customer')} to your book.`;
  else if (r.changed > 0) main = `Updated ${plural(r.changed, 'existing customer')}.`;
  else main = 'Nothing new needed adding this time.';
  const sub = r.waiting > 0
    ? `${plural(r.waiting, 'row')} stayed out of your book — ${r.waiting === 1 ? 'it still needs' : 'they still need'} a hand. Reopen this import from the history to finish ${r.waiting === 1 ? 'it' : 'them'}, or undo the whole thing.`
    : `Every row in ${r.name} is in your book now. You can undo this whole import at any time.`;
  return `<div class="receipt-banner" id="receiptBanner">
    <div class="receipt-ico">${icon('check')}</div>
    <div class="receipt-copy"><b>${esc(main)}</b><span>${esc(sub)}</span></div>
    <div class="receipt-nums">
      <div class="receipt-num added"><b>${fmtInt(r.added)}</b><span>added</span></div>
      <div class="receipt-num changed"><b>${fmtInt(r.changed)}</b><span>updated</span></div>
      <div class="receipt-num waiting"><b>${fmtInt(r.waiting)}</b><span>waiting</span></div>
    </div>
    <div class="receipt-actions">
      <button class="btn btn-small btn-undo" id="receiptUndoBtn" type="button">${icon('undo')} Undo this import</button>
      <button class="btn btn-small btn-ghost" data-action="dismiss-banner" type="button">Dismiss</button>
    </div>
  </div>`;
}
function historyInner() {
  if (!state.history.length) {
    return '<div class="hist-empty">No imports yet.<br>Files you add will be listed here, ready to undo.</div>';
  }
  return state.history.map((h) => {
    const status = h.undone ? 'Undone' : h.committed ? 'In your book' : 'Not added yet';
    const lc = h.lastCommit;
    let nums = '';
    if (h.committed || h.undone) {
      if (lc || h.committed) {
        const added = h.totalAdded != null ? h.totalAdded : (lc ? lc.added : 0);
        const changed = h.totalChanged != null ? h.totalChanged : (lc ? lc.changed : 0);
        const waiting = h.waiting;
        nums = `<span class="hist-chip add">+${fmtInt(added)} added</span>${changed ? `<span class="hist-chip chg">${fmtInt(changed)} updated</span>` : ''}${waiting ? `<span class="hist-chip wait">${fmtInt(waiting)} waiting</span>` : ''}${h.commitCount > 1 ? `<span class="hist-chip">${h.commitCount} commits</span>` : ''}`;
      }
      if (h.undone) nums += '<span class="hist-chip undone-chip">taken back out</span>';
    } else {
      nums = `<span class="hist-chip">${fmtInt(h.rows)} rows</span>${h.waiting ? `<span class="hist-chip wait">${fmtInt(h.waiting)} waiting</span>` : ''}`;
    }
    const actions = [];
    if (h.committed && !h.undone) actions.push(`<button class="btn btn-soft btn-small hist-undo" data-undo-id="${esc(h.id)}" type="button">${icon('undo')} Undo import</button>`);
    if (!h.undone && (!h.committed || h.waiting > 0)) actions.push(`<button class="btn btn-soft btn-small hist-undo" data-open-id="${esc(h.id)}" type="button">${h.committed ? `Finish ${h.waiting} waiting` : 'Open preview'}</button>`);
    let when = '';
    try { when = new Date(h.createdAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch { when = ''; }
    return `<div class="hist-item ${h.undone ? 'undone' : ''}">
      <div class="hist-top"><div style="min-width:0"><div class="hist-file">${esc(h.name)}</div><div class="hist-time">${esc(when)}</div></div><span class="hist-status">${status}</span></div>
      <div class="hist-nums">${nums}</div>
      ${actions.length ? `<div class="hist-actions">${actions.join('')}</div>` : ''}
    </div>`;
  }).join('');
}

function renderBook() {
  const count = state.customers.length;
  const active = activeImportsCount();
  const pText = count === 0
    ? 'No one here yet — import a list and they’ll appear in this book.'
    : `${plural(count, 'customer')} in your book${active ? ` · built from ${plural(active, 'import')}` : ''}`;
  const hasCustomers = count > 0;
  $('#screen').innerHTML = `
  <section class="screen-inner book-screen">
    <div class="book-head">
      <div>
        <div class="eyebrow"><span class="eyebrow-line"></span> The customer book</div>
        <h1>Your customers</h1>
        <p>${esc(pText)}</p>
      </div>
      <div class="book-actions">
        ${hasCustomers ? `<label class="search-box">${icon('search')}<input id="bookSearch" type="search" placeholder="Search your book…" autocomplete="off" aria-label="Search customers"></label>` : ''}
        <button class="btn btn-primary" id="bookImportBtn" type="button">${icon('plus')} Import a list</button>
      </div>
    </div>
    ${receiptBannerHtml()}
    <div class="book-layout">
      <div class="panel book-table-card">
        ${hasCustomers ? `<div class="panel-head"><div><h3>Everyone in the book</h3><p id="bookSub"></p></div><span class="panel-side">Sorted by when they joined your book</span></div><div class="book-scroll" id="bookScroll"></div>` : bookEmptyHtml()}
      </div>
      <aside class="panel history-card">
        <div class="panel-head"><div><h3>Import history</h3><p>Every file that came in, with one-click undo.</p></div></div>
        <div class="history-list" id="historyList">${historyInner()}</div>
        <div class="history-foot">${icon('lock')}<span><b>Undo is always safe.</b> It only touches the import you choose — other imports and their customers are left exactly as they are.</span></div>
      </aside>
    </div>
  </section>`;
  bindBook();
  if (hasCustomers) updateBookTable();
}
function updateBookTable(opts = {}) {
  const sc = $('#bookScroll'); if (!sc) return;
  const top = sc.scrollTop;
  sc.innerHTML = bookTableHtml();
  const sub = $('#bookSub');
  if (sub) {
    const q = state.bookSearch.trim();
    const all = filterCustomers();
    sub.textContent = q ? `${fmtInt(all.length)} of ${fmtInt(state.customers.length)} customers match “${q}”.` : 'Names, contact details, what they owe and every extra column — all in one place.';
  }
  if (opts.keepScroll) sc.scrollTop = top;
}
function bindBook() {
  const imp = $('#bookImportBtn');
  if (imp) imp.addEventListener('click', goHome);
  const search = $('#bookSearch');
  if (search) {
    search.value = state.bookSearch;
    search.addEventListener('input', () => { state.bookSearch = search.value; state.bookLimit = 90; updateBookTable(); const sc = $('#bookScroll'); if (sc) sc.scrollTop = 0; });
  }
  const sc = $('#bookScroll');
  if (sc) sc.addEventListener('click', (e) => {
    if (e.target.closest('[data-more-book]')) { state.bookLimit += 90; updateBookTable({ keepScroll: true }); }
  });
  const layout = $('.book-layout');
  if (layout) layout.addEventListener('click', (e) => {
    const undoBtn = e.target.closest('[data-undo-id]');
    if (undoBtn) { undoImport(undoBtn.dataset.undoId); return; }
    const openBtn = e.target.closest('[data-open-id]');
    if (openBtn) { openReview(openBtn.dataset.openId); return; }
    const empty = e.target.closest('[data-action="empty-import"]');
    if (empty) { goHome(); return; }
    const bannerImport = e.target.closest('[data-action="banner-import"]');
    if (bannerImport) { goHome(); return; }
    const dismiss = e.target.closest('[data-action="dismiss-banner"]');
    if (dismiss) { state.receipt = null; state.undoNotice = null; renderBook(); return; }
  });
  const receiptUndo = $('#receiptUndoBtn');
  if (receiptUndo) receiptUndo.addEventListener('click', () => { if (state.receipt) undoImport(state.receipt.id); });
}

async function undoImport(id) {
  if (!id || state.pending) return false;
  const item = state.history.find((h) => h.id === id) || (state.receipt && state.receipt.id === id ? state.receipt : null);
  const name = (item && item.name) || 'that import';
  state.pending = true;
  try {
    await api(`/api/imports/${encodeURIComponent(id)}/undo`, { method: 'POST' });
    if (state.currentViewId === id) { state.currentView = null; state.currentViewId = null; }
    await refreshBook();
    state.receipt = null;
    state.undoNotice = { name, at: Date.now() };
    state.bookSearch = '';
    state.bookLimit = 90;
    state.view = 'book';
    render();
    toast('Import undone. Your book is back to how it was.', 'plum', 2600);
    return true;
  } catch (err) {
    toast(err.message || "That import couldn't be undone just now.", 'warn');
    return false;
  } finally { state.pending = false; }
}

/* ---------- Global chrome & drag/drop ---------- */
let dragDepth = 0;
function hasFiles(e) {
  const dt = e.dataTransfer;
  if (!dt) return false;
  if (dt.types) { for (const t of dt.types) if (t === 'Files') return true; }
  return false;
}
function initGlobal() {
  const brand = $('#brandBtn'); if (brand) brand.addEventListener('click', goHome);
  const navImport = $('#navImport'); if (navImport) navImport.addEventListener('click', goImport);
  const navBook = $('#navBook'); if (navBook) navBook.addEventListener('click', showBook);
  const topImport = $('#topImportBtn');
  if (topImport) topImport.addEventListener('click', () => {
    if (state.view === 'home') { const inp = $('#fileInput'); if (inp) inp.click(); }
    else goHome();
  });
  window.addEventListener('dragenter', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepth++;
    const z = $('#dropZone'); if (z) z.classList.add('drag-over');
  });
  window.addEventListener('dragover', (e) => { if (!hasFiles(e)) return; e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'; });
  window.addEventListener('dragleave', (e) => {
    if (!hasFiles(e)) return;
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) { const z = $('#dropZone'); if (z) z.classList.remove('drag-over'); }
  });
  window.addEventListener('drop', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepth = 0;
    const z = $('#dropZone'); if (z) z.classList.remove('drag-over');
    const files = e.dataTransfer && e.dataTransfer.files;
    if (files && files.length) importFile(files[0]);
  });
}

/* ---------- Ambient background ---------- */
function initAmbient() {
  const canvas = $('#ambient');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  let w = 0, h = 0, dots = [], raf = 0;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  function resize() {
    w = window.innerWidth; h = window.innerHeight;
    canvas.width = Math.floor(w * dpr); canvas.height = Math.floor(h * dpr);
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.round(Math.min(46, Math.max(22, (w * h) / 46000)));
    dots = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * w, y: Math.random() * h,
      r: 1.2 + Math.random() * 2.8,
      vx: (Math.random() - 0.5) * 0.14, vy: -0.05 - Math.random() * 0.16,
      a: 0.12 + Math.random() * 0.24,
      hue: i % 3 === 0 ? '200,107,142' : i % 3 === 1 ? '111,145,112' : '224,164,74',
      ph: Math.random() * Math.PI * 2,
    }));
  }
  function draw(t) {
    ctx.clearRect(0, 0, w, h);
    for (const d of dots) {
      d.x += d.vx + Math.sin(t / 4200 + d.ph) * 0.06;
      d.y += d.vy;
      if (d.y < -12) { d.y = h + 12; d.x = Math.random() * w; }
      if (d.x < -12) d.x = w + 12; else if (d.x > w + 12) d.x = -12;
      ctx.beginPath();
      ctx.fillStyle = `rgba(${d.hue},${d.a})`;
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    raf = requestAnimationFrame(draw);
  }
  resize();
  window.addEventListener('resize', resize);
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(draw);
}

/* ---------- Boot ---------- */
async function boot() {
  initAmbient();
  initGlobal();
  if (FILM) { try { await api('/api/reset', { method: 'POST' }); } catch {} }
  try { await refreshBook(); } catch (err) { toast(err.message, 'warn'); }
  state.view = 'home';
  render();
  if (FILM) {
    import('./film.js').then((m) => m.startFilm()).catch((err) => console.error('Film failed', err));
  }
}

window.Foxglove = {
  FILM, SESSION, state, api, sleep, toast, clearToasts, esc, icon, fmtInt, plural, fmtMoney,
  importFile, importSample, openReview, goHome, goImport, showBook, refreshBook, render, renderHome, renderBook, renderReview,
  remapColumn, submitFix, commitImport, undoImport, foxgloveArt, setReadingStep, showReading, hideReading,
};

boot();
