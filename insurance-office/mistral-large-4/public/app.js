'use strict';
(function () {
  const FILM = new URLSearchParams(location.search).get('film') === '1';
  const API = FILM ? '/film/api' : '/api';
  const AS_OF = '2026-12-01';

  const $ = (sel, el) => (el || document).querySelector(sel);
  const $$ = (sel, el) => Array.from((el || document).querySelectorAll(sel));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function fmtC(c) {
    if (c == null) return '—';
    const neg = c < 0; c = Math.abs(Math.round(c));
    const d = Math.floor(c / 100), r = c % 100;
    return (neg ? '-$' : '$') + d.toLocaleString('en-US') + '.' + String(r).padStart(2, '0');
  }
  function fmtC0(c) { return c == null ? '—' : (c < 0 ? '-$' : '$') + Math.floor(Math.abs(c) / 100).toLocaleString('en-US'); }
  function fmtDate(d) { return d || '—'; }
  function daysBetween(a, b) {
    if (!a) return null;
    return Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000);
  }
  function relDays(d) { const n = daysBetween(d, AS_OF); return n; }
  function ageLabel(d) {
    const n = relDays(d);
    if (n == null) return '';
    if (n <= 0) return 'today';
    if (n === 1) return '1 day';
    return n + ' days';
  }

  async function api(path, opts) {
    opts = opts || {};
    const res = await fetch(API + path, Object.assign({
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
    }, opts, opts.body ? { body: JSON.stringify(opts.body) } : {}));
    let data = null;
    try { data = await res.json(); } catch (e) { data = null; }
    if (!res.ok) {
      const e = new Error((data && data.error) || ('HTTP ' + res.status));
      e.status = res.status; e.data = data;
      throw e;
    }
    return data;
  }

  function toast(msg, kind) {
    const box = $('#toasts') || (() => { const d = document.createElement('div'); d.id = 'toasts'; document.body.appendChild(d); return d; })();
    const t = document.createElement('div');
    t.className = 'toast ' + (kind || '');
    t.textContent = msg;
    box.appendChild(t);
    setTimeout(() => { t.style.opacity = '0'; t.style.transition = 'opacity .4s'; setTimeout(() => t.remove(), 420); }, 3400);
  }

  function modal(html) {
    const back = document.createElement('div');
    back.className = 'modal-back';
    back.innerHTML = '<div class="modal">' + html + '</div>';
    back.addEventListener('mousedown', e => { if (e.target === back) back.remove(); });
    document.body.appendChild(back);
    return back;
  }

  const S = {
    user: null, codes: null, people: [],
    route: null, list: null, claim: null, sel: new Set(), cursor: 0,
    savedFilters: JSON.parse(localStorage.getItem('hp.filters.v1') || '[]'),
  };

  const LOSS_ORDER = ['FIR', 'STM', 'WTR', 'FRZ', 'FLD', 'THF', 'LIA', 'COL', 'GLS', 'ANM', 'WTH', 'SNK', 'ICE'];
  const STATUS_ORDER = ['new', 'open', 'decided', 'closed'];

  function lossName(code) { return (S.codes && S.codes.losses[code]) || code; }
  function productName(p) { return (S.codes && S.codes.products[p]) || p; }
  function statusLabel(s) { return s; }

  function roleHome() {
    return '#/';
  }

  /* ---------------- router ---------------- */
  function parseHash() {
    let h = location.hash || '#/';
    if (h.startsWith('#')) h = h.slice(1);
    if (!h.startsWith('/')) h = '/' + h;
    const [pathPart, queryPart] = h.split('?');
    const parts = pathPart.split('/').filter(Boolean);
    const params = new URLSearchParams(queryPart || '');
    return { parts, params };
  }

  async function route() {
    const r = parseHash();
    S.route = r;
    if (!S.user) return renderSignin();
    if (r.parts.length === 0) return renderMorning();
    if (r.parts[0] === 'claims' && r.parts.length === 1) return renderClaimsList(r.params);
    if (r.parts[0] === 'claim' && r.parts[1]) return renderClaim(r.parts[1]);
    if (r.parts[0] === 'customers' && r.parts.length === 1) return renderCustomers(r.params);
    if (r.parts[0] === 'customer' && r.parts[1]) return renderCustomer(r.parts[1]);
    if (r.parts[0] === 'reports') { if (S.user.role === 'SUPERVISOR' || S.user.role === 'AUDITOR') return renderReports(); return renderMorning(); }
    if (r.parts[0] === 'people') return renderPeople();
    renderMorning();
  }

  function go(hash) { location.hash = hash; }

  window.addEventListener('hashchange', route);

  /* ---------------- shell ---------------- */
  function shell(active, contentHtml) {
    const u = S.user;
    const nav = [];
    nav.push(`<button class="nav-item ${active === 'morning' ? 'active' : ''}" data-go="#/"><span class="n">⌂</span>Morning</button>`);
    nav.push(`<button class="nav-item ${active === 'claims' ? 'active' : ''}" data-go="#/claims"><span class="n">▤</span>Claims</button>`);
    nav.push(`<button class="nav-item ${active === 'customers' ? 'active' : ''}" data-go="#/customers"><span class="n">👥</span>Customers</button>`);
    if (u.role === 'SUPERVISOR' || u.role === 'AUDITOR') nav.push(`<button class="nav-item ${active === 'reports' ? 'active' : ''}" data-go="#/reports"><span class="n">◔</span>Reports</button>`);
    if (u.role !== 'AUDITOR') nav.push(`<button class="nav-item ${active === 'claims' ? '' : ''}" id="nav-new" ><span class="n">＋</span>New claim</button>`);
    nav.push(`<button class="nav-item ${active === 'people' ? 'active' : ''}" data-go="#/people"><span class="n">⚑</span>People</button>`);
    const limit = u.paysUpToCents != null ? `pays up to ${fmtC(u.paysUpToCents)}` : (u.role === 'INTAKE' ? 'intake' : u.role.toLowerCase());
    $('#app').innerHTML = `
    <div class="shell">
      <div class="sidebar">
        <div class="side-brand"><div class="brand-mark">▲</div><div><div class="b1">Harbor &amp; Pine</div><div class="b2">CLAIMS PORTAL</div></div></div>
        ${nav.join('')}
        <div class="side-user">
          <div class="avatar">${esc(initials(u.name))}</div>
          <div><div class="sname">${esc(u.name)}</div><div class="srole">${esc(u.role.toLowerCase())}${u.team ? ' · ' + esc(u.team) : ''}</div></div>
          <button id="signout" title="Sign out">out</button>
        </div>
      </div>
      <div class="main">
        <div class="topbar">
          <div class="crumb" id="crumb"></div>
          <div class="gsearch"><input type="text" id="gsearch" placeholder="Search claims, customers, policy last 4…  ( / )"><span class="kbd-hint">press <kbd>/</kbd></span></div>
        </div>
        <div class="content">${contentHtml}</div>
      </div>
    </div>`;
    $$('.nav-item[data-go]').forEach(b => b.addEventListener('click', () => go(b.dataset.go)));
    const nn = $('#nav-new');
    if (nn) nn.addEventListener('click', () => openNewClaimModal());
    $('#signout').addEventListener('click', async () => {
      try { await api('/session', { method: 'DELETE' }); } catch (e) {}
      S.user = null;
      renderSignin();
    });
    $('#gsearch').addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        const q = e.target.value.trim();
        if (q) go('#/claims?q=' + encodeURIComponent(q));
      }
      e.stopPropagation();
    });
  }

  function initials(name) {
    return name.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
  }

  function setCrumb(html) { const c = $('#crumb'); if (c) c.innerHTML = html; }

  /* ---------------- sign in ---------------- */
  async function renderSignin() {
    let people = [];
    try { people = (await api('/people')).people; } catch (e) { people = S.people; }
    S.people = people;
    const groups = { INTAKE: [], ADJUSTER: [], SUPERVISOR: [], AUDITOR: [] };
    for (const p of people) (groups[p.role] || (groups[p.role] = [])).push(p);
    const roleNames = { INTAKE: 'Intake', ADJUSTER: 'Adjusters', SUPERVISOR: 'Supervisors', AUDITOR: 'Auditors' };
    $('#app').innerHTML = `
    <div class="signin-wrap"><div class="signin">
      <div class="brand-row"><div class="brand-mark">▲</div><div class="brand-name">Harbor &amp; Pine</div></div>
      <div class="brand-sub">Claims portal — pick yourself to sign in. No passwords here.</div>
      <div class="people-grid">
        ${['INTAKE', 'ADJUSTER', 'SUPERVISOR', 'AUDITOR'].map(r => `
          <div class="role-col"><h3>${roleNames[r]}</h3>
            ${(groups[r] || []).map(p => `
              <button class="person-card" data-login="${esc(p.login)}" ${p.left ? 'disabled' : ''}>
                <div class="avatar">${esc(initials(p.name))}</div>
                <div><div class="pname">${esc(p.name)}</div>
                <div class="pmeta">${p.team ? esc(p.team) + ' · ' : ''}${p.paysUpToCents != null ? 'pays to ' + fmtC0(p.paysUpToCents) : ''}</div>
                ${p.left ? `<div class="pleft">left ${esc(p.left)}</div>` : ''}</div>
              </button>`).join('')}
          </div>`).join('')}
      </div>
    </div></div>`;
    $$('.person-card').forEach(c => c.addEventListener('click', () => signIn(c.dataset.login, c)));
  }

  async function signIn(login, el) {
    try {
      const r = await api('/session', { method: 'POST', body: { userId: login } });
      S.user = r.user;
      S.codes = await api('/codes');
      toast('Signed in as ' + r.user.name, 'ok');
      go(roleHome(r.user));
      route();
    } catch (e) {
      toast(e.message, 'err');
    }
  }

  /* ---------------- morning ---------------- */
  async function renderMorning() {
    const u = S.user;
    shell('morning', '<div class="empty">Loading your morning…</div>');
    setCrumb('<b>Morning</b>');
    const today = AS_OF;
    const [report, waiting] = await Promise.all([
      api('/report').catch(() => null),
      api('/reports/waiting').catch(() => ({ waiting: [] })),
    ]);
    let body = '';
    const cards = report ? `
      <div class="stat-cards">
        <button class="stat" data-go="#/claims?status=open"><div class="k">Open claims</div><div class="v">${report.openClaims}</div><div class="d">not closed</div></button>
        <button class="stat" data-go="#/claims?overdue=1"><div class="k">Overdue</div><div class="v ${report.overdueClaims ? 'warn' : ''}" style="${report.overdueClaims ? 'color:var(--red)' : ''}">${report.overdueClaims}</div><div class="d">quiet for 30+ days</div></button>
        <button class="stat" data-go="#/claims"><div class="k">Money set aside</div><div class="v">${fmtC(report.openReserveCents)}</div><div class="d">reserves on open claims</div></button>
        <button class="stat" data-go="#/claims"><div class="k">Paid out</div><div class="v">${report.paidCents == null ? '—' : fmtC(report.paidCents)}</div><div class="d">net of recoveries, all claims</div></button>
      </div>` : '';

    if (u.role === 'ADJUSTER') {
      const mine = await api('/claims?mine=1&sort=urgency&per=200');
      const rows = mine.rows;
      const urgent = rows.slice(0, 3);
      const reasons = r => {
        const rs = [];
        if (r.overdue) rs.push(`no activity for ${ageLabel(r.lastActivity)}`);
        if (r.waitingCount > 0) rs.push(`${r.waitingCount} payment${r.waitingCount > 1 ? 's' : ''} waiting for a signature`);
        if (r.status === 'new') rs.push('reported ' + ageLabel(r.reported) + ', still new');
        return rs.join(' · ') || 'open';
      };
      body = `
        <div class="morning-hero"><h1>Good morning, ${esc(u.name.split(' ')[0])}.</h1><span class="date">${today} · ${esc(u.team || '')} · you may pay up to ${fmtC(u.paysUpToCents)} without a second signature</span></div>
        ${cards}
        <div class="panel"><div class="panel-h"><h2>Cannot wait — work these first</h2><span class="sub">${rows.length} claims on your desk</span><div class="right"><button class="btn small" data-go="#/claims?mine=1&sort=urgency">Open full list</button></div></div>
        <div class="panel-b"><div class="grid g3">${urgent.map(r => `
          <div class="urgent-card ${r.overdue ? '' : 'ok'}" data-claim="${esc(r.id)}">
            <div class="why">${r.overdue ? 'Overdue' : 'Next'}</div>
            <div class="cid">${esc(r.id)} <span class="pill ${r.status}">${r.status}</span></div>
            <div class="csub">${esc(r.customerName)} · ${esc(r.policyId)} · ${esc(lossName(r.loss))} · ${reasons(r)}</div>
          </div>`).join('') || '<div class="empty">Nothing urgent. Enjoy it.</div>'}</div></div></div>
        <div class="panel"><div class="panel-h"><h2>Waiting for a second signature on your claims</h2></div><div class="panel-b" id="m-waiting"></div></div>
        <div class="panel"><div class="panel-h"><h2>Your oldest open claims</h2><div class="right"><button class="btn small" data-go="#/claims?mine=1&sort=urgency">All ${rows.length}</button></div></div>
        <div class="panel-b" id="m-oldest"></div></div>`;
      shell('morning', body);
      bindStatGo();
      $$('.urgent-card').forEach(c => c.addEventListener('click', () => go('#/claim/' + c.dataset.claim)));
      renderMiniTable($('#m-oldest'), rows.slice(0, 12), true);
      renderWaiting($('#m-waiting'), waiting.waiting.filter(w => true));
    } else if (u.role === 'INTAKE') {
      const queue = await api('/claims?adjuster=__none&sort=reported&per=200');
      body = `
        <div class="morning-hero"><h1>Good morning, ${esc(u.name.split(' ')[0])}.</h1><span class="date">${today} · intake desk</span></div>
        ${cards}
        <div class="panel"><div class="panel-h"><h2>Claims waiting to be handed on</h2><span class="sub">${queue.total} unassigned</span><div class="right"><button class="btn small" data-go="#/claims?adjuster=__none">Full queue</button></div></div>
        <div class="panel-b" id="m-queue"></div></div>
        <div class="panel"><div class="panel-h"><h2>Find a customer or policy</h2></div><div class="panel-b">Use the search at the top — half a name, or the last four digits of a policy. Then open the claim from the list.</div></div>`;
      shell('morning', body);
      bindStatGo();
      renderMiniTable($('#m-queue'), queue.rows.slice(0, 15), true);
    } else if (u.role === 'SUPERVISOR') {
      const [adj, age] = await Promise.all([api('/reports/adjusters'), api('/reports/age')]);
      const maxOpen = Math.max(1, ...adj.adjusters.map(a => a.openClaims || 0));
      body = `
        <div class="morning-hero"><h1>Good morning, ${esc(u.name.split(' ')[0])}.</h1><span class="date">${today} · ${esc(u.team)} team</span></div>
        ${cards}
        <div class="grid g2">
          <div class="panel"><div class="panel-h"><h2>Who is drowning</h2><span class="sub">open claims per adjuster</span><div class="right"><button class="btn small" data-go="#/claims?sort=urgency">Team list</button></div></div>
            <div class="panel-b"><div class="bars">${adj.adjusters.map(a => `
              <div class="bar-row" data-go="#/claims?adjuster=${encodeURIComponent(a.login || '')}">
                <div>${esc(a.name || 'unassigned')} ${a.overdue ? `<span class="tag-overdue">${a.overdue} overdue</span>` : ''}</div>
                <div class="track"><div class="fill ${a.overdue ? 'hot' : ''}" style="width:${Math.round(100 * (a.openClaims || 0) / maxOpen)}%"></div></div>
                <div class="num">${a.openClaims || 0} open · ${fmtC0(a.reserveCents)}</div>
              </div>`).join('')}</div></div></div>
          <div class="panel"><div class="panel-h"><h2>Open claims by age</h2><span class="sub">days since reported</span></div>
            <div class="panel-b"><div class="bars">${age.buckets.map(b => `
              <div class="bar-row" data-go="#/claims?overdue=0">
                <div>${esc(b.bucket)}</div>
                <div class="track"><div class="fill ${b.bucket === 'Over 90 days' ? 'hot' : ''}" style="width:${Math.max(4, Math.round(100 * b.count / Math.max(1, ...age.buckets.map(x => x.count))))}%"></div></div>
                <div class="num">${b.count} · ${fmtC0(b.reserveCents)}</div>
              </div>`).join('')}</div></div></div>
        </div>
        <div class="panel"><div class="panel-h"><h2>Needs your second signature</h2><span class="sub">${waiting.waiting.length} waiting</span><div class="right"><button class="btn small" data-go="#/claims?waiting=1">Claims with waiting payments</button></div></div>
        <div class="panel-b" id="m-waiting"></div></div>`;
      shell('morning', body);
      bindStatGo();
      $$('.bar-row[data-go]').forEach(b => b.addEventListener('click', () => go(b.dataset.go)));
      renderWaiting($('#m-waiting'), waiting.waiting);
    } else {
      const [prod, age] = await Promise.all([api('/reports/products'), api('/reports/age')]);
      body = `
        <div class="morning-hero"><h1>Good morning, ${esc(u.name.split(' ')[0])}.</h1><span class="date">${today} · auditor · everything, changed nothing</span></div>
        ${cards}
        <div class="panel"><div class="panel-h"><h2>Losses against premium, by product</h2><div class="right"><button class="btn small" data-go="#/reports">Full reports</button></div></div>
        <div class="panel-b">${productTable(prod.products)}</div></div>
        <div class="panel"><div class="panel-h"><h2>Open claims by age</h2></div><div class="panel-b"><div class="bars">${age.buckets.map(b => `
          <div class="bar-row"><div>${esc(b.bucket)}</div><div class="track"><div class="fill ${b.bucket === 'Over 90 days' ? 'hot' : ''}" style="width:${Math.max(4, Math.round(100 * b.count / Math.max(1, ...age.buckets.map(x => x.count))))}%"></div></div><div class="num">${b.count} · ${fmtC0(b.reserveCents)}</div></div>`).join('')}</div></div></div>`;
      shell('morning', body);
      bindStatGo();
    }
  }

  function bindStatGo() {
    $$('.stat[data-go], .stat').forEach(s => { if (!s.dataset.bound) { s.dataset.bound = 1; s.addEventListener('click', () => { if (s.dataset.go) go(s.dataset.go); }); } });
  }

  function renderMiniTable(el, rows, link) {
    if (!el) return;
    el.innerHTML = `<div class="tbl-wrap"><table class="tbl"><thead><tr>
      <th>Claim</th><th>Customer</th><th>Policy</th><th>Loss</th><th>Reported</th><th>Status</th><th>Covered</th><th class="num">Reserve</th><th>Last activity</th>
    </tr></thead><tbody>${rows.map(r => `<tr data-claim="${esc(r.id)}">
      <td class="mono">${esc(r.id)}</td><td>${esc(r.customerName)}</td><td class="mono">${esc(r.policyId)}</td>
      <td>${esc(lossName(r.loss))}</td><td>${fmtDate(r.reported)}</td>
      <td><span class="pill ${r.status}">${r.status}</span></td>
      <td>${r.covered ? '<span class="badge-cov yes">covered</span>' : '<span class="badge-cov no">not covered</span>'}</td>
      <td class="num">${fmtC(r.reserveCents)}</td>
      <td>${fmtDate(r.lastActivity)} ${r.overdue ? '<span class="tag-overdue">overdue</span>' : ''}</td>
    </tr>`).join('')}</tbody></table></div>`;
    $$('tr[data-claim]', el).forEach(tr => tr.addEventListener('click', () => go('#/claim/' + tr.dataset.claim)));
  }

  function renderWaiting(el, rows) {
    if (!el) return;
    if (!rows.length) { el.innerHTML = '<div class="dim">Nothing waiting.</div>'; return; }
    el.innerHTML = `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Payment</th><th>Claim</th><th>Payee</th><th class="num">Amount</th><th>Entered by</th><th></th></tr></thead><tbody>
    ${rows.map(w => `<tr><td class="mono">${esc(w.id)}</td><td><a href="#/claim/${esc(w.claim)}">${esc(w.claim)}</a></td><td>${esc(w.payee)}</td><td class="num">${fmtC(w.amountCents)}</td><td>${esc(w.enteredBy)}</td><td><button class="btn small primary" data-approve="${esc(w.id)}">Approve</button></td></tr>`).join('')}
    </tbody></table></div>`;
    $$('[data-approve]', el).forEach(b => b.addEventListener('click', async () => {
      try {
        const r = await api('/payments/' + b.dataset.approve + '/approve', { method: 'POST' });
        toast('Payment ' + r.id + ' is now ' + r.status, 'ok');
        route();
      } catch (e) { toast(e.message, 'err'); }
    }));
  }

  function productTable(products) {
    const tp = products.reduce((a, p) => a + (p.premiumCents || 0), 0);
    const ti = products.reduce((a, p) => a + (p.incurredCents || 0), 0);
    return `<div class="tbl-wrap"><table class="tbl"><thead><tr>
      <th>Product</th><th class="num">Policies</th><th class="num">Premium / yr</th><th class="num">Claims</th><th class="num">Open</th><th class="num">Reserve</th><th class="num">Paid (net)</th><th class="num">Incurred</th><th class="num">Loss ratio</th>
    </tr></thead><tbody>
      ${products.map(p => `<tr data-product="${esc(p.product)}">
        <td><b>${esc(productName(p.product))}</b></td>
        <td class="num">${p.policies}</td>
        <td class="num">${fmtC(p.premiumCents)}</td>
        <td class="num">${p.claims}</td>
        <td class="num">${p.openClaims}</td>
        <td class="num">${fmtC(p.reserveCents)}</td>
        <td class="num">${p.paidCents == null ? '—' : fmtC(p.paidCents)}</td>
        <td class="num">${p.incurredCents == null ? '—' : fmtC(p.incurredCents)}</td>
        <td class="num">${p.premiumCents ? Math.round(10000 * (p.incurredCents || 0) / p.premiumCents) / 100 + '%' : '—'}</td>
      </tr>`).join('')}
      <tr style="font-weight:700;border-top:1.5px solid var(--line)"><td>Total</td><td class="num">${products.reduce((a, p) => a + p.policies, 0)}</td><td class="num">${fmtC(tp)}</td><td class="num">${products.reduce((a, p) => a + p.claims, 0)}</td><td class="num">${products.reduce((a, p) => a + p.openClaims, 0)}</td><td class="num">${fmtC(products.reduce((a, p) => a + p.reserveCents, 0))}</td><td class="num">${fmtC(products.reduce((a, p) => a + (p.paidCents || 0), 0))}</td><td class="num">${fmtC(ti)}</td><td class="num">${tp ? Math.round(10000 * ti / tp) / 100 + '%' : '—'}</td></tr>
    </tbody></table></div>`;
  }

  /* ---------------- claims list ---------------- */
  async function renderClaimsList(params) {
    shell('claims', '<div class="empty">Loading…</div>');
    const q = params.get('q') || '';
    const filters = {
      q, status: params.get('status') || '', office: params.get('office') || '',
      product: params.get('product') || '', adjuster: params.get('adjuster') || '',
      covered: params.get('covered') || '', overdue: params.get('overdue') || '',
      waiting: params.get('waiting') || '', mine: params.get('mine') || '',
      sort: params.get('sort') || 'urgency', page: parseInt(params.get('page') || '1', 10),
    };
    S.list = filters; S.sel = new Set(); S.cursor = 0;
    const qs = new URLSearchParams();
    for (const k of ['q', 'status', 'office', 'product', 'adjuster', 'covered', 'overdue', 'waiting', 'mine', 'sort']) if (filters[k]) qs.set(k, filters[k]);
    qs.set('page', filters.page); qs.set('per', 100);
    const data = await api('/claims?' + qs.toString());
    const offices = [...new Set(S.people.length ? [] : [])];
    const adjusters = S.people.filter(p => p.role === 'ADJUSTER' && !p.left);
    const saved = S.savedFilters;
    shell('claims', `
      <h1 class="page-title">Claims</h1>
      <div class="page-sub">${data.total} claims match · export holds exactly this view</div>
      <div class="panel">
        <div class="toolbar">
          <input type="text" id="f-q" placeholder="Search: half a name, or last 4 of a policy…" value="${esc(q)}" style="width:260px">
          <select id="f-status"><option value="">Status: all</option>${STATUS_ORDER.map(s => `<option ${filters.status === s ? 'selected' : ''} value="${s}">${s}</option>`).join('')}</select>
          <select id="f-office"><option value="">Office: all</option>${['North Shore', 'South Shore', 'Harbor'].map(o => `<option ${filters.office === o ? 'selected' : ''}>${o}</option>`).join('')}</select>
          <select id="f-product"><option value="">Product: all</option>${['HOME', 'CAR', 'BOAT'].map(o => `<option ${filters.product === o ? 'selected' : ''} value="${o}">${productName(o)}</option>`).join('')}</select>
          <select id="f-adjuster"><option value="">Adjuster: all</option><option value="__none" ${filters.adjuster === '__none' ? 'selected' : ''}>unassigned</option>${adjusters.map(a => `<option value="${esc(a.login)}" ${filters.adjuster === a.login ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select>
          <select id="f-covered"><option value="">Covered: all</option><option value="1" ${filters.covered === '1' ? 'selected' : ''}>covered</option><option value="0" ${filters.covered === '0' ? 'selected' : ''}>not covered</option></select>
          <label class="check"><input type="checkbox" id="f-overdue" ${filters.overdue === '1' ? 'checked' : ''}> overdue</label>
          <label class="check"><input type="checkbox" id="f-waiting" ${filters.waiting === '1' ? 'checked' : ''}> waiting payment</label>
          <label class="check"><input type="checkbox" id="f-mine" ${filters.mine === '1' ? 'checked' : ''}> mine</label>
          <div class="sep"></div>
          <select id="f-sort">
            <option value="urgency" ${filters.sort === 'urgency' ? 'selected' : ''}>Sort: can't wait first</option>
            <option value="reported" ${filters.sort === 'reported' ? 'selected' : ''}>Sort: newest reported</option>
            <option value="loss_date" ${filters.sort === 'loss_date' ? 'selected' : ''}>Sort: loss date</option>
            <option value="reserve" ${filters.sort === 'reserve' ? 'selected' : ''}>Sort: biggest reserve</option>
            <option value="paid" ${filters.sort === 'paid' ? 'selected' : ''}>Sort: most paid</option>
            <option value="claim" ${filters.sort === 'claim' ? 'selected' : ''}>Sort: claim no</option>
            <option value="customer" ${filters.sort === 'customer' ? 'selected' : ''}>Sort: customer</option>
          </select>
          <div class="sep"></div>
          <span class="saved-filters"><select id="f-saved"><option value="">Saved filters…</option>${saved.map((f, i) => `<option value="${i}">${esc(f.name)}</option>`).join('')}</select></span>
          <button class="btn small" id="save-filter">Save filter</button>
          <div class="spacer"></div>
          <span class="kbd-hint"><kbd>j</kbd><kbd>k</kbd> move · <kbd>x</kbd> select · <kbd>↵</kbd> open · <kbd>e</kbd> export · <kbd>?</kbd> help</span>
          <button class="btn" id="export">Export CSV</button>
        </div>
        <div class="bulkbar" id="bulkbar" style="display:none">
          <b id="bulk-n">0</b> selected
          <select id="bulk-adjuster"><option value="">Assign to…</option>${adjusters.map(a => `<option value="${esc(a.login)}">${esc(a.name)} (${esc(a.team || '')})</option>`).join('')}</select>
          <select id="bulk-status"><option value="">Set status…</option>${STATUS_ORDER.map(s => `<option value="${s}">${s}</option>`).join('')}</select>
          <button class="btn small primary" id="bulk-apply">Apply</button>
          <button class="btn small" id="bulk-clear">Clear</button>
        </div>
        <div class="tbl-wrap"><table class="tbl" id="claims-tbl">
          <thead><tr>
            <th style="width:26px"><input type="checkbox" id="sel-all"></th>
            <th>Claim</th><th>Customer</th><th>Policy</th><th>Product</th><th>Loss</th><th>Loss date</th><th>Reported</th><th>Status</th><th>Covered</th><th>Adjuster</th><th class="num">Reserve</th><th class="num">Paid</th><th>Last activity</th>
          </tr></thead>
          <tbody id="claims-body"></tbody>
        </table></div>
        <div class="pager"><span id="pager-info"></span><div class="spacer"></div>
          <button class="btn small" id="pg-prev">← prev</button><button class="btn small" id="pg-next">next →</button>
        </div>
      </div>`);
    setCrumb('<b>Claims</b> · ' + data.total + ' shown');
    renderRows(data, filters);
    bindListControls(params, filters, data);
  }

  function renderRows(data, filters) {
    const tb = $('#claims-body');
    if (!tb) return;
    const adjName = {}; S.people.forEach(p => adjName[p.login] = p.name);
    tb.innerHTML = data.rows.map((r, i) => `
      <tr data-i="${i}" data-claim="${esc(r.id)}" class="${S.sel.has(r.id) ? 'sel' : ''} ${i === S.cursor ? 'kbd-cursor' : ''}">
        <td><input type="checkbox" class="row-sel" data-id="${esc(r.id)}" ${S.sel.has(r.id) ? 'checked' : ''}></td>
        <td class="mono">${esc(r.id)}</td>
        <td>${esc(r.customerName)} <span class="dim">${esc(r.town || '')}</span></td>
        <td class="mono">${esc(r.policyId)}</td>
        <td>${esc(productName(r.product))}</td>
        <td>${esc(lossName(r.loss))}</td>
        <td>${fmtDate(r.lossDate)}</td>
        <td>${fmtDate(r.reported)}</td>
        <td><span class="pill ${r.status}">${r.status}</span></td>
        <td>${r.covered ? '<span class="dot yes" title="covered"></span>' : '<span class="dot no" title="not covered"></span>'}</td>
        <td>${r.adjusterId ? esc(adjName[r.adjusterId] || r.adjusterId) : '<span class="dim">—</span>'}</td>
        <td class="num">${fmtC(r.reserveCents)}</td>
        <td class="num">${r.paidCents == null ? '—' : fmtC(r.paidCents)}</td>
        <td>${fmtDate(r.lastActivity)} ${r.overdue ? '<span class="tag-overdue">overdue</span>' : ''}</td>
      </tr>`).join('');
    $('#pager-info').textContent = `Page ${data.page} · ${data.rows.length} of ${data.total} rows`;
    $$('#claims-body tr').forEach(tr => {
      tr.addEventListener('click', e => {
        if (e.target.classList.contains('row-sel') || e.target.id === 'sel-all') return;
        go('#/claim/' + tr.dataset.claim);
      });
    });
    $$('.row-sel').forEach(cb => cb.addEventListener('click', e => {
      e.stopPropagation();
      const id = cb.dataset.id;
      if (cb.checked) S.sel.add(id); else S.sel.delete(id);
      updateBulkbar();
      const tr = cb.closest('tr'); tr.classList.toggle('sel', cb.checked);
    }));
    const sa = $('#sel-all');
    sa.checked = data.rows.length > 0 && data.rows.every(r => S.sel.has(r.id));
    sa.addEventListener('click', () => {
      data.rows.forEach(r => { if (sa.checked) S.sel.add(r.id); else S.sel.delete(r.id); });
      $$('.row-sel').forEach(cb => cb.checked = sa.checked);
      $$('#claims-body tr').forEach(tr => tr.classList.toggle('sel', sa.checked));
      updateBulkbar();
    });
    updateBulkbar();
  }

  function updateBulkbar() {
    const bb = $('#bulkbar'); if (!bb) return;
    bb.style.display = S.sel.size ? 'flex' : 'none';
    const n = $('#bulk-n'); if (n) n.textContent = S.sel.size;
  }

  function listParams(filters, page) {
    const p = new URLSearchParams();
    for (const k of ['q', 'status', 'office', 'product', 'adjuster', 'covered', 'overdue', 'waiting', 'mine', 'sort']) if (filters[k]) p.set(k, filters[k]);
    if (page) p.set('page', page);
    return p.toString();
  }

  function bindListControls(params, filters, data) {
    const apply = (page) => go('#/claims?' + listParams(readFilters(), page || 1));
    const readFilters = () => ({
      q: $('#f-q').value.trim(),
      status: $('#f-status').value, office: $('#f-office').value, product: $('#f-product').value,
      adjuster: $('#f-adjuster').value, covered: $('#f-covered').value,
      overdue: $('#f-overdue').checked ? '1' : '', waiting: $('#f-waiting').checked ? '1' : '',
      mine: $('#f-mine').checked ? '1' : '', sort: $('#f-sort').value,
    });
    let deb;
    $('#f-q').addEventListener('input', () => { clearTimeout(deb); deb = setTimeout(() => apply(1), 350); });
    $('#f-q').addEventListener('keydown', e => { if (e.key === 'Enter') apply(1); e.stopPropagation(); });
    ['f-status', 'f-office', 'f-product', 'f-adjuster', 'f-covered', 'f-sort'].forEach(id => $('#' + id).addEventListener('change', () => apply(1)));
    ['f-overdue', 'f-waiting', 'f-mine'].forEach(id => $('#' + id).addEventListener('change', () => apply(1)));
    $('#pg-prev').addEventListener('click', () => apply(Math.max(1, filters.page - 1)));
    $('#pg-next').addEventListener('click', () => apply(filters.page + 1));
    $('#export').addEventListener('click', () => {
      const p = new URLSearchParams();
      const f = readFilters();
      for (const k of ['q', 'status', 'office', 'product', 'adjuster', 'covered', 'overdue', 'waiting', 'mine', 'sort']) if (f[k]) p.set(k, f[k]);
      location.href = API + '/export/claims?' + p.toString();
    });
    $('#save-filter').addEventListener('click', () => {
      const f = readFilters();
      const name = prompt('Name this filter:', 'Filter ' + (S.savedFilters.length + 1));
      if (!name) return;
      S.savedFilters.push({ name, params: f });
      localStorage.setItem('hp.filters.v1', JSON.stringify(S.savedFilters));
      toast('Filter saved', 'ok');
      renderClaimsList(new URLSearchParams(listParams(f, 1)));
    });
    $('#f-saved').addEventListener('change', () => {
      const f = S.savedFilters[parseInt($('#f-saved').value, 10)];
      if (!f) return;
      go('#/claims?' + listParams(f.params, 1));
    });
    $('#bulk-apply').addEventListener('click', async () => {
      const set = {};
      const a = $('#bulk-adjuster').value; if (a) set.adjusterId = a;
      const s = $('#bulk-status').value; if (s) set.status = s;
      if (!Object.keys(set).length) return toast('Pick something to do first.', 'err');
      try {
        const r = await api('/bulk', { method: 'POST', body: { ids: Array.from(S.sel), set } });
        const bad = r.results.filter(x => !x.ok);
        toast(bad.length ? `${r.results.length - bad.length} done, ${bad.length} refused (${esc(bad[0].error)})` : `${r.results.length} claims updated`, bad.length ? 'err' : 'ok');
        S.sel.clear();
        renderClaimsList(new URLSearchParams(location.hash.split('?')[1] ? '?' + location.hash.split('?')[1] : ''));
      } catch (e) { toast(e.message, 'err'); }
    });
    $('#bulk-clear').addEventListener('click', () => { S.sel.clear(); renderClaimsList(new URLSearchParams(location.hash.split('?')[1] || '')); });
    S.listData = data; S.listFilters = filters;
  }

  /* ---------------- claim detail ---------------- */
  async function renderClaim(id) {
    shell('claims', '<div class="empty">Opening claim…</div>');
    let full;
    try { full = await api('/claims/' + encodeURIComponent(id) + '/full'); }
    catch (e) { shell('claims', `<div class="panel"><div class="empty">${esc(e.message)}</div></div>`); return; }
    S.claim = full;
    drawClaim(full);
    clearInterval(S.poll);
    S.poll = setInterval(async () => {
      try {
        const c = await api('/claims/' + encodeURIComponent(id));
        if (S.claim && c.version !== S.claim.claim.version) {
          const b = $('#conflict');
          if (b) { b.style.display = 'flex'; $('#conflict-msg').textContent = `This claim was changed by someone else (now v${c.version}). Reload to see their version — your edits are not lost yet.`; }
          clearInterval(S.poll);
        }
      } catch (e) {}
    }, 4000);
  }

  function drawClaim(full) {
    const u = S.user, c = full.claim, p = full.policy, cu = full.customer, d = full.detail;
    const intake = u.role === 'INTAKE';
    const adjusters = S.people.filter(x => x.role === 'ADJUSTER' && !x.left && x.team === d.office);
    const canEdit = (u.role === 'ADJUSTER' && c.adjusterId === u.login) || (u.role === 'SUPERVISOR' && c.office === u.team) || u.role === 'INTAKE';
    const canPay = !intake && ((u.role === 'ADJUSTER' && c.adjusterId === u.login) || (u.role === 'SUPERVISOR' && c.office === u.team));
    const remaining = full.remainingLimitCents;
    const suggested = (d.estimateCents != null && !intake)
      ? Math.max(0, Math.min(d.estimateCents - p.deductibleCents - (full.paidCents || 0), remaining == null ? Infinity : remaining))
      : null;
    const nextSteps = [];
    if (c.status !== 'closed' && full.waitingCount > 0) nextSteps.push(`${full.waitingCount} payment${full.waitingCount > 1 ? 's' : ''} waiting for a second signature — the claim cannot close until they are signed or stopped.`);
    if (!c.covered) nextSteps.push('Not covered: ' + coverageReason(full) + '. No payment can go out.');
    if (c.status !== 'closed' && c.covered && full.waitingCount === 0 && suggested != null && suggested > 0) nextSteps.push(`Suggested final payment: ${fmtC(suggested)} (estimate ${fmtC(d.estimateCents)} less deductible ${fmtC(p.deductibleCents)} less already paid).`);
    if (c.status === 'decided' && full.waitingCount === 0) nextSteps.push('Decided — ready to close when the money is settled.');
    if (c.status === 'open') nextSteps.push('Being worked — set the reserve, then decide.');
    shell('claims', `
      <div class="conflict-banner" id="conflict" style="display:none"><span id="conflict-msg"></span>
        <button class="btn small primary" id="conflict-reload">Reload their version</button>
        <button class="btn small" id="conflict-dismiss">Keep mine</button></div>
      <div class="claim-head">
        <div><div class="cid">${esc(c.id)}</div>
        <div class="meta">${esc(d.office)} office · reported ${fmtDate(d.reported)} · loss ${fmtDate(c.lossDate)} · v${c.version}</div></div>
        <span class="pill ${c.status}">${c.status}</span>
        ${c.covered ? '<span class="badge-cov yes"><span class="dot yes"></span>covered</span>' : `<span class="badge-cov no"><span class="dot no"></span>not covered</span>`}
        <div class="right" style="margin-left:auto;display:flex;gap:6px;align-items:center">
          <label class="dim">status</label>
          <select id="c-status" ${canEdit && c.status !== 'closed' ? '' : 'disabled'}>
            ${STATUS_ORDER.map(s => `<option value="${s}" ${s === c.status ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
          <label class="dim">adjuster</label>
          <select id="c-adjuster" ${canEdit ? '' : 'disabled'}>
            <option value="">— unassigned —</option>
            ${adjusters.map(a => `<option value="${esc(a.login)}" ${a.login === c.adjusterId ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="grid" style="grid-template-columns: 1.15fr 1fr 1fr; align-items:start">
        <div>
          <div class="panel"><div class="panel-h"><h2>What happened</h2></div><div class="panel-b">
            <dl class="kv">
              <dt>Customer</dt><dd><a href="#/customer/${esc(cu.customer)}">${esc(cu.name)}</a> <span class="dim">${esc(cu.customer)}</span></dd>
              <dt>Address</dt><dd>${esc(cu.address)}, ${esc(cu.town)}</dd>
              <dt>Phone / email</dt><dd>${esc(cu.phone)} · ${esc(cu.email)}</dd>
              <dt>Policy</dt><dd class="mono">${esc(p.policy)} — ${esc(productName(p.product))}: ${esc(p.insured)}</dd>
              <dt>Kind of loss</dt><dd>${esc(lossName(d.loss))} <span class="mono dim">${esc(d.loss)}</span></dd>
              <dt>Loss date</dt><dd>${fmtDate(c.lossDate)} (reported ${fmtDate(d.reported)})${d.closed ? ' · closed ' + fmtDate(d.closed) : ''}</dd>
              <dt>Place</dt><dd>${esc(d.place)}</dd>
            </dl>
            <div style="margin-top:8px;white-space:pre-wrap">${esc(d.whatHappened)}</div>
          </div></div>
          <div class="panel"><div class="panel-h"><h2>Coverage</h2></div><div class="panel-b">
            <dl class="kv">
              <dt>Policy active</dt><dd>${fmtDate(p.start)} → ${p.end ? fmtDate(p.end) : 'still running'}${p.endedBecause ? ' (' + esc(p.endedBecause) + ')' : ''}</dd>
              <dt>Covers</dt><dd>${p.covers.split(/\s+/).map(x => esc(lossName(x))).join(', ')}</dd>
              <dt>Loss covered?</dt><dd>${c.covered ? 'Yes — in the policy period and a covered kind.' : 'No — ' + esc(coverageReason(full))}</dd>
              <dt>Deductible</dt><dd>${fmtC(p.deductibleCents)} once per claim</dd>
              <dt>Policy limit</dt><dd>${fmtC(p.limitCents)} per claim, all payments together</dd>
              ${intake ? '' : `<dt>Paid so far (net)</dt><dd>${fmtC(full.paidCents)} · room left ${fmtC(remaining)}</dd>`}
            </dl>
          </div></div>
          <div class="panel"><div class="panel-h"><h2>What happens next</h2></div><div class="panel-b">
            ${nextSteps.length ? nextSteps.map(n => `<div style="margin-bottom:6px">${esc(n)}</div>`).join('') : '<span class="dim">Nothing pending.</span>'}
          </div></div>
        </div>
        <div>
          <div class="panel"><div class="panel-h"><h2>Money</h2><div class="right"><span class="dim">estimate</span> <b id="c-estimate">${d.estimateCents == null ? '—' : fmtC(d.estimateCents)}</b></div></div><div class="panel-b">
            <div class="money-row"><span class="lab">Reserve (set aside)</span>
              <span class="val" style="display:flex;gap:6px;align-items:center">
                <input type="number" id="c-reserve" value="${c.reserveCents}" style="width:110px;text-align:right" ${canEdit && u.role !== 'INTAKE' ? '' : 'disabled'}>
                <button class="btn small" id="c-reserve-save" ${canEdit && u.role !== 'INTAKE' ? '' : 'disabled'}>Save</button>
              </span></div>
            ${intake
              ? '<div class="money-row"><span class="lab">Payments</span><span class="val dim">Intake does not see payments.</span></div>'
              : `<div class="money-row"><span class="lab">Paid out (net of recoveries)</span><span class="val" id="c-paid">${fmtC(full.paidCents)}</span></div>
                 <div class="money-row"><span class="lab">Waiting for signature</span><span class="val">${full.waitingCount}</span></div>
                 <div class="money-row"><span class="lab">Room left under the limit</span><span class="val">${fmtC(remaining)}</span></div>`}
          </div></div>
          ${intake ? '' : `
          <div class="panel"><div class="panel-h"><h2>Payments</h2></div><div class="panel-b">
            <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Id</th><th>Date</th><th>Payee</th><th class="num">Amount</th><th>Status</th><th>By</th><th>Signed</th><th></th></tr></thead>
            <tbody id="pay-body">
              ${(full.payments || []).map(p2 => `<tr>
                <td class="mono">${esc(p2.id)}</td><td>${fmtDate(p2.date)}</td><td>${esc(p2.payee)}</td>
                <td class="num">${fmtC(p2.amountCents)}</td>
                <td><span class="pill ${p2.status}">${p2.status}</span></td>
                <td>${esc(p2.enteredBy || '')}</td><td>${esc(p2.signedBy || '')}</td>
                <td>${p2.status === 'waiting' ? `<button class="btn small primary" data-approve="${esc(p2.id)}">Approve</button> <button class="btn small danger" data-void="${esc(p2.id)}">Void</button>` : ''}</td>
              </tr>`).join('') || '<tr><td colspan="8" class="dim">No payments yet.</td></tr>'}
            </tbody></table></div>
            ${canPay && c.status !== 'closed' && c.covered ? `
            <div style="display:flex;gap:6px;margin-top:10px;align-items:center;flex-wrap:wrap">
              <input type="number" id="pay-amount" placeholder="amount cents" style="width:120px" ${suggested != null ? `title="suggested ${suggested}"` : ''}>
              <button class="btn small" id="pay-suggest" title="estimate − deductible − already paid">Suggest</button>
              <input type="text" id="pay-payee" placeholder="payee" style="width:180px">
              <input type="hidden" id="pay-key">
              <button class="btn small primary" id="pay-send">Pay</button>
              <span class="dim" style="font-size:11px">deductible already off · over your limit it waits for a signature</span>
            </div>` : ''}
          </div></div>`}
        </div>
        <div>
          <div class="panel"><div class="panel-h"><h2>Notes</h2></div><div class="panel-b">
            <div id="notes-list">${(full.notes || []).map(n => `<div class="note"><div class="nh"><b>${esc(n.userId)}</b><span>${esc(n.at)}</span></div><div class="nt">${esc(n.text)}</div></div>`).join('') || '<div class="dim">No notes yet.</div>'}</div>
            ${u.role !== 'AUDITOR' ? `<div style="display:flex;gap:6px;margin-top:8px"><textarea id="note-text" rows="2" style="flex:1" placeholder="Write a note…"></textarea><button class="btn primary" id="note-add">Add</button></div>` : ''}
          </div></div>
          <div class="panel"><div class="panel-h"><h2>History</h2><span class="sub">append-only, nobody can edit it</span></div><div class="panel-b" style="max-height:420px;overflow:auto">
            <table class="tbl hist-table"><thead><tr><th>At</th><th>Who</th><th>Field</th><th>From → To</th></tr></thead><tbody>
            ${(full.history || []).map(h => `<tr><td class="mono" style="white-space:nowrap">${esc(h.at)}</td><td>${esc(h.userId || '—')}</td><td class="f">${esc(h.field)}</td><td class="chg">${esc(h.from)} → ${esc(h.to)}</td></tr>`).join('')}
            </tbody></table>
          </div></div>
        </div>
      </div>`);
    setCrumb(`<b>Claims</b> / <b>${esc(c.id)}</b>`);
    $('#conflict-reload').addEventListener('click', () => renderClaim(c.id));
    $('#conflict-dismiss').addEventListener('click', () => { $('#conflict').style.display = 'none'; S.poll = setInterval(() => {}, 999999); });

    const patch = async (fields) => {
      try {
        const r = await api('/claims/' + encodeURIComponent(c.id), { method: 'PATCH', body: Object.assign({ version: S.claim.claim.version }, fields) });
        S.claim.claim = r;
        toast('Saved (v' + r.version + ')', 'ok');
        renderClaim(c.id);
        return r;
      } catch (e) {
        if (e.status === 409) {
          const b = $('#conflict');
          if (b) { b.style.display = 'flex'; $('#conflict-msg').textContent = e.message + ' Your change was not saved.'; }
          toast('Conflict — someone else saved first', 'err');
        } else toast(e.message, 'err');
        throw e;
      }
    };

    $('#c-status').addEventListener('change', () => patch({ status: $('#c-status').value }));
    $('#c-adjuster').addEventListener('change', () => patch({ adjusterId: $('#c-adjuster').value || null }));
    $('#c-reserve-save').addEventListener('click', () => {
      const v = parseInt($('#c-reserve').value, 10);
      if (isNaN(v) || v < 0) return toast('Reserve must be zero or more (whole cents).', 'err');
      patch({ reserveCents: v });
    });
    $('#note-add').addEventListener('click', async () => {
      const t = $('#note-text').value.trim();
      if (!t) return;
      try { await api('/claims/' + encodeURIComponent(c.id) + '/notes', { method: 'POST', body: { text: t } }); renderClaim(c.id); } catch (e) { toast(e.message, 'err'); }
    });
    $$('[data-approve]').forEach(b => b.addEventListener('click', async () => {
      try { const r = await api('/payments/' + b.dataset.approve + '/approve', { method: 'POST' }); toast(r.id + ' → ' + r.status, 'ok'); renderClaim(c.id); }
      catch (e) { toast(e.message, 'err'); }
    }));
    $$('[data-void]').forEach(b => b.addEventListener('click', async () => {
      try { await api('/payments/' + b.dataset.void + '/void', { method: 'POST' }); toast('voided', 'ok'); renderClaim(c.id); }
      catch (e) { toast(e.message, 'err'); }
    }));
    const suggest = $('#pay-suggest'), amt = $('#pay-amount');
    if (suggest && suggested != null) suggest.addEventListener('click', () => { amt.value = suggested; });
    const send = $('#pay-send');
    if (send) send.addEventListener('click', async () => {
      const amountCents = parseInt(amt.value, 10);
      const payee = $('#pay-payee').value.trim();
      if (!Number.isInteger(amountCents) || amountCents === 0) return toast('Amount in whole cents, not zero.', 'err');
      if (!payee) return toast('Say who it is paid to.', 'err');
      const key = 'web-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
      try {
        const r = await api('/claims/' + encodeURIComponent(c.id) + '/payments', { method: 'POST', body: { amountCents, payee, key } });
        toast(r.id + ' is ' + r.status + (r.status === 'waiting' ? ' — needs a second signature' : ''), r.status === 'paid' ? 'ok' : '');
        renderClaim(c.id);
      } catch (e) { toast(e.message, 'err'); }
    });
  }

  function coverageReason(full) {
    const p = full.policy, c = full.claim;
    if (c.lossDate < p.start) return `the loss (${c.lossDate}) happened before the policy started (${p.start})`;
    if (p.end && c.lossDate > p.end) return `the loss (${c.lossDate}) happened after the policy ended (${p.end})`;
    return `the policy does not cover ${lossName(c.loss)}`;
  }

  /* ---------------- customers ---------------- */
  async function renderCustomers(params) {
    shell('customers', '<div class="empty">Loading…</div>');
    const q = params.get('q') || '';
    const page = parseInt(params.get('page') || '1', 10);
    const data = await api('/customers?q=' + encodeURIComponent(q) + '&page=' + page + '&per=100');
    shell('customers', `
      <h1 class="page-title">Customers</h1>
      <div class="page-sub">${data.total} customers · search by name, town, email or phone digits</div>
      <div class="panel">
        <div class="toolbar"><input type="text" id="cu-q" placeholder="Search customers…" value="${esc(q)}" style="width:300px">
        <div class="spacer"></div><span class="kbd-hint"><kbd>/</kbd> search · <kbd>↵</kbd> open</span></div>
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>No</th><th>Name</th><th>Town</th><th>Phone</th><th>Email</th><th class="num">Policies</th><th class="num">Open claims</th><th>Customer since</th></tr></thead>
        <tbody id="cu-body">${data.rows.map(r => `<tr data-id="${esc(r.id)}"><td class="mono">${esc(r.id)}</td><td>${esc(r.name)}</td><td>${esc(r.town)}</td><td class="mono">${esc(r.phone)}</td><td>${esc(r.email)}</td><td class="num">${r.policies}</td><td class="num">${r.openClaims}</td><td>${fmtDate(r.since)}</td></tr>`).join('')}</tbody></table></div>
        <div class="pager"><span>Page ${data.page} · ${data.total} customers</span><div class="spacer"></div><button class="btn small" id="cu-prev">←</button><button class="btn small" id="cu-next">→</button></div>
      </div>`);
    setCrumb('<b>Customers</b>');
    let deb;
    $('#cu-q').addEventListener('input', () => { clearTimeout(deb); deb = setTimeout(() => go('#/customers?q=' + encodeURIComponent($('#cu-q').value.trim())), 300); });
    $('#cu-q').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') go('#/customers?q=' + encodeURIComponent(e.target.value.trim())); });
    $$('#cu-body tr').forEach(tr => tr.addEventListener('click', () => go('#/customer/' + tr.dataset.id)));
    $('#cu-prev').addEventListener('click', () => go('#/customers?q=' + encodeURIComponent(q) + '&page=' + Math.max(1, page - 1)));
    $('#cu-next').addEventListener('click', () => go('#/customers?q=' + encodeURIComponent(q) + '&page=' + (page + 1)));
  }

  async function renderCustomer(id) {
    shell('customers', '<div class="empty">Loading…</div>');
    const d = await api('/customers/' + encodeURIComponent(id));
    const c = d.customer;
    shell('customers', `
      <h1 class="page-title">${esc(c.name)}</h1>
      <div class="page-sub">${esc(c.customer)} · born ${c.born} · customer since ${fmtDate(c.since)}</div>
      <div class="grid g2">
        <div class="panel"><div class="panel-h"><h2>Contact</h2></div><div class="panel-b"><dl class="kv">
          <dt>Address</dt><dd>${esc(c.address)}, ${esc(c.town)}</dd>
          <dt>Phone</dt><dd class="mono">${esc(c.phone)}</dd>
          <dt>Email</dt><dd>${esc(c.email)}</dd>
        </dl></div></div>
        <div class="panel"><div class="panel-h"><h2>Policies</h2></div><div class="panel-b"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Policy</th><th>Product</th><th>Insured</th><th>Active</th><th class="num">Limit</th><th class="num">Deductible</th><th class="num">Premium</th></tr></thead>
        <tbody>${d.policies.map(p => `<tr><td class="mono">${esc(p.policy)}</td><td>${esc(productName(p.product))}</td><td>${esc(p.insured)}</td><td>${fmtDate(p.start)} → ${p.end ? fmtDate(p.end) : 'now'}</td><td class="num">${fmtC(p.limit_cents)}</td><td class="num">${fmtC(p.deductible_cents)}</td><td class="num">${fmtC(p.premium_cents)}</td></tr>`).join('')}</tbody></table></div></div></div>
      </div>
      <div class="panel"><div class="panel-h"><h2>Claims</h2></div><div class="panel-b" id="cu-claims"></div></div>`);
    setCrumb(`<b>Customers</b> / <b>${esc(c.name)}</b>`);
    renderMiniTable($('#cu-claims'), d.claims.map(cl => Object.assign(cl, { customerName: c.name, policyId: cl.policyId || cl.policy, covered: cl.covered })), true);
  }

  /* ---------------- reports ---------------- */
  async function renderReports() {
    shell('reports', '<div class="empty">Loading…</div>');
    const [report, age, prod, adj, waiting] = await Promise.all([
      api('/report'), api('/reports/age'), api('/reports/products'), api('/reports/adjusters'), api('/reports/waiting'),
    ]);
    shell('reports', `
      <h1 class="page-title">Reports</h1>
      <div class="page-sub">Every number opens the rows behind it. As of ${AS_OF}.</div>
      <div class="stat-cards">
        <button class="stat" data-go="#/claims?overdue=0&status=open"><div class="k">Open claims</div><div class="v">${report.openClaims}</div><div class="d">not closed</div></button>
        <button class="stat" data-go="#/claims?overdue=1"><div class="k">Overdue</div><div class="v" style="${report.overdueClaims ? 'color:var(--red)' : ''}">${report.overdueClaims}</div><div class="d">quiet 30+ days</div></button>
        <button class="stat" data-go="#/claims"><div class="k">Set aside</div><div class="v">${fmtC(report.openReserveCents)}</div><div class="d">reserves, open claims</div></button>
        <button class="stat" data-go="#/claims"><div class="k">Paid</div><div class="v">${report.paidCents == null ? '—' : fmtC(report.paidCents)}</div><div class="d">net, all claims</div></button>
      </div>
      <div class="grid g2">
        <div class="panel"><div class="panel-h"><h2>Open claims by age</h2><span class="sub">since reported, ${AS_OF}</span></div><div class="panel-b"><div class="bars">
          ${age.buckets.map(b => `<div class="bar-row"><div>${esc(b.bucket)}</div><div class="track"><div class="fill ${b.bucket === 'Over 90 days' ? 'hot' : ''}" style="width:${Math.max(4, Math.round(100 * b.count / Math.max(1, ...age.buckets.map(x => x.count))))}%"></div></div><div class="num">${b.count} · ${fmtC0(b.reserveCents)}</div></div>`).join('')}
        </div></div></div>
        <div class="panel"><div class="panel-h"><h2>By adjuster</h2></div><div class="panel-b"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Adjuster</th><th class="num">Open</th><th class="num">Overdue</th><th class="num">Reserve</th><th class="num">Paid</th><th>Oldest activity</th></tr></thead>
        <tbody>${adj.adjusters.map(a => `<tr data-adj="${esc(a.login || '')}"><td>${esc(a.name || 'unassigned')}</td><td class="num">${a.openClaims || 0}</td><td class="num">${a.overdue || 0}</td><td class="num">${fmtC(a.reserveCents)}</td><td class="num">${fmtC(a.paidCents)}</td><td>${fmtDate(a.oldest)}</td></tr>`).join('')}</tbody></table></div></div></div>
      </div>
      <div class="panel"><div class="panel-h"><h2>Losses against premium, by product</h2><span class="sub">incurred = paid (net) + open reserves</span></div><div class="panel-b">${productTable(prod.products)}</div></div>
      <div class="panel"><div class="panel-h"><h2>Waiting for a second signature</h2></div><div class="panel-b" id="r-waiting"></div></div>`);
    setCrumb('<b>Reports</b>');
    bindStatGo();
    $$('tr[data-adj]').forEach(tr => tr.addEventListener('click', () => go('#/claims?adjuster=' + encodeURIComponent(tr.dataset.adj))));
    $$('tr[data-product]').forEach(tr => tr.addEventListener('click', () => go('#/claims?product=' + encodeURIComponent(tr.dataset.product))));
    renderWaiting($('#r-waiting'), waiting.waiting);
  }

  async function renderPeople() {
    shell('people', '<div class="empty">Loading…</div>');
    const rows = (await api('/people')).people;
    shell('people', `
      <h1 class="page-title">People</h1>
      <div class="page-sub">Everyone with a login</div>
      <div class="panel"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Login</th><th>Name</th><th>Role</th><th>Team</th><th class="num">Pays up to</th><th>Started</th><th>Left</th></tr></thead>
      <tbody>${rows.map(p => `<tr><td class="mono">${esc(p.login)}</td><td>${esc(p.name)}</td><td><span class="pill ${p.role.toLowerCase()}">${p.role.toLowerCase()}</span></td><td>${esc(p.team || '—')}</td><td class="num">${p.paysUpToCents == null ? '—' : fmtC(p.paysUpToCents)}</td><td>${fmtDate(p.started)}</td><td>${fmtDate(p.left)}</td></tr>`).join('')}</tbody></table></div></div>`);
    setCrumb('<b>People</b>');
  }

  /* ---------------- new claim modal ---------------- */
  async function openNewClaimModal() {
    const m = modal(`
      <h3>Open a claim</h3>
      <div class="kv" style="grid-template-columns:110px 1fr">
        <dt>Policy</dt><dd><input type="text" id="nc-pol" placeholder="policy number, last 4, or customer name" style="width:100%"><div id="nc-pol-results" style="margin-top:4px"></div></dd>
        <dt>Kind of loss</dt><dd><select id="nc-loss" style="width:100%">${LOSS_ORDER.map(l => `<option value="${l}">${esc(lossName(l))}</option>`).join('')}</select></dd>
        <dt>Loss date</dt><dd><input type="text" id="nc-date" value="${AS_OF}" style="width:140px"> YYYY-MM-DD</dd>
        <dt>Place</dt><dd><input type="text" id="nc-place" style="width:100%"></dd>
        <dt>What happened</dt><dd><textarea id="nc-what" rows="3" style="width:100%"></textarea></dd>
        <dt>Estimate</dt><dd><input type="number" id="nc-est" placeholder="cents, optional" style="width:140px"></dd>
      </div>
      <div class="mrow"><button class="btn" id="nc-cancel">Cancel</button><button class="btn primary" id="nc-ok">Open claim</button></div>`);
    $('#nc-cancel').addEventListener('click', () => m.remove());
    let deb, chosen = null;
    $('#nc-pol').addEventListener('input', async () => {
      clearTimeout(deb);
      const q = $('#nc-pol').value.trim();
      if (q.length < 2) return;
      deb = setTimeout(async () => {
        try {
          const r = await api('/policies?q=' + encodeURIComponent(q));
          $('#nc-pol-results').innerHTML = r.rows.map(p => `<div style="padding:3px 6px;cursor:pointer;border-radius:5px" class="nc-opt" data-pol="${esc(p.id)}" data-cust="${esc(p.customerName)}">${esc(p.id)} — ${esc(p.customerName)} · ${esc(productName(p.product))} ${esc(p.insured)} · ${fmtDate(p.start)}→${p.end ? fmtDate(p.end) : 'now'}</div>`).join('');
          $$('.nc-opt', m).forEach(o => o.addEventListener('click', () => { chosen = o.dataset.pol; $('#nc-pol').value = `${o.dataset.pol} — ${o.dataset.cust}`; $('#nc-pol-results').innerHTML = ''; }));
        } catch (e) {}
      }, 250);
    });
    $('#nc-ok').addEventListener('click', async () => {
      if (!chosen) return toast('Find and pick a policy first.', 'err');
      try {
        const r = await api('/claims', { method: 'POST', body: {
          policyId: chosen, loss: $('#nc-loss').value, lossDate: $('#nc-date').value,
          place: $('#nc-place').value, whatHappened: $('#nc-what').value,
          estimateCents: $('#nc-est').value ? parseInt($('#nc-est').value, 10) : null,
        } });
        m.remove();
        toast('Claim ' + r.id + ' opened', 'ok');
        go('#/claim/' + r.id);
      } catch (e) { toast(e.message, 'err'); }
    });
  }

  /* ---------------- keyboard ---------------- */
  document.addEventListener('keydown', e => {
    if (e.target.matches('input, textarea, select')) return;
    const k = e.key;
    if (k === '/') {
      const g = $('#gsearch') || $('#f-q') || $('#cu-q');
      if (g) { e.preventDefault(); g.focus(); g.select(); }
    } else if (k === '?') {
      const m = modal(`<h3>Keyboard</h3><table class="help-table">
        <tr><td><kbd>/</kbd></td><td>search</td></tr>
        <tr><td><kbd>j</kbd> / <kbd>k</kbd></td><td>down / up a row</td></tr>
        <tr><td><kbd>x</kbd></td><td>select row</td></tr>
        <tr><td><kbd>↵</kbd></td><td>open selected claim / customer</td></tr>
        <tr><td><kbd>e</kbd></td><td>export exactly what is on screen</td></tr>
        <tr><td><kbd>m</kbd> <kbd>c</kbd> <kbd>r</kbd></td><td>morning / claims / reports</td></tr>
        <tr><td><kbd>esc</kbd></td><td>close dialogs</td></tr></table>
        <div class="mrow"><button class="btn primary" id="help-ok">Close</button></div>`);
      $('#help-ok').addEventListener('click', () => m.remove());
    } else if (k === 'Escape') {
      $$('.modal-back').forEach(x => x.remove());
    } else if (k === 'm') go('#/');
    else if (k === 'c') go('#/claims');
    else if (k === 'r' && (S.user.role === 'SUPERVISOR' || S.user.role === 'AUDITOR')) go('#/reports');
    else if ((k === 'j' || k === 'k') && S.route && S.route.parts[0] === 'claims' && S.listData) {
      const rows = S.listData.rows;
      if (rows.length) {
        S.cursor = (S.cursor + (k === 'j' ? 1 : -1) + rows.length) % rows.length;
        $$('#claims-body tr').forEach((tr, i) => tr.classList.toggle('kbd-cursor', i === S.cursor));
        const tr = $$('#claims-body tr')[S.cursor];
        if (tr) tr.scrollIntoView({ block: 'nearest' });
      }
    } else if (k === 'x' && S.route && S.route.parts[0] === 'claims' && S.listData) {
      const r = S.listData.rows[S.cursor];
      if (r) { if (S.sel.has(r.id)) S.sel.delete(r.id); else S.sel.add(r.id); renderRows(S.listData, S.listFilters); }
    } else if (k === 'Enter' && S.route && S.route.parts[0] === 'claims' && S.listData) {
      const r = S.listData.rows[S.cursor];
      if (r) go('#/claim/' + r.id);
    } else if (k === 'e' && S.route && S.route.parts[0] === 'claims') {
      const b = $('#export'); if (b) b.click();
    }
  });

  /* ---------------- boot ---------------- */
  async function boot() {
    try {
      const me = await api('/me');
      S.user = me.user;
      S.codes = await api('/codes');
      S.people = (await api('/people')).people;
    } catch (e) {
      S.user = null;
    }
    if (!S.codes) { try { S.codes = await api('/codes'); } catch (e) { S.codes = { products: {}, losses: {}, claim_status: {}, payment_status: {} }; } }
    if (!S.people.length) { try { S.people = (await api('/people')).people; } catch (e) {} }
    route();
    if (FILM && window.Film && window.Film.start) window.Film.start({ api, S, go, route, signIn, renderClaim, renderClaimsList, toast });
  }

  window.App = { api, S, go, route, signIn, get FILM() { return FILM; }, AS_OF, fmtC };
  boot();
})();
