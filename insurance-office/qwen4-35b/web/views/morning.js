// What to do first. Ten seconds, not ten minutes.

import { esc, money, fmtDay, fmtDays, statusPill, toast, initials, plural } from '../util.js';
import { api } from '../api.js';
import { claimRow } from './shared.js';

function stat(k, v, s, cls, href) {
  return `<div class="stat ${cls || ''}" ${href ? `data-goto="${esc(href)}"` : ''}>
    <div class="k">${esc(k)}</div><div class="v">${esc(v)}</div>${s ? `<div class="s">${esc(s)}</div>` : ''}</div>`;
}

function reasons(r) {
  const out = [];
  const flags = r.flags || [];
  if (r.daysIdle != null && r.daysIdle > 30) out.push(['red', `Nothing has happened for ${fmtDays(r.daysIdle)}`]);
  else if (r.daysIdle != null && r.daysIdle > 14) out.push(['amber', `Touched ${fmtDays(r.daysIdle)} ago`]);
  if (r.status === 'new') out.push(['red', 'Reported, and nobody has begun it']);
  if (r.waitingCents > 0) out.push(['amber', `${money(r.waitingCents)} is waiting for a second signature`]);
  if (!r.covered) out.push(['red', 'The loss is not covered — settle that before any money moves']);
  if (flags.includes('over-limit')) out.push(['red', 'Already paid past the policy limit']);
  if (!r.adjusterId) out.push(['amber', 'Nobody is carrying it']);
  if (!(r.reserveCents > 0)) out.push(['amber', 'Nothing is set aside for it']);
  if (r.adjusterLeft) out.push(['amber', `${esc(r.adjusterName)} left on ${esc(r.adjusterLeft)}`]);
  if (!out.length) out.push(['grey', 'It is high on the pile because of what is at stake']);
  return out.slice(0, 3);
}

function cantWaitCard(r, rank) {
  return `<div class="cw" data-goto="/claims/${esc(r.id)}">
    <span class="rank">#${rank}</span>
    <div class="id">${esc(r.id)}</div>
    <div class="who">${esc(r.customerName || '—')} · ${esc(r.loss || '')} · ${esc(r.product || '')}</div>
    <div class="why">${reasons(r).map(([c, t]) => `<div class="reason"><span class="dot ${c}"></span><span>${t}</span></div>`).join('')}</div>
    <div class="money">
      <span>reserve <b>${r.reserveCents == null ? '—' : money(r.reserveCents)}</b></span>
      <span>paid <b>${r.paidCents == null ? '—' : money(r.paidCents)}</b></span>
      ${r.limitCents != null ? `<span>under limit <b>${money(Math.max(0, r.limitCents - (r.paidCents || 0)))}</b></span>` : ''}
    </div>
  </div>`;
}

function yourBookCard(rows, p) {
  const by = (s) => rows.filter((r) => r.status === s).length;
  const overdue = rows.filter((r) => r.overdue).length;
  const reserve = rows.reduce((s, r) => s + (r.reserveCents || 0), 0);
  const paid = rows.reduce((s, r) => s + (r.paidCents || 0), 0);
  const waiting = rows.reduce((s, r) => s + (r.waitingCents || 0), 0);
  return `<div class="card"><div class="head">Your book<span class="spacer"></span><span class="drill">${rows.length} open</span></div><div class="body">
    <div class="moneygrid" style="grid-template-columns:1fr 1fr">
      <div class="m"><div class="k">New</div><div class="v">${by('new')}</div></div>
      <div class="m"><div class="k">Open</div><div class="v">${by('open')}</div></div>
      <div class="m"><div class="k">Decided</div><div class="v">${by('decided')}</div></div>
      <div class="m"><div class="k">Over 30 days idle</div><div class="v ${overdue ? 'neg' : ''}">${overdue}</div></div>
      <div class="m"><div class="k">Set aside</div><div class="v">${money(reserve)}</div></div>
      <div class="m"><div class="k">Paid on them</div><div class="v">${money(paid)}</div></div>
    </div>
    ${waiting > 0 ? `<div class="tiny" style="margin-top:8px;color:var(--amber)">${money(waiting)} of it is waiting for a signature that is not yours to give.</div>` : ''}
  </div></div>`;
}

function rulesCard(p) {
  const lim = p.paysUpToCents;
  return `<div class="card"><div class="head">What binds you</div><div class="body small">
    <div class="dl" style="grid-template-columns:1fr">
      <dt>Your signature</dt><dd>${lim == null ? 'You have no payment authority; everything you enter waits.' : `Up to ${money(lim)} on your own. Over that it waits for a supervisor, and you cannot sign your own.`}</dd>
      <dt>The policy limit</dt><dd>Everything ever paid on a claim, less what was recovered, cannot pass the policy’s limit. The server stops it before it goes out.</dd>
      <dt>Coverage</dt><dd>Nothing is paid on a claim that is not covered, whatever the reason.</dd>
      <dt>Closing</dt><dd>A claim will not close while a payment is waiting for a signature, and closing empties its reserve.</dd>
      <dt>Two people, one claim</dt><dd>Every change carries the version it was made against. If somebody else moved first, nothing is overwritten.</dd>
    </div>
  </div></div>`;
}

function tableOf(rows, title, extra) {
  if (!rows.length) return `<div class="card"><div class="head">${esc(title)}</div><div class="empty"><b>Nothing here</b>Nothing to show.</div></div>`;
  return `<div class="card">
    <div class="head">${esc(title)}<span class="spacer"></span>${extra || ''}<a href="#/claims" class="small">All claims →</a></div>
    <div class="tablewrap"><table class="grid">
      <thead><tr><th style="width:30px"></th><th>Claim</th><th>Status</th><th>Customer</th><th>Loss</th><th>Adjuster</th><th class="right">Paid</th><th class="right">Reserve</th><th>Last touch</th></tr></thead>
      <tbody>${rows.map((r) => `<tr data-id="${esc(r.id)}"><td onclick="event.stopPropagation()"></td><td class="id">${esc(r.id)}</td><td>${statusPill(r.status)}</td>
        <td><span class="bold">${esc(r.customerName || '—')}</span><br><span class="tiny muted">${esc(r.product || '')} · ${esc(r.loss || '')}</span></td>
        <td class="date">${esc(r.lossDate || '')}</td>
        <td>${esc(r.adjusterName || '—')}${r.adjusterLeft ? ' <span class="pill bad">left</span>' : ''}</td>
        <td class="money">${r.paidCents == null ? '<span class="muted">—</span>' : money(r.paidCents)}</td>
        <td class="money">${r.reserveCents == null ? '<span class="muted">—</span>' : money(r.reserveCents)}</td>
        <td class="date">${r.daysIdle == null ? '—' : fmtDays(r.daysIdle)}${r.overdue ? ' <span class="pill bad">overdue</span>' : ''}</td></tr>`).join('')}
      </tbody></table></div></div>`;
}

export function renderMorning(state) {
  const p = state.person;
  const rep = state.report;
  const asOf = (state.meta && state.meta.asOf) || new Date().toISOString().slice(0, 10);
  const scopeWord = rep && rep.scope === 'own' ? 'your claims' : rep && rep.scope === 'team' ? `${rep.office} office` : 'everything';

  const stats = rep ? `<div class="stats">
    ${stat('Open claims', rep.openClaims, `of ${state.meta ? state.meta.counts.claims : '?'} ever`, '', '/claims?open=1')}
    ${stat('Set aside', money(rep.openReserveCents), 'what the open files are carrying', '', '/claims?open=1&sort=reserve&dir=desc')}
    ${stat('Paid, net', rep.paidCents == null ? '—' : money(rep.paidCents), 'less what came back', '', '/report')}
    ${stat('Over 30 days idle', rep.overdueClaims, 'by the old program’s rule', rep.overdueClaims ? 'alert' : '', '/claims?open=1&overdue=1')}
    ${p.role === 'SUPERVISOR' ? stat('Waiting on a signature', rep.waitingPayments, money(rep.waitingCents), rep.waitingPayments ? 'warn' : '', '/claims?open=1&waiting=1') : ''}
    ${stat('Nobody on it', rep.unassignedClaims, 'open claims with no adjuster', rep.unassignedClaims ? 'warn' : '', '/claims?open=1&unassigned=1')}
  </div>` : '<div class="stats"><div class="stat"><div class="k">Loading</div><div class="v">…</div></div></div>';

  const body = `<div id="morning-body"><div class="empty"><b>Reading the book…</b></div></div>`;

  return {
    html: `<div class="morning-head">
      <div><h1>Morning, ${esc(p.name.split(' ')[0])}.</h1>
      <div class="when">${esc(fmtDay(asOf))} · ${esc(scopeWord)}${p.role === 'ADJUSTER' && p.paysUpToCents != null ? ` · you may pay up to ${money(p.paysUpToCents)} on your own` : ''}</div></div>
      <div class="spacer" style="flex:1"></div>
      ${p.role === 'INTAKE' ? '<a class="btn primary" href="#/new">Open a claim</a>' : '<a class="btn" href="#/claims?open=1&sort=priority">What can’t wait</a>'}
    </div>
    ${stats}
    ${body}`,
    after: (root) => fill(root, state),
  };
}

async function fill(root, state) {
  const p = state.person;
  let m;
  try { m = await api.morning(); } catch (e) {
    root.innerHTML = `<div class="banner bad"><b>The morning would not load.</b><span class="grow">${esc(e.message)}</span></div>`;
    return;
  }
  const rep = m.report;
  if (rep) {
    const st = root.querySelector('.stats');
    if (st) st.outerHTML = `<div class="stats">
      ${stat('Open claims', rep.openClaims, '', '', '/claims?open=1')}
      ${stat('Set aside', money(rep.openReserveCents), '', '', '/claims?open=1&sort=reserve&dir=desc')}
      ${stat('Paid, net', money(rep.paidCents), 'less what came back', '', '/report')}
      ${stat('Over 30 days idle', rep.overdueClaims, 'by the old program’s rule', rep.overdueClaims ? 'alert' : '', '/claims?open=1&overdue=1')}
      ${p.role === 'SUPERVISOR' ? stat('Waiting on a signature', rep.waitingPayments, money(rep.waitingCents), rep.waitingPayments ? 'warn' : '', '/claims?open=1&waiting=1') : ''}
      ${stat('Nobody on it', rep.unassignedClaims, '', rep.unassignedClaims ? 'warn' : '', '/claims?open=1&unassigned=1')}
    </div>`;
  }

  let html = '';

  if (p.role === 'ADJUSTER') {
    const cw = m.cantWait || [];
    html += `<div class="card" style="margin-bottom:14px"><div class="head">These three can’t wait<span class="spacer"></span><span class="drill">ranked by how long they have sat, what is waiting, and what is at stake</span></div>
      <div class="body"><div class="cantwait">${cw.length ? cw.map((r, i) => cantWaitCard(r, i + 1)).join('') : '<div class="muted">Nothing is urgent. Have a good morning.</div>'}</div></div></div>`;
    const left = document.createElement('div');
    left.className = 'twocol';
    left.innerHTML = `
      <div>${tableOf((m.lists.yours || []).slice(0, 25), `Your ${plural((m.lists.yours || []).length, 'open claim', 'open claims')}`, `<span class="count small muted">${(m.lists.yours || []).length} open</span>`)}</div>
      <div>
        ${yourBookCard(m.lists.yours || [], p)}
        ${m.waiting && m.waiting.length ? `<div class="card"><div class="head">You are waiting on somebody else</div><div class="body tight">${m.waiting.map((w) => `
          <div class="payrow" data-goto="/claims/${esc(w.claimId)}">
            <span class="num">${esc(w.id)}</span>
            <span>${esc(w.payee)}<br><span class="tiny muted">${esc(w.claimId)} · ${esc(w.date)}</span></span>
            <span class="money num">${money(w.amountCents)}</span>
            <span class="pill warn">waiting</span>
            <span class="tiny muted">you entered it, so you cannot sign it</span>
          </div>`).join('')}</div></div>` : ''}
        ${m.pool && m.pool.length ? `<div class="card"><div class="head">The office pool<span class="spacer"></span><span class="drill">nobody is carrying these</span></div>
          <div class="body tight">${m.pool.slice(0, 8).map((r) => `
            <div class="payrow" data-goto="/claims/${esc(r.id)}">
              <span class="num">${esc(r.id)}</span>
              <span>${esc(r.customerName)}<br><span class="tiny muted">${esc(r.loss)} · ${esc(r.product)} · ${fmtDays(r.daysIdle)} idle</span></span>
              <span class="money num">${r.reserveCents == null ? '—' : money(r.reserveCents)}</span>
              <span>${statusPill(r.status)}</span>
              <button class="btn sm" data-take="${esc(r.id)}" data-version="${r.version}">Take it</button>
            </div>`).join('') || ''}</div>
          ${m.pool.length > 8 ? `<div class="body"><a class="small" href="#/claims?pool=1&open=1">All ${m.pool.length} →</a></div>` : ''}</div>` : ''}
        ${rulesCard(p)}
      </div>`;
    root.appendChild(left);
  } else if (p.role === 'SUPERVISOR') {
    html += `<div class="twocol"><div>
      ${tableOf((m.lists.team || []).slice(0, 25), `${plural((m.lists.team || []).length, 'open claim', 'open claims')} in ${esc(p.team)}`, `<span class="count small muted">click a row</span>`)}
      ${m.drowning && m.drowning.length ? `<div class="card"><div class="head">Who is drowning</div><div class="body">
        ${m.drowning.map((d) => `<div class="bar" data-goto="/claims?open=1&adjuster=${esc(d.adjusterId || '')}">
          <span class="barlabel">${esc(d.name)}</span>
          <span class="track"><span class="fill ${d.overdueClaims >= 5 ? 'bad' : d.overdueClaims >= 3 ? 'warn' : ''}" style="width:${Math.min(100, d.openClaims)}%"></span></span>
          <span class="val">${d.openClaims} open · ${d.overdueClaims} overdue</span></div>`).join('')}
        <div class="tiny muted" style="margin-top:8px">Open claims against the biggest pile; overdue in red. Click to see the rows.</div>
      </div></div>` : ''}
    </div><div>
      ${m.waitingForSignature && m.waitingForSignature.length ? `<div class="card"><div class="head">Waiting for a second signature<span class="spacer"></span><span class="drill">${money(m.waitingForSignature.reduce((s, w) => s + w.amountCents, 0))}</span></div>
        <div class="body tight">${m.waitingForSignature.map((w) => `
          <div class="payrow" data-goto="/claims/${esc(w.claimId)}" style="grid-template-columns:96px 1fr 110px 96px">
            <span class="num">${esc(w.id)}</span>
            <span>${esc(w.payee)}<br><span class="tiny muted">${esc(w.claimId)} · entered by ${esc(w.enteredByName || '?')} · ${esc(w.date)}</span></span>
            <span class="money num">${money(w.amountCents)}</span>
            <span><button class="btn sm primary" data-sign="${esc(w.id)}" data-goto="/claims/${esc(w.claimId)}">Sign</button></span>
          </div>`).join('')}</div></div>` : `<div class="card"><div class="head">Waiting for a second signature</div><div class="empty"><b>Nothing waiting</b>Every payment in ${esc(p.team)} has a signature.</div></div>`}
      ${m.unassigned && m.unassigned.length ? `<div class="card"><div class="head">Nobody is carrying these<span class="spacer"></span><span class="drill">${m.unassigned.length}</span></div>
        <div class="body tight">${m.unassigned.slice(0, 8).map((r) => `<div class="payrow" data-goto="/claims/${esc(r.id)}" style="grid-template-columns:96px 1fr 110px">
          <span class="num">${esc(r.id)}</span><span>${esc(r.customerName)}<br><span class="tiny muted">${esc(r.loss)} · ${fmtDays(r.daysIdle)} idle</span></span>
          <span class="money num">${r.reserveCents == null ? '—' : money(r.reserveCents)}</span></div>`).join('')}</div></div>` : ''}
      ${m.departed && m.departed.length ? `<div class="card"><div class="head" style="color:var(--red)">Somebody who has left still holds these</div>
        <div class="body tight">${m.departed.map((d) => `<div class="payrow" data-goto="/claims/${esc(d.id)}" style="grid-template-columns:96px 1fr 110px">
          <span class="num">${esc(d.id)}</span><span>${esc(d.name)} left ${esc(d.leftOn)}<br><span class="tiny muted">${esc(d.status)}</span></span>
          <span><a class="btn sm" href="#/claims?open=1&adjuster=${esc(d.adjusterId)}">See all</a></span></div>`).join('')}</div>
        <div class="body tiny muted">They were not reassigned for you. Moving them is your call, and the portal will not let you hand a claim to somebody who has gone.</div></div>` : ''}
    </div></div>`;
  } else if (p.role === 'INTAKE') {
    html += `<div class="twocol"><div>
      ${tableOf((m.lists.recent || []).slice(0, 25), 'Recently reported', `<a href="#/new" class="btn sm primary">Open a claim</a>`)}
    </div><div>
      ${m.newThisWeek && m.newThisWeek.length ? `<div class="card"><div class="head">New, and nobody has begun<span class="spacer"></span><span class="drill">${m.newThisWeek.length}</span></div>
        <div class="body tight">${m.newThisWeek.slice(0, 10).map((r) => `<div class="payrow" data-goto="/claims/${esc(r.id)}" style="grid-template-columns:96px 1fr 110px">
          <span class="num">${esc(r.id)}</span><span>${esc(r.customerName)}<br><span class="tiny muted">${esc(r.loss)} · reported ${esc(r.reported)}</span></span>
          <span>${r.adjusterId ? esc(r.adjusterName) : '<span class="pill warn">unassigned</span>'}</span></div>`).join('')}</div></div>` : ''}
      ${m.unassigned && m.unassigned.length ? `<div class="card"><div class="head">Waiting for an adjuster<span class="spacer"></span><span class="drill">${m.unassigned.length}</span></div>
        <div class="body tight">${m.unassigned.slice(0, 10).map((r) => `<div class="payrow" data-goto="/claims/${esc(r.id)}" style="grid-template-columns:96px 1fr 110px">
          <span class="num">${esc(r.id)}</span><span>${esc(r.customerName)}<br><span class="tiny muted">${esc(r.loss)} · ${esc(r.office)}</span></span>
          <span><a class="btn sm" href="#/claims/${esc(r.id)}">Hand on</a></span></div>`).join('')}</div></div>` : ''}
      <div class="card"><div class="head">What intake can and cannot do</div><div class="body small">
        You open claims from the call, find the customer from half a name or the last four of the policy, and hand the claim to an adjuster.
        Money is not yours: reserves, payments and the paid column stay hidden, and the server refuses them even if you ask.
      </div></div>
    </div></div>`;
  } else {
    html += `<div class="twocol"><div>
      ${tableOf((m.lists.all || []).slice(0, 25), 'Everything, highest first', `<a href="#/problems" class="small">Data problems →</a>`)}
    </div><div>
      ${m.problems && m.problems.length ? `<div class="card"><div class="head">What is wrong with the old export</div><div class="body">
        ${m.problems.map((f) => `<div style="margin-bottom:9px"><span class="pill ${f.severity === 'fixed' ? 'good' : f.severity === 'quarantined' ? 'bad' : 'warn'}">${esc(f.severity)}</span> <b>${esc(f.title)}</b><div class="tiny muted">${esc(f.detail)}</div></div>`).join('')}
        <a class="small" href="#/problems">All of it →</a></div></div>` : ''}
      <div class="card"><div class="head">You change nothing</div><div class="body small">
        Auditors read every claim, every payment and every history entry. Nothing on this screen can be changed, and the server refuses a change even if it is asked for.
      </div></div>
    </div></div>`;
  }

  root.querySelector('#morning-body').innerHTML = html;
  wire(root, state);
}

function softReload() {
  const hp = window.__hp;
  if (hp && hp.reload) hp.reload(); else location.reload();
}

function wire(root, state) {
  root.querySelectorAll('[data-goto]').forEach((el) => {
    el.addEventListener('click', (e) => {
      if (e.target.closest('button[data-sign]')) return;
      location.hash = '#' + el.dataset.goto;
    });
  });
  root.querySelectorAll('[data-sign]').forEach((b) => {
    b.addEventListener('click', async (e) => {
      e.stopPropagation();
      b.disabled = true;
      try {
        const out = await api.approve(b.dataset.sign);
        toast(`${b.dataset.sign} is signed and paid (${out.status}).`, 'good');
        softReload();
      } catch (err) { toast(err.message, 'bad'); b.disabled = false; }
    });
  });
  root.querySelectorAll('[data-take]').forEach((b) => {
    b.addEventListener('click', async (e) => {
      e.stopPropagation();
      b.disabled = true;
      try {
        await api.patchClaim(b.dataset.take, { version: Number(b.dataset.version), adjusterId: state.person.id });
        toast(`You are carrying ${b.dataset.take} now.`, 'good');
        softReload();
      } catch (err) { toast(err.message, 'bad'); b.disabled = false; }
    });
  });
}
