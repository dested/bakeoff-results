// Picking yourself at the door. There are no passwords.

import { esc, initials, toast } from '../util.js';
import { api } from '../api.js';

const GROUPS = [
  ['INTAKE', 'Intake — opens the claim from the call'],
  ['ADJUSTER', 'Adjusters — work their own claims'],
  ['SUPERVISOR', 'Supervisors — the whole team'],
  ['AUDITOR', 'Auditors — read everything, change nothing'],
];

const BLURB = {
  INTAKE: 'Finds the customer and policy, opens the claim, hands it on. Never sees money.',
  ADJUSTER: 'Facts, notes, coverage, reserves, and payments up to their own limit.',
  SUPERVISOR: 'Who is drowning, what is overdue, what needs a second signature.',
  AUDITOR: 'Every number, every history. Changes nothing.',
};

export function renderSignin(app, done) {
  app.innerHTML = `<div class="signin"><div class="panel" id="roster-panel">
    <div class="head">
      <svg width="46" height="46" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#1d4b3a"/><path d="M16 6c4 4 6 7 6 11a6 6 0 0 1-12 0c0-4 2-7 6-11z" fill="#f6f5f1"/></svg>
      <div>
        <h1>Harbor &amp; Pine Mutual</h1>
        <div class="lede">Who is at the desk? There are no passwords here — pick a name and the day starts.</div>
      </div>
    </div>
    <div class="muted small" id="roster-status">Reading the staff list…</div>
  </div></div>`;

  loadRoster().then((people) => {
    const panel = document.getElementById('roster-panel');
    if (!panel) return;
    panel.querySelectorAll('#roster-status').forEach((n) => n.remove());
    const wrap = document.createElement('div');
    for (const [role, title] of GROUPS) {
      const group = people.filter((p) => p.role === role);
      if (!group.length) continue;
      const sec = document.createElement('div');
      sec.className = 'roster-group';
      sec.innerHTML = `<h4>${esc(title)}</h4>`;
      const grid = document.createElement('div');
      grid.className = 'roster';
      for (const p of group) {
        const b = document.createElement('button');
        b.className = 'person';
        b.type = 'button';
        const lim = p.pays_up_to_usd != null
          ? `pays up to $${Number(p.pays_up_to_usd).toLocaleString('en-US', { minimumFractionDigits: 2 })} alone`
          : (role === 'SUPERVISOR' ? 'signs anything' : role === 'AUDITOR' ? 'changes nothing' : 'no payment authority');
        b.innerHTML = `<span class="av">${esc(initials(p.name))}</span>
          <span class="grow"><span class="nm">${esc(p.name)}</span>
          <span class="rl">${esc(p.team || 'no office')}${p.left ? ' · left ' + esc(p.left) : ''}</span>
          <span class="lim">${esc(lim)}</span></span>`;
        b.title = BLURB[role] || '';
        b.addEventListener('click', async () => {
          b.disabled = true;
          try {
            await api.signIn(p.login);
            done();
          } catch (e) {
            b.disabled = false;
            toast(e.message, 'bad');
          }
        });
        grid.appendChild(b);
      }
      sec.appendChild(grid);
      wrap.appendChild(sec);
    }
    panel.appendChild(wrap);
    const foot = document.createElement('div');
    foot.className = 'muted small';
    foot.style.marginTop = '18px';
    foot.innerHTML = 'Signing in as somebody who has left is allowed, so that their old claims can be seen and moved. The film plays itself at <span class="num">/?film=1</span>.';
    panel.appendChild(foot);
  }).catch((e) => {
    const s = document.getElementById('roster-status');
    if (s) s.textContent = 'The staff list would not load: ' + e.message;
  });
}

async function loadRoster() {
  // The build writes this from the seed, so the door knows who may sign in
  // without asking the server for anything that needs a session first.
  try {
    const r = await fetch('/roster.json', { cache: 'no-store' });
    if (r.ok) {
      const j = await r.json();
      if (Array.isArray(j) && j.length) return j;
    }
  } catch { /* fall through to the API */ }
  const j = await api.people('');
  return j.people.map((p) => ({
    login: p.id, name: p.name, role: p.role, team: p.team,
    pays_up_to_usd: p.paysUpToCents == null ? null : p.paysUpToCents / 100, left: p.leftOn,
  }));
}
