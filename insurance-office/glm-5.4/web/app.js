// Harbor & Pine claims portal: the shell around the pages.
import { S, api, h, raw, esc, money, fmtDate, fmtShort, fmtStamp, daysBetween, person, personName, product, loss, STATUS_LABEL, ROLE_LABEL, go, parseHash, toast, sound, debounce, MONTHS_LONG, initials, todayLong, greeting } from './core.js';
import { renderList, L, listKeys, setView } from './list.js';
import { renderClaim, claimKeys } from './claim.js';
import { renderMorning, renderNumbers, renderWaiting, renderCustomers, renderCustomer, renderPolicy, morningKeys } from './pages.js';
import { modal, closeModal, onModalKey, showError } from './ui.js';
import { createAudio } from './audio.js';

export const BRAND = `<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="16" fill="#1f6d57"/><path d="M16 5l-4.2 7.6h2.6L10 19h4v8h4v-8h4l-4.4-6.4h2.6z" fill="#fff"/><path d="M4 24.5c2.5 0 2.5 1.6 5 1.6s2.5-1.6 5-1.6 2.5 1.6 5 1.6 2.5-1.6 5-1.6 2.5 1.6 5 1.6v-2.4c-2.5 0-2.5-1.6-5-1.6s-2.5 1.6-5 1.6-2.5-1.6-5-1.6-2.5 1.6-5 1.6-2.5-1.6-5-1.6-2.5 1.6-5 1.6z" fill="#9fd3c2"/></svg>`;
const ICON = {
  morning: 'M4 13h6V4H4v9zm0 7h6v-4H4v4zm8 0h6V4h-6v16zm8 0h6v-9h-6v9zM2 22h20v2H2z',
  claims: 'M6 2h9l5 5v15H6V2zm8 1.5V8h4.5L14 3.5zM8 11h8v2H8v-2zm0 4h8v2H8v-2zm0 4h5v2H8v-2z',
  sign: 'M9 16.2l-3.5 3.5L3 17l1.4-1.4 1.1 1.1 2.1-2.1L9 16.2zm0-6L5.5 13.7 3 11l1.4-1.4 1.1 1.1 2.1-2.1L9 10.2zm0-6L5.5 7.7 3 5l1.4-1.4 1.1 1.1 2.1-2.1L9 4.2zM11 5h10v2H11V5zm0 4h10v2H11V9zm0 4h10v2H11v-2zm0 4h10v2H11v-2z',
  waiting: 'M9 16.2l-3.5 3.5L3 17l1.4-1.4 1.1 1.1 2.1-2.1L9 16.2zm0-6L5.5 13.7 3 11l1.4-1.4 1.1 1.1 2.1-2.1L9 10.2zm0-6L5.5 7.7 3 5l1.4-1.4 1.1 1.1 2.1-2.1L9 4.2zM11 5h10v2H11V5zm0 4h10v2H11V9zm0 4h10v2H11v-2zm0 4h10v2H11v-2z',
  numbers: 'M5 9.2h3V19H5V9.2zm5.5-5h3V19h-3V4.2zM16 10.2h3V19h-3v-8.8zM2 21h20v2H2z',
  customers: 'M12 12a4 4 0 100-8 4 4 0 000 8zm0 2c-3.3 0-8 1.7-8 5v2h16v-2c0-3.3-4.7-5-8-5z',
};
export function canNumbers() { return S.user && (S.user.role === 'SUPERVISOR' || S.user.role === 'AUDITOR'); }

export async function boot() {
  // ?film=1 plays a morning by itself (web/film.js). It always starts from the same file, so that is put back first.
  S.film = new URLSearchParams(location.search).has('film');
  S.audio = createAudio({ film: S.film });
  if (S.film) { try { await api('DELETE', '/api/session'); await api('POST', '/api/demo/reset', {}); } catch {} }
  try { S.user = (await api('GET', '/api/whoami')).user; } catch (e) { toast(e.message, 'bad'); }
  if (S.user) await enter({ fresh: false });
  else {
    try { S.meta = await api('GET', '/api/meta'); } catch { S.meta = { people: [], products: {}, losses: {} }; }
    renderSignin();
  }
  if (S.film) (await import('./film.js')).playFilm();
}
async function enter({ fresh = true } = {}) {
  S.meta = await api('GET', '/api/meta');
  await loadRows();
  if (fresh || !location.hash || location.hash === '#/' || parseHash().page === 'claims' && parseHash().view.q) go('/morning', { replace: true });
  window.hp = { refresh, reloadRows: loadRows, refreshNav: () => renderShell(S.route), audio: () => S.audio, go, reset: async () => { await api('POST', '/api/demo/reset', {}); await refresh(); toast('Back to the morning of ' + fmtDate(S.meta.today) + ', as the old program left it.'); } };
  route();
}
export async function loadRows() {
  const out = await api('GET', '/api/claims');
  S.rows = out.rows;
}

let scrollMemory = {};
async function refresh() {
  await loadRows();
  route(true);
}

export function route(keepScroll = false) {
  closeModal();
  document.querySelectorAll('.dd.open').forEach(x => x.classList.remove('open'));
  if (!S.user) return renderSignin();
  const r = parseHash();
  S.route = r;
  renderShell(r);
  const main = document.getElementById('main');
  if (!keepScroll) main.scrollTop = 0;
  main.onclick = null;
  document.body.dataset.page = r.page;
  if (r.page === 'claims' && r.id) renderClaim(main, r.id);
  else if (r.page === 'claims') renderList(main, r.view);
  else if (r.page === 'numbers') canNumbers() ? renderNumbers(main) : (main.innerHTML = h`<div class="page"><div class="card"><div class="card-body">Numbers belong to supervisors and auditors. Intake and adjusters see what matters on their own claims.</div></div></div>`);
  else if (r.page === 'waiting') renderWaiting(main);
  else if (r.page === 'customers') renderCustomers(main, r.view);
  else if (r.page === 'customer') renderCustomer(main, r.id);
  else if (r.page === 'policy') renderPolicy(main, r.id);
  else { main.innerHTML = ''; renderMorning(main); }
}

function renderShell(r) {
  const root = document.getElementById('app');
  root.className = 'app';
  if (!document.getElementById('main')) {
    root.innerHTML = h`<header class="topbar">
      <a href="#/morning" class="brand" style="text-decoration:none">${raw(BRAND)}<span>Harbor &amp; Pine<small>Claims</small></span></a>
      <div class="search"><svg class="ico" viewBox="0 0 24 24"><path d="M15.5 14h-.8l-.3-.3a6.5 6.5 0 10-.7.7l.3.3v.8l5 5 1.5-1.5-5-5zm-6 0A4.5 4.5 0 1114 9.5 4.5 4.5 0 019.5 14z"/></svg>
        <input id="g-search" type="search" placeholder="Search claims, customers, policies, phone numbers…" autocomplete="off" spellcheck="false" aria-label="Search"><span class="kbd">/</span></div>
      <div class="who"><div class="meta"><div>${esc(S.user.name)}</div><small>${esc(roleLine(S.user))}</small></div><span class="avatar" style="background:#1f6d57">${esc(initials(S.user.name))}</span>
        <button class="btn sm icon" id="snd" title="Sound on or off" aria-label="Sound"></button>
        <button class="btn sm" id="signout" style="background:transparent;border-color:rgba(255,255,255,.2);color:#fff" title="Sign out">Sign out</button></div>
    </header>
    <nav class="nav" id="nav"></nav><main class="main" id="main" tabindex="-1"></main>`;
    const gs = document.getElementById('g-search');
    gs.addEventListener('input', debounce(() => {
      const q = gs.value.trim();
      if (S.route.page === 'claims') setView({ q });
    }, 160));
    gs.addEventListener('keydown', e => {
      if (e.key === 'Enter') { const q = gs.value.trim(); if (S.route.page !== 'claims') go('/claims' + (q ? '?q=' + encodeURIComponent(q) : '')); }
      if (e.key === 'Escape') { gs.value = ''; if (S.route.page === 'claims') setView({ q: null }); gs.blur(); }
    });
    const snd = document.getElementById('snd');
    const drawSnd = () => { snd.innerHTML = S.audio && S.audio.on ? '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9H4zm12.5 3a3.5 3.5 0 00-2-3.15v6.3a3.5 3.5 0 002-3.15zm-2-7v2.1a5 5 0 010 9.8V19a7 7 0 000-14z"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9H4zm12 .8L15.2 10.5 17.2 12.5 15.2 14.5 16 15.3 18 13.3 20 15.3 20.8 14.5 18.8 12.5 20.8 10.5 20 9.7 18 11.7z"/></svg>'; snd.classList.toggle('off', !(S.audio && S.audio.on)); };
    drawSnd();
    snd.addEventListener('click', () => { const on = !(S.audio && S.audio.on); if (S.audio) S.audio.setOn(on); drawSnd(); if (on) sound('click'); });
    document.getElementById('signout').addEventListener('click', async () => { await api('DELETE', '/api/session'); S.user = null; S.rows = []; renderSignin(); });
    gs.value = '';
  }
  const waiting = S.user.role === 'INTAKE' ? 0 : S.rows.reduce((a, x) => a + (x.waitingCount || 0), 0);
  const open = S.rows.filter(x => x.status !== 'closed').length;
  const items = [['morning', 'Morning', null, null], ['claims', 'Claims', S.user.role === 'AUDITOR' ? null : open, null]];
  if (S.user.role !== 'INTAKE') items.push(['waiting', 'To sign', waiting, 'amber']);
  if (canNumbers()) items.push(['numbers', 'Numbers', null, null]);
  items.push(['customers', 'Customers', null, null]);
  document.getElementById('nav').innerHTML = items.map(([k, label, count, cls]) => `<a href="#/${k}" class="${r.page === k || (k === 'claims' && r.page === 'claims') ? 'on' : ''}" data-nav="${k}"><svg viewBox="0 0 24 24"><path d="${ICON[k]}"/></svg>${label}${count ? `<span class="count ${cls || ''}">${count}</span>` : ''}</a>`).join('')
    + `<div class="sep"></div><a href="#/claims?special=overdue" class="${r.view.special === 'overdue' ? 'on' : ''}"><svg viewBox="0 0 24 24"><path d="${ICON.claims}"/></svg>Overdue<span class="count ${'red'}">${S.rows.filter(x => x.status !== 'closed' && x.lastActivity < S.meta.cutoff30).length}</span></a>
       <div class="foot">Everything you see is the live file.<br>Today is ${esc(fmtDate(S.meta.today))}.</div>`;
  const gs = document.getElementById('g-search');
  if (S.route.page === 'claims' && r.view.q && gs.value !== r.view.q) gs.value = r.view.q;
}

function roleLine(u) { return u.role === 'AUDITOR' ? 'Auditor, reads everything' : u.role === 'INTAKE' ? 'Intake' : `${ROLE_LABEL[u.role]}, ${u.team}`; }

function renderSignin() {
  const root = document.getElementById('app');
  root.className = ''; root.innerHTML = '';
  const body = document.createElement('div');
  body.className = 'signin'; body.id = 'signin';
  const groups = [['ADJUSTER', 'Adjusters'], ['SUPERVISOR', 'Supervisors'], ['INTAKE', 'Intake'], ['AUDITOR', 'Audit']];
  body.innerHTML = h`<div class="card">
    <div class="brandbox">${raw(BRAND)}<div><h1>Harbor &amp; Pine</h1><div class="muted">Claims, payments and the file behind them</div></div></div>
    <p class="lead">Sign in as whoever is at the desk. Each person sees and can do what their job allows.</p>
    ${raw(groups.map(([role, label]) => S.meta.people.filter(p => p.role === role).length ? `<div class="group"><h4>${label}</h4><div class="ppl">${S.meta.people.filter(p => p.role === role).map(p => `<button data-login="${esc(p.login)}"><span class="avatar" style="background:${role === 'ADJUSTER' ? '#2a5d84' : role === 'SUPERVISOR' ? '#1f6d57' : role === 'INTAKE' ? '#5b4a8a' : '#6b7886'}">${esc(initials(p.name))}</span><span><span class="nm">${esc(p.name)}${p.left ? ' <span class="badge bad" style="height:15px;font-size:10px">left</span>' : ''}</span><span class="rl">${esc(p.login)}${p.team ? ' · ' + esc(p.team) : ''}</span></span></button>`).join('')}</div></div>` : '').join(''))}
    <div class="muted small" style="margin-top:14px">Auditors read everything and change nothing. Intake opens claims and hands them on. Adjusters and supervisors work claims and enter payments.</div>
  </div>`;
  root.appendChild(body);
  body.addEventListener('click', async e => {
    const b = e.target.closest('[data-login]'); if (!b) return;
    b.classList.add('on');
    try { S.user = await api('POST', '/api/session', { userId: b.dataset.login }); sound('ok'); await enter({ fresh: true }); }
    catch (err) { toast(err.message, 'bad'); }
  });
  window.hp = { audio: () => S.audio, signin: async login => { S.user = await api('POST', '/api/session', { userId: login }); await enter(); } };
}

// ---------- new claim ----------
export function newClaimModal(prefill = {}) {
  if (!S.user || S.user.role === 'AUDITOR') return;
  let picked = null;
  const bg = modal({ title: 'Open a new claim', wide: true, body: '', foot: '' });
  if (prefill.policyId) api('GET', '/api/policies/' + encodeURIComponent(prefill.policyId)).then(d => { picked = d; if (document.getElementById('modal-bg') === bg) step2(); }).catch(() => {});
  else if (prefill.customerId) step1('', prefill.customerId);
  const step1 = (_, customerId) => {
    bg.querySelector('.mbody').innerHTML = h`<div class="field"><label>Who is the customer?</label><input class="input" id="nc-q" placeholder="Type a name, town, phone number or policy number" autocomplete="off"></div>
      <div id="nc-results" class="muted">Start typing to look through ${S.rows.length ? 'everyone' : 'the customers'}.</div>`;
    bg.querySelector('.mfoot').innerHTML = h`<button class="btn" data-close>Cancel</button>`;
    const inp = bg.querySelector('#nc-q');
    setTimeout(() => inp.focus(), 30);
    const search = async () => {
      const q = inp.value.trim();
      const out = bg.querySelector('#nc-results');
      if (q.length < 2) { out.innerHTML = h`<span class="muted">Keep typing.</span>`; return; }
      const res = await api('GET', '/api/customers?q=' + encodeURIComponent(q));
      out.innerHTML = res.rows.length ? res.rows.map(c => `<div class="nc-cust"><div class="name">${esc(c.name)} <span class="muted">· ${esc(c.town)}</span> <span class="cell-sub">${esc(c.phone || '')}</span></div>${c.policies.map(p => `<button class="nc-pol" data-pol="${esc(p.id)}"><span class="badge">${esc(product(p.product))}</span> <b>${esc(p.id)}</b> ${esc(p.insured || '')} <span class="cell-sub">${fmtShort(p.start)} – ${p.end ? fmtShort(p.end) : 'now'}</span></button>`).join('')}</div>`).join('')
        : `<div class="note">Nobody called "${esc(q)}". Check the spelling, or the customer is not in the book yet.</div>`;
      out.querySelectorAll('[data-pol]').forEach(b => b.addEventListener('click', async () => {
        const d = await api('GET', '/api/policies/' + encodeURIComponent(b.dataset.pol));
        picked = d; sound('click'); step2();
      }));
    };
    inp.addEventListener('input', debounce(search, 160));
    if (customerId) { api('GET', '/api/customers/' + encodeURIComponent(customerId)).then(d => { out.innerHTML = cResultHtml(d.customer); out.querySelectorAll('[data-pol]').forEach(b => b.addEventListener('click', async () => { picked = await api('GET', '/api/policies/' + encodeURIComponent(b.dataset.pol)); step2(); })); }); }
  };
  const step2 = () => {
    const pol = picked.policy, cust = picked.customer;
    const adjusters = S.meta.people.filter(p => !p.left && (p.role === 'ADJUSTER' || p.role === 'SUPERVISOR') && p.team === pol.office);
    bg.querySelector('.mbody').innerHTML = h`<div class="ok">${esc(cust.name)} · ${esc(pol.id)} · ${esc(product(pol.product))}: ${esc(pol.insured || '')} · ${esc(pol.office)}</div>
      <div class="grid-2"><div class="field"><label for="nc-date">When did it happen?</label><input class="input" type="date" id="nc-date" value="${S.meta.today}" max="${S.meta.today}"></div>
      <div class="field"><label for="nc-loss">What kind of loss?</label><select class="select" id="nc-loss"><option value="">Choose…</option>${raw(Object.entries(S.meta.losses).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join(''))}</select></div></div>
      <div class="field"><label for="nc-place">Where?</label><input class="input" id="nc-place" value="${esc(cust.address + ', ' + cust.town)}"></div>
      <div class="field"><label for="nc-what">What happened? <span class="muted">in the customer's own words</span></label><textarea class="input" id="nc-what" rows="3" placeholder="The customer says…"></textarea></div>
      <div class="field"><label for="nc-adj">Give it to</label><select class="select" id="nc-adj"><option value="">Leave it unassigned for now</option>${raw(adjusters.map(p => `<option value="${esc(p.login)}">${esc(p.name)} (${ROLE_LABEL[p.role]})</option>`).join(''))}</select><div class="hint">Claims stay with their own office, ${esc(pol.office)}.</div></div>
      <div class="field"><label for="nc-note">First note <span class="muted">optional</span></label><input class="input" id="nc-note" placeholder="Anything the next person should know"></div>
      <div id="nc-cover" class="note hidden"></div><div class="err hidden"></div>`;
    bg.querySelector('.mfoot').innerHTML = h`<button class="btn" id="nc-back">Back</button><button class="btn primary" id="nc-save" disabled>Open the claim</button>`;
    const date = bg.querySelector('#nc-date'), lossSel = bg.querySelector('#nc-loss'), what = bg.querySelector('#nc-what'), save = bg.querySelector('#nc-save'), cover = bg.querySelector('#nc-cover');
    const check = () => {
      save.disabled = !(date.value && lossSel.value && what.value.trim());
      cover.classList.add('hidden');
      if (!date.value || !lossSel.value) return;
      const inPeriod = date.value >= pol.start && (!pol.end || date.value <= pol.end);
      const kind = pol.covers.includes(lossSel.value);
      const text = inPeriod && kind ? `Looks covered: the loss is while this policy counts (${fmtDate(pol.start)} – ${pol.end ? fmtDate(pol.end) : 'open'}) and this policy pays for ${loss(lossSel.value).toLowerCase()}.`
        : !inPeriod ? `Not covered: it did not happen while this policy counted (${fmtDate(pol.start)} – ${pol.end ? fmtDate(pol.end) : 'open'}). The claim can still be opened, and will be marked not covered.`
          : `Not covered: this policy does not pay for ${loss(lossSel.value).toLowerCase()}. The claim can still be opened, and will be marked not covered.`;
      cover.textContent = text;
      cover.className = inPeriod && kind ? 'ok' : 'note';
    };
    for (const el of [date, lossSel, what]) el.addEventListener('input', check);
    bg.querySelector('#nc-back').addEventListener('click', step1);
    save.addEventListener('click', async () => {
      save.disabled = true;
      try {
        const out = await api('POST', '/api/claims', { policyId: pol.id, lossDate: date.value, loss: lossSel.value, place: bg.querySelector('#nc-place').value, whatHappened: what.value, adjusterId: bg.querySelector('#nc-adj').value || null, note: bg.querySelector('#nc-note').value || undefined });
        closeModal(); sound('ok');
        await refresh();
        go('/claims/' + out.id);
        toast(`Claim ${out.id} opened for ${cust.name}.`);
      } catch (e) { showError(bg, e.message); save.disabled = false; }
    });
    setTimeout(() => lossSel.focus(), 30);
  };
  if (!prefill.policyId) step1(null, prefill.customerId);
}
window.addEventListener('hp:new-claim', e => newClaimModal(e.detail || {}));
function cResultHtml(c) { return h`<div class="nc-cust" data-id="${c.id}"><div class="name">${c.name} <span class="muted">· ${c.town}</span> <span class="cell-sub">${c.phone || ''}</span></div>${raw((c.policies || []).map(p => `<button class="nc-pol" data-pol="${esc(p.id)}"><span class="badge">${esc(product(p.product))}</span> <b>${esc(p.id)}</b> ${esc(p.insured || '')} <span class="cell-sub">${fmtShort(p.start)} – ${p.end ? fmtShort(p.end) : 'now'}</span></button>`).join(''))}</div>`; }

// ---------- keyboard ----------
let helpOpen = false;
function toggleHelp() {
  helpOpen = !helpOpen;
  let el = document.getElementById('help');
  if (helpOpen) {
    el = document.createElement('div'); el.id = 'help'; el.className = 'help';
    el.innerHTML = h`<h3 style="margin-bottom:6px">Keyboard</h3><table>
      <tr><td><span class="kbd dark">/</span></td><td>Search</td></tr><tr><td><span class="kbd dark">↑</span> <span class="kbd dark">↓</span></td><td>Move through a list</td></tr>
      <tr><td><span class="kbd dark">Enter</span></td><td>Open what is selected</td></tr><tr><td><span class="kbd dark">x</span></td><td>Select a row for work in bulk</td></tr>
      <tr><td><span class="kbd dark">e</span></td><td>Export the rows on screen</td></tr><tr><td><span class="kbd dark">Esc</span></td><td>Close, go back, clear</td></tr>
      <tr><td><span class="kbd dark">?</span></td><td>This help</td></tr></table>
      <div class="muted small" style="margin-top:8px">g then m: morning · c: claims · s: to sign · n: numbers</div>`;
    document.body.appendChild(el);
  } else if (el) el.remove();
}
let gPending = false;
document.addEventListener('keydown', e => {
  if (onModalKey(e)) return;
  const inField = e.target instanceof Element && e.target.matches('input, textarea, select');
  if (e.key === '?' && !inField) { e.preventDefault(); return toggleHelp(); }
  if (e.key === 'Escape' && helpOpen) { toggleHelp(); return; }
  if (e.key === '/' && !inField) { e.preventDefault(); document.getElementById('g-search')?.focus(); return; }
  if (inField && e.target.id === 'g-search' && S.route?.page === 'claims' && listKeys(e)) { e.preventDefault(); return; }
  if (inField) return;
  if (S.route?.page === 'claims' && listKeys(e)) { e.preventDefault(); return; }
  if (S.route?.page === 'claims' && S.route.id && claimKeys(e)) { e.preventDefault(); return; }
  if (S.route?.page === 'morning' && morningKeys(e)) { e.preventDefault(); return; }
  if (e.key === 'Escape') document.querySelectorAll('.dd.open').forEach(x => x.classList.remove('open'));
  if (e.key === 'g' && !gPending) { gPending = true; setTimeout(() => { gPending = false; }, 900); return; }
  if (gPending) { gPending = false; const map = { m: '/morning', c: '/claims', s: '/waiting', n: '/numbers', u: '/customers' }; if (map[e.key]) { e.preventDefault(); go(map[e.key]); } }
});
window.addEventListener('hashchange', () => { if (S.user) route(); });
window.addEventListener('hp:refresh', refresh);

boot();
