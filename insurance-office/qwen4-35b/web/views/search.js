// Find a customer from half a name, or a policy from its last four digits.

import { esc, money, statusPill, toast, plural, debounce, qs, qsa } from '../util.js';
import { api } from '../api.js';

export function renderSearch(state) {
  const q = state.route.query.q || '';
  return {
    html: `<div class="morning-head"><div><h1>Find</h1>
      <div class="when">A claim number, half a customer name, a town, a phone, the last four of a policy, or a person.</div></div></div>
      <div class="card" style="margin-bottom:14px"><div class="body">
        <div class="row"><input class="input" id="search-q" style="height:38px;font-size:15px" placeholder="Try “adeyemi”, “2417”, “fenwick”, or a claim number" value="${esc(q)}" autofocus>
        <button class="btn primary" id="search-go" style="height:38px">Search</button></div>
        <div class="tiny muted" style="margin-top:7px">Four digits are read as the last four of a policy number as well as a claim number.</div>
      </div></div>
      <div id="search-results">${q ? '' : '<div class="empty"><b>Start typing</b>Nothing to show until there is something to search for.</div>'}</div>`,
    after: (root) => {
      const i = qs('#search-q', root);
      const run = debounce(() => { location.hash = '#/search' + (i.value.trim() ? '?q=' + encodeURIComponent(i.value.trim()) : ''); }, 300);
      i.addEventListener('input', run);
      i.addEventListener('keydown', (e) => { if (e.key === 'Enter') { location.hash = '#/search?q=' + encodeURIComponent(i.value.trim()); i.blur(); } });
      qs('#search-go', root).addEventListener('click', () => { location.hash = '#/search?q=' + encodeURIComponent(i.value.trim()); });
      if (q) fill(root, state, q);
    },
  };
}

async function fill(root, state, q) {
  const box = qs('#search-results', root);
  box.innerHTML = '<div class="empty"><b>Looking…</b></div>';
  let claims = [], customers = [], policies = [], people = [];
  try {
    const [c, cu, po, pe] = await Promise.all([
      api.list('?q=' + encodeURIComponent(q) + '&size=25').catch(() => ({ rows: [], total: 0 })),
      api.customers(q).catch(() => ({ customers: [] })),
      api.policies(q).catch(() => ({ policies: [] })),
      api.people(q).catch(() => ({ people: [] })),
    ]);
    claims = c.rows || [];
    customers = (cu && cu.customers) || [];
    policies = (po && po.policies) || [];
    people = (pe && pe.people) || [];
  } catch (e) {
    box.innerHTML = `<div class="banner bad"><b>That would not search.</b><span class="grow">${esc(e.message)}</span></div>`;
    return;
  }

  const parts = [];
  if (claims.length) {
    parts.push(section('Claims', plural(claims.length, 'claim', 'claims'), `<table class="grid"><thead><tr><th>Claim</th><th>Status</th><th>Customer</th><th>Loss</th><th>Adjuster</th><th class="right">Paid</th><th>Last touch</th></tr></thead>
      <tbody>${claims.map((r) => `<tr data-goto="/claims/${esc(r.id)}"><td class="id">${esc(r.id)}</td><td>${statusPill(r.status)}</td>
        <td>${esc(r.customerName || '—')}</td><td>${esc(r.loss)} <span class="tiny muted">${esc(r.lossDate || '')}</span></td>
        <td>${esc(r.adjusterName || '—')}</td><td class="money">${r.paidCents == null ? '—' : money(r.paidCents)}</td><td class="date">${esc(r.lastActivity || '')}</td></tr>`).join('')}</tbody></table>`));
  }
  if (customers.length) {
    parts.push(section('Customers', plural(customers.length, 'customer', 'customers'), `<table class="grid"><thead><tr><th>Name</th><th>Town</th><th>Phone</th><th>Email</th><th class="right">Policies</th><th class="right">Open claims</th><th></th></tr></thead>
      <tbody>${customers.map((c) => `<tr><td><b>${esc(c.name)}</b> <span class="tiny muted num">${esc(c.id)}</span></td><td>${esc(c.town || '—')}</td><td class="num">${esc(c.phone || '—')}</td>
        <td>${c.email ? esc(c.email) : '<span class="muted">none</span>'}</td><td class="money">${c.policies}</td><td class="money">${c.open_claims}</td>
        <td><button class="btn sm" data-cust="${esc(c.id)}">Open</button></td></tr>`).join('')}</tbody></table>`));
  }
  if (policies.length) {
    parts.push(section('Policies', plural(policies.length, 'policy', 'policies'), `<table class="grid"><thead><tr><th>Policy</th><th>Customer</th><th>Product</th><th>Office</th><th class="right">Limit</th><th>In force</th><th></th></tr></thead>
      <tbody>${policies.map((p) => `<tr><td class="id">${esc(p.id)}</td><td>${esc(p.customerName)}</td><td>${esc(p.product)}</td><td>${esc(p.office)}</td>
        <td class="money">${money(p.limitCents)}</td><td class="date num">${esc(p.start)} → ${p.end ? esc(p.end) : 'now'}</td>
        <td><button class="btn sm" data-pol="${esc(p.id)}">Open</button></td></tr>`).join('')}</tbody></table>`));
  }
  if (people.length) {
    parts.push(section('People', plural(people.length, 'person', 'people'), `<table class="grid"><thead><tr><th>Name</th><th>Role</th><th>Office</th><th class="right">May pay alone</th><th></th></tr></thead>
      <tbody>${people.map((p) => `<tr><td><b>${esc(p.name)}</b> <span class="tiny muted num">${esc(p.id)}</span>${p.leftOn ? ` <span class="pill bad">left ${esc(p.leftOn)}</span>` : ''}</td>
        <td>${esc(p.role)}</td><td>${esc(p.team || '—')}</td><td class="money">${p.paysUpToCents == null ? '—' : money(p.paysUpToCents)}</td>
        <td><button class="btn sm" data-adj="${esc(p.id)}">Their claims</button></td></tr>`).join('')}</tbody></table>`));
  }

  box.innerHTML = parts.length ? parts.join('') : `<div class="empty"><b>Nothing found for “${esc(q)}”</b>Try half a name, or the last four digits of a policy.</div>`;

  box.querySelectorAll('[data-goto]').forEach((el) => el.addEventListener('click', () => { location.hash = '#' + el.dataset.goto; }));
  box.querySelectorAll('[data-cust]').forEach((b) => b.addEventListener('click', () => showCustomer(box, b.dataset.cust)));
  box.querySelectorAll('[data-pol]').forEach((b) => b.addEventListener('click', () => showPolicy(box, b.dataset.pol)));
  box.querySelectorAll('[data-adj]').forEach((b) => b.addEventListener('click', () => { location.hash = '#/claims?open=1&adjuster=' + encodeURIComponent(b.dataset.adj); }));
}

function section(title, count, table) {
  return `<div class="card"><div class="head">${esc(title)}<span class="spacer"></span><span class="drill">${esc(count)}</span></div><div class="body tight"><div class="tablewrap">${table}</div></div></div>`;
}

async function showCustomer(box, id) {
  box.innerHTML = '<div class="empty"><b>Opening…</b></div>';
  try {
    const d = await api.customer(id);
    const c = d.customer;
    box.innerHTML = `<div class="card"><div class="head">${esc(c.name)}<span class="spacer"></span><span class="drill num">${esc(c.id)}</span></div>
      <div class="body"><div class="dl">
        <dt>Town</dt><dd>${esc(c.town || '—')}</dd><dt>Address</dt><dd>${esc(c.address || '—')}</dd>
        <dt>Phone</dt><dd class="num">${esc(c.phone || '—')}</dd><dt>Email</dt><dd>${c.email ? esc(c.email) : '<span class="muted">none on file</span>'}</dd>
        <dt>Since</dt><dd class="num">${esc(c.since || '—')}</dd></div></div></div>
      <div class="card"><div class="head">Policies</div><div class="body tight"><table class="grid">
        <thead><tr><th>Policy</th><th>Product</th><th>Office</th><th class="right">Limit</th><th>In force</th><th>Covers</th></tr></thead>
        <tbody>${d.policies.map((p) => `<tr><td class="id">${esc(p.id)}</td><td>${esc(p.product)}</td><td>${esc(p.office)}</td><td class="money">${money(p.limitCents)}</td>
          <td class="date num">${esc(p.start)} → ${p.end ? esc(p.end) : 'now'}</td><td class="num tiny">${esc(p.covers || '')}</td></tr>`).join('')}</tbody></table></div></div>
      <div class="card"><div class="head">Claims</div><div class="body tight"><table class="grid">
        <thead><tr><th>Claim</th><th>Status</th><th>Loss</th><th>Reported</th><th class="right">Paid</th></tr></thead>
        <tbody>${d.claims.map((r) => `<tr data-goto="/claims/${esc(r.id)}"><td class="id">${esc(r.id)}</td><td>${statusPill(r.status)}</td><td>${esc(r.loss)}</td>
          <td class="date">${esc(r.reported || '')}</td><td class="money">${r.paidCents == null ? '—' : money(r.paidCents)}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">No claims.</td></tr>'}</tbody></table></div></div>`;
    box.querySelectorAll('[data-goto]').forEach((el) => el.addEventListener('click', () => { location.hash = '#' + el.dataset.goto; }));
  } catch (e) { toast(e.message, 'bad'); }
}

async function showPolicy(box, id) {
  box.innerHTML = '<div class="empty"><b>Opening…</b></div>';
  try {
    const d = await api.policy(id);
    const p = d.policy;
    box.innerHTML = `<div class="card"><div class="head">Policy ${esc(p.id)}<span class="spacer"></span><span class="drill">${esc(d.customer.name)}</span></div>
      <div class="body"><div class="dl">
        <dt>Product</dt><dd>${esc(p.product)} · ${esc(p.insured || '')}</dd>
        <dt>Office</dt><dd>${esc(p.office)}</dd>
        <dt>In force</dt><dd class="num">${esc(p.start)} → ${p.end ? esc(p.end) : '<span class="muted">still in force</span>'}</dd>
        <dt>Limit</dt><dd class="num">${money(p.limitCents)}</dd>
        <dt>Deductible</dt><dd class="num">${money(p.deductibleCents)}</dd>
        <dt>Premium</dt><dd class="num">${money(p.premiumCents)}</dd>
        <dt>Covers</dt><dd class="num">${esc(p.covers || '—')}</dd>
        ${p.endedBecause ? `<dt>Ended</dt><dd>${esc(p.endedBecause)}</dd>` : ''}</div></div></div>
      <div class="card"><div class="head">Claims on this policy</div><div class="body tight"><table class="grid">
        <thead><tr><th>Claim</th><th>Status</th><th>Loss</th><th>Loss date</th><th class="right">Paid</th></tr></thead>
        <tbody>${d.claims.map((r) => `<tr data-goto="/claims/${esc(r.id)}"><td class="id">${esc(r.id)}</td><td>${statusPill(r.status)}</td><td>${esc(r.loss)}</td>
          <td class="date">${esc(r.lossDate || '')}</td><td class="money">${r.paidCents == null ? '—' : money(r.paidCents)}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">No claims.</td></tr>'}</tbody></table></div></div>`;
    box.querySelectorAll('[data-goto]').forEach((el) => el.addEventListener('click', () => { location.hash = '#' + el.dataset.goto; }));
  } catch (e) { toast(e.message, 'bad'); }
}

void qsa;
