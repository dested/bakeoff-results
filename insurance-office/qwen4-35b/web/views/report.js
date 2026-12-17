// The numbers. Every one of them opens the rows behind it.

import { esc, money, plural } from '../util.js';
import { api } from '../api.js';
import { qs } from '../util.js';

export function renderReport(state) {
  const rep = state.report;
  const p = state.person;
  const scopeWord = rep && rep.scope === 'own' ? 'your own claims' : rep && rep.scope === 'team' ? `the ${rep.office} office` : 'every claim';
  return {
    html: `<div class="morning-head"><div><h1>The numbers</h1>
      <div class="when">As at ${esc(rep ? rep.asOf : '')} · ${esc(scopeWord)}${p.role === 'INTAKE' ? ' · intake sees the whole book, but not the money on a single claim' : ''}</div></div></div>
      <div id="report-body">${rep ? repHtml(state, rep) : '<div class="empty"><b>Reading…</b></div>'}</div>`,
    after: (root) => fill(root, state),
  };
}

function repHtml(state, rep) {
  return `<div class="stats">
    <div class="stat" data-goto="/claims?open=1"><div class="k">Open claims</div><div class="v">${rep.openClaims}</div><div class="s">not closed</div></div>
    <div class="stat" data-goto="/claims?open=1&sort=reserve&dir=desc"><div class="k">Set aside</div><div class="v">${money(rep.openReserveCents)}</div><div class="s">on the open files</div></div>
    <div class="stat" data-goto="/report"><div class="k">Paid, net</div><div class="v">${money(rep.paidCents)}</div><div class="s">${money(rep.paidOutCents)} out, ${money(rep.recoveredCents)} back</div></div>
    <div class="stat ${rep.overdueClaims ? 'alert' : ''}" data-goto="/claims?open=1&overdue=1"><div class="k">Over 30 days idle</div><div class="v">${rep.overdueClaims}</div><div class="s">the old program’s rule</div></div>
    <div class="stat ${rep.waitingPayments ? 'warn' : ''}" data-goto="/claims?open=1&waiting=1"><div class="k">Waiting on a signature</div><div class="v">${rep.waitingPayments}</div><div class="s">${money(rep.waitingCents)}</div></div>
    <div class="stat ${rep.unassignedClaims ? 'warn' : ''}" data-goto="/claims?open=1&unassigned=1"><div class="k">Nobody on it</div><div class="v">${rep.unassignedClaims}</div><div class="s">open, unassigned</div></div>
  </div>
  <div id="report-extra"></div>`;
}

async function fill(root, state) {
  let rep = state.report;
  if (!rep) { rep = await api.report().catch(() => null); state.report = rep; }
  if (rep) {
    const body = qs('#report-body', root);
    if (body && body.querySelector('.empty')) body.innerHTML = repHtml(state, rep);
  }
  let an;
  try { an = await api.analytics(); } catch { an = null; }
  const extra = qs('#report-extra', root);
  if (!extra) return;

  const ageBars = an ? an.openByAge.map((b) => bar(b.label, b.count, an.totals.openClaims, b.count > 30 ? 'warn' : '', `/claims?open=1&idle=${b.bucket}`)).join('') : '';
  const productRows = an ? an.byProduct.map((r) => `<tr>
      <td><b>${esc(r.product)}</b></td>
      <td class="money">${r.policies.toLocaleString('en-US')}</td>
      <td class="money">${money(r.premiumCents)}</td>
      <td class="money">${r.claims.toLocaleString('en-US')}</td>
      <td class="money">${money(r.paidCents)}</td>
      <td class="money">${money(r.reserveCents)}</td>
      <td class="money">${money(r.incurredCents)}</td>
      <td class="money">${r.lossRatio == null ? '—' : (r.lossRatio * 100).toFixed(1) + '%'}</td>
      <td><a class="btn sm" href="#/claims?open=1&product=${esc(r.product)}">Rows</a></td></tr>`).join('') : '';
  const adjusterRows = (an ? an.byAdjuster : (rep.byAdjuster || []).map((a) => ({ ...a, filter: a.adjusterId ? { adjuster: a.adjusterId } : { unassigned: true } }))).map((a) => `<tr>
      <td><a href="#/claims?open=1&adjuster=${esc(a.adjusterId || '')}">${esc(a.name)}</a>${a.leftOn ? ` <span class="pill bad">left ${esc(a.leftOn)}</span>` : ''}</td>
      <td class="money">${a.openClaims}</td>
      <td class="money">${money(a.reserveCents)}</td>
      <td class="money ${a.overdueClaims >= 3 ? '' : ''}">${a.overdueClaims}${a.overdueClaims >= 3 ? ' <span class="pill bad">drowning</span>' : ''}</td>
      <td><a class="btn sm" href="#/claims?open=1&${a.adjusterId ? 'adjuster=' + esc(a.adjusterId) : 'unassigned=1'}">Rows</a></td></tr>`).join('');
  const lossRows = an ? an.openByLoss.slice(0, 12).map((l) => `<tr>
      <td><b>${esc(l.loss)}</b></td><td class="money">${l.count}</td><td class="money">${money(l.paidCents)}</td>
      <td><a class="btn sm" href="#/claims?open=1&loss=${esc(l.loss)}">Rows</a></td></tr>`).join('') : '';

  extra.innerHTML = `<div class="report-grid">
    <div class="card"><div class="head">Open claims by how long they have sat<span class="spacer"></span><span class="drill">click a bar for the rows</span></div>
      <div class="body"><div class="bars">${ageBars || '<span class="muted">nothing open</span>'}</div>
      <div class="tiny muted" style="margin-top:10px">Measured from the last thing that happened on the claim — a note, a payment, or a change — not from the date it was reported.</div></div></div>

    <div class="card"><div class="head">Losses against premium, by product</div><div class="body tight"><div class="tablewrap">
      <table class="grid"><thead><tr><th>Product</th><th class="right">Policies</th><th class="right">Premium</th><th class="right">Claims</th><th class="right">Paid</th><th class="right">Reserve</th><th class="right">Incurred</th><th class="right">Loss ratio</th><th></th></tr></thead>
      <tbody>${productRows || '<tr><td colspan="9" class="muted">Nothing to show.</td></tr>'}</tbody></table></div></div>
      <div class="body tiny muted">Incurred is what has been paid plus what is set aside. The loss ratio is that against the premium on the product.</div></div>

    <div class="card"><div class="head">Who is carrying what</div><div class="body tight"><div class="tablewrap">
      <table class="grid"><thead><tr><th>Adjuster</th><th class="right">Open</th><th class="right">Reserve</th><th class="right">Over 30 days</th><th></th></tr></thead>
      <tbody>${adjusterRows || '<tr><td colspan="5" class="muted">Nobody is carrying anything.</td></tr>'}</tbody></table></div></div></div>

    <div class="card"><div class="head">Open claims by kind of loss</div><div class="body tight"><div class="tablewrap">
      <table class="grid"><thead><tr><th>Loss</th><th class="right">Open</th><th class="right">Paid</th><th></th></tr></thead>
      <tbody>${lossRows || '<tr><td colspan="4" class="muted">Nothing open.</td></tr>'}</tbody></table></div></div></div>

    ${an && an.waitingForSignature && an.waitingForSignature.length ? `<div class="card" style="grid-column:1/-1"><div class="head">Waiting for a second signature<span class="spacer"></span><span class="drill">${plural(an.waitingForSignature.length, 'payment', 'payments')} · ${money(an.waitingForSignature.reduce((s, w) => s + w.amountCents, 0))}</span></div>
      <div class="body tight">${an.waitingForSignature.slice(0, 20).map((w) => `<div class="payrow" data-goto="/claims/${esc(w.claimId)}" style="grid-template-columns:96px 1fr 120px 130px 120px">
        <span class="num">${esc(w.id)}</span>
        <span>${esc(w.payee)} <span class="tiny muted">on ${esc(w.claimId)} · entered by ${esc(w.enteredByName || '?')} · ${esc(w.date)}</span></span>
        <span class="money num">${money(w.amountCents)}</span>
        <span class="tiny muted">${esc(w.claimStatus)} · ${esc(w.office)}</span>
        <span><a class="btn sm" href="#/claims/${esc(w.claimId)}">Open the claim</a></span></div>`).join('')}</div></div>` : ''}

    <div class="card" style="grid-column:1/-1"><div class="head">How these add up</div><div class="body small">
      <div class="dl">
        <dt>Open claims</dt><dd>Every claim that is not closed, in ${esc(state.report && state.report.scope === 'own' ? 'your own book' : state.report && state.report.scope === 'team' ? 'your office' : 'the whole company')}. The count on this page and the count in the list are the same number, because both come from the same query.</dd>
        <dt>Set aside</dt><dd>The sum of the reserve on the open claims. Closing a claim empties its reserve, which is why the number falls when work is finished.</dd>
        <dt>Paid, net</dt><dd>Everything ever paid out, less everything recovered. ${money(rep.paidOutCents)} went out and ${money(rep.recoveredCents)} came back.</dd>
        <dt>Over 30 days idle</dt><dd>Nothing has happened on the claim for more than thirty days: no note, no payment, no change. ${rep.overdueClaims} of them.</dd>
        <dt>One payment, twice</dt><dd>A payment carries a key. Sending the same key again returns the payment that was already made rather than making a second one.</dd>
      </div>
    </div></div>
  </div>`;

  extra.querySelectorAll('[data-goto]').forEach((el) => el.addEventListener('click', () => { location.hash = '#' + el.dataset.goto; }));
}

function bar(label, value, max, cls, href) {
  const pct = max ? Math.round((value / max) * 100) : 0;
  return `<div class="bar" data-goto="${esc(href)}"><span class="barlabel">${esc(label)}</span>
    <span class="track"><span class="fill ${cls}" style="width:${Math.max(2, pct)}%"></span></span>
    <span class="val">${value}</span></div>`;
}
