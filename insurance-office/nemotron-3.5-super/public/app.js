const FILM = /[?&]film=1/.test(window.location.search);
const API = '/api';
let user = null;

function $ (sel, root = document) { return root.querySelector(sel); }
function $$ (sel, root = document) { return Array.from(root.querySelectorAll(sel)); }
function html (str) { const t = document.createElement('template'); t.innerHTML = str; return t.content; }

function toast (msg, bad) {
  const el = document.createElement('div');
  el.className = 'toast' + (bad ? ' bad' : '');
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

async function api (path, opts = {}) {
  const headers = { 'Content-Type': 'application/json', ...opts.headers };
  const res = await fetch(API + path, { credentials: 'include', headers, ...opts });
  if (res.status === 401) { user = null; router(); return null; }
  if (res.status === 404 && opts.method !== 'GET') throw new Error('Not found.');
  const text = await res.text();
  let data; try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
  if (!res.ok) throw new Error(data && data.error ? data.error : 'Request failed (' + res.status + ').');
  return data;
}

function money (cents) {
  if (cents == null) return '-';
  const neg = cents < 0, v = Math.abs(cents);
  return (neg ? '-' : '') + '$' + Math.floor(v / 100) + '.' + String(v % 100).padStart(2, '0');
}
function date (s) { return s || '-'; }

// ---------- nav ----------
function shell (inner, title) {
  const me = user;
  return `
<header>
  <div class="brand">HARBOR &amp; PIN<span style="color:#93c5fd">E CLAIMS</span></div>
  <div class="user">${me ? me.name + ' <b>(' + me.role + ')' + (me.team ? ' \u2014 ' + me.team : '') + '</b>' : ''}</div>
  <div style="margin-left:auto;display:flex;align-items:center;gap:10px">
    ${FILM ? '<div class="film-banner"><span class="film-dot"></span>FILM MODE \u2014 demo runs by itself, nothing is kept</div>' : ''}
  </div>
</header>
<nav>
  <a href="/" data-nav ${location.pathname === '/' ? 'active' : ''}>Home</a>
  <a href="/claims" data-nav ${location.pathname.startsWith('/claims') && !location.pathname.startsWith('/claims/') ? 'active' : ''}>Claims</a>
  ${me && (me.role === 'SUPERVISOR' || me.role === 'AUDITOR') ? `<a href="/report" data-nav ${location.pathname === '/report' ? 'active' : ''}>Report</a>` : ''}
  <a href="#" onclick="appSignOut()" data-nav>Sign out</a>
</nav>
<main>${inner}</main>
${title ? '<footer>' + title + '</footer>' : ''}
`;
}

// ---------- sign in ----------
async function renderSignIn () {
  const people = await api('/people') || [];
  const byRole = {};
  for (const p of people) (byRole[p.role] = byRole[p.role] || []).push(p);
  const order = ['INTAKE', 'ADJUSTER', 'SUPERVISOR', 'AUDITOR'];
  const cards = order.map(r => {
    const ps = (byRole[r] || []).map(p => `
      <button class="person" onclick="appSignIn('${p.login}')" style="width:100%;text-align:left;padding:10px 14px;margin:6px 0;border-radius:8px;background:${p.left ? '#f3f4f6' : '#fff'};border:1px solid #e5e7eb;color:${p.left ? '#9ca3af' : '#1f2937'}" ${p.left ? 'disabled' : ''}>
        <div style="font-weight:700">${p.name}</div>
        <div class="tag">${p.login} \u2022 ${p.role}${p.team ? ' \u2022 ' + p.team : ''}${p.left ? ' \u2022 left ' + p.left : ''}</div>
      </button>
    `).join('');
    return `<div><h3 style="margin:20px 0 8px;font-size:12px;text-transform:uppercase;letter-spacing:0.1em;color:#6b7280">${r}</h3>${ps}</div>`;
  }).join('');
  document.getElementById('mount').innerHTML = shell(`
    <div class="card" style="max-width:700px;margin:40px auto;">
      <h2>Sign in</h2>
      <p class="small">There are no passwords \u2014 pick yourself from the roster.</p>
      ${cards}
    </div>
  `);
}

window.appSignIn = async (login) => {
  await api('/session', { method: 'POST', body: JSON.stringify({ userId: login }) });
  router();
};
window.appSignOut = async (e) => { if (e) e.preventDefault(); await api('/session/clear', { method: 'POST' }); user = null; router(); };

// ---------- claim list ----------
async function renderClaimsList () {
  const params = new URLSearchParams(location.search);
  const rows = await api('/claims' + (location.search ? '?' + params.toString() : '')) || [];
  const people = await api('/people') || [];
  const adjusters = people.filter(p => p.role === 'ADJUSTER' && !p.left);
  const offices = [...new Set(rows.map(r => r.office))].sort();
  const statuses = ['new', 'open', 'decided', 'closed'];

  const filterInputs = (name, values, cur) => values.map(v => `<label style="display:inline-block;margin-right:12px"><input type="radio" name="${name}" value="${v}" ${cur === v ? 'checked' : ''} onchange="appFilter('${name}', this.value)">${v}</label>`).join('');

  let htmlStr = `
  <div class="row" style="margin-bottom:12px">
    <div style="display:flex;gap:8px;align-items:center;flex:1">
      <input type="search" id="q" placeholder="Search customer, policy (last 4), claim" value="${params.get('q') || ''}" />
      <button class="primary" onclick="appSearch()">Search</button>
    </div>
    <div style="display:flex;gap:8px">
      <select id="status" onchange="appFilter('status', this.value)"><option value="">All status</option>${statuses.map(s => `<option value="${s}" ${params.get('status') === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <select id="office" onchange="appFilter('office', this.value)"><option value="">All offices</option>${offices.map(o => `<option value="${o}" ${params.get('office') === o ? 'selected' : ''}>${o}</option>`).join('')}</select>
    </div>
    <button onclick="appExport()">Export CSV</button>
    <a href="/" class="button-ish" style="font-size:13px">&#x25c0; Home</a>
  </div>
  <table>
    <thead><tr>
      <th style="width:24px"><input type="checkbox" id="checkall" /></th>
      <th>Claim</th><th>Customer</th><th>Policy</th><th>Office</th><th>Status</th><th>Loss</th><th>Reported</th><th>Adjuster</th><th style="text-align:right">Reserve</th><th style="text-align:right">Paid</th><th>&nbsp;</th>
    </tr></thead>
    <tbody>
  `;
  for (const r of rows) {
    htmlStr += `<tr class="${r.overdue ? 'overdue-row' : ''}" onclick="appOpenClaim('${r.id}')">
      <td><input type="checkbox" class="rowcheck" value="${r.id}" onclick="event.stopPropagation()" /></td>
      <td><span class="claim-id">${r.id}</span></td>
      <td>${r.customer}</td>
      <td><span class="mono">${r.policyId}</span></td>
      <td>${r.office}</td>
      <td><span class="badge ${r.status}">${r.status}</span></td>
      <td>${r.loss}</td>
      <td>${date(r.reported)}</td>
      <td>${r.adjusterId || '<span style="color:#9ca3af">unassigned</span>'}</td>
      <td style="text-align:right" class="mono">${money(r.reserveCents)}</td>
      <td style="text-align:right" class="mono">${r.paidCents == null ? '-' : money(r.paidCents)}</td>
      <td><span class="link">Open</span></td>
    </tr>`;
  }
  htmlStr += `</tbody></table>
  <div class="small" style="margin-top:8px">${rows.length} claim${rows.length !== 1 ? 's' : ''}${rows.some(r => r.overdue) ? ' \u2022 <span class="overdue">red = overdue (no activity in 30+ days)</span>' : ''}</div>
  `;
  document.getElementById('mount').innerHTML = shell(htmlStr);
  $('#checkall').onchange = () => { $$('.rowcheck').forEach(c => c.checked = $('#checkall').checked); };
}

window.appFilter = (name, value) => {
  const p = new URLSearchParams(location.search);
  if (value) p.set(name, value); else p.delete(name);
  history.pushState(null, '', '?' + p.toString());
  renderClaimsList();
};
window.appSearch = () => {
  const p = new URLSearchParams(location.search);
  const q = $('#q').value.trim();
  if (q) p.set('q', q); else p.delete('q');
  history.pushState(null, '', '?' + p.toString());
  renderClaimsList();
};
window.appExport = () => {
  const p = new URLSearchParams(location.search);
  location.href = '/api/claims/export?' + p.toString();
};
window.appOpenClaim = (id) => { history.pushState(null, '', '/claims/' + id); renderClaimDetail(); };

// ---------- claim detail ----------
async function renderClaimDetail () {
  const id = location.pathname.split('/').slice(2).join('/');
  try {
    var claim = await api('/claims/' + id);
    var payments = await api('/claims/' + id + '/payments') || [];
    var notes = await api('/claims/' + id + '/notes') || [];
    var history = await api('/claims/' + id + '/history') || [];
  } catch (e) { toast(e.message, true); return; }
  const me = user;
  const canWrite = me && (me.role === 'INTAKE' || me.role === 'SUPERVISOR' || (me.role === 'ADJUSTER' && (claim.adjusterId === me.login || (!claim.adjusterId && true))));
  const coveredHtml = claim.covered ? '<span class="badge covered">Covered by policy</span>' : '<span class="badge notcovered">Not covered</span>';
  const statuses = ['new', 'open', 'decided', 'closed'];
  const adjusters = (await api('/people') || []).filter(p => p.role === 'ADJUSTER' && !p.left);

  let htmlStr = `
  <div class="row" style="margin-bottom:10px"><a href="/claims${location.search ? '?' + new URLSearchParams(location.search).toString() : ''}" class="link">&#x25c0; Back to list</a> <span class="tag">Claim ${claim.id}</span></div>
  <div class="card">
    <div style="display:flex;gap:16px;align-items:flex-start">
      <div style="flex:1">
        <div style="display:flex;gap:10px;align-items:baseline;margin-bottom:8px"><span class="claim-id" style="font-size:22px">${claim.id}</span> <span class="badge ${claim.status}">${claim.status}</span> ${coveredHtml}</div>
        <div><b>Customer:</b> ${claim.customer} <span class="tag">(${claim.customerId})</span></div>
        <div><b>Policy:</b> <span class="mono">${claim.policyId}</span> <span class="tag">${claim.office}</span></div>
        <div><b>Adjuster:</b> ${claim.adjusterId || '<span style="color:#9ca3af">unassigned</span>'} ${claim.adjusterName ? '<span class="tag">(' + claim.adjusterName + ')</span>' : ''}</div>
        <div><b>Loss:</b> ${claim.loss} &nbsp; <b>Date of loss:</b> ${date(claim.lossDate)} &nbsp; <b>Reported:</b> ${date(claim.reported)}</div>
        <div><b>Place:</b> ${claim.place || '-'}</div>
        <div><b>What happened:</b> <div class="note">${claim.whatHappened || '-'}</div></div>
      </div>
      <div style="min-width:210px">
        <div class="stat"><div class="l">Reserve</div><div class="v mono">${money(claim.reserveCents)}</div></div>
        <div class="stat" style="margin-top:10px"><div class="l">Paid (net of recoveries)</div><div class="v mono">${claim.paidCents == null ? '-' : money(claim.paidCents)}</div></div>
        <div class="stat" style="margin-top:10px"><div class="l">Policy limit</div><div class="v mono">${claim.limitUsd != null ? '$' + claim.limitUsd : '-'}</div></div>
        <div class="stat" style="margin-top:10px"><div class="l">Deductible</div><div class="v mono">${claim.deductibleUsd != null ? '$' + claim.deductibleUsd : '-'}</div></div>
        ${claim.estimateCents != null ? `<div class="stat" style="margin-top:10px"><div class="l">Estimate</div><div class="v mono">${money(claim.estimateCents)}</div></div>` : ''}
      </div>
    </div>
  </div>
  <div class="row">
    <div style="flex:1">
      <div class="card">
        <h3>Payments</h3>
        <div style="display:flex;gap:8px;margin-bottom:10px">
          ${me && canWrite ? `<button class="primary" onclick="appPay('${claim.id}')">Make a payment</button>` : ''}
        </div>
        <table>
          <thead><tr><th>Date</th><th>Payee</th><th style="text-align:right">Amount</th><th>Status</th><th>Entered by</th><th>Signed by</th><th style="width:120px">&nbsp;</th></tr></thead>
          <tbody>
  `;
  for (const p of payments) {
    let actions = '';
    if (p.status === 'HELD' && me && me.role === 'SUPERVISOR' && p.enteredBy !== me.login) actions = `<button class="primary" style="padding:2px 8px" onclick="appApprove('${p.payment}')">Approve</button>`;
    htmlStr += `<tr><td>${date(p.date)}</td><td>${p.payee}</td><td style="text-align:right" class="mono">${money(p.amount_cents)}</td><td><span class="badge ${p.status === 'HELD' ? 'waiting' : p.status === 'ISSUED' ? 'paid' : 'void'}">${p.status === 'HELD' ? 'waiting' : p.status === 'ISSUED' ? 'paid' : 'void'}</span></td><td>${p.enteredBy}</td><td>${p.signedBy || '-'}</td><td>${actions}</td></tr>`;
  }
  htmlStr += `</tbody></table></div></div>
  <div style="flex:0 0 340px">
    <div class="card" style="margin-bottom:12px">
      <h3>Change</h3>
      ${me && canWrite ? `
      <div style="margin-bottom:10px"><label>Reserve</label> <input type="number" id="reserve" value="${claim.reserveCents == null ? '' : claim.reserveCents}" /> <button class="primary" onclick="appSetReserve('${claim.id}', ${claim.version})">Save</button></div>
      <div style="margin-bottom:10px"><label>Adjuster</label> <select id="adjuster"><option value="">unassigned</option>${adjusters.map(a => `<option value="${a.login}" ${claim.adjusterId === a.login ? 'selected' : ''}>${a.name} (${a.login})</option>`).join('')}</select> <button class="primary" onclick="appSetAdjuster('${claim.id}', ${claim.version})">Assign</button></div>
      <div style="margin-bottom:10px"><label>Status</label> <select id="status">${statuses.map(s => `<option value="${s}" ${claim.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select> <button class="primary" onclick="appSetStatus('${claim.id}', ${claim.version})">Save</button></div>
      ` : '<p class="small">You cannot change this claim.</p>'}
    </div>
    <div class="card">
      <h3>Add a note</h3>
      <textarea id="note" rows="4" style="width:100%;font:inherit;padding:6px;border:1px solid #cbd5e1;border-radius:6px"></textarea>
      <div style="margin-top:8px"><button class="primary" onclick="appAddNote('${claim.id}')">Save note</button></div>
    </div>
  </div>
  </div>
  <div class="card">
    <h3>History</h3>
    <table>
      <thead><tr><th>When</th><th>Who</th><th>Field</th><th>From</th><th>To</th></tr></thead>
      <tbody>
  `;
  for (const h of history) htmlStr += `<tr><td>${h.at.slice(0,16).replace('T',' ')}</td><td>${h.userId}</td><td>${h.field}</td><td>${escapeHtml(h.from)}</td><td>${escapeHtml(h.to)}</td></tr>`;
  htmlStr += `</tbody></table></div>`;
  document.getElementById('mount').innerHTML = shell(htmlStr);
}

function escapeHtml (s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

window.appSetReserve = async (claimId, version) => {
  const v = $('#reserve').value;
  try {
    await api('/claims/' + claimId, { method: 'PATCH', body: JSON.stringify({ version, reserveCents: Number(v) }) });
    toast('Reserve saved.');
    renderClaimDetail();
  } catch (e) { toast(e.message, true); }
};
window.appSetAdjuster = async (claimId, version) => {
  try {
    await api('/claims/' + claimId, { method: 'PATCH', body: JSON.stringify({ version, adjusterId: $('#adjuster').value || null }) });
    toast('Assigned.');
    renderClaimDetail();
  } catch (e) { toast(e.message, true); }
};
window.appSetStatus = async (claimId, version) => {
  try {
    await api('/claims/' + claimId, { method: 'PATCH', body: JSON.stringify({ version, status: $('#status').value }) });
    toast('Status updated.');
    renderClaimDetail();
  } catch (e) { toast(e.message, true); }
};
window.appAddNote = async (claimId) => {
  const note = $('#note').value;
  try {
    await api('/claims/' + claimId + '/notes', { method: 'POST', body: JSON.stringify({ note }) });
    $('#note').value = '';
    renderClaimDetail();
  } catch (e) { toast(e.message, true); }
};
window.appPay = async (claimId) => {
  const amount = prompt('Amount to pay out (cents, deductible already taken off):');
  if (amount == null) return;
  const payee = prompt('Payee:');
  if (!payee) return;
  try {
    const r = await api('/claims/' + claimId + '/payments', { method: 'POST', body: JSON.stringify({ amountCents: Number(amount), payee, key: 'film-' + claimId + '-' + Date.now() }) });
    toast('Payment ' + r.status + '.');
    renderClaimDetail();
  } catch (e) { toast(e.message, true); }
};
window.appApprove = async (paymentId) => {
  if (!confirm('Sign for this payment as a second signature?')) return;
  try {
    const r = await api('/payments/' + paymentId + '/approve', { method: 'POST' });
    toast('Payment approved.');
    renderClaimDetail();
  } catch (e) { toast(e.message, true); }
};

// ---------- home ----------
async function renderHome () {
  const me = user;
  const rows = await api('/claims' + (me.role === 'ADJUSTER' ? '?mine=1&sort=reserve' : '')) || [];
  const report = me.role === 'SUPERVISOR' || me.role === 'AUDITOR' ? await api('/report') : null;
  const open = rows.filter(r => r.status !== 'closed');
  const overdue = rows.filter(r => r.overdue);
  const reserve = open.reduce((s, r) => s + (r.reserveCents || 0), 0);
  const paid = rows.reduce((s, r) => s + (r.paidCents || 0), 0);

  let top = '';
  if (me.role === 'ADJUSTER') {
    const top3 = open.filter(r => r.overdue).slice(0, 3).concat(open.filter(r => !r.overdue).sort((a, b) => (b.reserveCents || 0) - (a.reserveCents || 0))).slice(0, 3);
    top = `<div class="card"><h3>The three that can't wait this morning</h3>
      ${top3.map(r => `<div style="display:flex;gap:10px;padding:8px 0;border-bottom:1px solid #eef0f3"><span class="claim-id">${r.id}</span> <span class="badge ${r.status}">${r.status}</span> <span style="flex:1">${r.customer}</span> <span class="mono">${money(r.reserveCents)} reserve</span> ${r.overdue ? '<span class="overdue">overdue</span>' : ''}</div>`).join('') || '<p>Nothing urgent.</p>'}</div>`;
  }
  let rep = '';
  if (report) {
    rep = `<div class="card"><h3>Team report (as of ${AS_OF})</h3>
      <div class="row">
        <div class="stat"><div class="l">Open claims</div><div class="v">${report.openClaims}</div></div>
        <div class="stat"><div class="l">Set aside (open reserves)</div><div class="v mono">${money(report.openReserveCents)}</div></div>
        <div class="stat"><div class="l">Paid (net, all claims)</div><div class="v mono">${money(report.paidCents)}</div></div>
        <div class="stat"><div class="l">Overdue</div><div class="v bad">${report.overdueClaims}</div></div>
      </div>
      <p class="small">Every number opens the rows behind it.</p>
      <div style="display:flex;gap:8px">
        <button onclick="appGoto('/claims?status=open')" class="link">Open claims</button>
        <button onclick="appGoto('/claims')" class="link">All claims</button>
      </div></div>`;
  }
  document.getElementById('mount').innerHTML = shell(`
    <div class="row">
      <div class="stat" style="flex:1"><div class="l">Your open claims</div><div class="v">${open.length}</div></div>
      <div class="stat" style="flex:1"><div class="l">Set aside</div><div class="v mono">${money(reserve)}</div></div>
      <div class="stat" style="flex:1"><div class="l">Paid (net)</div><div class="v mono">${money(paid)}</div></div>
      <div class="stat" style="flex:1"><div class="l">Overdue</div><div class="v bad">${overdue.length}</div></div>
    </div>
    ${top}
    ${rep}
    <div class="card">
      <h3>Claims${me.role === 'ADJUSTER' ? ' assigned to you' : ''}</h3>
      ${rows.map(r => `<div style="display:flex;gap:10px;padding:7px 0;border-bottom:1px solid #eef0f3"><span class="claim-id" onclick="appOpenClaim('${r.id}')">${r.id}</span> <span class="badge ${r.status}">${r.status}</span> <span style="flex:1"><span onclick="appOpenClaim('${r.id}')" class="link">${r.customer}</span></span> <span class="mono">${r.policyId}</span> <span style="text-align:right" class="mono">${money(r.reserveCents)}</span> ${r.overdue ? '<span class="overdue">overdue</span>' : ''}</div>`).join('') || '<p>No claims.</p>'}
    </div>
  `);
}

window.appGoto = (url) => { history.pushState(null, '', url); router(); };

// ---------- report ----------
async function renderReport () {
  const rep = await api('/report') || {};
  const me = user;
  let scope = '';
  if (me.role === 'ADJUSTER') scope = '?mine=1';
  else if (me.role === 'SUPERVISOR') scope = '?office=' + encodeURIComponent(me.team);
  const rows = await api('/claims' + scope) || [];
  document.getElementById('mount').innerHTML = shell(`
    <div class="card">
      <h3>Numbers for ${me.role === 'AUDITOR' ? 'everyone' : me.role === 'SUPERVISOR' ? 'your team (' + me.team + ')' : 'your claims'}</h3>
      <div class="row">
        <div class="stat"><div class="l">Open claims</div><div class="v">${rep.openClaims}</div></div>
        <div class="stat"><div class="l">Set aside (open reserves)</div><div class="v mono">${money(rep.openReserveCents)}</div></div>
        <div class="stat"><div class="l">Paid, net of recoveries</div><div class="v mono">${money(rep.paidCents)}</div></div>
        <div class="stat"><div class="l">Overdue (&gt;30 days quiet)</div><div class="v bad">${rep.overdueClaims}</div></div>
      </div>
      <p class="small">Click a number to open the rows behind it. As of ${AS_OF}.</p>
    </div>
    <div class="card">
      <h3>${rep.openClaims} open claim${rep.openClaims !== 1 ? 's' : ''}</h3>
      ${rows.filter(r => r.status !== 'closed').map(r => `<div style="display:flex;gap:10px;padding:7px 0;border-bottom:1px solid #eef0f3"><span class="claim-id">${r.id}</span> <span class="badge ${r.status}">${r.status}</span> <span style="flex:1">${r.customer}</span> <span class="mono">${r.policyId}</span> <span style="text-align:right">${money(r.reserveCents)}</span> ${r.overdue ? '<span class="overdue">overdue</span>' : ''}</div>`).join('') || '<p>None.</p>'}
    </div>
  `);
}

// ---------- router ----------
async function router () {
  const path = location.pathname;
  if (!user && path !== '/sign-in') { location.href = '/sign-in'; return; }
  if (user && path === '/sign-in') { location.href = '/'; return; }
  document.title = 'Harbor & Pine Claims';
  if (path === '/sign-in') return renderSignIn();
  if (path === '/') return renderHome();
  if (path === '/claims' || path === '/claims/') return renderClaimsList();
  if (path.startsWith('/claims/')) return renderClaimDetail();
  if (path === '/report') return renderReport();
  document.getElementById('mount').innerHTML = shell('<div class="card"><h2>Not found</h2></div>');
}

// ---------- film mode ----------
let ctx;
function audioCtx () {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (C) ctx = new C();
  }
  return ctx;
}
function tone (freq, dur, type = 'sine', vol = 0.06) {
  const c = audioCtx();
  if (!c) return;
  const t = c.currentTime;
  const o = c.createOscillator(); const g = c.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur / 1000);
  o.connect(g); g.connect(c.destination);
  o.start(t); o.stop(t + dur / 1000);
}
function ding () { tone(900, 120); }
function chime () { tone(700, 150); tone(1050, 150); }
function fanfare () { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 300, 'square', 0.05), i * 130)); }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function highlight (selector) {
  const el = $(selector);
  if (!el) return;
  el.style.transition = 'background 0.2s';
  el.style.background = '#fef3c7';
  setTimeout(() => { el.style.background = ''; }, 900);
}

async function startFilm () {
  const c = audioCtx();
  if (c) { try { await c.resume(); } catch (e) {} }
  try {
    await api('/__film_reset', { method: 'POST' });
  } catch (e) { /* reset best effort */ }
  await api('/session', { method: 'POST', body: JSON.stringify({ userId: 'gadeyemi' }) });
  user = await api('/me');
  fanfare();
  await sleep(700);
  router(); // home as gadeyemi
  await sleep(2500);
  ding(); highlight('.stat .v');
  await sleep(1500);

  const list = await api('/claims?mine=1&sort=reserve') || [];
  const top3 = list.filter(r => r.overdue).slice(0, 3);
  // open first urgent claim
  const first = top3[0] || list[0];
  history.pushState(null, '', '/claims/' + first.id);
  renderClaimDetail();
  await sleep(2500);
  chime();
  await sleep(1200);
  await api('/claims/' + first.id + '/notes', { method: 'POST', body: JSON.stringify({ note: 'Morning review: loss looks straightforward; keeping reserve where it is. Customer is waiting for word.' }) });
  ding();
  await sleep(1000);
  renderClaimDetail();
  await sleep(1800);

  // second claim: a payment within limit
  const second = list.find(r => r.id !== first.id) || list[1];
  history.pushState(null, '', '/claims/' + second.id);
  renderClaimDetail();
  await sleep(2000);
  ding();
  await api('/claims/' + second.id + '/payments', { method: 'POST', body: JSON.stringify({ amountCents: 300000, payee: 'Lakeside Drying & Restoration', key: 'film-pay-' + second.id }) });
  chime();
  await sleep(1500);
  renderClaimDetail();
  await sleep(1500);
  try { await api('/claims/' + second.id, { method: 'PATCH', body: JSON.stringify({ version: (await api('/claims/' + second.id)).version, status: 'closed' }) }); ding(); } catch (e) {}
  await sleep(1200);

  // third claim: over limit -> waiting, needs supervisor
  const third = list.find(r => r.id !== first.id && r.id !== second.id) || list[2];
  history.pushState(null, '', '/claims/' + third.id);
  renderClaimDetail();
  await sleep(2000);
  ding();
  await api('/claims/' + third.id + '/payments', { method: 'POST', body: JSON.stringify({ amountCents: 2500000, payee: 'Two Ladders Roofing', key: 'film-pay-' + third.id }) });
  await sleep(1200);
  renderClaimDetail();
  await sleep(1500);

  // supervisor approves
  await api('/session/clear', { method: 'POST' });
  await api('/session', { method: 'POST', body: JSON.stringify({ userId: 'cbellamy' }) });
  user = await api('/me');
  fanfare();
  await sleep(800);
  const pays = await api('/claims/' + third.id + '/payments') || [];
  const waiting = pays.find(p => p.status === 'HELD');
  if (waiting) {
    await api('/payments/' + waiting.id + '/approve', { method: 'POST' });
    chime();
    await sleep(1200);
    renderClaimDetail();
  }
  await sleep(1500);

  // back to adjuster, wrap up
  await api('/session/clear', { method: 'POST' });
  await api('/session', { method: 'POST', body: JSON.stringify({ userId: 'gadeyemi' }) });
  user = await api('/me');
  history.pushState(null, '', '/');
  router();
  fanfare();
  await sleep(2500);

  // nothing is kept: reset for the next morning, then show the fresh desk
  await api('/__film_reset', { method: 'POST' });
  await api('/session', { method: 'POST', body: JSON.stringify({ userId: 'gadeyemi' }) });
  user = await api('/me');
  history.pushState(null, '', '/');
  router();
  ding();
  await sleep(2500);
}

window.addEventListener('popstate', router);
async function appInit () {
  const me = await api('/me');
  if (me) user = me;
  router();
  if (FILM) startFilm();
}
appInit();
