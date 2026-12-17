// One claim: what happened, what has been done, what happens next.
import { S, api, h, raw, esc, money, fmtDate, fmtShort, fmtStamp, STATUS_LABEL, FLAG_LABEL, go, toast, sound, initials, downloadCsv, personName } from './core.js';
import { formModal, closeModal, dollarsToCents, centsToDollars, confirmModal, showError } from './ui.js';
import { badge, who } from './list.js';

const C = { id: null, d: null };
const isIntake = () => S.user.role === 'INTAKE';
const isAuditor = () => S.user.role === 'AUDITOR';

export async function renderClaim(root, id) {
  root.innerHTML = h`<div class="page"><div class="muted">Opening ${id}…</div></div>`;
  let d;
  try { d = await api('GET', `/api/claims/${encodeURIComponent(id)}/detail`); }
  catch (e) { root.innerHTML = h`<div class="page"><div class="card"><div class="card-body"><h2>No claim ${id}</h2><p>${e.message}</p><p><a href="#/claims">Back to the claims</a></p></div></div></div>`; return; }
  C.id = id; C.d = d;
  draw(root);
}

async function patch(body, okMsg) {
  try {
    const out = await api('PATCH', `/api/claims/${C.id}`, { version: C.d.claim.version, ...body });
    sound('ok');
    if (okMsg) toast(okMsg);
    await refreshClaim();
    return out;
  } catch (e) {
    if (e.status === 409) { toast('Somebody else changed this claim since you looked. Showing the latest.', 'warn'); await refreshClaim(); }
    else toast(e.message, 'warn');
    sound('bad');
  }
}
async function refreshClaim() {
  C.d = await api('GET', `/api/claims/${C.id}/detail`);
  if (window.hp?.reloadRows) { await window.hp.reloadRows(); window.hp.refreshNav(); }
  const root = document.getElementById('main');
  const y = root.scrollTop;
  draw(root);
  root.scrollTop = y;
}

function stepIcon(step) { return step.state === 'done' ? '✓' : step.state === 'warn' ? '!' : step.key === 'assign' ? '→' : '•'; }

function timeline(d) {
  const items = [];
  for (const n of d.notes) items.push({ at: n.written, who: n.by, whoName: n.byName, kind: 'note', text: n.note });
  for (const e of d.history) {
    if (e.field === 'payment' || e.field === 'signature') items.push({ at: e.at, who: e.userId, whoName: personName(e.userId), kind: 'sys', text: String(e.to ?? '') });
    else {
      const name = e.userId ? personName(e.userId) : 'Somebody';
      const val = f => v => f === 'reserveCents' || f === 'estimateCents' ? (v == null ? 'nothing' : money(v)) : f === 'status' ? STATUS_LABEL[v] : f === 'adjusterId' ? personName(v) : String(v);
      let text;
      if (e.field === 'status' && e.from == null) text = `opened the claim`;
      else if (e.field === 'adjusterId' && e.from == null) text = `gave the claim to ${val(e.field)(e.to)}`;
      else if (e.field === 'adjusterId' && e.to == null) text = `took the claim back from ${val(e.field)(e.from)}`;
      else text = `changed ${({ reserveCents: 'the amount set aside', estimateCents: 'the estimate', status: 'the status', adjusterId: 'the adjuster' })[e.field] || e.field} from ${val(e.field)(e.from)} to ${val(e.field)(e.to)}`;
      items.push({ at: e.at, who: e.userId, whoName: name, kind: 'sys', text });
    }
  }
  return items.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.kind === 'note' ? -1 : 1));
}

function payLine(p, can) {
  const mine = p.entered_by === S.user.login;
  const signable = p.status === 'waiting' && can.approve && !mine;
  const stoppable = p.status === 'waiting' && (mine || (S.user.role === 'SUPERVISOR' && can.approve));
  return h`<div class="payline ${p.status}"><div><b>${p.id}</b> <span class="badge ${p.status === 'paid' ? (p.amount_cents < 0 ? 'warn' : 'paid') : p.status}">${p.status === 'paid' ? (p.amount_cents < 0 ? 'came back' : 'went out') : p.status === 'waiting' ? 'waiting' : 'stopped'}</span>
      <div class="sub">${fmtDate(p.date)} · ${esc(p.payee)} · entered by ${esc(p.enteredName || p.entered_by)}${p.signed_by ? `, signed by ${esc(p.signedName || p.signed_by)}` : ''}</div></div>
    <div class="amt num">${p.amount_cents < 0 ? '-' : ''}${money(Math.abs(p.amount_cents))}</div>
    <div class="nowrap">${signable ? h`<button class="btn sm primary" data-pay="sign" data-id="${p.id}">Sign</button>` : ''}${stoppable ? h`<button class="btn sm ${signable ? '' : 'danger'}" data-pay="stop" data-id="${p.id}">Stop</button>` : ''}</div></div>`;
}

function actionFor(step, d) {
  const can = d.can;
  switch (step.key) {
    case 'reserve': return can.reserve ? h`<a href="#" data-do="reserve">Set a reserve</a>` : '';
    case 'estimate': return can.estimate ? h`<a href="#" data-do="estimate">Add an estimate</a>` : '';
    case 'start': return can.status ? h`<a href="#" data-do="start">Start working on it</a>` : '';
    case 'assign': return can.assign ? h`<a href="#" data-do="assign">Hand it to an adjuster</a>` : '';
    case 'close': return can.status ? h`<a href="#" data-do="close">Close the claim</a>` : '';
    case 'closed-reserve': return can.reserve || can.status ? h`<a href="#" data-do="zero">Set it to nothing</a>` : '';
    case 'waiting': return h`<a href="#" data-do="payments">See the payment</a>`;
    case 'idle': return can.status || can.reserve ? h`<a href="#" data-do="note">Add a note</a>` : '';
    default: return '';
  }
}

function draw(root) {
  const d = C.d, c = d.claim, pol = d.policy, cust = d.customer, can = d.can, m = d.money;
  const next = d.next.find(s => s.state !== 'done');
  const primary = next && actionFor(next, d) ? next : null;
  const idx = ['new', 'open', 'decided', 'closed'].indexOf(c.status);
  root.innerHTML = h`<div class="page">
    <div class="claim-head">
      <div><div style="display:flex;align-items:center;gap:10px"><h1>${c.id}</h1>${badge(c.status)}${raw(c.flags.map(f => `<span class="badge ${f === 'closed-with-reserve' ? 'warn' : 'bad'}">${esc(FLAG_LABEL[f] || f)}</span>`).join(' '))}</div>
        <div class="sub"><a href="#/customer/${cust.id}">${cust.name}</a> · <a href="#/policy/${pol.id}">${pol.id}</a> · ${esc(product(pol.product))}${pol.insured ? ': ' + esc(pol.insured) : ''}</div></div>
      <div class="stepper">${raw(['new', 'open', 'decided', 'closed'].map((s, i) => `${i ? '<span class="ln"></span>' : ''}<span class="st ${i < idx ? 'done' : i === idx ? 'now' : ''}" ${can.status ? raw(`data-status="${s}" style="cursor:pointer"`) : ''} title="${esc(STATUS_LABEL[s])}">${STATUS_LABEL[s]}</span>`).join(''))}</div>
      <div style="margin-left:auto;display:flex;align-items:center;gap:10px">
        ${who(c.adjuster_id, d.adjuster?.name, d.adjuster?.left)}
        ${can.assign ? h`<button class="btn sm" data-do="assign">${c.adjuster_id ? 'Change' : 'Hand it on'}</button>` : ''}
        <span class="muted">·</span><span class="muted">${esc(c.office)}</span>
        ${can.pay ? h`<button class="btn" data-do="pay">Record a payment</button>` : ''}
        ${primary ? h`<button class="btn primary" data-do="${primary.key === 'reserve' || primary.key === 'closed-reserve' ? 'reserve' : primary.key}">${esc(actionLabel(primary))}</button>` : ''}
        ${can.note ? h`<button class="btn" data-do="note">Add a note</button>` : ''}
      </div>
    </div>
    <div class="claim-grid ${isIntake() ? 'two' : ''}">
      <div style="display:flex;flex-direction:column;gap:14px">
        <div class="card"><div class="card-head"><h2>The claim</h2></div><div class="card-body"><dl class="kv">
          <dt>Customer</dt><dd><a href="#/customer/${cust.id}">${cust.name}</a><div class="cell-sub">${esc(cust.town)}</div></dd>
          <dt>Policy</dt><dd><a href="#/policy/${pol.id}">${pol.id}</a><div class="cell-sub">${esc(product(pol.product))}${pol.insured ? ' · ' + esc(pol.insured) : ''}</div></dd>
          <dt>Kind of loss</dt><dd>${esc(loss(c.loss))}</dd>
          <dt>Happened on</dt><dd>${fmtDate(c.loss_date)}</dd>
          <dt>Reported</dt><dd>${fmtDate(c.reported)}${c.closed ? raw(`<div class="cell-sub">closed ${fmtDate(c.closed)}</div>`) : ''}</dd>
          <dt>Where</dt><dd>${esc(c.place || '')}</dd>
          <dt>Office</dt><dd>${esc(c.office)}</dd>
          <dt>Covered</dt><dd>${c.covered ? raw('<span class="badge paid">yes</span>') : raw('<span class="badge bad">no</span>')}<div class="cell-sub" style="white-space:normal">${esc(c.cover_reason || '')}</div></dd>
          </dl></div></div>
        <div class="card"><div class="card-head"><h2>The policy</h2></div><div class="card-body"><dl class="kv">
          <dt>Period</dt><dd>${fmtShort(pol.start)} – ${pol.end ? fmtShort(pol.end) : 'open'}</dd>
          ${isIntake() ? '' : h`<dt>Limit</dt><dd class="num">${money(pol.limit_cents)}</dd><dt>Deductible</dt><dd class="num">${money(pol.deductible_cents)}</dd>`}
          <dt>Pays for</dt><dd style="white-space:normal">${raw(pol.covers.map(k => `<span class="badge" style="margin:1px 2px 1px 0">${esc(loss(k))}</span>`).join(''))}</dd>
          </dl></div></div>
        ${d.otherClaims.length ? h`<div class="card"><div class="card-head"><h2>Other claims for ${esc(cust.name.split(' ')[0])}</h2><span class="right">${d.otherClaims.length}</span></div><table class="grid" style="table-layout:auto">${raw(d.otherClaims.map(o => `<tr data-go="/claims/${o.id}"><td style="width:90px;padding-left:14px"><a href="#/claims/${o.id}">${o.id}</a></td><td>${esc(product(o.product))}</td><td>${badge(o.status)}</td><td class="muted" style="padding-right:14px">${fmtShort(o.reported)}</td></tr>`).join(''))}</table></div>` : ''}
      </div>
      <div style="display:flex;flex-direction:column;gap:14px;min-width:0">
        <div class="card"><div class="card-head"><h2>What happened</h2><span class="right">in the customer's own words</span></div><div class="card-body"><div class="story">${esc(c.what_happened || '')}</div>
          <div class="cell-sub" style="margin-top:8px">Reported ${fmtDate(c.reported)}${c.place ? ' at ' + esc(c.place) : ''}.</div></div></div>
        <div class="card"><div class="card-head"><h2>Notes</h2><span class="right">${d.notes.length} note${d.notes.length === 1 ? '' : 's'}, ${d.history.length} changes</span>
            ${!isIntake() && !isAuditor() ? '' : ''}${isAuditor() ? h`<button class="btn sm" data-do="export" style="margin-left:8px">Download the file</button>` : ''}</div>
          <div class="card-body"><div class="timeline">${raw(timeline(d).map(t => `<div class="tl ${t.kind}"><span class="when">${esc(fmtStamp(t.at))}</span><div><span class="who">${esc(t.whoName || t.who || 'somebody')}</span>${t.kind === 'note' ? raw('<div class="txt note">') : ' '}<span class="txt">${esc(t.text)}</span>${t.kind === 'note' ? raw('</div>') : ''}</div></div>`).join(''))}</div>
          ${can.note ? h`<div class="composer" style="margin-top:12px"><textarea class="input" id="note-box" rows="2" placeholder="Write a note for the file. It stays there for good."></textarea><button class="btn primary" data-do="add-note" style="align-self:flex-end">Add note</button></div>` : ''}
          </div></div>
      </div>
      <div style="display:flex;flex-direction:column;gap:14px">
        ${d.next.length ? h`<div class="card"><div class="card-head"><h2>What's next</h2></div><div class="card-body"><div class="steps">${raw(d.next.map(s => `<div class="step ${s.state}"><span class="ic">${stepIcon(s)}</span><div>${esc(s.text)} ${raw(actionFor(s, d))}${s.who ? raw(`<div class="who">${esc(({ adjuster: 'the adjuster', intake: 'intake', supervisor: 'a supervisor' })[s.who])}</div>`) : ''}</div></div>`).join(''))}</div></div></div>` : ''}
        ${m ? h`<div class="card"><div class="card-head"><h2>Money</h2><span class="right">limit ${money(m.limitCents)}</span></div><div class="card-body">
          <div class="money-big">
            <div class="box"><div class="l">Set aside</div><div class="v num" ${can.reserve ? raw('data-do="reserve" style="cursor:pointer" title="Change"') : ''}>${money(c.reserve_cents)}</div></div>
            <div class="box"><div class="l">Estimate</div><div class="v num" ${can.estimate ? raw('data-do="estimate" style="cursor:pointer" title="Change"') : ''}>${c.estimate_cents == null ? raw('<span class="muted">—</span>') : money(c.estimate_cents)}</div></div>
            <div class="box"><div class="l">Paid so far</div><div class="v num">${money(m.paidCents)}</div></div>
          </div>
          <div style="margin:10px 0 4px"><div class="meter"><i style="width:${Math.min(100, (Math.max(0, m.paidCents) / m.limitCents) * 100).toFixed(2)}%"></i>${m.waitingCents ? raw(`<i class="w" style="width:${Math.min(100, Math.max(0, (m.limitCents - Math.max(0, m.paidCents)) / m.limitCents) * Math.min(1, m.waitingCents / Math.max(1, m.limitCents - Math.max(0, m.paidCents))) * 100).toFixed(2)}%"></i>`) : ''}${m.paidCents > m.limitCents ? raw('<i class="r" style="width:4%"></i>') : ''}</div>
            <div class="legend" style="margin-top:6px"><span><i style="background:var(--pine)"></i>paid ${money(m.paidCents)}</span>${m.waitingCents ? h`<span><i style="background:#d3a745"></i>waiting ${money(m.waitingCents)}</span>` : ''}<span><i style="background:var(--line-2)"></i>still available ${money(m.availableCents)}</span>${m.deductibleCents && !c.deductible_taken ? h`<span><i style="background:var(--ink)"></i>deductible ${money(m.deductibleCents)} comes off the first payment</span>` : ''}</div></div>
          <div style="margin-top:6px">${d.payments.length ? raw(d.payments.map(p => payLine(p, can)).join('')) : h`<div class="muted" style="padding:8px 0">No payments yet.</div>`}</div>
          <div class="chips" style="margin-top:10px">${can.pay ? h`<button class="btn" data-do="pay">Record a payment</button><button class="btn" data-do="recovery">Money came back</button>` : ''}</div>
        </div></div>` : ''}
        ${isIntake() ? h`<div class="card"><div class="card-head"><h2>Hand it on</h2></div><div class="card-body">${c.adjuster_id ? h`<div>This claim is with ${esc(d.adjuster?.name || c.adjuster_id)}. A supervisor moves claims between adjusters.</div>` : ''}<div class="chips" style="margin-top:${c.adjuster_id ? '8px' : '0'}">${can.assign ? h`<button class="btn primary" data-do="assign">${c.adjuster_id ? 'Change adjuster' : 'Give it to an adjuster'}</button>` : ''}<a class="btn" href="#/customers">Find another customer</a></div></div></div>` : ''}
        <div class="muted small">↑↓ move through notes · Esc back to the list</div>
      </div>
    </div></div>`;
  wire(root, d);
}
function actionLabel(step) { return ({ reserve: 'Set a reserve', estimate: 'Add an estimate', start: 'Start working on it', assign: 'Hand it to an adjuster', close: 'Close the claim', 'closed-reserve': 'Set it to nothing', waiting: 'See the payment', idle: 'Add a note' })[step.key] || step.key; }
const product = p => S.meta.products[p] || p;
const loss = l => S.meta.losses[l] || l;

function wire(root, d) {
  root.addEventListener('click', onClick);
  root.onkeydown = e => { if (e.target.id === 'note-box' && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); addNote(); } };
}
function onClick(e) {
  const goEl = e.target.closest('[data-go]'); if (goEl && !e.target.closest('a')) return go(goEl.dataset.go);
  const st = e.target.closest('[data-status]'); if (st) return patch({ status: st.dataset.status }, `Status set to ${STATUS_LABEL[st.dataset.status]}.`);
  const pay = e.target.closest('[data-pay]'); if (pay) return pay.dataset.pay === 'sign' ? sign(pay.dataset.id) : stop(pay.dataset.id);
  const el = e.target.closest('[data-do]'); if (!el) return;
  const act = el.dataset.do;
  if (act === 'reserve') return editMoney('reserveCents', C.d.claim.reserve_cents, 'Set aside');
  if (act === 'estimate') return editMoney('estimateCents', C.d.claim.estimate_cents, 'Estimate');
  if (act === 'start') return patch({ status: C.d.claim.status === 'new' ? 'open' : C.d.claim.status }, 'Now being worked on.');
  if (act === 'close') return closeFlow();
  if (act === 'zero') return patch({ reserveCents: 0, ...(C.d.claim.status === 'closed' ? {} : {}) }, 'Nothing is set aside now.');
  if (act === 'note') { document.getElementById('note-box')?.focus(); return; }
  if (act === 'add-note') return addNote();
  if (act === 'pay') return payModal();
  if (act === 'recovery') return recoveryModal();
  if (act === 'assign') return assignModal();
  if (act === 'payments') { document.querySelector('.payline.waiting')?.scrollIntoView({ block: 'center' }); return; }
  if (act === 'export') return exportFile();
}
async function addNote() {
  const box = document.getElementById('note-box'); if (!box) return;
  const text = box.value.trim(); if (!text) return box.focus();
  try { await api('POST', `/api/claims/${C.id}/notes`, { note: text }); sound('ok'); toast('Note added to the file.'); await refreshClaim(); }
  catch (e) { toast(e.message, 'warn'); }
}
function editMoney(field, current, label) {
  formModal({
    title: `${label} for claim ${C.id}`, intro: `The ${label.toLowerCase()} is what this claim is expected to cost. It is not money leaving the account.`,
    fields: [{ key: 'amount', label: `${label} ($)`, type: 'number', min: 0, step: '0.01', value: centsToDollars(current) || '', required: true }],
    okLabel: 'Save',
    submit: async v => {
      const cents = dollarsToCents(v.amount);
      if (!Number.isInteger(cents) || cents < 0) throw new Error('Enter an amount in dollars.');
      closeModal();
      await patch({ [field]: cents }, `${label} set to ${money(cents)}.`);
    },
  });
}
async function closeFlow() {
  const d = C.d;
  if (d.money && d.money.waitingCents > 0) return toast('A claim cannot close with a payment still waiting for a second signature.', 'warn');
  if (d.claim.reserve_cents > 0) {
    const zero = await confirmModal({ title: `Close ${C.id}?`, text: h`${money(d.claim.reserve_cents)} is still set aside. Closed claims should have nothing set aside.`, okLabel: 'Close and set aside nothing' });
    if (!zero) return;
    return patch({ status: 'closed', reserveCents: 0 }, `Claim ${C.id} closed.`);
  }
  const ok = await confirmModal({ title: `Close ${C.id}?`, text: 'The claim is finished. It can be reopened later if something else comes up.', okLabel: 'Close the claim' });
  if (ok) await patch({ status: 'closed' }, `Claim ${C.id} closed.`);
}
function assignModal() {
  const office = C.d.claim.office;
  const opts = S.meta.people.filter(p => !p.left && (p.role === 'ADJUSTER' || p.role === 'SUPERVISOR') && p.team === office);
  formModal({
    title: `Who takes claim ${C.id}?`, intro: `Claims stay with their own office, ${office}.`,
    fields: [{ key: 'login', label: 'Adjuster', options: [{ value: '', label: 'Nobody yet' }, ...opts.map(p => ({ value: p.login, label: `${p.name} (${ROLE_LABEL[p.role]})` }))], value: C.d.claim.adjuster_id || '' }],
    okLabel: 'Give the claim',
    submit: async v => { closeModal(); await patch({ adjusterId: v.login || null }, v.login ? `Claim given to ${personName(v.login)}.` : 'Claim is unassigned now.'); },
  });
}
function payModal() {
  const d = C.d, m = d.money, pol = d.policy;
  const needGross = pol.deductible_cents > 0 && !d.claim.covered ? false : pol.deductible_cents > 0 && !d.claim.deductible_taken;
  const limit = S.user.paysUpToCents;
  formModal({
    title: `Record a payment on ${C.id}`,
    intro: h`${money(m.availableCents)} is still available under the policy's limit of ${money(m.limitCents)}.${needGross ? raw(` The deductible of ${money(m.deductibleCents)} comes off the first payment.`) : ''}${limit != null ? raw(` You can pay up to <b>${money(limit)}</b> on your own; more waits for a second signature.`) : ''}`,
    fields: [
      { key: 'amount', label: needGross ? 'Amount before the deductible ($)' : 'Amount ($)', type: 'number', min: 0.01, step: '0.01', required: true, hint: needGross ? 'The deductible is taken off this payment.' : '' },
      { key: 'payee', label: 'Who is it for?', required: true, placeholder: 'Perch Cove Marina', list: [...new Set(d.payments.map(p => p.payee))] },
      { key: 'note', label: raw('What is it for? <span class="muted">optional</span>'), placeholder: 'Repairs, replacement, towing…' },
    ],
    okLabel: 'Record payment',
    submit: async (v, bg) => {
      const amountCents = dollarsToCents(v.amount);
      if (!Number.isInteger(amountCents) || amountCents <= 0) throw new Error('Enter an amount in dollars, more than zero.');
      if (!v.payee.trim()) throw new Error('Say who the payment is for.');
      const body = { amountCents, payee: v.payee.trim(), key: crypto.randomUUID() };
      if (needGross) body.grossCents = amountCents, body.amountCents = amountCents - pol.deductible_cents;
      try {
        const out = await api('POST', `/api/claims/${C.id}/payments`, body);
        closeModal(); sound(out.status === 'paid' ? 'pay' : 'ok');
        await refreshClaim();
        toast(out.status === 'paid' ? `${out.id} went out: ${money(body.amountCents)} to ${v.payee.trim()}.` : `${out.id} is waiting for a second signature: ${money(body.amountCents)} to ${v.payee.trim()}.`, out.status === 'paid' ? 'ok' : 'warn');
      } catch (e) { throw new Error(e.message); }
    },
  });
  const bg = document.getElementById('modal-bg');
  if (bg) { const inp = bg.querySelector('#f-payee'); const dl = document.createElement('datalist'); dl.id = 'payees'; dl.innerHTML = [...new Set(d.payments.map(p => p.payee))].map(p => `<option value="${esc(p)}">`).join(''); bg.querySelector('.modal').appendChild(dl); inp.setAttribute('list', 'payees'); }
}
function recoveryModal() {
  const m = C.d.money;
  formModal({
    title: `Money that came back on ${C.id}`, intro: 'When a payment comes back to us, for example from a salvage sale or a refund, it counts against the claim.',
    fields: [{ key: 'amount', label: 'Amount ($)', type: 'number', min: 0.01, step: '0.01', required: true }, { key: 'payee', label: 'From whom?', required: true }],
    okLabel: 'Record it',
    submit: async v => {
      const amountCents = dollarsToCents(v.amount);
      if (!Number.isInteger(amountCents) || amountCents <= 0) throw new Error('Enter an amount in dollars, more than zero.');
      try {
        const out = await api('POST', `/api/claims/${C.id}/recoveries`, { amountCents, payee: v.payee.trim(), key: crypto.randomUUID() });
        closeModal(); sound('pay'); await refreshClaim();
        toast(`${out.id}: ${money(amountCents)} came back from ${v.payee.trim()}.`);
      } catch (e) { throw new Error(e.message); }
    },
  });
}
async function sign(id) {
  try { const out = await api('POST', `/api/payments/${id}/approve`, {}); sound('pay'); toast(`${id} signed. ${'The payment went out.'}`); await refreshClaim(); }
  catch (e) { toast(e.message, 'warn'); sound('bad'); }
}
async function stop(id) {
  const ok = await confirmModal({ title: `Stop payment ${id}?`, text: 'It will be marked as stopped before it went out. Enter it again if it still has to be paid.', okLabel: 'Stop it', danger: true });
  if (!ok) return;
  try { await api('POST', `/api/payments/${id}/void`, {}); sound('ok'); toast(`${id} stopped before it went out.`); await refreshClaim(); }
  catch (e) { toast(e.message, 'warn'); }
}
function exportFile() {
  const d = C.d, t = timeline(d);
  downloadCsv(`harbor-pine-${C.id}.csv`, ['When', 'Who', 'What'], t.map(x => [x.at, x.whoName || x.who, x.text]));
  sound('export');
}
export function claimKeys(e) {
  if (e.key === 'Escape') { go('/claims'); return true; }
  return false;
}
const ROLE_LABEL = { ADJUSTER: 'adjuster', SUPERVISOR: 'supervisor', INTAKE: 'intake', AUDITOR: 'auditor' };
