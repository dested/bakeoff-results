// Small things the pages need over and over.

export function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function money(cents, opts = {}) {
  if (cents == null) return opts.dash === false ? '' : '—';
  const neg = cents < 0;
  const a = Math.abs(cents);
  const whole = Math.floor(a / 100).toLocaleString('en-US');
  const s = `${neg ? '-' : ''}$${whole}.${String(a % 100).padStart(2, '0')}`;
  return opts.compact ? s.replace(/^\$/, '') : s;
}

export function moneyPlain(cents) {
  if (cents == null) return '';
  const a = Math.abs(cents);
  return `${cents < 0 ? '-' : ''}${Math.floor(a / 100)}.${String(a % 100).padStart(2, '0')}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function fmtDate(iso) {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return `${Number(d)} ${MONTHS[Number(m) - 1]} ${y}`;
}

export function fmtDateShort(iso) {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return `${Number(d)} ${MONTHS[Number(m) - 1]}`;
}

export function fmtDay(iso) {
  const dt = new Date(iso + 'T12:00:00');
  return `${DAYS[dt.getDay()]} ${dt.getDate()} ${MONTHS[dt.getMonth()]}`;
}

export function fmtStamp(s) {
  if (!s) return '—';
  const [date, time] = String(s).split(/[T ]/);
  return `${fmtDateShort(date)} ${String(time || '').slice(0, 5)}`;
}

export function fmtDays(n) {
  if (n == null) return '—';
  if (n === 0) return 'today';
  if (n === 1) return 'yesterday';
  if (n < 60) return `${n} days`;
  const m = Math.round(n / 30);
  return m <= 1 ? 'a month' : `${m} months`;
}

export function initials(name) {
  return String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
}

export function statusPill(status) {
  const label = { new: 'New', open: 'Open', decided: 'Decided', closed: 'Closed' }[status] || status;
  return `<span class="pill ${esc(status)}">${esc(label)}</span>`;
}

export function plural(n, one, many) {
  return `${n.toLocaleString('en-US')} ${n === 1 ? one : (many || one + 's')}`;
}

export function debounce(fn, ms) {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

export function qs(sel, root = document) { return root.querySelector(sel); }
export function qsa(sel, root = document) { return [...root.querySelectorAll(sel)]; }

export function toast(message, kind = '') {
  let wrap = qs('.toastwrap');
  if (!wrap) { wrap = document.createElement('div'); wrap.className = 'toastwrap'; document.body.appendChild(wrap); }
  const t = document.createElement('div');
  t.className = 'toast ' + kind;
  t.textContent = message;
  wrap.appendChild(t);
  setTimeout(() => { t.style.opacity = '0'; t.style.transition = 'opacity .4s'; setTimeout(() => t.remove(), 400); }, kind === 'bad' ? 6000 : 3200);
}

export function flagLabel(flag) {
  return {
    'uncovered-kind': 'loss not in the policy covers',
    'outside-period': 'loss outside the policy dates',
    'over-limit': 'paid past the policy limit',
    'departed-staff': 'somebody who has left holds it',
    'closed-reserve': 'closed but still holding a reserve',
    'no-reserve': 'nothing set aside',
    'unassigned': 'nobody on it',
    'new-assigned': 'new but already assigned',
    'no-estimate': 'no estimate yet',
    'orphan-payment': 'a payment with no claim',
    'duplicate-payment': 'entered twice',
    'waiting-signature': 'waiting for a signature',
    'backdated': 'reported before the adjuster started',
    'numbering': 'numbering gap',
    'date-format': 'date format',
    'money-unit': 'mixed money units',
    'coverage-summary': 'coverage',
    'contacts': 'contact details',
    'recoveries': 'recoveries',
    'void-payments': 'void payments',
  }[flag] || flag.replace(/-/g, ' ');
}

export function claimFlagsHtml(flags, max = 3) {
  const shown = (flags || []).filter((f) => f !== 'covered' && f !== 'opened-today').slice(0, max);
  if (!shown.length) return '';
  const extra = (flags || []).filter((f) => f !== 'covered' && f !== 'opened-today').length - shown.length;
  return `<span class="taglist">${shown.map((f) => `<span class="pill warn" title="${esc(flagLabel(f))}">${esc(flagLabel(f))}</span>`).join('')}${extra > 0 ? `<span class="pill plain">+${extra}</span>` : ''}</span>`;
}
