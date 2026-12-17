// Intake opens a claim from the call.

import { esc, money, toast, qs } from '../util.js';
import { api, listQuery } from '../api.js';
import { debounce } from '../util.js';

export function renderNewClaim(state) {
  const meta = state.meta || { codes: { losses: {} }, offices: [], people: [] };
  const losses = Object.entries(meta.codes.losses || {});
  const people = (meta.people || []).filter((p) => (p.role === 'ADJUSTER' || p.role === 'SUPERVISOR') && !p.leftOn);
  const today = (meta.asOf || new Date().toISOString().slice(0, 10));
  return {
    html: `<div class="morning-head"><div><h1>Open a claim</h1>
      <div class="when">Find the policy, say what happened, and hand it on. Intake never sees money.</div></div></div>
      <div class="twocol">
        <div>
          <div class="card"><div class="head">The policy<span class="spacer"></span><span class="drill">search by number, or the last four digits</span></div>
            <div class="body">
              <input class="input" id="pol-q" placeholder="Policy number, customer name, or the last four digits" autocomplete="off">
              <div id="pol-results" style="margin-top:10px"></div>
            </div></div>
          <div class="card" id="claim-form-card" style="display:none"><div class="head">What happened</div><div class="body">
            <div class="row wrap">
              <div class="field" style="width:220px"><label>Kind of loss</label>
                <select class="input" id="f-loss">${losses.map(([k, v]) => `<option value="${esc(k)}">${esc(k)} — ${esc(v)}</option>`).join('')}</select></div>
              <div class="field" style="width:170px"><label>Date of loss</label><input class="input mono" id="f-lossdate" type="date" value="${esc(today)}"></div>
              <div class="field" style="width:170px"><label>Date reported</label><input class="input mono" id="f-reported" type="date" value="${esc(today)}"></div>
            </div>
            <div class="row wrap" style="margin-top:10px">
              <div class="field grow"><label>Where</label><input class="input" id="f-place" placeholder="The address, or where on the lake"></div>
              <div class="field" style="width:190px"><label>Hand it on to</label>
                <select class="input" id="f-adjuster"><option value="">Leave it for the office to pick up</option>
                  ${people.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}${p.team ? ' · ' + esc(p.team) : ''}</option>`).join('')}</select></div>
            </div>
            <div class="field" style="margin-top:10px"><label>What happened, in your words</label>
              <textarea class="input" id="f-whathappened" placeholder="What the customer said, and what you told them."></textarea></div>
            <div class="row wrap" style="margin-top:10px">
              <div class="field" style="width:160px"><label>Estimate</label><input class="input mono" id="f-estimate" placeholder="0.00" inputmode="decimal"></div>
              <div class="field grow"><label>A note for the adjuster</label><input class="input" id="f-note" placeholder="Anything they need to know straight away"></div>
            </div>
            <div class="row" style="margin-top:14px"><span class="grow"></span>
              <button class="btn" id="f-cancel">Cancel</button>
              <button class="btn primary" id="f-go">Open the claim</button></div>
            <div class="tiny muted" style="margin-top:8px" id="f-coverage"></div>
          </div></div>
        </div>
        <div>
          <div class="card"><div class="head">What intake does and does not do</div><div class="body small">
            <p style="margin-top:0">You find the customer and the policy, write down what happened, and hand the claim to an adjuster in that office.</p>
            <p>The server decides coverage for you: a claim is covered only when the loss happened while the policy was in force and the policy covers that kind of loss. If it is not covered, the claim is opened anyway and marked, because hiding it would be worse.</p>
            <p style="margin-bottom:0">Reserves, payments and the paid column are not yours. The server refuses them even if they are asked for.</p>
          </div></div>
          <div class="card"><div class="head">Recently reported</div><div class="body tight" id="recent"></div></div>
        </div>
      </div>`,
    after: (root) => wire(root, state, meta),
  };
}

function wire(root, state, meta) {
  let policy = null;
  const q = qs('#pol-q', root);
  const results = qs('#pol-results', root);

  const run = debounce(async () => {
    const term = q.value.trim();
    if (term.length < 2) { results.innerHTML = '<div class="tiny muted">Two letters or more.</div>'; return; }
    results.innerHTML = '<div class="tiny muted">Looking…</div>';
    let pol = [];
    try { pol = (await api.policies(term)).policies || []; } catch (e) { results.innerHTML = `<div class="tiny" style="color:var(--red)">${esc(e.message)}</div>`; return; }
    if (!pol.length) { results.innerHTML = '<div class="tiny muted">No policy matches. Try the customer’s name, or the last four digits.</div>'; return; }
    results.innerHTML = pol.slice(0, 12).map((p) => `<button class="person" data-pol="${esc(p.id)}" style="width:100%;margin-bottom:6px">
        <span class="av">${esc((p.product || '?')[0])}</span>
        <span class="grow"><span class="nm num">${esc(p.id)}</span>
        <span class="rl">${esc(p.customerName)} · ${esc(p.town || '')} · ${esc(p.product)}</span>
        <span class="lim">limit ${esc(money(p.limitCents))} · ${esc(p.start)} → ${esc(p.end)} · covers ${esc(p.covers || '')}</span></span>
      </button>`).join('');
    results.querySelectorAll('[data-pol]').forEach((b) => b.addEventListener('click', () => pick(b.dataset.pol, pol)));
  }, 250);
  q.addEventListener('input', run);

  function pick(id, list) {
    policy = list.find((p) => p.id === id) || null;
    results.innerHTML = `<div class="banner good" style="margin:0"><div><b>${esc(policy.id)}</b><div>${esc(policy.customerName)} · ${esc(policy.product)} · ${esc(policy.office)} · in force ${esc(policy.start)} to ${esc(policy.end)} · limit ${esc(money(policy.limitCents))} · deductible ${esc(money(policy.deductibleCents))} · covers ${esc(policy.covers || '')}</div></div></div>`;
    qs('#claim-form-card', root).style.display = '';
    checkCoverage();
    qs('#f-loss', root).focus();
  }

  function checkCoverage() {
    if (!policy) return;
    const loss = qs('#f-loss', root).value;
    const date = qs('#f-lossdate', root).value;
    const covers = String(policy.covers || '').split(' ').filter(Boolean);
    const bits = [];
    if (date && policy.start && date < policy.start) bits.push(`the loss is before the policy started on ${policy.start}`);
    if (date && policy.end && date > policy.end) bits.push(`the loss is after the policy ended on ${policy.end}`);
    if (!covers.includes(loss)) bits.push(`this policy does not cover ${loss}; it covers ${covers.join(', ')}`);
    const box = qs('#f-coverage', root);
    box.innerHTML = bits.length
      ? `<span style="color:var(--red)"><b>Not covered</b> — ${esc(bits.join(', and '))}. The claim will still be opened, and marked.</span>`
      : '<span style="color:var(--pine)">Covered — the loss fell while the policy was in force and the policy covers this kind of loss.</span>';
  }
  qs('#f-loss', root).addEventListener('change', checkCoverage);
  qs('#f-lossdate', root).addEventListener('change', checkCoverage);

  qs('#f-cancel', root).addEventListener('click', () => { location.hash = '#/claims'; });

  qs('#f-go', root).addEventListener('click', async () => {
    if (!policy) { toast('Find the policy first.', 'bad'); return; }
    const est = qs('#f-estimate', root).value.replace(/[^0-9.]/g, '');
    const body = {
      policyId: policy.id,
      loss: qs('#f-loss', root).value,
      lossDate: qs('#f-lossdate', root).value,
      reported: qs('#f-reported', root).value || undefined,
      place: qs('#f-place', root).value.trim() || undefined,
      whatHappened: qs('#f-whathappened', root).value.trim() || undefined,
      adjusterId: qs('#f-adjuster', root).value || undefined,
      estimateCents: est ? Math.round(Number(est) * 100) : undefined,
      note: qs('#f-note', root).value.trim() || undefined,
    };
    const btn = qs('#f-go', root);
    btn.disabled = true;
    try {
      const c = await api.createClaim(body);
      toast(`${c.id} is open.`, 'good');
      location.hash = '#/claims/' + encodeURIComponent(c.id);
    } catch (e) { toast(e.message, 'bad'); btn.disabled = false; }
  });

  // recently reported, so intake can see what came in this morning
  api.list(listQuery({ sort: 'reported', dir: 'desc', size: 8 })).then((l) => {
    const box = qs('#recent', root);
    if (!box) return;
    box.innerHTML = (l.rows || []).map((r) => `<div class="payrow" data-goto="/claims/${esc(r.id)}" style="grid-template-columns:96px 1fr 110px">
      <span class="num">${esc(r.id)}</span>
      <span>${esc(r.customerName)}<br><span class="tiny muted">${esc(r.loss)} · reported ${esc(r.reported)}</span></span>
      <span>${r.adjusterId ? esc(r.adjusterName) : '<span class="pill warn">unassigned</span>'}</span></div>`).join('');
    box.querySelectorAll('[data-goto]').forEach((el) => el.addEventListener('click', () => { location.hash = '#' + el.dataset.goto; }));
  }).catch(() => {});
}
