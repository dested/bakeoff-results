// Data, state, scoring and the statement. No DOM in here.

export const FILM = new URLSearchParams(location.search).get('film') === '1';

// ---------- formatting ----------
export function money(c, o = {}) {
  const neg = c < 0;
  const a = Math.abs(c);
  const s = Math.floor(a / 100).toLocaleString('en-US') + '.' + String(a % 100).padStart(2, '0');
  if (neg) return (o.plain ? '-' : '\u2212') + '$' + s;
  return (o.sign ? '+' : '') + '$' + s;
}
export function moneyNoSign(c) { return money(Math.abs(c)); }
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function fd(iso) { const [y, m, d] = iso.split('-').map(Number); return MONTHS[m - 1] + ' ' + d; }
export function dayDiff(a, b) { return Math.round((Date.parse(a) - Date.parse(b)) / 86400000); }
export function plural(n, w, ws) { return n + ' ' + (n === 1 ? w : (ws || w + 's')); }
export function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
export function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
export function titleCase(s) { return s.toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase()); }

// ---------- data ----------
export let D = null;
export const B = new Map();
export const E = new Map();

export async function loadData() {
  const r = await fetch('/api/data', { cache: 'no-store' });
  D = await r.json();
  for (const l of D.bank) B.set(l.id, l);
  for (const e of D.books) E.set(e.id, e);
  for (const m of D.matches) m.sumBank = m.bank.reduce((a, i) => a + B.get(i).c, 0);
  return D;
}

// ---------- similarity (a weak hint only) ----------
function tokens(s) { return s.toLowerCase().replace(/&/g, ' ').replace(/['\u2019]/g, '').split(/[^a-z0-9]+/).filter(Boolean); }
function subseq(a, b) { let i = 0; for (const ch of b) { if (ch === a[i]) i++; if (i === a.length) return true; } return false; }
export function similar(bankName, who) {
  const bt = tokens(bankName), wt = tokens(who);
  if (!bt.length || !wt.length) return 0;
  let hit = 0;
  for (const t of bt) {
    for (const w of wt) {
      if (t === w || (t.length >= 3 && w.startsWith(t)) || (t.length === 1 && w.startsWith(t)) || (t.length >= 2 && t[0] === w[0] && subseq(t, w))) { hit++; break; }
    }
  }
  return hit / bt.length;
}

export function typoKind(a, b) {
  a = Math.abs(a); b = Math.abs(b);
  if (a === b) return null;
  const sa = String(a), sb = String(b);
  if (sa.length === sb.length) {
    const diff = []; for (let i = 0; i < sa.length; i++) if (sa[i] !== sb[i]) diff.push(i);
    if (diff.length === 1) return 'one digit different';
    if (diff.length === 2 && diff[1] === diff[0] + 1 && sa[diff[0]] === sb[diff[1]] && sa[diff[1]] === sb[diff[0]]) return 'two digits swapped';
  }
  if (sa.replace(/0+$/, '') === sb.replace(/0+$/, '')) return 'decimal point in the wrong place';
  return null;
}

// ---------- state ----------
// events: {t, type, ...}. Everything Orla does is one of these; state is always the replay of them.
export class Store {
  constructor() {
    this.events = [];
    this.checked = new Set();
    this.listeners = [];
    this.saveTimer = null;
    this.saveState = 'idle';
    this.rebuild();
  }
  on(fn) { this.listeners.push(fn); }
  emit() { for (const f of this.listeners) f(); }

  async load() {
    if (FILM) return;
    try {
      const r = await fetch('/api/state', { cache: 'no-store' });
      const j = await r.json();
      this.events = j.events || [];
      this.checked = new Set(j.checked || []);
    } catch (e) { /* works without it */ }
    try {
      if (!this.events.length) {
        const ls = JSON.parse(localStorage.getItem('tern-state') || 'null');
        if (ls && ls.events) { this.events = ls.events; this.checked = new Set(ls.checked || []); }
      }
    } catch (e) { }
    this.rebuild();
  }

  save() {
    if (FILM) return;
    const body = JSON.stringify({ events: this.events, checked: [...this.checked] });
    try { localStorage.setItem('tern-state', body); } catch (e) { }
    this.saveState = 'saving';
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(async () => {
      try {
        await fetch('/api/state', { method: 'PUT', body, headers: { 'Content-Type': 'application/json' } });
        this.saveState = 'saved';
      } catch (e) { this.saveState = 'local'; }
      this.emit();
    }, 150);
  }

  push(ev) {
    ev.t = Date.now();
    this.events.push(ev);
    this.rebuild();
    this.save();
    this.emit();
    return ev;
  }
  undo() {
    if (!this.events.length) return null;
    const ev = this.events.pop();
    this.rebuild();
    this.save();
    this.emit();
    return ev;
  }
  toggleChecked(id) {
    if (this.checked.has(id)) this.checked.delete(id); else this.checked.add(id);
    this.save(); this.emit();
  }
  resetAll() { this.events = []; this.checked = new Set(); this.rebuild(); this.save(); this.emit(); }

  rebuild() {
    this.groups = new Map();      // gid -> group
    this.bankIn = new Map();      // bank id -> gid
    this.bookIn = new Map();      // entry id -> gid
    this.explained = new Map();   // item id -> {reason, note}
    this.rejected = new Set();    // proposal ids dismissed
    this.broken = new Set();      // engine matches taken apart
    this.proposals = new Map();   // engine tier B matches still waiting
    this.handCount = 0;
    if (!D) return;
    for (const m of D.matches) {
      if (m.tier === 'A') this.addGroup({ ...m, src: 'engine' });
      else if (m.tier === 'B') this.proposals.set(m.id, m);
    }
    for (const ev of this.events) this.apply(ev);
  }
  addGroup(g) {
    this.groups.set(g.id, g);
    g.bank.forEach(i => this.bankIn.set(i, g.id));
    g.books.forEach(i => this.bookIn.set(i, g.id));
  }
  dropGroup(gid) {
    const g = this.groups.get(gid);
    if (!g) return;
    g.bank.forEach(i => this.bankIn.delete(i));
    g.books.forEach(i => this.bookIn.delete(i));
    this.groups.delete(gid);
  }
  apply(ev) {
    switch (ev.type) {
      case 'accept': {
        const m = this.proposals.get(ev.id);
        if (m && m.bank.every(i => !this.bankIn.has(i)) && m.books.every(i => !this.bookIn.has(i))) {
          this.proposals.delete(ev.id);
          this.addGroup({ ...m, src: 'accepted' });
        }
        break;
      }
      case 'reject': this.rejected.add(ev.id); this.proposals.delete(ev.id); break;
      case 'match': {
        if (ev.bank.some(i => this.bankIn.has(i)) || ev.books.some(i => this.bookIn.has(i))) break;
        ev.bank.forEach(i => this.explained.delete(i)); ev.books.forEach(i => this.explained.delete(i));
        const sb = ev.bank.reduce((a, i) => a + B.get(i).c, 0), se = ev.books.reduce((a, i) => a + E.get(i).c, 0);
        this.handCount++;
        this.addGroup({ id: 'H' + String(this.handCount).padStart(3, '0') + '_' + ev.t, bank: ev.bank, books: ev.books, diff: sb - se, rule: 'hand', conf: 1,
          why: ev.note ? ev.note : (sb === se ? 'Matched by hand. The amounts are the same.' : 'Matched by hand. The amounts differ by ' + money(sb - se) + '.'), tags: ['by hand'], src: 'hand', note: ev.note || '' });
        break;
      }
      case 'unmatch': {
        const g = this.groups.get(ev.id);
        if (g) { if (g.src === 'engine') this.broken.add(g.id); this.dropGroup(ev.id); }
        break;
      }
      case 'explain': ev.ids.forEach(i => this.explained.set(i, { reason: ev.reason, note: ev.note || '' })); break;
      case 'unexplain': ev.ids.forEach(i => this.explained.delete(i)); break;
    }
  }

  // helpers
  isOpenBank(id) { return !this.bankIn.has(id) && !this.explained.has(id); }
  isOpenBook(id) { return !this.bookIn.has(id) && !this.explained.has(id); }
  freeBank(id) { return !this.bankIn.has(id); }
  freeBook(id) { return !this.bookIn.has(id); }
  openBankLines() { return D.bank.filter(l => this.isOpenBank(l.id)); }
  openBookEntries() { return D.books.filter(e => this.isOpenBook(e.id)); }
  groupOf(id) { return this.groups.get(this.bankIn.get(id) || this.bookIn.get(id)) || null; }
}

// ---------- engine's opinion about an open item ----------
export function catOf(id) {
  const o = id[0] === 'B' ? D.openBank[id] : D.openBooks[id];
  return o || { cat: 'open', why: 'Nothing fits it yet.' };
}

// ---------- candidates ----------
function pairScore(l, e) {
  if ((l.c < 0) !== (e.c < 0)) return null;
  let s = 0; const why = [];
  const dc = l.c - e.c;
  if (dc === 0) { s += 48; why.push('same amount'); }
  else {
    const t = typoKind(l.c, e.c);
    if (t) { s += 32; why.push(`${money(Math.abs(dc))} ${dc < 0 ? 'less' : 'more'} at the bank \u2013 ${t}`); }
    else if (Math.abs(dc) <= 2500 && l.kind === 'wire') { s += 30; why.push(`${money(Math.abs(dc))} less \u2013 a wire fee`); }
    else if (Math.abs(dc) <= Math.abs(e.c) * 0.03) { s += 14; why.push(`${money(Math.abs(dc))} ${dc < 0 ? 'less' : 'more'} than the books`); }
    else if (Math.abs(dc) < Math.abs(e.c)) { s += 3; }
    else return null;
  }
  const alias = l.who;
  if (alias && alias === e.who) { s += 24; why.push('same customer' + (l.payer && similar(l.payer, e.who) < 0.5 ? ` (the bank shows ${titleCase(l.payer)})` : '')); }
  else {
    const sim = similar(l.payer || l.text, e.who);
    if (sim >= 0.6) { s += 18; why.push('name looks alike'); } else if (sim >= 0.3) s += 6; else s -= 6;
  }
  if (e.inv && l.refs && l.refs.includes(e.inv)) { s += 24; why.push(`invoice ${e.inv} is on the bank line`); }
  if (l.kind === 'check' && e.chk && l.chk === e.chk) { s += 40; why.push(`check ${e.chk}`); }
  const lag = dayDiff(l.date, e.date);
  if (lag >= -2 && lag <= 10) { s += 10; why.push(lag <= 0 ? 'same day' : `${lag} day${lag === 1 ? '' : 's'} later`); }
  else if (lag > 10 && lag <= 60) { s += 3; why.push(`${lag} days later`); }
  else if (lag < -2) { s -= 6; why.push(`written down ${-lag} days after the bank`); }
  else s -= 3;
  return { s, why };
}

function subsetSums(items, target, kmax, cap = 3000) {
  const out = []; let nodes = 0;
  const rec = (start, chosen, rem, k) => {
    if (out.length > 5 || nodes > cap) return;
    if (k === 0) { if (rem === 0) out.push(chosen.slice()); return; }
    for (let i = start; i < items.length; i++) {
      nodes++; chosen.push(i); rec(i + 1, chosen, rem - items[i].c, k - 1); chosen.pop();
    }
  };
  for (let k = 2; k <= kmax; k++) rec(0, [], target, k);
  return out;
}

export function confLabel(s) { return s >= 80 ? 'Very likely' : s >= 60 ? 'Likely' : s >= 40 ? 'Possible' : 'Unlikely'; }

// Candidate answers for one open line on one side. Returns [{ids, side, score, why[], diff}] best first.
export function candidates(store, side, id, limit = 5) {
  const out = [];
  if (side === 'bank') {
    const l = B.get(id);
    const pool = store.openBookEntries();
    const scored = [];
    for (const e of pool) { const r = pairScore(l, e); if (r) scored.push({ e, ...r }); }
    scored.sort((a, b) => b.s - a.s);
    for (const x of scored.slice(0, limit)) out.push({ side: 'books', ids: [x.e.id], score: x.s, why: x.why, diff: l.c - x.e.c });
    // several entries that add up
    const near = scored.filter(x => x.s > 4 && ((l.who && l.who === x.e.who) || similar(l.payer || l.text, x.e.who) >= 0.5 || (l.kind === 'deposit') || l.kind === 'transfer' || l.kind === 'card')).map(x => x.e).slice(0, 18);
    for (const sol of subsetSums(near, l.c, 4)) {
      const es = sol.map(i => near[i]);
      out.push({ side: 'books', ids: es.map(e => e.id), score: 70 + (es.every(e => e.who === es[0].who) ? 8 : 0), why: [`${es.length} entries add up exactly: ${es.map(e => e.ref || money(e.c)).join(' + ')}`], diff: 0 });
    }
  } else {
    const e = E.get(id);
    const pool = store.openBankLines();
    const scored = [];
    for (const l of pool) { const r = pairScore(l, e); if (r) scored.push({ l, ...r }); }
    scored.sort((a, b) => b.s - a.s);
    for (const x of scored.slice(0, limit)) out.push({ side: 'bank', ids: [x.l.id], score: x.s, why: x.why, diff: x.l.c - e.c });
    const near = scored.filter(x => x.s > 4 && (x.l.who === e.who || similar(x.l.payer || x.l.text, e.who) >= 0.5)).map(x => x.l).slice(0, 14);
    for (const sol of subsetSums(near, e.c, 4)) {
      const ls = sol.map(i => near[i]);
      out.push({ side: 'bank', ids: ls.map(l => l.id), score: 66, why: [`${ls.length} bank lines add up exactly: ${ls.map(l => money(l.c)).join(' + ')}`], diff: 0 });
    }
  }
  out.sort((a, b) => b.score - a.score);
  const seen = new Set(), res = [];
  for (const o of out) { const k = o.ids.join(','); if (!seen.has(k)) { seen.add(k); res.push(o); } }
  return res.filter(r => r.score >= 40).slice(0, limit);
}

// ---------- the short list ----------
export const CATS = {
  'bank only': { title: 'The bank did it, the books never heard', hint: 'Charges, interest and debits that are not written down.' },
  'last year': { title: 'Checks from last December', hint: 'Written last year, cashed in January.' },
  'missing': { title: 'Never written down', hint: 'Money moved at the bank and there is no entry for it.' },
  'paid twice': { title: 'Paid twice', hint: 'The bank paid the same amount a second time.' },
  'entered twice': { title: 'Entered twice', hint: 'The same entry is in the books two times.' },
  'timing': { title: 'Not at the bank yet', hint: 'Written down at the end of the year; the bank gets it in January.' },
  'open': { title: 'Open', hint: '' },
};

export const REASONS = {
  bank: [
    { key: 'charge', label: 'Bank charge or interest \u2013 I will write it down' },
    { key: 'unrecorded', label: 'A payment nobody wrote down \u2013 I will add the entry' },
    { key: 'twice', label: 'Paid twice \u2013 I will ask for it back' },
    { key: 'lastyear', label: 'Belongs to last year' },
    { key: 'other', label: 'Something else (add a note)' },
  ],
  books: [
    { key: 'dup', label: 'Entered twice \u2013 I will delete this one' },
    { key: 'timing', label: 'Not at the bank yet \u2013 it is January\u2019s' },
    { key: 'never', label: 'It never happened \u2013 I will take it out' },
    { key: 'other', label: 'Something else (add a note)' },
  ],
};
export const DEFAULT_REASON = { 'bank only': 'charge', 'last year': 'lastyear', 'missing': 'unrecorded', 'paid twice': 'twice', 'entered twice': 'dup', 'timing': 'timing', 'open': 'other' };
export function reasonLabel(side, key) { const r = REASONS[side].find(x => x.key === key); return r ? r.label : key; }

export function groupLabel(side, ids) {
  const get = side === 'bank' ? B : E;
  const x = get.get(ids[0]); const n = ids.length;
  if (side === 'bank') {
    if (x.kind === 'debit') return `Direct debit to ${titleCase(x.payer)}` + (n > 1 ? ` \u00b7 ${n} times` : '');
    if (x.kind === 'charge') return 'Account charge' + (n > 1 ? ` \u00b7 ${n} months` : '');
    if (x.kind === 'interest') return 'Interest the bank paid' + (n > 1 ? ` \u00b7 ${n} times` : '');
    if (x.kind === 'check') return `Checks from last December \u00b7 ${n}`;
    return CATS[catOf(x.id).cat].title + (n > 1 ? ` \u00b7 ${n}` : '');
  }
  if (x.kind === 'card sales' || x.kind === 'card refund') return `Card sales not paid out yet \u00b7 ${n} ${n === 1 ? 'day' : 'days'}`;
  if (x.kind === 'expenses') return `Expense not paid back yet` + (n > 1 ? ` \u00b7 ${n}` : '');
  return `Entered at the end of the year \u00b7 ${n}`;
}
export function defaultReason(side, ids) {
  const o = catOf(ids[0]);
  if (side === 'bank' && B.get(ids[0]).kind === 'debit') return 'unrecorded';
  return DEFAULT_REASON[o.cat] || 'other';
}

function groupKeyBank(l) {
  const c = catOf(l.id).cat;
  if (c === 'bank only') return 'bank only|' + (l.kind === 'debit' ? l.payer : l.kind);
  if (c === 'last year') return 'last year';
  return null;
}
function groupKeyBook(e) {
  const c = catOf(e.id).cat;
  if (c === 'timing') return 'timing|' + (e.kind === 'card sales' || e.kind === 'card refund' ? 'card' : e.kind === 'expenses' ? 'exp' : 'inv');
  return null;
}

export function buildWork(store) {
  const items = [];
  for (const m of store.proposals.values()) {
    if (m.bank.some(i => store.bankIn.has(i)) || m.books.some(i => store.bookIn.has(i))) continue;
    const amt = Math.max(Math.abs(m.bank.reduce((a, i) => a + B.get(i).c, 0)), Math.abs(m.books.reduce((a, i) => a + E.get(i).c, 0)));
    items.push({ key: 'p:' + m.id, type: 'proposal', m, amount: amt, side: 'both' });
  }
  const groups = new Map();
  const inProp = new Set();
  for (const it of items) { it.m.bank.forEach(i => inProp.add(i)); it.m.books.forEach(i => inProp.add(i)); }
  for (const l of store.openBankLines()) {
    if (inProp.has(l.id)) continue;
    const gk = groupKeyBank(l);
    if (gk) { if (!groups.has('b:' + gk)) groups.set('b:' + gk, { key: 'b:' + gk, type: 'group', side: 'bank', cat: catOf(l.id).cat, ids: [] }); groups.get('b:' + gk).ids.push(l.id); }
    else items.push({ key: 'b:' + l.id, type: 'single', side: 'bank', ids: [l.id], cat: catOf(l.id).cat, amount: Math.abs(l.c) });
  }
  for (const e of store.openBookEntries()) {
    if (inProp.has(e.id)) continue;
    const gk = groupKeyBook(e);
    if (gk) { if (!groups.has('e:' + gk)) groups.set('e:' + gk, { key: 'e:' + gk, type: 'group', side: 'books', cat: catOf(e.id).cat, ids: [] }); groups.get('e:' + gk).ids.push(e.id); }
    else items.push({ key: 'e:' + e.id, type: 'single', side: 'books', ids: [e.id], cat: catOf(e.id).cat, amount: Math.abs(e.c) });
  }
  for (const g of groups.values()) {
    const get = g.side === 'bank' ? B : E;
    g.amount = Math.abs(g.ids.reduce((a, i) => a + get.get(i).c, 0));
    if (g.ids.length === 1) { g.type = 'single'; }
    items.push(g);
  }
  // the money she has to think about comes first: things that need a decision, biggest first; routine after
  const routine = it => (it.type === 'proposal' ? 0 : (it.type === 'group' || it.cat === 'bank only' || it.cat === 'last year' || it.cat === 'timing') ? 1 : 0);
  items.sort((a, b) => routine(a) - routine(b) || b.amount - a.amount);
  return items;
}

// ---------- statement ----------
export function statement(store) {
  const rows = new Map();
  const add = (key, label, side, ids, amount, group) => {
    if (!rows.has(key)) rows.set(key, { key, label, bank: [], books: [], amount: 0, group, order: rows.size, cat: key });
    const r = rows.get(key);
    r.amount += amount;
    (side === 'bank' ? r.bank : r.books).push(...ids);
  };
  for (const g of store.groups.values()) {
    if (!g.diff) continue;
    const tags = g.tags || [];
    let key, label;
    if (g.rule === 'card') { key = 'cardfee'; label = 'Fees Cardpoint kept from the weekly payouts'; }
    else if (g.rule === 'wire') { key = 'wirefee'; label = 'Fees taken from international wires'; }
    else if (tags.includes('typed wrong')) { key = 'typed'; label = 'Amounts typed wrong in the books'; }
    else { key = 'otherdiff'; label = 'Other differences inside matches'; }
    const r0 = rows.get(key);
    add(key, label, 'bank', g.bank, 0, 'matched');
    add(key, label, 'books', g.books, g.diff, 'matched');
    rows.get(key).groups = (rows.get(key).groups || []).concat([g.id]);
  }
  const catLabel = {
    'bank only': 'Bank charges, interest and debits the books never heard of',
    'last year': 'Checks from December cashed in January',
    'missing': 'Money that moved at the bank with no entry',
    'paid twice': 'Paid twice at the bank',
    'entered twice': 'Entered twice in the books',
    'timing': 'Written down, not at the bank yet',
    'open': 'Matches proposed and waiting for a decision, or lines nobody has looked at',
  };
  const eff = (id, side) => {
    const x = store.explained.get(id);
    if (x) {
      if (side === 'bank') return { key: { charge: 'bank only', unrecorded: 'missing', twice: 'paid twice', lastyear: 'last year', other: 'open' }[x.reason] || 'open' };
      return { key: { dup: 'entered twice', timing: 'timing', never: 'missing', other: 'open' }[x.reason] || 'open' };
    }
    return { key: catOf(id).cat === 'open' ? 'open' : catOf(id).cat };
  };
  for (const l of D.bank) {
    if (store.bankIn.has(l.id)) continue;
    const k = eff(l.id, 'bank').key;
    add('b:' + k, catLabel[k] || k, 'bank', [l.id], l.c, 'bank');
    rows.get('b:' + k).cat = k;
  }
  for (const e of D.books) {
    if (store.bookIn.has(e.id)) continue;
    const k = eff(e.id, 'books').key;
    // 'missing' on the books side means written down but never at the bank
    const key = k === 'missing' ? 'e:neverbank' : 'e:' + k;
    const label = k === 'missing' ? 'Written down as received or paid, but nothing at the bank' : (catLabel[k] || k);
    add(key, label, 'books', [e.id], -e.c, 'books');
    rows.get(key).cat = k === 'missing' ? 'timing' : k;
  }
  // merge bank/books rows that share a label
  const merged = new Map();
  for (const r of rows.values()) {
    const k = r.group === 'matched' ? r.key : r.label;
    if (!merged.has(k)) merged.set(k, { ...r, bank: [...r.bank], books: [...r.books] });
    else { const m = merged.get(k); m.amount += r.amount; m.bank.push(...r.bank); m.books.push(...r.books); if (r.cat === 'timing' || m.cat === 'timing') m.cat = 'timing'; }
  }
  const list = [...merged.values()].filter(r => r.amount !== 0 || r.bank.length || r.books.length);
  const M = D.meta;
  const opening = M.bankOpen - M.booksOpen;
  const total = list.reduce((a, r) => a + r.amount, 0);
  const diff = M.bankClose - M.booksClose;
  const order = ['cardfee', 'wirefee', 'typed', 'otherdiff'];
  list.sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount));
  list.forEach((r, i) => { r.idx = i; });
  // the same thing in the form an accountant writes it: adjust each balance until the two agree
  const bankAdj = list.filter(r => r.cat === 'timing').map(r => ({ ...r, amount: -r.amount }));
  const booksAdj = list.filter(r => r.cat !== 'timing' && r.cat !== 'last year');
  const adjBank = M.bankClose + bankAdj.reduce((a, r) => a + r.amount, 0);
  const adjBooks = M.booksClose + booksAdj.reduce((a, r) => a + r.amount, 0);
  return { rows: list, opening, total, diff, unexplained: diff - opening - total, bankClose: M.bankClose, booksClose: M.booksClose, bankOpen: M.bankOpen, booksOpen: M.booksOpen,
    classic: { bankAdj, booksAdj, adjBank, adjBooks, lastYear: list.filter(r => r.cat === 'last year') } };
}

// ---------- counts ----------
export function counts(store) {
  const matchedBank = D.bank.filter(l => store.bankIn.has(l.id)).length;
  const matchedBooks = D.books.filter(e => store.bookIn.has(e.id)).length;
  const work = buildWork(store);
  return { matchedBank, matchedBooks, totalBank: D.bank.length, totalBooks: D.books.length, groups: store.groups.size, work: work.length, workItems: work, proposals: [...store.proposals.values()].length };
}
