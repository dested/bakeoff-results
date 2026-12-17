// Bits more than one page uses: the row, the chips, the saved filters.

import { esc, money, fmtDateShort, fmtDays, statusPill, claimFlagsHtml } from '../util.js';

export const STORE_KEY = 'hp.savedFilters.v1';

export function savedFilters() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY) || '[]'); } catch { return []; }
}
export function saveFilter(name, query) {
  const list = savedFilters().filter((f) => f.name !== name);
  list.unshift({ name, query, at: Date.now() });
  try { localStorage.setItem(STORE_KEY, JSON.stringify(list.slice(0, 8))); } catch { /* private mode */ }
  return list.slice(0, 8);
}
export function dropFilter(name) {
  const list = savedFilters().filter((f) => f.name !== name);
  try { localStorage.setItem(STORE_KEY, JSON.stringify(list)); } catch { /* ignore */ }
  return list;
}

export function claimRow(r, opts = {}) {
  const flags = (r.flags || []).filter((f) => f !== 'covered' && f !== 'opened-today');
  const flagsHtml = flags.length
    ? `<span class="taglist">${flags.slice(0, 2).map((f) => `<span class="pill warn" title="${esc(f)}">${esc(f.replace(/-/g, ' '))}</span>`).join('')}${flags.length > 2 ? `<span class="pill plain">+${flags.length - 2}</span>` : ''}</span>`
    : '';
  const overdue = r.overdue ? `<span class="pill bad">${fmtDays(r.daysIdle)} idle</span>` : (r.daysIdle > 45 ? `<span class="pill warn">${fmtDays(r.daysIdle)} idle</span>` : '');
  const waiting = r.waitingCents ? `<span class="pill warn">${money(r.waitingCents)} waiting</span>` : '';
  const left = r.adjusterLeft ? `<span class="pill bad" title="${esc(r.adjusterLeft)}">left</span>` : '';
  const cov = r.covered ? '' : `<span class="pill bad" title="${esc('the loss is not covered')}">not covered</span>`;
  return `<tr data-id="${esc(r.id)}" class="${opts.selected ? 'sel' : ''}">
    <td style="width:30px" onclick="event.stopPropagation()"><input type="checkbox" class="selbox" data-id="${esc(r.id)}" ${opts.selected ? 'checked' : ''}></td>
    <td class="id">${esc(r.id)}</td>
    <td>${statusPill(r.status)}</td>
    <td><div class="claimcell"><span class="grow"><span class="bold">${esc(r.customerName || '—')}</span><br><span class="tiny muted num">${esc(r.policyId || '')} · ${esc(r.product || '')}</span></span></div></td>
    <td>${esc(r.loss || '')}</td>
    <td class="date">${esc(fmtDateShort(r.lossDate))}</td>
    <td class="nowrap">${esc(r.adjusterName || '—')}${left}</td>
    <td class="money">${r.paidCents == null ? '<span class="muted">—</span>' : esc(money(r.paidCents))}</td>
    <td class="money">${r.reserveCents == null ? '<span class="muted">—</span>' : esc(money(r.reserveCents))}</td>
    <td class="date">${esc(fmtDateShort(r.lastActivity))}</td>
    <td class="tiny">${overdue} ${waiting} ${cov} ${flagsHtml}</td>
  </tr>`;
}

export const COLUMNS = [
  ['id', 'Claim'], ['status', 'Status'], ['customer', 'Customer'], ['loss', 'Loss'],
  ['lossDate', 'Loss date'], ['adjuster', 'Adjuster'], ['paid', 'Paid'], ['reserve', 'Reserve'],
  ['idle', 'Last touch'],
];

export function headRow(sort, dir) {
  return `<tr><th style="width:30px"></th>${COLUMNS.map(([k, label]) =>
    `<th data-sort="${k}" class="${sort === k ? 'sorted' : ''}">${esc(label)}${sort === k ? (dir === 'desc' ? ' ▾' : ' ▴') : ''}</th>`).join('')}<th style="width:190px">Flags</th></tr>`;
}

export const FILTER_DEFS = [
  { key: 'open', label: 'Not closed', val: '1' },
  { key: 'status', label: 'Status', values: [['new', 'New'], ['open', 'Open'], ['decided', 'Decided'], ['closed', 'Closed']] },
  { key: 'covered', label: 'Coverage', values: [['yes', 'Covered'], ['no', 'Not covered']] },
  { key: 'overdue', label: 'Over 30 days idle', val: '1' },
  { key: 'waiting', label: 'Waiting on a signature', val: '1' },
  { key: 'unassigned', label: 'Nobody on it', val: '1' },
  { key: 'mine', label: 'Mine', val: '1' },
  { key: 'pool', label: 'Office pool', val: '1' },
];

export function chipsHtml(query, meta) {
  const parts = [];
  const active = (k, v) => (query[k] || '') === v;
  if (query.q) parts.push(`<span class="chip on">“${esc(query.q)}”<span class="x" data-clear="q">×</span></span>`);
  if (active('open', '1')) parts.push(`<span class="chip on">Not closed<span class="x" data-clear="open">×</span></span>`);
  for (const v of String(query.status || '').split(',').filter(Boolean)) {
    parts.push(`<span class="chip on">${esc(v)}<span class="x" data-clearstatus="${esc(v)}">×</span></span>`);
  }
  if (active('covered', 'yes')) parts.push(`<span class="chip on">Covered<span class="x" data-clear="covered">×</span></span>`);
  if (active('covered', 'no')) parts.push(`<span class="chip on">Not covered<span class="x" data-clear="covered">×</span></span>`);
  if (active('overdue', '1')) parts.push(`<span class="chip on">Over 30 days idle<span class="x" data-clear="overdue">×</span></span>`);
  if (active('waiting', '1')) parts.push(`<span class="chip on">Waiting on a signature<span class="x" data-clear="waiting">×</span></span>`);
  if (active('unassigned', '1')) parts.push(`<span class="chip on">Nobody on it<span class="x" data-clear="unassigned">×</span></span>`);
  if (active('mine', '1')) parts.push(`<span class="chip on">Mine<span class="x" data-clear="mine">×</span></span>`);
  if (active('pool', '1')) parts.push(`<span class="chip on">Office pool<span class="x" data-clear="pool">×</span></span>`);
  if (query.adjuster) parts.push(`<span class="chip on">${esc(query.adjusterName || query.adjuster)}<span class="x" data-clear="adjuster">×</span></span>`);
  if (query.office) parts.push(`<span class="chip on">${esc(query.office)}<span class="x" data-clear="office">×</span></span>`);
  if (query.product) parts.push(`<span class="chip on">${esc(query.product)}<span class="x" data-clear="product">×</span></span>`);
  if (query.loss) parts.push(`<span class="chip on">${esc(query.loss)}<span class="x" data-clear="loss">×</span></span>`);
  if (query.flag) parts.push(`<span class="chip on">${esc(query.flag.replace(/-/g, ' '))}<span class="x" data-clear="flag">×</span></span>`);
  if (!parts.length) parts.push(`<span class="chip muted" style="cursor:default">Everything you can see</span>`);
  const saved = savedFilters();
  const savedHtml = saved.map((f) => `<span class="chip saved" data-load='${esc(JSON.stringify(f.query))}'>${esc(f.name)}<span class="x" data-drop="${esc(f.name)}">×</span></span>`).join('');
  return parts.join('') + (savedHtml ? `<span style="width:1px;height:18px;background:var(--line);margin:0 4px"></span>` + savedHtml : '');
}

export function quickFilters(meta, person) {
  const out = [];
  out.push({ key: 'status', value: 'new', label: 'New' });
  out.push({ key: 'status', value: 'open', label: 'Open' });
  out.push({ key: 'status', value: 'decided', label: 'Decided' });
  out.push({ key: 'status', value: 'closed', label: 'Closed' });
  out.push({ key: 'overdue', value: '1', label: 'Over 30 days idle' });
  out.push({ key: 'waiting', value: '1', label: 'Waiting on a signature' });
  out.push({ key: 'covered', value: 'no', label: 'Not covered' });
  out.push({ key: 'unassigned', value: '1', label: 'Nobody on it' });
  if (person && person.role !== 'INTAKE') out.push({ key: 'mine', value: '1', label: 'Mine' });
  if (person && person.team) out.push({ key: 'pool', value: '1', label: 'Office pool' });
  void meta;
  return out;
}
