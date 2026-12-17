/* DOM + formatting helpers. */
function h(tag, props, ...children) {
  const el = document.createElement(tag);
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v == null) continue;
      if (k === 'class') el.className = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k in el && k !== 'list' && typeof v !== 'object') el[k] = v;
      else el.setAttribute(k, v);
    }
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return el;
}
const $ = sel => document.querySelector(sel);
function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); return node; }

function fmtMoney(cents, opts = {}) {
  if (cents == null) return '—';
  const neg = cents < 0;
  const c = Math.abs(cents);
  const s = (c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (neg ? '−$' : '$') + s;
}
function fmtMoney0(cents) {
  if (cents == null) return '—';
  const neg = cents < 0;
  return (neg ? '−$' : '$') + Math.round(Math.abs(cents) / 100).toLocaleString('en-US');
}
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function fmtDate(iso) {
  if (!iso) return '—';
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}
function fmtStamp(ts) {
  if (!ts) return '—';
  const [date, time] = ts.split('T');
  if (!time) return fmtDate(date);
  const hh = time.slice(0, 5);
  return `${fmtDate(date)}, ${hh}`;
}
function daysAgo(iso) {
  const asOf = Date.parse(APP_TODAY + 'T00:00:00Z');
  const t = Date.parse(iso.slice(0, 10) + 'T00:00:00Z');
  return Math.round((asOf - t) / 86400000);
}
function agoLabel(iso) {
  const d = daysAgo(iso);
  if (d <= 0) return 'today';
  if (d === 1) return 'yesterday';
  return d + ' days ago';
}
function initials(name) {
  return name.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
}
function statusPill(status) {
  return h('span', { class: 'pill ' + status }, status);
}
function payPill(p) {
  const map = { issued: 'paid', held: 'waiting', void: 'void' };
  return h('span', { class: 'pill ' + map[p.status] }, map[p.status]);
}
function lossTag(code) {
  return h('span', { class: 'tag loss-' + code, title: LOSS_NAMES[code] || code }, code);
}
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
}

let toastTimer = null;
function toast(msg, kind = '') {
  const wrap = $('#toasts');
  const t = h('div', { class: 'toast ' + kind }, msg);
  wrap.append(t);
  setTimeout(() => { t.style.opacity = '0'; t.style.transition = 'opacity .3s'; setTimeout(() => t.remove(), 320); }, 4200);
}

function modal({ title, body, confirmLabel = 'Do it', danger = false, onConfirm, hideConfirm = false }) {
  const wrap = $('#modal');
  clear(wrap);
  const close = () => { wrap.classList.remove('on'); clear(wrap); };
  const box = h('div', { class: 'modal' },
    h('h3', null, title),
    h('div', { class: 'mbody' }, body),
    h('div', { class: 'mfoot' },
      h('button', { class: 'btn secondary', onclick: close }, hideConfirm ? 'Close' : 'Cancel'),
      hideConfirm ? null : h('button', {
        class: 'btn' + (danger ? ' danger' : ''), onclick: async () => {
          const keep = onConfirm ? await onConfirm() : false;
          if (!keep) close();
        }
      }, confirmLabel),
    ),
  );
  wrap.append(box);
  wrap.classList.add('on');
  return close;
}

function debounce(fn, ms = 200) {
  let t = null;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

function downloadCSV(filename, rows) {
  const text = rows.map(r => r.map(v => {
    const s = v == null ? '' : String(v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }).join(',')).join('\n');
  const blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
  const a = h('a', { href: URL.createObjectURL(blob), download: filename });
  document.body.append(a); a.click(); a.remove();
}

function personName(login) {
  return (window.PEOPLE_BY_ID && PEOPLE_BY_ID[login]) ? PEOPLE_BY_ID[login].name : (login || '—');
}

function relPath() {
  return location.hash.slice(1) || '/morning';
}
function go(path) {
  if (location.hash.slice(1) === path) App.render();
  else location.hash = path;
}

/* section header used across pages */
function pageHead(title, desc, ...right) {
  return h('div', { class: 'page-head' },
    h('h1', null, title),
    desc ? h('div', { class: 'desc' }, desc) : null,
    h('div', { class: 'right' }, right),
  );
}

function kv(k, v, cls = '') {
  return h('div', { class: 'kv' }, h('span', { class: 'k' }, k), h('span', { class: 'v ' + cls }, v));
}

function flag(kind, icon, ...content) {
  return h('div', { class: 'flag ' + kind }, h('span', { class: 'ic' }, icon), h('div', null, ...content));
}
