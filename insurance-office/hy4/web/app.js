import { runFilm } from './film.js';
import { Sound } from './audio.js';

const $ = id => document.getElementById(id);
const h = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (c, sign = true) => c == null ? '—' : (sign ? '$' : '') + (c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const shortMoney = c => c == null ? '—' : '$' + Math.round(c / 100).toLocaleString('en-US');
const date = d => d ? String(d).slice(0, 10) : '—';
const initials = n => (n || '?').split(/\s+/).map(x => x[0]).slice(0, 2).join('').toUpperCase();
const pill = (t, cls = '') => `<span class="pill ${cls || t}">${h(t)}</span>`;

const S = {
  boot: null, me: null, view: 'morning', params: {}, film: new URLSearchParams(location.search).get('film') === '1',
  list: { q: '', status: '', office: '', adjuster: '', product: '', covered: '', flag: '', overdue: 0, waiting: 0, unassigned: 0, drill: '', sort: 'claim', dir: 'asc', limit: 200 },
  rows: [], total: 0, sel: new Set(), cursor: -1, detail: null, versions: {}, tab: 'all',
  views: [], sound: new Sound(), sse: null, filmStep: 0, filmTotal: 1,
};

async function api(path, opts = {}) {
  const r = await fetch(path, { credentials: 'same-origin', ...opts, headers: { 'content-type': 'application/json', ...(opts.headers || {}) } });
  let data;
  try { data = await r.json(); } catch { data = {}; }
  if (!r.ok) { const e = new Error(data.error || `Request failed (${r.status})`); e.status = r.status; throw e; }
  return data;
}
const post = (path, body) => api(path, { method: 'POST', body: JSON.stringify(body || {}) });
const patch = (path, body) => api(path, { method: 'PATCH', body: JSON.stringify(body || {}) });

function toast(msg, bad = false) {
  const t = $('toast'); t.textContent = msg; t.className = 'toast' + (bad ? ' bad' : '');
  clearTimeout(t._t); t._t = setTimeout(() => t.classList.add('hidden'), 3200);
}
function banner(msg) {
  const b = $('banner'); b.innerHTML = msg; b.classList.remove('hidden');
  clearTimeout(b._t); b._t = setTimeout(() => b.classList.add('hidden'), 7000);
}
function status(t) { $('status-left').textContent = t; }
function crumb(title, sub) { $('crumb').textContent = title; $('top-sub').textContent = sub || ''; }

const NAV = {
  INTAKE: [['morning', 'Morning', '☀'], ['claims', 'Claims', '▤'], ['intake', 'Open a claim', '＋']],
  ADJUSTER: [['morning', 'Morning', '☀'], ['claims', 'Claims', '▤']],
  SUPERVISOR: [['morning', 'Morning', '☀'], ['claims', 'Claims', '▤'], ['queue', 'Signatures', '✎'], ['numbers', 'Numbers', '▥']],
  AUDITOR: [['morning', 'Morning', '☀'], ['claims', 'Claims', '▤'], ['numbers', 'Numbers', '▥'], ['health', 'Data health', '◈']],
};
function renderNav(badges = {}) {
  const items = NAV[S.me.role] || [];
  $('nav').innerHTML = `<div class="nav-sep">WORKSPACE</div>` + items.map(([v, label, icon]) =>
    `<button class="nav-item ${S.view === v ? 'active' : ''}" data-go="${v}"><span class="ni">${icon}</span>${label}${badges[v] ? `<span class="nb">${badges[v]}</span>` : ''}</button>`).join('') +
    `<div class="nav-sep">REFERENCE</div><button class="nav-item ${S.view === 'health' ? 'active' : ''}" data-go="health"><span class="ni">◈</span>Data health</button>`;
}
function setMe(me) {
  S.me = me;
  $('side-name').textContent = me.name;
  $('side-role').textContent = `${me.role.toLowerCase()} · ${me.team || 'all offices'}`;
  $('side-avatar').textContent = initials(me.name);
  $('side-asof').textContent = S.boot.asOf;
  $('status-right').textContent = `${me.name} · ${me.role}`;
}

async function go(view, params = {}) {
  if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  S.view = view; S.params = params;
  if (view === 'claims' && params) Object.assign(S.list, params);
  renderNav();
  S.sound.tick();
  await render();
}
async function render() {
  const v = $('view'); v.scrollTop = 0;
  try {
    if (S.view === 'morning') await renderMorning(v);
    else if (S.view === 'claims') await renderList(v);
    else if (S.view === 'detail') await renderDetail(v);
    else if (S.view === 'numbers') await renderNumbers(v);
    else if (S.view === 'queue') await renderQueue(v);
    else if (S.view === 'health') await renderHealth(v);
    else if (S.view === 'intake') await renderIntake(v);
  } catch (e) {
    v.innerHTML = `<div class="card"><div class="card-body"><h2>Could not load this view</h2><p class="muted">${h(e.message)}</p><button class="btn" data-go="morning">Back to morning</button></div></div>`;
  }
}

/* ---------------- Morning ---------------- */
function urgentWhy(r) {
  if (!r.covered) return 'NOT COVERED';
  if (r.idle > 60) return `NOTHING DONE IN ${r.idle} DAYS`;
  if (r.waiting) return 'WAITING FOR A SIGNATURE';
  if (r.idle > 30) return `OVERDUE · ${r.idle} DAYS IDLE`;
  if (r.status === 'new') return 'NEW CLAIM';
  return 'LARGE RESERVE';
}
async function renderMorning(v) {
  crumb('Morning', 'What to do first, before the phone starts');
  const d = await api('/api/morning');
  const m = S.me, name = m.name.split(' ')[0];
  S.morning = d;
  const stats = [
    ['Open claims', d.counts.open, 'not closed', 'drill=all', ''],
    ['Overdue', d.counts.overdue, 'idle more than 30 days', 'overdue=1', 'hot'],
    ['Waiting', d.counts.waiting, 'a second signature is due', 'waiting=1', 'warm'],
    ['No owner', d.counts.unassigned, 'in the office pool', 'unassigned=1', ''],
    ['Not covered', d.counts.uncovered, 'rules say no', 'flag=uncovered', 'warm'],
  ];
  const top = d.urgent.slice(0, 3);
  let html = `<div class="greet"><div><div class="eyebrow">${h(m.role)} · ${h(m.team || 'all offices')}</div>
    <h1>Good morning, ${h(name)}.</h1>
    <p>${m.role === 'ADJUSTER' ? 'These are the three that cannot wait.' : m.role === 'SUPERVISOR' ? 'Your team, the work that needs a signature, and who is carrying it.' : m.role === 'INTAKE' ? 'Claims waiting for a customer, a policy and an owner.' : 'Everything the desk can see, read only.'}</p></div>
    <div class="when">MORNING OF<br><b>${d.asOf}</b></div></div>
  <div class="stat-row">${stats.map(([l, val, sub, params, cls]) => `<div class="stat ${cls}" data-list="${h(params)}"><div class="lbl">${l}</div><div class="val">${val}</div><div class="sub">${sub}</div></div>`).join('')}</div>`;
  if (top.length) html += `<div class="sec-title"><h2>Start here</h2><span>the three that cannot wait · sorted by what will hurt first</span></div>
    <div class="urgent-grid">${top.map((r, i) => `<div class="urgent" data-claim="${r.claim}">
      <div class="why">${i + 1}. ${urgentWhy(r)}</div>
      <div class="uc"><b>${h(r.customer)}</b><span>${r.claim}</span></div>
      <div class="um"><span>${r.product}</span><span>${r.loss}</span><span>${r.status.toUpperCase()}</span><span>reserve ${shortMoney(r.reserveCents)}</span></div>
      <div class="uf">${h(r.customer)} · ${r.office} · last activity ${r.last_activity}</div></div>`).join('')}</div>`;
  html += `<div class="two-col" style="margin-top:18px"><div class="card"><div class="card-head"><div><div class="eyebrow">TODAY</div><h2>Work in front of you</h2></div><button class="btn ghost small" data-list="drill=all">Open the list ↗</button></div>
    <div class="tbl-wrap" style="border:0;border-radius:0"><table><thead><tr><th>Claim</th><th>Customer</th><th>Status</th><th>Why</th><th class="r">Idle</th><th class="r">Reserve</th></tr></thead><tbody>
    ${d.urgent.slice(0, 8).map(r => `<tr data-claim="${r.claim}" style="cursor:pointer"><td class="cell-link">${r.claim}</td><td>${h(r.customer)}</td><td>${pill(r.status)}</td><td class="muted">${h(urgentWhy(r).toLowerCase())}</td><td class="r">${r.idle}d</td><td class="r">${shortMoney(r.reserveCents)}</td></tr>`).join('')}
    </tbody></table></div></div>
    <div class="card"><div class="card-head"><div><div class="eyebrow">${m.role === 'SUPERVISOR' ? 'YOUR TEAM' : 'TEAM LOAD'}</div><h2>${m.role === 'SUPERVISOR' ? 'Who is carrying the work' : 'Who holds the claims'}</h2></div></div><div class="card-body">
    ${d.workload.length ? d.workload.map(w => `<div class="wl-row"><span>${h(w.adjuster)}</span><b class="num">${w.open}</b><div class="bar"><i class="${w.open > 60 ? 'bad' : w.open > 40 ? 'warn' : ''}" style="width:${Math.min(100, w.open / 70 * 100)}%"></i></div></div>`).join('') : '<p class="muted">Open a claim from the list to see it here.</p>'}
    ${m.role === 'SUPERVISOR' && d.queue.length ? `<div class="hr"></div><div class="eyebrow">SECOND SIGNATURES</div><div style="margin-top:8px">${d.queue.slice(0, 4).map(q => `<div class="wl-row" style="grid-template-columns:1fr 90px"><span>${q.payment} · ${q.claim}</span><b class="num">${shortMoney(q.amountCents)}</b></div>`).join('')}</div><button class="btn small" data-go="queue" style="margin-top:10px">Open signature queue</button>` : ''}
    </div></div></div>`;
  v.innerHTML = html;
  status(`Morning of ${d.asOf} · ${d.counts.open} open claims in view`);
}

/* ---------------- List ---------------- */
const COLS = [
  ['claim', 'Claim'], ['customer', 'Customer'], ['last4', 'Policy · last 4'], ['loss', 'Loss'], ['status', 'Status'],
  ['adjuster', 'Adjuster'], ['reserveCents', 'Reserve'], ['paidCents', 'Paid'], ['ageDays', 'Age'], ['lastActivity', 'Last activity'], ['overdue', 'Flag'],
];
function listParams(extra = {}) {
  const l = S.list, p = new URLSearchParams();
  for (const k of ['q', 'status', 'office', 'adjuster', 'product', 'covered', 'flag', 'drill', 'sort', 'dir', 'limit']) if (l[k] !== '' && l[k] != null) p.set(k, l[k]);
  for (const k of ['overdue', 'waiting', 'unassigned']) if (l[k]) p.set(k, '1');
  for (const [k, v] of Object.entries(extra)) p.set(k, v);
  return p.toString();
}
function filterBar() {
  const l = S.list, opts = S.boot.people;
  const sel = (key, label, items, val) => `<label class="filter-chip ${l[key] ? 'on' : ''}">${label}<select data-filter="${key}"><option value="">All</option>${items.map(([v, t]) => `<option value="${h(v)}" ${String(l[key]) === String(v) ? 'selected' : ''}>${h(t)}</option>`).join('')}</select></label>`;
  const adj = opts.filter(p => p.role === 'ADJUSTER').map(p => [p.login, p.name + (p.leftDate ? ' (left)' : '')]);
  return `<div class="filters">
    ${sel('status', 'Status', [['new', 'New'], ['open', 'Open'], ['decided', 'Decided'], ['closed', 'Closed']], l.status)}
    ${sel('office', 'Office', ['North Shore', 'South Shore', 'Harbor'].map(x => [x, x]), l.office)}
    ${sel('adjuster', 'Adjuster', adj, l.adjuster)}
    ${sel('product', 'Product', [['HOME', 'Home'], ['CAR', 'Car'], ['BOAT', 'Boat']], l.product)}
    ${sel('covered', 'Coverage', [['1', 'Covered'], ['0', 'Not covered']], l.covered)}
    ${sel('flag', 'Issue', [['uncovered', 'Uncovered'], ['over_limit', 'Over limit'], ['reassigned', 'Reassigned'], ['legacy_uncovered_payment', 'Legacy payment']], l.flag)}
    <button class="filter-chip ${l.overdue ? 'on' : ''}" data-toggle="overdue">Overdue</button>
    <button class="filter-chip ${l.waiting ? 'on' : ''}" data-toggle="waiting">Waiting signature</button>
    <button class="filter-chip ${l.unassigned ? 'on' : ''}" data-toggle="unassigned">No owner</button>
    <button class="btn ghost small" data-clear="1">Clear</button>
    <span class="grow"></span><span class="faint" style="font-size:11px">Filters can be saved · keyboard: / j k x ↵ e</span>
  </div>`;
}
function rowHTML(r, i) {
  const flags = JSON.parse(r.flags || '[]');
  return `<tr data-row="${i}" data-claim="${r.claim}" class="${S.sel.has(r.claim) ? 'sel' : ''} ${S.cursor === i ? 'active-row' : ''}">
    <td><input type="checkbox" data-check="${r.claim}" ${S.sel.has(r.claim) ? 'checked' : ''} style="accent-color:#146c63"></td>
    <td class="cell-link">${r.claim}</td><td>${h(r.customer)}</td><td class="num">${r.last4}</td>
    <td><span class="tag">${r.loss}</span> <span class="faint">${r.product}</span></td><td>${pill(r.status)}</td>
    <td class="${r.adjuster ? '' : 'faint'}">${h(r.adjuster || 'pool')}</td>
    <td class="r">${shortMoney(r.reserveCents)}</td><td class="r">${shortMoney(r.paidCents)}</td>
    <td class="r">${r.ageDays}d</td><td class="num faint">${r.lastActivity}</td>
    <td>${r.overdue ? '<span class="pill bad">overdue</span>' : r.waiting ? '<span class="pill waiting">waiting</span>' : !r.covered ? '<span class="pill bad">not covered</span>' : flags.includes('over_limit') ? '<span class="pill waiting">over limit</span>' : ''}</td></tr>`;
}
async function renderList(v) {
  crumb('Claims', 'Search, filter, keep the view, work many rows at once');
  const d = await api('/api/list?' + listParams());
  S.rows = d.rows; S.total = d.total;
  try { S.views = await api('/api/views'); } catch { S.views = []; }
  const l = S.list;
  const sortHead = c => `<th data-sort="${c[0]}">${c[1]}${l.sort === c[0] ? `<span class="ar"> ${l.dir === 'desc' ? '▼' : '▲'}</span>` : ''}</th>`;
  v.innerHTML = `<div class="toolbar">
      <div class="grow" style="font:500 15px Georgia,serif">Claims <span class="num muted" style="font-size:12px">${d.total.toLocaleString()} rows</span></div>
      <input id="list-q" type="text" style="width:300px" placeholder="Half a name, last 4 of a policy, payee, place…" value="${h(l.q)}">
      <select id="saved-sel" style="width:170px"><option value="">Saved views…</option>${S.views.map(x => `<option value="${h(x.params)}">${h(x.name)}</option>`).join('')}</select>
      <button class="btn ghost small" data-save="1">Save view</button>
      <button class="btn ghost small" data-export="1">Export ↧</button>
    </div>${filterBar()}
    ${S.sel.size ? `<div class="bulk"><b>${S.sel.size}</b> selected
      <select id="bulk-action"><option value="assign">Hand to adjuster</option><option value="status">Change status</option></select>
      <span id="bulk-value"></span><button class="btn small" data-bulk="1">Apply</button>
      <button class="btn small ghost" data-clearsel="1">Clear selection</button></div>` : ''}
    <div class="tbl-wrap"><table><thead><tr><th style="width:28px"></th>${COLS.map(sortHead).join('')}</tr></thead>
      <tbody id="list-body">${d.rows.map(rowHTML).join('') || `<tr><td colspan="12" class="empty">No claims match these filters.</td></tr>`}</tbody></table>
      <div class="tbl-foot"><span>Showing ${d.rows.length} of ${d.total.toLocaleString()} · sorted by ${l.sort} ${l.dir}</span>
      <span>${d.rows.length < d.total ? `<button class="btn ghost small" data-more="1">Load more</button>` : 'All matching rows on screen'}</span></div></div>`;
  status(`${d.total} claims match · ${S.sel.size} selected`);
  wireBulkValue();
}
function wireBulkValue() {
  const box = $('bulk-value'); if (!box) return;
  const act = $('bulk-action').value;
  if (act === 'assign') box.innerHTML = `<select id="bulk-val">${S.boot.people.filter(p => p.role === 'ADJUSTER' && !p.leftDate).map(p => `<option value="${p.login}">${h(p.name)} · ${h(p.team)}</option>`).join('')}</select>`;
  else if (act === 'status') box.innerHTML = `<select id="bulk-val"><option value="open">Open</option><option value="decided">Decided</option><option value="closed">Closed</option></select>`;
  else box.innerHTML = `<input id="bulk-val" type="number" placeholder="cents" style="width:110px">`;
}
function exportCSV() {
  const cols = ['claim', ...COLS.slice(1).map(c => c[0])].join(',');
  const url = '/api/export?' + listParams({ cols, limit: 100000 });
  const a = document.createElement('a'); a.href = url; a.download = 'harbor-pine-claims.csv'; document.body.appendChild(a); a.click(); a.remove();
  toast('Export holds the filters, order and columns on screen'); S.sound.chime();
}
function moveCursor(delta) {
  if (S.view !== 'claims') return;
  S.cursor = Math.max(0, Math.min(S.rows.length - 1, S.cursor + delta));
  const body = $('list-body'); if (!body) return;
  [...body.querySelectorAll('tr[data-row]')].forEach((tr, i) => tr.classList.toggle('active-row', i === S.cursor));
  const tr = body.querySelector(`tr[data-row="${S.cursor}"]`);
  if (tr) tr.scrollIntoView({ block: 'nearest' });
}
function refreshRows() {
  const body = $('list-body'); if (!body) return;
  [...body.querySelectorAll('tr[data-row]')].forEach((tr, i) => {
    tr.classList.toggle('sel', S.sel.has(S.rows[i].claim));
    tr.classList.toggle('active-row', i === S.cursor);
    const cb = tr.querySelector('input[data-check]'); if (cb) cb.checked = S.sel.has(S.rows[i].claim);
  });
}

/* ---------------- Detail ---------------- */
function noteText(t) { return h(t).replace(/(\$\d[\d,.]*)/g, '<b>$1</b>'); }
async function loadDetail(id) {
  const d = await api(`/api/claims/${encodeURIComponent(id)}/detail`);
  S.detail = d; S.versions[d.claim.claim] = d.claim.version;
  return d;
}
async function renderDetail(v) {
  const d = await loadDetail(S.params.id);
  const c = d.claim, pol = d.policy, cu = d.customer, codes = d.codes;
  const view = d.viewer, canEdit = view.role !== 'AUDITOR';
  const mine = view.role === 'ADJUSTER' ? c.adjuster === view.login : view.role === 'SUPERVISOR' ? c.office === view.team : false;
  const flags = d.flags;
  crumb(`Claim ${c.claim}`, `${cu.name} · ${pol.policy} · version ${c.version}`);
  const fmtDate = x => x || 'still running';
  const covers = pol.covers.split(/\s+/).map(x => `<span class="tag" title="${h(codes.losses[x] || x)}">${x}</span>`).join(' ');
  const remaining = d.remainingCents;
  const waiting = d.waiting || [];
  const checklist = [
    ['Coverage', c.covered ? 'Loss happened while the policy was active and the kind of loss is covered' : c.coverage_reason, c.covered ? 'done' : 'blocked'],
    ['Deductible', `${money(pol.deductible_cents)} comes off once, before payments`, 'done'],
    ['Reserve', `${money(c.reserve_cents)} set aside`, c.reserve_cents > 0 ? 'done' : 'todo'],
    ['Payments', d.paidCents == null ? 'Payments are not visible to intake' : `${money(d.paidCents)} paid, less recoveries · ${money(Math.max(0, remaining))} left under the limit`, remaining <= 0 ? 'blocked' : 'done'],
    ['Second signature', waiting.length ? `${waiting.length} payment(s) waiting for somebody else to sign` : 'Nothing waiting', waiting.length ? 'todo' : 'done'],
    ['Close', c.status === 'closed' ? 'Finished' : waiting.length ? 'Cannot close while a payment is waiting' : 'Ready to close when the work is done', c.status === 'closed' ? 'done' : waiting.length ? 'blocked' : 'todo'],
  ];
  const payRows = (d.payments || []).map(p => `<tr><td class="num">${p.payment}</td><td>${date(p.date)}</td><td>${h(p.payee)}</td>
    <td class="r" style="${p.amount_cents < 0 ? 'color:#146c63' : ''}">${money(p.amount_cents)}</td><td>${pill(p.status, p.status)}</td>
    <td class="faint">${h(p.entered_by)}</td><td class="faint">${h(p.signed_by || '—')}</td></tr>`).join('');
  const notes = d.notes.map(n => `<div class="note"><div class="nm"><span>${h(n.by_user)} · ${h(n.written)}</span></div><div class="nt">${noteText(n.note)}</div></div>`).join('');
  const hist = d.history.slice(0, 60).map(x => `<div class="tl"><div class="ta">${h(x.at)} · ${h(x.userId)}</div>
    <div class="tc"><b>${h(x.field)}</b>${x.from ? ` <span class="tf">${h(x.from)} → </span>` : ' '}<span class="tf">${h(x.to)}</span></div></div>`).join('');
  const adjOpts = d.people.filter(p => p.role === 'ADJUSTER' && !p.leftDate && p.team === c.office);
  const canPay = canEdit && mine && view.role !== 'INTAKE';
  v.innerHTML = `
  <div class="dt-head"><div><div class="eyebrow">CLAIM · ${h(c.office)} OFFICE</div>
    <h1>${c.claim} ${pill(c.status)} ${c.covered ? pill('covered', 'paid') : pill('not covered', 'bad')}</h1>
    <div class="dt-sub">${h(cu.name)} · ${pol.product} · ${h(codes.losses[c.loss] || c.loss)} · reported ${c.reported} · loss ${c.loss_date} · v${c.version}</div></div>
    <div class="row"><button class="btn ghost small" data-go="claims">← Back to list</button><button class="btn ghost small" data-reload="1">Reload</button></div></div>
  ${flags.length ? `<div class="callout" style="margin-bottom:14px"><b>Data flags:</b> ${flags.map(f => `<span class="tag">${h(f)}</span>`).join(' ')} — see Data health for what was done about each.</div>` : ''}
  <div class="dt-cols">
    <div class="dt-stack">
      <div class="card"><div class="card-head"><div><div class="eyebrow">INTAKE</div><h2>What happened</h2></div><span class="tag">${c.loss}</span></div><div class="card-body">
        <div class="hl">${h(c.what_happened)}</div>
        <div class="hr"></div>
        <dl class="kv"><dt>Kind of loss</dt><dd>${h(codes.losses[c.loss] || c.loss)}</dd>
        <dt>Place</dt><dd>${h(c.place)}</dd><dt>Loss date</dt><dd class="num">${c.loss_date}</dd>
        <dt>Reported</dt><dd class="num">${c.reported}</dd><dt>Closed</dt><dd class="num">${c.closed || '—'}</dd>
        <dt>Estimate</dt><dd class="num">${c.estimate_cents == null ? 'not yet' : money(c.estimate_cents)}</dd>
        <dt>Adjuster</dt><dd>${h(c.adjuster || 'office pool — nobody yet')}</dd></dl></div></div>
      <div class="card"><div class="card-head"><div><div class="eyebrow">CUSTOMER</div><h2>${h(cu.name)}</h2></div><span class="tag">${cu.customer}</span></div><div class="card-body">
        <dl class="kv"><dt>Customer since</dt><dd class="num">${cu.since}</dd><dt>Born</dt><dd class="num">${cu.born}</dd>
        <dt>Phone</dt><dd class="num">${h(cu.phone)}</dd><dt>Email</dt><dd>${h(cu.email) || '<span class="faint">not on file</span>'}</dd>
        <dt>Address</dt><dd>${h(cu.address)}, ${h(cu.town)}</dd></dl></div></div>
      <div class="card"><div class="card-head"><div><div class="eyebrow">POLICY</div><h2 class="num" style="font-size:14px">${pol.policy}</h2></div><span class="tag">${pol.product}</span></div><div class="card-body">
        <div style="margin-bottom:10px">${h(pol.insured)}</div>
        <dl class="kv"><dt>Active</dt><dd class="num">${pol.start} → ${fmtDate(pol.end)}</dd>
        <dt>Ended because</dt><dd>${h(pol.ended_because || '—')}</dd>
        <dt>Limit / claim</dt><dd class="num">${money(pol.limit_cents)}</dd>
        <dt>Deductible</dt><dd class="num">${money(pol.deductible_cents)} once</dd>
        <dt>Premium / year</dt><dd class="num">${money(pol.premium_cents)}</dd></dl>
        <div class="hr"></div><div class="eyebrow" style="margin-bottom:7px">COVERS</div><div class="row wrap">${covers}</div>
        <div style="margin-top:12px" class="${c.covered ? 'callout ok' : 'callout'}">${c.covered ? 'The loss date is inside the policy dates and ' + c.loss + ' is in the list of covered losses.' : h(c.coverage_reason) + '. No payment can go out.'}</div>
      </div></div>
    </div>
    <div class="dt-stack">
      <div class="card"><div class="card-head"><div><div class="eyebrow">MONEY</div><h2>Reserve, payments, room left</h2></div>
        <span class="num" style="font-size:12px">limit ${money(pol.limit_cents)}</span></div><div class="card-body">
        ${view.role === 'INTAKE' ? `<div class="stat-row" style="grid-template-columns:1fr;gap:8px;margin:0 0 12px"><div style="border:1px solid var(--line);border-radius:6px;padding:9px 11px"><div class="lbl muted" style="font-size:10px">Reserve</div><div class="num" style="font-size:17px;margin-top:4px">${money(c.reserve_cents)}</div></div></div><div class="callout warn">Intake never sees payments. The money on this claim is hidden for you.</div>` : `<div class="stat-row" style="grid-template-columns:repeat(3,1fr);gap:8px;margin:0 0 12px">
          <div style="border:1px solid var(--line);border-radius:6px;padding:9px 11px"><div class="lbl muted" style="font-size:10px">Reserve</div><div class="num" style="font-size:17px;margin-top:4px">${money(c.reserve_cents)}</div></div>
          <div style="border:1px solid var(--line);border-radius:6px;padding:9px 11px"><div class="lbl muted" style="font-size:10px">Paid net</div><div class="num" style="font-size:17px;margin-top:4px">${money(d.paidCents)}</div></div>
          <div style="border:1px solid var(--line);border-radius:6px;padding:9px 11px"><div class="lbl muted" style="font-size:10px">Room left</div><div class="num" style="font-size:17px;margin-top:4px">${money(Math.max(0, remaining))}</div></div></div>
        <div class="bar" style="margin-bottom:12px"><i class="${remaining < pol.limit_cents * .15 ? 'bad' : ''}" style="width:${Math.min(100, Math.max(0, (d.paidCents || 0) / pol.limit_cents * 100))}%"></i></div>
        <div class="tbl-wrap" style="max-height:230px"><table class="pay-tbl"><thead><tr><th>Payment</th><th>Date</th><th>Payee</th><th>Amount</th><th>Status</th><th>Entered</th><th>Signed</th></tr></thead><tbody>${payRows || '<tr><td colspan="7" class="empty">No payments yet.</td></tr>'}</tbody></table></div>`}
        ${canPay && c.status !== 'closed' ? `<div class="hr"></div><div class="eyebrow">NEW PAYMENT · amount is what goes out, deductible already off</div>
          <div class="form-row" style="margin-top:8px">
            <label class="fld">Payee<input id="pay-payee" type="text" placeholder="Who gets the cheque"></label>
            <label class="fld">Amount $<input id="pay-amount" type="number" step="0.01" min="0.01" placeholder="0.00"></label>
            <button class="btn" data-pay="1">Enter payment</button></div>
          <div class="faint" style="font-size:11px;margin-top:6px">Your limit ${money(view.limit)} · over that it waits for a second signature. Duplicate references pay once.</div>` : ''}
      </div></div>
      <div class="card"><div class="card-head"><div><div class="eyebrow">NOTES · ${d.notes.length}</div><h2>What people said</h2></div></div>
        <div class="card-body" style="max-height:330px;overflow:auto">${notes}</div>
        ${canEdit && (view.role === 'INTAKE' || mine) ? `<div class="card-body" style="border-top:1px solid var(--line2)"><div class="form-row"><label class="fld wide">Add a note<textarea id="note-text" rows="2" placeholder="What happened on this call…"></textarea></label><button class="btn" data-note="1">Add note</button></div></div>` : ''}
      </div>
    </div>
    <div class="dt-stack">
      <div class="card"><div class="card-head"><div><div class="eyebrow">DECIDE</div><h2>What happens next</h2></div></div><div class="card-body">
        ${checklist.map(([t, msg, st]) => `<div class="next-item ${st}"><span class="ni">${st === 'done' ? '✓' : st === 'blocked' ? '!' : '·'}</span><div><b>${t}</b><div class="muted" style="font-size:11px">${h(msg)}</div></div></div>`).join('')}
        <div class="hr"></div>
        ${canEdit && mine ? `<div class="eyebrow">ACTIONS</div>
          <div class="form-row" style="margin-top:8px"><label class="fld">Reserve $<input id="reserve-in" type="number" step="0.01" value="${(c.reserve_cents / 100).toFixed(2)}"></label><button class="btn ghost" data-reserve="1">Save</button></div>
          <div class="row wrap" style="margin-top:10px">${['open', 'decided', 'closed'].map(s => `<button class="btn small ${c.status === s ? '' : 'ghost'}" data-status="${s}">${s}</button>`).join('')}</div>` : ''}
        ${canEdit && (view.role === 'SUPERVISOR' || view.role === 'INTAKE') ? `<div class="hr"></div><div class="eyebrow">HAND ON</div><div class="form-row" style="margin-top:8px"><select id="assign-sel" style="flex:1"><option value="">Office pool (nobody)</option>${adjOpts.map(p => `<option value="${p.login}" ${c.adjuster === p.login ? 'selected' : ''}>${h(p.name)}</option>`).join('')}</select><button class="btn ghost" data-assign="1">Assign</button></div>` : ''}
      </div></div>
      <div class="card"><div class="card-head"><div><div class="eyebrow">HISTORY · READ ONLY</div><h2>Who changed what</h2></div><span class="tag">${d.history.length}</span></div>
        <div class="card-body" style="max-height:430px;overflow:auto"><div class="timeline">${hist}</div></div></div>
    </div>
  </div>`;
  status(`${c.claim} · version ${c.version} · ${d.history.length} history entries`);
}
async function patchClaim(id, body) {
  try {
    const r = await patch(`/api/claims/${encodeURIComponent(id)}`, { version: S.versions[id] ?? (S.detail?.claim.version || 0), ...body });
    S.versions[id] = r.version; S.sound.chime(); toast('Saved · version ' + r.version);
    await render();
  } catch (e) {
    S.sound.err();
    if (e.status === 409) banner('This claim changed while you were looking at it. <button class="btn small" data-reload="1" style="margin-left:8px">Reload the claim</button>');
    else toast(e.message, true);
  }
}

/* ---------------- Numbers ---------------- */
async function renderNumbers(v) {
  crumb('The numbers', 'Every figure opens the rows behind it');
  const d = await api('/api/numbers');
  const labels = ['0–30 days', '31–90 days', '91–180 days', 'Over 180 days'];
  const maxAge = Math.max(...d.age, 1);
  const bigs = [
    ['Open claims', d.ageTotal, 'not closed', 'drill=all'],
    ['Set aside', money(d.reserveCents), 'reserves on open claims', 'drill=reserve'],
    ['Paid', money(d.paidCents), 'out less back, all claims', 'drill=paid'],
    ['Overdue', d.overdue, 'idle more than 30 days', 'drill=overdue'],
  ];
  v.innerHTML = `<div class="greet"><div><div class="eyebrow">${h(S.me.role)} · ${h(S.me.team || 'all offices')}</div><h1>The numbers.</h1><p>Counted back from ${d.asOf}, the morning the old program was emptied. Every figure opens the rows behind it.</p></div>
    <div class="when">AS OF<br><b>${d.asOf}</b></div></div>
    <div class="bignums">${bigs.map(([l, val, sub, params]) => `<div class="big" data-list="${params}"><div class="lbl">${l}</div><div class="val">${val}</div><div class="sub">${sub} ↗</div></div>`).join('')}</div>
    <div class="two-col">
      <div class="card"><div class="card-head"><div><div class="eyebrow">AGE OF OPEN CLAIMS</div><h2>Open claims by age</h2></div><span class="tag">${d.age.reduce((a, b) => a + b, 0)} = ${d.ageTotal}</span></div>
        <div class="card-body agebars">${d.age.map((n, i) => `<div class="agebar" data-list="drill=age${i}"><span>${labels[i]}</span><div class="bar"><i class="${i > 2 ? 'bad' : i > 1 ? 'warn' : ''}" style="width:${n / maxAge * 100}%"></i></div><span class="an">${n}</span></div>`).join('')}</div></div>
      <div class="card"><div class="card-head"><div><div class="eyebrow">TEAM</div><h2>Open claims by adjuster</h2></div></div><div class="card-body">
        ${d.byAdjuster.map(a => `<div class="wl-row" data-list="adjuster=${h(a.adjuster || '')}" style="cursor:pointer"><span>${h(a.adjuster || 'office pool')}</span><b class="num">${a.open}</b><div class="bar"><i style="width:${Math.min(100, a.open / 60 * 100)}%"></i></div></div>`).join('')}
        <div class="faint" style="font-size:11px;margin-top:10px">Set aside ${money(d.reserveCents)} · paid ${money(d.paidCents)} · the two totals use the same rows as the list.</div>
      </div></div>
    </div>
    <div class="sec-title"><h2>Losses against premium by product</h2><span>paid on claims against annual premium on the policies in this view</span></div>
    <div class="tbl-wrap"><table><thead><tr><th>Product</th><th class="r">Policies</th><th class="r">Annual premium</th><th class="r">Paid on claims</th><th class="r">Loss / premium</th><th class="r">Open claims</th></tr></thead><tbody>
      ${d.byProduct.map(p => `<tr data-list="drill=loss:${p.product}" style="cursor:pointer"><td><b>${p.product}</b></td><td class="r">${p.policies}</td><td class="r">${money(p.premium)}</td><td class="r">${money(p.paid)}</td><td class="r ratio">${(p.paid / (p.premium || 1) * 100).toFixed(1)}%</td><td class="r">${p.open}</td></tr>`).join('')}
      <tr style="background:#f3f6f4;font-weight:600"><td>Total</td><td class="r">${d.byProduct.reduce((a, b) => a + b.policies, 0)}</td><td class="r">${money(d.byProduct.reduce((a, b) => a + b.premium, 0))}</td><td class="r">${money(d.byProduct.reduce((a, b) => a + b.paid, 0))}</td><td class="r">${(d.byProduct.reduce((a, b) => a + b.paid, 0) / d.byProduct.reduce((a, b) => a + b.premium, 0) * 100).toFixed(1)}%</td><td class="r">${d.byProduct.reduce((a, b) => a + b.open, 0)}</td></tr>
    </tbody></table></div>`;
  status(`Numbers as of ${d.asOf} · ${d.ageTotal} open claims`);
}

/* ---------------- Queue ---------------- */
async function renderQueue(v) {
  crumb('Signatures', 'Payments over an adjuster\'s limit, and work that needs an owner');
  const d = await api('/api/morning');
  const un = await api('/api/list?unassigned=1&limit=60');
  v.innerHTML = `<div class="greet"><div><div class="eyebrow">${h(S.me.team)} · SUPERVISOR</div><h1>Second signatures.</h1><p>Nobody signs for their own payment. Only you can clear these.</p></div></div>
    <div class="card"><div class="card-head"><div><div class="eyebrow">WAITING</div><h2>${d.queue.length} payments waiting</h2></div></div>
      <div class="tbl-wrap" style="border:0"><table><thead><tr><th>Payment</th><th>Claim</th><th>Payee</th><th class="r">Amount</th><th>Entered by</th><th>Claim status</th><th></th></tr></thead><tbody>
      ${d.queue.map(q => `<tr><td class="num">${q.payment}</td><td class="cell-link" data-claim="${q.claim}">${q.claim}</td><td>${h(q.payee)}</td><td class="r">${money(q.amountCents)}</td><td>${h(q.enteredBy)}</td><td>${pill(q.claimStatus)}</td><td><button class="btn small" data-approve="${q.payment}">Sign &amp; pay</button></td></tr>`).join('') || '<tr><td colspan="7" class="empty">Nothing waiting.</td></tr>'}
      </tbody></table></div></div>
    <div class="two-col" style="margin-top:16px">
      <div class="card"><div class="card-head"><div><div class="eyebrow">OFFICE POOL</div><h2>Claims with no owner</h2></div><span class="tag">${un.total}</span></div>
        <div class="tbl-wrap" style="border:0;max-height:340px"><table><thead><tr><th>Claim</th><th>Customer</th><th>Office</th><th>Status</th><th></th></tr></thead><tbody>
        ${un.rows.slice(0, 30).map(r => `<tr><td class="cell-link" data-claim="${r.claim}">${r.claim}</td><td>${h(r.customer)}</td><td>${r.office}</td><td>${pill(r.status)}</td><td><button class="btn ghost small" data-assign-row="${r.claim}" data-office="${h(r.office)}">Assign…</button></td></tr>`).join('')}
        </tbody></table></div></div>
      <div class="card"><div class="card-head"><div><div class="eyebrow">TEAM</div><h2>Who is carrying the work</h2></div></div><div class="card-body">
        ${d.workload.map(w => `<div class="wl-row"><span>${h(w.adjuster)}</span><b class="num">${w.open}</b><div class="bar"><i class="${w.open > 60 ? 'bad' : w.open > 40 ? 'warn' : ''}" style="width:${Math.min(100, w.open / 70 * 100)}%"></i></div></div>`).join('')}
        <div class="hr"></div><div class="muted" style="font-size:11px">Move work with the list: select rows, then hand them to another adjuster in the same office.</div>
      </div></div>
    </div>`;
  status(`${d.queue.length} payments waiting for a second signature`);
}

/* ---------------- Data health ---------------- */
async function renderHealth(v) {
  crumb('Data health', 'What was wrong in the old program, and what this portal did about it');
  const d = await api('/api/issues');
  const groups = {};
  for (const i of d.issues) (groups[i.kind] ||= []).push(i);
  v.innerHTML = `<div class="greet"><div><div class="eyebrow">IMPORT OF ${d.asOf}</div><h1>The old data, dealt with.</h1><p>Nothing was hidden or quietly dropped. ${d.issues.length} findings are recorded here and in DATA.md.</p></div></div>
    ${d.orphans.map(o => `<div class="callout" style="margin-bottom:14px"><b>Unmatched payment ${o.payment}</b> — ${h(o.detail)} <span class="muted">Quarantined here, not attached to an invented claim.</span></div>`).join('')}
    <div class="two-col"><div class="card"><div class="card-head"><div><div class="eyebrow">FINDINGS</div><h2>By kind</h2></div></div><div class="card-body">
      ${Object.entries(groups).map(([k, arr]) => `<div class="issue"><div><div class="ik">${h(k)} <span class="tag">${arr.length}</span></div></div><div>${arr.slice(0, 3).map(i => `<div class="muted" style="margin-bottom:6px">${h(i.entity)} — ${h(i.detail.slice(0, 200))}${i.detail.length > 200 ? '…' : ''}</div>`).join('')}${arr.length > 3 ? `<div class="faint">and ${arr.length - 3} more of the same kind</div>` : ''}<div class="ia">↳ ${h(arr[0].action)}</div></div></div>`).join('')}
    </div></div>
    <div class="card"><div class="card-head"><div><div class="eyebrow">RULES</div><h2>Held on the server</h2></div></div><div class="card-body" style="font-size:12px;line-height:1.9">
      <div class="next-item done"><span class="ni">✓</span><div>Covered only when the loss is inside the policy dates and the policy covers that kind of loss.</div></div>
      <div class="next-item done"><span class="ni">✓</span><div>The deductible comes off once per claim, not once per payment.</div></div>
      <div class="next-item done"><span class="ni">✓</span><div>Everything paid, less recoveries, cannot pass the policy limit.</div></div>
      <div class="next-item done"><span class="ni">✓</span><div>Over an adjuster's limit needs a second signature; nobody signs their own.</div></div>
      <div class="next-item done"><span class="ni">✓</span><div>The same payment key pays once; a claim cannot close with a payment waiting.</div></div>
      <div class="next-item done"><span class="ni">✓</span><div>Every change is appended to a history nobody can edit.</div></div>
      <div class="hr"></div><div class="muted">${S.me.role === 'INTAKE' ? 'Payments are hidden for intake; the numbers above come from the import.' : `The report for you right now: ${(await api('/api/report')).paidCents.toLocaleString()} cents paid, less recoveries.`}</div>
    </div></div></div>`;
  status(`${d.issues.length} data findings · ${d.orphans.length} quarantined payment`);
}

/* ---------------- Intake ---------------- */
async function renderIntake(v) {
  crumb('Open a claim', 'Find the customer, find the policy, take down what happened');
  v.innerHTML = `<div class="greet"><div><div class="eyebrow">INTAKE</div><h1>A call comes in.</h1><p>Search half a name, a phone, an email, or the last four digits of a policy card.</p></div></div>
    <div class="two-col"><div class="card"><div class="card-head"><div><div class="eyebrow">LOOK UP</div><h2>Customer or policy</h2></div></div><div class="card-body">
      <div class="row"><input id="lookup-q" type="text" style="flex:1" placeholder="e.g. sundberg, 9138, 555 799"><select id="lookup-kind"><option value="customers">Customers</option><option value="policies">Policies</option></select><button class="btn" data-lookup="1">Find</button></div>
      <div id="lookup-results" style="margin-top:12px;max-height:380px;overflow:auto"><div class="muted">Type something to start.</div></div>
    </div></div>
    <div class="card"><div class="card-head"><div><div class="eyebrow">NEW CLAIM</div><h2>What happened</h2></div></div><div class="card-body" id="intake-form">
      <div class="callout warn">Pick a policy from the search results first.</div>
      <div id="intake-fields" class="hidden">
        <div class="hl" id="intake-policy" style="margin-bottom:14px"></div>
        <div class="form-row"><label class="fld">Kind of loss<select id="in-loss"></select></label><label class="fld">Loss date<input id="in-date" type="date" value="${S.boot.asOf}"></label></div>
        <div class="form-row" style="margin-top:10px"><label class="fld wide">Place<input id="in-place" type="text" placeholder="Where it happened"></label></div>
        <div class="form-row" style="margin-top:10px"><label class="fld wide">What happened<textarea id="in-story" rows="3" placeholder="As the customer tells it"></textarea></label></div>
        <div class="row" style="margin-top:12px"><button class="btn" data-create="1">Open the claim</button><span class="muted" id="in-msg"></span></div>
      </div>
    </div></div></div>`;
  status('Intake · looking up a customer and policy');
}
async function doLookup(q) {
  const kind = $('lookup-kind')?.value || 'customers';
  const rows = await api(`/api/lookup?kind=${kind}&q=${encodeURIComponent(q)}`);
  const box = $('lookup-results'); if (!box) return;
  if (kind === 'customers') box.innerHTML = rows.map(r => `<div class="lookup-row" data-customer="${r.customer}"><span><b>${r.customer}</b> ${h(r.name)} <span class="faint">${h(r.town)} · ${h(r.phone)}</span></span><span class="faint">${r.policies} policies</span></div>`).join('') || '<div class="muted">Nobody found.</div>';
  else box.innerHTML = rows.map(r => `<div class="lookup-row" data-policy="${r.policy}"><span><b>${r.policy}</b> ${h(r.customerName)} <span class="faint">${h(r.insured)}</span></span><span class="tag">${r.product}</span></div>`).join('') || '<div class="muted">No policy found.</div>';
}
function pickPolicy(id) {
  api(`/api/lookup?kind=policies&q=${encodeURIComponent(id)}`).then(rows => {
    const p = rows.find(x => x.policy === id); if (!p) return;
    S.intakePolicy = p;
    $('intake-fields').classList.remove('hidden');
    $('intake-form').querySelector('.callout')?.remove();
    $('intake-policy').innerHTML = `<b>${h(p.customerName)}</b> · <span class="num">${h(p.policy)}</span><br>${h(p.insured)} · ${h(p.office)} · ${h(p.start)} → ${h(p.end || 'still running')}<br><span class="muted">Covers: ${p.covers}</span>`;
    $('in-loss').innerHTML = p.covers.split(/\s+/).map(x => `<option value="${x}">${x} — ${h(S.boot.codes.losses[x] || x)}</option>`).join('');
  });
}

/* ---------------- events ---------------- */
document.addEventListener('click', async ev => {
  const t = ev.target.closest('[data-go],[data-claim],[data-list],[data-sort],[data-toggle],[data-clear],[data-save],[data-export],[data-more],[data-check],[data-bulk],[data-clearsel],[data-reload],[data-pay],[data-note],[data-reserve],[data-status],[data-assign],[data-approve],[data-assign-row],[data-lookup],[data-create],[data-customer],[data-policy],[data-tab],[data-help]');
  if (ev.target.closest('input[type=checkbox]')) { /* handled separately */ }
  if (!t) return;
  const d = t.dataset;
  if (d.go) return go(d.go);
  if (d.claim) return go('detail', { id: d.claim });
  if (d.list) {
    const p = Object.fromEntries(new URLSearchParams(d.list));
    return go('claims', { ...S.list, q: '', status: '', office: '', adjuster: '', product: '', covered: '', flag: '', drill: '', overdue: 0, waiting: 0, unassigned: 0, ...p });
  }
  if (d.sort) { S.list.dir = S.list.sort === d.sort && S.list.dir === 'asc' ? 'desc' : 'asc'; S.list.sort = d.sort; return render(); }
  if (d.toggle) { S.list[d.toggle] = S.list[d.toggle] ? 0 : 1; return render(); }
  if (d.clear) { Object.assign(S.list, { q: '', status: '', office: '', adjuster: '', product: '', covered: '', flag: '', drill: '', overdue: 0, waiting: 0, unassigned: 0 }); return render(); }
  if (d.save) { const name = prompt('Name this view', 'My morning view'); if (!name) return; await post('/api/views', { name, params: listParams() }); toast('View saved'); return render(); }
  if (d.export) return exportCSV();
  if (d.more) { S.list.limit += 200; return render(); }
  if (d.bulk) {
    const action = $('bulk-action').value, value = $('bulk-val').value;
    const r = await post('/api/bulk', { ids: [...S.sel], action, value: action === 'reserve' ? Number(value) : value });
    toast(`${r.changed} claims changed${r.failures.length ? ` · ${r.failures.length} could not be` : ''}`, !!r.failures.length);
    S.sel.clear(); S.sound.chime(); return render();
  }
  if (d.clearsel) { S.sel.clear(); return render(); }
  if (d.reload) { S.sound.tick(); return render(); }
  if (d.pay) {
    const payee = $('pay-payee').value.trim(), amount = Math.round(Number($('pay-amount').value) * 100);
    if (!payee || !amount) return toast('Payee and amount are needed', true);
    try {
      const r = await post(`/api/claims/${S.detail.claim.claim}/payments`, { amountCents: amount, payee, key: `ui-${S.detail.claim.claim}-${payee}-${amount}-${Date.now()}` });
      S.sound.pay(); toast(`${r.id} ${r.status === 'paid' ? 'paid' : 'waiting for a second signature'}`);
      await render();
    } catch (e) { S.sound.err(); toast(e.message, true); }
    return;
  }
  if (d.note) {
    const text = $('note-text').value.trim(); if (!text) return;
    try { await post(`/api/claims/${S.detail.claim.claim}/notes`, { text }); S.sound.tick(); toast('Note added to the history'); await render(); }
    catch (e) { toast(e.message, true); }
    return;
  }
  if (d.reserve) return patchClaim(S.detail.claim.claim, { reserveCents: Math.round(Number($('reserve-in').value) * 100) });
  if (d.status) return patchClaim(S.detail.claim.claim, { status: d.status });
  if (d.assign) return patchClaim(S.detail.claim.claim, { adjusterId: $('assign-sel').value || null });
  if (d.approve) {
    try { const r = await post(`/api/payments/${d.approve}/approve`); S.sound.pay(); toast(`${r.id} signed and paid`); await render(); }
    catch (e) { S.sound.err(); toast(e.message, true); }
    return;
  }
  if (d.assignRow) {
    const login = prompt('Hand this claim to (login)', ''); if (!login) return;
    try { await patch(`/api/claims/${d.assignRow}`, { version: 1, adjusterId: login }); toast('Assigned'); }
    catch (e) { toast(e.message, true); }
    return render();
  }
  if (d.lookup) return doLookup($('lookup-q').value.trim());
  if (d.customer) { $('lookup-kind').value = 'policies'; $('lookup-q').value = d.customer; return doLookup(d.customer); }
  if (d.policy) return pickPolicy(d.policy);
  if (d.create) {
    if (!S.intakePolicy) return;
    try {
      const r = await post('/api/claims', { policyId: S.intakePolicy.policy, loss: $('in-loss').value, lossDate: $('in-date').value, place: $('in-place').value, whatHappened: $('in-story').value });
      S.sound.chime(); $('in-msg').innerHTML = `Opened <b>${r.id}</b> — <button class="btn link" data-claim="${r.id}">open it ↗</button>`;
    } catch (e) { $('in-msg').textContent = e.message; S.sound.err(); }
    return;
  }
});
document.addEventListener('change', ev => {
  const t = ev.target;
  if (t.dataset.filter !== undefined) { S.list[t.dataset.filter] = t.value; return render(); }
  if (t.id === 'bulk-action') return wireBulkValue();
  if (t.id === 'saved-sel' && t.value) return go('claims', Object.fromEntries(new URLSearchParams(t.value)));
  if (t.dataset.check) {
    if (t.checked) S.sel.add(t.dataset.check); else S.sel.delete(t.dataset.check);
    const tr = t.closest('tr'); if (tr) tr.classList.toggle('sel', t.checked);
    status(`${S.total} claims match · ${S.sel.size} selected`);
  }
});
document.addEventListener('input', ev => {
  const q = ev.target;
  if (q.id === 'login-q') return renderLoginPeople(q.value);
  if (q.id === 'list-q') { clearTimeout(q._t); q._t = setTimeout(() => { S.list.q = q.value; render(); const n = $('list-q'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 320); }
});
document.addEventListener('keydown', ev => {
  const typing = /input|textarea|select/i.test(ev.target.tagName);
  if (ev.key === 'Escape') { $('help').classList.add('hidden'); return; }
  if (ev.key === '?' && !typing) { $('help').classList.toggle('hidden'); return; }
  if (ev.key === '/' && !typing && S.me) { ev.preventDefault(); $('global-q').focus(); return; }
  if (typing) {
    if (ev.key === 'Enter' && ev.target.id === 'global-q') { ev.preventDefault(); go('claims', { q: ev.target.value }); ev.target.blur(); }
    if (ev.key === 'Enter' && ev.target.id === 'lookup-q') doLookup(ev.target.value.trim());
    if (ev.key === 'Enter' && ev.target.id === 'login-q') { const first = document.querySelector('#login-people .lp-row'); if (first) first.click(); }
    return;
  }
  if (S.view === 'claims') {
    if (ev.key === 'j') { ev.preventDefault(); moveCursor(1); }
    if (ev.key === 'k') { ev.preventDefault(); moveCursor(-1); }
    if (ev.key === 'x') { if (S.cursor >= 0 && S.rows[S.cursor]) { const c = S.rows[S.cursor].claim; S.sel.has(c) ? S.sel.delete(c) : S.sel.add(c); render(); } }
    if (ev.key === 'Enter' && S.cursor >= 0 && S.rows[S.cursor]) go('detail', { id: S.rows[S.cursor].claim });
    if (ev.key === 'e') exportCSV();
  }
});
$('help-btn').onclick = () => $('help').classList.toggle('hidden');
$('help-close').onclick = () => $('help').classList.add('hidden');
$('help-grid').innerHTML = [['/', 'Search from anywhere'], ['j / k', 'Move down / up a row'], ['x', 'Select the row'], ['Enter', 'Open the claim'], ['e', 'Export what is on screen'], ['a', 'Bulk actions'], ['?', 'This help'], ['Esc', 'Close']].map(([k, v]) => `<div><span>${v}</span><span class="kbd">${k}</span></div>`).join('');
$('signout').onclick = async () => { await post('/api/logout'); location.reload(); };

/* ---------------- login / boot ---------------- */
function renderLoginPeople(q = '') {
  const people = S.boot.people.filter(p => (p.name + ' ' + (p.team || '') + ' ' + p.role + ' ' + p.login).toLowerCase().includes(q.toLowerCase()));
  const order = ['INTAKE', 'ADJUSTER', 'SUPERVISOR', 'AUDITOR'];
  const label = { INTAKE: 'Intake', ADJUSTER: 'Adjusters', SUPERVISOR: 'Supervisors', AUDITOR: 'Auditors' };
  $('login-people').innerHTML = order.map(role => {
    const ps = people.filter(p => p.role === role); if (!ps.length) return '';
    return `<div class="lp-group">${label[role]}</div>` + ps.map(p => `<div class="lp-row" data-user="${p.login}"><span class="lp-av">${initials(p.name)}</span><span class="lp-name">${h(p.name)}</span><span class="lp-team">${h(p.team || 'all offices')}${p.paysUpToCents ? ' · ' + shortMoney(p.paysUpToCents) : ''}</span><span class="lp-role">${p.login}</span></div>`).join('');
  }).join('');
}
$('login-people').addEventListener('click', async ev => {
  const row = ev.target.closest('[data-user]'); if (!row) return;
  await startSession(row.dataset.user);
});
async function startSession(userId) {
  const me = await post('/api/session', { userId });
  setMe(me); $('login').classList.add('hidden'); $('app').classList.remove('hidden');
  $('film-chip').hidden = !S.film;
  connectLive();
  await go('morning');
  if (S.film && !S.filmStarted) { S.filmStarted = true; runFilm(HP); }
}
function connectLive() {
  if (S.sse) S.sse.close();
  const es = new EventSource('/api/live'); S.sse = es;
  es.onmessage = e => {
    try {
      const d = JSON.parse(e.data); if (!d.claim || d.userId === S.me.userId) return;
      if (S.view === 'detail' && S.params.id === d.claim) banner(`${d.userId} changed ${d.field} · version ${d.version}. <button class="btn small" data-reload="1" style="margin-left:8px">Reload</button>`);
      else toast(`${d.claim} changed by ${d.userId}`);
    } catch { }
  };
}

const HP = { S, $, h, money, shortMoney, date, pill, api, post, patch, go, render, toast, banner, status, crumb, startSession, renderList, loadDetail, patchClaim, setMe, exportCSV, moveCursor, doLookup, pickPolicy, sound: S.sound };
window.HP = HP;

async function boot() {
  S.boot = await api('/api/bootstrap');
  $('lg-claims').textContent = S.boot.counts.claims.toLocaleString();
  $('lg-customers').textContent = S.boot.counts.customers.toLocaleString();
  $('lg-policies').textContent = S.boot.counts.policies.toLocaleString();
  $('lg-asof').textContent = S.boot.asOf;
  renderLoginPeople();
  $('login-q').focus();
  if (S.film) {
    await api('/api/film/start', { method: 'POST' });
    S.boot = await api('/api/bootstrap');
    await startSession('dhutchins');
  }
}
boot();
