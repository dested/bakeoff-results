// Morning, Numbers, To sign, Customers: the pages around the claims list.
import { S, api, h, raw, esc, money, money0, fmtDate, fmtShort, fmtStamp, daysBetween, person, personName, product, loss, STATUS_LABEL, FLAG_LABEL, go, toast, sound, downloadCsv, initials, viewToQuery, todayLong, greeting } from './core.js';
import { badge, who, exportCsv } from './list.js';
import { confirmModal, closeModal } from './ui.js';

const ROLE = () => S.user.role;
const isIntake = () => ROLE() === 'INTAKE';
const isAuditor = () => ROLE() === 'AUDITOR';
const isSup = () => ROLE() === 'SUPERVISOR';
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const ageOf = r => daysBetween(r.lastActivity, S.meta.today);

// ---------- Morning ----------
export function renderMorning(root) {
  const u = S.user;
  const rows = S.rows;
  const open = rows.filter(r => r.status !== 'closed');
  const overdue = open.filter(r => r.lastActivity < S.meta.cutoff30);
  const unassigned = open.filter(r => !r.adjusterId);
  const waitingRows = rows.filter(r => r.waitingCount);
  const waitingCents = rows.reduce((a, r) => a + (r.waitingCents || 0), 0);
  const reserve = open.reduce((a, r) => a + (r.reserveCents || 0), 0);
  const paid = rows.reduce((a, r) => a + (r.paidCents || 0), 0);
  const kpis = [];
  if (!isIntake()) kpis.push(kpi('Open claims', open.length, `${overdue.length} with nothing happening for 30 days`, '/claims?status=open', overdue.length ? 'amber' : 'pine'));
  if (!isIntake()) kpis.push(kpi('Set aside', money(reserve), 'on claims that are not closed', '/claims?status=open', ''));
  if (!isIntake()) kpis.push(kpi('Nothing for 30 days', overdue.length, 'claims need a look today', '/claims?special=overdue', 'red'));
  if (!isIntake()) kpis.push(kpi('Waiting for a signature', waitingRows.length, `${money(waitingCents)} in payments`, isAuditor() || isSup() ? '/waiting' : '/claims?special=waiting', 'amber'));
  if (isIntake()) {
    kpis.push(kpi('Claims nobody has yet', unassigned.length, 'open and waiting for an adjuster', '/claims?adjuster=unassigned', 'amber'));
    kpis.push(kpi('Not covered', rows.filter(r => !r.covered).length, 'marked when the claim was opened', '/claims?special=uncovered', ''));
    const recent = rows.filter(r => daysBetween(r.reported, S.meta.today) <= 30).length;
    kpis.push(kpi('Opened this month', recent, 'claims reported in the last 30 days', '/claims?sort=reported&dir=desc', 'pine'));
  }
  const start = startHere(rows).slice(0, 7);
  const startIds = new Set(start.map(x => x.r.id));
  const desk = open.filter(r => !startIds.has(r.id)).sort((a, b) => (a.lastActivity < b.lastActivity ? -1 : 1)).slice(0, 14);
  const waitingList = S.rows.filter(r => r.waitingCount).sort((a, b) => (a.lastActivity < b.lastActivity ? -1 : 1));
  root.innerHTML = h`<div class="page">
    <div class="page-head"><div><h1>${greeting()}, ${esc(u.name.split(' ')[0])}</h1><div class="sub">${esc(todayLong())} · ${esc(u.role === 'AUDITOR' ? 'Auditor, sees everything' : u.team ? ROLE_LABEL[u.role] + ', ' + u.team : ROLE_LABEL[u.role])}</div></div>
      <div class="actions">${!isAuditor() ? h`<button class="btn primary" data-act="new-claim">+ New claim</button>` : ''}<button class="btn" data-act="export-day" title="The claims behind this page, as a CSV">Export</button></div></div>
    <div class="grid-kpis mb">${raw(kpis.join(''))}</div>
    <div style="display:grid;grid-template-columns:minmax(0,1.7fr) minmax(320px,1fr);gap:14px;align-items:start">
      <div style="display:flex;flex-direction:column;gap:14px;min-width:0">
        <div class="card"><div class="card-head"><h2>${isAuditor() ? 'Needs a look' : 'Start here'}</h2><span class="right">${isAuditor() ? 'across all offices' : 'in the order a person would pick them up'}</span></div>
          ${raw(startTable(start))}</div>
        ${desk.length ? h`<div class="card"><div class="card-head"><h2>Also on the desk</h2><span class="right">${open.length - start.length} more open claims · <a href="#/claims?status=open">all of them in the list</a></span></div>${raw(deskTable(desk))}</div>` : ''}
      </div>
      <div style="display:flex;flex-direction:column;gap:14px;min-width:0">
        ${isSup() && waitingList.length ? h`<div class="card"><div class="card-head"><h2>To sign</h2><span class="right">${waitingList.length} payment${waitingList.length === 1 ? '' : 's'} · <a href="#/waiting">the list</a></span></div><div id="m-waiting"><div class="card-body muted">Loading…</div></div></div>` : ''}
        <div class="card"><div class="card-head"><h2>Open claims by age</h2><span class="right">days since reported</span></div><div class="card-body chart">${raw(ageBars(open))}</div></div>
        ${isAuditor() ? h`<div class="card"><div class="card-head"><h2>Open claims by office</h2><span class="right">overdue in red</span></div><div class="card-body chart" id="by-office"><span class="muted">Loading…</span></div></div>` : ''}
        <div class="card"><div class="card-head"><h2>Lately</h2><span class="right">notes and changes</span></div><div class="card-body" id="activity"><span class="muted">Loading…</span></div></div>
        ${isIntake() ? h`<div class="card"><div class="card-head"><h2>Find a customer</h2></div><div class="card-body"><div class="search light"><input class="input" id="m-find" placeholder="Name, town, phone or policy number" style="width:100%"></div><div class="muted small" style="margin-top:8px">Then open a claim, or look at the policy.</div></div></div>` : ''}
      </div>
    </div></div>`;
  root.onclick = e => {
    const a = e.target.closest('[data-act]');
    if (!a) return;
    if (a.dataset.act === 'new-claim') window.dispatchEvent(new CustomEvent('hp:new-claim'));
    if (a.dataset.act === 'export-day') exportCsv(rows.filter(r => r.status !== 'closed'));
    if (a.dataset.act === 'more') go('/claims?special=' + a.dataset.v);
  };
  if (isSup() && waitingList.length) api('GET', '/api/payments/waiting').then(w => {
    const el = root.querySelector('#m-waiting'); if (!el) return;
    el.innerHTML = w.rows.length ? waitingMini(w.rows) : '<div class="card-body muted">Nothing waiting now.</div>';
    el.querySelectorAll('[data-sign]').forEach(b => b.addEventListener('click', async () => {
      const p = w.rows.find(x => x.id === b.dataset.sign);
      const ok = await confirmModal({ title: `Sign payment ${p.id}?`, text: h`${money(p.amount_cents)} to ${p.payee} on claim ${p.claim_id}, entered by ${p.enteredName || p.entered_by}. It goes out as soon as you sign.`, okLabel: 'Sign it' });
      if (!ok) return;
      try { await api('POST', `/api/payments/${p.id}/approve`, {}); sound('pay'); toast(`${p.id} signed. ${money(p.amount_cents)} went out to ${p.payee}.`); await window.hp.refresh(); } catch (e) { toast(e.message, 'warn'); sound('bad'); }
    }));
  }).catch(() => {});
  if (isAuditor()) api('GET', '/api/numbers').then(N => {
    const el = root.querySelector('#by-office'); if (!el) return;
    const max = Math.max(1, ...N.offices.map(o => o.openClaims));
    el.innerHTML = N.offices.map(o => `<a class="hrow" href="#/claims?office=${encodeURIComponent(o.office)}"><span class="lbl">${esc(o.office)}</span><span class="track"><i style="width:${(o.openClaims / max * 100).toFixed(0)}%"></i></span><b class="num">${o.openClaims}</b><span class="num" style="${o.overdueClaims ? 'color:var(--red)' : ''}">${o.overdueClaims} overdue</span></a>`).join('');
  }).catch(() => {});
  api('GET', '/api/activity').then(list => {
    const el = root.querySelector('#activity'); if (!el) return;
    el.innerHTML = list.length ? raw(list.slice(0, 9).map(e => `<div class="tl ${e.kind === 'note' ? 'note' : 'sys'}"><span class="when">${esc(fmtStamp(e.at))}</span><div><span class="who">${esc(e.userName || e.userId || 'somebody')}</span> <a href="#/claims/${esc(e.claimId)}">${esc(e.claimId)}</a><div class="txt">${esc(truncate(e.text, 110))}</div></div></div>`).join('')) : '<span class="muted">Nothing yet.</span>';
  }).catch(() => {});
  const find = root.querySelector('#m-find');
  if (find) find.addEventListener('keydown', e => { if (e.key === 'Enter') go('/customers?q=' + encodeURIComponent(find.value.trim())); });
}
const ROLE_LABEL = { ADJUSTER: 'Adjuster', SUPERVISOR: 'Supervisor', INTAKE: 'Intake', AUDITOR: 'Auditor' };
const truncate = (s, n) => s.length > n ? s.slice(0, n - 1) + '…' : s;
function kpi(label, value, note, href, cls) { return h`<a class="kpi ${cls}" href="#${href}"><div class="label">${label}</div><div class="value num">${value}</div><div class="note">${note}</div></a>`; }

function startHere(rows) {
  const out = [];
  const mine = S.user.login;
  for (const r of rows) {
    let why = null, pri = 9;
    if (isAuditor()) {
      const f = r.flags.find(x => x !== 'not-covered');
      if (f) { why = FLAG_LABEL[f] || f; pri = f === 'adjuster-left' ? 1 : 2; }
      else if (r.status !== 'closed' && r.lastActivity < S.meta.cutoff30) { why = `nothing happened for ${ageOf(r)} days`; pri = 6; }
      if (why) out.push({ r, why, pri });
      continue;
    }
    if (r.status === 'closed') continue;
    if (r.waitingCount) {
      if (isSup()) { why = `${money(r.waitingCents)} waits for your signature`; pri = 1; }
      else if (r.adjusterId === mine) { why = 'your payment waits for a second signature'; pri = 2; }
    }
    if (!why && r.flags.includes('adjuster-left') && isSup()) { why = 'the adjuster left; give it to somebody else'; pri = 1; }
    if (!why && !r.adjusterId) { why = isIntake() ? 'nobody has it yet: hand it to an adjuster' : 'nobody has it yet'; pri = 2; }
    if (!why && !r.covered) { why = `not covered: ${r.coverReason ? truncate(r.coverReason, 60) : ''}`; pri = 3; }
    if (!why && r.status === 'decided' && !r.waitingCount) { why = 'decided, nothing waiting: pay what is owed and close it'; pri = 3; }
    if (!why && r.status === 'new') { why = 'new, not started'; pri = 4; }
    if (!why && r.covered && !(r.reserveCents > 0) && r.status !== 'decided') { why = 'nothing set aside yet'; pri = 5; }
    if (!why && r.lastActivity < S.meta.cutoff30) { why = `nothing happened for ${ageOf(r)} days`; pri = 6; }
    if (why) out.push({ r, why, pri });
  }
  return out.sort((a, b) => a.pri - b.pri || (a.r.lastActivity < b.r.lastActivity ? -1 : 1));
}
function deskTable(desk) {
  const money = !isIntake();
  return `<table class="grid" style="table-layout:auto"><thead><tr><th style="padding-left:14px">Claim</th><th>Customer</th><th>Loss</th><th>Status</th>${money ? '<th class="num">Set aside</th><th class="num">Paid</th>' : ''}<th>Last activity</th><th></th></tr></thead><tbody>${desk.map(r => `<tr data-go="/claims/${r.id}"><td style="padding-left:14px"><a href="#/claims/${r.id}">${r.id}</a>${r.flags.length ? raw(`<i class="dot" style="color:var(--red);margin-left:5px" title="${esc(r.flags.map(f => FLAG_LABEL[f] || f).join(', '))}"></i>`) : ''}</td><td>${esc(r.customerName)}</td><td>${esc(loss(r.loss))}</td><td>${badge(r.status)}</td>${money ? `<td class="num">${money0(r.reserveCents)}</td><td class="num">${r.paidCents ? money0(r.paidCents) : '<span class="muted">—</span>'}</td>` : ''}<td class="muted">${ageOf(r) ? ageOf(r) + 'd ago' : 'today'}</td><td style="padding-right:14px"><a class="btn sm" href="#/claims/${r.id}">Open</a></td></tr>`).join('')}</tbody></table>`;
}
function waitingMini(list) {
  return `<table class="grid" style="table-layout:auto"><thead><tr><th style="padding-left:14px">Payment</th><th>Claim</th><th>For</th><th class="num">Amount</th><th>Entered by</th><th></th></tr></thead><tbody>${list.slice(0, 6).map(p => `<tr><td style="padding-left:14px"><b>${esc(p.id)}</b></td><td><a href="#/claims/${esc(p.claim_id)}">${esc(p.claim_id)}</a> <span class="cell-sub">${esc(customerOf(p.claim_id))}</span></td><td>${esc(p.payee)}</td><td class="num"><b>${money(p.amount_cents)}</b></td><td>${esc(p.enteredName || p.entered_by)}</td><td style="padding-right:14px">${p.entered_by === S.user.login ? '<span class="muted small" title="Nobody signs for their own payment">another supervisor</span>' : `<button class="btn sm primary" data-sign="${esc(p.id)}">Sign</button>`}</td></tr>`).join('')}</tbody></table>`;
}
function startTable(start) {
  if (!start.length) return '<div class="card-body"><div class="ok">Nothing is waiting for you. Every claim in sight has been looked at in the last 30 days.</div></div>';
  return `<table class="grid" style="table-layout:auto"><thead><tr><th style="padding-left:14px">Claim</th><th>Customer</th><th>Why it is here</th><th>Status</th><th>Adjuster</th><th>Last activity</th><th></th></tr></thead><tbody>${start.map(({ r, why }) => `<tr data-go="/claims/${r.id}"><td style="padding-left:14px"><a href="#/claims/${r.id}">${r.id}</a></td><td>${esc(r.customerName)}</td><td style="white-space:normal">${esc(why)}</td><td>${badge(r.status)}</td><td>${esc(r.adjusterName || 'nobody yet')}</td><td class="muted">${ageOf(r)}d ago</td><td style="padding-right:14px"><a class="btn sm" href="#/claims/${r.id}">Open</a></td></tr>`).join('')}</tbody></table><div class="tfoot"><a href="#/claims?special=${isIntake() ? 'unassigned' : 'overdue'}">See the whole list</a></div>`;
}
function ageBars(open) {
  const buckets = [['0-30', 'First month', 0, 30], ['31-60', 'One to two months', 31, 60], ['61-90', 'Two to three months', 61, 90], ['91-180', 'Three to six months', 91, 180], ['181-', 'More than six months', 181, 1e9]];
  const rows = buckets.map(([key, label, lo, hi]) => { const rs = open.filter(r => { const d = daysBetween(r.reported, S.meta.today); return d >= lo && d <= hi; }); return { key, label, n: rs.length, res: rs.reduce((a, r) => a + (r.reserveCents || 0), 0) }; });
  const max = Math.max(1, ...rows.map(r => r.n));
  return rows.map(b => `<a class="hrow" href="#/claims?age=${b.key}"><span class="lbl">${b.label}</span><span class="track"><i style="width:${(b.n / max * 100).toFixed(1)}%"></i></span><b class="num">${b.n}</b><span class="num muted">${isIntake() ? '' : money0(b.res)}</span></a>`).join('');
}
export function morningKeys(e) {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    const trs = [...document.querySelectorAll('#start-body tr[data-go], .tl a')];
    if (!trs.length) return false;
    const cur = document.querySelector('.focus-ring');
    const i = trs.indexOf(cur), n = e.key === 'ArrowDown' ? Math.min(trs.length - 1, i + 1) : Math.max(0, i < 0 ? 0 : i - 1);
    cur?.classList.remove('focus-ring'); trs[n].classList.add('focus-ring'); trs[n].scrollIntoView({ block: 'nearest' }); return true;
  }
  if (e.key === 'Enter') { const cur = document.querySelector('.focus-ring'); if (cur) { go(cur.dataset.go || cur.getAttribute('href').slice(1)); return true; } }
  return false;
}

// ---------- Numbers ----------
export async function renderNumbers(root) {
  let N;
  try { N = await api('GET', '/api/numbers'); } catch (e) { root.innerHTML = h`<div class="page"><div class="card"><div class="card-body">${e.message}</div></div></div>`; return; }
  const rep = N.report;
  const ageSum = N.age.reduce((a, b) => a + b.openClaims, 0), ageRes = N.age.reduce((a, b) => a + b.reserveCents, 0);
  const adjSum = N.adjusters.reduce((a, b) => a + b.openClaims, 0);
  const stSum = N.status.reduce((a, b) => a + b.openClaims, 0);
  const maxAge = Math.max(1, ...N.age.map(a => a.openClaims)), maxSt = Math.max(1, ...N.status.map(a => a.openClaims)), maxAdj = Math.max(1, ...N.adjusters.map(a => a.openClaims));
  const maxMonth = Math.max(1, ...N.months.map(m => m.paidCents));
  root.innerHTML = h`<div class="page">
    <div class="page-head"><div><h1>Numbers</h1><div class="sub">As of ${esc(fmtDate(N.asOf))} · ${N.scope === 'all' ? 'every office' : esc(N.scope)} · the monthly report's figures, and what is behind them</div></div>
      <div class="actions"><button class="btn" data-act="export-numbers">Export CSV</button></div></div>
    <div class="grid-kpis mb">
      ${kpi('Open claims', rep.openClaims, 'not closed', '/claims?status=open', 'pine')}
      ${kpi('Set aside on open claims', money(rep.openReserveCents), 'sums with the list', '/claims?status=open', '')}
      ${kpi('Paid', money(rep.paidCents), N.scope === 'all' ? 'every payment in the book' : 'on these claims', '', '')}
      ${kpi('Nothing for 30 days', rep.overdueClaims, 'open claims, last activity before ' + fmtShort(S.meta.cutoff30), '/claims?special=overdue', 'red')}
    </div>
    <div class="masonry">
      <div class="card"><div class="card-head"><h2>Open claims by age</h2><span class="right">days since reported · click a row</span></div><div class="card-body chart">${raw(N.age.map(a => `<a class="hrow" href="#/claims?${viewToQuery(a.view)}"><span class="lbl">${a.label}</span><span class="track"><i style="width:${(a.openClaims / maxAge * 100).toFixed(1)}%"></i></span><b class="num">${a.openClaims}</b><span class="num">${money0(a.reserveCents)}</span></a>`).join(''))}
        <div class="muted small">Total ${ageSum} open claims, ${money(ageRes)} set aside. ${ageSum === rep.openClaims && ageRes === rep.openReserveCents ? 'Same as the report.' : 'Does not match the report.'}</div></div></div>
      <div class="card"><div class="card-head"><h2>Open claims by status</h2><span class="right">click a row</span></div><div class="card-body chart">${raw(N.status.map(s => `<a class="hrow" href="#/claims?${viewToQuery(s.view)}"><span class="lbl">${badge(s.status)}</span><span class="track"><i style="width:${(s.openClaims / maxSt * 100).toFixed(1)}%"></i></span><b class="num">${s.openClaims}</b><span class="num">${money0(s.reserveCents)}</span></a>`).join(''))}
        <div class="muted small">Total ${stSum} open claims.</div></div></div>
      <div class="card"><div class="card-head"><h2>By adjuster</h2><span class="right">click a row</span></div><div class="card-body" style="padding:0"><table class="grid" style="table-layout:auto"><thead><tr><th style="padding-left:14px">Adjuster</th><th class="num">Open</th><th class="num">Overdue</th><th class="num">Set aside</th><th class="num">Waiting</th><th class="num">Paid</th></tr></thead><tbody>${raw(N.adjusters.map(a => `<tr data-go="/claims?${viewToQuery(a.view)}"><td style="padding-left:14px">${esc(a.name)}${a.left ? raw('<span class="badge bad" style="margin-left:6px">left</span>') : ''}</td><td class="num"><span class="track" style="display:inline-block;width:70px;vertical-align:middle;margin-right:6px"><i style="width:${(a.openClaims / maxAdj * 100).toFixed(0)}%;display:block;height:10px;background:var(--harbor);border-radius:2px"></i></span>${a.openClaims}</td><td class="num ${a.overdueClaims ? 'muted' : ''}" style="${a.overdueClaims ? 'color:var(--red)' : ''}">${a.overdueClaims}</td><td class="num">${money0(a.reserveCents)}</td><td class="num">${a.waitingCents ? money0(a.waitingCents) : '—'}</td><td class="num">${money0(a.paidCents)}</td></tr>`).join(''))}</tbody></table>
        <div class="tfoot"><span>Total ${adjSum} open claims.</span></div></div></div>
      <div class="card"><div class="card-head"><h2>By kind of policy</h2><span class="right">paid in the last 12 months against premiums</span></div><div class="card-body" style="padding:0"><table class="grid" style="table-layout:auto"><thead><tr><th style="padding-left:14px">Policy</th><th class="num">Claims</th><th class="num">Open</th><th class="num">Set aside</th><th class="num">Paid, 12 months</th><th class="num">Premiums</th><th class="num">Paid / premiums</th></tr></thead><tbody>${raw(N.products.map(p => `<tr data-go="/claims?${viewToQuery(p.view)}"><td style="padding-left:14px">${esc(product(p.product))}</td><td class="num">${p.claims}</td><td class="num">${p.openClaims}</td><td class="num">${money0(p.reserveCents)}</td><td class="num">${money0(p.paid12Cents)}</td><td class="num">${money0(p.premiumCents)}</td><td class="num">${p.ratio == null ? '—' : (p.ratio * 100).toFixed(0) + '%'}</td></tr>`).join(''))}</tbody></table></div></div>
      <div class="card"><div class="card-head"><h2>Paid per month</h2><span class="right">last 12 months · click a month</span></div><div class="card-body"><div class="vbars">${raw(N.months.map(m => `<a class="vb" href="#/claims?status=closed" title="${esc(m.month)}: ${money(m.paidCents)} paid, ${money(m.recoveredCents)} came back"><b>${m.paidCents ? money0(m.paidCents) : ''}</b><i style="height:${(m.paidCents / maxMonth * 100).toFixed(1)}%"></i><span>${esc(m.month.slice(5))}/${esc(m.month.slice(2, 4))}</span></a>`).join(''))}</div>
        <div class="legend" style="margin-top:8px"><span><i style="background:var(--harbor)"></i>paid out</span><span>Money that came back: ${money(N.months.reduce((a, m) => a + m.recoveredCents, 0))}</span></div></div></div>
      ${isAuditor() ? h`<div class="card"><div class="card-head"><h2>By office</h2><span class="right">click a row</span></div><div class="card-body chart">${raw(N.offices.map(o => `<a class="hrow" href="#/claims?${viewToQuery(o.view)}"><span class="lbl">${esc(o.office)}</span><span class="track"><i style="width:${(o.openClaims / Math.max(1, ...N.offices.map(x => x.openClaims)) * 100).toFixed(0)}%"></i></span><b class="num">${o.openClaims}</b><span class="num ${o.overdueClaims ? '' : 'muted'}" style="${o.overdueClaims ? 'color:var(--red)' : ''}">${o.overdueClaims} overdue</span></a>`).join(''))}</div></div>` : ''}
      <div class="card"><div class="card-head"><h2>Needs a look</h2><span class="right">claims with a flag</span></div><div class="card-body"><div class="chips">${raw(Object.entries(N.issues).filter(([f]) => f !== 'not-covered').map(([f, n]) => `<a class="chip" href="#/claims?flag=${f}">${esc(FLAG_LABEL[f] || f)} <b>${n}</b></a>`).join(''))}</div>
        ${N.unmatched.n ? h`<div class="note" style="margin-top:10px">${N.unmatched.n} payment${N.unmatched.n === 1 ? '' : 's'} (${money(N.unmatched.s)}) in the book ${N.unmatched.n === 1 ? 'is' : 'are'} on a claim that is not in the system: see below.</div>` : ''}</div></div>
    </div>
    ${isAuditor() ? h`<div class="card mt"><div class="card-head"><h2>Payments without a claim</h2><span class="right">they count in "everything", nowhere else</span></div><div class="card-body" id="unmatched"><span class="muted">Loading…</span></div></div>` : ''}
  </div>`;
  root.onclick = e => { const a = e.target.closest('[data-act]'); if (a?.dataset.act === 'export-numbers') exportNumbers(N); const tr = e.target.closest('tr[data-go]'); if (tr && !e.target.closest('a')) go(tr.dataset.go); };
  if (isAuditor()) api('GET', '/api/unmatched').then(u => { const el = root.querySelector('#unmatched'); if (el) el.innerHTML = u.rows.length ? raw(u.rows.map(p => `<div class="payline"><div><b>${esc(p.id)}</b> <span class="badge paid">went out</span><div class="sub">${fmtDate(p.date)} · to ${esc(p.payee)} · claim ${esc(p.claim_id || '?')} is not in the system · entered by ${esc(p.enteredName || p.entered_by)}</div></div><div class="amt num">${money(p.amount_cents)}</div><div></div></div>`).join('')) : '<span class="muted">None.</span>'; }).catch(() => {});
}
function exportNumbers(N) {
  downloadCsv(`harbor-pine-numbers-${N.asOf}.csv`, ['Section', 'Row', 'Claims', 'Set aside', 'Paid', 'Note'],
    [['Report', 'Open claims', N.report.openClaims, money(N.report.openReserveCents), '', ''], ['Report', 'Paid', '', '', money(N.report.paidCents), ''], ['Report', 'Overdue', N.report.overdueClaims, '', '', ''],
      ...N.age.map(a => ['Age', a.label, a.openClaims, money(a.reserveCents), '', '']), ...N.status.map(s => ['Status', STATUS_LABEL[s.status], s.openClaims, money(s.reserveCents), '', '']),
      ...N.adjusters.map(a => ['Adjuster', a.name, a.openClaims, money(a.reserveCents), money(a.paidCents), a.overdueClaims + ' overdue']),
      ...N.products.map(p => ['Policy type', product(p.product), p.claims, money(p.reserveCents), money(p.paid12Cents), 'premiums ' + money(p.premiumCents)]),
      ...N.months.map(m => ['Month', m.month, '', '', money(m.paidCents), 'came back ' + money(m.recoveredCents)])]);
  sound('export'); toast('Numbers exported.');
}

// ---------- To sign ----------
export async function renderWaiting(root) {
  let out;
  try { out = await api('GET', '/api/payments/waiting'); } catch (e) { root.innerHTML = h`<div class="page"><div class="card"><div class="card-body">${e.message}</div></div></div>`; return; }
  const rows = out.rows;
  const total = rows.reduce((a, p) => a + p.amount_cents, 0);
  root.innerHTML = h`<div class="page">
    <div class="page-head"><div><h2 style="font-size:20px">Waiting for a second signature</h2><div class="sub">${rows.length} payment${rows.length === 1 ? '' : 's'}, ${money(total)}. ${isSup() ? 'A payment over an adjuster\'s own limit goes out only when a supervisor signs it. Nobody signs for their own.' : isAuditor() ? 'Auditors read; supervisors sign.' : 'A supervisor signs these. You can stop your own before it goes out.'}</div></div>
      <div class="actions"><button class="btn" data-act="export-waiting">Export CSV</button></div></div>
    <div class="tablewrap">${rows.length ? h`<table class="grid" style="table-layout:auto"><thead><tr><th style="padding-left:14px">Payment</th><th>Claim</th><th>Customer</th><th>For</th><th class="num">Amount</th><th>Entered by</th><th>Date</th><th></th></tr></thead><tbody>${raw(rows.map(p => `<tr data-claim="${esc(p.claim_id)}"><td style="padding-left:14px"><b>${p.id}</b> <span class="badge waiting">waiting</span></td><td><a href="#/claims/${esc(p.claim_id)}">${esc(p.claim_id)}</a></td><td>${esc(customerOf(p.claim_id))}</td><td>${esc(p.payee)}</td><td class="num"><b>${money(p.amount_cents)}</b></td><td>${esc(p.enteredName || p.entered_by)}</td><td class="muted">${fmtDate(p.date)}</td><td style="white-space:nowrap;padding-right:14px">${isSup() && p.entered_by !== S.user.login ? h`<button class="btn sm primary" data-sign="${p.id}">Sign</button>` : ''}${p.entered_by === S.user.login || (isSup() && p.office === S.user.team) ? h`<button class="btn sm danger" data-stop="${p.id}">Stop</button>` : ''}</td></tr>`).join(''))}</tbody></table>` : h`<div class="card-body"><div class="ok">Nothing is waiting.</div></div>`}</div>
  </div>`;
  root.onclick = async e => {
    const s = e.target.closest('[data-sign]'); if (s) { try { await api('POST', `/api/payments/${s.dataset.sign}/approve`, {}); sound('pay'); toast(`${s.dataset.sign} signed. The payment went out.`); await window.hp.refresh(); } catch (err) { toast(err.message, 'warn'); sound('bad'); } return; }
    const st = e.target.closest('[data-stop]'); if (st) { if (!await confirmModal({ title: `Stop payment ${st.dataset.stop}?`, text: 'It will be marked as stopped before it went out.', okLabel: 'Stop it', danger: true })) return; try { await api('POST', `/api/payments/${st.dataset.stop}/void`, {}); toast(`${st.dataset.stop} stopped.`); await window.hp.refresh(); } catch (err) { toast(err.message, 'warn'); } return; }
    if (e.target.closest('[data-act="export-waiting"]')) { downloadCsv(`harbor-pine-waiting-${S.meta.today}.csv`, ['Payment', 'Claim', 'Customer', 'Payee', 'Amount', 'Entered by', 'Date'], rows.map(p => [p.id, p.claim_id, customerOf(p.claim_id), p.payee, money(p.amount_cents), p.enteredName || p.entered_by, p.date])); sound('export'); }
  };
}
function customerOf(id) { const r = S.rows.find(x => x.id === id); return r ? r.customerName : ''; }

// ---------- Customers ----------
export function renderCustomers(root, view = {}) {
  root.innerHTML = h`<div class="page">
    <div class="page-head"><div><h1>Customers</h1><div class="sub">Find the customer, then the policy. Claims hang off policies.</div></div>
      <div class="actions">${!isAuditor() ? h`<button class="btn primary" data-act="new-claim">+ New claim</button>` : ''}</div></div>
    <div class="card mb"><div class="card-body" style="display:flex;gap:10px;align-items:center"><div class="search light grow" style="flex:1"><input class="input" id="c-q" placeholder="Name, town, phone number or policy number" value="${esc(view.q || '')}" autocomplete="off"></div></div></div>
    <div id="c-results"></div></div>`;
  const inp = root.querySelector('#c-q'), out = root.querySelector('#c-results');
  let t;
  const run = async () => {
    const q = inp.value.trim();
    history.replaceState(null, '', '#/customers' + (q ? '?q=' + encodeURIComponent(q) : ''));
    if (q.length < 2) { out.innerHTML = h`<div class="muted">Keep typing. There are ${'thousands of'} customers in the book.</div>`; return; }
    const res = await api('GET', '/api/customers?q=' + encodeURIComponent(q));
    out.innerHTML = res.rows.length ? raw(res.rows.map(c => cResult(c)).join('')) : `<div class="note">Nobody called "${esc(q)}". Check the spelling.</div>`;
    out.querySelectorAll('[data-pol]').forEach(b => b.addEventListener('click', () => { if (!isAuditor()) newClaimFor(b.dataset.pol, b.dataset.customer, b.dataset.custname); }));
    out.querySelectorAll('.nc-cust').forEach(el => el.addEventListener('click', e => { if (!e.target.closest('[data-pol]')) go('/customer/' + el.dataset.id); }));
  };
  inp.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 160); });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') run(); });
  if (view.q) run(); else setTimeout(() => inp.focus(), 30);
  root.querySelector('[data-act="new-claim"]')?.addEventListener('click', () => window.dispatchEvent(new CustomEvent('hp:new-claim')));
}
function cResult(c) {
  return `<div class="card nc-cust" data-id="${esc(c.id)}" style="margin-bottom:8px"><div class="card-body"><div class="name" style="font-weight:600">${esc(c.name)} <span class="muted">· ${esc(c.town)}</span> <span class="cell-sub">${esc(c.phone || '')}${c.email ? ' · ' + esc(c.email) : ''}</span></div>
    <div class="chips" style="margin-top:6px">${c.policies.map(p => `<button class="chip" data-pol="${esc(p.id)}" data-customer="${esc(c.id)}" data-custname="${esc(c.name)}"><span class="badge">${esc(product(p.product))}</span>${esc(p.id)} ${esc(p.insured || '')}</button>`).join('')}</div></div></div>`;
}
function newClaimFor(policyId, customerId, customerName) {
  window.dispatchEvent(new CustomEvent('hp:new-claim', { detail: { policyId, customerId, customerName } }));
}
export function renderCustomer(root, id) {
  api('GET', '/api/customers/' + encodeURIComponent(id)).then(d => {
    const c = d.customer;
    root.innerHTML = h`<div class="page">
      <div class="page-head"><div><h1>${esc(c.name)}</h1><div class="sub">${esc(c.id)} · ${esc(c.address)}, ${esc(c.town)} · ${esc(c.phone || '')}${c.email ? ' · ' + esc(c.email) : ''} · customer since ${fmtDate(c.since)}</div></div>
        <div class="actions">${!isAuditor() ? h`<button class="btn primary" data-act="new-claim">+ New claim</button>` : ''}<a class="btn" href="#/customers">Find another</a></div></div>
      <div class="card mb"><div class="card-head"><h2>Policies</h2><span class="right">${d.policies.length}</span></div><table class="grid" style="table-layout:auto"><thead><tr><th style="padding-left:14px">Policy</th><th>Kind</th><th>Insured</th><th>Period</th>${isIntake() ? '' : raw('<th class="num">Limit</th><th class="num">Deductible</th>')}<th class="num">Claims</th></tr></thead><tbody>${raw(d.policies.map(p => `<tr data-go="/policy/${esc(p.id)}"><td style="padding-left:14px"><a href="#/policy/${esc(p.id)}">${esc(p.id)}</a></td><td>${esc(product(p.product))}</td><td>${esc(p.insured || '')}</td><td>${fmtShort(p.start)} – ${p.end ? fmtShort(p.end) : 'open'}</td>${isIntake() ? '' : h`<td class="num">${money(p.limit_cents)}</td><td class="num">${money(p.deductible_cents)}</td>`}<td class="num">${d.claims.filter(x => x.policyId === p.id).length}</td></tr>`).join(''))}</tbody></table></div>
      <div class="card"><div class="card-head"><h2>Claims</h2><span class="right">${d.claims.length} · <a href="#/claims?customer=${esc(c.id)}">see them in the list</a></span></div><table class="grid" style="table-layout:auto"><thead><tr><th style="padding-left:14px">Claim</th><th>Policy</th><th>Loss</th><th>Status</th><th>Adjuster</th><th>Reported</th>${isIntake() ? '' : raw('<th class="num">Set aside</th><th class="num">Paid</th>')}</tr></thead><tbody>${raw(d.claims.map(r => `<tr data-go="/claims/${r.id}"><td style="padding-left:14px"><a href="#/claims/${r.id}">${r.id}</a></td><td>${esc(product(r.product))}</td><td>${esc(loss(r.loss))}</td><td>${badge(r.status)}</td><td>${esc(r.adjusterName || 'nobody yet')}</td><td>${fmtShort(r.reported)}</td>${isIntake() ? '' : h`<td class="num">${money(r.reserveCents)}</td><td class="num">${money(r.paidCents)}</td>`}</tr>`).join(''))}</tbody></table></div>
    </div>`;
    root.onclick = e => { const tr = e.target.closest('tr[data-go]'); if (tr && !e.target.closest('a')) go(tr.dataset.go); if (e.target.closest('[data-act="new-claim"]')) window.dispatchEvent(new CustomEvent('hp:new-claim', { detail: { customerId: c.id, customerName: c.name } })); };
  }).catch(e => { root.innerHTML = h`<div class="page"><div class="card"><div class="card-body">${e.message} <a href="#/customers">Back</a></div></div></div>`; });
}
export function renderPolicy(root, id) {
  api('GET', '/api/policies/' + encodeURIComponent(id)).then(d => {
    const p = d.policy;
    root.innerHTML = h`<div class="page">
      <div class="page-head"><div><h1>${esc(p.id)}</h1><div class="sub">${esc(product(p.product))}${p.insured ? ' · ' + esc(p.insured) : ''} · <a href="#/customer/${esc(p.customer_id)}">${esc(d.customer.name)}</a></div></div>
        <div class="actions">${!isAuditor() ? h`<button class="btn primary" data-act="new-claim">+ New claim under this policy</button>` : ''}</div></div>
      <div class="grid-2"><div class="card"><div class="card-head"><h2>The policy</h2></div><div class="card-body"><dl class="kv">
        <dt>Customer</dt><dd><a href="#/customer/${esc(p.customer_id)}">${esc(d.customer.name)}</a></dd><dt>Kind</dt><dd>${esc(product(p.product))}</dd><dt>Insured</dt><dd>${esc(p.insured || '')}</dd><dt>Period</dt><dd>${fmtDate(p.start)} – ${p.end ? fmtDate(p.end) : 'open'}</dd>
        <dt>Office</dt><dd>${esc(p.office)}</dd>${isIntake() ? '' : h`<dt>Limit</dt><dd class="num">${money(p.limit_cents)}</dd><dt>Deductible</dt><dd class="num">${money(p.deductible_cents)}</dd>`}<dt>Pays for</dt><dd>${raw(p.covers.map(k => `<span class="badge" style="margin:1px 2px 1px 0">${esc(loss(k))}</span>`).join(''))}</dd></dl></div></div>
      <div class="card"><div class="card-head"><h2>Claims under this policy</h2><span class="right">${d.claims.length} · <a href="#/claims?policy=${esc(p.id)}">in the list</a></span></div><table class="grid" style="table-layout:auto"><thead><tr><th style="padding-left:14px">Claim</th><th>Loss</th><th>Status</th><th>Adjuster</th>${isIntake() ? '' : raw('<th class="num">Paid</th>')}</tr></thead><tbody>${raw(d.claims.map(r => `<tr data-go="/claims/${r.id}"><td style="padding-left:14px"><a href="#/claims/${r.id}">${r.id}</a></td><td>${esc(loss(r.loss))} <span class="cell-sub">${fmtShort(r.lossDate)}</span></td><td>${badge(r.status)}</td><td>${esc(r.adjusterName || 'nobody yet')}</td>${isIntake() ? '' : h`<td class="num">${money(r.paidCents)}</td>`}</tr>`).join(''))}</tbody></table></div></div></div>`;
    root.onclick = e => { const tr = e.target.closest('tr[data-go]'); if (tr && !e.target.closest('a')) go(tr.dataset.go); if (e.target.closest('[data-act="new-claim"]')) window.dispatchEvent(new CustomEvent('hp:new-claim', { detail: { policyId: p.id, customerId: p.customer_id, customerName: d.customer.name } })); };
  }).catch(e => { root.innerHTML = h`<div class="page"><div class="card"><div class="card-body">${e.message}</div></div></div>`; });
}
