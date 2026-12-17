// What was wrong with the old export, and what was done about each thing.

import { esc, toast } from '../util.js';
import { qs } from '../util.js';

const KIND = {
  fixed: ['good', 'Fixed on the way in'],
  quarantined: ['bad', 'Kept out of the way'],
  flagged: ['warn', 'Flagged, not hidden'],
  noted: ['plain', 'Noted'],
};

export function renderProblems(state) {
  const findings = (state.meta && state.meta.findings) || [];
  const counts = state.meta && state.meta.counts;
  const groups = [['quarantined', 'Kept out of the way'], ['flagged', 'Flagged, not hidden'], ['fixed', 'Fixed on the way in'], ['noted', 'Noted, nothing to do']];
  return {
    html: `<div class="morning-head"><div><h1>What is wrong with the old data</h1>
      <div class="when">${esc(findings.length)} things found in the export from the 2004 program. All of it is written down in DATA.md too.</div></div>
      <div class="spacer" style="flex:1"></div>
      <button class="btn" id="problems-copy">Copy the list</button></div>
      ${counts ? `<div class="stats">
        <div class="stat"><div class="k">Claims</div><div class="v">${counts.claims.toLocaleString('en-US')}</div></div>
        <div class="stat"><div class="k">Customers</div><div class="v">${counts.customers.toLocaleString('en-US')}</div></div>
        <div class="stat"><div class="k">Policies</div><div class="v">${counts.policies.toLocaleString('en-US')}</div></div>
        <div class="stat"><div class="k">Payments</div><div class="v">${counts.payments.toLocaleString('en-US')}</div></div>
        <div class="stat"><div class="k">Notes</div><div class="v">${counts.notes.toLocaleString('en-US')}</div></div>
        <div class="stat ${counts.quarantinedPayments ? 'alert' : ''}"><div class="k">Payments with no claim</div><div class="v">${counts.quarantinedPayments || 0}</div><div class="s">quarantined, not counted</div></div>
      </div>` : ''}
      <div id="problems-body">${groups.map(([sev, title]) => {
        const list = findings.filter((f) => f.severity === sev);
        if (!list.length) return '';
        const [cls, label] = KIND[sev];
        return `<div class="card"><div class="head"><span class="pill ${cls}">${esc(label)}</span><span class="spacer"></span><span class="drill">${list.length}</span></div>
          <div class="body">${list.map((f) => `<div style="padding:9px 0;border-bottom:1px solid var(--line-2)">
            <b>${esc(f.title)}</b>
            <div class="small" style="margin-top:3px">${esc(f.detail)}</div>
            ${f.rows && f.rows.length ? `<div class="tiny muted num" style="margin-top:4px">${esc(f.rows.slice(0, 12).join(', '))}${f.rows.length > 12 ? ` …and ${f.rows.length - 12} more` : ''}</div>` : ''}
          </div>`).join('')}</div></div>`;
      }).join('')}</div>`,
    after: (root) => {
      const b = qs('#problems-copy', root);
      if (b) b.addEventListener('click', async () => {
        const text = findings.map((f) => `[${f.severity}] ${f.title}\n  ${f.detail}`).join('\n\n');
        try { await navigator.clipboard.writeText(text); toast('The list is on the clipboard.', 'good'); }
        catch { toast('The clipboard would not take it here.', 'bad'); }
      });
    },
  };
}
