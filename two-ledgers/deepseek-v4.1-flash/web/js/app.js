/* Tern Street Bindery — year-end reconciliation desk
 * Browser-native ES module. No dependencies, no network.
 */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icon = (name, cls = '') => `<svg class="icon ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function fmtDate(iso, withYear = false) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]}${withYear ? ' ' + y : ''}`;
}
function fmtDateLong(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m - 1]} ${y}`;
}
function money(cents, { sign = false, abs = false } = {}) {
  const n = Number(cents) || 0;
  const v = abs ? Math.abs(n) : n;
  const neg = v < 0;
  const body = `$${(Math.abs(v) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (neg) return `−${body}`;
  if (sign && v > 0) return `+${body}`;
  return body;
}
const moneyAbs = (c) => money(c, { abs: true });
const moneySigned = (c) => {
  const n = Number(c) || 0;
  if (n === 0) return '$0.00';
  return (n > 0 ? '+' : '−') + `$${(Math.abs(n) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};
const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
const sum = (arr) => arr.reduce((s, n) => s + n, 0);

const STORAGE_KEY = 'tern-street-recon-v1';
const PAGE_SIZE = 20;

let DATA = null;
let BANK = {};
let BOOKS = {};
let ONLY_BANK_WHY = new Map();
let ONLY_BOOK_WHY = new Map();
let ONLY_BANK_META = new Map();
let ONLY_BOOK_META = new Map();
let QUESTION_BANK = new Map();
let QUESTION_BOOK = new Map();
let FILM = false;
let persisted = null;
let undoStack = [];
let toastSeq = 0;
let drawerStack = [];
let lastFocus = null;

const ui = {
  view: 'desk',
  autoCategory: 'all',
  autoSearch: '',
  autoDiffOnly: false,
  autoPage: 1,
  thoughtFilter: 'all',
  expandedQuestions: new Set(),
  showAppendix: true,
  tray: { open: false, scope: null, selectedBank: new Set(), selectedBooks: new Set(), searchBank: '', searchBooks: '', note: '' },
};

function emptyState() {
  return {
    version: 1,
    fingerprint: DATA ? `${DATA.meta.year}:${DATA.meta.counts.allMatches}:${DATA.meta.counts.bankLines}:${DATA.meta.counts.bookEntries}` : '',
    openedYear: false,
    removedAuto: [],
    manualMatches: [],
    reviewedQuestions: [],
    nextManualId: 1,
  };
}

function loadPersisted() {
  const fresh = emptyState();
  if (FILM) return fresh;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fresh;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== 1 || parsed.fingerprint !== fresh.fingerprint) {
      return { ...fresh, openedYear: !!(parsed && parsed.openedYear) };
    }
    return {
      ...fresh,
      ...parsed,
      removedAuto: Array.isArray(parsed.removedAuto) ? parsed.removedAuto : [],
      manualMatches: Array.isArray(parsed.manualMatches) ? parsed.manualMatches : [],
      reviewedQuestions: Array.isArray(parsed.reviewedQuestions) ? parsed.reviewedQuestions : [],
      nextManualId: Number(parsed.nextManualId) || 1,
    };
  } catch (e) {
    return fresh;
  }
}

function savePersisted() {
  if (FILM) return;
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted)); } catch (e) { /* storage may be disabled */ }
}

function snapshot() {
  undoStack.push(JSON.stringify(persisted));
  if (undoStack.length > 80) undoStack.shift();
}

/* ------------------------------------------------------------------ */
/* Derived state                                                       */
/* ------------------------------------------------------------------ */
function computeDerived() {
  const removed = new Set(persisted.removedAuto);
  const activeAuto = DATA.autoMatches.filter((m) => !removed.has(m.id));
  const manual = persisted.manualMatches.map((m) => ({ ...m, source: m.source || 'manual' }));
  const active = [...activeAuto, ...manual];
  const usedBank = new Set();
  const usedBooks = new Set();
  for (const m of active) {
    for (const id of m.bank) usedBank.add(id);
    for (const id of m.books) usedBooks.add(id);
  }
  const unmatchedBank = DATA.bank.filter((b) => !usedBank.has(b.id)).map((b) => b.id);
  const unmatchedBooks = DATA.books.filter((e) => !usedBooks.has(e.id)).map((e) => e.id);
  const isUnmatchedQ = (q) => q.bank.every((id) => !usedBank.has(id)) && q.books.every((id) => !usedBooks.has(id));
  const reviewQs = DATA.questions.filter((q) => q.kind === 'suggested_match');
  const looseQs = DATA.questions.filter((q) => q.kind === 'loose_end');
  const reviewActive = reviewQs.filter(isUnmatchedQ);
  const reviewCleared = reviewQs.filter((q) => !isUnmatchedQ(q));
  const reviewedSet = new Set(persisted.reviewedQuestions);
  const looseActive = looseQs.filter((q) => isUnmatchedQ(q) && !reviewedSet.has(q.id));
  const looseReviewed = looseQs.filter((q) => isUnmatchedQ(q) && reviewedSet.has(q.id));
  const coveredBank = new Set();
  const coveredBooks = new Set();
  for (const q of [...reviewActive, ...looseActive, ...looseReviewed]) {
    q.bank.forEach((id) => coveredBank.add(id));
    q.books.forEach((id) => coveredBooks.add(id));
  }
  const dynamicBank = unmatchedBank.filter((id) => !coveredBank.has(id));
  const dynamicBooks = unmatchedBooks.filter((id) => !coveredBooks.has(id));
  let dynamicQuestion = null;
  if (dynamicBank.length || dynamicBooks.length) {
    const sb = sum(dynamicBank.map((id) => Math.abs(BANK[id].amount)));
    const se = sum(dynamicBooks.map((id) => Math.abs(BOOKS[id].amount)));
    dynamicQuestion = {
      id: 'loose-dynamic', kind: 'loose_end', dynamic: true, category: 'dynamic',
      title: 'Lines waiting to be matched again',
      amount: Math.max(sb, se), bank: dynamicBank, books: dynamicBooks,
      confidence: 'low', confidenceLabel: 'No ready suggestion',
      likely: 'These lines came out of a match that was taken apart, or were left over after another change. Match them by hand, or undo to put the old match back.',
      reason: 'The desk has no ready-made partner for these lines, so it has not guessed.',
      caveat: 'A wrong match costs more than an open one. Match them only if the names, dates and amounts make sense together.',
    };
  }
  const openQuestions = reviewActive.length + looseActive.length + (dynamicQuestion ? 1 : 0);
  return {
    active, activeAuto, manual, usedBank, usedBooks, unmatchedBank, unmatchedBooks, isUnmatchedQ,
    reviewQs, looseQs, reviewActive, reviewCleared, reviewedSet, looseActive, looseReviewed,
    dynamicBank, dynamicBooks, dynamicQuestion, openQuestions,
    matchedLines: usedBank.size + usedBooks.size,
    totalLines: DATA.bank.length + DATA.books.length,
    openLines: unmatchedBank.length + unmatchedBooks.length,
  };
}

const byAmountDesc = (a, b) => (b.amount - a.amount) || a.id.localeCompare(b.id);

function explainForLine(side, id) {
  const q = side === 'bank' ? QUESTION_BANK.get(id) : QUESTION_BOOK.get(id);
  if (q) return q.likely || q.reason || q.title;
  const fallback = side === 'bank' ? ONLY_BANK_WHY.get(id) : ONLY_BOOK_WHY.get(id);
  if (fallback) return fallback;
  return side === 'bank' ? 'This bank line has no partner in the books yet.' : 'This book entry has no partner in the bank yet.';
}

function sourceLabel(m) {
  if (m.source === 'suggestion') return 'Suggested match · checked by Orla';
  if (m.source === 'manual') return 'Matched by hand · Orla';
  return 'Matched automatically';
}

function categoryLabel(cat) {
  return (DATA.meta.categoryLabels && DATA.meta.categoryLabels[cat]) || (cat === 'manual' ? 'Matched by hand' : cat);
}

function lineAt(side, id) {
  return side === 'bank' ? BANK[id] : BOOKS[id];
}
function lineAmount(side, id) {
  return Number(lineAt(side, id)?.amount || 0);
}
function lineDesc(side, id) {
  if (side === 'bank') return BANK[id].text;
  const e = BOOKS[id];
  return `${e.who}${e.reference ? ' · ' + e.reference : ''} · ${e.kind}`;
}
function matchDate(m) {
  const ds = [...m.bank.map((id) => BANK[id]?.date || ''), ...m.books.map((id) => BOOKS[id]?.date || '')].filter(Boolean).sort();
  return ds[ds.length - 1] || '';
}
function matchHaystack(m) {
  return [
    m.id, m.why, categoryLabel(m.category), m.kind || '',
    ...m.bank.map((id) => `${id} ${BANK[id].date} ${BANK[id].text} ${BANK[id].amount}`),
    ...m.books.map((id) => { const e = BOOKS[id]; return `${id} ${e.date} ${e.kind} ${e.who} ${e.reference} ${e.amount} ${e.enteredBy} ${e.note}`; }),
  ].join(' ').toLowerCase();
}

/* ------------------------------------------------------------------ */
/* Snapshot / undo                                                     */
/* ------------------------------------------------------------------ */
function updateUndoButton() {
  const btn = $('#undo-btn');
  if (btn) btn.disabled = undoStack.length === 0;
}

function undoLast() {
  if (!undoStack.length) return;
  persisted = JSON.parse(undoStack.pop());
  if (!FILM) savePersisted();
  closeDrawers();
  if (ui.view === 'thought' && ui.tray.open) closeTray();
  renderAll({ preserveScroll: false, fresh: false });
  showToast('Undone. The desk is back how it was.', { icon: 'undo' });
  window.dispatchEvent(new CustomEvent('tern:undo'));
}

/* ------------------------------------------------------------------ */
/* Toasts                                                              */
/* ------------------------------------------------------------------ */
function showToast(message, opts = {}) {
  const root = $('#toast-root');
  if (!root) return;
  const id = `toast-${++toastSeq}`;
  const el = document.createElement('div');
  el.className = 'toast';
  el.dataset.toastId = id;
  el.innerHTML = `${icon(opts.icon || 'check', 'icon-sm')}<span>${esc(message)}</span>${opts.undo ? `<button type="button" data-action="undo-btn">Undo</button>` : ''}`;
  root.appendChild(el);
  while (root.children.length > 3) root.firstElementChild.remove();
  const ttl = FILM ? 2000 : (opts.ttl || 4600);
  window.setTimeout(() => {
    el.classList.add('leaving');
    window.setTimeout(() => el.remove(), 240);
  }, ttl);
}

/* ------------------------------------------------------------------ */
/* Navigation, top bar, render                                         */
/* ------------------------------------------------------------------ */
const VIEW_META = {
  desk: { eyebrow: 'The desk', title: 'Year-end, 2025' },
  matched: { eyebrow: 'Done for you', title: 'Matched lines' },
  thought: { eyebrow: 'The short list', title: 'Needs thought' },
  recon: { eyebrow: 'The proof', title: 'Reconciliation' },
  handover: { eyebrow: 'For the accountant', title: 'Handover pack' },
  owner: { eyebrow: 'Not an ordinary mistake', title: 'For the owner' },
};

function renderNav(d) {
  const nav = $('#nav');
  const item = (view, iconName, label, count, extra = '') => `
    <button class="nav-item ${ui.view === view ? 'active' : ''} ${extra}" type="button" data-view="${view}" ${ui.view === view ? 'aria-current="page"' : ''}>
      ${icon(iconName)}<span>${label}</span>${count != null ? `<span class="nav-count">${count}</span>` : ''}
    </button>`;
  nav.innerHTML = `
    <div class="nav-label">The reconciliation</div>
    ${item('desk', 'desk', 'The desk')}
    ${item('matched', 'check', 'Matched', d.active.length)}
    ${item('thought', 'eye', 'Needs thought', d.openQuestions)}
    ${item('recon', 'scale', 'Reconciliation')}
    ${item('handover', 'doc', 'Handover')}
    <div class="nav-label">Not a mistake</div>
    ${item('owner', 'alert', 'For the owner', DATA.tellOwner.count, 'owner')}
  `;
}

function renderTopbar() {
  const meta = ui.view === 'thought' && ui.tray.open
    ? { eyebrow: 'The short list · matching tray', title: 'Matching tray' }
    : VIEW_META[ui.view] || VIEW_META.desk;
  $('#top-eyebrow').textContent = meta.eyebrow;
  $('#top-title').textContent = meta.title;
  $('#pill-bank').textContent = `Bank ${money(DATA.meta.bankClose)}`;
  $('#pill-books').textContent = `Books ${money(DATA.meta.booksClose)}`;
  $('#pill-gap').textContent = moneySigned(DATA.meta.difference);
  $('#saved-label').textContent = FILM ? 'Film · nothing is kept' : 'Saved on this computer';
  updateUndoButton();
}

function renderAll({ preserveScroll = true, fresh = false } = {}) {
  const d = computeDerived();
  const viewEl = $('#view');
  const prevScroll = preserveScroll ? viewEl.scrollTop : 0;
  renderNav(d);
  renderTopbar();
  let cls = 'view';
  let html = '';
  if (ui.view === 'desk') html = renderDesk(d);
  else if (ui.view === 'matched') html = renderMatched(d);
  else if (ui.view === 'thought') {
    if (ui.tray.open) { cls += ' tray-mode'; html = renderTray(d); }
    else html = renderThought(d);
  } else if (ui.view === 'recon') html = renderRecon(d);
  else if (ui.view === 'handover') html = renderHandover(d);
  else if (ui.view === 'owner') { cls += ' owner-view'; html = renderOwner(); }
  viewEl.className = cls + (fresh ? ' fresh' : '');
  viewEl.innerHTML = html;
  if (fresh) viewEl.scrollTop = 0;
  else viewEl.scrollTop = prevScroll;
  if (ui.view === 'thought' && ui.tray.open) syncTrayUI();
  updateUndoButton();
}

function rerenderKeepScroll() {
  const viewEl = $('#view');
  const scroll = viewEl.scrollTop;
  const active = document.activeElement;
  const activeId = active && active.id ? active.id : null;
  let selStart = null, selEnd = null;
  if (active && typeof active.selectionStart === 'number') {
    try { selStart = active.selectionStart; selEnd = active.selectionEnd; } catch (e) { /* noop */ }
  }
  renderAll({ preserveScroll: true, fresh: false });
  viewEl.scrollTop = scroll;
  if (activeId) {
    const el = document.getElementById(activeId);
    if (el && typeof el.focus === 'function') {
      el.focus({ preventScroll: true });
      if (selStart != null && typeof el.setSelectionRange === 'function') {
        try { el.setSelectionRange(selStart, selEnd); } catch (e) { /* noop */ }
      }
    }
  }
}

function go(view, opts = {}) {
  if (ui.view === 'thought' && ui.tray.open) closeTray(false);
  closeDrawers();
  ui.view = view;
  if (view !== 'thought') { /* tray is already closed */ }
  renderAll({ preserveScroll: false, fresh: opts.fresh !== false });
  const viewEl = $('#view');
  if (viewEl) viewEl.scrollTop = 0;
  window.dispatchEvent(new CustomEvent('tern:view', { detail: { view } }));
}

function openYear({ fromFilm = false } = {}) {
  if (!persisted.openedYear) {
    persisted.openedYear = true;
    if (!FILM) savePersisted();
  }
  document.body.classList.add('year-open');
  const app = $('#app');
  if (app) app.setAttribute('aria-hidden', 'false');
  const cover = $('#cover');
  if (cover) cover.setAttribute('aria-hidden', 'true');
  go('desk', { fresh: true });
  window.dispatchEvent(new CustomEvent('tern:opened', { detail: { fromFilm } }));
}

/* ------------------------------------------------------------------ */
/* Overview — The desk                                                 */
/* ------------------------------------------------------------------ */
function renderDesk(d) {
  const gap = DATA.meta.difference;
  const reviewOpen = d.reviewActive.slice().sort(byAmountDesc);
  const looseCount = d.looseActive.length + (d.dynamicQuestion ? 1 : 0);
  const recon = computeRecon(d);
  const pct = d.totalLines ? Math.round((d.matchedLines / d.totalLines) * 1000) / 10 : 0;
  const topCats = recon.bridge.filter((c) => !c.info).slice().sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)).slice(0, 4);
  const maxCat = Math.max(1, ...topCats.map((c) => Math.abs(c.delta)));
  const owner = DATA.tellOwner;
  const summary = reviewOpen.length
    ? `Most of 2025 has already agreed itself — <strong>${d.active.length} matches</strong> are in the book and <strong>${d.matchedLines.toLocaleString()} of ${d.totalLines.toLocaleString()} lines</strong> are accounted for. ${plural(reviewOpen.length, 'match', 'matches')} ${reviewOpen.length === 1 ? 'is' : 'are'} held for a second look, and ${plural(looseCount, 'loose end')} ${looseCount === 1 ? 'is' : 'are'} explained below.`
    : `Every match held back for a second look has been checked — <strong>${d.active.length} matches</strong> are in the book and <strong>${d.matchedLines.toLocaleString()} of ${d.totalLines.toLocaleString()} lines</strong> are accounted for. ${plural(looseCount, 'loose end')} ${looseCount === 1 ? 'is' : 'are'} explained below.`;

  return `
    <div class="desk-hero">
      <div>
        <div class="eyebrow">Friday afternoon · Year-end 2025</div>
        <h2>The year is ready, Orla.</h2>
        <p class="page-sub">${summary}</p>
      </div>
      <div class="desk-hero-side">
        <button class="btn secondary" type="button" data-view="recon">${icon('scale', 'icon-sm')} See the proof</button>
        <button class="btn primary" type="button" data-view="thought">Open the short list ${icon('arrow-right', 'icon-sm')}</button>
      </div>
    </div>

    <div class="kpi-grid">
      <button class="kpi-card kpi-matched" type="button" data-view="matched">
        <div class="kpi-top"><span class="label">Matched for you</span>${icon('check')}</div>
        <div class="kpi-main"><span class="kpi-value">${d.active.length}</span><span class="kpi-unit">matches in the book</span></div>
        <div class="kpi-sub"><strong>${d.matchedLines.toLocaleString()}</strong> of ${d.totalLines.toLocaleString()} lines accounted for${reviewOpen.length ? ` · ${reviewOpen.length} held back` : ''}</div>
        <div class="kpi-meter"><div class="track"><div class="fill" style="width:${pct}%"></div></div><small>${pct}%</small></div>
      </button>
      <button class="kpi-card kpi-thought" type="button" data-view="thought">
        <div class="kpi-top"><span class="label">Needs your eye</span>${icon('eye')}</div>
        <div class="kpi-main"><span class="kpi-value">${d.openQuestions}</span><span class="kpi-unit">${d.openQuestions === 1 ? 'question' : 'questions'}</span></div>
        <div class="kpi-sub">${reviewOpen.length ? `<strong>${plural(reviewOpen.length, 'match', 'matches')} to check</strong>` : '<strong>No matches held</strong>'} · ${plural(looseCount, 'loose end')} · ${plural(d.openLines, 'open line')}</div>
        <div class="kpi-meter"><div class="track"><div class="fill amber" style="width:${d.openQuestions ? Math.max(8, 100 - pct) : 0}%"></div></div><small>${d.openLines} lines</small></div>
      </button>
      <button class="kpi-card kpi-gap" type="button" data-view="recon">
        <div class="kpi-top"><span class="label">The gap, explained</span>${icon('scale')}</div>
        <div class="kpi-main"><span class="kpi-value">${moneySigned(gap)}</span></div>
        <div class="kpi-sub">Books are ahead of the bank at 31 December. <strong>Every cent</strong> is accounted for by ${plural(recon.bridge.length, 'bridge line')}.</div>
        <div class="kpi-meter"><div class="track"><div class="fill red" style="width:${recon.balanced ? 100 : 40}%"></div></div><small>${recon.balanced ? 'balanced' : 'check'}</small></div>
      </button>
    </div>

    <div class="desk-grid">
      <div class="desk-col">
        <section class="paper-card shortlist-card">
          <div class="card-head">
            <div>
              <div class="eyebrow">The short list</div>
              <h3>${reviewOpen.length === 3 ? 'Three matches worth a second look.' : reviewOpen.length ? `${reviewOpen.length} matches still worth a second look.` : 'All three checked and matched.'}</h3>
            </div>
            <button class="link-btn" type="button" data-view="thought">All ${d.openQuestions} questions ${icon('arrow-right')}</button>
          </div>
          ${reviewOpen.length ? `
            <div class="mini-q-list">
              ${reviewOpen.map((q) => renderMiniQuestion(q)).join('')}
            </div>` : `
            <div class="review-cleared" style="margin:8px 0 10px">
              <div class="seal">${icon('check')}</div>
              <div><h3>Three checked. ${d.active.length} matches now in the book.</h3><p>Every held-back match has been looked at and committed. The remaining ${plural(looseCount, 'loose end')} need no partner — just an answer.</p></div>
              <div class="cleared-stamp">Checked by Orla</div>
            </div>`}
          <div class="shortlist-foot">
            <div class="loose-hint">${icon('info', 'icon-sm')} <span>${plural(looseCount, 'loose end')} explained below — duplicates, bank charges, December timing.</span></div>
            <button class="link-btn" type="button" data-view="thought">A closer look ${icon('arrow-right')}</button>
          </div>
        </section>
      </div>

      <div class="desk-col">
        <section class="owner-card">
          <div class="eyebrow">${icon('alert')} For the owner · not a mistake</div>
          <h3>Seven payments that don’t lead where the bills say.</h3>
          <p>${money(owner.total)} recorded as Harlan Supply bills went to the account used to reimburse Colm Pell — not Harlan Supply’s usual account. All seven were entered by Colm.</p>
          <div class="owner-card-foot">
            <div class="owner-total"><small>Total to explain</small><strong>${money(owner.total)}</strong></div>
            <button class="btn owner-btn small" type="button" data-view="owner">Read what to say ${icon('arrow-right', 'icon-sm')}</button>
          </div>
        </section>

        <section class="paper-card bridge-mini">
          <div class="card-head" style="margin-bottom:8px">
            <div><div class="eyebrow">The proof</div><h3 style="font-size:21px">From bank to books</h3></div>
            <button class="link-btn" type="button" data-view="recon">All ${recon.bridge.length} steps ${icon('arrow-right')}</button>
          </div>
          <div class="bridge-mini-rows">
            ${topCats.map((c) => `
              <div class="bridge-mini-row">
                <span class="nm">${esc(c.name)}</span>
                <span class="bar ${c.delta < 0 ? 'neg' : ''}"><i style="width:${Math.max(5, Math.round((Math.abs(c.delta) / maxCat) * 100))}%"></i></span>
                <span class="amt ${c.delta < 0 ? 'neg' : 'pos'}">${moneySigned(c.delta)}</span>
              </div>`).join('')}
          </div>
          <div class="bridge-mini-foot">
            <span>Books ahead of the bank</span>
            <strong>${moneySigned(gap)} · every cent explained</strong>
          </div>
        </section>
      </div>
    </div>
  `;
}

function renderMiniQuestion(q) {
  const level = q.confidence === 'high' ? 3 : q.confidence === 'medium' ? 2 : 1;
  return `
    <div class="mini-q" role="button" tabindex="0" data-action="review-in-tray" data-qid="${esc(q.id)}">
      <div>
        <div class="mini-q-top">
          <span class="tag amber">${esc(q.confidenceLabel)}</span>${confidenceDots(q.confidence, level)}
        </div>
        <h4>${esc(q.title)}</h4>
        <p>${esc(q.likely)}</p>
      </div>
      <div class="mini-q-right">
        <span class="mini-q-amount">${moneyAbs(q.amount)}</span>
        <span class="btn small secondary">Review in tray ${icon('arrow-right', 'icon-xs')}</span>
      </div>
    </div>
  `;
}

function confidenceDots(confidence, level = null) {
  const lvl = level != null ? level : confidence === 'high' ? 3 : confidence === 'medium' ? 2 : 1;
  return `<span class="conf ${esc(confidence)}"><span class="conf-dots">${[0, 1, 2].map((i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('')}</span></span>`;
}

/* ------------------------------------------------------------------ */
/* Matched without a thought                                           */
/* ------------------------------------------------------------------ */
function renderMatched(d) {
  const catOrder = ['invoice', 'bill', 'check', 'card', 'expense', 'rent', 'wages', 'electricity', 'refund', 'manual'];
  const present = new Set(d.active.map((m) => m.category));
  const cats = ['all', ...catOrder.filter((c) => present.has(c)), ...[...present].filter((c) => !catOrder.includes(c)).sort()];
  const search = ui.autoSearch.trim().toLowerCase();
  const filtered = d.active.filter((m) => {
    if (ui.autoCategory !== 'all' && m.category !== ui.autoCategory) return false;
    if (ui.autoDiffOnly && !m.difference) return false;
    if (search && !matchHaystack(m).includes(search)) return false;
    return true;
  }).sort((a, b) => (matchDate(b).localeCompare(matchDate(a))) || a.id.localeCompare(b.id));
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  if (ui.autoPage > pages) ui.autoPage = pages;
  if (ui.autoPage < 1) ui.autoPage = 1;
  const start = (ui.autoPage - 1) * PAGE_SIZE;
  const rows = filtered.slice(start, start + PAGE_SIZE);
  const diffCount = d.active.filter((m) => m.difference).length;
  const catCounts = {};
  for (const m of d.active) catCounts[m.category] = (catCounts[m.category] || 0) + 1;
  const totalDiff = d.active.filter((m) => m.difference).length;

  return `
    <div class="page-head">
      <div>
        <div class="eyebrow">Done for you</div>
        <h2>Matched without a thought.</h2>
        <p class="page-sub">${d.active.length} matches are already in the book, covering ${d.matchedLines.toLocaleString()} of ${d.totalLines.toLocaleString()} lines. Each one says why. Check a page in a minute — or take any match apart if something looks off.</p>
      </div>
      <div class="page-head-side"><span class="big">${d.active.length}</span><small>${diffCount ? `${diffCount} with a difference` : 'all balanced'}</small></div>
    </div>

    <div class="matched-toolbar">
      ${d.reviewActive.length ? `<div class="held-notice"><span class="left">${icon('eye', 'icon-sm')} <span><strong>${plural(d.reviewActive.length, 'uncertain match', 'uncertain matches')}</strong> ${d.reviewActive.length === 1 ? 'was' : 'were'} held back for a second look — not counted in this list yet.</span></span><button class="link-btn" type="button" data-view="thought">Open them ${icon('arrow-right')}</button></div>` : ''}
      <div class="filter-row">
        <div class="chips" role="tablist" aria-label="Filter matches by kind">
          ${cats.map((c) => `<button class="chip ${ui.autoCategory === c ? 'active' : ''}" type="button" data-action="auto-cat" data-cat="${esc(c)}">${c === 'all' ? 'All matches' : esc(categoryLabel(c))}<span class="num">${c === 'all' ? d.active.length : catCounts[c] || 0}</span></button>`).join('')}
        </div>
        <div class="toolbar-right">
          <label class="check-toggle"><input type="checkbox" id="auto-diff-only" ${ui.autoDiffOnly ? 'checked' : ''}> Only with a difference <span class="muted">(${totalDiff})</span></label>
          <div class="search-box">${icon('search')}<input id="auto-search" type="search" placeholder="Search an ID, name, reference, wording…" value="${esc(ui.autoSearch)}" autocomplete="off" spellcheck="false"></div>
        </div>
      </div>
    </div>

    <div class="paper-card table-card">
      <div class="match-head"><span>Bank statement</span><span>Books</span><span>Why it matches</span><span style="text-align:right">Diff · bank − books</span><span></span></div>
      ${rows.length ? rows.map((m) => renderMatchRow(m)).join('') : `<div class="empty-state">${icon('search')}<h3>No matches on this page</h3><p>Try another kind, or clear the search. There are ${d.active.length} matches in the book.</p></div>`}
      <div class="pagination">
        <span>${filtered.length ? `Showing <strong>${start + 1}–${Math.min(start + PAGE_SIZE, filtered.length)}</strong> of ${filtered.length}` : 'Nothing to show'}${filtered.length !== d.active.length ? ` (filtered from ${d.active.length})` : ''}</span>
        <div class="pages">
          <button class="page-btn" type="button" data-action="auto-page" data-page="${ui.autoPage - 1}" ${ui.autoPage <= 1 ? 'disabled' : ''} aria-label="Previous page">${icon('chevron-left', 'icon-sm')}</button>
          ${pageNumbers(ui.autoPage, pages).map((p) => p === '…' ? `<span class="muted" style="padding:0 3px">…</span>` : `<button class="page-btn ${p === ui.autoPage ? 'active' : ''}" type="button" data-action="auto-page" data-page="${p}">${p}</button>`).join('')}
          <button class="page-btn" type="button" data-action="auto-page" data-page="${ui.autoPage + 1}" ${ui.autoPage >= pages ? 'disabled' : ''} aria-label="Next page">${icon('chevron-right', 'icon-sm')}</button>
        </div>
      </div>
    </div>
  `;
}

function pageNumbers(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const out = new Set([1, total, current - 1, current, current + 1]);
  const sorted = [...out].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const res = [];
  let prev = 0;
  for (const p of sorted) {
    if (p - prev > 1) res.push('…');
    res.push(p);
    prev = p;
  }
  return res;
}

function renderMatchRow(m) {
  const bankLines = m.bank.map((id) => {
    const b = BANK[id];
    return `<div class="line-mini"><span class="id">${esc(id)}</span><span class="date">${fmtDate(b.date)}</span><span class="desc" title="${esc(b.text)}">${esc(b.text)}</span><span class="amt">${money(b.amount)}</span></div>`;
  }).join('');
  const bookLines = m.books.map((id) => {
    const e = BOOKS[id];
    const desc = `${e.who}${e.reference ? ' · ' + e.reference : ''}`;
    return `<div class="line-mini book"><span class="id">${esc(id)}</span><span class="date">${fmtDate(e.date)}</span><span class="desc" title="${esc(desc + ' · ' + e.kind)}">${esc(desc)}</span><span class="amt">${money(e.amount)}</span></div>`;
  }).join('');
  return `
    <div class="match-row" role="button" tabindex="0" data-action="open-match" data-match-id="${esc(m.id)}" aria-label="Open match ${esc(m.id)}">
      <div class="cell"><div class="side-lines">${bankLines}</div></div>
      <div class="cell"><div class="side-lines">${bookLines}</div></div>
      <div class="cell why-cell"><span class="row-cat">${esc(categoryLabel(m.category))}</span>${esc(m.why)}</div>
      <div class="cell" style="text-align:right">${diffPill(m.difference)}</div>
      <div class="cell action-cell"><button class="icon-btn danger" type="button" data-action="take-apart" data-match-id="${esc(m.id)}" title="Take this match apart" aria-label="Take match ${esc(m.id)} apart">${icon('x', 'icon-sm')}</button></div>
    </div>
  `;
}

function diffPill(diff) {
  if (!diff) return '<span class="diff-pill zero">$0.00</span>';
  return `<span class="diff-pill nonzero ${diff > 0 ? 'pos' : ''}">${moneySigned(diff)}</span>`;
}

/* ------------------------------------------------------------------ */
/* Needs thought — question list                                       */
/* ------------------------------------------------------------------ */
function renderThought(d) {
  const reviewOpen = d.reviewActive.slice().sort(byAmountDesc);
  const looseAll = [...d.looseActive, ...(d.dynamicQuestion ? [d.dynamicQuestion] : [])].sort(byAmountDesc);
  const looseCount = looseAll.length;
  const filter = ui.thoughtFilter;
  const allCount = reviewOpen.length + looseCount;
  const showReview = filter === 'all' || filter === 'matches';
  const showLoose = filter === 'all' || filter === 'loose';
  const showReviewed = filter === 'reviewed';
  const reviewCleared = d.reviewQs.length > 0 && reviewOpen.length === 0;
  const emptyAll = !reviewOpen.length && !looseCount && !d.looseReviewed.length && filter === 'all';

  const tabs = [
    ['all', 'Everything', allCount],
    ['matches', 'Matches to check', reviewOpen.length],
    ['loose', 'Loose ends', looseCount],
    ['reviewed', 'Reviewed', d.looseReviewed.length],
  ];

  return `
    <div class="page-head">
      <div>
        <div class="eyebrow">The short list</div>
        <h2>What needs your eye.</h2>
        <p class="page-sub">${reviewOpen.length ? `${plural(reviewOpen.length, 'match', 'matches')} were held back for a person to confirm — the evidence is there, but the desk will not guess. Everything else without a partner is grouped into a short list of explanations.` : `All held-back matches have been checked. The remaining loose ends have no partner to match; each has a likely explanation for you to confirm.`}</p>
      </div>
      <div class="page-head-side"><span class="big">${d.openLines}</span><small>open lines · ${plural(allCount, 'question')}</small></div>
    </div>

    <div class="thought-stats">
      <span class="stat-pill amber">${icon('eye')} <strong>${reviewOpen.length}</strong> match${reviewOpen.length === 1 ? '' : 'es'} to check</span>
      <span class="stat-pill">${icon('info')} <strong>${looseCount}</strong> loose end${looseCount === 1 ? '' : 's'}</span>
      <span class="stat-pill green">${icon('bank')} <strong>${d.unmatchedBank.length}</strong> bank lines</span>
      <span class="stat-pill green">${icon('book')} <strong>${d.unmatchedBooks.length}</strong> book entries</span>
      ${d.looseReviewed.length ? `<span class="stat-pill">${icon('check')} <strong>${d.looseReviewed.length}</strong> reviewed</span>` : ''}
    </div>

    <div class="thought-filters">
      <div class="filter-tabs" role="tablist" aria-label="Filter the short list">
        ${tabs.map(([key, label, count]) => `<button class="tab-btn ${filter === key ? 'active' : ''}" type="button" role="tab" aria-selected="${filter === key}" data-action="thought-filter" data-filter="${key}">${label} <span class="num">${count}</span></button>`).join('')}
      </div>
      <button class="btn secondary" type="button" data-action="open-tray-all">${icon('link', 'icon-sm')} Open matching tray <span class="muted" style="font-weight:500">· ${d.openLines} lines</span></button>
    </div>

    ${emptyAll ? `<div class="paper-card empty-state">${icon('seal')}<h3>Nothing left to think about.</h3><p>Every line is matched or explained. Open the reconciliation to see that it all adds up, or print the handover for the accountant.</p><div style="margin-top:16px;display:flex;gap:8px;justify-content:center"><button class="btn secondary" type="button" data-view="recon">See the proof</button><button class="btn primary" type="button" data-view="handover">Open handover</button></div></div>` : ''}

    ${showReview && d.reviewQs.length ? `
      <section class="q-section" id="section-review">
        <div class="q-section-head">
          <div>
            <h3>${icon('eye', 'icon-lg')} Matches to check</h3>
            <p>These ${d.reviewQs.length} matches are probably right, but the bank line and the books do not say exactly the same thing. Read the reason, check the lines, then match them in the tray — or accept the suggestion if you agree.</p>
          </div>
          <span class="side-note">${reviewOpen.length ? `${reviewOpen.length} still open` : 'all checked'}</span>
        </div>
        ${reviewOpen.length ? `<div class="q-grid review-grid">${reviewOpen.map((q) => renderReviewCard(q)).join('')}</div>` : `
          <div class="review-cleared">
            <div class="seal">${icon('check')}</div>
            <div><h3>Three checked. ${d.active.length} matches now in the book.</h3><p>All ${d.reviewQs.length === 3 ? 'three' : d.reviewQs.length} held-back matches ${d.reviewQs.length === 1 ? 'has' : 'have'} been looked at and committed. ${d.matchedLines.toLocaleString()} of ${d.totalLines.toLocaleString()} lines are now accounted for.</p></div>
            <div class="cleared-stamp">Checked by Orla</div>
          </div>`}
      </section>
      ${!reviewOpen.length && filter === 'matches' ? `<div style="margin-top:14px;display:flex;gap:8px"><button class="btn secondary" type="button" data-view="desk">Back to the desk</button><button class="btn primary" type="button" data-view="recon">See the proof ${icon('arrow-right', 'icon-sm')}</button></div>` : ''}
    ` : ''}

    ${showLoose && d.looseQs.length ? `
      <section class="q-section" id="section-loose">
        <div class="q-section-head">
          <div>
            <h3>${icon('info', 'icon-lg')} Loose ends</h3>
            <p>These lines have nothing on the other side to match. The money comes first. Each card gives the most likely answer and what it rests on — mark it reviewed when you have read it, or take the lines to the tray if you disagree.</p>
          </div>
          <span class="side-note">${looseCount} open · ${d.looseReviewed.length} reviewed</span>
        </div>
        ${looseCount ? `<div class="q-grid loose-grid">${looseAll.map((q) => renderLooseCard(q)).join('')}</div>` : `<div class="paper-card q-empty">No loose ends waiting. ${d.looseReviewed.length ? `${plural(d.looseReviewed.length, 'reviewed item')} ${d.looseReviewed.length === 1 ? 'is' : 'are'} filed under Reviewed.` : ''}</div>`}
        ${filter === 'all' && d.looseReviewed.length ? `<div class="reviewed-note"><span>${icon('check', 'icon-sm')} ${plural(d.looseReviewed.length, 'loose end')} marked reviewed — still open in the books, just looked at.</span><button class="link-btn" type="button" data-action="thought-filter" data-filter="reviewed">Show reviewed ${icon('arrow-right')}</button></div>` : ''}
      </section>
    ` : ''}

    ${showReviewed ? `
      <section class="q-section">
        <div class="q-section-head">
          <div><h3>${icon('check', 'icon-lg')} Reviewed &amp; left open</h3><p>You have looked at these and left them unmatched on purpose. They still appear in the handover and the reconciliation as open lines.</p></div>
          <span class="side-note">${plural(d.looseReviewed.length, 'item')}</span>
        </div>
        ${d.looseReviewed.length ? `<div class="q-grid loose-grid">${d.looseReviewed.slice().sort(byAmountDesc).map((q) => renderLooseCard(q, true)).join('')}</div>` : `<div class="paper-card q-empty">Nothing marked reviewed yet. Open a loose end and choose “Mark reviewed — leave open” when you have read it.</div>`}
      </section>
    ` : ''}
  `;
}

function renderReviewCard(q) {
  const expanded = ui.expandedQuestions.has(q.id);
  const level = q.confidence === 'high' ? 3 : q.confidence === 'medium' ? 2 : 1;
  const bankChips = q.bank.map((id) => `<button class="ref-chip" type="button" data-action="open-line" data-side="bank" data-id="${esc(id)}">${esc(id)}</button>`).join('');
  const bookChips = q.books.map((id) => `<button class="ref-chip book" type="button" data-action="open-line" data-side="book" data-id="${esc(id)}">${esc(id)}</button>`).join('');
  const bankTotal = sum(q.bank.map((id) => BANK[id].amount));
  const bookTotal = sum(q.books.map((id) => BOOKS[id].amount));
  return `
    <article class="q-card review-card ${q.confidence === 'low' ? 'low' : ''}" data-qid="${esc(q.id)}">
      <div class="q-head">
        <div class="q-tagrow">
          <span class="tag ${q.confidence === 'low' ? 'red' : 'amber'}">Match to check</span>
          <span class="conf ${esc(q.confidence)}"><span class="conf-dots">${[0, 1, 2].map((i) => `<i class="${i < level ? 'on' : ''}"></i>`).join('')}</span>${esc(q.confidenceLabel)}</span>
        </div>
        <div class="q-amount">${moneyAbs(q.amount)}</div>
      </div>
      <h3>${esc(q.title)}</h3>
      <p class="q-likely"><span class="lbl">Most likely</span>${esc(q.likely)}</p>
      <p class="q-reason">${esc(q.reason)}</p>
      ${q.caveat ? `<div class="q-caveat">${icon('info', 'icon-sm')}<span>${esc(q.caveat)}</span></div>` : ''}
      <div class="q-preview">
        <div class="q-preview-row"><span class="side-lbl">${icon('bank')} Bank</span>${bankChips || '<span class="muted">none</span>'}<span class="muted mono" style="margin-left:auto;font-size:11px">${money(bankTotal)}</span></div>
        <div class="q-preview-row"><span class="side-lbl">${icon('book')} Books</span>${bookChips || '<span class="muted">none</span>'}<span class="muted mono" style="margin-left:auto;font-size:11px">${money(bookTotal)}</span></div>
      </div>
      <div class="q-actions">
        <button class="btn primary" type="button" data-action="review-in-tray" data-qid="${esc(q.id)}">Review in tray ${icon('arrow-right', 'icon-sm')}</button>
        <button class="btn secondary" type="button" data-action="accept-suggestion" data-qid="${esc(q.id)}">Accept suggestion</button>
        <span class="spacer"></span>
        <button class="btn text" type="button" data-action="toggle-question" data-qid="${esc(q.id)}" aria-expanded="${expanded}">${expanded ? 'Hide lines' : 'See full lines'}</button>
      </div>
      ${expanded ? `<div class="q-lines-detail">${questionLinesHtml(q)}</div>` : ''}
    </article>
  `;
}

function questionLinesHtml(q) {
  const bankHtml = q.bank.length ? `<div class="q-lines-side"><div class="q-lines-side-title">${icon('bank')} Bank lines · ${q.bank.length}</div>${q.bank.map((id) => lineRowHtml('bank', id)).join('')}</div>` : '';
  const bookHtml = q.books.length ? `<div class="q-lines-side"><div class="q-lines-side-title">${icon('book')} Book entries · ${q.books.length}</div>${q.books.map((id) => lineRowHtml('book', id)).join('')}</div>` : '';
  return bankHtml + bookHtml;
}

function lineRowHtml(side, id) {
  if (side === 'bank') {
    const b = BANK[id];
    return `<div class="q-line"><span class="id">${esc(id)}</span><span class="date">${fmtDate(b.date)}</span><span class="txt">${esc(b.text)}</span><span class="amt">${money(b.amount)}</span></div>`;
  }
  const e = BOOKS[id];
  const txt = `${e.who}${e.reference ? ' · ' + e.reference : ''} · ${e.kind}${e.note ? ' · ' + e.note : ''}`;
  return `<div class="q-line"><span class="id">${esc(id)}</span><span class="date">${fmtDate(e.date)}</span><span class="txt">${esc(txt)}</span><span class="amt">${money(e.amount)}</span></div>`;
}

function renderLooseCard(q, reviewed = false) {
  const expanded = ui.expandedQuestions.has(q.id);
  const level = q.confidence === 'high' ? 3 : q.confidence === 'medium' ? 2 : 1;
  const allIds = [...q.bank, ...q.books];
  const previewIds = allIds.slice(0, 5);
  const chips = previewIds.map((id) => {
    const side = q.bank.includes(id) ? 'bank' : 'book';
    return `<button class="ref-chip ${side === 'book' ? 'book' : ''}" type="button" data-action="open-line" data-side="${side}" data-id="${esc(id)}">${esc(id)}</button>`;
  }).join('');
  const more = allIds.length > previewIds.length ? `<span class="ref-chip more">+${allIds.length - previewIds.length} more</span>` : '';
  return `
    <article class="q-card loose-card ${q.confidence || 'high'}" data-qid="${esc(q.id)}">
      <div class="q-head">
        <div class="q-tagrow">
          ${q.dynamic ? `<span class="tag neutral">Taken apart</span>` : `<span class="tag neutral">Loose end</span>`}
          <span class="conf ${esc(q.confidence || 'high')}"><span class="conf-dots">${[0, 1, 2].map((i) => `<i class="${i < level ? 'on' : ''}"></i>`).join('')}</span>${esc(q.confidenceLabel || '')}</span>
          ${reviewed ? `<span class="tag green">Reviewed · left open</span>` : ''}
        </div>
        <div class="q-amount">${moneyAbs(q.amount)}</div>
      </div>
      <h3>${esc(q.title)}</h3>
      <p class="q-likely"><span class="lbl">Most likely answer</span>${esc(q.likely)}</p>
      <p class="q-reason">${esc(q.reason)}</p>
      ${q.caveat ? `<div class="q-caveat">${icon('info', 'icon-sm')}<span>${esc(q.caveat)}</span></div>` : ''}
      ${allIds.length ? `<div class="q-preview"><div class="q-preview-row"><span class="side-lbl">${icon(q.books.length && !q.bank.length ? 'book' : 'bank')} Lines</span>${chips}${more}</div></div>` : ''}
      <div class="q-actions">
        ${q.dynamic ? `
          <button class="btn primary small" type="button" data-action="open-tray-all">Open matching tray ${icon('arrow-right', 'icon-sm')}</button>
          <button class="btn secondary small" type="button" data-action="undo-btn" ${undoStack.length ? '' : 'disabled'}>${icon('undo', 'icon-sm')} Undo change</button>
        ` : `
          <button class="btn ${reviewed ? 'secondary' : 'primary'} small" type="button" data-action="toggle-reviewed" data-qid="${esc(q.id)}">${reviewed ? 'Reopen' : 'Mark reviewed — leave open'}</button>
          <button class="btn secondary small" type="button" data-action="open-tray-all">Match by hand</button>
        `}
        <span class="spacer"></span>
        <button class="btn text small" type="button" data-action="toggle-question" data-qid="${esc(q.id)}" aria-expanded="${expanded}">${expanded ? 'Hide lines' : `See ${allIds.length} line${allIds.length === 1 ? '' : 's'}`}</button>
      </div>
      ${expanded ? `<div class="q-lines-detail">${questionLinesHtml(q)}</div>` : ''}
    </article>
  `;
}

/* ------------------------------------------------------------------ */
/* Matching tray                                                       */
/* ------------------------------------------------------------------ */
function sameIdSet(a, b) {
  if (a.length !== b.length) return false;
  const sa = [...a].sort();
  const sb = [...b].sort();
  return sa.every((x, i) => x === sb[i]);
}

function resetTrayState() {
  ui.tray.open = false;
  ui.tray.scope = null;
  ui.tray.selectedBank = new Set();
  ui.tray.selectedBooks = new Set();
  ui.tray.searchBank = '';
  ui.tray.searchBooks = '';
  ui.tray.note = '';
}

function openTray({ qid = null } = {}) {
  closeDrawers();
  const d = computeDerived();
  resetTrayState();
  if (qid) {
    const q = d.reviewActive.find((x) => x.id === qid) || d.looseActive.find((x) => x.id === qid);
    if (q) {
      ui.tray.scope = {
        qid: q.id,
        matchId: q.matchId || null,
        kind: q.kind,
        title: q.title,
        likely: q.likely,
        reason: q.reason,
        caveat: q.caveat || '',
        bank: [...q.bank],
        books: [...q.books],
        category: (q.suggestion && q.suggestion.category) || q.category || null,
        suggestion: q.suggestion || null,
      };
      q.bank.forEach((id) => ui.tray.selectedBank.add(id));
      q.books.forEach((id) => ui.tray.selectedBooks.add(id));
    }
  }
  ui.tray.open = true;
  ui.view = 'thought';
  renderAll({ preserveScroll: false, fresh: false });
  const first = $('#view .tray-row');
  if (first) first.focus({ preventScroll: true });
  window.dispatchEvent(new CustomEvent('tern:tray', { detail: { open: true, qid } }));
}

function openTrayAll({ bank = [], books = [] } = {}) {
  closeDrawers();
  const d = computeDerived();
  resetTrayState();
  ui.tray.selectedBank = new Set(bank.filter((id) => d.unmatchedBank.includes(id)));
  ui.tray.selectedBooks = new Set(books.filter((id) => d.unmatchedBooks.includes(id)));
  ui.tray.open = true;
  ui.view = 'thought';
  renderAll({ preserveScroll: false, fresh: false });
  const first = $('#view .tray-row');
  if (first) first.focus({ preventScroll: true });
  window.dispatchEvent(new CustomEvent('tern:tray', { detail: { open: true, qid: null } }));
}

function closeTray(rerender = true) {
  if (!ui.tray.open) return;
  resetTrayState();
  if (rerender) renderAll({ preserveScroll: false, fresh: false });
  window.dispatchEvent(new CustomEvent('tern:tray', { detail: { open: false } }));
}

function trayAvailable(d, side) {
  const ids = side === 'bank' ? d.unmatchedBank : d.unmatchedBooks;
  const scope = ui.tray.scope;
  if (scope) {
    const allowed = new Set(side === 'bank' ? scope.bank : scope.books);
    return ids.filter((id) => allowed.has(id));
  }
  const selected = side === 'bank' ? ui.tray.selectedBank : ui.tray.selectedBooks;
  return ids.slice().sort((a, b) => {
    const sa = selected.has(a) ? 0 : 1;
    const sb = selected.has(b) ? 0 : 1;
    if (sa !== sb) return sa - sb;
    return lineAt(side, b).date.localeCompare(lineAt(side, a).date) || a.localeCompare(b);
  });
}

function traySearchText(side, id) {
  if (side === 'bank') {
    const b = BANK[id];
    return `${id} ${b.date} ${b.text} ${(b.amount / 100).toFixed(2)} ${money(b.amount)}`.toLowerCase();
  }
  const e = BOOKS[id];
  return `${id} ${e.date} ${e.kind} ${e.who} ${e.reference} ${e.enteredBy} ${e.note} ${(e.amount / 100).toFixed(2)} ${money(e.amount)}`.toLowerCase();
}

function trayRowHtml(side, id) {
  const selected = (side === 'bank' ? ui.tray.selectedBank : ui.tray.selectedBooks).has(id);
  const hay = traySearchText(side, id);
  if (side === 'bank') {
    const b = BANK[id];
    return `
      <div class="tray-row ${selected ? 'is-selected' : ''}" role="checkbox" aria-checked="${selected}" tabindex="0" data-action="tray-toggle" data-side="bank" data-id="${esc(id)}" data-search="${esc(hay)}">
        <span class="tray-check">${icon('check')}</span>
        <div class="tray-row-main">
          <div class="tray-row-top"><span class="id">${esc(id)}</span><span class="date">${fmtDate(b.date, true)}</span><span class="amt">${money(b.amount)}</span></div>
          <div class="tray-row-text">${esc(b.text)}</div>
          <div class="tray-row-sub"><span>Balance after · ${money(b.balance)}</span></div>
        </div>
      </div>`;
  }
  const e = BOOKS[id];
  return `
    <div class="tray-row ${selected ? 'is-selected' : ''}" role="checkbox" aria-checked="${selected}" tabindex="0" data-action="tray-toggle" data-side="book" data-id="${esc(id)}" data-search="${esc(hay)}">
      <span class="tray-check">${icon('check')}</span>
      <div class="tray-row-main">
        <div class="tray-row-top"><span class="id">${esc(id)}</span><span class="date">${fmtDate(e.date, true)}</span><span class="amt">${money(e.amount)}</span></div>
        <div class="tray-row-text">${esc(e.who)}${e.reference ? ` <span class="muted">· ${esc(e.reference)}</span>` : ''}</div>
        <div class="tray-row-sub"><span>${esc(e.kind)}</span><span class="sep">·</span><span>entered by ${esc(e.enteredBy)}</span>${e.note ? `<span class="sep">·</span><span>${esc(e.note)}</span>` : ''}</div>
      </div>
    </div>`;
}

function renderTray(d) {
  const scope = ui.tray.scope;
  const bankAvail = trayAvailable(d, 'bank');
  const booksAvail = trayAvailable(d, 'books');
  const emptyMessage = scope ? 'This question has no lines on this side.' : 'No open lines on this side.';
  const bankRows = bankAvail.map((id) => trayRowHtml('bank', id)).join('');
  const bookRows = booksAvail.map((id) => trayRowHtml('book', id)).join('');
  return `
    <div class="tray-shell">
      <div class="tray-head">
        <div class="tray-head-left">
          <button class="tray-back" type="button" data-action="close-tray">${icon('arrow-left')} Back to the short list</button>
          <h2>${scope ? 'Check this match.' : 'Match lines by hand.'}</h2>
          <p>${scope
            ? 'The desk’s suggestion is selected below. Check the lines and the difference, then match them — or change the selection if you disagree.'
            : 'Pick a line, or several, on each side. The difference is always in sight below. Add a note whenever the amounts do not agree.'}</p>
        </div>
        <div class="tray-head-right">
          ${scope ? `<span class="tray-scope-pill">${icon('eye')} ${esc(scope.title)}</span><button class="btn text small" type="button" data-action="tray-clear-scope">All open lines</button>` : ''}
          <span class="tray-hint"><kbd>Space</kbd> select <kbd>Enter</kbd> match <kbd>Esc</kbd> back</span>
        </div>
      </div>
      ${scope ? `
        <div class="tray-suggest">
          ${icon('spark', 'icon-sm')}
          <div><strong>What the desk thinks</strong><span>${esc(scope.likely || scope.reason || '')}${scope.caveat ? ` ${esc(scope.caveat)}` : ''}</span></div>
        </div>` : ''}
      <div class="tray-columns">
        <section class="tray-col bank-col" aria-label="Open bank lines">
          <div class="tray-col-head">
            <div class="tray-col-title">
              ${icon('bank')}<h3>Bank statement</h3><span class="count" id="tray-bank-count">${plural(bankAvail.length, 'open line')}</span>
              <span class="sel-summary" id="tray-bank-selected"></span>
            </div>
            <label class="tray-search">${icon('search')}<input id="tray-bank-search" type="search" placeholder="Search an ID, date, wording, amount…" value="${esc(ui.tray.searchBank)}" autocomplete="off" spellcheck="false"></label>
          </div>
          <div class="tray-list" id="tray-bank-list">${bankRows}<div class="tray-empty" ${bankRows ? 'hidden' : ''}>${emptyMessage}</div></div>
        </section>
        <section class="tray-col books-col" aria-label="Open book entries">
          <div class="tray-col-head">
            <div class="tray-col-title">
              ${icon('book')}<h3>Books</h3><span class="count" id="tray-books-count">${plural(booksAvail.length, 'open entry', 'open entries')}</span>
              <span class="sel-summary" id="tray-books-selected"></span>
            </div>
            <label class="tray-search">${icon('search')}<input id="tray-books-search" type="search" placeholder="Search an ID, name, reference, amount…" value="${esc(ui.tray.searchBooks)}" autocomplete="off" spellcheck="false"></label>
          </div>
          <div class="tray-list" id="tray-books-list">${bookRows}<div class="tray-empty" ${bookRows ? 'hidden' : ''}>${emptyMessage}</div></div>
        </section>
      </div>
      <div class="tray-dock" id="tray-dock">
        <div class="dock-stats">
          <div class="dock-side"><span class="lbl">Bank selected</span><strong id="dock-bank-total">—</strong><small id="dock-bank-count">No lines selected</small></div>
          <div class="dock-divider"></div>
          <div class="dock-side"><span class="lbl">Books selected</span><strong id="dock-books-total">—</strong><small id="dock-books-count">No entries selected</small></div>
        </div>
        <div class="dock-diff" id="dock-diff-box">
          <span class="lbl">Difference <small>bank − books</small></span>
          <strong id="dock-diff-value">—</strong>
          <small class="note" id="dock-diff-note">Select a line on each side</small>
        </div>
        <div class="dock-actions">
          <input class="tray-note" id="tray-note" type="text" maxlength="160" placeholder="Add a note (optional)" value="${esc(ui.tray.note)}" autocomplete="off">
          <button class="btn clear-dock" type="button" data-action="tray-clear">Clear</button>
          <button class="btn match-dock" id="dock-match-btn" type="button" data-action="commit-tray" disabled>Match lines</button>
        </div>
      </div>
    </div>`;
}

function toggleTrayLine(side, id) {
  const set = side === 'bank' ? ui.tray.selectedBank : ui.tray.selectedBooks;
  if (set.has(id)) set.delete(id); else set.add(id);
  syncTrayUI();
}

function applyTraySearch(side) {
  const q = (side === 'bank' ? ui.tray.searchBank : ui.tray.searchBooks).trim().toLowerCase();
  const list = side === 'bank' ? $('#tray-bank-list') : $('#tray-books-list');
  if (!list) return;
  const rows = $$('.tray-row', list);
  let shown = 0;
  for (const row of rows) {
    const hidden = !!q && !(row.dataset.search || '').includes(q);
    row.classList.toggle('is-hidden', hidden);
    if (!hidden) shown += 1;
  }
  const empty = $('.tray-empty', list);
  if (empty) {
    empty.hidden = shown > 0;
    if (!shown) empty.textContent = q ? 'No open lines match that search.' : (ui.tray.scope ? 'This question has no lines on this side.' : 'No open lines on this side.');
  }
}

function syncTrayUI() {
  if (!ui.tray.open) return;
  const bankIds = [...ui.tray.selectedBank];
  const bookIds = [...ui.tray.selectedBooks];
  const bankTotal = sum(bankIds.map((id) => lineAmount('bank', id)));
  const bookTotal = sum(bookIds.map((id) => lineAmount('book', id)));
  const both = bankIds.length > 0 && bookIds.length > 0;
  const diff = bankTotal - bookTotal;

  for (const row of $$('.tray-row')) {
    const set = row.dataset.side === 'bank' ? ui.tray.selectedBank : ui.tray.selectedBooks;
    const on = set.has(row.dataset.id);
    row.classList.toggle('is-selected', on);
    row.setAttribute('aria-checked', on ? 'true' : 'false');
  }

  const setText = (sel, text) => { const el = $(sel); if (el) el.textContent = text; };
  const bankSel = $('#tray-bank-selected');
  if (bankSel) {
    bankSel.textContent = bankIds.length ? `${plural(bankIds.length, 'line')} · ${money(bankTotal)}` : 'None selected';
    bankSel.classList.toggle('has', bankIds.length > 0);
  }
  const bookSel = $('#tray-books-selected');
  if (bookSel) {
    bookSel.textContent = bookIds.length ? `${plural(bookIds.length, 'entry', 'entries')} · ${money(bookTotal)}` : 'None selected';
    bookSel.classList.toggle('has', bookIds.length > 0);
  }

  setText('#dock-bank-total', bankIds.length ? money(bankTotal) : '—');
  setText('#dock-bank-count', bankIds.length ? plural(bankIds.length, 'line') + ' selected' : 'No lines selected');
  setText('#dock-books-total', bookIds.length ? money(bookTotal) : '—');
  setText('#dock-books-count', bookIds.length ? plural(bookIds.length, 'entry', 'entries') + ' selected' : 'No entries selected');

  const diffBox = $('#dock-diff-box');
  if (diffBox) {
    diffBox.classList.toggle('nonzero', both && diff !== 0);
    setText('#dock-diff-value', both ? moneySigned(diff) : '—');
    setText('#dock-diff-note', !both
      ? (bankIds.length || bookIds.length ? 'Add a line from the other side' : 'Select a line on each side')
      : diff === 0 ? 'Balanced to the penny' : `Amounts differ by ${moneyAbs(diff)} — say why in the note`);
  }

  const btn = $('#dock-match-btn');
  if (btn) {
    btn.disabled = !both;
    btn.classList.toggle('diff', both && diff !== 0);
    btn.textContent = both ? `Match ${bankIds.length + bookIds.length} line${bankIds.length + bookIds.length === 1 ? '' : 's'}` : 'Match lines';
  }
}

function clearTrayScope() {
  if (!ui.tray.open || !ui.tray.scope) return;
  ui.tray.scope = null;
  ui.tray.searchBank = '';
  ui.tray.searchBooks = '';
  renderAll({ preserveScroll: false, fresh: false });
  const first = $('#view .tray-row');
  if (first) first.focus({ preventScroll: true });
}

function nextManualMatchId() {
  return `M${String(DATA.meta.counts.allMatches + persisted.nextManualId).padStart(4, '0')}`;
}

function commitTray() {
  if (!ui.tray.open) return;
  const d = computeDerived();
  const bankIds = [...ui.tray.selectedBank].filter((id) => d.unmatchedBank.includes(id));
  const bookIds = [...ui.tray.selectedBooks].filter((id) => d.unmatchedBooks.includes(id));
  if (!bankIds.length || !bookIds.length) {
    showToast('Pick at least one line on each side first.', { icon: 'info' });
    return;
  }
  const scope = ui.tray.scope;
  const note = ui.tray.note.trim();
  const bankTotal = sum(bankIds.map((id) => lineAmount('bank', id)));
  const bookTotal = sum(bookIds.map((id) => lineAmount('book', id)));
  const diff = bankTotal - bookTotal;
  const isSuggestion = !!(scope && scope.suggestion && scope.kind === 'suggested_match' && sameIdSet(bankIds, scope.bank) && sameIdSet(bookIds, scope.books));
  const scopeSnapshot = scope ? { ...scope } : null;

  snapshot();
  let m;
  if (isSuggestion) {
    const sug = scope.suggestion;
    m = {
      id: scope.matchId || nextManualMatchId(),
      bank: [...bankIds],
      books: [...bookIds],
      difference: sug.difference != null ? sug.difference : diff,
      why: `${sug.why}${note ? ' Note: ' + note : ''} Checked and confirmed in the tray by Orla.`,
      category: sug.category || scope.category || 'manual',
      confidence: 'high',
      kind: sug.kind || 'manual',
      amount: scope.amount || Math.abs(bankTotal) || Math.abs(bookTotal),
      source: 'suggestion',
    };
    if (!scope.matchId) persisted.nextManualId += 1;
  } else {
    m = {
      id: nextManualMatchId(),
      bank: [...bankIds],
      books: [...bookIds],
      difference: diff,
      why: `${note ? note + ' — ' : ''}Matched by hand by Orla: ${plural(bankIds.length, 'bank line')} to ${plural(bookIds.length, 'book entry', 'book entries')}.${diff ? ` Amounts differ by ${moneyAbs(diff)} (bank − books).` : ' Balanced to the penny.'}`,
      category: 'manual',
      confidence: 'high',
      kind: 'manual',
      amount: Math.abs(bankTotal) || Math.abs(bookTotal),
      source: 'manual',
    };
    persisted.nextManualId += 1;
  }
  persisted.manualMatches.push(m);
  savePersisted();
  resetTrayState();
  ui.view = 'thought';
  renderAll({ preserveScroll: false, fresh: false });

  const cleared = !!(scopeSnapshot && scopeSnapshot.kind === 'suggested_match' && isSuggestion);
  const message = cleared
    ? `Checked and saved. “${scopeSnapshot.title}” is now in the book.`
    : `Match saved — ${plural(m.bank.length, 'bank line')} to ${plural(m.books.length, 'book entry', 'book entries')}.`;
  showToast(message, { icon: 'check', undo: true, ttl: 5600 });
  window.dispatchEvent(new CustomEvent('tern:matched', {
    detail: { matchId: m.id, source: m.source, qid: scopeSnapshot ? scopeSnapshot.qid : null, cleared, bank: [...m.bank], books: [...m.books] },
  }));
}

function acceptSuggestion(qid) {
  const d = computeDerived();
  const q = d.reviewActive.find((x) => x.id === qid);
  if (!q || !q.suggestion) return;
  snapshot();
  const sug = q.suggestion;
  let id = q.matchId || nextManualMatchId();
  if (!q.matchId) persisted.nextManualId += 1;
  if (manualHasId(id)) { id = nextManualMatchId(); persisted.nextManualId += 1; }
  const m = {
    id,
    bank: [...sug.bank],
    books: [...sug.books],
    difference: sug.difference,
    why: `${sug.why} Accepted by Orla from the desk’s suggestion.`,
    category: sug.category,
    confidence: 'high',
    kind: sug.kind || 'manual',
    amount: q.amount,
    source: 'suggestion',
  };
  persisted.manualMatches.push(m);
  savePersisted();
  ui.view = 'thought';
  renderAll({ preserveScroll: true, fresh: false });
  showToast(`Accepted. “${q.title}” is now a match in the book.`, { icon: 'check', undo: true, ttl: 5600 });
  window.dispatchEvent(new CustomEvent('tern:matched', {
    detail: { matchId: m.id, source: 'suggestion', qid, cleared: true, bank: [...m.bank], books: [...m.books] },
  }));
}

function manualHasId(id) {
  return persisted.manualMatches.some((m) => m.id === id);
}

function takeApart(matchId) {
  const d = computeDerived();
  const m = d.active.find((x) => x.id === matchId);
  if (!m) return;
  snapshot();
  const manualIdx = persisted.manualMatches.findIndex((x) => x.id === matchId);
  if (m.source === 'auto' || manualIdx < 0) {
    if (!persisted.removedAuto.includes(matchId)) persisted.removedAuto.push(matchId);
  } else {
    persisted.manualMatches.splice(manualIdx, 1);
  }
  const bankIds = new Set(m.bank);
  const bookIds = new Set(m.books);
  persisted.reviewedQuestions = persisted.reviewedQuestions.filter((qid) => {
    const q = DATA.questions.find((x) => x.id === qid);
    if (!q) return false;
    return !q.bank.some((id) => bankIds.has(id)) && !q.books.some((id) => bookIds.has(id));
  });
  savePersisted();
  closeDrawers();
  if (ui.view === 'thought' && ui.tray.open) closeTray(false);
  renderAll({ preserveScroll: true, fresh: false });
  showToast(m.source === 'suggestion'
    ? 'Match taken apart. It is back on the short list to check again.'
    : 'Match taken apart. Its lines are back in the short list.', { icon: 'undo', undo: true, ttl: 5600 });
  window.dispatchEvent(new CustomEvent('tern:unmatch', { detail: { matchId, bank: [...m.bank], books: [...m.books], source: m.source } }));
}

function toggleReviewed(qid) {
  if (!qid) return;
  snapshot();
  const idx = persisted.reviewedQuestions.indexOf(qid);
  if (idx >= 0) persisted.reviewedQuestions.splice(idx, 1);
  else persisted.reviewedQuestions.push(qid);
  savePersisted();
  renderAll({ preserveScroll: true, fresh: false });
  showToast(idx >= 0 ? 'Reopened. It is back in the loose ends.' : 'Marked reviewed — left open on purpose. It stays in the handover.', { icon: idx >= 0 ? 'eye' : 'check', undo: true });
  window.dispatchEvent(new CustomEvent('tern:reviewed', { detail: { qid, reviewed: idx < 0 } }));
}

/* ------------------------------------------------------------------ */
/* Reconciliation proof                                                */
/* ------------------------------------------------------------------ */
const HELD_REVIEW_SPEC = {
  key: 'held-review',
  name: 'Matches held for a second look',
  desc: 'Suggested matches waiting for Orla to confirm; both sides are shown while they wait',
};

function reconDiffSpec(m) {
  if (m.category === 'card') return { key: 'card-fees', name: 'Card processor fees withheld', desc: 'Bank payouts are net of the card processor’s fee' };
  if (m.category === 'bill') return { key: 'bill-diffs', name: 'Supplier amounts typed wrong', desc: 'The bank paid a different amount from the bill; the difference is recorded' };
  if (m.category === 'invoice') {
    if (/fee/i.test(m.why || '')) return { key: 'bank-fees', name: 'Foreign transfer fees withheld', desc: 'Correspondent bank charges taken out of incoming customer payments' };
    return { key: 'invoice-diffs', name: 'Customer amounts typed wrong', desc: 'The bank received a different amount from the invoice; the difference is recorded' };
  }
  if (m.category === 'check') return { key: 'check-diffs', name: 'Check amount differences', desc: 'The check cleared for a different amount from the books' };
  return { key: 'other-diffs', name: 'Other amount differences', desc: 'Small differences between the bank line and the books, each explained' };
}

function reconBankSpec(id, b, d) {
  const q = QUESTION_BANK.get(id);
  if (q && q.kind === 'suggested_match' && d.isUnmatchedQ(q)) return HELD_REVIEW_SPEC;
  const meta = ONLY_BANK_META.get(id);
  const cat = (q && q.category) || (meta && meta.category) || '';
  if (cat === 'prior_checks' || cat === 'prior_check') return { key: 'prior-checks', name: 'Prior-year checks cashed this year', desc: 'December checks from the previous year; the opening books already allowed for them' };
  if (cat === 'bank_charges' || cat === 'bank_charge') return { key: 'bank-charges', name: 'Bank charges not in the books', desc: 'Monthly account fees taken by the bank' };
  if (cat === 'interest') return { key: 'interest', name: 'Bank interest not in the books', desc: 'Interest added by the bank through the year' };
  if (cat === 'direct_debits') return { key: 'direct-debits', name: 'Direct debits not in the books', desc: 'Pagewright Software subscription collected by direct debit' };
  if (cat === 'missing_receipts') return { key: 'missing-receipts', name: 'Customer payments not in the books', desc: 'Money received into the bank with no entry in the ledger' };
  if (cat === 'bank_duplicates') return { key: 'bank-duplicates', name: 'Payments that look paid twice', desc: 'Second payments out of the bank with no second bill behind them' };
  if (cat === 'missing_entry') return { key: 'bank-missing', name: 'Bank items missing from the books', desc: 'Bank lines with no matching ledger entry' };
  return { key: 'taken-out-bank', name: 'Bank lines waiting to be matched again', desc: 'Open bank lines freed by a change to the matches' };
}

function reconBookSpec(id, e, d) {
  const q = QUESTION_BOOK.get(id);
  if (q && q.kind === 'suggested_match' && d.isUnmatchedQ(q)) return HELD_REVIEW_SPEC;
  const meta = ONLY_BOOK_META.get(id);
  const cat = (q && q.category) || (meta && meta.category) || '';
  if (cat === 'book_duplicates' || cat === 'duplicate') return { key: 'book-duplicates', name: 'Entries written down twice', desc: 'Second copies of customer invoices; the bank only received one payment' };
  if (cat === 'card_transit') return { key: 'card-transit', name: 'Card sales not yet in the bank', desc: 'Card takings booked before the processor’s payout arrived' };
  if (cat === 'unbanked_invoice' || cat === 'unbanked') return { key: 'unbanked-invoice', name: 'Invoices booked before the money arrived', desc: 'Customer invoices recorded in the books but not yet in the bank' };
  if (cat === 'unpaid_expenses' || cat === 'unpaid') return { key: 'unpaid-expenses', name: 'Expenses booked before they were paid', desc: 'Expense claims recorded in the books but not yet paid by the bank' };
  return { key: 'taken-out-books', name: 'Book entries waiting to be matched again', desc: 'Open book entries freed by a change to the matches' };
}

function computeRecon(d) {
  const groups = new Map();
  const add = (spec, delta, item) => {
    if (!groups.has(spec.key)) {
      groups.set(spec.key, { key: spec.key, name: spec.name, desc: spec.desc, info: false, delta: 0, items: [] });
    }
    const g = groups.get(spec.key);
    g.delta += delta;
    g.items.push(item);
  };
  const prior = DATA.meta.priorChecks || 0;
  const opening = {
    key: 'opening',
    name: 'Opening balance difference (prior-year checks)',
    desc: 'The books opened lower than the bank by December checks that had not yet cleared',
    info: true,
    delta: -prior,
    items: [{ kind: 'opening', amount: -prior, why: 'Books opened lower than the bank by uncashed December checks from the previous year.' }],
  };

  for (const m of d.active) {
    if (!m.difference) continue;
    add(reconDiffSpec(m), -m.difference, {
      kind: 'match', matchId: m.id, bank: [...m.bank], books: [...m.books],
      amount: -m.difference, why: m.why, date: matchDate(m),
    });
  }
  for (const id of d.unmatchedBank) {
    const b = BANK[id];
    add(reconBankSpec(id, b, d), -b.amount, {
      kind: 'only_bank', side: 'bank', id, amount: -b.amount, date: b.date,
      why: explainForLine('bank', id),
    });
  }
  for (const id of d.unmatchedBooks) {
    const e = BOOKS[id];
    add(reconBookSpec(id, e, d), e.amount, {
      kind: 'only_books', side: 'book', id, amount: e.amount, date: e.date,
      why: explainForLine('book', id),
    });
  }

  const activeGroups = [...groups.values()].map((g) => ({ ...g, count: g.items.length })).sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta) || a.name.localeCompare(b.name));
  const openingGroup = { ...opening, count: 0 };
  const bridge = [openingGroup, ...activeGroups];
  const bridgeSum = sum(bridge.map((g) => g.delta));
  const gap = DATA.meta.difference;
  return {
    bridge, bridgeSum, gap, balanced: bridgeSum === gap, unexplained: gap - bridgeSum,
    opening: openingGroup,
    bankOpen: DATA.meta.bankOpen, bankClose: DATA.meta.bankClose, bankFlow: DATA.meta.bankFlow,
    booksOpen: DATA.meta.booksOpen, booksClose: DATA.meta.booksClose, booksFlow: DATA.meta.booksFlow,
  };
}

function renderRecon(d) {
  const r = computeRecon(d);
  const maxAbs = Math.max(1, ...r.bridge.filter((g) => !g.info).map((g) => Math.abs(g.delta)));
  const rows = r.bridge.map((g) => {
    const pct = Math.min(50, Math.max(0, (Math.abs(g.delta) / maxAbs) * 50));
    const cls = g.delta > 0 ? 'pos' : g.delta < 0 ? 'neg' : '';
    return `
      <button class="bridge-row ${g.info ? 'info' : ''}" type="button" data-action="open-recon-group" data-group="${esc(g.key)}">
        <span class="b-name"><strong>${esc(g.name)}</strong><small>${esc(g.desc)}</small></span>
        <span class="b-count">${g.info ? 'opening' : plural(g.count, 'line')}</span>
        <span class="bridge-bar-wrap">${g.delta ? `<span class="bridge-bar ${cls}" style="width:${pct}%"></span>` : ''}</span>
        <span class="b-amt ${cls}">${moneySigned(g.delta)}</span>
        <span class="b-chev">${icon('chevron-right')}</span>
      </button>`;
  }).join('');

  return `
    <div class="page-head">
      <div>
        <div class="eyebrow">The proof</div>
        <h2>Every cent, accounted for.</h2>
        <p class="page-sub">Start with what the bank says at 31 December. Each step below is a group of real lines that moves the balance to what the books say. Open any step — or either closing balance — to see the lines underneath.</p>
      </div>
      <div class="page-head-side"><span class="big" style="color:${r.balanced ? 'var(--green-deep)' : 'var(--red-deep)'}">${r.balanced ? '$0.00' : moneySigned(r.unexplained)}</span><small>${r.balanced ? 'left unexplained' : 'out of balance'}</small></div>
    </div>

    <div class="recon-hero">
      <button class="recon-card bank" type="button" data-action="recon-total" data-total="bank">
        <div class="rc-top">${icon('bank')} Bank at 31 December</div>
        <div class="recon-big">${money(r.bankClose)}</div>
        <div class="recon-sub">Opened at <span class="mono">${money(r.bankOpen)}</span> · net movement <span class="mono">${moneySigned(r.bankFlow)}</span> across ${plural(DATA.bank.length, 'bank line')}.</div>
        <div class="recon-drill-hint">Open the ${DATA.bank.length} bank lines ${icon('arrow-right')}</div>
      </button>
      <button class="recon-card gap-card" type="button" data-action="recon-total" data-total="gap">
        <div class="rc-top">${icon('scale')} Books ahead of bank</div>
        <div class="recon-big">${moneySigned(r.gap)}</div>
        <div class="gap-label">Books close at ${money(r.booksClose)}</div>
        <span class="gap-balance ${r.balanced ? '' : 'bad'}">${icon(r.balanced ? 'check' : 'alert')} ${r.balanced ? 'Every cent explained' : 'Check the bridge'}</span>
      </button>
      <button class="recon-card books" type="button" data-action="recon-total" data-total="books">
        <div class="rc-top">${icon('book')} Books at 31 December</div>
        <div class="recon-big">${money(r.booksClose)}</div>
        <div class="recon-sub">Opened at <span class="mono">${money(r.booksOpen)}</span> · net movement <span class="mono">${moneySigned(r.booksFlow)}</span> across ${plural(DATA.books.length, 'ledger entry', 'ledger entries')}.</div>
        <div class="recon-drill-hint">Open the ${DATA.books.length} book entries ${icon('arrow-right')}</div>
      </button>
    </div>

    <section class="paper-card bridge-card">
      <div class="bridge-head">
        <div>
          <div class="eyebrow">The bridge</div>
          <h3>From the bank balance to the books</h3>
          <p>Positive steps raise the books relative to the bank; negative steps lower them. Click any step to see its lines.</p>
        </div>
        <button class="link-btn" type="button" data-action="recon-total" data-total="gap">See the gap in a list ${icon('arrow-right')}</button>
      </div>
      <div class="bridge-table">${rows}</div>
      <div class="bridge-foot">
        <div class="bf-left">${icon('seal')} <span><strong>Bank ${money(r.bankClose)}</strong> + steps <strong>${moneySigned(r.bridgeSum)}</strong> = <strong>Books ${money(r.booksClose)}</strong></span></div>
        <div class="bf-sum ${r.balanced ? '' : 'bad'}">${icon(r.balanced ? 'check' : 'alert')} ${r.balanced ? 'Bridge sums to the gap' : `Out by ${moneySigned(r.unexplained)}`} · ${moneySigned(r.bridgeSum)}</div>
      </div>
    </section>

    <p class="recon-notes">${icon('info')}<span>The opening difference is the one timing item that crosses the year: checks written the previous December were already taken out of the opening books, then cleared the bank this year. That is why the opening adjustment and the prior-year checks appear as two steps that cancel each other. If you take a match apart, both sides return to the bridge and the total still lands on the same gap.</span></p>
  `;
}

/* ------------------------------------------------------------------ */
/* Drawers — the lines behind every number                             */
/* ------------------------------------------------------------------ */
function openDrawer(entry, { push = false } = {}) {
  if (!push || !drawerStack.length) drawerStack = [entry];
  else drawerStack.push(entry);
  renderDrawer();
  window.dispatchEvent(new CustomEvent('tern:drawer', { detail: { type: entry.type, open: true } }));
}

function closeDrawers() {
  if (!drawerStack.length) return;
  drawerStack = [];
  renderDrawer();
  window.dispatchEvent(new CustomEvent('tern:drawer', { detail: { open: false } }));
}

function drawerBack() {
  if (drawerStack.length <= 1) { closeDrawers(); return; }
  drawerStack.pop();
  renderDrawer();
}

function ownerItemForMatch(m) {
  return DATA.tellOwner.items.find((it) =>
    it.bank.some((id) => m.bank.includes(id)) || it.books.some((id) => m.books.includes(id)));
}

function detailRowBank(id) {
  const b = BANK[id];
  return `
    <div class="detail-row">
      <div class="dr-main">
        <div class="dr-top"><button class="dr-id" type="button" data-action="open-line" data-side="bank" data-id="${esc(id)}">${esc(id)}</button><span class="dr-date">${fmtDate(b.date, true)}</span></div>
        <div class="dr-desc">${esc(b.text)}</div>
      </div>
      <div class="dr-amt">${money(b.amount)}</div>
    </div>`;
}

function detailRowBook(id) {
  const e = BOOKS[id];
  return `
    <div class="detail-row">
      <div class="dr-main">
        <div class="dr-top"><button class="dr-id" type="button" data-action="open-line" data-side="book" data-id="${esc(id)}">${esc(id)}</button><span class="dr-date">${fmtDate(e.date, true)}</span></div>
        <div class="dr-desc">${esc(e.who)}${e.reference ? ` · ${esc(e.reference)}` : ''} · ${esc(e.kind)} · entered by ${esc(e.enteredBy)}</div>
      </div>
      <div class="dr-amt">${money(e.amount)}</div>
    </div>`;
}

function matchDrawer(m) {
  const ownerItem = ownerItemForMatch(m);
  const bankTotal = sum(m.bank.map((id) => lineAmount('bank', id)));
  const bookTotal = sum(m.books.map((id) => lineAmount('book', id)));
  return {
    eyebrow: `Match ${m.id}`,
    title: categoryLabel(m.category),
    sub: `${plural(m.bank.length, 'bank line')} to ${plural(m.books.length, 'book entry', 'book entries')} · ${esc(sourceLabel(m))}`,
    body: `
      <div class="drawer-meta">
        <span class="tag ${m.source === 'auto' ? 'green' : 'amber'}">${esc(sourceLabel(m))}</span>
        ${diffPill(m.difference)}
        ${ownerItem ? '<span class="tag red">Also on the owner page</span>' : ''}
      </div>
      ${ownerItem ? `<div class="drawer-owner-brief"><strong>This is one of the payments for the owner.</strong>The match stays as it is; the questions about it are on the <button class="link-btn" type="button" data-view="owner">For the owner page ${icon('arrow-right')}</button></div>` : ''}
      <div class="drawer-why"><span class="lbl">Why these belong together</span>${esc(m.why)}</div>
      <div class="drawer-side-block"><h4>${icon('bank')} Bank statement · ${m.bank.length}</h4>${m.bank.map(detailRowBank).join('')}</div>
      <div class="drawer-side-block"><h4>${icon('book')} Books · ${m.books.length}</h4>${m.books.map(detailRowBook).join('')}</div>
      <div class="totals-box">
        <div class="totals-line"><span>Bank side</span><strong>${money(bankTotal)}</strong></div>
        <div class="totals-line"><span>Books side</span><strong>${money(bookTotal)}</strong></div>
        <div class="totals-line grand ${m.difference ? 'amber' : ''}"><span>Difference · bank − books</span><strong>${moneySigned(m.difference)}</strong></div>
      </div>
      <p class="drawer-note">Every line can be opened on its own. Taking the match apart sends these lines back to the short list; nothing is deleted, and Undo puts the match straight back.</p>`,
    foot: `<button class="btn danger small" type="button" data-action="take-apart" data-match-id="${esc(m.id)}">${icon('x', 'icon-sm')} Take this match apart</button><button class="btn secondary small" type="button" data-action="close-drawer">Close</button>`,
  };
}

function lineDrawer(entry, d) {
  const { side, id } = entry;
  const line = lineAt(side, id);
  if (!line) return { eyebrow: 'Line', title: 'Line not found', body: '<p class="drawer-note">That line is not in this year’s records.</p>', foot: '<button class="btn secondary small" data-action="close-drawer">Close</button>' };
  const q = side === 'bank' ? QUESTION_BANK.get(id) : QUESTION_BOOK.get(id);
  const match = d.active.find((m) => (side === 'bank' ? m.bank : m.books).includes(id));
  const ownerItem = DATA.tellOwner.items.find((it) => (side === 'bank' ? it.bank : it.books).includes(id));
  const otherSideHtml = match
    ? `<div class="drawer-side-block"><h4>${icon(side === 'bank' ? 'book' : 'bank')} Other side of this match</h4>${(side === 'bank' ? match.books.map(detailRowBook) : match.bank.map(detailRowBank)).join('')}</div>`
    : '';
  const status = match
    ? `<div class="drawer-why"><span class="lbl">Where this line sits</span>Matched in <button class="dr-id" type="button" data-action="open-match" data-match-id="${esc(match.id)}">${esc(match.id)}</button> — ${esc(categoryLabel(match.category))}, ${esc(sourceLabel(match))}. <br>${esc(match.why)}</div>`
    : q
      ? `<div class="drawer-why"><span class="lbl">Why this line is still open</span>${esc(q.likely || q.title)}${q.caveat ? `<br><span class="muted">${esc(q.caveat)}</span>` : ''}</div>`
      : `<div class="drawer-why"><span class="lbl">Why this line is still open</span>${esc(explainForLine(side, id))}</div>`;
  const kv = side === 'bank'
    ? `<dl class="detail-kv">
        <dt>Line ID</dt><dd class="mono">${esc(id)}</dd>
        <dt>Date</dt><dd>${fmtDateLong(line.date)}</dd>
        <dt>Description</dt><dd>${esc(line.text)}</dd>
        <dt>Amount</dt><dd class="mono">${money(line.amount)}</dd>
        <dt>Balance after</dt><dd class="mono">${money(line.balance)}</dd>
      </dl>`
    : `<dl class="detail-kv">
        <dt>Entry ID</dt><dd class="mono">${esc(id)}</dd>
        <dt>Date</dt><dd>${fmtDateLong(line.date)}</dd>
        <dt>Kind</dt><dd>${esc(line.kind)}</dd>
        <dt>Name</dt><dd>${esc(line.who)}</dd>
        <dt>Reference</dt><dd class="mono">${esc(line.reference || '—')}</dd>
        <dt>Amount</dt><dd class="mono">${money(line.amount)}</dd>
        <dt>Entered by</dt><dd>${esc(line.enteredBy || '—')}</dd>
        <dt>Note</dt><dd>${esc(line.note || '—')}</dd>
      </dl>`;
  return {
    eyebrow: side === 'bank' ? `Bank statement line ${id}` : `Ledger entry ${id}`,
    title: side === 'bank' ? line.text : line.who,
    sub: `${fmtDate(line.date, true)} · ${money(line.amount)}${q && !match ? ` · belongs to “${esc(q.title)}”` : ''}`,
    body: `
      ${ownerItem ? `<div class="drawer-owner-brief"><strong>One of the payments the owner needs to hear about.</strong>This line is recorded as ${esc(ownerItem.who)} bill ${esc(ownerItem.reference)}, entered by ${esc(ownerItem.enteredBy)}, paid to account ending ${esc(ownerItem.account)}. It stays matched to its bill. <button class="link-btn" type="button" data-view="owner">Read what to say ${icon('arrow-right')}</button></div>` : ''}
      ${kv}
      <div class="drawer-side-block"><h4>${icon('info')} What the desk knows</h4>${status}</div>
      ${otherSideHtml}`,
    foot: `${match
      ? `<button class="btn danger small" type="button" data-action="take-apart" data-match-id="${esc(match.id)}">${icon('x', 'icon-sm')} Take the match apart</button><button class="btn secondary small" type="button" data-action="open-match" data-match-id="${esc(match.id)}">Open match</button>`
      : `<button class="btn primary small" type="button" data-action="match-this-line" data-side="${side}" data-id="${esc(id)}">${icon('link', 'icon-sm')} Find a match in the tray</button><button class="btn secondary small" type="button" data-action="close-drawer">Close</button>`}`,
  };
}

function drillRefChips(it) {
  const chips = [];
  if (it.kind === 'match') {
    it.bank.forEach((id) => chips.push(`<button class="ref-chip" type="button" data-action="open-line" data-side="bank" data-id="${esc(id)}">${esc(id)}</button>`));
    it.books.forEach((id) => chips.push(`<button class="ref-chip book" type="button" data-action="open-line" data-side="book" data-id="${esc(id)}">${esc(id)}</button>`));
  } else if (it.kind === 'only_bank') {
    chips.push(`<button class="ref-chip" type="button" data-action="open-line" data-side="bank" data-id="${esc(it.id)}">${esc(it.id)}</button>`);
  } else if (it.kind === 'only_books') {
    chips.push(`<button class="ref-chip book" type="button" data-action="open-line" data-side="book" data-id="${esc(it.id)}">${esc(it.id)}</button>`);
  }
  if (it.kind === 'match') chips.unshift(`<button class="ref-chip more" type="button" data-action="open-match" data-match-id="${esc(it.matchId)}" style="cursor:pointer">${esc(it.matchId)}</button>`);
  return chips.join('');
}

function groupDrawer(entry, recon) {
  const g = recon.bridge.find((x) => x.key === entry.key);
  if (!g) return { eyebrow: 'The bridge', title: 'Step not found', body: '<p class="drawer-note">This step is no longer part of the bridge.</p>', foot: '<button class="btn secondary small" data-action="close-drawer">Close</button>' };
  const items = g.items.map((it) => `
    <div class="drill-item">
      <div class="di-main">
        <div class="di-refs">${drillRefChips(it)}</div>
        <div class="di-why">${esc(it.why || g.desc)}</div>
      </div>
      <div class="di-amt ${it.amount >= 0 ? 'pos' : 'neg'}">${moneySigned(it.amount)}</div>
    </div>`).join('');
  return {
    eyebrow: 'The bridge · one step',
    title: g.name,
    sub: esc(g.desc),
    body: `
      <div class="totals-box">
        <div class="totals-line"><span>Effect on the books</span><strong>${moneySigned(g.delta)}</strong></div>
        <div class="totals-line"><span>Lines in this step</span><strong>${g.info ? 'opening adjustment' : plural(g.count, 'line')}</strong></div>
        <div class="totals-line grand ${g.delta < 0 ? 'amber' : ''}"><span>Direction</span><strong>${g.delta > 0 ? 'raises the books' : g.delta < 0 ? 'lowers the books' : 'no net effect'}</strong></div>
      </div>
      ${g.info ? `<p class="drawer-note">The opening books balance was worked out after last December’s uncashed checks. When those checks cleared the bank this year they appear below as “Prior-year checks cashed this year”, so the two steps cancel.</p>` : ''}
      <h3 class="drawer-stack-title">${g.info ? 'The adjustment' : `${plural(g.count, 'line')} behind this step`}</h3>
      <div class="drill-list">${items}</div>`,
    foot: `<button class="btn secondary small" type="button" data-action="close-drawer">Close</button><button class="btn primary small" type="button" data-view="recon">Back to the bridge ${icon('scale', 'icon-sm')}</button>`,
  };
}

function gapDrawer(recon) {
  const rows = recon.bridge.map((g) => `
    <button class="drill-item" type="button" data-action="open-recon-group" data-group="${esc(g.key)}" style="width:100%;text-align:left">
      <div class="di-main">
        <div class="di-refs"><span class="tag ${g.info ? 'neutral' : g.delta >= 0 ? 'green' : 'red'}">${g.info ? 'Opening' : g.delta >= 0 ? 'Raises books' : 'Lowers books'}</span><span class="muted" style="font-size:11px">${g.info ? 'prior-year checks' : plural(g.count, 'line')}</span></div>
        <div class="di-why"><strong>${esc(g.name)}</strong> — ${esc(g.desc)}</div>
      </div>
      <div class="di-amt ${g.delta >= 0 ? 'pos' : 'neg'}">${moneySigned(g.delta)}</div>
    </button>`).join('');
  return {
    eyebrow: 'The proof',
    title: 'The gap, explained',
    sub: `The books finish ${moneyAbs(recon.gap)} ahead of the bank. These are the steps between the two closing balances.`,
    body: `
      <div class="totals-box">
        <div class="totals-line"><span>Bank at 31 December</span><strong>${money(recon.bankClose)}</strong></div>
        <div class="totals-line"><span>Steps in the bridge</span><strong>${moneySigned(recon.bridgeSum)}</strong></div>
        <div class="totals-line grand"><span>Books at 31 December</span><strong>${money(recon.booksClose)}</strong></div>
      </div>
      <h3 class="drawer-stack-title">${plural(recon.bridge.length, 'step')} from bank to books</h3>
      <div class="drill-list">${rows}</div>
      <p class="drawer-note">${recon.balanced ? 'The steps add up to the gap exactly, to the cent.' : `The steps are out by ${moneySigned(recon.unexplained)}.`} Click any step to open the lines behind it.</p>`,
    foot: `<button class="btn secondary small" type="button" data-action="close-drawer">Close</button><button class="btn primary small" type="button" data-view="recon">Back to the bridge ${icon('scale', 'icon-sm')}</button>`,
  };
}

function totalDrawer(kind, recon) {
  const isBank = kind === 'bank';
  const ids = isBank ? DATA.bank.map((b) => b.id) : DATA.books.map((e) => e.id);
  const rows = isBank ? ids.map(detailRowBank).join('') : ids.map(detailRowBook).join('');
  return {
    eyebrow: isBank ? 'The proof · bank statement' : 'The proof · ledger',
    title: isBank ? 'What makes up the bank balance' : 'What makes up the books balance',
    sub: isBank
      ? `${plural(DATA.bank.length, 'bank line')} from 1 January to 31 December 2025. Opening balance plus every line equals the closing balance.`
      : `${plural(DATA.books.length, 'ledger entry', 'ledger entries')} from 1 January to 31 December 2025. Opening balance plus every entry equals the closing balance.`,
    body: `
      <div class="totals-box">
        <div class="totals-line"><span>Opening balance · 1 January</span><strong>${money(isBank ? recon.bankOpen : recon.booksOpen)}</strong></div>
        <div class="totals-line"><span>Net movement · ${plural(ids.length, isBank ? 'bank line' : 'entry', isBank ? 'bank lines' : 'entries')}</span><strong>${moneySigned(isBank ? recon.bankFlow : recon.booksFlow)}</strong></div>
        <div class="totals-line grand"><span>Closing balance · 31 December</span><strong>${money(isBank ? recon.bankClose : recon.booksClose)}</strong></div>
      </div>
      <h3 class="drawer-stack-title">${plural(ids.length, isBank ? 'bank line' : 'ledger entry', isBank ? 'bank lines' : 'ledger entries')}</h3>
      <div class="drill-list">${rows}</div>`,
    foot: `<button class="btn secondary small" type="button" data-action="close-drawer">Close</button><button class="btn primary small" type="button" data-view="recon">Back to the bridge ${icon('scale', 'icon-sm')}</button>`,
  };
}

function renderDrawer() {
  const root = $('#drawer-root');
  if (!root) return;
  if (!drawerStack.length) { root.innerHTML = ''; return; }
  const entry = drawerStack[drawerStack.length - 1];
  const d = computeDerived();
  const recon = computeRecon(d);
  let def;
  if (entry.type === 'match') {
    const m = d.active.find((x) => x.id === entry.id);
    def = m ? matchDrawer(m) : { eyebrow: 'Match', title: 'Match not found', body: '<p class="drawer-note">This match is no longer in the book.</p>', foot: '<button class="btn secondary small" data-action="close-drawer">Close</button>' };
  } else if (entry.type === 'line') def = lineDrawer(entry, d);
  else if (entry.type === 'group') def = groupDrawer(entry, recon);
  else if (entry.type === 'gap') def = gapDrawer(recon);
  else if (entry.type === 'total') def = totalDrawer(entry.kind, recon);
  else def = { eyebrow: 'Detail', title: 'Detail', body: '<p class="drawer-note">Nothing to show.</p>', foot: '<button class="btn secondary small" data-action="close-drawer">Close</button>' };

  root.innerHTML = `
    <div class="drawer-backdrop" data-action="close-drawer"></div>
    <aside class="drawer" role="dialog" aria-modal="true" aria-label="${esc(def.title)}">
      <div class="drawer-head">
        <div class="drawer-head-top">
          ${drawerStack.length > 1 ? `<button class="drawer-back" type="button" data-action="drawer-back">${icon('arrow-left')} Back</button>` : `<span class="eyebrow">${esc(def.eyebrow || 'Detail')}</span>`}
          <button class="icon-btn bordered" type="button" data-action="close-drawer" aria-label="Close panel">${icon('x')}</button>
        </div>
        <h2 class="drawer-title">${esc(def.title)}</h2>
        ${def.sub ? `<p class="drawer-sub">${def.sub}</p>` : ''}
      </div>
      <div class="drawer-body">${def.body}</div>
      <div class="drawer-foot">${def.foot || `<span class="foot-note"></span><button class="btn secondary small" type="button" data-action="close-drawer">Close</button>`}</div>
    </aside>`;
  const focusEl = root.querySelector('.drawer-back') || root.querySelector('.drawer-head .icon-btn');
  if (focusEl) focusEl.focus({ preventScroll: true });
}

function openMatchDrawer(id, { push = true } = {}) { openDrawer({ type: 'match', id }, { push }); }
function openLineDrawer(side, id, { push = true } = {}) { openDrawer({ type: 'line', side, id }, { push }); }
function openGroupDrawer(key, { push = true } = {}) { openDrawer({ type: 'group', key }, { push }); }
function openGapDrawer() { openDrawer({ type: 'gap' }, { push: false }); }
function openTotalDrawer(kind) { openDrawer({ type: 'total', kind }, { push: false }); }

/* ------------------------------------------------------------------ */
/* Handover pack                                                       */
/* ------------------------------------------------------------------ */
function openGroups(d) {
  const list = [];
  const add = (q, kind, status) => list.push({ id: q.id, q, kind, status });
  d.reviewActive.forEach((q) => add(q, 'review', 'Held for review'));
  d.looseActive.forEach((q) => add(q, 'loose', 'Open'));
  d.looseReviewed.forEach((q) => add(q, 'reviewed', 'Reviewed — left open'));
  if (d.dynamicQuestion) add(d.dynamicQuestion, 'dynamic', 'Open — taken out of a match');
  return list.sort((a, b) => b.q.amount - a.q.amount || a.q.title.localeCompare(b.q.title));
}

function categorySummary(d) {
  const order = ['invoice', 'bill', 'check', 'card', 'expense', 'rent', 'wages', 'electricity', 'refund', 'manual'];
  const map = new Map();
  for (const m of d.active) {
    if (!map.has(m.category)) map.set(m.category, { category: m.category, matches: 0, bankLines: 0, bookEntries: 0, bank: 0, books: 0 });
    const row = map.get(m.category);
    row.matches += 1;
    row.bankLines += m.bank.length;
    row.bookEntries += m.books.length;
    row.bank += sum(m.bank.map((id) => lineAmount('bank', id)));
    row.books += sum(m.books.map((id) => lineAmount('book', id)));
  }
  const rows = [...map.values()].sort((a, b) => {
    const ia = order.indexOf(a.category); const ib = order.indexOf(b.category);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.category.localeCompare(b.category);
  }).map((r) => ({ ...r, difference: r.bank - r.books }));
  const totals = {
    matches: sum(rows.map((r) => r.matches)),
    bankLines: sum(rows.map((r) => r.bankLines)),
    bookEntries: sum(rows.map((r) => r.bookEntries)),
    bank: sum(rows.map((r) => r.bank)),
    books: sum(rows.map((r) => r.books)),
    difference: sum(rows.map((r) => r.difference)),
  };
  return { rows, totals };
}

function reportOpenGroupHtml(group) {
  const q = group.q;
  const lineStatus = group.kind === 'review' ? 'not yet matched' : group.kind === 'reviewed' ? 'reviewed · left open' : group.kind === 'dynamic' ? 'open · taken apart' : 'open';
  const bankLines = q.bank.map((id) => {
    const b = BANK[id];
    return `<div class="report-line"><span class="id">${esc(id)}</span><span class="date">${fmtDate(b.date, true)}</span><span class="txt">${esc(b.text)}</span><span class="amt">${money(b.amount)}</span><span class="status">${lineStatus}</span></div>`;
  }).join('');
  const bookLines = q.books.map((id) => {
    const e = BOOKS[id];
    return `<div class="report-line ${group.kind === 'reviewed' ? 'reviewed' : ''}"><span class="id">${esc(id)}</span><span class="date">${fmtDate(e.date, true)}</span><span class="txt">${esc(e.who)}${e.reference ? ' · ' + esc(e.reference) : ''} · ${esc(e.kind)}</span><span class="amt">${money(e.amount)}</span><span class="status">${lineStatus}</span></div>`;
  }).join('');
  return `
    <div class="report-open-group">
      <div class="report-open-head">
        <h4>${esc(q.title)}</h4>
        <span class="amt">${moneyAbs(q.amount)}</span>
      </div>
      <div class="report-open-why"><strong>${esc(group.status)}.</strong> <strong>Most likely answer:</strong> ${esc(q.likely || '')} ${esc(q.reason || '')}${q.caveat ? ` <em>Caution:</em> ${esc(q.caveat)}` : ''}</div>
      <div class="report-line-list">${bankLines}${bookLines}</div>
    </div>`;
}

function ownerPlainHtml(owner) {
  let safe = esc(owner.plain || '');
  const terms = [
    `bank account ending ${owner.account}`,
    `account ending ${owner.realAccount}`,
    owner.employee,
    'under $1,000',
    money(owner.total),
  ].filter(Boolean).sort((a, b) => b.length - a.length);
  for (const term of terms) {
    const et = esc(term);
    if (!et || !safe.includes(et)) continue;
    safe = safe.split(et).join(`<strong>${et}</strong>`);
  }
  return safe;
}

function ownerHeadlineHtml(owner) {
  const safe = esc(owner.headline || '');
  const needle = esc(owner.employee || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (!needle) return safe;
  return safe.replace(new RegExp(`${needle}(?:’|&#39;|')s account`, 'g'), (m) => `<em>${m}</em>`);
}

function renderHandover(d) {
  const r = computeRecon(d);
  const owner = DATA.tellOwner;
  const groups = openGroups(d);
  const cats = categorySummary(d);
  const reviewOpen = d.reviewActive.length;
  const autoTotal = DATA.meta.counts.allMatches;

  const bridgeRows = r.bridge.map((g) => `
    <tr>
      <td><strong>${esc(g.name)}</strong></td>
      <td>${esc(g.desc)}</td>
      <td class="num">${g.info ? '—' : g.count}</td>
      <td class="num">${moneySigned(g.delta)}</td>
    </tr>`).join('');

  const catRows = cats.rows.map((row) => `
    <tr>
      <td>${esc(categoryLabel(row.category))}</td>
      <td class="num">${row.matches}</td>
      <td class="num">${row.bankLines}</td>
      <td class="num">${row.bookEntries}</td>
      <td class="num">${money(row.bank)}</td>
      <td class="num">${money(row.books)}</td>
      <td class="num">${moneySigned(row.difference)}</td>
    </tr>`).join('');

  const openHtml = groups.length
    ? groups.map(reportOpenGroupHtml).join('')
    : `<div class="report-open-group"><div class="report-open-why"><strong>No lines are open.</strong> Every bank line and every ledger entry is accounted for in a match.</div></div>`;

  const ownerTableRows = owner.items.slice().sort((a, b) => a.date.localeCompare(b.date)).map((it) => `
    <tr>
      <td class="mono">${fmtDate(it.date, true)}</td>
      <td><span class="ref">${esc(it.reference)}</span></td>
      <td>${esc(it.who)}${it.books && it.books.length ? ` · ${esc(it.books[0])}` : ''}<br><span class="muted">bill dated ${fmtDate(it.bookDate, true)}</span></td>
      <td>${esc(it.bankText)}${it.bank && it.bank.length ? `<br><span class="muted">${esc(it.bank[0])}</span>` : ''}</td>
      <td>${esc(it.enteredBy)}</td>
      <td class="num">${moneyAbs(it.amount)}</td>
    </tr>`).join('');

  const evidenceHtml = owner.evidence.map((ev) => `<div class="ro-ev"><strong>${esc(ev.label)}</strong>${esc(ev.text)}</div>`).join('');

  const appendixHtml = ui.showAppendix ? `
    <div class="appendix-wrap">
      <table class="appendix-table">
        <thead><tr><th>Match</th><th>Bank line(s)</th><th>Book entry(ies)</th><th>Why it matches</th><th style="text-align:right">Diff · bank − books</th></tr></thead>
        <tbody>
          ${cats.rows.map((row) => {
            const ms = d.active.filter((m) => m.category === row.category).sort((a, b) => a.id.localeCompare(b.id));
            return `<tr class="cat-row"><td colspan="5">${esc(categoryLabel(row.category))} · ${plural(ms.length, 'match', 'matches')}</td></tr>` +
              ms.map((m) => `<tr><td class="mono">${esc(m.id)}</td><td class="mono">${esc(m.bank.join(', '))}</td><td class="mono">${esc(m.books.join(', '))}</td><td>${esc(m.why)}</td><td class="num">${moneySigned(m.difference)}</td></tr>`).join('');
          }).join('')}
        </tbody>
      </table>
    </div>` : `<p class="report-lede muted appendix-note-screen">The appendix is hidden. Use “Show appendix” above to include all ${d.active.length} matches in the pack or the printout.</p><p class="report-lede muted appendix-note-print">The appendix was left out of this printout. A list of every match was not requested for the paper copy.</p>`;

  return `
    <div class="handover-toolbar">
      <p>${icon('doc', 'icon-sm')} <span>A paper copy for whoever picks up the books next. It prints cleanly, and the JSON carries the same detail for a spreadsheet.</span></p>
      <div class="page-head-actions">
        <button class="btn secondary" type="button" data-action="download-handover">${icon('download', 'icon-sm')} Download JSON</button>
        <button class="btn primary" type="button" data-action="print-handover">${icon('print', 'icon-sm')} Print / save PDF</button>
      </div>
    </div>

    <article class="report-paper" id="handover-paper">
      <div class="report-letterhead">
        <div class="report-brand">
          <div class="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 48 48"><rect width="48" height="48" rx="11" fill="#1d4a40"/><path d="M10 16c5-2 9-1 14 2 5-3 9-4 14-2v17c-5-2-9-1-14 2-5-3-9-4-14-2z" fill="none" stroke="#d5ad62" stroke-width="2.2" stroke-linejoin="round"/><path d="M24 18v17" stroke="#d5ad62" stroke-width="2.2"/><path d="M15 20.5c2.2-.5 4.2-.2 6 .8M33 20.5c-2.2-.5-4.2-.2-6 .8" fill="none" stroke="#d5ad62" stroke-width="1.4" stroke-linecap="round"/></svg>
          </div>
          <div><strong>Tern Street Bindery</strong><span>Year-end reconciliation · 2025</span></div>
        </div>
        <div class="report-meta"><strong>Prepared by Orla</strong><br>Keeper of the books<br>For the year ended 31 December 2025</div>
      </div>

      <div class="report-title">
        <div>
          <h2>Year-end reconciliation handover</h2>
          <p>Bank account and ledger · 1 January to 31 December 2025</p>
        </div>
        <span class="report-status ${r.balanced ? '' : 'bad'}">${icon(r.balanced ? 'check' : 'alert')} ${r.balanced ? 'Every cent explained' : 'Does not balance'}</span>
      </div>

      <section class="report-section">
        <h3 class="report-h2"><span class="num">01</span> What this pack is</h3>
        <p class="report-lede">This pack explains how the 2025 bank statement and the books fit together, written so that someone who was not at the desk can follow what was matched, what was left open, and why. Nothing in the books has been written off or adjusted to make the totals agree.</p>
        <p class="report-lede">At 31 December the bank shows <strong>${money(r.bankClose)}</strong> and the books show <strong>${money(r.booksClose)}</strong> — the books are <strong>${moneySigned(r.gap)}</strong> ahead. ${plural(d.active.length, 'match', 'matches')} are in the book, covering ${d.matchedLines.toLocaleString()} of ${d.totalLines.toLocaleString()} lines. ${d.openLines ? `${plural(d.openLines, 'line')} remain open; each is explained in section 04.` : 'No lines remain open.'}</p>
        <div class="report-summary-grid">
          <div class="report-stat"><span class="lbl">Matched</span><div class="val green">${d.active.length}</div><small>${d.matchedLines.toLocaleString()} of ${d.totalLines.toLocaleString()} lines accounted for</small></div>
          <div class="report-stat"><span class="lbl">Open lines</span><div class="val">${d.openLines}</div><small>${plural(d.openQuestions, 'question')} · ${d.looseReviewed.length} reviewed, left open</small></div>
          <div class="report-stat"><span class="lbl">Books ahead of bank</span><div class="val ${r.balanced ? 'green' : 'red'}">${moneySigned(r.gap)}</div><small>${r.balanced ? 'Bridge sums to the gap exactly' : `Bridge out by ${moneySigned(r.unexplained)}`}</small></div>
          <div class="report-stat"><span class="lbl">For the owner</span><div class="val red">${money(owner.total)}</div><small>${owner.count} payments · not an ordinary mistake</small></div>
        </div>
      </section>

      <section class="report-section">
        <h3 class="report-h2"><span class="num">02</span> The reconciliation</h3>
        <p class="report-lede">Each row is a group of real lines. “Effect on books” is the amount by which that group raises or lowers the books relative to the bank. The rows include every difference between the two closing balances.</p>
        <table class="report-table" style="margin-top:12px">
          <thead><tr><th>Step from bank to books</th><th>What it is</th><th class="num">Lines</th><th class="num">Effect on books</th></tr></thead>
          <tbody>
            <tr><td><strong>Bank at 31 December 2025</strong></td><td>Closing balance on the bank statement</td><td class="num">${DATA.bank.length}</td><td class="num"><strong>${money(r.bankClose)}</strong></td></tr>
            ${bridgeRows}
            <tr class="total"><td>Books at 31 December 2025</td><td>Bank balance plus the steps above</td><td class="num">${DATA.books.length}</td><td class="num">${money(r.booksClose)}</td></tr>
          </tbody>
        </table>
      </section>

      <section class="report-section">
        <h3 class="report-h2"><span class="num">03</span> What was matched</h3>
        <p class="report-lede">${plural(d.active.length, 'match', 'matches')} are in the book: ${d.activeAuto.length} made automatically and ${d.manual.length} ${d.manual.length === 1 ? 'added or confirmed' : 'added or confirmed'} by Orla from a suggestion or by hand. ${reviewOpen ? `${plural(reviewOpen, 'suggestion')} ${reviewOpen === 1 ? 'is' : 'are'} still held back for a person to confirm and appear in section 04.` : 'All of the suggestions held back for a second look have been checked and are now included.'} The automatic pass compared amounts, dates, names and references written into the line descriptions; a match is the smallest complete set of lines that belongs together.</p>
        <table class="report-table" style="margin-top:12px">
          <thead><tr><th>Kind</th><th class="num">Matches</th><th class="num">Bank lines</th><th class="num">Book entries</th><th class="num">Bank side</th><th class="num">Books side</th><th class="num">Diff · bank − books</th></tr></thead>
          <tbody>
            ${catRows || '<tr><td colspan="7" class="muted">No matches are in the book yet.</td></tr>'}
            <tr class="total"><td>Total</td><td class="num">${cats.totals.matches}</td><td class="num">${cats.totals.bankLines}</td><td class="num">${cats.totals.bookEntries}</td><td class="num">${money(cats.totals.bank)}</td><td class="num">${money(cats.totals.books)}</td><td class="num">${moneySigned(cats.totals.difference)}</td></tr>
          </tbody>
        </table>
      </section>

      <section class="report-section">
        <h3 class="report-h2"><span class="num">04</span> What is not matched, and why</h3>
        <p class="report-lede">These lines have no partner on the other side. None has been forced into a match. ${groups.length ? `${plural(groups.length, 'question')} cover ${plural(d.openLines, 'open line')}. ${d.looseReviewed.length ? `${plural(d.looseReviewed.length, 'loose end')} ${d.looseReviewed.length === 1 ? 'has' : 'have'} been reviewed and deliberately left open.` : ''}` : 'There are none.'}</p>
        <div style="margin-top:12px">${openHtml}</div>
      </section>

      <section class="report-section owner-section">
        <h3 class="report-h2"><span class="num">05</span> For the owner — not an ordinary mistake</h3>
        <div class="report-owner">
          <div class="ro-eyebrow">${icon('alert')} Not an ordinary mistake</div>
          <h3>${esc(owner.headline)}</h3>
          <p>${esc(owner.plain)}</p>
          <div class="ro-total"><strong>${money(owner.total)}</strong><span>${owner.count} payments · account ending ${esc(owner.account)} · entered by ${esc(owner.enteredBy.join(', '))}</span></div>
          <table class="report-table">
            <thead><tr><th>Paid</th><th>Bill reference</th><th>Books</th><th>Bank statement</th><th>Entered by</th><th class="num">Amount</th></tr></thead>
            <tbody>${ownerTableRows}</tbody>
          </table>
          <div class="ro-evidence">${evidenceHtml}</div>
          <p style="margin-top:12px"><strong>What to do:</strong> ${esc(owner.whatToDo)}</p>
        </div>
      </section>

      <section class="report-section">
        <h3 class="report-h2"><span class="num">06</span> How the matching was done</h3>
        <div class="report-method">
          <div><strong>Amounts, dates and names.</strong> A match has to balance the bank side against the books side, or explain why it does not. The automatic pass reads the wording on both sides for names, references, check numbers and dates. It does not match on amount alone where the other evidence disagrees.</div>
          <div><strong>One-to-many and many-to-one.</strong> One transfer can cover several bills, and one customer invoice can be paid in several pieces. The match is the smallest complete set of lines that agrees.</div>
          <div><strong>Differences are shown, not hidden.</strong> Where the bank paid a different amount from the books — a typing slip, a card fee, a foreign transfer fee — the match records the difference and the reason in words. A match with a difference is never presented as balanced.</div>
          <div><strong>The desk holds back when unsure.</strong> A handful of plausible matches are not committed automatically. They are put on the short list with the evidence, the doubts, and a suggested selection in the matching tray for Orla to confirm.</div>
          <div><strong>Loose ends stay loose.</strong> Bank charges, interest, prior-year checks, duplicate entries and December timing are grouped and explained, not paired with something that only happens to be close in amount.</div>
          <div><strong>What a match does not prove.</strong> A match shows that the bank line and the book entry describe the same payment. It does not prove that the payment was proper. The finding in section 05 rests on the pattern in the records and the bank account numbers; it should be checked by the owner before anyone decides what happened.</div>
        </div>
      </section>

      <section class="report-section">
        <div class="report-appendix-head ${ui.showAppendix ? 'with-body' : ''}">
          <h3 class="report-h2" style="margin-bottom:0;border-bottom:0;padding-bottom:0"><span class="num">A</span> Appendix — every match</h3>
          <div class="report-appendix-tools">
            <span class="muted" style="font-size:11px">${d.active.length} of ${autoTotal} canonical matches${reviewOpen ? ` · ${reviewOpen} held back` : ''}</span>
            <button class="btn secondary small" type="button" data-action="toggle-appendix">${ui.showAppendix ? 'Hide appendix' : 'Show appendix'}</button>
          </div>
        </div>
        ${appendixHtml}
      </section>

      <div class="report-signoff">
        <div>Prepared from the bank statement and ledger for the year ended 31 December 2025.<br>Open items remain open in the books and are listed in section 04; this reconciliation has not written off or adjusted any of them.</div>
        <div class="report-signature"><div class="sig-name">Orla</div>Keeper of the books<br>Tern Street Bindery</div>
      </div>
    </article>`;
}

function buildHandoverJson(d, recon) {
  return {
    business: DATA.meta.business,
    year: DATA.meta.year,
    generatedAt: new Date().toISOString(),
    preparedBy: DATA.meta.preparedBy,
    status: {
      balanced: recon.balanced,
      unexplainedCents: recon.unexplained,
      openLines: d.openLines,
      openQuestions: d.openQuestions,
      reviewedLeftOpen: d.looseReviewed.length,
    },
    balances: {
      bankOpen: recon.bankOpen, bankFlow: recon.bankFlow, bankClose: recon.bankClose,
      booksOpen: recon.booksOpen, booksFlow: recon.booksFlow, booksClose: recon.booksClose,
      gapBooksMinusBank: recon.gap, bridgeSum: recon.bridgeSum,
    },
    counts: {
      ...DATA.meta.counts,
      activeMatches: d.active.length,
      automatic: d.activeAuto.length,
      manualOrConfirmed: d.manual.length,
      matchedLines: d.matchedLines,
      openLines: d.openLines,
    },
    reconciliation: recon.bridge.map((g) => ({
      key: g.key, name: g.name, description: g.desc, info: !!g.info, effectOnBooksCents: g.delta,
      lineCount: g.info ? null : g.count,
      items: g.items.map((it) => ({
        kind: it.kind, bank: it.bank || (it.side === 'bank' ? [it.id] : []), books: it.books || (it.side === 'book' ? [it.id] : []),
        matchId: it.matchId || null, effectOnBooksCents: it.amount, why: it.why || '',
      })),
    })),
    matches: d.active.map((m) => ({
      id: m.id, source: m.source || 'auto', category: m.category, kind: m.kind || null,
      bank: [...m.bank], books: [...m.books], differenceCents: m.difference, amountCents: m.amount,
      why: m.why,
    })),
    openQuestions: openGroups(d).map((g) => ({
      id: g.id, kind: g.kind, status: g.status, title: g.q.title, amountCents: g.q.amount,
      bank: [...g.q.bank], books: [...g.q.books], likely: g.q.likely, reason: g.q.reason,
      caveat: g.q.caveat || '', confidence: g.q.confidence || null, confidenceLabel: g.q.confidenceLabel || null,
      suggestion: g.q.suggestion || null,
    })),
    forOwner: DATA.tellOwner,
  };
}

function downloadHandover() {
  const d = computeDerived();
  const recon = computeRecon(d);
  const payload = buildHandoverJson(d, recon);
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'tern-street-handover-2025.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  showToast('Handover downloaded as JSON.', { icon: 'download' });
}

/* ------------------------------------------------------------------ */
/* For the owner                                                       */
/* ------------------------------------------------------------------ */
function renderOwner() {
  const owner = DATA.tellOwner;
  const evidenceIcons = ['bank', 'bank', 'eye', 'link', 'shield', 'clock'];
  const evidence = owner.evidence.map((ev, i) => `
    <div class="owner-ev">
      <div class="ev-label">${icon(evidenceIcons[i] || 'flag')} ${esc(ev.label)}</div>
      <p>${esc(ev.text)}</p>
    </div>`).join('');
  const rows = owner.items.slice().sort((a, b) => a.date.localeCompare(b.date)).map((it) => `
    <tr>
      <td class="mono">${fmtDate(it.date, true)}</td>
      <td><span class="ref">${esc(it.reference)}</span></td>
      <td>${esc(it.who)} bill <span class="mono">${esc(it.books[0] || '')}</span><br><span class="muted" style="color:rgba(246,234,219,.5)">booked ${fmtDate(it.bookDate, true)}</span></td>
      <td>${esc(it.bankText)}<br><span class="mono" style="color:rgba(246,234,219,.5)">${esc(it.bank[0] || '')}</span></td>
      <td><span class="tag">${esc(it.enteredBy)}</span></td>
      <td class="num">${moneyAbs(it.amount)}</td>
    </tr>`).join('');
  const fake = owner.comparison.fake;
  const real = owner.comparison.real;

  return `
    <div class="owner-page">
      <div class="owner-inner">
        <div class="owner-top owner-reveal">
          <div>
            <div class="owner-eyebrow">${icon('alert')} ${esc(owner.eyebrow)}</div>
            <h2 class="owner-headline">${ownerHeadlineHtml(owner)}</h2>
            <p class="owner-sub">${esc(owner.subhead)}</p>
          </div>
          <div class="owner-total-box">
            <span class="lbl">Total to explain</span>
            <span class="amt">${money(owner.total)}</span>
            <span class="cnt">${plural(owner.count, 'payment')} · account ending ${esc(owner.account)}</span>
          </div>
        </div>

        <div class="owner-body">
          <div class="owner-reveal">
            <p class="owner-plain">${ownerPlainHtml(owner)}</p>
            <div class="owner-actions-note"><strong>What to do.</strong> ${esc(owner.whatToDo)}</div>
          </div>
          <div class="owner-evidence owner-reveal" aria-label="What the finding rests on">
            ${evidence}
          </div>
        </div>

        <div class="owner-reveal">
          <div class="owner-section-title">
            <h3>The ${owner.count} payments</h3>
            <span>Every one stays matched to its bill in the reconciliation</span>
          </div>
          <table class="owner-table">
            <thead><tr><th>Paid</th><th>Bill ref</th><th>What the books say</th><th>What the bank says</th><th>Entered by</th><th style="text-align:right">Amount</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>

          <div class="owner-compare">
            <div class="owner-compare-col bad">
              <h4>${esc(fake.label)}</h4>
              <div class="big">${money(fake.total)}</div>
              <p>${plural(fake.count, 'payment')} in total, all to account ending ${esc(fake.account)}. Entered by ${esc((fake.entered || []).join(', '))}. References: ${esc((fake.references || []).join(', '))}.</p>
            </div>
            <div class="owner-compare-col">
              <h4>${esc(real.label)}</h4>
              <div class="big">${money(real.total)}</div>
              <p>${plural(real.count, 'bill')} in total: ${owner.realTransfersCount} by transfer to account ending ${esc(owner.realAccount)}${owner.realChecksCount ? ` and ${owner.realChecksCount} by check` : ''}. Entered by ${esc((real.entered || []).join(', '))}. References: ${esc((real.references || []).join(', '))}.</p>
            </div>
          </div>
        </div>

        <div class="owner-footnote owner-reveal">
          <span>This page sets out what the records show; it does not decide whether the payments were authorised. Nothing here is written off, and the seven bills stay matched to their payments. The accountant’s handover includes the same finding.</span>
          <button class="btn on-dark secondary small" type="button" data-view="handover">${icon('doc', 'icon-sm')} Open the handover pack</button>
        </div>
      </div>
    </div>`;
}

/* ------------------------------------------------------------------ */
/* Shortcuts modal                                                     */
/* ------------------------------------------------------------------ */
function openShortcuts() {
  const modal = $('#shortcuts-modal');
  if (!modal) return;
  lastFocus = document.activeElement;
  modal.hidden = false;
  const close = $('.modal-close', modal);
  if (close) close.focus({ preventScroll: true });
}

function closeShortcuts() {
  const modal = $('#shortcuts-modal');
  if (!modal || modal.hidden) return;
  modal.hidden = true;
  if (lastFocus && typeof lastFocus.focus === 'function' && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
}

/* ------------------------------------------------------------------ */
/* Events and boot                                                     */
/* ------------------------------------------------------------------ */
function handleClick(e) {
  const closeModalEl = e.target.closest('[data-close-modal]');
  if (closeModalEl) { closeShortcuts(); return; }

  const viewBtn = e.target.closest('[data-view]');
  if (viewBtn) { e.preventDefault(); go(viewBtn.dataset.view); return; }

  const el = e.target.closest('[data-action]');
  if (!el) return;
  const action = el.dataset.action;

  switch (action) {
    case 'open-match': openMatchDrawer(el.dataset.matchId); break;
    case 'take-apart': takeApart(el.dataset.matchId || (drawerStack.length && drawerStack[drawerStack.length - 1].type === 'match' ? drawerStack[drawerStack.length - 1].id : null)); break;
    case 'open-line': openLineDrawer(el.dataset.side, el.dataset.id); break;
    case 'review-in-tray': openTray({ qid: el.dataset.qid }); break;
    case 'accept-suggestion': acceptSuggestion(el.dataset.qid); break;
    case 'open-tray-all': openTrayAll(); break;
    case 'close-tray': closeTray(); break;
    case 'tray-clear-scope': clearTrayScope(); break;
    case 'tray-toggle': toggleTrayLine(el.dataset.side, el.dataset.id); break;
    case 'tray-clear': ui.tray.selectedBank = new Set(); ui.tray.selectedBooks = new Set(); syncTrayUI(); break;
    case 'commit-tray': commitTray(); break;
    case 'toggle-reviewed': toggleReviewed(el.dataset.qid); break;
    case 'toggle-question': {
      const qid = el.dataset.qid;
      if (ui.expandedQuestions.has(qid)) ui.expandedQuestions.delete(qid); else ui.expandedQuestions.add(qid);
      rerenderKeepScroll();
      break;
    }
    case 'thought-filter': ui.thoughtFilter = el.dataset.filter || 'all'; renderAll({ preserveScroll: false, fresh: false }); break;
    case 'auto-cat': ui.autoCategory = el.dataset.cat || 'all'; ui.autoPage = 1; rerenderKeepScroll(); break;
    case 'auto-page': {
      const page = Number(el.dataset.page);
      if (!Number.isFinite(page)) break;
      ui.autoPage = page;
      renderAll({ preserveScroll: false, fresh: false });
      const v = $('#view'); if (v) v.scrollTop = 0;
      break;
    }
    case 'recon-total': {
      const t = el.dataset.total;
      if (t === 'gap') openGapDrawer(); else openTotalDrawer(t);
      break;
    }
    case 'open-recon-group': openGroupDrawer(el.dataset.group); break;
    case 'match-this-line': {
      const side = el.dataset.side; const id = el.dataset.id;
      closeDrawers();
      openTrayAll({ bank: side === 'bank' ? [id] : [], books: side === 'book' ? [id] : [] });
      break;
    }
    case 'close-drawer': closeDrawers(); break;
    case 'drawer-back': drawerBack(); break;
    case 'toggle-appendix': ui.showAppendix = !ui.showAppendix; renderAll({ preserveScroll: true, fresh: false }); break;
    case 'download-handover': downloadHandover(); break;
    case 'print-handover': window.print(); break;
    case 'undo-btn': undoLast(); break;
    case 'open-shortcuts': openShortcuts(); break;
    default: break;
  }
}

function handleInput(e) {
  const id = e.target.id;
  if (id === 'auto-search') {
    ui.autoSearch = e.target.value;
    ui.autoPage = 1;
    rerenderKeepScroll();
  } else if (id === 'tray-bank-search') {
    ui.tray.searchBank = e.target.value;
    applyTraySearch('bank');
  } else if (id === 'tray-books-search') {
    ui.tray.searchBooks = e.target.value;
    applyTraySearch('books');
  } else if (id === 'tray-note') {
    ui.tray.note = e.target.value;
  }
}

function handleChange(e) {
  if (e.target.id === 'auto-diff-only') {
    ui.autoDiffOnly = e.target.checked;
    ui.autoPage = 1;
    rerenderKeepScroll();
  }
}

let awaitingG = false;
let gTimer = 0;

function handleKeydown(e) {
  const modal = $('#shortcuts-modal');
  const modalOpen = !!(modal && !modal.hidden);
  if (e.key === 'Escape') {
    if (modalOpen) { e.preventDefault(); closeShortcuts(); return; }
    if (drawerStack.length) { e.preventDefault(); closeDrawers(); return; }
    if (ui.view === 'thought' && ui.tray.open) { e.preventDefault(); closeTray(); return; }
    if (document.activeElement && document.activeElement.blur && document.activeElement.matches && document.activeElement.matches('input[type="search"]')) document.activeElement.blur();
    return;
  }
  if (modalOpen) return;

  const target = e.target;
  const typing = !!(target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable));
  const mod = e.ctrlKey || e.metaKey;
  if (mod && !e.altKey && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    undoLast();
    return;
  }
  if (mod || e.altKey) return;

  const active = document.activeElement;
  const isTrayRow = !!(active && active.classList && active.classList.contains('tray-row'));

  if (ui.view === 'thought' && ui.tray.open) {
    if (e.key === 'Enter') {
      if (typing || isTrayRow) { e.preventDefault(); commitTray(); return; }
      if (active && active.tagName === 'BUTTON') return;
      e.preventDefault();
      commitTray();
      return;
    }
    if (e.key === ' ' || e.code === 'Space') {
      if (typing) return;
      if (isTrayRow) { e.preventDefault(); toggleTrayLine(active.dataset.side, active.dataset.id); return; }
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (isTrayRow) {
        e.preventDefault();
        const list = active.closest('.tray-list');
        const rows = $$('.tray-row:not(.is-hidden)', list);
        const idx = rows.indexOf(active);
        const next = rows[idx + (e.key === 'ArrowDown' ? 1 : -1)];
        if (next) next.focus({ preventScroll: false });
        return;
      }
    }
    if (!typing && (e.key === 'u' || e.key === 'U')) { e.preventDefault(); undoLast(); return; }
  }

  if (typing) return;

  if ((e.key === 'Enter' || e.key === ' ') && target && target.matches && target.matches('[role="button"][data-action]')) {
    e.preventDefault();
    target.click();
    return;
  }

  if (e.key === '?') { e.preventDefault(); openShortcuts(); return; }

  if (e.key === 'g' || e.key === 'G') {
    awaitingG = true;
    window.clearTimeout(gTimer);
    gTimer = window.setTimeout(() => { awaitingG = false; }, 1400);
    return;
  }
  if (awaitingG) {
    awaitingG = false;
    window.clearTimeout(gTimer);
    const map = { d: 'desk', m: 'matched', t: 'thought', r: 'recon', h: 'handover', o: 'owner' };
    const v = map[e.key.toLowerCase()];
    if (v) { e.preventDefault(); go(v); }
  }
}

function setupEvents() {
  document.addEventListener('click', handleClick);
  document.addEventListener('input', handleInput);
  document.addEventListener('change', handleChange);
  document.addEventListener('keydown', handleKeydown);
  const bind = (sel, fn) => { const el = $(sel); if (el) el.addEventListener('click', fn); };
  bind('#open-year-btn', () => openYear());
  bind('#shortcuts-btn', () => openShortcuts());
  bind('#undo-btn', () => undoLast());
  bind('#balance-pill', () => go('recon'));
}

function indexData() {
  BANK = {};
  BOOKS = {};
  for (const b of DATA.bank) BANK[b.id] = b;
  for (const e of DATA.books) BOOKS[e.id] = e;
  ONLY_BANK_WHY = new Map();
  ONLY_BOOK_WHY = new Map();
  ONLY_BANK_META = new Map();
  ONLY_BOOK_META = new Map();
  for (const x of DATA.onlyInBank) { ONLY_BANK_WHY.set(x.id, x.why); ONLY_BANK_META.set(x.id, { category: x.category || '', why: x.why }); }
  for (const x of DATA.onlyInBooks) { ONLY_BOOK_WHY.set(x.id, x.why); ONLY_BOOK_META.set(x.id, { category: x.category || '', why: x.why }); }
  QUESTION_BANK = new Map();
  QUESTION_BOOK = new Map();
  for (const q of DATA.questions) {
    (q.bank || []).forEach((id) => QUESTION_BANK.set(id, q));
    (q.books || []).forEach((id) => QUESTION_BOOK.set(id, q));
  }
}

function showBootError(err) {
  document.body.classList.remove('booting');
  const center = $('.cover-center');
  if (center) {
    center.innerHTML = `<div class="cover-eyebrow"><span class="thread"></span>Could not open the year<span class="thread"></span></div><h1 class="cover-title">The desk could not load.</h1><p class="cover-sub">The page could not read the year from the local server. Start it with <code>./run --port 8000</code> and open the address it prints. <span class="mono">${esc(err && err.message ? err.message : 'Unknown error')}</span></p>`;
  }
}

async function init() {
  const params = new URLSearchParams(window.location.search);
  FILM = params.get('film') === '1';
  if (FILM) document.body.classList.add('film-mode');
  setupEvents();
  try {
    const res = await fetch('/api/data', { cache: 'no-store' });
    if (!res.ok) throw new Error('Server returned ' + res.status);
    DATA = await res.json();
  } catch (err) {
    console.error(err);
    showBootError(err);
    return;
  }
  indexData();
  persisted = loadPersisted();
  const api = {
    data: DATA,
    ui,
    get state() { return persisted; },
    get film() { return FILM; },
    go, openYear, openTray, openTrayAll, closeTray, commitTray, acceptSuggestion, takeApart,
    toggleReviewed, undoLast, openMatchDrawer, openLineDrawer, openGapDrawer, openTotalDrawer,
    openGroupDrawer, closeDrawers, openShortcuts, closeShortcuts,
    derived: () => computeDerived(),
    recon: () => computeRecon(computeDerived()),
    refresh: () => renderAll({ preserveScroll: true, fresh: false }),
  };
  window.__tern = api;

  document.body.classList.remove('booting');
  await new Promise((resolve) => window.requestAnimationFrame(() => window.requestAnimationFrame(resolve)));

  if (FILM) {
    document.body.classList.remove('year-open');
    const app = $('#app'); if (app) app.setAttribute('aria-hidden', 'true');
    const cover = $('#cover'); if (cover) cover.setAttribute('aria-hidden', 'false');
    try {
      const film = await import('/js/film.js');
      if (film && typeof film.startFilm === 'function') {
        Promise.resolve(film.startFilm(api)).catch((err) => {
          console.error('The film stopped:', err);
        });
      }
    } catch (err) {
      console.error('The film could not start:', err);
      openYear({ fromFilm: true });
    }
  } else if (persisted.openedYear) {
    document.body.classList.add('year-open');
    const app = $('#app'); if (app) app.setAttribute('aria-hidden', 'false');
    const cover = $('#cover'); if (cover) cover.setAttribute('aria-hidden', 'true');
    go('desk', { fresh: true });
  }

  document.documentElement.dataset.ready = '1';
  window.dispatchEvent(new CustomEvent('tern:ready', { detail: { film: FILM } }));
}

init();

