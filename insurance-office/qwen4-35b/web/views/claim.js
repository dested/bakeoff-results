// One claim, whole. Everything needed to decide, on one page.

import { esc, money, fmtDate, fmtStamp, fmtDays, statusPill, toast, plural } from '../util.js';
import { api } from '../api.js';
import { qs, qsa } from '../util.js';

let cache = null;

export function renderClaim(state) {
  const id = state.route.params.id;
  return {
    html: `<div id="claim-root"><div class="empty"><b>Opening ${esc(id)}…</b></div></div>`,
    after: (root) => { load(root, state, id); },
  };
}

async function load(root, state, id) {
  let c, hist;
  try {
    [c, hist] = await Promise.all([api.claim(id), api.history(id).catch(() => [])]);
  } catch (e) {
    root.innerHTML = `<div class="banner bad"><b>${esc(id)} would not open.</b><span class="grow">${esc(e.message)}</span><button class="btn sm" onclick="location.hash='#/claims'">Back to the list</button></div>`;
    return;
  }
  cache = { c, hist };
  paint(root, state, c, hist);
}

function paint(root, state, c, hist) {
  const p = state.person;
  const banners = [];
  if (!c.covered) banners.push(['bad', 'Not covered', c.coverageNote]);
  if ((c.flags || []).includes('over-limit')) banners.push(['bad', 'Past the policy limit', `Everything paid on this claim is more than the $${money(c.policy ? c.policy.limitCents : 0)} the policy allows. Nothing further can be paid on it.`]);
  if (c.adjuster && c.adjuster.leftOn) banners.push(['warn', 'Somebody who has left holds this', `${esc(c.adjuster.name)} left on ${esc(c.adjuster.leftOn)}. Hand it to somebody who is still here.`]);
  if (c.money && c.money.waitingCents > 0) banners.push(['warn', 'Money is waiting', `${money(c.money.waitingCents)} is waiting for a second signature, and this claim cannot close until it is signed or stopped.`]);
  if (c.overdue) banners.push(['warn', 'Overdue', `Nothing has happened on this claim for ${fmtDays(c.daysIdle)}. The old program’s rule is thirty days.`]);
  if ((c.flags || []).includes('closed-reserve')) banners.push(['info', 'Closed, still holding a reserve', 'It was closed in the old program with money still set aside. It has been left as it was found.']);
  if (c.status === 'closed') banners.push(['info', 'Closed', `Closed on ${esc(fmtDate(c.closed))}. A closed claim stays closed; if it has come back, open a new one and say why in a note.`]);
  if (p.role === 'INTAKE') banners.push(['info', 'Intake view', 'Money is not shown to intake and cannot be changed. Hand the claim to an adjuster to move it forward.']);

  const bannersHtml = banners.map(([kind, title, text]) => `<div class="banner ${kind}"><div><b>${esc(title)}</b><div>${esc(text)}</div></div></div>`).join('');

  root.innerHTML = `
    <div class="claim-head">
      <div>
        <div class="title">${esc(c.id)}</div>
        <div class="sub">${esc(c.customer ? c.customer.name : 'Unknown customer')} · ${esc(c.policy ? c.policy.product : '')} policy ${esc(c.policyId)} · ${esc(c.loss)} on ${esc(fmtDate(c.lossDate))}</div>
      </div>
      <div class="spacer"></div>
      <div style="text-align:right">
        ${statusPill(c.status)}
        <div class="tiny muted" style="margin-top:5px">version ${c.version} · last touched ${esc(fmtDate(c.lastActivity))} (${fmtDays(c.daysIdle)})</div>
      </div>
    </div>
    <div id="claim-banners">${bannersHtml}</div>
    <div class="twocol">
      <div id="claim-left"></div>
      <div id="claim-right"></div>
    </div>`;

  paintLeft(qs('#claim-left', root), state, c);
  paintRight(qs('#claim-right', root), state, c, hist);
  wire(root, state, c);
}

function paintLeft(root, state, c) {
  const m = c.money;
  const pol = c.policy;
  const intake = state.person.role === 'INTAKE';

  const facts = `
    <div class="card"><div class="head">What happened</div><div class="body">
      <div class="dl">
        <dt>Loss</dt><dd><b>${esc(c.loss)}</b> on ${esc(fmtDate(c.lossDate))}${c.place ? ` · ${esc(c.place)}` : ''}</dd>
        <dt>Reported</dt><dd>${esc(fmtDate(c.reported))}${c.reported > c.lossDate ? ` <span class="tiny muted">${Math.round((new Date(c.reported) - new Date(c.lossDate)) / 86400000)} days later</span>` : ''}</dd>
        <dt>Office</dt><dd>${esc(c.office)}</dd>
        <dt>Carried by</dt><dd>${c.adjuster ? `<a href="#/claims?adjuster=${esc(c.adjuster.id)}">${esc(c.adjuster.name)}</a> <span class="tiny muted">${esc(c.adjuster.role)}</span>` : '<span class="pill warn">nobody</span>'}${c.adjuster && c.adjuster.leftOn ? ` <span class="pill bad">left ${esc(c.adjuster.leftOn)}</span>` : ''}</dd>
        <dt>What happened</dt><dd>${c.whatHappened ? esc(c.whatHappened) : '<span class="muted">Nobody has written it down.</span>'}</dd>
      </div>
    </div></div>`;

  const moneyCard = intake ? `
    <div class="card"><div class="head">Money</div><div class="body small muted">
      Intake does not see payments, reserves or what has been paid. Ask an adjuster to set the reserve and to pay.
    </div></div>` : `
    <div class="card"><div class="head">Money<span class="spacer"></span><span class="drill">the deductible is already off what is entered below</span></div><div class="body">
      <div class="moneygrid">
        <div class="m"><div class="k">Estimate</div><div class="v">${c.estimateCents == null ? '—' : money(c.estimateCents)}</div><div class="s">what it was thought to cost</div></div>
        <div class="m"><div class="k">Reserve</div><div class="v">${c.reserveCents == null ? '—' : money(c.reserveCents)}</div><div class="s">set aside</div></div>
        <div class="m"><div class="k">Paid out</div><div class="v">${m ? money(m.grossCents) : '—'}</div><div class="s">${m ? plural(m.paidCount, 'payment', 'payments') : ''}</div></div>
        <div class="m"><div class="k">Recovered</div><div class="v ${m && m.recoveredCents ? 'neg' : ''}">${m && m.recoveredCents ? money(-m.recoveredCents) : '—'}</div><div class="s">came back to us</div></div>
        <div class="m"><div class="k">Net paid</div><div class="v">${m ? money(m.netCents) : '—'}</div><div class="s">against a ${pol ? money(pol.limitCents) : '?'} limit</div></div>
        <div class="m"><div class="k">Room under limit</div><div class="v">${c.roomUnderLimitCents == null ? '—' : money(c.roomUnderLimitCents)}</div><div class="s">${c.roomUnderLimitCents != null && c.roomUnderLimitCents <= 0 ? 'nothing left to pay' : 'what can still go out'}</div></div>
      </div>
      ${m && m.waitingCents > 0 ? `<div class="banner warn" style="margin:12px 0 0"><div><b>${money(m.waitingCents)} is waiting</b><div>It is over the limit of whoever entered it, so it needs a second signature before it goes out.</div></div></div>` : ''}
    </div></div>`;

  const payCard = intake ? '' : `
    <div class="card"><div class="head">Payments<span class="spacer"></span><span class="drill">${(c.payments || []).length} on this claim</span></div>
      <div class="body tight">
        ${(c.payments || []).length ? `<div class="payrow head" style="grid-template-columns:96px 1fr 110px 96px 150px"><span>Id</span><span>Payee</span><span class="right">Amount</span><span>Status</span><span>Entered / signed</span></div>` : ''}
        ${(c.payments || []).map((w) => `
          <div class="payrow" style="grid-template-columns:96px 1fr 110px 96px 150px">
            <span class="num">${esc(w.id)}</span>
            <span>${esc(w.payee)}${w.kind === 'recovery' ? ' <span class="pill plain">recovery</span>' : ''}<br><span class="tiny muted">${esc(fmtDate(w.date))}${w.source === 'portal' ? ' · entered here' : ' · from the old program'}</span></span>
            <span class="money num">${money(w.amountCents)}</span>
            <span>${w.status === 'paid' ? '<span class="pill good">paid</span>' : w.status === 'waiting' ? '<span class="pill warn">waiting</span>' : '<span class="pill plain">stopped</span>'}</span>
            <span class="tiny">${esc(w.enteredByName || '—')}${w.signedByName ? ` → ${esc(w.signedByName)}` : ''}${w.status === 'waiting' ? ` <button class="btn sm" data-sign="${esc(w.id)}">Sign</button>` : ''}${w.status !== 'void' && w.status !== 'paid' ? '' : ''}</span>
          </div>`).join('')}
      </div>
      ${c.canPay && c.status !== 'closed' ? `<div class="body" style="border-top:1px solid var(--line-2)">
        <div class="row wrap" style="align-items:flex-end">
          <div class="field" style="width:150px"><label>Payee</label><input class="input" id="pay-payee" placeholder="Who is being paid"></div>
          <div class="field" style="width:130px"><label>Amount</label><input class="input mono" id="pay-amount" placeholder="0.00" inputmode="decimal"></div>
          <button class="btn primary" id="pay-go">Pay it</button>
          <div class="field" style="width:150px"><label>Recovery</label><input class="input mono" id="rec-amount" placeholder="0.00" inputmode="decimal"></div>
          <button class="btn" id="rec-go">Record recovery</button>
          <span class="grow"></span>
          <span class="tiny muted">${state.person.paysUpToCents != null ? `You may pay up to ${money(state.person.paysUpToCents)} on your own; over that it waits for a signature.` : 'Nothing you enter goes out without a signature.'}</span>
        </div>
        <div class="tiny muted" style="margin-top:7px">The amount is what goes out with the deductible already off. Sending the same payment twice pays it once.</div>
      </div>` : ''}
    </div>`;

  const notes = `
    <div class="card"><div class="head">Notes<span class="spacer"></span><span class="drill">${(c.notes || []).length} · nobody can edit or delete one</span></div>
      <div class="body tight"><div class="notes" id="note-list">
        ${(c.notes || []).map((n) => `<div class="note ${n.by === state.person.id ? 'mine' : ''}">
          <span class="when">${esc(fmtStamp(n.written))}<br><span class="byname">${esc(n.by_name || 'nobody')}</span>${n.by_role ? ` <span class="tiny muted">${esc(n.by_role)}</span>` : ''}</span>
          <span class="text">${esc(n.note)}</span></div>`).join('') || '<div class="empty"><b>Nothing written down</b>The first note is the one that says what happened.</div>'}
      </div></div>
      ${state.person.role !== 'AUDITOR' ? `<div class="body" style="border-top:1px solid var(--line-2)">
        <textarea class="input" id="note-text" placeholder="What did you find, or what did you do? (n)"></textarea>
        <div class="row" style="margin-top:7px"><span class="grow"></span><button class="btn primary" id="note-go">Save the note</button></div>
      </div>` : ''}
    </div>`;

  root.innerHTML = facts + moneyCard + payCard + notes;
}

function paintRight(root, state, c, hist) {
  const p = state.person;
  const pol = c.policy;
  const cust = c.customer;

  const custCard = cust ? `
    <div class="card"><div class="head">The customer</div><div class="body">
      <div class="dl">
        <dt>Name</dt><dd><a href="#/search?q=${encodeURIComponent(cust.name)}">${esc(cust.name)}</a> <span class="tiny muted num">${esc(cust.id)}</span></dd>
        <dt>Town</dt><dd>${esc(cust.town || '—')}</dd>
        <dt>Phone</dt><dd class="num">${esc(cust.phone || '—')}</dd>
        <dt>Email</dt><dd>${cust.email ? esc(cust.email) : '<span class="muted">none on file</span>'}</dd>
      </div>
    </div></div>` : '';

  const polCard = pol ? `
    <div class="card"><div class="head">The policy<span class="spacer"></span><a class="small" href="#/search?q=${encodeURIComponent(pol.id)}">Open it</a></div><div class="body">
      <div class="dl">
        <dt>Policy</dt><dd class="num">${esc(pol.id)}</dd>
        <dt>Product</dt><dd>${esc(pol.product)} · ${esc(pol.insured || '')}</dd>
        <dt>Office</dt><dd>${esc(pol.office)}</dd>
        <dt>In force</dt><dd class="num">${esc(fmtDate(pol.start))} → ${pol.end ? esc(fmtDate(pol.end)) : '<span class="muted">still in force</span>'}</dd>
        <dt>Limit</dt><dd class="num">${money(pol.limitCents)}</dd>
        <dt>Deductible</dt><dd class="num">${money(pol.deductibleCents)}</dd>
        <dt>Premium</dt><dd class="num">${money(pol.premiumCents)}</dd>
        <dt>Covers</dt><dd class="num">${esc(pol.covers || '—')}</dd>
        ${pol.endedBecause ? `<dt>Ended</dt><dd>${esc(pol.endedBecause)}</dd>` : ''}
      </div>
    </div></div>` : '';

  const covCard = `
    <div class="card"><div class="head">Coverage</div><div class="body">
      <div class="banner ${c.covered ? 'good' : 'bad'}" style="margin:0"><div><b>${c.covered ? 'Covered' : 'Not covered'}</b><div>${esc(c.coverageNote || '')}</div></div></div>
      <div class="tiny muted" style="margin-top:8px">A claim is covered only when the loss happened while the policy was in force and the policy covers that kind of loss. Nothing can be paid on a claim that is not covered.</div>
    </div></div>`;

  const steps = (c.nextSteps || []).length ? `
    <div class="card"><div class="head">What happens next</div><div class="body">
      <div class="steps">${c.nextSteps.map((s, i) => `<div class="step"><span class="n">${i + 1}</span><div><div>${esc(s.label)}</div><div class="why">${esc(s.why)}</div></div></div>`).join('')}</div>
    </div></div>` : '';

  const change = (c.canEdit && c.status !== 'closed') ? `
    <div class="card"><div class="head">Change it<span class="spacer"></span><span class="drill">version ${c.version}</span></div><div class="body">
      ${state.person.role !== 'INTAKE' ? `<div class="field" style="margin-bottom:9px"><label>Reserve</label>
        <div class="row"><input class="input mono" id="reserve-input" value="${c.reserveCents == null ? '' : (c.reserveCents / 100).toFixed(2)}" inputmode="decimal"><button class="btn" id="reserve-go">Set</button></div></div>` : ''}
      <div class="field" style="margin-bottom:9px"><label>Hand it on</label>
        <div class="row">
          <select class="input" id="assign-select"><option value="">— leave with ${esc(c.adjuster ? c.adjuster.name : 'nobody')} —</option>
            ${(((state.meta && state.meta.people) || []).filter((x) => (x.role === 'ADJUSTER' || x.role === 'SUPERVISOR') && !x.leftOn && (!p.team || x.team === c.office))).map((x) => `<option value="${esc(x.id)}" ${c.adjusterId === x.id ? 'selected' : ''}>${esc(x.name)}${x.team ? ' · ' + esc(x.team) : ''}</option>`).join('')}
          </select>
          <button class="btn" id="assign-go">Move</button>
        </div></div>
      <div class="field"><label>Status</label>
        <div class="row">
          <select class="input" id="status-select">
            ${['new', 'open', 'decided', 'closed'].map((s) => `<option ${c.status === s ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
          <button class="btn" id="status-go">Set</button>
        </div></div>
      <div class="tiny muted" style="margin-top:9px">Every change carries the version it was made against. If somebody else has changed it first, nothing is overwritten and you are told what moved.</div>
    </div></div>` : '';

  const history = `
    <div class="card"><div class="head">History<span class="spacer"></span><span class="drill">${hist.length} entries · nobody can change one</span></div>
      <div class="body tight"><div class="hist">
        ${hist.slice(-60).reverse().map((h) => `<div class="h">
          <span class="at">${esc(fmtStamp(h.at))}</span>
          <span class="who">${esc((state.meta && state.meta.people || []).find((x) => x.id === h.userId) ? state.meta.people.find((x) => x.id === h.userId).name : h.userId || 'the old program')}</span>
          <span class="change"><span class="field">${esc(h.field)}</span> ${renderChange(h)}</span>
        </div>`).join('') || '<div class="empty"><b>Nothing yet</b>Nothing has been changed on this claim.</div>'}
        ${hist.length > 60 ? `<div class="body"><span class="tiny muted">the ${hist.length - 60} oldest are above the fold</span></div>` : ''}
      </div></div></div>`;

  root.innerHTML = custCard + polCard + covCard + steps + change + history;
}

function renderChange(h) {
  const f = (v) => {
    if (v == null) return '<span class="muted">nothing</span>';
    if (typeof v === 'number') return Number.isInteger(v) && v > 999 ? money(v) : String(v);
    const s = String(v);
    return s.length > 60 ? esc(s.slice(0, 60)) + '…' : esc(s);
  };
  if (h.from == null) return `<span class="to">${f(h.to)}</span>`;
  return `<span class="from">${f(h.from)}</span> → <span class="to">${f(h.to)}</span>`;
}

function wire(root, state, c) {
  const id = c.id;
  const refresh = () => load(root, state, id);

  const noteGo = qs('#note-go', root);
  if (noteGo) noteGo.addEventListener('click', async () => {
    const t = qs('#note-text', root);
    if (!t.value.trim()) { toast('Write something before you save it.', 'bad'); return; }
    noteGo.disabled = true;
    try { await api.addNote(id, { note: t.value.trim() }); toast('The note is saved.', 'good'); await refresh(); }
    catch (e) { toast(e.message, 'bad'); noteGo.disabled = false; }
  });
  const noteText = qs('#note-text', root);
  if (noteText) noteText.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') noteGo.click();
  });

  const payGo = qs('#pay-go', root);
  if (payGo) payGo.addEventListener('click', async () => {
    const amtRaw = qs('#pay-amount', root).value.replace(/[^0-9.]/g, '');
    const payee = qs('#pay-payee', root).value.trim();
    const cents = Math.round(Number(amtRaw) * 100);
    if (!Number.isFinite(cents) || cents <= 0) { toast('Say how much, in dollars.', 'bad'); return; }
    if (!payee) { toast('Say who is being paid.', 'bad'); return; }
    payGo.disabled = true;
    try {
      const out = await api.pay(id, { amountCents: cents, payee, key: `ui:${state.person.id}:${id}:${cents}:${payee}:${Date.now()}` });
      toast(out.status === 'paid' ? `${out.id} is paid.` : `${out.id} is entered and waiting for a second signature.`, 'good');
      await refresh();
    } catch (e) { toast(e.message, 'bad'); payGo.disabled = false; }
  });

  const recGo = qs('#rec-go', root);
  if (recGo) recGo.addEventListener('click', async () => {
    const cents = Math.round(Number(qs('#rec-amount', root).value.replace(/[^0-9.]/g, '')) * 100);
    if (!Number.isFinite(cents) || cents <= 0) { toast('Say how much came back.', 'bad'); return; }
    recGo.disabled = true;
    try {
      const out = await api.recover(id, { amountCents: cents, payee: 'Recovered' });
      toast(`${out.id} is recorded as coming back.`, 'good');
      await refresh();
    } catch (e) { toast(e.message, 'bad'); recGo.disabled = false; }
  });

  qsa('[data-sign]', root).forEach((b) => b.addEventListener('click', async () => {
    b.disabled = true;
    try { const out = await api.approve(b.dataset.sign); toast(`${out.id} is signed and paid.`, 'good'); await refresh(); }
    catch (e) { toast(e.message, 'bad'); b.disabled = false; }
  }));

  const reserveGo = qs('#reserve-go', root);
  if (reserveGo) reserveGo.addEventListener('click', () => patch(root, state, c, refresh, {
    reserveCents: Math.round(Number(qs('#reserve-input', root).value.replace(/[^0-9.]/g, '')) * 100),
  }, 'The reserve is set.'));

  const assignGo = qs('#assign-go', root);
  if (assignGo) assignGo.addEventListener('click', () => {
    const v = qs('#assign-select', root).value;
    patch(root, state, c, refresh, { adjusterId: v === '' ? null : v }, v === '' ? 'Nobody is carrying it now.' : 'It has been moved.');
  });

  const statusGo = qs('#status-go', root);
  if (statusGo) statusGo.addEventListener('click', () => patch(root, state, c, refresh, { status: qs('#status-select', root).value }, 'The status is set.'));
}

async function patch(root, state, c, refresh, body, okText) {
  try {
    await api.patchClaim(c.id, { version: c.version, ...body });
    toast(okText, 'good');
    await refresh();
  } catch (e) {
    if (e.status === 409) {
      const box = qs('#claim-banners', root);
      const current = e.data && e.data.currentVersion;
      box.insertAdjacentHTML('afterbegin', `<div class="conflict">
        <b>Somebody else changed ${esc(c.id)} first.</b>
        <div class="small" style="margin-top:4px">${esc(e.message)}</div>
        <div class="row" style="margin-top:8px">
          <button class="btn sm primary" id="conflict-reload">Show me what changed</button>
          <span class="tiny muted">Nothing you typed has been thrown away; it is still in the boxes.</span>
        </div></div>`);
      qs('#conflict-reload', root).addEventListener('click', async () => {
        const fresh = await api.claim(c.id).catch(() => null);
        const hist = await api.history(c.id).catch(() => []);
        if (fresh) {
          paint(root, state, fresh, hist);
          toast(`It is version ${current || fresh.version} now. Here is what moved.`, 'good');
        }
      });
      return;
    }
    toast(e.message, 'bad');
  }
}

export { cache };
