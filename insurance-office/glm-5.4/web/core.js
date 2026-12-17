// Shared state, server calls, small helpers.
export const S = { user: null, meta: null, rows: [], route: { page: 'morning' }, toast: null, audio: null, film: false };

export class ApiError extends Error {
  constructor(status, data) { super((data && data.error) || 'Something went wrong.'); this.status = status; this.data = data; }
}
export async function api(method, url, body) {
  const res = await fetch(url, { method, headers: body === undefined ? {} : { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  let data = null;
  try { data = await res.json(); } catch {}
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}

const RAW = Symbol('raw');
// Markup strings carry a mark, so that a piece built with h can be nested in another h, or joined, without being escaped twice.
const mark = s => Object.assign(new String(s), { [RAW]: true });
export const raw = mark;
// esc() marks what it has escaped, so that it can sit inside h without being escaped twice.
export function esc(s) {
  return mark(String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
}
export function isRaw(v) { return v != null && typeof v === 'object' && RAW in v; }
// h`<div>${text}</div>` escapes every value; wrap with raw() to insert markup.
export function h(strings, ...vals) {
  let out = strings[0];
  for (let i = 0; i < vals.length; i++) {
    const v = vals[i];
    out += isRaw(v) ? String(v) : esc(v);
    out += strings[i + 1];
  }
  return mark(out);
}
export const attr = esc;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export function money(c, { sign = false } = {}) {
  if (c == null) return '';
  const neg = c < 0; const a = Math.abs(c) / 100;
  const s = '$' + a.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (neg ? '-' : sign ? '+' : '') + s;
}
export function money0(c) { return c == null ? '' : (c < 0 ? '-' : '') + '$' + Math.round(Math.abs(c) / 100).toLocaleString('en-US'); }
export function fmtDate(iso) { if (!iso) return ''; const [y, m, d] = iso.split('-'); return `${MONTHS[+m - 1]} ${+d}, ${y}`; }
export function fmtShort(iso) { if (!iso) return ''; const [y, m, d] = iso.split('-'); return `${MONTHS[+m - 1]} ${+d} '${y.slice(2)}`; }
export function fmtStamp(s) { if (!s) return ''; const [d, t] = String(s).split(/[T ]/); return `${fmtShort(d)}, ${(t || '').slice(0, 5)}`; }
export function daysBetween(a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000); }
export function relDays(n) { return n <= 0 ? 'today' : n === 1 ? 'yesterday' : n < 30 ? `${n} days ago` : n < 60 ? 'a month ago' : `${Math.round(n / 30)} months ago`; }
export const initials = name => name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
export const first = name => name.split(' ')[0];
export const uid = () => crypto.randomUUID();

export function person(login) { return S.meta.people.find(p => p.login === login); }
export function personName(login) { const p = person(login); return p ? p.name : login || ''; }
export function product(p) { return S.meta.products[p] || p; }
export function loss(l) { return S.meta.losses[l] || l; }
export const ROLE_LABEL = { INTAKE: 'Intake', ADJUSTER: 'Adjuster', SUPERVISOR: 'Supervisor', AUDITOR: 'Auditor' };
export const STATUS_LABEL = { new: 'New', open: 'Open', decided: 'Decided', closed: 'Closed' };
export const FLAG_LABEL = { 'not-covered': 'Not covered', 'paid-not-covered': 'Paid, not covered', 'over-limit': 'Over the limit', 'adjuster-left': 'Adjuster left', 'closed-with-reserve': 'Closed with a reserve' };

export function toast(text, kind = 'ok') {
  S.toast = { text, kind, at: Date.now() };
  const el = document.getElementById('toast');
  if (!el) return;
  el.className = 'toast show ' + kind;
  el.innerHTML = h`${text}`;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { el.className = 'toast ' + kind; }, kind === 'ok' ? 2600 : 6000);
}

export function csvCell(v) {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
export function downloadCsv(name, header, rows) {
  const text = '\uFEFF' + [header, ...rows].map(r => r.map(csvCell).join(',')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

// Routing: the hash is the address of what is on screen, so a view can be kept and shared.
export function go(path, { replace = false } = {}) {
  const target = '#' + (path.startsWith('/') ? path : '/' + path);
  if (replace) history.replaceState(null, '', target); else location.hash = target;
}
export function parseHash() {
  const rawHash = location.hash.slice(1) || '/morning';
  const [path, query] = rawHash.split('?');
  const parts = path.split('/').filter(Boolean);
  const params = new URLSearchParams(query || '');
  const view = {};
  for (const [k, v] of params) { try { view[k] = v === '' ? null : v.startsWith('j:') ? JSON.parse(v.slice(2)) : v; } catch { view[k] = v; } }
  return { page: parts[0] || 'morning', id: parts[1] || null, view };
}
export function viewToQuery(view) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(view)) if (v !== null && v !== undefined && v !== '' && !(Array.isArray(v) && !v.length)) q.set(k, typeof v === 'object' ? 'j:' + JSON.stringify(v) : v);
  return q.toString();
}

export const STORE = {
  get(k, d) { try { const v = localStorage.getItem('hp:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('hp:' + k, JSON.stringify(v)); } catch {} },
};

export function sound(name) { if (S.audio) S.audio.play(name); }
export function qs(sel, root = document) { return root.querySelector(sel); }
export function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export function todayLong() { const d = new Date(S.meta.today + 'T12:00:00'); return `${WEEKDAYS[d.getDay()]}, ${MONTHS_LONG[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`; }
export function greeting() { const h24 = S.meta.now ? +S.meta.now.slice(11, 13) : new Date().getHours(); return h24 < 12 ? 'Good morning' : h24 < 17 ? 'Good afternoon' : 'Good evening'; }
