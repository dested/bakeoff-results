// The claims list: one table, filtered and sorted on the spot, so that what is counted is what is on screen.
import { S, api, h, raw, esc, money, fmtShort, daysBetween, personName, product, loss, STATUS_LABEL, FLAG_LABEL, go, viewToQuery, STORE, toast, sound, downloadCsv, initials, fmtDate } from './core.js';
import { formModal, dollarsToCents, centsToDollars, closeModal } from './ui.js';

const RH = 31;
export const L = { view: {}, rows: [], sel: -1, multi: new Set(), cols: null, root: null };

export const STATUS_ORDER = ['new', 'open', 'decided', 'closed'];
const isIntake = () => S.user.role === 'INTAKE';

export function badge(st) { return h`<span class="badge ${st}">${STATUS_LABEL[st] || st}</span>`; }
export function who(login, name, left) {
  if (!login) return h`<span class="muted">nobody yet</span>`;
  return h`<span class="who-cell"><span class="avatar">${initials(name || login)}</span><span class="name">${name || login}</span>${left ? h`<span class="badge bad" title="Left ${left}" style="height:15px;font-size:10px">left</span>` : ''}</span>`;
}
export function flags(r, { short = false } = {}) {
  return raw(r.flags.map(f => `<span class="badge ${f === 'closed-with-reserve' ? 'warn' : 'bad'}" title="${esc(FLAG_LABEL[f] || f)}">${esc(short ? '' : FLAG_LABEL[f] || f)}</span>`).join(' '));
}
function ageCell(iso) {
  const d = daysBetween(iso, S.meta.today);
  const cls = d > 30 ? 'old' : d > 14 ? 'mid' : '';
  return raw(`<span class="age ${cls}" title="Last activity ${esc(fmtShort(iso))}"><i class="bar" style="width:${Math.min(60, Math.max(2, d))}px"></i>${d <= 1 ? (d ? 'yesterday' : 'today') : d + 'd'}</span>`);
}

const COLS = {
  claim: { label: 'Claim', w: 112, always: true, sort: 'id', cell: r => h`<span class="cell-main">${r.id}</span> ${raw(r.flags.length ? `<i class="dot" style="color:var(--red)" title="${esc(r.flags.map(f => FLAG_LABEL[f] || f).join(', '))}"></i>` : '')}`, text: r => r.id },
  customer: { label: 'Customer', sort: 'customerName', cell: r => h`<span class="cell-main">${r.customerName}</span> <span class="cell-sub">${r.town}</span>`, text: r => r.customerName },
  insured: { label: 'Insured', sort: 'insured', cell: r => h`<span class="badge">${product(r.product)}</span> <span class="ellip">${r.insured || r.last4}</span>`, text: r => `${product(r.product)}: ${r.insured || r.last4}` },
  loss: { label: 'Loss', sort: 'lossDate', cell: r => h`<span class="ellip" title="${loss(r.loss)}">${loss(r.loss)}</span> <span class="cell-sub">${fmtShort(r.lossDate)}</span>`, text: r => `${loss(r.loss)}, ${r.lossDate}` },
  status: { label: 'Status', w: 136, sort: 'status', cell: r => h`${badge(r.status)} ${raw(r.waitingCount ? `<span class="badge waiting" title="${money(r.waitingCents)} waiting for a second signature">to sign</span>` : '')}`, text: r => STATUS_LABEL[r.status] + (r.waitingCount ? ' (payment to sign)' : '') },
  adjuster: { label: 'Adjuster', w: 170, sort: 'adjusterName', cell: r => who(r.adjusterId, r.adjusterName, r.adjusterLeft), text: r => r.adjusterName || '' },
  lastActivity: { label: 'Last activity', w: 124, sort: 'lastActivity', cell: r => ageCell(r.lastActivity), text: r => r.lastActivity },
  reported: { label: 'Reported', w: 96, sort: 'reported', cell: r => fmtShort(r.reported), text: r => r.reported },
  notes: { label: 'Notes', w: 64, sort: 'noteCount', num: true, cell: r => r.noteCount || '', text: r => r.noteCount },
  reserve: { label: 'Set aside', w: 110, sort: 'reserveCents', num: true, money: true, cell: r => r.status === 'closed' && r.reserveCents ? h`<span class="badge bad">${money(r.reserveCents)}</span>` : money(r.reserveCents), text: r => money(r.reserveCents) },
  paid: { label: 'Paid', w: 110, sort: 'paidCents', num: true, money: true, cell: r => r.paidCents ? money(r.paidCents) : raw('<span class="muted">—</span>'), text: r => money(r.paidCents) },
  available: { label: 'Still available', w: 116, num: true, money: true, cell: r => r.covered ? money(Math.max(0, r.limitCents - r.paidCents)) : raw('<span class="muted">—</span>'), text: r => r.covered ? money(Math.max(0, r.limitCents - r.paidCents)) : '' },
  office: { label: 'Office', w: 104, sort: 'office', cell: r => r.office, text: r => r.office },
};
const DEFAULT_COLS = {
  INTAKE: ['claim', 'customer', 'insured', 'loss', 'status', 'adjuster', 'lastActivity', 'reported', 'notes'],
  other: ['claim', 'customer', 'insured', 'loss', 'status', 'adjuster', 'lastActivity', 'reserve', 'paid'],
};
export function columns() {
  if (!L.cols) {
    const saved = STORE.get('cols:' + S.user.role, null);
    L.cols = (Array.isArray(saved) && saved.length ? saved : DEFAULT_COLS[isIntake() ? 'INTAKE' : 'other']).filter(k => COLS[k] && !(isIntake() && COLS[k].money));
  }
  return L.cols;
}

export function defaultView() {
  const v = { sort: isIntake() || S.user.role === 'AUDITOR' ? 'reported' : 'lastActivity', dir: isIntake() || S.user.role === 'AUDITOR' ? 'desc' : 'asc' };
  if (!isIntake() && S.user.role !== 'AUDITOR') v.status = 'open';
  return v;
}
export function builtinViews() {
  const v = [{ name: 'Everything', view: {} }, { name: 'Not closed', view: { status: 'open' } }, { name: 'New', view: { status: 'new' } },
    { name: 'Overdue', view: { special: 'overdue' } }, { name: 'Unassigned', view: { adjuster: 'unassigned' } }, { name: 'Not covered', view: { special: 'uncovered' } }];
  if (!isIntake()) v.push({ name: 'Waiting for a signature', view: { special: 'waiting' } }, { name: 'Needs a look', view: { special: 'issues' } });
  v.push({ name: 'Closed', view: { status: 'closed' } });
  return v.concat(STORE.get('views', []).map((x, i) => ({ name: x.name, view: x.view, saved: true, i })));
}
const AGE = { '0-30': [0, 30], '31-60': [31, 60], '61-90': [61, 90], '91-180': [91, 180], '181-': [181, 1e9] };

export function applyView(view, all) {
  const terms = (view.q || '').toLowerCase().split(/\s+/).filter(Boolean);
  const special = view.special || null;
  const role = S.user.role, mine = S.user.login;
  return all.filter(r => {
    for (const t of terms) if (!r.search.includes(t)) return false;
    if (view.status === 'open' ? r.status === 'closed' : view.status && r.status !== view.status) return false;
    if (view.adjuster === 'me' ? r.adjusterId !== mine : view.adjuster === 'unassigned' ? !!r.adjusterId : view.adjuster && r.adjusterId !== view.adjuster) return false;
    if (view.office && r.office !== view.office) return false;
    if (view.product && r.product !== view.product) return false;
    if (view.loss && r.loss !== view.loss) return false;
    if (view.customer && r.customerId !== view.customer) return false;
    if (view.policy && r.policyId !== view.policy) return false;
    if (view.flag && !r.flags.includes(view.flag)) return false;
    if (view.age) { const d = daysBetween(r.reported, S.meta.today); if (r.status === 'closed' || d < AGE[view.age][0] || d > AGE[view.age][1]) return false; }
    if (special === 'overdue' && (r.status === 'closed' || r.lastActivity >= S.meta.cutoff30)) return false;
    if (special === 'uncovered' && r.covered) return false;
    if (special === 'waiting' && !r.waitingCount) return false;
    if (special === 'issues' && !r.flags.length) return false;
    return true;
  });
}
export function sortRows(rows, view) {
  const col = COLS[view.sort] || COLS.lastActivity, k = col.sort, dir = view.dir === 'desc' ? -1 : 1;
  const sv = r => k === 'status' ? STATUS_ORDER.indexOf(r.status) : r[k] == null ? -Infinity : typeof r[k] === 'string' ? r[k].toLowerCase() : r[k];
  return rows.sort((a, b) => { const x = sv(a), y = sv(b); return (x < y ? -1 : x > y ? 1 : 0) * dir || (a.id < b.id ? -1 : 1); });
}

export function summarize(rows) {
  const t = { n: rows.length, reserveCents: 0, paidCents: 0, waitingCents: 0 };
  for (const r of rows) { t.reserveCents += r.reserveCents || 0; t.paidCents += r.paidCents || 0; t.waitingCents += r.waitingCents || 0; }
  return t;
}

function menu(label, items, { right = false, head = null } = {}) {
  return h`<div class="dd ${right ? 'right-align' : ''}"><button type="button" class="btn sm dd-btn">${label} <span class="muted">▾</span></button>
    <div class="menu">${raw(head || '')}${raw(items.map(i => i === '-' ? '<div class="msep"></div>' : i.head ? `<div class="mhead">${esc(i.head)}</div>` : `<div class="mi ${i.on ? 'on' : ''}" data-act="${esc(i.act)}" ${i.v != null ? raw(`data-v="${esc(i.v)}"`) : ''}>${i.html ? i.html : esc(i.label)}${i.count != null ? raw(`<span class="count">${esc(i.count)}</span>`) : ''}</div>`).join(''))}</div></div>`;
}

export function renderList(root, view) {
  L.view = { ...defaultView(), ...view };
  L.root = root;
  if (L.sel >= 0 && L.multi.size) L.multi = new Set();
  root.innerHTML = h`<div class="page list-page">
    <div class="page-head"><div><h1>Claims</h1><div class="sub" id="l-sub"></div></div>
      <div class="actions">${raw(!isIntake() && S.user.role !== 'AUDITOR' ? `<button class="btn primary" data-act="new-claim">+ New claim</button>` : '')}</div></div>
    <div class="ctr" id="l-ctr"></div>
    <div class="tablewrap"><div class="vtable" id="l-scroll"><table class="grid" id="l-table"></table></div>
      <div class="tfoot" id="l-foot"></div></div>
  </div>`;
  draw();
  const sc = qs('#l-scroll');
  sc.addEventListener('scroll', () => { if (draw.raf) return; draw.raf = requestAnimationFrame(() => { draw.raf = 0; drawRows(); }); });
  root.addEventListener('click', onListClick);
}

function draw() {
  const view = L.view;
  L.rows = sortRows(applyView(view, S.rows), view);
  if (L.sel >= L.rows.length) L.sel = L.rows.length ? L.rows.length - 1 : -1;
  drawCtr(); drawTable(); drawRows(); drawFoot();
}

function activeFilters() {
  const v = L.view, out = [];
  const add = (label, clear) => out.push({ label, clear });
  if (v.q) add(`Search: ${v.q}`, { q: null });
  if (v.status) add(v.status === 'open' ? 'Not closed' : STATUS_LABEL[v.status], { status: null });
  if (v.adjuster) add(v.adjuster === 'me' ? 'My claims' : v.adjuster === 'unassigned' ? 'Unassigned' : personName(v.adjuster), { adjuster: null });
  if (v.office) add(v.office, { office: null });
  if (v.product) add(product(v.product), { product: null });
  if (v.loss) add(loss(v.loss), { loss: null });
  if (v.customer) add('This customer', { customer: null });
  if (v.policy) add('This policy', { policy: null });
  if (v.flag) add(FLAG_LABEL[v.flag] || v.flag, { flag: null });
  if (v.age) add(`Reported ${v.age} days ago`, { age: null });
  if (v.special) add({ overdue: 'Overdue', uncovered: 'Not covered', waiting: 'Waiting for a signature', issues: 'Needs a look' }[v.special], { special: null });
  return out;
}

function drawCtr() {
  const v = L.view, el = qs('#l-ctr'); if (!el) return;
  const counts = k => { const m = {}; for (const r of S.rows) { const x = r[k]; m[x] = (m[x] || 0) + 1; } return m; };
  const st = counts('status'), adj = {};
  for (const r of S.rows) { const k = r.adjusterId || 'unassigned'; adj[k] = (adj[k] || 0) + 1; }
  const off = counts('office'), prod = counts('product'), ls = counts('loss');
  const isAll = (x, y) => x === y;
  const views = builtinViews();
  const savedMatch = views.findIndex(b => viewToQuery({ ...defaultView(), ...b.view }) === viewToQuery(v));
  el.innerHTML = h`
    ${menu(savedMatch >= 0 ? views[savedMatch].name : 'View', views.map(b => ({ label: b.name, act: 'view', v: String(views.indexOf(b)), on: views.indexOf(b) === savedMatch, html: esc(b.name) + (b.saved ? raw('<span class="count">saved</span>') : '') })).concat(['-', { label: 'Save this view…', act: 'save-view' }]))}
    ${menu(v.status ? (v.status === 'open' ? 'Not closed' : STATUS_LABEL[v.status]) : 'Status', [{ label: 'Any status', act: 'set', v: 'status:', on: !v.status }, { label: 'Not closed', act: 'set', v: 'status:open', on: v.status === 'open' }, ...STATUS_ORDER.map(s => ({ label: STATUS_LABEL[s], act: 'set', v: 'status:' + s, on: isAll(v.status, s), count: st[s] || 0 }))])}
    ${menu(v.adjuster ? (v.adjuster === 'me' ? 'My claims' : v.adjuster === 'unassigned' ? 'Unassigned' : personName(v.adjuster)) : 'Adjuster', [{ label: 'Anybody', act: 'set', v: 'adjuster:', on: !v.adjuster }, { label: 'Unassigned', act: 'set', v: 'adjuster:unassigned', on: isAll(v.adjuster, 'unassigned'), count: adj.unassigned || 0 },
      ...S.meta.people.filter(p => p.role === 'ADJUSTER' || p.role === 'SUPERVISOR').map(p => ({ label: p.name + (p.left ? ' (left)' : p.team !== S.user.team ? ` (${p.team})` : ''), act: 'set', v: 'adjuster:' + p.login, on: isAll(v.adjuster, p.login), count: adj[p.login] || 0 }))], { head: 'Adjuster' })}
    ${menu(v.office || 'Office', [{ label: 'Any office', act: 'set', v: 'office:', on: !v.office }, ...S.meta.offices.map(o => ({ label: o, act: 'set', v: 'office:' + o, on: isAll(v.office, o), count: off[o] || 0 }))])}
    ${menu(v.product ? product(v.product) : 'Policy', [{ label: 'Any policy', act: 'set', v: 'product:', on: !v.product }, ...Object.keys(S.meta.products).map(p => ({ label: product(p), act: 'set', v: 'product:' + p, on: isAll(v.product, p), count: prod[p] || 0 })), '-', ...Object.keys(S.meta.losses).map(l => ({ label: loss(l), act: 'set', v: 'loss:' + l, on: isAll(v.loss, l), count: ls[l] || 0 }))], { head: 'Kind of policy or loss' })}
    ${menu('Columns', Object.values(COLS).filter(c => !(isIntake() && c.money)).map(c => ({ label: c.label, act: 'col', v: c.sort || c.key, html: raw(`<span class="check ${columns().includes(c.key) ? 'on' : ''}">${columns().includes(c.key) ? '✓' : ''}</span>`) + esc(c.label) })), { right: true })}
    <button class="btn sm" data-act="export" title="Download exactly the rows on screen">Export CSV</button>
    <div class="grow"></div>
    <div class="chips" id="l-active">${raw(activeFilters().map(f => `<span class="chip on" data-act="clear" data-v='${esc(JSON.stringify(f.clear))}'>${esc(f.label)} <svg viewBox="0 0 24 24"><path d="M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19l5.6-5.6 5.6 5.6 1.4-1.4-5.6-5.6z"/></svg></span>`).join(''))}
      ${raw(activeFilters().length ? `<span class="chip" data-act="clear-all">Clear</span>` : '')}</div>`;
}

function drawTable() {
  const cols = columns().map(k => COLS[k]);
  const v = L.view;
  qs('#l-table').innerHTML = h`<colgroup>${raw('<col style="width:34px">')}${raw(cols.map(c => c.w ? `<col style="width:${c.w}px">` : '<col>').join(''))}</colgroup>
    <thead><tr><th><input type="checkbox" class="check" id="l-all" aria-label="Select every row on screen" ${L.multi.size && L.multi.size === L.rows.length ? 'checked' : ''}></th>
      ${raw(cols.map(c => { const on = (COLS[v.sort] || {}).sort === c.sort; return `<th class="sortable ${c.num ? 'num' : ''} ${on ? 'sorted' : ''}" data-sort="${esc(c.sort)}">${esc(c.label)}${on ? raw(`<span class="arrow">${v.dir === 'desc' ? '▾' : '▴'}</span>`) : ''}</th>`; }).join(''))}</tr></thead>
    <tbody id="l-body"></tbody>`;
  qs('#l-sub').textContent = `${L.rows.length.toLocaleString()} of ${S.rows.length.toLocaleString()} claims`;
}

function drawRows() {
  const sc = qs('#l-scroll'), body = qs('#l-body'); if (!sc || !body) return;
  const cols = columns().map(k => COLS[k]);
  const top = Math.max(0, Math.floor(sc.scrollTop / RH) - 8);
  const n = Math.min(L.rows.length - top, Math.ceil(sc.clientHeight / RH) + 16);
  const html = [];
  if (top) html.push(`<tr style="height:${top * RH}px"><td colspan="${cols.length + 1}"></td></tr>`);
  for (let i = top; i < top + Math.max(n, 0); i++) {
    const r = L.rows[i];
    html.push(`<tr data-i="${i}" class="${i === L.sel ? 'sel' : ''} ${r.flags.length ? 'flag' : ''} ${L.multi.has(r.id) ? 'multi' : ''}" aria-selected="${i === L.sel}"><td><input type="checkbox" class="check" ${L.multi.has(r.id) ? 'checked' : ''}></td>${cols.map(c => `<td class="${c.num ? 'num' : ''} ${c.money ? 'num' : ''}" title="${esc(c.text(r))}">${c.cell(r)}</td>`).join('')}</tr>`);
  }
  const rest = L.rows.length - top - Math.max(n, 0);
  if (rest > 0) html.push(`<tr style="height:${rest * RH}px"><td colspan="${cols.length + 1}"></td></tr>`);
  body.innerHTML = html.join('');
}

function drawFoot() {
  const el = qs('#l-foot'); if (!el) return;
  const t = summarize(L.rows);
  el.innerHTML = h`<span class="sum">${t.n.toLocaleString()} claim${t.n === 1 ? '' : 's'}</span>
    ${isIntake() ? raw('') : h`<span>set aside <b class="num">${money(t.reserveCents)}</b></span><span>paid <b class="num">${money(t.paidCents)}</b></span><span>waiting <b class="num">${money(t.waitingCents)}</b></span>`}
    <span class="muted">Sums cover exactly the rows on screen.</span>
    ${L.multi.size ? raw('') : h`<span style="margin-left:auto" class="muted">↑↓ move · Enter open · x select · ? help</span>`}
    ${raw(L.multi.size ? `<div class="bulkbar"><b>${L.multi.size} selected</b>
      <button class="btn sm" data-act="bulk" data-v="assign">Give to…</button>
      <button class="btn sm" data-act="bulk" data-v="status">Set status…</button>
      ${isIntake() ? '' : '<button class="btn sm" data-act="bulk" data-v="reserve">Set aside…</button>'}
      <button class="btn sm" data-act="bulk-export">Export these</button>
      <button class="btn sm ghost" data-act="bulk-clear" style="margin-left:auto">Clear</button></div>` : '')}`;
}

export function ensureVisible() {
  const sc = qs('#l-scroll'); if (!sc) return;
  const tr = sc.querySelector(`tr[data-i="${L.sel}"]`);
  if (tr) { tr.scrollIntoView({ block: 'nearest' }); return; }
  sc.scrollTop = L.sel * RH - sc.clientHeight / 2;
}
function moveSel(d) {
  if (!L.rows.length) return;
  L.sel = Math.max(0, Math.min(L.rows.length - 1, L.sel + d));
  const sc = qs('#l-scroll');
  sc.querySelectorAll('tr.sel').forEach(t => t.classList.remove('sel'));
  drawRows(); ensureVisible();
}

export function setView(patch) {
  const v = { ...L.view, ...patch };
  for (const k of Object.keys(v)) if (v[k] === null || v[k] === undefined || v[k] === '') delete v[k];
  L.view = { ...defaultView(), ...v };
  L.sel = -1;
  go('/claims?' + viewToQuery(L.view), { replace: true });
  draw();
}

export function exportCsv(rows = L.rows) {
  const cols = columns().map(k => COLS[k]);
  const name = `harbor-pine-claims-${S.meta.today}.csv`;
  downloadCsv(name, cols.map(c => c.label), rows.map(r => cols.map(c => c.text(r))));
  sound('export');
  toast(`Exported ${rows.length} row${rows.length === 1 ? '' : 's'} to ${name}`);
}

function onListClick(e) {
  const mi = e.target.closest('.dd .menu .mi');
  if (mi) {
    const dd = mi.closest('.dd'); dd.classList.remove('open');
    const act = mi.dataset.act, v = mi.dataset.v;
    if (act === 'view') { const b = builtinViews()[+v]; setView({ ...defaultView(), ...b.view }); sound('click'); }
    else if (act === 'set') { const [k, val] = v.split(':'); setView({ [k]: val || null }); sound('click'); }
    else if (act === 'col') { const k = Object.keys(COLS).find(x => COLS[x].sort === v || x === v); L.cols = columns().includes(k) ? columns().filter(x => x !== k) : columns().concat(k); if (!L.cols.length) L.cols = ['claim']; STORE.set('cols:' + S.user.role, L.cols); drawTable(); drawRows(); }
    return;
  }
  const btn = e.target.closest('.dd-btn');
  if (btn) { const dd = btn.closest('.dd'); const open = dd.classList.contains('open'); document.querySelectorAll('.dd.open').forEach(x => x.classList.remove('open')); if (!open) dd.classList.add('open'); e.stopPropagation(); return; }
  if (e.target.closest('.dd')) return;
  document.querySelectorAll('.dd.open').forEach(x => x.classList.remove('open'));
  const act = e.target.closest('[data-act]');
  if (act) {
    const a = act.dataset.act;
    if (a === 'export') return exportCsv();
    if (a === 'clear') return setView({ ...JSON.parse(act.dataset.v) });
    if (a === 'clear-all') return setView({ q: null, status: null, adjuster: null, office: null, product: null, loss: null, special: null, flag: null, age: null, customer: null, policy: null });
    if (a === 'save-view') {
      const name = prompt('Name this view', 'My view');
      if (!name) return;
      const saved = STORE.get('views', []); saved.push({ name, view: L.view }); STORE.set('views', saved);
      drawCtr(); toast(`Saved "${name}". Find it under View.`);
      return;
    }
    if (a === 'del-view') { const saved = STORE.get('views', []); saved.splice(+act.dataset.v, 1); STORE.set('views', saved); drawCtr(); return; }
    if (a === 'bulk') return bulk(act.dataset.v);
    if (a === 'bulk-clear') { L.multi = new Set(); drawRows(); drawFoot(); return; }
    if (a === 'bulk-export') return exportCsv(L.rows.filter(r => L.multi.has(r.id)));
    if (a === 'new-claim') return window.dispatchEvent(new CustomEvent('hp:new-claim'));
  }
  const th = e.target.closest('th.sortable');
  if (th) { const k = th.dataset.sort; setView(L.view.sort === k ? { dir: L.view.dir === 'asc' ? 'desc' : 'asc' } : { sort: k, dir: k === 'lastActivity' || k === 'reported' ? 'desc' : 'asc' }); sound('click'); return; }
  if (e.target.id === 'l-all') { L.multi = e.target.checked ? new Set(L.rows.map(r => r.id)) : new Set(); drawRows(); drawFoot(); return; }
  const tr = e.target.closest('tr[data-i]');
  if (tr) {
    const i = +tr.dataset.i, r = L.rows[i];
    if (e.target.matches('input.check')) { if (L.multi.has(r.id)) L.multi.delete(r.id); else L.multi.add(r.id); drawRows(); drawFoot(); return; }
    if (e.target.closest('a')) return;
    L.sel = i; drawRows();
    if (e.detail === 2) { go('/claims/' + r.id); sound('open'); }
  }
}

function bulk(action) {
  const n = L.multi.size, ids = [...L.multi];
  if (!n) return;
  const one = n === 1 ? 'this claim' : `these ${n} claims`;
  if (action === 'assign') {
    const opts = S.meta.people.filter(p => !p.left && (p.role === 'ADJUSTER' || p.role === 'SUPERVISOR') && (S.user.role !== 'SUPERVISOR' || p.team === S.user.team));
    formModal({
      title: `Give ${one} to`, intro: 'Claims stay with their own office, so only people who can take them are listed.',
      fields: [{ key: 'login', label: 'Adjuster', options: opts.map(p => ({ value: p.login, label: `${p.name} (${ROLE_SHORT[p.role]}, ${p.team})` })) }],
      okLabel: 'Give',
      submit: async v => { closeModal(); return runBulk(ids, 'assign', v.login); },
    });
  } else if (action === 'status') {
    formModal({
      title: `Set the status of ${one}`,
      fields: [{ key: 'status', label: 'Status', options: STATUS_ORDER.map(s => ({ value: s, label: STATUS_LABEL[s] })), value: 'open' },
        { key: 'note', label: 'This also puts today on the claim as its last activity, and each claim gets a line in its history.', type: 'textarea', show: false }],
      okLabel: 'Set status',
      submit: async v => { closeModal(); return runBulk(ids, 'status', v.status); },
    });
  } else {
    formModal({
      title: `Set aside the same amount on ${one}`, intro: 'Use 0 to clear. Each claim gets its own line in its history.',
      fields: [{ key: 'amount', label: 'Amount to set aside ($)', type: 'number', min: 0, step: '0.01', value: '0' }],
      okLabel: 'Set aside',
      submit: async v => { const c = dollarsToCents(v.amount); if (!Number.isInteger(c) || c < 0) throw new Error('Enter an amount in dollars, or 0.'); closeModal(); return runBulk(ids, 'reserve', c); },
    });
  }
}
const ROLE_SHORT = { ADJUSTER: 'adjuster', SUPERVISOR: 'supervisor' };
async function runBulk(ids, action, value) {
  const out = await api('POST', '/api/claims/bulk', { ids, action, value });
  L.multi = new Set();
  await window.hp.refresh();
  const n = out.ok.length, f = out.failed;
  if (f.length) toast(`${n} updated. ${f.length} could not be: ${f.slice(0, 3).map(x => `${x.id}: ${x.error}`).join('; ')}${f.length > 3 ? '…' : ''}`, 'warn');
  else toast(`${n} claim${n === 1 ? '' : 's'} updated.`);
  sound(n ? 'ok' : 'bad');
}

export function listKeys(e) {
  const inSearch = e.target instanceof Element && e.target.matches('input, textarea');
  if (e.key === 'ArrowDown') { e.preventDefault(); moveSel(1); if (inSearch) e.target.blur(); return true; }
  if (e.key === 'ArrowUp') { e.preventDefault(); moveSel(-1); if (inSearch) e.target.blur(); return true; }
  // From the search box, the arrow keys and Enter go down into the rows.
  if (inSearch) { if (e.key === 'Enter') { moveSel(1); e.target.blur(); go('/claims/' + L.rows[L.sel].id); return true; } return false; }
  if (e.key === 'Enter' && L.sel >= 0) { go('/claims/' + L.rows[L.sel].id); return true; }
  if (e.key === 'x' && L.sel >= 0) { const id = L.rows[L.sel].id; if (L.multi.has(id)) L.multi.delete(id); else L.multi.add(id); drawRows(); drawFoot(); return true; }
  if (e.key === 'Escape' && L.multi.size) { L.multi = new Set(); drawRows(); drawFoot(); return true; }
  if (e.key === 'e') { exportCsv(); return true; }
  return false;
}
function qs(s) { return document.querySelector(s); }
