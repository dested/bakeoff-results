'use strict';
/*
 * Tern Street Bindery — the matcher.
 * Pure functions, no dependencies. Takes the two CSV texts, returns every
 * decision with its reason. Used by ./match, by the server, and by the tests.
 */

// ---------- small helpers ----------
function parseCSV(text) {
  // One row to a line. Quotes are honoured where they open a field; a stray or unclosed
  // quote spoils its own line only, never the rest of the file.
  const lines = String(text).replace(/^\uFEFF/, '').split(/\r\n|\n|\r/);
  const parseLine = (line, plain) => {
    const row = []; let cur = '', q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (q) { if (ch === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
      else if (ch === '"' && !plain && cur.trim() === '') { q = true; cur = ''; }
      else if (ch === ',') { row.push(cur); cur = ''; }
      else if (ch !== '"' || !plain) cur += ch;
    }
    row.push(cur);
    return { row, open: q };
  };
  const rows = [];
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trim() === '') continue;
    let r = parseLine(lines[i]);
    if (r.open) {
      // a quoted field may run over a line break: accept that only if it closes soon and gives the right number of columns
      let joined = lines[i], ok = false;
      for (let k = 1; k <= 3 && i + k < lines.length; k++) {
        joined += '\n' + lines[i + k];
        const r2 = parseLine(joined);
        if (!r2.open) { if (rows.length && r2.row.length === rows[0].length) { r = r2; i += k; ok = true; } break; }
      }
      if (!ok) r = parseLine(lines[i], true);
    }
    rows.push(r.row);
  }
  if (!rows.length) return [];
  const head = rows[0].map(h => h.trim().toLowerCase());
  return rows.slice(1).map(r => { const o = {}; head.forEach((h, i) => { o[h] = (r[i] === undefined ? '' : r[i]).trim(); }); return o; });
}
function toCents(s) {
  s = String(s == null ? '' : s).replace(/[$,\s]/g, '');
  if (!s) return 0;
  let neg = false;
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  if (s[0] === '-') { neg = !neg; s = s.slice(1); } else if (s[0] === '+') s = s.slice(1);
  const m = s.match(/^(\d*)(?:\.(\d*))?$/);
  if (!m) { const f = Math.round(parseFloat(s) * 100); return isNaN(f) ? 0 : (neg ? -f : f); }
  const v = parseInt(m[1] || '0', 10) * 100 + parseInt(((m[2] || '') + '00').slice(0, 2), 10);
  return neg ? -v : v;
}
function money(c) {
  const neg = c < 0; c = Math.abs(c);
  const s = Math.floor(c / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '.' + String(c % 100).padStart(2, '0');
  return (neg ? '-$' : '$') + s;
}
function dayNum(s) { const m = String(s).match(/^(\d{4})-(\d\d)-(\d\d)/); return m ? Math.round(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000) : 0; }
function dayStr(n) { return new Date(n * 86400000).toISOString().slice(0, 10); }
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function niceDate(s) { const m = String(s).match(/^(\d{4})-(\d\d)-(\d\d)/); return m && MONTHS[+m[2] - 1] ? `${+m[3]} ${MONTHS[+m[2] - 1].slice(0, 3)}` : String(s); }
function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
function sum(a, f) { let s = 0; for (const x of a) s += f ? f(x) : x; return s; }

// ---------- names ----------
function tokens(name) {
  return String(name).toUpperCase().replace(/['’`]/g, '').replace(/[^A-Z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
}
function isSubseq(a, b) { let i = 0; for (let j = 0; j < b.length && i < a.length; j++) if (a[i] === b[j]) i++; return i === a.length; }
function tokSim(a, b) { // a: bank token (often cut short), b: books token
  if (a === b) return 1;
  if (a.length === 1) return b[0] === a ? 0.4 : 0;
  if (b.startsWith(a)) return a.length >= 3 ? 0.9 : 0.6;
  if (a.startsWith(b) && b.length >= 4) return 0.8;
  if (a[0] === b[0] && a.length >= 2 && b.length > a.length && isSubseq(a, b)) return a.length >= 3 ? 0.7 : 0.4;
  return 0;
}
const NOISE = new Set(['THE', 'OF', 'AND', 'DR', 'MR', 'MRS', 'MS', 'AP', 'LLC', 'LTD', 'INC', 'INTL']);
function nameSim(bankName, bookName) {
  const A = tokens(bankName).filter(t => !NOISE.has(t)), B = tokens(bookName).filter(t => !NOISE.has(t));
  if (!A.length || !B.length) return 0;
  const used = new Set(); let total = 0, strong = 0;
  for (const a of A) {
    let best = 0, bi = -1;
    B.forEach((b, i) => { if (used.has(i)) return; const s = tokSim(a, b); if (s > best) { best = s; bi = i; } });
    if (bi >= 0) { used.add(bi); total += best; if (best >= 0.7 && a.length >= 3) strong++; }
  }
  if (!strong) return 0;
  return total / A.length;
}

// ---------- reading the bank's text ----------
function readBankText(text, amount) {
  const t = String(text).toUpperCase().replace(/\s+/g, ' ').trim();
  let m;
  if ((m = t.match(/^CHE(?:CK|QUE) #?(\d+)$/))) return { type: 'check', no: m[1] };
  if ((m = t.match(/^DEPOSIT (\d+) CHE(?:CK|QUE)S?$/))) return { type: 'deposit', n: +m[1] };
  if ((m = t.match(/^(.*?) ?PAYOUT (\d\d)\/(\d\d)$/))) return { type: 'card', mm: +m[2], dd: +m[3], name: m[1] };
  if ((m = t.match(/^WAGES(?: (\d+) PAYMENTS?)?$/))) return { type: 'wages', n: m[1] ? +m[1] : null };
  if (/^(ACCOUNT|BANK|SERVICE) (CHARGE|FEE)S?$/.test(t)) return { type: 'charge' };
  if (/^INTEREST\b/.test(t)) return { type: 'interest' };
  if ((m = t.match(/^TRANSFER (.+?) \.\.(\d+)$/))) return { type: 'transfer', name: m[1], acct: m[2] };
  if ((m = t.match(/^TRANSFER (.+)$/))) return { type: 'transfer', name: m[1], acct: null };
  if ((m = t.match(/^STANDING ORDER (.+)$/))) return { type: 'standing', name: m[1] };
  if ((m = t.match(/^DIRECT DEBIT (.+)$/))) return { type: 'debit', name: m[1] };
  if ((m = t.match(/^REFUND (.+)$/))) return { type: 'refund', name: m[1] };
  // a customer paying in
  let rest = t, intl = false, part = null, refs = [], count = null;
  if ((m = rest.match(/^INTL (.+)$/))) { intl = true; rest = m[1]; }
  if ((m = rest.match(/^(.+?) PART (\d+)$/))) { part = +m[2]; rest = m[1]; }
  if ((m = rest.match(/^(.+?) (\d+) INVOICES?$/))) { count = +m[2]; rest = m[1]; }
  else if ((m = rest.match(/^(.+?) INV(?:OICE)?S? ?((?:\d+)(?:\/\d+)*)$/))) { refs = m[2].split('/'); rest = m[1]; }
  else if ((m = rest.match(/^(.+?) ((?:\d{3,})(?:\/\d{3,})*)$/))) { refs = m[2].split('/'); rest = m[1]; }
  return { type: amount >= 0 ? 'customer' : 'payee', name: rest, intl, part, refs, count };
}
function invNo(reference) { const m = String(reference).toUpperCase().match(/INV(?:OICE)?\.? ?#?(\d+)/); return m ? m[1] : null; }
function checkNo(reference) { const m = String(reference).toUpperCase().match(/CHE(?:CK|QUE)\.? ?#?(\d+)/); return m ? m[1] : null; }

// ---------- subset sums ----------
// items: [{c: positive cents, ...}] ; returns up to `limit` index-sets whose amounts add to target
function subsets(items, target, opt) {
  opt = opt || {};
  const kMin = opt.kMin || 1, kMax = Math.min(opt.kMax || 6, items.length), limit = opt.limit || 6;
  const idx = items.map((_, i) => i).sort((a, b) => items[b].c - items[a].c);
  const vals = idx.map(i => items[i].c);
  const suffix = new Array(vals.length + 1).fill(0);
  for (let i = vals.length - 1; i >= 0; i--) suffix[i] = suffix[i + 1] + vals[i];
  const out = [], pick = [];
  let steps = 0;
  (function go(i, left) {
    if (out.length >= limit || ++steps > 400000) return;
    if (left === 0 && pick.length >= kMin) { out.push(pick.map(p => idx[p])); return; }
    if (i >= vals.length || pick.length >= kMax || left < 0) return;
    if (suffix[i] < left) return;
    // the largest (kMax - pick.length) remaining values must reach `left`
    let reach = 0; for (let j = i; j < vals.length && j < i + (kMax - pick.length); j++) reach += vals[j];
    if (reach < left) return;
    pick.push(i); go(i + 1, left - vals[i]); pick.pop();
    go(i + 1, left);
  })(0, target);
  // cut short: nothing can be said about "the only set that adds up", so say nothing
  if (steps > 400000) { const none = []; none.truncated = true; return none; }
  return out;
}

// ---------- how two amounts might be the same number typed badly ----------
function typoKind(a, b) { // cents, both taken as positive
  a = Math.abs(a); b = Math.abs(b);
  if (a === b) return null;
  const sa = String(a), sb = String(b);
  if (sa.length === sb.length) {
    const diffs = []; for (let i = 0; i < sa.length; i++) if (sa[i] !== sb[i]) diffs.push(i);
    if (diffs.length === 2 && sa[diffs[0]] === sb[diffs[1]] && sa[diffs[1]] === sb[diffs[0]]) return diffs[1] - diffs[0] === 1 ? 'two digits swapped' : 'two digits swapped';
    if (diffs.length === 1) return 'one digit different';
  }
  if (a === b * 10 || b === a * 10 || a === b * 100 || b === a * 100) return 'the decimal point slipped';
  const ta = sa.replace(/0+$/, ''), tb = sb.replace(/0+$/, '');
  if (ta === tb) return 'the decimal point slipped';
  if (Math.abs(sa.length - sb.length) === 1) { // a digit dropped or doubled
    const long = sa.length > sb.length ? sa : sb, short = sa.length > sb.length ? sb : sa;
    for (let i = 0; i < long.length; i++) if (long.slice(0, i) + long.slice(i + 1) === short) return 'a digit dropped';
  }
  return null;
}

// =====================================================================
function reconcile(bankCsv, booksCsv) {
  const bank = (typeof bankCsv === 'string' ? parseCSV(bankCsv) : bankCsv).map((r, i) => {
    const c = toCents(r.amount);
    return { id: r.line || r.id || ('B' + (i + 1)), date: r.date || '', day: dayNum(r.date), text: r.text || '', c, bal: r.balance === undefined || r.balance === '' ? null : toCents(r.balance), seq: i, p: readBankText(r.text || '', c) };
  });
  const books = (typeof booksCsv === 'string' ? parseCSV(booksCsv) : booksCsv).map((r, i) => {
    return { id: r.entry || r.id || ('E' + (i + 1)), date: r.date || '', day: dayNum(r.date), kind: (r.kind || '').toLowerCase(), who: r.who || '', ref: r.reference || '', c: toCents(r.amount), by: r.entered_by || '', note: r.note || '', seq: i };
  });
  for (const list of [bank, books]) { // rows that repeat an id are the same line listed twice: keep the first
    const seen = new Set();
    for (let i = 0; i < list.length; i++) { if (seen.has(list[i].id)) { list.splice(i, 1); i--; } else seen.add(list[i].id); }
  }
  const B = new Map(bank.map(b => [b.id, b])), E = new Map(books.map(e => [e.id, e]));
  const usedB = new Set(), usedE = new Set();
  const groups = [];
  const openWhy = new Map(); // id -> {why, tag}
  const hints = []; // suggestions for open lines

  function addGroup(bs, es, rule, conf, why, extra) {
    bs = bs.slice().sort((x, y) => x.seq - y.seq); es = es.slice().sort((x, y) => x.seq - y.seq);
    bs = bs.filter((x, i) => bs.indexOf(x) === i); es = es.filter((x, i) => es.indexOf(x) === i);
    if (!bs.length || !es.length || bs.some(b => usedB.has(b.id)) || es.some(e => usedE.has(e.id))) return null; // never use a line twice
    for (const b of bs) usedB.add(b.id);
    for (const e of es) usedE.add(e.id);
    const diff = sum(bs, x => x.c) - sum(es, x => x.c);
    const g = Object.assign({ bank: bs.map(x => x.id), books: es.map(x => x.id), difference_cents: diff, rule, conf, why }, extra || {});
    groups.push(g);
    return g;
  }
  // one pass tripping on something odd must not lose what the others matched
  const tripped = [];
  const guard = (fn, ...args) => { try { return fn(...args); } catch (err) { tripped.push(String(err && err.message)); return null; } };
  const freeB = b => !usedB.has(b.id), freeE = e => !usedE.has(e.id);
  const who = e => e.who;

  // ---------- who is who ----------
  const bookNames = [...new Set(books.map(e => e.who).filter(Boolean))];
  const invEntries = books.filter(e => e.kind === 'invoice paid');
  const byInv = new Map();
  for (const e of invEntries) { const n = invNo(e.ref); if (n) { if (!byInv.has(n)) byInv.set(n, []); byInv.get(n).push(e); } }
  const custNames = [...new Set(invEntries.map(e => e.who))];
  const alias = new Map(); // bank name -> {who, how}
  {
    const bankCust = new Map();
    for (const b of bank) if (b.p.type === 'customer' || b.p.type === 'refund') { if (!bankCust.has(b.p.name)) bankCust.set(b.p.name, []); bankCust.get(b.p.name).push(b); }
    const pending = [];
    for (const [name, lines] of bankCust) {
      const votes = new Map();
      for (const b of lines) for (const r of (b.p.refs || [])) for (const e of (byInv.get(r) || [])) votes.set(e.who, (votes.get(e.who) || 0) + 1);
      let best = null, bestScore = 0, second = 0;
      for (const w of custNames) {
        const s = nameSim(name, w) * 3 + (votes.get(w) || 0);
        if (s > bestScore) { second = bestScore; bestScore = s; best = w; } else if (s > second) second = s;
      }
      const sim = best ? nameSim(name, best) : 0, v = best ? (votes.get(best) || 0) : 0;
      if (best && (sim >= 0.5 || v >= 2 || (v >= 1 && second === 0)) && bestScore > second * 1.5) {
        alias.set(name, { who: best, how: sim >= 0.5 ? 'name' : 'invoice numbers', votes: v, sim });
      } else pending.push(name);
    }
    // names that share nothing with the books: learn them from amounts that keep coinciding
    for (const name of pending) {
      const taken = new Set([...alias.values()].map(a => a.who));
      const lines = bankCust.get(name);
      let best = null, bestN = 0, second = 0;
      for (const w of custNames) {
        if (taken.has(w)) continue;
        const es = invEntries.filter(e => e.who === w);
        let n = 0;
        for (const b of lines) {
          const near = es.filter(e => b.day - e.day >= -3 && b.day - e.day <= 21);
          if (near.some(e => e.c === b.c)) n++;
          else if (b.c > 0 && near.length >= 2 && near.length <= 24) {
            // one payment for several of their invoices, to the cent
            const k = b.p.count || 0;
            const alt = subsets(near.filter(e => e.c < b.c).map(e => ({ c: e.c })), b.c, { kMin: k || 2, kMax: k || 4, limit: 1 });
            if (alt.length || alt.truncated) n++;
          }
        }
        if (n > bestN) { second = bestN; bestN = n; best = w; } else if (n > second) second = n;
      }
      // twice is a pattern; once is enough only when no other unclaimed customer fits at all
      if (best && ((bestN >= 2 && bestN >= second * 2) || (bestN === 1 && second === 0))) alias.set(name, { who: best, how: 'amounts', votes: bestN, sim: 0 });
    }
  }
  const custOf = b => (alias.get(b.p.name) || {}).who || null;
  function matchName(name, kindFilter) {
    let best = null, bs = 0;
    for (const w of bookNames) {
      if (kindFilter && !books.some(e => e.who === w && kindFilter(e))) continue;
      const s = nameSim(name, w); if (s > bs) { bs = s; best = w; }
    }
    return bs >= 0.5 ? best : null;
  }
  const lag = (b, e) => b.day - e.day;
  const lagWords = (b, e) => { const d = lag(b, e); return d === 0 ? 'same day' : d > 0 ? plural(d, 'day') + ' later at the bank' : plural(-d, 'day') + ' before it was written down'; };

  // ---------- 1. checks we wrote ----------
  const checkEntries = new Map();
  for (const e of books) { const n = checkNo(e.ref); if (n) { if (!checkEntries.has(n)) checkEntries.set(n, []); checkEntries.get(n).push(e); } }
  const bookCheckNos = [...checkEntries.keys()].map(Number);
  const firstBookCheck = bookCheckNos.length ? Math.min(...bookCheckNos) : null;
  for (const b of bank) {
    if (b.p.type !== 'check') continue;
    const cands = (checkEntries.get(b.p.no) || []).filter(freeE);
    if (cands.length) {
      const e = cands.find(x => x.c === b.c) || cands[0];
      if (e.c === b.c) addGroup([b], [e], 'check', 'sure', `Check ${b.p.no} to ${e.who}: same number, same amount. Written ${niceDate(e.date)}, cashed ${niceDate(b.date)}.`);
      else {
        const tk = typoKind(b.c, e.c);
        addGroup([b], [e], 'check-amount', tk ? 'likely' : 'unsure', `Check ${b.p.no} to ${e.who} went through the bank for ${money(-b.c)}, the books say ${money(-e.c)}${tk ? ' (' + tk + ')' : ''}. The bank's figure is what was paid; the entry was typed wrong.`, { issue: 'typed wrong' });
      }
    } else if (firstBookCheck !== null && +b.p.no < firstBookCheck) {
      openWhy.set(b.id, { tag: 'last-year', why: `Check ${b.p.no} was written last December and cashed on ${niceDate(b.date)}. It belongs to last year's books (one of the checks the books already took off the opening balance).` });
    } else {
      openWhy.set(b.id, { tag: 'missing', why: `Check ${b.p.no} for ${money(-b.c)} was cashed, but no entry in the books has that check number.` });
    }
  }

  // ---------- 2. the regular things: rent, electricity, wages ----------
  function monthly(typeTest, kindTest, label) {
    const bl = bank.filter(b => typeTest(b) && freeB(b));
    for (const b of bl) {
      let best = null, bd = 1e9;
      for (const e of books) {
        if (!freeE(e) || !kindTest(e, b)) continue;
        const d = Math.abs(lag(b, e) - 2);
        if (lag(b, e) < -6 || lag(b, e) > 20) continue;
        const score = d + (e.c === b.c ? 0 : 15);
        if (score < bd) { bd = score; best = e; }
      }
      if (!best) continue;
      if (best.c === b.c) addGroup([b], [best], label, 'sure', `${cap(label)} for ${monthName(best)}: ${best.who}, same amount, ${lagWords(b, best)}.`);
      else {
        const tk = typoKind(b.c, best.c);
        addGroup([b], [best], label + '-amount', 'likely', `${cap(label)} for ${monthName(best)} (${best.who}): the bank took ${money(-b.c)}, the books say ${money(-best.c)}${tk ? ' (' + tk + ')' : ''}.`, { issue: 'amount differs' });
      }
    }
  }
  function cap(s) { s = String(s == null ? '' : s); return s ? s[0].toUpperCase() + s.slice(1) : s; }
  function monthName(e) { const m = e.ref.match(/(\d{4})-(\d\d)/) || e.date.match(/(\d{4})-(\d\d)/); return (m && MONTHS[+m[2] - 1]) || e.date; }
  monthly(b => b.p.type === 'standing', (e, b) => (e.kind === 'rent' || nameSim(b.p.name, e.who) >= 0.5) && e.c < 0 && !checkNo(e.ref) && (e.kind === 'rent' ? nameSim(b.p.name, e.who) >= 0.3 || true : true), 'rent');
  monthly(b => b.p.type === 'debit', (e, b) => e.c < 0 && !checkNo(e.ref) && nameSim(b.p.name, e.who) >= 0.5, 'direct debit');
  monthly(b => b.p.type === 'wages', (e) => e.kind === 'wages', 'wages');

  // ---------- 3. refunds to customers ----------
  for (const b of bank) {
    if (b.p.type !== 'refund' || !freeB(b)) continue;
    const w = custOf(b) || matchName(b.p.name);
    const cands = books.filter(e => freeE(e) && e.kind === 'refund' && (!w || e.who === w) && lag(b, e) >= -5 && lag(b, e) <= 21);
    const e = cands.find(x => x.c === b.c) || (cands.length === 1 ? cands[0] : null);
    if (!e) continue;
    if (e.c === b.c) addGroup([b], [e], 'refund', 'sure', `Refund to ${e.who} (${e.ref}): same customer, same amount, ${lagWords(b, e)}.`);
    else addGroup([b], [e], 'refund-amount', 'likely', `Refund to ${e.who} (${e.ref}): the bank sent ${money(-b.c)}, the books say ${money(-e.c)}.`, { issue: 'amount differs' });
  }

  // ---------- 4. card takings, week by week ----------
  const cardLines = bank.filter(b => b.p.type === 'card');
  const cardEntries = books.filter(e => e.kind === 'card sales' || e.kind === 'card refund');
  const cardWeeks = [];
  {
    const years = bank.map(b => +b.date.slice(0, 4));
    for (const b of cardLines) {
      const y = +b.date.slice(0, 4);
      let start = dayNum(`${y}-${String(b.p.mm).padStart(2, '0')}-${String(b.p.dd).padStart(2, '0')}`);
      if (start > b.day) start = dayNum(`${y - 1}-${String(b.p.mm).padStart(2, '0')}-${String(b.p.dd).padStart(2, '0')}`);
      cardWeeks.push({ b, start, es: cardEntries.filter(e => e.day >= start && e.day < start + 7) });
    }
    // learn the fee: rate on the net takings + a fixed amount per entry
    let model = { rate: 0.019, per: 30, hits: -1 };
    for (let per = 0; per <= 60; per += 5) {
      const tally = new Map();
      for (const w of cardWeeks) {
        const s = sum(w.es, e => e.c); if (s <= 0) continue;
        const r = Math.round((s - w.b.c - per * w.es.length) / s * 2000) / 2000;
        tally.set(r, (tally.get(r) || 0) + 1);
      }
      for (const [rate] of tally) {
        if (rate < 0 || rate > 0.08) continue;
        let hits = 0;
        for (const w of cardWeeks) { const s = sum(w.es, e => e.c); if (Math.abs(s - Math.round(s * rate) - per * w.es.length - w.b.c) <= 1) hits++; }
        if (hits > model.hits) model = { rate, per, hits };
      }
    }
    const feeFor = es => Math.round(sum(es, e => e.c) * model.rate) + model.per * es.length;
    const pct = (model.rate * 100).toFixed(2).replace(/0$/, '').replace(/\.$/, '');
    const feeWords = `${pct}%${model.per ? ' plus ' + money(model.per) + ' a line' : ''}`;
    for (const w of cardWeeks) {
      const b = w.b; let es = w.es.filter(freeE);
      const range = `${niceDate(dayStr(w.start))} to ${niceDate(dayStr(w.start + 5))}`;
      if (!es.length) {
        const firstBook = books.length ? Math.min(...books.map(e => e.day)) : 0;
        if (w.start + 5 < firstBook) openWhy.set(b.id, { tag: 'last-year', why: `Card payout for the week of ${range}. Those takings were written down in last year's books, so this belongs to last year.` });
        else openWhy.set(b.id, { tag: 'missing', why: `Card payout for the week of ${range}, but the books have no card takings in that week.` });
        continue;
      }
      let s = sum(es, e => e.c), resid = s - feeFor(es) - b.c;
      const n = es.filter(e => e.kind === 'card sales').length, nr = es.length - n;
      const base = `Card takings ${range}: ${plural(n, 'day')}${nr ? ' and ' + plural(nr, 'refund') : ''} come to ${money(s)}`;
      if (Math.abs(resid) <= 1) {
        addGroup([b], es, 'card', 'sure', `${base}; the card company kept its fee of ${money(s - b.c)} (${feeWords}) and paid ${money(b.c)}.`, { fee: s - b.c });
        continue;
      }
      // something in the week is off. Is one line entered twice?
      let fixed = false;
      for (const e of es) {
        const rest = es.filter(x => x !== e);
        if (Math.abs(sum(rest, x => x.c) - feeFor(rest) - b.c) <= 1) {
          const twin = rest.find(x => x.c === e.c && x.kind === e.kind);
          const s2 = sum(rest, x => x.c);
          // keep the earlier of twins in the match
          const drop = twin && twin.seq > e.seq ? twin : e;
          const keep = es.filter(x => x !== drop);
          addGroup([b], keep, 'card', twin ? 'likely' : 'unsure', `Card takings ${range} come to ${money(s2)} once ${drop.id} is left out; the card company kept ${money(s2 - b.c)} (${feeWords}) and paid ${money(b.c)}.`, { fee: s2 - b.c });
          openWhy.set(drop.id, twin ? { tag: 'twice', why: `Entered twice: the same card ${drop.kind === 'card refund' ? 'refund' : 'takings'} of ${money(Math.abs(drop.c))} is also in the books as ${(drop === e ? twin : e).id}, and the payout for that week only fits with one of them.` }
            : { tag: 'not-in-bank', why: `The card company's payout for the week of ${range} only fits if this line is left out. It never reached the bank through the card company.` });
          fixed = true; break;
        }
      }
      if (fixed) continue;
      // one line typed wrong?
      let culprit = null;
      for (const e of es) {
        // what would this line have to be for the week to fit exactly?
        const others = es.filter(x => x !== e);
        const need = Math.round((b.c + model.per * es.length - sum(others, x => x.c) * (1 - model.rate)) / (1 - model.rate));
        for (let v = need - 2; v <= need + 2; v++) {
          const trial = sum(others, x => x.c) + v;
          if (Math.abs(trial - Math.round(trial * model.rate) - model.per * es.length - b.c) <= 0 && typoKind(v, e.c) && Math.sign(v) === Math.sign(e.c)) { culprit = { e, v, kind: typoKind(v, e.c) }; break; }
        }
        if (culprit) break;
      }
      const fee = feeFor(es);
      if (culprit) {
        addGroup([b], es, 'card-typed', 'likely', `${base} in the books, but the payout of ${money(b.c)} fits only if ${culprit.e.id} (${niceDate(culprit.e.date)}) was really ${money(culprit.v)}, not ${money(culprit.e.c)} (${culprit.kind}). The rest of the difference is the card company's fee.`, { issue: 'typed wrong', fee: fee });
      } else {
        const missingDays = [];
        for (let d = w.start; d < w.start + 6; d++) if (!es.some(e => e.day === d && e.kind === 'card sales')) missingDays.push(niceDate(dayStr(d)));
        addGroup([b], es, 'card-off', 'unsure', `${base}; the usual fee (${feeWords}) would be ${money(fee)}, which should have paid ${money(s - fee)}, but the bank got ${money(b.c)}. ${money(Math.abs(resid))} ${resid > 0 ? 'less' : 'more'} than the books explain${resid < 0 && missingDays.length ? ' (no takings written down for ' + missingDays.join(', ') + ')' : ''}.`, { issue: 'does not add up', fee });
      }
    }
    // card takings with no payout yet
    const lastBankDay = bank.length ? Math.max(...bank.map(b => b.day)) : 0;
    for (const e of cardEntries) {
      if (!freeE(e) || openWhy.has(e.id)) continue;
      const dow = (new Date(e.day * 86400000).getUTCDay() + 6) % 7; const ws = e.day - dow;
      if (ws + 7 + 1 > lastBankDay - 0 || ws + 8 > lastBankDay) openWhy.set(e.id, { tag: 'next-year', why: `Card ${e.kind === 'card refund' ? 'refund' : 'takings'} from the last days of the year. The card company pays the week of ${niceDate(dayStr(ws))} the week after, so this money arrives after the statement ends.` });
      else openWhy.set(e.id, { tag: 'not-in-bank', why: `Card ${e.kind === 'card refund' ? 'refund' : 'takings'} for ${niceDate(e.date)}, but the bank shows no card payout for the week of ${niceDate(dayStr(ws))}.` });
    }
    reconcile._cardModel = model;
  }

  // ---------- 5. money going out by transfer: bills and expenses ----------
  const acctSeen = new Map(); // acct -> Map(name -> count)
  for (const b of bank) if (b.p.type === 'transfer' && b.p.acct) { if (!acctSeen.has(b.p.acct)) acctSeen.set(b.p.acct, new Map()); const m = acctSeen.get(b.p.acct); m.set(b.p.name, (m.get(b.p.name) || 0) + 1); }
  const outNames = new Map(); // bank payee name -> books who
  for (const b of bank) if ((b.p.type === 'transfer' || b.p.type === 'payee') && !outNames.has(b.p.name)) outNames.set(b.p.name, matchName(b.p.name, e => e.c < 0));
  for (const [name, w0] of outNames) {
    if (w0) continue;
    const taken = new Set(outNames.values());
    const lines = bank.filter(b => (b.p.type === 'transfer' || b.p.type === 'payee') && b.p.name === name);
    let best = null, bestN = 0, second = 0;
    for (const w of new Set(books.filter(e => e.c < 0 && (e.kind === 'bill paid' || e.kind === 'expenses')).map(e => e.who))) {
      if (taken.has(w)) continue;
      const es = books.filter(e => e.who === w && e.c < 0);
      let n = 0; for (const b of lines) if (es.some(e => e.c === b.c && b.day - e.day >= -3 && b.day - e.day <= 30)) n++;
      if (n > bestN) { second = bestN; bestN = n; best = w; } else if (n > second) second = n;
    }
    if (best && bestN >= 2 && bestN >= second * 2) outNames.set(name, best);
  }
  const outEntry = e => e.c < 0 && (e.kind === 'bill paid' || e.kind === 'expenses') && !checkNo(e.ref);
  const outgoing = bank.filter(b => (b.p.type === 'transfer' || b.p.type === 'payee'));
  // exact, one to one, nearest date first
  function outPass(test, fn) { for (const b of outgoing) { if (!freeB(b)) continue; const w = outNames.get(b.p.name); if (!w) continue; const es = books.filter(e => freeE(e) && outEntry(e) && e.who === w && test(b, e)); fn(b, es, w); } }
  const describeOut = (e) => e.kind === 'expenses' ? `${e.who}'s expenses${e.note ? ' (' + e.note + ')' : ''}` : `${e.who} bill ${e.ref}`;
  outPass((b, e) => e.c === b.c && lag(b, e) >= -3 && lag(b, e) <= 30, (b, es) => {
    if (!es.length) return;
    es.sort((x, y) => Math.abs(lag(b, x) - 3) - Math.abs(lag(b, y) - 3));
    let e = es[0];
    if (es.length > 1) {
      const sibs = outgoing.filter(x => freeB(x) && x.p.name === b.p.name && x.c === b.c && es.some(y => lag(x, y) >= -3 && lag(x, y) <= 30));
      const distinct = es.filter((y, i) => !es.some((z, j) => j < i && z.ref === y.ref)).sort((x, y) => x.seq - y.seq);
      if (sibs.length > 1 && distinct.length > 1) e = distinct[Math.min(sibs.indexOf(b), distinct.length - 1)];
    }
    addGroup([b], [e], e.kind === 'expenses' ? 'expenses' : 'bill', 'sure', `${cap(describeOut(e))}: same payee, same amount, ${lagWords(b, e)}.`);
  });
  // one transfer for several bills
  outPass((b, e) => lag(b, e) >= -3 && lag(b, e) <= 30, (b, es, w) => {
    if (es.length < 2) return;
    const items = es.map(e => ({ c: -e.c, e }));
    const sols = subsets(items, -b.c, { kMin: 2, kMax: 6, limit: 3 });
    if (!sols.length) return;
    const pick = sols[0].map(i => items[i].e);
    addGroup([b], pick, 'bills-together', sols.length === 1 ? 'sure' : 'likely', (pick.every(e => e.kind === 'expenses') ? `One transfer to ${w} pays back ${plural(pick.length, 'expenses claim')} at once (${pick.map(e => e.note || e.id).join(', ')}); together they come to exactly ${money(-b.c)}.` : `One transfer to ${w} pays ${plural(pick.length, 'bill')} at once (${pick.map(e => e.ref || e.note || e.id).join(', ')}); together they come to exactly ${money(-b.c)}.`) + (sols.length > 1 ? ' Another combination also fits, so check the bill numbers.' : ''));
  });
  // a bill paid in pieces: several transfers for one entry
  for (const e of books) {
    if (!freeE(e) || !outEntry(e)) continue;
    const bl = outgoing.filter(b => freeB(b) && outNames.get(b.p.name) === e.who && lag(b, e) >= -3 && lag(b, e) <= 75 && -b.c < -e.c);
    if (bl.length < 2) continue;
    const items = bl.map(b => ({ c: -b.c, b }));
    const sols = subsets(items, -e.c, { kMin: 2, kMax: 4, limit: 3 });
    if (!sols.length) continue;
    const pick = sols[0].map(i => items[i].b);
    addGroup(pick, [e], 'bill-in-parts', sols.length === 1 ? 'sure' : 'likely', `${cap(describeOut(e))} for ${money(-e.c)} was paid in ${pick.length} pieces (${pick.map(b => money(-b.c)).join(' + ')}); together they are the whole bill.`);
  }

  // ---------- 6. customers paying in ----------
  const custLines = bank.filter(b => b.p.type === 'customer');
  const openInv = w => invEntries.filter(e => freeE(e) && (!w || e.who === w));
  const invLabel = e => e.ref || e.id;
  const WIN_BEFORE = -4, WIN_AFTER = 24; // bank day minus books day
  const inWin = (b, e) => lag(b, e) >= WIN_BEFORE && lag(b, e) <= WIN_AFTER;
  const partial = new Map(); // entry id -> {e, bs: []}
  const paidFrom = (b, w) => (alias.get(b.p.name) && alias.get(b.p.name).how !== 'name') ? ` (${w} pays from "${b.p.name}")` : '';

  // 6a. the bank line names its invoices
  for (const b of custLines) {
    if (!freeB(b) || !b.p.refs.length) continue;
    const w = custOf(b);
    const es = [];
    let allFound = true;
    for (const r of b.p.refs) {
      let c = (byInv.get(r) || []).filter(e => freeE(e) && !es.includes(e));
      if (w && c.some(e => e.who === w)) c = c.filter(e => e.who === w);
      if (!c.length) { allFound = false; continue; }
      c.sort((x, y) => Math.abs(lag(b, x) - 3) - Math.abs(lag(b, y) - 3));
      es.push(c[0]);
    }
    if (!es.length) continue;
    const s = sum(es, e => e.c);
    if (allFound && s === b.c) {
      const w2 = es[0].who;
      addGroup([b], es, es.length > 1 ? 'invoices-named' : 'invoice-named', 'sure', es.length > 1
        ? `${w2} paid ${es.length} invoices in one go: the bank line names ${es.map(invLabel).join(', ')} and they add up to exactly ${money(b.c)}${paidFrom(b, w2)}.`
        : `${w2}, ${invLabel(es[0])}: the bank line carries the invoice number and the amount is the same${paidFrom(b, w2)}.`);
    } else if (allFound && es.length === 1 && b.c < es[0].c && !b.p.intl) {
      const e = es[0];
      if (!partial.has(e.id)) partial.set(e.id, { e, bs: [] });
      partial.get(e.id).bs.push(b);
    }
  }
  // 6b. parts: gather every bank line that pays toward the same invoice
  function closeParts(final) {
    const extra = new Map(); // entry id -> further parts that do not name the invoice
    if (final) {
      const open = [...partial.values()].filter(q => freeE(q.e) && q.bs.some(freeB)).map(q => {
        const bs = q.bs.filter(freeB), paid = sum(bs, b => b.c);
        return { e: q.e, bs, need: q.e.c - paid, slip: bs.length === 1 && typoKind(paid, q.e.c) };
      }).filter(o => o.need > 0 && !o.slip);
      const cands = custLines.filter(b => freeB(b) && !b.p.refs.length && !b.p.count && !repeatsMatched(b));
      let moved = true; const taken = new Set();
      while (moved) {
        moved = false;
        for (const b of cands) {
          if (taken.has(b.id)) continue;
          // it must come a while after the last part, be smaller than what is still owed, and say PART or be about the size of a part already paid
          const claim = open.filter(o => custOf(b) === o.e.who && b.c < o.need && lag(b, o.e) <= 150 && b.day >= Math.max(...o.bs.map(x => x.day)) + 10
            && (b.p.part || o.bs.some(x => b.c >= x.c * 0.4 && b.c <= x.c * 1.6)));
          if (claim.length !== 1) continue;
          claim[0].bs.push(b); claim[0].need -= b.c; taken.add(b.id); moved = true;
          if (!extra.has(claim[0].e.id)) extra.set(claim[0].e.id, []);
          extra.get(claim[0].e.id).push(b);
        }
      }
    }
    for (const [id, p] of partial) {
      const e = p.e; if (!freeE(e)) continue;
      const bs = p.bs.filter(freeB); if (!bs.length) continue;
      const need = e.c - sum(bs, b => b.c);
      const w = e.who;
      const pool = custLines.filter(b => freeB(b) && !bs.includes(b) && custOf(b) === w && (!b.p.refs.length) && !b.p.count && lag(b, e) >= WIN_BEFORE && lag(b, e) <= 150);
      if (need === 0) {
        addGroup(bs, [e], 'invoice-in-parts', 'sure', `${w} paid ${invLabel(e)} (${money(e.c)}) in ${bs.length} parts: ${bs.map(b => money(b.c) + ' on ' + niceDate(b.date)).join(', ')}. Each bank line names the invoice and together they are the whole of it.`);
        continue;
      }
      if (need > 0) {
        const items = pool.filter(b => b.c <= need).map(b => ({ c: b.c, b }));
        const sols = subsets(items, need, { kMin: 1, kMax: 3, limit: 3 });
        if (sols.length) {
          sols.sort((x, y) => x.length - y.length);
          const extra = sols[0].map(i => items[i].b);
          const all = bs.concat(extra).sort((x, y) => x.seq - y.seq);
          addGroup(all, [e], 'invoice-in-parts', sols.length === 1 ? 'sure' : 'likely', `${w} paid ${invLabel(e)} (${money(e.c)}) in ${all.length} parts: ${all.map(b => money(b.c) + ' on ' + niceDate(b.date)).join(', ')}. ${extra.length === 1 ? 'The last part does' : 'Some parts do'} not name the invoice, but the parts add up to it to the cent.`);
          continue;
        }
      }
      if (final) {
        const slip = bs.length === 1 ? typoKind(sum(bs, b => b.c), e.c) : null;
        for (const b of (extra.get(e.id) || [])) if (freeB(b)) bs.push(b);
        bs.sort((x, y) => x.seq - y.seq);
        const paid = sum(bs, b => b.c);
        const tk = slip;
        if (tk) addGroup(bs, [e], 'invoice-typed', 'likely', `${w}, ${invLabel(e)}: the bank received ${money(paid)}, the books say ${money(e.c)} (${tk}). Same invoice number on both sides, so the entry was typed wrong.`, { issue: 'typed wrong' });
        else if (paid > e.c || typoKind(paid, e.c)) addGroup(bs, [e], 'invoice-typed', typoKind(paid, e.c) ? 'likely' : 'unsure', `${w} paid ${money(paid)} against ${invLabel(e)} in ${plural(bs.length, 'part')} (${bs.map(b => money(b.c) + ' on ' + niceDate(b.date)).join(', ')}), but the books say ${money(e.c)}${typoKind(paid, e.c) ? ' (' + typoKind(paid, e.c) + ')' : ''}. The bank lines name the invoice, so the entry was typed wrong.`, { issue: 'typed wrong' });
        else addGroup(bs, [e], 'invoice-short', 'likely', `${w} has paid ${money(paid)} toward ${invLabel(e)} in ${plural(bs.length, 'part')}, but the books wrote it down as paid in full at ${money(e.c)}. ${money(e.c - paid)} has not arrived yet.`, { issue: 'part still owed' });
      }
    }
  }

  // 6c. no invoice number, but the count is given ("3 INVOICES")
  function countPass() {
    for (const b of custLines) {
      if (!freeB(b) || !b.p.count) continue;
      const w = custOf(b); if (!w) continue;
      const items = openInv(w).filter(e => inWin(b, e)).map(e => ({ c: e.c, e }));
      const sols = subsets(items, b.c, { kMin: b.p.count, kMax: b.p.count, limit: 3 });
      if (!sols.length) continue;
      const es = sols[0].map(i => items[i].e);
      addGroup([b], es, 'invoices-counted', sols.length === 1 ? 'sure' : 'likely', `${w} paid ${b.p.count} invoices in one go. The bank does not say which, but ${es.map(invLabel).join(', ')} are the only ${b.p.count} of theirs open at the time that add up to exactly ${money(b.c)}${paidFrom(b, w)}.` + (sols.length > 1 ? ' (Another set also fits.)' : ''));
    }
  }
  // 6d. no invoice number: the customer and the exact amount
  function exactPass() {
    for (const b of custLines) {
      if (!freeB(b) || b.p.refs.length || b.p.count) continue;
      const w = custOf(b); if (!w) continue;
      const c = openInv(w).filter(e => e.c === b.c && inWin(b, e) && !partial.has(e.id));
      if (!c.length) continue;
      c.sort((x, y) => Math.abs(lag(b, x) - 3) - Math.abs(lag(b, y) - 3));
      let e = c[0];
      if (c.length > 1) {
        // two invoices of the same amount and two payments of that amount: oldest invoice with oldest payment
        const sibs = custLines.filter(x => freeB(x) && x.p.name === b.p.name && x.c === b.c && !x.p.refs.length && !x.p.count && c.some(y => inWin(x, y)));
        const distinct = c.filter((y, i) => !c.some((z, j) => j < i && z.ref === y.ref)).sort((x, y) => x.seq - y.seq);
        if (sibs.length > 1 && distinct.length > 1) e = distinct[Math.min(sibs.indexOf(b), distinct.length - 1)];
      }
      addGroup([b], [e], 'invoice-amount', 'sure', `${w}, ${invLabel(e)}: no invoice number at the bank, but it is the same customer and the same amount, ${lagWords(b, e)}${paidFrom(b, w)}.`);
    }
  }
  // 6e. no number, no count: several invoices of one customer adding up
  function comboPass() {
    for (const b of custLines) {
      if (!freeB(b) || b.p.refs.length || b.p.count || b.p.part) continue;
      const w = custOf(b); if (!w) continue;
      const items = openInv(w).filter(e => inWin(b, e) && e.c < b.c && !partial.has(e.id)).map(e => ({ c: e.c, e }));
      if (items.length < 2) continue;
      const sols = subsets(items, b.c, { kMin: 2, kMax: 6, limit: 3 });
      if (!sols.length) continue;
      const es = sols[0].map(i => items[i].e);
      addGroup([b], es, 'invoices-added', sols.length === 1 ? 'sure' : 'likely', `${w} paid ${es.length} invoices in one go with nothing on the bank line to say which. ${es.map(invLabel).join(', ')} add up to exactly ${money(b.c)}${paidFrom(b, w)}.` + (sols.length > 1 ? ' (Another set also fits.)' : ''));
    }
  }
  guard(countPass); guard(exactPass); guard(closeParts, false); guard(comboPass);

  // 6f. named invoices where the amounts disagree (typed wrong, or a fee kept on the way)
  for (const b of custLines) {
    if (!freeB(b) || !b.p.refs.length) continue;
    const w = custOf(b);
    const es = [];
    for (const r of b.p.refs) {
      let c = (byInv.get(r) || []).filter(e => freeE(e) && !es.includes(e) && !partial.has(e.id));
      if (w && c.some(e => e.who === w)) c = c.filter(e => e.who === w);
      if (c.length) es.push(c[0]);
    }
    if (es.length !== b.p.refs.length) continue;
    const s = sum(es, e => e.c), w2 = es[0].who, d = b.c - s;
    if (b.p.intl && d < 0 && -d <= 5000) {
      addGroup([b], es, 'intl-fee', 'sure', `${w2}, ${es.map(invLabel).join(', ')}: paid from abroad. The invoice was ${money(s)} and ${money(b.c)} arrived; a bank on the way kept ${money(-d)}.`, { fee: -d });
    } else if (es.length === 1) {
      const tk = typoKind(b.c, s);
      addGroup([b], es, 'invoice-typed', tk ? 'likely' : 'unsure', `${w2}, ${invLabel(es[0])}: the bank received ${money(b.c)}, the books say ${money(s)}${tk ? ' (' + tk + ')' : ''}. Same invoice number on both sides, so one of the two was written wrong, and the bank's figure is the money that moved.`, { issue: 'typed wrong' });
    } else {
      // which one of them is off?
      let culprit = null;
      for (const e of es) { const should = e.c + d; if (should > 0 && typoKind(should, e.c)) { culprit = { e, should, kind: typoKind(should, e.c) }; break; } }
      addGroup([b], es, 'invoice-typed', culprit ? 'likely' : 'unsure', `${w2} paid ${es.map(invLabel).join(', ')} together: ${money(b.c)} at the bank, ${money(s)} in the books.` + (culprit ? ` It fits if ${invLabel(culprit.e)} was really ${money(culprit.should)}, not ${money(culprit.e.c)} (${culprit.kind}).` : ' The invoice numbers agree, the amounts do not.'), { issue: 'typed wrong' });
    }
  }
  guard(closeParts, false);

  // ---------- 7. checks from customers, banked together ----------
  const deposits = bank.filter(b => b.p.type === 'deposit');
  const sameEntry = (x, e) => x !== e && x.c === e.c && x.who === e.who && x.ref === e.ref && x.kind === e.kind;
  // an invoice is "spoken for" while its customer still has an unexplained bank line around the same days
  const spokenFor = e => custLines.some(b => freeB(b) && custOf(b) === e.who && lag(b, e) >= WIN_BEFORE && lag(b, e) <= WIN_AFTER);
  function depositPool(b, days, strict) {
    return invEntries.filter(e => freeE(e) && !partial.has(e.id) && lag(b, e) >= 0 && lag(b, e) <= days
      && !invEntries.some(x => sameEntry(x, e) && (usedE.has(x.id) || x.seq < e.seq)) && !(strict && spokenFor(e)));
  }
  // a second payment that repeats one already matched: better called "paid twice" than a part of something
  const repeatsMatched = b => bank.some(x => x !== b && usedB.has(x.id) && x.c === b.c && x.p.name === b.p.name && Math.abs(x.day - b.day) <= 45);
  function depositWhy(b, es, extra) {
    const noted = es.filter(e => /che(ck|que)/i.test(e.note)).length;
    return `${plural(es.length, 'check')} banked together on ${niceDate(b.date)}: ${es.map(e => `${e.who} ${invLabel(e)} ${money(e.c)}`).join(', ')}. They add up to exactly ${money(b.c)}${noted ? ` (${noted === es.length ? 'all' : noted} marked "check" in the books)` : ''}.${extra || ''}`;
  }
  function depositRound(days, onlyUnique, conf, strict) {
    let progress = true;
    while (progress) {
      progress = false;
      for (const b of deposits) {
        if (!freeB(b)) continue;
        const pool = depositPool(b, days, strict);
        const items = pool.map(e => ({ c: e.c, e }));
        const sols = subsets(items, b.c, { kMin: b.p.n, kMax: b.p.n, limit: 8 });
        if (!sols.length) continue;
        // when several sets fit, the checks that have been in the drawer longest go to the bank first
        const age = sol => sum(sol, i => lag(b, items[i].e));
        sols.sort((x, y) => age(y) - age(x));
        if (sols.length > 1 && onlyUnique) {
          // prefer the one made only of entries marked "check"
          const marked = sols.filter(s => s.every(i => /che(ck|que)/i.test(items[i].e.note)));
          if (marked.length !== 1) continue;
          addGroup([b], marked[0].map(i => items[i].e), 'deposit', 'sure', depositWhy(b, marked[0].map(i => items[i].e)));
          progress = true; continue;
        }
        const es = sols[0].map(i => items[i].e);
        addGroup([b], es, 'deposit', sols.length === 1 ? (conf || 'sure') : 'unsure', depositWhy(b, es, sols.length > 1 ? ' More than one set of open invoices fits this deposit, so this one needs a look.' : ''));
        progress = true;
      }
    }
  }

  // ---------- 8. what is left of the customers: typed wrong, short paid, unnumbered parts ----------
  function leftoverCustomers() {
    // unnumbered parts: several bank lines from one customer that make one open invoice
    for (const e of invEntries) {
      if (!freeE(e) || partial.has(e.id)) continue;
      const bl = custLines.filter(b => freeB(b) && custOf(b) === e.who && !b.p.refs.length && !b.p.count && b.c < e.c && lag(b, e) >= WIN_BEFORE && lag(b, e) <= 120);
      if (bl.length < 2) continue;
      const items = bl.map(b => ({ c: b.c, b }));
      const sols = subsets(items, e.c, { kMin: 2, kMax: 4, limit: 3 });
      if (!sols.length) continue;
      const bs = sols[0].map(i => items[i].b).sort((x, y) => x.seq - y.seq);
      addGroup(bs, [e], 'invoice-in-parts', sols.length === 1 ? 'likely' : 'unsure', `${e.who} paid ${invLabel(e)} (${money(e.c)}) in ${bs.length} parts: ${bs.map(b => money(b.c) + ' on ' + niceDate(b.date)).join(', ')}. None of them names the invoice, but they add up to it to the cent.`);
    }
    // one bank line, one entry, same customer, close in time, amounts that are the same number typed badly
    for (const b of custLines) {
      if (!freeB(b) || b.p.refs.length || b.p.count) continue;
      const w = custOf(b); if (!w) continue;
      let c = openInv(w).filter(e => inWin(b, e) && !partial.has(e.id) && typoKind(b.c, e.c));
      c = c.filter((e, i) => !c.some((x, j) => j < i && x.c === e.c && x.ref === e.ref)); // an entry made twice is one candidate
      if (c.length !== 1) continue;
      const e = c[0];
      addGroup([b], [e], 'invoice-typed', 'likely', `${w}, ${invLabel(e)}: the bank received ${money(b.c)}, the books say ${money(e.c)} (${typoKind(b.c, e.c)}). Same customer, ${lagWords(b, e)}, and nothing else of theirs is open near that amount.`, { issue: 'typed wrong' });
    }
    // paid from abroad without a number
    for (const b of custLines) {
      if (!freeB(b) || !b.p.intl) continue;
      const w = custOf(b); if (!w) continue;
      const c = openInv(w).filter(e => inWin(b, e) && e.c > b.c && e.c - b.c <= 5000);
      if (c.length !== 1) continue;
      addGroup([b], [c[0]], 'intl-fee', 'likely', `${w}, ${invLabel(c[0])}: paid from abroad. The invoice was ${money(c[0].c)} and ${money(b.c)} arrived; a bank on the way kept ${money(c[0].c - b.c)}.`, { fee: c[0].c - b.c });
    }
  }

  // same customer, same amount, but the date or the invoice number does not agree
  function strayPass() {
    for (const b of custLines) {
      if (!freeB(b) || b.p.count) continue;
      const w = custOf(b); if (!w) continue;
      if (b.p.refs.length >= 2) {
        // several invoices named, and one of the numbers is not in the books at all
        let got = [], missing = [], clash = false;
        for (const r of b.p.refs) {
          const all = byInv.get(r) || [], mine = all.filter(e => freeE(e) && e.who === w && !got.includes(e));
          if (mine.length) got.push(mine[0]); else if (!all.length) missing.push(r); else clash = true;
        }
        const need = b.c - sum(got, e => e.c);
        if (clash || !got.length || !missing.length || need <= 0) continue;
        const pool = openInv(w).filter(e => !got.includes(e) && inWin(b, e) && !partial.has(e.id)).map(e => ({ c: e.c, e }));
        const sols = subsets(pool, need, { kMin: missing.length, kMax: missing.length, limit: 2 });
        if (!sols.length && got.length >= 1 && need < b.c * 0.9) {
          // nothing else of theirs fits: the named invoice was simply never written down
          addGroup([b], got, 'invoices-missing', 'likely', `${w} paid ${b.p.refs.length} invoices in one go (${b.p.refs.join(', ')}), ${money(b.c)} in all. The books have ${got.map(invLabel).join(', ')} for ${money(sum(got, e => e.c))}, but no invoice ${missing.join(' or ')}: the other ${money(need)} was never written down.`, { issue: 'an invoice not written down' });
          continue;
        }
        if (sols.length !== 1) continue;
        const extra = sols[0].map(i => pool[i].e);
        addGroup([b], got.concat(extra), 'invoice-number', 'likely', `${w} paid ${b.p.refs.length} invoices in one go. The bank line names ${b.p.refs.join(', ')}, but the books have no invoice ${missing.join(' or ')}. ${extra.map(invLabel).join(' and ')} ${extra.length === 1 ? 'is' : 'are'} theirs, still open, and exactly the ${money(need)} that is left over, so the number was typed wrong on one side.`, { issue: 'number typed wrong' });
        continue;
      }
      let c = openInv(w).filter(e => e.c === b.c && !partial.has(e.id));
      c = c.filter(e => !c.some(x => sameEntry(x, e) && x.seq < e.seq)); // an entry made twice is one candidate
      if (c.length !== 1) continue;
      const e = c[0], n = invNo(e.ref);
      if (b.p.refs.length && !b.p.refs.includes(n)) {
        if (b.p.refs.length !== 1 || !inWin(b, e) || (byInv.get(b.p.refs[0]) || []).length) continue;
        addGroup([b], [e], 'invoice-number', 'likely', `${w}: the bank line says invoice ${b.p.refs[0]}, the books say ${e.ref}. Same customer, same amount (${money(b.c)}), ${lagWords(b, e)}, and the books have no invoice ${b.p.refs[0]} at all, so the number was typed wrong on one side.`, { issue: 'number typed wrong' });
        continue;
      }
      if (inWin(b, e)) continue;
      // where do invoices with neighbouring numbers sit in the year?
      let hint = '', against = false;
      if (n) {
        const near = invEntries.filter(x => x !== e && invNo(x.ref) && Math.abs(+invNo(x.ref) - +n) <= 12).map(x => x.day).sort((x, y) => x - y);
        if (near.length >= 3) {
          const med = near[near.length >> 1];
          if (Math.abs(b.day - med) <= 30 && Math.abs(e.day - med) > 30) hint = ` Invoices numbered around ${n} were all written down near ${niceDate(dayStr(med))}, so the date on this entry (${niceDate(e.date)}) is what was typed wrong.`;
          else if (Math.abs(e.day - med) <= 20 && Math.abs(b.day - med) > 45 && near[near.length - 1] - near[0] <= 60) against = true; // the numbering says the entry's date is right
        }
      }
      if (against || (!hint && Math.abs(lag(b, e)) > 100)) continue; // too far apart to call it the same money without more to go on
      addGroup([b], [e], 'invoice-date', hint ? 'likely' : 'unsure', `${w}, ${invLabel(e)}: same customer and same amount (${money(b.c)}), but the books date it ${niceDate(e.date)} and the bank ${niceDate(b.date)}, ${plural(Math.abs(lag(b, e)), 'day')} apart.${hint}`, { issue: 'date typed wrong' });
    }
  }
  // a deposit that only adds up if one of its checks was typed wrong
  function depositTypoPass(days, strict) {
    for (const b of deposits) {
      if (!freeB(b) || b.p.n < 1 || b.p.n > 6) continue;
      const pool = depositPool(b, days || 35, strict); if (pool.length > 28 || pool.length < b.p.n) continue;
      const found = [];
      for (const e of pool) {
        const rest = pool.filter(x => x !== e).map(x => ({ c: x.c, e: x }));
        // every way to pick the other n-1 checks, then see whether e is the leftover typed badly
        const k = b.p.n - 1;
        const combos = k === 0 ? [[]] : kSubsets(rest, k, b.c);
        for (const cmb of combos) {
          const r = b.c - sum(cmb, x => x.c);
          if (r > 0 && typoKind(r, e.c)) found.push({ e, others: cmb.map(x => x.e), should: r });
          if (found.length > 3) break;
        }
        if (found.length > 3) break;
      }
      if (!found.length) continue;
      const setKey = f => f.others.concat([f.e]).map(e => e.id).sort().join('+');
      if (new Set(found.map(setKey)).size !== 1) continue;
      const f = found[0], es = f.others.concat([f.e]);
      const fits = found.map(x => `${invLabel(x.e)} was really ${money(x.should)}, not ${money(x.e.c)}`);
      addGroup([b], es, 'deposit-typed', 'likely', `${plural(es.length, 'check')} banked together on ${niceDate(b.date)}: ${es.map(e => `${e.who} ${invLabel(e)} ${money(e.c)}`).join(', ')}. They only add up to the ${money(b.c)} banked if ${fits.join(', or ')} (${typoKind(f.should, f.e.c)}).`, { issue: 'typed wrong' });
    }
  }
  function kSubsets(items, k, cap) {
    const out = []; const pick = [];
    (function go(i, left) {
      if (out.length > 5000) return;
      if (pick.length === k) { out.push(pick.slice()); return; }
      for (let j = i; j < items.length; j++) { if (items[j].c >= left) continue; pick.push(items[j]); go(j + 1, left - items[j].c); pick.pop(); }
    })(0, cap);
    return out;
  }

  guard(depositRound, 35, true, null, true);
  guard(countPass); guard(exactPass); guard(comboPass); guard(closeParts, false);
  guard(depositRound, 35, true, null, true);
  // a part payment with no invoice number on it, and the rest has not come yet
  function loosePartsPass() {
    for (const e of invEntries) {
      if (!freeE(e) || partial.has(e.id)) continue;
      const marked = /part/i.test(e.note);
      const bl = custLines.filter(b => freeB(b) && custOf(b) === e.who && !b.p.refs.length && !b.p.count && b.c < e.c && lag(b, e) >= WIN_BEFORE && lag(b, e) <= 120 && (marked || b.p.part)).sort((x, y) => x.seq - y.seq);
      if (!bl.length) continue;
      // only when nothing else of this customer's could claim the same lines
      const rivals = invEntries.filter(x => x !== e && freeE(x) && x.who === e.who && (/part/i.test(x.note) || !marked) && !invEntries.some(y => sameEntry(y, x) && usedE.has(y.id)) && bl.some(b => x.c > b.c && lag(b, x) >= WIN_BEFORE && lag(b, x) <= 120));
      if (rivals.length) continue;
      const bs = []; let left = e.c;
      for (const b of bl) if (b.c < left) { bs.push(b); left -= b.c; }
      if (!bs.length) continue;
      if (!marked) { // a later payment of about the same size, well after the labelled part, is the next part
        for (const b of custLines.filter(b => freeB(b) && !bs.includes(b) && custOf(b) === e.who && !b.p.refs.length && !b.p.count && !repeatsMatched(b) && lag(b, e) <= 150).sort((x, y) => x.seq - y.seq))
          if (b.c < left && b.day >= Math.max(...bs.map(x => x.day)) + 10 && bs.some(x => b.c >= x.c * 0.4 && b.c <= x.c * 1.6)) { bs.push(b); left -= b.c; }
      }
      addGroup(bs, [e], 'invoice-short', 'likely', `${e.who} has paid ${money(e.c - left)} toward ${invLabel(e)} (${bs.map(b => money(b.c) + ' on ' + niceDate(b.date)).join(', ')})${marked ? ', which the books mark as paid in parts' : ''}. The books wrote it down as paid in full at ${money(e.c)}; ${money(left)} had not arrived when the statement ended.`, { issue: 'part still owed' });
    }
    for (const e of books) {
      if (!freeE(e) || !outEntry(e) || !/part/i.test(e.note)) continue;
      const bl = outgoing.filter(b => freeB(b) && outNames.get(b.p.name) === e.who && -b.c < -e.c && lag(b, e) >= -3 && lag(b, e) <= 75).sort((x, y) => x.seq - y.seq);
      if (!bl.length) continue;
      if (books.some(x => x !== e && freeE(x) && outEntry(x) && x.who === e.who && /part/i.test(x.note))) continue;
      const bs = []; let left = -e.c;
      for (const b of bl) if (-b.c < left) { bs.push(b); left += b.c; }
      if (!bs.length) continue;
      addGroup(bs, [e], 'bill-short', 'likely', `${cap(describeOut(e))} is marked as paid in parts. ${money(-e.c - left)} of the ${money(-e.c)} has gone out so far (${bs.map(b => money(-b.c) + ' on ' + niceDate(b.date)).join(', ')}); ${money(left)} had not been paid when the statement ended.`, { issue: 'part still owed' });
    }
  }
  // a deposit where the open checks are one short, or do not add up
  function depositShortPass() {
    const first = Math.min(...bank.map(x => x.day));
    for (const b of deposits) for (const days of [35, 60]) {
      if (!freeB(b) || b.day - first < 10) continue; // checks banked in the first days may be last year's
      const pool = depositPool(b, days).filter(e => !invEntries.some(x => x !== e && x.c === e.c && x.who === e.who && x.ref === e.ref && usedE.has(x.id)));
      if (!pool.length) continue;
      const s = sum(pool, e => e.c), listed = pool.map(e => `${e.who} ${invLabel(e)} ${money(e.c)}`).join(', ');
      if (Math.abs(b.c - s) > b.c * (pool.length === b.p.n ? 0.25 : 0.8)) continue;
      if (pool.length === b.p.n - 1 && s < b.c) {
        addGroup([b], pool, 'deposit-short', 'likely', `${plural(b.p.n, 'check')} were banked on ${niceDate(b.date)} for ${money(b.c)}, but the books only have ${plural(pool.length, 'unbanked invoice')} from the days before: ${listed}, ${money(s)} together. The other check, for ${money(b.c - s)}, was never written down.`, { issue: 'a check not written down' });
      } else if (pool.length === b.p.n && s !== b.c) {
        addGroup([b], pool, 'deposit-off', 'unsure', `${plural(b.p.n, 'check')} were banked on ${niceDate(b.date)} for ${money(b.c)}. The only ${b.p.n} unbanked invoices from the days before are ${listed}, which come to ${money(s)}. One of them was written down wrong by ${money(Math.abs(b.c - s))}.`, { issue: 'does not add up' });
      }
    }
  }

  // near the end of the year: a first part has come, nothing says so, and the rest falls after the statement
  function yearEndPartsPass() {
    const last = Math.max(...bank.map(b => b.day), 0);
    for (const e of invEntries) {
      if (!freeE(e) || partial.has(e.id) || e.day < last - 45) continue;
      const mine = custLines.filter(b => freeB(b) && custOf(b) === e.who && !b.p.refs.length && !b.p.count && lag(b, e) >= WIN_BEFORE && b.c < e.c && !repeatsMatched(b));
      if (!mine.length) continue;
      if (invEntries.some(x => x !== e && freeE(x) && x.who === e.who && !invEntries.some(y => sameEntry(y, x) && usedE.has(y.id)) && mine.some(b => x.c >= b.c && lag(b, x) >= WIN_BEFORE && lag(b, x) <= WIN_AFTER))) continue;
      const got = sum(mine, b => b.c); if (got >= e.c || got < e.c * 0.2) continue;
      addGroup(mine, [e], 'invoice-short', 'unsure', `${e.who} paid ${money(got)} (${mine.map(b => money(b.c) + ' on ' + niceDate(b.date)).join(', ')}) and the only invoice of theirs open is ${invLabel(e)} for ${money(e.c)}, written down ${niceDate(e.date)}. It looks like a part payment with ${money(e.c - got)} still to come after the statement ends. If it is not, the entry was typed wrong.`, { issue: 'part still owed' });
    }
    for (const e of books) {
      if (!freeE(e) || !outEntry(e) || e.kind !== 'bill paid' || e.day < last - 45) continue;
      const mine = outgoing.filter(b => freeB(b) && outNames.get(b.p.name) === e.who && lag(b, e) >= -3 && -b.c < -e.c);
      if (!mine.length) continue;
      if (books.some(x => x !== e && freeE(x) && outEntry(x) && x.who === e.who && !books.some(y => sameEntry(y, x) && usedE.has(y.id)) && mine.some(b => x.c <= b.c && lag(b, x) >= -3 && lag(b, x) <= 30))) continue;
      const got = -sum(mine, b => b.c); if (got >= -e.c || got < -e.c * 0.2) continue;
      addGroup(mine, [e], 'bill-short', 'unsure', `${money(got)} went to ${e.who} (${mine.map(b => money(-b.c) + ' on ' + niceDate(b.date)).join(', ')}) and the only bill of theirs open is ${e.ref} for ${money(-e.c)}, written down ${niceDate(e.date)}. It looks like a bill being paid in pieces, with ${money(-e.c - got)} still to go out after the statement ends. If it is not, the entry was typed wrong.`, { issue: 'part still owed' });
    }
  }

  function multiTypoPass(countedOnly) {
    for (const b of custLines) {
      if (!freeB(b) || b.p.refs.length || b.p.part || (countedOnly && !b.p.count)) continue;
      const w = custOf(b); if (!w) continue;
      const pool = openInv(w).filter(e => inWin(b, e) && !partial.has(e.id));
      if (pool.length > 20) continue;
      let found = [];
      for (const k of (b.p.count ? [b.p.count] : [2, 3, 4])) {
        if (pool.length < k || k < 2) continue;
        for (const e of pool) {
          const rest = pool.filter(x => x !== e).map(x => ({ c: x.c, e: x }));
          for (const cmb of kSubsets(rest, k - 1, b.c)) {
            const r = b.c - sum(cmb, x => x.c);
            if (r > 0 && typoKind(r, e.c)) found.push({ e, others: cmb.map(x => x.e), should: r });
            if (found.length > 6) break;
          }
          if (found.length > 6) break;
        }
        if (found.length) break;
      }
      if (!found.length) continue;
      const setKey = f => f.others.concat([f.e]).map(e => e.id).sort().join('+');
      if (new Set(found.map(setKey)).size !== 1) continue;
      const f = found[0], es = f.others.concat([f.e]);
      const fits = found.map(x => `${invLabel(x.e)} was really ${money(x.should)}, not ${money(x.e.c)}`);
      addGroup([b], es, 'invoice-typed', b.p.count ? 'likely' : 'unsure', `${w} paid ${es.length} invoices in one go: ${money(b.c)} at the bank. ${es.map(e => invLabel(e) + ' ' + money(e.c)).join(', ')} come to ${money(sum(es, e => e.c))} in the books. It fits to the cent if ${fits.join(', or ')} (${typoKind(f.should, f.e.c)}).`, { issue: 'typed wrong' });
    }
  }

  // everything a customer's own bank lines can explain comes first; only then the older checks in the drawer
  guard(multiTypoPass, true); // lines that say how many invoices they pay come first: they leave less to guess
  guard(multiTypoPass, false);
  guard(leftoverCustomers);
  guard(depositRound, 35, true);
  guard(depositTypoPass, 35, true);
  guard(strayPass);
  guard(depositTypoPass, 35);
  guard(depositRound, 60, true);
  guard(depositTypoPass, 60);
  guard(loosePartsPass);
  guard(closeParts, true);
  guard(depositRound, 60, false);
  guard(depositRound, 100, true, 'likely');
  guard(depositShortPass);

  // outgoing leftovers: same payee, amounts that are a typing slip apart
  for (const b of outgoing) {
    if (!freeB(b)) continue; const w = outNames.get(b.p.name); if (!w) continue;
    const c = books.filter(e => freeE(e) && outEntry(e) && e.who === w && lag(b, e) >= -3 && lag(b, e) <= 30 && typoKind(b.c, e.c));
    if (c.length !== 1) continue;
    addGroup([b], [c[0]], 'bill-typed', 'likely', `${cap(describeOut(c[0]))}: the bank paid ${money(-b.c)}, the books say ${money(-c[0].c)} (${typoKind(b.c, c[0].c)}). Same payee, ${lagWords(b, c[0])}.`, { issue: 'typed wrong' });
  }
  for (const b of outgoing) {
    if (!freeB(b)) continue; const w = outNames.get(b.p.name); if (!w) continue;
    const c = books.filter(e => freeE(e) && outEntry(e) && e.who === w && e.c === b.c);
    if (c.length !== 1 || Math.abs(lag(b, c[0])) > 100) continue;
    if (outgoing.some(x => x !== b && freeB(x) && x.p.name === b.p.name && x.c === b.c)) continue;
    addGroup([b], [c[0]], 'bill-date', 'likely', `${cap(describeOut(c[0]))}: same payee and same amount (${money(-b.c)}), but the books date it ${niceDate(c[0].date)} and the bank ${niceDate(b.date)}, ${plural(Math.abs(lag(b, c[0])), 'day')} apart. Nothing else of theirs is open for that amount, so the date on the entry looks typed wrong.`, { issue: 'date typed wrong' });
  }
  guard(yearEndPartsPass);
  for (const b of outgoing) {
    if (!freeB(b) || b.p.type !== 'transfer') continue; const w = outNames.get(b.p.name); if (!w) continue;
    const pool = books.filter(e => freeE(e) && outEntry(e) && e.kind === 'bill paid' && e.who === w && lag(b, e) >= -3 && lag(b, e) <= 12 && !books.some(x => sameEntry(x, e) && usedE.has(x.id)));
    const s2 = -sum(pool, e => e.c);
    if (pool.length < 2 || s2 >= -b.c || s2 < -b.c * 0.4) continue;
    if (outgoing.some(x => x !== b && freeB(x) && x.p.name === b.p.name && pool.some(e => lag(x, e) >= -3 && lag(x, e) <= 30))) continue;
    addGroup([b], pool, 'bills-short', 'unsure', `One transfer of ${money(-b.c)} to ${w}, and the only bills of theirs open from the days before are ${pool.map(e => (e.ref || e.id) + ' ' + money(-e.c)).join(', ')}, ${money(s2)} together. It looks like one payment for several bills where one bill, for ${money(-b.c - s2)}, was never written down.`, { issue: 'a bill not written down' });
  }

  // ---------- 9. say why each remaining line stands alone ----------
  const lastDay = Math.max(...bank.map(b => b.day), 0), firstDay = Math.min(...bank.map(b => b.day));
  const groupOfB = new Map(), groupOfE = new Map();
  groups.forEach((g, i) => { g.id = 'M' + String(i + 1).padStart(4, '0'); g.bank.forEach(id => groupOfB.set(id, g)); g.books.forEach(id => groupOfE.set(id, g)); });

  for (const b of bank) {
    if (!freeB(b) || openWhy.has(b.id)) continue;
    const p = b.p;
    if (p.type === 'charge') { openWhy.set(b.id, { tag: 'bank-charge', why: `The bank's monthly account charge of ${money(-b.c)}. Nobody writes these in the books; they need one entry.` }); continue; }
    if (p.type === 'interest') { openWhy.set(b.id, { tag: 'interest', why: `Interest of ${money(b.c)} paid by the bank. Not in the books; it needs one entry.` }); continue; }
    if (p.type === 'transfer' || p.type === 'payee' || p.type === 'debit' || p.type === 'standing') {
      const w = outNames.get(p.name) || matchName(p.name);
      // paid twice?
      const twin = bank.find(x => x !== b && x.c === b.c && x.text === b.text && Math.abs(x.day - b.day) <= 45 && groupOfB.has(x.id));
      if (twin) { openWhy.set(b.id, { tag: 'twice', why: `Paid twice: ${money(-b.c)} went to ${w || p.name} on ${niceDate(twin.date)} (${twin.id}, matched to the bill) and the same amount again on ${niceDate(b.date)}. The books have one bill. Ask ${w || p.name} for it back or for a credit.`, twin: twin.id }); continue; }
      if (p.type === 'debit') {
        const same = bank.filter(x => x.p.type === 'debit' && x.p.name === p.name);
        const inBooks = books.some(e => nameSim(p.name, e.who) >= 0.5);
        if (!inBooks) { openWhy.set(b.id, { tag: 'missing', why: `Direct debit to ${titleCase(p.name)} for ${money(-b.c)}. ${same.length > 1 ? `It is taken every month from ${niceDate(same[0].date)} (${same.length} times, ${money(-sum(same, x => x.c))} in all) and ` : 'It '}has never been written in the books. Nobody at the bindery has entered a bill from them.`, series: p.name }); continue; }
      }
      openWhy.set(b.id, { tag: 'missing', why: `${money(-b.c)} went out to ${w || titleCase(p.name)}${p.acct ? ' (account ..' + p.acct + ')' : ''} and nothing in the books matches it.` });
      continue;
    }
    if (p.type === 'customer') {
      const w = custOf(b);
      const twin = bank.find(x => x !== b && x.c === b.c && x.p.name === p.name && Math.abs(x.day - b.day) <= 45 && groupOfB.has(x.id) && (x.p.refs.join() === p.refs.join() || !p.refs.length || !x.p.refs.length));
      if (twin) { openWhy.set(b.id, { tag: 'twice', why: `${w || titleCase(p.name)} paid the same ${money(b.c)} twice: ${twin.id} on ${niceDate(twin.date)} is matched to the invoice, and this is the same amount again. They are owed it back, or a credit.`, twin: twin.id }); continue; }
      const refTxt = p.refs.length ? ` It names invoice ${p.refs.join(', ')}, which ${p.refs.every(r => (byInv.get(r) || []).length) ? 'is already matched to another payment' : 'is not in the books'}.` : '';
      openWhy.set(b.id, { tag: 'missing', why: `${money(b.c)} came in from ${w || titleCase(p.name)} on ${niceDate(b.date)} and no open invoice in the books fits it.${refTxt} ${b.day - firstDay <= 9 && !p.refs.length ? 'It came in the first days of the statement, so it may be for an invoice written down in last year\'s books.' : 'Probably a payment nobody wrote down.'}` });
      continue;
    }
    if (p.type === 'deposit') { openWhy.set(b.id, { tag: 'missing', why: `A deposit of ${plural(p.n, 'check')} for ${money(b.c)}. No set of ${p.n} open invoices adds up to it, so at least one of the checks was not written down, or was written down wrong.${b.day - firstDay <= 9 ? ' It was banked in the first days of the statement, so the checks may have been written down in last year\'s books.' : ''}` }); continue; }
    if (p.type === 'refund') { openWhy.set(b.id, { tag: 'missing', why: `A refund of ${money(-b.c)} went out to ${custOf(b) || titleCase(p.name)} and the books have no credit note for it.` }); continue; }
    if (p.type === 'wages') { openWhy.set(b.id, { tag: 'missing', why: `A wages run of ${money(-b.c)} with no wages entry in the books.` }); continue; }
    openWhy.set(b.id, { tag: 'missing', why: `Nothing in the books matches this.` });
  }
  for (const e of books) {
    if (!freeE(e) || openWhy.has(e.id)) continue;
    // entered twice?
    const twin = books.find(x => x !== e && x.c === e.c && x.who === e.who && x.kind === e.kind && x.ref === e.ref && Math.abs(x.day - e.day) <= 30 && groupOfE.has(x.id));
    if (twin) { openWhy.set(e.id, { tag: 'twice', why: `Entered twice: ${e.who} ${e.ref || e.kind} for ${money(Math.abs(e.c))} is also in the books as ${twin.id} (${niceDate(twin.date)}, by ${twin.by}), and the bank shows the money only once. This one should come out.`, twin: twin.id }); continue; }
    const cn = checkNo(e.ref);
    if (cn && e.c < 0) { openWhy.set(e.id, { tag: e.day >= lastDay - 45 ? 'next-year' : 'uncashed', why: `Check ${cn} to ${e.who} for ${money(-e.c)}, written ${niceDate(e.date)}, had not been cashed by the end of the statement.${e.day < lastDay - 90 ? ' That is a long time; ask ' + e.who + ' whether they still have it.' : ''}` }); continue; }
    const late = e.day >= lastDay - 6;
    if (e.kind === 'invoice paid') {
      if (late) openWhy.set(e.id, { tag: 'next-year', why: `${e.who} ${e.ref} for ${money(e.c)} was written down on ${niceDate(e.date)}, in the last days of the year. The money had not reached the bank when the statement ended.` });
      else if (e.day >= lastDay - 12) openWhy.set(e.id, { tag: 'next-year', why: `${e.who} ${e.ref} for ${money(e.c)} was written down on ${niceDate(e.date)}. Their payments can take a week or more to show at the bank, so this one most likely lands just after the statement ends.` });
      else if (e.day >= lastDay - 35 && !custLines.some(b => freeB(b) && custOf(b) === e.who)) openWhy.set(e.id, { tag: 'next-year', why: `${e.who} ${e.ref} for ${money(e.c)} was written down on ${niceDate(e.date)} and nothing has come through the bank for it. If they paid by check, it is probably still in the drawer waiting to go to the bank. Look in the drawer.` });
      else openWhy.set(e.id, { tag: 'not-in-bank', why: `${e.who} ${e.ref} is written down as paid (${money(e.c)}, ${niceDate(e.date)}, by ${e.by}), but no payment from them and no check deposit accounts for it. Either the money never came, or it came under another amount.` });
      continue;
    }
    if (late) { openWhy.set(e.id, { tag: 'next-year', why: `${cap(e.kind)}${e.who ? ' (' + e.who + ')' : ''} of ${money(Math.abs(e.c))}, written down on ${niceDate(e.date)}. It had not gone through the bank when the statement ended.` }); continue; }
    openWhy.set(e.id, { tag: 'not-in-bank', why: `${cap(e.kind)}${e.who ? ' (' + e.who + ')' : ''} of ${money(Math.abs(e.c))} written down on ${niceDate(e.date)} by ${e.by}; the bank has nothing for it.` });
  }
  function titleCase(s) { return String(s).toLowerCase().replace(/\b[a-z]/g, m => m.toUpperCase()); }

  const result = {
    bank, books, groups, alias: [...alias].map(([k, v]) => Object.assign({ bank: k }, v)), outNames: [...outNames],
    open_bank: bank.filter(freeB).map(b => Object.assign({ id: b.id }, openWhy.get(b.id))),
    open_books: books.filter(freeE).map(e => Object.assign({ id: e.id }, openWhy.get(e.id))),
    cardModel: reconcile._cardModel, acctSeen,
  };
  result.findings = guard(require('./findings.js').findings, result, { money, niceDate, plural, sum, nameSim, typoKind, titleCase, checkNo, MONTHS }) || [];
  if (tripped.length) result.tripped = tripped;
  result.suggestions = suggest(result);
  return result;

  // ---------- candidates for the open lines ----------
  function suggest(res) {
    const out = [];
    const ob = bank.filter(freeB), oe = books.filter(freeE);
    for (const b of ob) {
      const c = [];
      for (const e of oe) {
        if (Math.sign(e.c) !== Math.sign(b.c)) continue;
        let score = 0; const why = [];
        const nm = b.p.name ? nameSim(b.p.name, e.who) : 0;
        const al = custOf(b) === e.who || outNames.get(b.p.name) === e.who;
        if (al || nm >= 0.5) { score += 3; why.push('same name'); }
        if (e.c === b.c) { score += 4; why.push('same amount'); }
        else { const tk = typoKind(b.c, e.c); if (tk) { score += 2; why.push(tk); } else if (Math.abs(e.c - b.c) <= Math.abs(b.c) * 0.03) { score += 1; why.push('amount within 3%'); } }
        const d = lag(b, e);
        if (d >= -4 && d <= 24) { score += 1; why.push(d === 0 ? 'same day' : d > 0 ? d + ' days apart' : -d + ' days apart'); } else if (Math.abs(d) > 60) score -= 2;
        if (b.p.refs && b.p.refs.includes(invNo(e.ref))) { score += 4; why.push('invoice number'); }
        if (score >= 4) c.push({ books: [e.id], score, why: why.join(', '), difference_cents: b.c - e.c });
      }
      c.sort((x, y) => y.score - x.score);
      if (c.length) out.push({ bank: [b.id], options: c.slice(0, 3) });
    }
    return out;
  }
}

function answer(res) {
  return {
    matches: res.groups.map(g => ({ bank: g.bank, books: g.books, difference_cents: g.difference_cents, why: g.why })),
    only_in_bank: res.open_bank.map(o => ({ id: o.id, why: o.why })),
    only_in_books: res.open_books.map(o => ({ id: o.id, why: o.why })),
    tell_the_owner: res.findings.filter(f => f.tell).map(f => ({ bank: f.bank, books: f.books, why: f.why })),
  };
}

// Whatever is in the files, an answer comes back: if the matcher trips, every line is listed as unmatched.
function safeReconcile(bankCsv, booksCsv) {
  try { return reconcile(bankCsv, booksCsv); } catch (err) {
    let bank = [], books = [];
    try {
      bank = (typeof bankCsv === 'string' ? parseCSV(bankCsv) : bankCsv).map((r, i) => { const c = toCents(r.amount); return { id: r.line || r.id || ('B' + (i + 1)), date: r.date || '', day: dayNum(r.date), text: r.text || '', c, bal: r.balance ? toCents(r.balance) : null, seq: i, p: readBankText(r.text || '', c) }; });
      books = (typeof booksCsv === 'string' ? parseCSV(booksCsv) : booksCsv).map((r, i) => ({ id: r.entry || r.id || ('E' + (i + 1)), date: r.date || '', day: dayNum(r.date), kind: (r.kind || '').toLowerCase(), who: r.who || '', ref: r.reference || '', c: toCents(r.amount), by: r.entered_by || '', note: r.note || '', seq: i }));
      bank = bank.filter((x, i) => bank.findIndex(y => y.id === x.id) === i); books = books.filter((x, i) => books.findIndex(y => y.id === x.id) === i);
    } catch (e2) { /* unreadable files: nothing to list */ }
    const why = 'Not matched: the matcher could not read this year cleanly, so every line is left for matching by hand.';
    return { bank, books, groups: [], alias: [], outNames: [], open_bank: bank.map(b => ({ id: b.id, tag: 'missing', why })), open_books: books.map(e => ({ id: e.id, tag: 'not-in-bank', why })), cardModel: null, acctSeen: new Map(), findings: [], suggestions: [], error: String(err && err.stack || err) };
  }
}

module.exports = { reconcile: safeReconcile, reconcileStrict: reconcile, answer, parseCSV, toCents, money, dayNum, dayStr, niceDate, nameSim, typoKind, subsets, readBankText };
