'use strict';
/* Tern Street Bindery: the bank and the books. Plain JavaScript, no libraries. */
(function () {
  const FILM = new URLSearchParams(location.search).has('film');
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const niceDate = s => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(s || ''); return m ? `${+m[3]} ${MON[+m[2] - 1]}` : (s || ''); };
  const plain = c => { const n = Math.abs(c); return (c < 0 ? '−' : '') + Math.floor(n / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '.' + String(n % 100).padStart(2, '0'); };
  const money = c => (c < 0 ? '−$' : '$') + plain(Math.abs(c));
  const signed = c => (c > 0 ? '+' : c < 0 ? '−' : '') + '$' + plain(Math.abs(c));
  const plural = (n, w, ws) => n + ' ' + (n === 1 ? w : (ws || w + 's'));
  const sum = (a, f) => a.reduce((s, x) => s + f(x), 0);

  let Y = null, S = null, D = null, B = null, E = null;
  const history = [];
  const blank = () => ({ v: 1, accepted: {}, undone: {}, manual: [], settled: {}, notes: {}, checked: {}, seq: 0, sound: true, savedAt: null });
  const ui = { view: 'todo', focus: 'queue', qkey: null, bi: 0, ei: 0, selB: new Set(), selE: new Set(), all: false, filter: '', mi: 0, mpage: 0, mfilter: 'all', li: 0, oi: 0, editing: null, help: false };
  let PAGE = 24;
  const fitPage = () => { PAGE = Math.max(8, Math.min(40, Math.floor((window.innerHeight - 60 - 34 - 90 - 40 - 48) / 33.2))); };

  // ---------- typing slips, same rules as the matcher ----------
  function typoKind(a, b) {
    a = Math.abs(a); b = Math.abs(b); if (a === b) return null;
    const sa = String(a), sb = String(b);
    if (sa.length === sb.length) {
      const d = []; for (let i = 0; i < sa.length; i++) if (sa[i] !== sb[i]) d.push(i);
      if (d.length === 2 && sa[d[0]] === sb[d[1]] && sa[d[1]] === sb[d[0]]) return 'two digits swapped';
      if (d.length === 1) return 'one digit different';
    }
    if (sa.replace(/0+$/, '') === sb.replace(/0+$/, '')) return 'the decimal point slipped';
    return null;
  }

  // ---------- what follows from the year and from what Orla has done ----------
  const FAMILY = [
    ['cust', 'Customers'], ['deposit', 'Check deposits'], ['card', 'Card weeks'], ['bill', 'Bills and expenses'], ['check', 'Checks written'], ['regular', 'Rent, wages, regular'], ['hand', 'By hand'],
  ];
  function family(m) {
    const r = m.rule;
    if (r === 'manual') return 'hand';
    if (r.startsWith('card')) return 'card';
    if (r.startsWith('deposit')) return 'deposit';
    if (r.startsWith('invoice') || r === 'intl-fee') return 'cust';
    if (r.startsWith('bill') || r === 'expenses') return 'bill';
    if (r.startsWith('check')) return 'check';
    return 'regular';
  }
  const RULE_LABEL = {
    'invoice-typed': 'Typed wrong?', 'bill-typed': 'Typed wrong?', 'check-amount': 'Typed wrong?', 'card-typed': 'Typed wrong?', 'deposit-typed': 'Typed wrong?', 'invoice-date': 'Wrong date?', 'invoice-number': 'Wrong invoice number?',
    'invoice-in-parts': 'Paid in parts', 'bill-in-parts': 'Paid in parts', 'invoice-short': 'Part still owed', 'bill-short': 'Part still owed', 'card-off': 'Card week does not add up', 'deposit': 'Check deposit', 'card': 'Card week',
    'bill-date': 'Wrong date?', 'refund-amount': 'Refund amount differs', 'deposit-short': 'A check nobody wrote down?', 'deposit-off': 'Deposit does not add up', 'invoices-missing': 'An invoice nobody wrote down?', 'bills-short': 'A bill nobody wrote down?',
    'invoices-added': 'Several invoices, one payment', 'invoices-counted': 'Several invoices, one payment', 'bills-together': 'Several bills, one payment', 'intl-fee': 'Fee kept abroad', 'invoice-amount': 'Same customer, same amount',
  };
  const TAG = {
    'missing': ['In the bank, not in the books', 'unsure'], 'twice': ['Twice', 'likely'], 'not-in-bank': ['In the books, not at the bank', 'unsure'], 'uncashed': ['Check not cashed', 'likely'],
    'bank-charge': ['Bank charges', 'plain'], 'interest': ['Interest', 'plain'], 'last-year': ["Last year's checks", 'plain'], 'next-year': ['After the year ends', 'plain'], 'none': ['No reason yet', 'none'],
  };
  const ROUTINE = new Set(['bank-charge', 'interest', 'last-year', 'next-year']);
  const line = id => B.get(id) || E.get(id);
  const isBank = id => B.has(id);
  const sumIds = ids => sum(ids, i => line(i).c);
  const nameOf = id => { const l = line(id); return isBank(id) ? l.text : (l.who && l.who !== 'Shop' ? l.who + (l.ref ? ' ' + l.ref : '') : l.kind) + (l.kind === 'expenses' && l.note ? ' (' + l.note + ')' : ''); };

  function infoOf(id) {
    const o = Y.open[id];
    const note = S.notes[id];
    if (o) return { tag: o.tag, why: o.why, series: o.series, note };
    return { tag: 'none', why: 'This has no match and no reason yet. It was matched before and has been taken apart.', note };
  }

  function derive() {
    const d = { matchOf: new Map(), matches: [], proposals: [], propOf: new Map() };
    const take = m => { d.matches.push(m); m.bank.forEach(i => d.matchOf.set(i, m)); m.books.forEach(i => d.matchOf.set(i, m)); };
    for (const g of Y.groups) {
      if (S.undone[g.id]) continue;
      const m = { id: g.id, bank: g.bank, books: g.books, diff: g.difference_cents, why: g.why, rule: g.rule, conf: g.conf, issue: g.issue, by: 'machine' };
      if (g.conf === 'sure' || S.accepted[g.id]) take(m);
      else { d.proposals.push(m); g.bank.concat(g.books).forEach(i => d.propOf.set(i, m)); }
    }
    for (const h of S.manual) take({ id: h.id, bank: h.bank, books: h.books, diff: sumIds(h.bank) - sumIds(h.books), why: h.why, rule: 'manual', conf: 'hand', by: 'orla', note: h.note });
    d.matches.forEach(m => { m.fam = family(m); });
    d.openBank = Y.bank.filter(b => !d.matchOf.has(b.id));
    d.openBooks = Y.books.filter(e => !d.matchOf.has(e.id));

    // the short list
    const items = [];
    for (const m of d.proposals) {
      const amt = Math.max(Math.abs(sumIds(m.bank)), Math.abs(sumIds(m.books)));
      items.push({ key: m.id, kind: 'proposal', m, bank: m.bank, books: m.books, amount: amt, label: RULE_LABEL[m.rule] || 'Likely match', pill: m.conf === 'likely' ? ['likely', 'Fairly sure'] : ['unsure', 'Not sure'], title: /^(card|deposit)/.test(m.rule) || m.books.length > 2 ? B.get(m.bank[0]).text : nameOf(m.books[0]), why: m.why, routine: false, done: false, stake: Math.abs(m.diff) });
    }
    const bundles = new Map();
    for (const l of d.openBank.concat(d.openBooks)) {
      if (d.propOf.has(l.id)) continue;
      const inf = infoOf(l.id);
      const bkey = inf.series ? 'series:' + inf.series : ROUTINE.has(inf.tag) ? 'bundle:' + inf.tag : null;
      if (bkey) {
        if (!bundles.has(bkey)) { const it = { key: bkey, kind: 'bundle', tag: inf.tag, series: inf.series, bank: [], books: [], routine: !inf.series }; bundles.set(bkey, it); items.push(it); }
        const it = bundles.get(bkey); (isBank(l.id) ? it.bank : it.books).push(l.id);
        continue;
      }
      const t = TAG[inf.tag] || TAG.missing;
      let label = t[0];
      if (inf.tag === 'twice') label = isBank(l.id) ? 'Paid twice' : 'Entered twice';
      const answers = answersFor(l, d);
      items.push({ key: l.id, kind: 'open', tag: inf.tag, bank: isBank(l.id) ? [l.id] : [], books: isBank(l.id) ? [] : [l.id], amount: Math.abs(l.c), label, pill: inf.tag === 'none' ? ['none', 'No reason yet'] : inf.tag === 'twice' ? ['likely', 'Fairly sure'] : ['plain', 'No match'], title: nameOf(l.id), why: inf.why, note: inf.note, routine: false, answers });
    }
    for (const it of bundles.values()) {
      const ids = it.bank.concat(it.books), n = ids.length, tot = sum(ids, i => Math.abs(line(i).c));
      it.amount = tot; it.pill = ['plain', 'Nothing to match'];
      if (it.series) { it.label = 'Direct debit, not in the books'; it.title = cap(it.series.toLowerCase()); it.why = infoOf(ids[0]).why; it.pill = ['unsure', 'Ask']; }
      else if (it.tag === 'bank-charge') { it.label = 'Bank charges'; it.title = plural(n, 'account charge'); it.why = `${plural(n, 'monthly account charge')}, ${money(tot)} in all. They are in the bank and not in the books. There is nothing to match them to; each needs an entry.`; }
      else if (it.tag === 'interest') { it.label = 'Interest'; it.title = plural(n, 'interest payment'); it.why = `${plural(n, 'interest payment')} from the bank, ${money(tot)} in all. In the bank and not in the books; each needs an entry.`; }
      else if (it.tag === 'last-year') { it.label = "Last year's checks"; it.title = plural(n, 'check') + ' from last December'; it.why = `${plural(n, 'check')} written last December and cashed in January, ${money(tot)}. The books took them off before this year began, so they have no entry this year and need none.`; }
      else { it.label = 'After the year ends'; it.title = plural(n, 'entry', 'entries') + ' from the last days of December'; it.why = `${plural(n, 'entry', 'entries')} written down in the last days of the year, ${money(tot)}. The money had not gone through the bank when the statement ended: card takings are paid the week after, and the rest will be on January's statement.`; }
      it.note = S.notes[ids[0]];
    }
    for (const it of items) if (it.kind !== 'proposal') it.done = it.bank.concat(it.books).every(i => S.settled[i]);
    const order = it => (it.routine ? 1 : 0);
    items.sort((a, b) => order(a) - order(b) || b.amount - a.amount);
    d.queue = items;
    d.left = items.filter(i => !i.done).length;
    d.buckets = buckets(d);
    D = d;
    if (!items.some(i => i.key === ui.qkey)) ui.qkey = (items.find(i => !i.done) || items[0] || {}).key || null;
  }
  const cap = s => s.replace(/\b[a-z]/g, m => m.toUpperCase());
  const dayOf = s => Math.round(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 86400000);
  // the most likely partners for a line that stands alone, from what is open on the other side
  function answersFor(l, d) {
    const bankSide = isBank(l.id);
    const pool = (bankSide ? d.openBooks : d.openBank).filter(x => !d.propOf.has(x.id) && Math.sign(x.c) === Math.sign(l.c));
    const out = [];
    for (const x of pool) {
      const b = bankSide ? l : x, e = bankSide ? x : l;
      let score = 0; const why = [];
      const w = Y.meta.names && Y.meta.names[b.name];
      if (w && w === e.who) { score += 3; why.push('same name'); }
      if (b.c === e.c) { score += 4; why.push('same amount'); }
      else { const tk = typoKind(b.c, e.c); if (tk) { score += 2; why.push(tk); } else if (Math.abs(b.c - e.c) <= Math.abs(b.c) * 0.03) { score += 1; why.push('amounts within 3%'); } }
      const dd = dayOf(b.date) - dayOf(e.date);
      if (dd >= -4 && dd <= 24) { score += 1; why.push(dd === 0 ? 'same day' : plural(Math.abs(dd), 'day') + ' apart'); } else if (Math.abs(dd) > 60) { score -= 2; why.push(Math.abs(dd) + ' days apart'); }
      const n = /(\d{3,})/.exec(e.ref || ''); if (n && new RegExp('\\b' + n[1] + '\\b').test(b.text) && /INV|CHECK/i.test(b.text)) { score += 4; why.push('same number'); }
      if (score >= 4) out.push({ ids: [x.id], bank: bankSide ? [] : [x.id], books: bankSide ? [x.id] : [], score, sure: score >= 8 ? 'likely' : 'possible', why: why.join(', '), difference_cents: b.c - e.c });
    }
    out.sort((p, q) => q.score - p.score);
    return out.slice(0, 3);
  }
  const curItem = () => D.queue.find(i => i.key === ui.qkey) || null;

  // ---------- every cent between the two balances, in named heaps ----------
  function buckets(d) {
    const defs = [
      ['fees.card', "The card company's fees", 'Kept before each weekly payout. The books have the takings in full.'],
      ['fees.intl', 'Kept by banks abroad', 'A bank on the way kept a fee from payments made from abroad.'],
      ['typed', 'Typed wrong in the books', 'The same thing on both sides, with a different amount. The bank shows the money that moved.'],
      ['short', 'Paid in part, the rest still to come', 'The books have the whole amount. The bank has had only part of it so far.'],
      ['unwritten', 'Inside a payment, something nobody wrote down', 'One payment or deposit that covers more than the books have.'],
      ['diff.other', 'Other differences inside matches', 'Lines that belong together but do not come to the same amount.'],
      ['bank.charge', 'Bank charges nobody entered', 'In the bank, not in the books.'],
      ['bank.interest', 'Interest nobody entered', 'In the bank, not in the books.'],
      ['bank.debit', 'Direct debits nobody entered', 'In the bank, not in the books.'],
      ['bank.in', 'Money in that nobody wrote down', 'Customer payments at the bank with no entry.'],
      ['bank.out', 'Money out that nobody wrote down', 'Payments at the bank with no entry.'],
      ['bank.twice', 'Paid twice at the bank', 'The same bill paid a second time. The books have it once.'],
      ['books.twice', 'Entered twice in the books', 'The same thing written down a second time. The bank has it once.'],
      ['books.late', 'Written down, at the bank after the year ends', 'Timing only. These will be on next January\'s statement.'],
      ['books.uncashed', 'Checks written and not cashed yet', 'Timing only.'],
      ['books.notbank', 'In the books, never at the bank', 'Entries with no money behind them at the bank.'],
      ['proposed', 'Proposed matches, waiting for your yes or no', 'The program thinks these belong together and says why. They are not counted as matched until you agree.'],
      ['none', 'No reason yet', 'Lines without a match and without a reason.'],
    ];
    const map = new Map(defs.map(([key, label, about]) => [key, { key, label, about, cents: 0, groups: [], lines: [] }]));
    for (const m of d.matches) {
      if (!m.diff) continue;
      let k = 'diff.other';
      if (m.rule === 'card') k = 'fees.card'; else if (m.rule === 'intl-fee') k = 'fees.intl';
      else if (/part still owed/.test(m.issue || '')) k = 'short';
      else if (/not written down/.test(m.issue || '')) k = 'unwritten';
      else if (/typed|amount|date|number|deposit-off/.test(m.rule) || /typed/.test(m.issue || '')) k = 'typed';
      const bk = map.get(k); bk.cents += m.diff; bk.groups.push(m);
    }
    let lastYear = 0; const lastYearLines = [];
    for (const m of d.proposals) { const bk = map.get('proposed'); bk.cents += m.diff; bk.groups.push(m); }
    const put = (id, isB) => {
      if (d.propOf.has(id)) return;
      const l = line(id), inf = infoOf(id); let k;
      if (isB) {
        if (inf.tag === 'last-year') { lastYear += l.c; lastYearLines.push(id); return; }
        k = inf.tag === 'bank-charge' ? 'bank.charge' : inf.tag === 'interest' ? 'bank.interest' : inf.tag === 'twice' ? 'bank.twice' : inf.tag === 'none' ? 'none' : inf.series ? 'bank.debit' : l.c >= 0 ? 'bank.in' : 'bank.out';
      } else k = inf.tag === 'twice' ? 'books.twice' : inf.tag === 'next-year' ? 'books.late' : inf.tag === 'uncashed' ? 'books.uncashed' : inf.tag === 'none' ? 'none' : 'books.notbank';
      const bk = map.get(k); bk.cents += isB ? l.c : -l.c; bk.lines.push(id);
    };
    for (const b of d.openBank) put(b.id, true);
    for (const e of d.openBooks) put(e.id, false);
    const openingBank = Y.meta.openingBank, closingBank = Y.meta.closingBank;
    const openingBooks = openingBank + lastYear;
    const closingBooks = openingBooks + sum(Y.books, e => e.c);
    const list = [...map.values()].filter(b => b.groups.length || b.lines.length);
    const left = closingBank - closingBooks - sum(list, b => b.cents);
    const waiting = map.get('proposed').groups.length + map.get('none').lines.length;
    return { list, openingBank, closingBank, openingBooks, closingBooks, lastYear, lastYearLines, left, waiting, ok: left === 0 && waiting === 0 };
  }

  // ---------- doing things ----------
  function commit(fn, msg, snd) {
    history.push(JSON.stringify(S)); if (history.length > 200) history.shift();
    const before = D ? D.left : 0;
    fn(); S.seq++;
    derive(); save(); render();
    if (before > 0 && D.left === 0) { toast('Nothing left to look at. Page 3 shows that it adds up; page 5 is the page to hand over.'); if (window.Sound) Sound.done(); return; }
    if (msg) toast(msg);
    if (snd && window.Sound) Sound[snd]();
  }
  function undo() {
    if (!history.length) return toast('Nothing to undo');
    S = JSON.parse(history.pop()); derive(); save(); loadItem(); render(); toast('Undone'); Sound.back();
  }
  let saveTimer = null, SIG = '';
  function save() {
    if (FILM) return;
    S.savedAt = new Date().toISOString(); S.sig = SIG;
    try { localStorage.setItem('tern.state.' + Y.year, JSON.stringify(S)); } catch (e) { /* private window */ }
    const el = $('#saved'); el.textContent = 'saving'; el.classList.add('busy');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      fetch('/api/state', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(S) })
        .then(r => { el.textContent = r.ok ? 'saved' : 'saved here only'; el.classList.remove('busy'); })
        .catch(() => { el.textContent = 'saved here only'; el.classList.remove('busy'); });
    }, 250);
  }
  let toastTimer = null;
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 2200); }

  function loadItem() {
    const it = curItem();
    ui.selB = new Set(it ? it.bank.filter(i => !D.matchOf.has(i)) : []);
    ui.selE = new Set(it ? it.books.filter(i => !D.matchOf.has(i)) : []);
    ui.editing = null;
  }
  function nextItem(fromKey) {
    const q = D.queue; let i = q.findIndex(x => x.key === fromKey); if (i < 0) i = ui._qi || 0;
    for (let k = 0; k < q.length; k++) { const it = q[(i + k) % q.length]; if (!it.done && it.key !== fromKey) { ui.qkey = it.key; return; } }
    ui.qkey = q.length ? q[Math.min(i, q.length - 1)].key : null;
  }
  function matchPicked() {
    const bs = [...ui.selB], es = [...ui.selE];
    if (!bs.length || !es.length) { toast(!bs.length && !es.length ? 'Nothing is picked' : `Pick the ${bs.length ? "books'" : "bank's"} side as well: → to move across, space to pick`); Sound.no(); return; }
    const key = ui.qkey; ui._qi = D.queue.findIndex(x => x.key === key);
    const same = (a, b) => a.length === b.length && a.every(x => b.includes(x));
    const prop = D.proposals.find(p => same(p.bank, bs) && same(p.books, es));
    const diff = sumIds(bs) - sumIds(es);
    commit(() => {
      if (prop) S.accepted[prop.id] = true;
      else {
        for (const p of D.proposals) if (p.bank.concat(p.books).some(i => bs.includes(i) || es.includes(i))) S.undone[p.id] = true;
        const it = curItem();
        const tk = diff ? typoKind(sumIds(bs), sumIds(es)) : null;
        const why = (it && it.note ? it.note + ' ' : '') + `Matched by hand: ${plural(bs.length, 'bank line')} and ${plural(es.length, 'entry', 'entries')}` + (diff === 0 ? ', the same amount to the cent.' : `, the bank ${money(Math.abs(diff))} ${diff > 0 ? 'more' : 'less'} than the books${tk ? ' (' + tk + ')' : ''}.`);
        S.manual.push({ id: 'H' + String(S.manual.length + 1 + S.seq).padStart(4, '0'), bank: bs.sort(), books: es.sort(), why, note: it ? it.note || '' : '', at: new Date().toISOString() });
        for (const i of bs.concat(es)) delete S.settled[i];
      }
      derive(); nextItem(key);
    }, diff === 0 ? 'Matched' : `Matched, with ${money(Math.abs(diff))} between them`, 'match');
    loadItem(); render();
  }
  function settle() {
    const it = curItem(); if (!it) return;
    ui._qi = D.queue.findIndex(x => x.key === it.key);
    if (it.kind === 'proposal') {
      commit(() => { S.undone[it.m.id] = true; derive(); const k = it.bank.concat(it.books).find(i => D.queue.some(q => q.key === i)); if (k) ui.qkey = k; }, 'Left open. Its lines are on the list, each on its own.', 'back');
      loadItem(); render(); return;
    }
    if (it.tag === 'none' && !it.note) { toast('Say why first: n to write a note'); Sound.no(); return; }
    const ids = it.bank.concat(it.books);
    if (it.done) { commit(() => { ids.forEach(i => delete S.settled[i]); }, 'Back on the list', 'back'); return; }
    commit(() => { ids.forEach(i => { S.settled[i] = true; }); derive(); nextItem(it.key); }, ids.length > 1 ? `${ids.length} lines agreed, left as they are` : 'Agreed, left as it is', 'settle');
    loadItem(); render();
  }
  function takeApart(m) {
    if (!m) return;
    commit(() => {
      if (m.by === 'orla') S.manual = S.manual.filter(h => h.id !== m.id);
      else { S.undone[m.id] = true; delete S.accepted[m.id]; }
      delete S.checked[m.id];
    }, `Taken apart: ${plural(m.bank.length + m.books.length, 'line')} back on the list`, 'back');
  }
  // what would bring the difference to nothing: one open line of exactly that amount,
  // or the only set of the same party's open lines that adds up to it
  function closer() {
    const bs = [...ui.selB], es = [...ui.selE];
    if (!bs.length && !es.length) return null;
    const diff = sumIds(bs) - sumIds(es); if (diff === 0) return null;
    const names = Y.meta.names || {};
    const party = id => { const l = line(id); return isBank(id) ? (names[l.name] || l.name || '') : (l.who || ''); };
    const P = new Set(bs.concat(es).map(party).filter(x => x && x !== 'Shop'));
    const picked = bs.concat(es), day = sum(picked, i => dayOf(line(i).date)) / picked.length;
    const near = l => Math.abs(dayOf(l.date) - day);
    const found = [];
    for (const side of ['books', 'bank']) {
      const want = side === 'books' ? diff : -diff;
      const pool = (side === 'books' ? D.openBooks : D.openBank).filter(l => !ui.selB.has(l.id) && !ui.selE.has(l.id));
      const ones = pool.filter(l => l.c === want).sort((a, b) => (P.has(party(b.id)) - P.has(party(a.id))) || near(a) - near(b));
      if (ones.length) { const same = ones.filter(l => P.has(party(l.id))); found.push({ ids: [ones[0].id], side, same: P.has(party(ones[0].id)), ways: same.length || ones.length }); continue; }
      const mine = pool.filter(l => P.has(party(l.id)) && Math.sign(l.c) === Math.sign(want)).sort((a, b) => near(a) - near(b)).slice(0, 14);
      const sets = [];
      (function go(i, left, acc) {
        if (sets.length > 4) return;
        if (left === 0 && acc.length > 1) { sets.push(acc.slice()); return; }
        if (i >= mine.length || acc.length >= 6) return;
        if (Math.abs(left) >= Math.abs(mine[i].c)) { acc.push(mine[i].id); go(i + 1, left - mine[i].c, acc); acc.pop(); }
        go(i + 1, left, acc);
      })(0, want, []);
      if (sets.length) { sets.sort((a, b) => a.length - b.length); found.push({ ids: sets[0], side, same: true, ways: sets.length }); }
    }
    if (!found.length) return null;
    found.sort((a, b) => (b.same - a.same) || (a.ids.length - b.ids.length) || ((bs.length ? a.side === 'books' : a.side === 'bank') ? -1 : 1));
    return found[0];
  }
  function toggleLine(id) {
    if (D.matchOf.has(id)) { toast('That line is in a match. u takes the match apart.'); Sound.no(); return; }
    const set = isBank(id) ? ui.selB : ui.selE;
    if (set.has(id)) set.delete(id); else set.add(id);
    Sound.pick(set.has(id)); render();
  }

  // ---------- drawing ----------
  function bankRows() { return rowsFor(Y.bank, D.openBank); }
  function bookRows() { return rowsFor(Y.books, D.openBooks); }
  function rowsFor(all, open) {
    let list = ui.all ? all : open;
    const f = ui.filter.trim().toLowerCase();
    if (f) list = list.filter(l => (l.id + ' ' + (l.text || '') + ' ' + (l.who || '') + ' ' + (l.ref || '') + ' ' + (l.kind || '') + ' ' + (l.by || '') + ' ' + plain(l.c) + ' ' + l.date).toLowerCase().includes(f));
    return list;
  }
  function render() {
    renderTop();
    const main = $('#main');
    const keep = {}; $$('[data-scroll]', main).forEach(el => { keep[el.dataset.scroll] = el.scrollTop; });
    main.className = 'focus-' + ui.focus;
    main.innerHTML = ui.view === 'todo' ? viewTodo() : ui.view === 'matched' ? viewMatched() : ui.view === 'proof' ? viewProof() : ui.view === 'owner' ? viewOwner() : viewReport();
    $$('[data-scroll]', main).forEach(el => { if (keep[el.dataset.scroll] != null) el.scrollTop = keep[el.dataset.scroll]; });
    $$('.cur', main).forEach(el => { if (el.closest('[data-scroll]')) el.scrollIntoView({ block: 'nearest' }); });
    if (ui.view === 'todo' && ui._reveal) { const el = $('.row.sel', main); if (el) el.scrollIntoView({ block: 'center' }); const e2 = $('.pane.books .row.sel', main); if (e2) e2.scrollIntoView({ block: 'center' }); ui._reveal = false; }
    const inp = $('[data-autofocus]', main); if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    renderKeys();
    $('#overlay').hidden = !ui.help; if (ui.help) $('#overlay').innerHTML = helpHtml();
  }
  function renderTop() {
    $('#yearline').textContent = `the bank and the books, ${Y.year}`;
    const serious = Y.findings.filter(f => f.level === 'serious').length;
    const tabs = [
      ['todo', '1', 'To look at', D.left ? `<span class="count hot">${D.left}</span>` : '<span class="count done">done</span>'],
      ['matched', '2', 'Matched', `<span class="count">${D.matches.length}</span>`],
      ['proof', '3', 'Adds up', D.buckets.ok ? '<span class="count done">to the cent</span>' : `<span class="count">${D.buckets.left ? money(D.buckets.left) + ' off' : D.buckets.waiting + ' waiting'}</span>`],
      ['owner', '4', 'Tell the owner', serious ? `<span class="count hot">${serious}</span>` : '<span class="count done">nothing</span>'],
      ['report', '5', 'For the accountant', ''],
    ];
    $('#tabs').innerHTML = tabs.map(t => `<button class="tab ${ui.view === t[0] ? 'on' : ''}" data-view="${t[0]}"><kbd>${t[1]}</kbd>${t[2]} ${t[3]}</button>`).join('');
    const total = Y.bank.length + Y.books.length;
    const hand = sum(D.matches.filter(m => m.by === 'orla' || m.conf !== 'sure'), m => m.bank.length + m.books.length);
    const matched = D.matchOf.size - hand;
    const settled = D.openBank.concat(D.openBooks).filter(l => S.settled[l.id]).length;
    const openN = total - D.matchOf.size - settled;
    $('#progress').innerHTML = `<span><b>${matched.toLocaleString('en-US')}</b> of ${total.toLocaleString('en-US')} lines matched when the year opened${hand ? `, <b>${hand}</b> by you` : ''}${settled ? `, <b>${settled}</b> agreed` : ''}; <b>${openN}</b> open</span>
      <span class="bar" title="matched / by you / agreed"><i class="m" style="width:${matched / total * 100}%"></i><i class="h" style="width:${hand / total * 100}%"></i><i class="s" style="width:${settled / total * 100}%"></i></span>`;
    $('#soundbtn').classList.toggle('off', !S.sound);
  }
  const KEYOF = { space: ' ', enter: 'Enter', 'a b c': 'a', esc: 'Escape' };
  const K = (k, t) => { const key = KEYOF[k] || (k.length === 1 ? k : ''); return `<span class="k ${key ? 'can' : ''}" data-k="${esc(k.split(' ')[0])}" ${key ? `data-key="${esc(key)}"` : ''}><kbd>${k}</kbd>${t}</span>`; };
  function renderKeys() {
    let h = '';
    if (ui.view === 'todo') h = K('↑ ↓', 'move') + K('← →', 'list, bank, books') + K('space', 'pick a line') + K('enter', 'match what is picked') + K('x', 'agree, leave as it is') + K('a b c', 'try an answer') + K('g', 'close the difference') + K('n', 'note') + K('o', ui.all ? 'open lines only' : 'show every line') + K('/', 'find') + K('u', 'take apart');
    else if (ui.view === 'matched') h = K('↑ ↓', 'move') + K('space', 'page is right, next') + K('← →', 'page') + K('f', 'kind') + K('/', 'find') + K('u', 'take apart');
    else if (ui.view === 'proof') h = K('↑ ↓', 'move, and see the lines behind the number');
    else if (ui.view === 'owner') h = K('↑ ↓', 'next');
    else h = K('p', 'print or save as PDF') + K('d', 'download matches.json');
    $('#keys').innerHTML = h + '<span class="sp"></span>' + K('z', 'undo') + K('1-5', 'pages') + K('?', 'all keys');
  }
  function flashKey(k) { const el = $(`#keys .k[data-k="${k}"]`); if (!el) return; el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 260); }

  const amt = c => `<span class="num ${c < 0 ? 'neg' : ''}">${plain(c)}</span>`;
  function bankRowHtml(b, i) {
    const m = D.matchOf.get(b.id), it = curItem();
    const cls = ['row', ui.selB.has(b.id) ? 'sel' : '', i === ui.bi ? 'cur' : '', m ? 'matched' : '', it && it.bank.includes(b.id) ? 'item' : '', S.settled[b.id] && !m ? 'settled' : '', it && it.answers && it.answers.some(a => a.ids.includes(b.id)) ? 'cand' : ''].join(' ');
    return `<div class="${cls}" data-line="${b.id}" data-i="${i}"><span class="x"></span><span class="id">${b.id}</span><span class="d">${niceDate(b.date)}</span><span class="tx">${esc(b.text)}${m ? `<small>${esc(famLabel(m))}</small>` : ''}</span><span class="am">${amt(b.c)}</span></div>`;
  }
  function bookRowHtml(e, i) {
    const m = D.matchOf.get(e.id), it = curItem();
    const cand = it && it.answers && it.answers.some(a => a.ids.includes(e.id));
    const cls = ['row', ui.selE.has(e.id) ? 'sel' : '', i === ui.ei ? 'cur' : '', m ? 'matched' : '', it && it.books.includes(e.id) ? 'item' : '', S.settled[e.id] && !m ? 'settled' : '', cand ? 'cand' : ''].join(' ');
    const what = e.who && e.who !== 'Shop' ? `${esc(e.who)} <small>${esc(e.ref || e.note || e.kind)}</small>` : `${esc(cap(e.kind))}${e.note ? ` <small>${esc(e.note)}</small>` : ''}`;
    return `<div class="${cls}" data-line="${e.id}" data-i="${i}"><span class="x"></span><span class="id">${e.id}</span><span class="d">${niceDate(e.date)}</span><span class="tx">${what}</span><span class="by">${esc(e.by)}</span><span class="am">${amt(e.c)}</span></div>`;
  }
  const famLabel = m => (FAMILY.find(f => f[0] === m.fam) || [0, ''])[1];

  function viewTodo() {
    const q = D.queue, it = curItem();
    let qh = '', sec = null;
    q.forEach(x => {
      const s = x.routine ? 'Nothing to decide, only to see' : 'To think about, biggest first';
      if (s !== sec) { qh += `<div class="qsec"><h3>${s}</h3></div>`; sec = s; }
      qh += `<div class="qi ${x.key === ui.qkey ? 'cur' : ''} ${x.done ? 'done' : ''}" data-q="${esc(x.key)}">
        <div class="t">${esc(x.title)}</div><div class="a num">${money(x.amount)}</div>
        <div class="l"><span class="pill ${x.pill[0]}">${esc(x.pill[1])}</span><span class="r">${esc(x.label)}${x.kind === 'proposal' && x.m.diff ? ', ' + money(Math.abs(x.m.diff)) + ' between them' : ''}</span></div></div>`;
    });
    const br = bankRows(), er = bookRows();
    ui.bi = Math.max(0, Math.min(ui.bi, br.length - 1)); ui.ei = Math.max(0, Math.min(ui.ei, er.length - 1));
    const sb = sumIds([...ui.selB]), se = sumIds([...ui.selE]), nb = ui.selB.size, ne = ui.selE.size, diff = sb - se;
    let hint, cls;
    if (!nb && !ne) { hint = 'Nothing picked'; cls = 'idle'; }
    else if (!nb || !ne) { hint = `Nothing picked from the ${nb ? 'books' : 'bank'}`; cls = 'off'; }
    else if (diff === 0) { hint = 'Agrees to the cent'; cls = 'zero'; }
    else { const tk = typoKind(sb, se); hint = tk ? `Looks like ${tk}` : `The bank has ${diff > 0 ? 'more' : 'less'}`; cls = 'off'; }
    const cl = ui._closer = closer();
    const clHtml = cl ? `<div class="closer" data-key="g"><kbd>g</kbd> picks ${cl.side === 'books' ? 'from the books' : 'from the bank'}: ${cl.ids.map(id => `<span class="id">${id}</span> ${esc(nameOf(id))} <b class="num">${plain(line(id).c)}</b>`).join(' + ')} ${cl.ids.length > 1 ? 'add up to exactly that' : 'is exactly that'}${cl.same ? '' : ', but under another name'}${cl.ways > 1 ? `; ${cl.ways === 5 ? 'several' : cl.ways} ways fit, so look before you match` : ''}</div>` : '';
    let caseHtml;
    if (!it) caseHtml = `<div class="case"><div class="hd"><h2>Nothing left to look at</h2></div><p class="why">Every line is matched or has a reason. See page 3 for the proof and page 5 for what to hand over.</p></div>`;
    else {
      const ans = (it.answers || []).map((a, i) => `<div class="ans" data-key="${'abc'[i]}"><kbd>${'abc'[i]}</kbd><span class="pill ${a.sure === 'likely' ? 'likely' : 'unsure'}">${a.sure === 'likely' ? 'likely' : 'not sure'}</span><span>${a.ids.map(id => `<span class="id">${id}</span> ${niceDate(line(id).date)} ${esc(nameOf(id))} <b class="num">${plain(line(id).c)}</b>`).join(' + ')}</span><span style="color:var(--ink-2)">${esc(a.why)}${a.difference_cents ? ', ' + money(Math.abs(a.difference_cents)) + ' between them' : ''}</span></div>`).join('');
      const noteHtml = ui.editing === 'note' ? `<div class="note"><input data-autofocus data-note value="${esc(it.note || '')}" placeholder="Why it stands alone, or what to ask. Enter keeps it."></div>` : it.note ? `<div class="note">Your note: ${esc(it.note)}</div>` : '';
      let ctxHtml = '';
      const tw = it.kind === 'open' && Y.open[it.key] && Y.open[it.key].twin;
      if (tw) {
        const tm = D.matchOf.get(tw);
        const mini = id => { const l = line(id); return `<div class="mini ${isBank(id) ? 'bk' : 'bo'} ${id === it.key ? 'this' : ''}"><span class="id">${id}</span><span>${niceDate(l.date)}</span><span class="tx">${esc(isBank(id) ? l.text : l.who + ' ' + (l.ref || l.note || l.kind))}</span><span>${isBank(id) ? '' : esc(l.by)}</span><span class="num">${plain(l.c)}</span><span class="tag">${id === it.key ? 'this one, alone' : id === tw ? 'the same thing, matched' : 'what it is matched to'}</span></div>`; };
        const ids = tm ? tm.bank.concat(tm.books) : [tw];
        ctxHtml = `<div class="ctx">${ids.concat([it.key]).map(mini).join('')}</div>`;
      }
      const acts = it.kind === 'proposal'
        ? `<button class="act yes" data-key="Enter"><kbd>enter</kbd> Yes, match them</button><button class="act" data-key="x"><kbd>x</kbd> No, leave them open</button><span><kbd>space</kbd> change what is picked</span>`
        : `<button class="act ${it.done ? '' : 'yes'}" data-key="x"><kbd>x</kbd> ${it.done ? 'Put it back on the list' : 'Agree, leave ' + (it.bank.length + it.books.length > 1 ? 'them as they are' : 'it as it is')}</button><button class="act" data-key="n"><kbd>n</kbd> Note</button><span><kbd>→</kbd> <kbd>space</kbd> or a click picks what it belongs with, then <kbd>enter</kbd></span>`;
      const fresh = ui._lastCase !== it.key; ui._lastCase = it.key;
      caseHtml = `<div class="case ${fresh ? 'rise' : ''}" data-case="${esc(it.key)}"><div class="hd"><h2>${esc(it.label)}: ${esc(it.title)}</h2><span class="pill ${it.pill[0]}">${esc(it.pill[1])}</span><b class="num" style="font-size:20px">${money(it.amount)}</b></div>
        <p class="why">${esc(it.why)}</p>${ctxHtml}${ans ? `<div class="answers"><h3 style="margin-bottom:2px">Most likely answers</h3>${ans}</div>` : ''}${noteHtml}<div class="acts">${acts}</div></div>`;
    }
    const filt = ui.editing === 'filter' || ui.filter ? `<input data-filter ${ui.editing === 'filter' ? 'data-autofocus' : ''} value="${esc(ui.filter)}" placeholder="find">` : '';
    return `<div class="view bench">
      <div class="queue"><div class="qhead"><h2>${D.left ? plural(D.left, 'thing') + ' to look at' : 'All looked at'}</h2><p>${D.matches.length} matches were made before you sat down. This is what is left, the money that needs thought first.</p></div>
        <div class="qlist" data-scroll="q">${qh}</div></div>
      <div class="work">${caseHtml}
        <div class="panes">
          <div class="pane bank"><div class="ph"><b>The bank</b><span>${ui.all ? 'every line' : plural(D.openBank.length, 'open line')}</span><span class="here">you are here</span><span class="sp"></span>${filt}</div><div class="rows" data-scroll="b">${br.map(bankRowHtml).join('') || '<div class="empty">Nothing open on this side.</div>'}</div></div>
          <div class="pane books"><div class="ph"><b>The books</b><span>${ui.all ? 'every entry' : plural(D.openBooks.length, 'open entry', 'open entries')}</span><span class="here">you are here</span><span class="sp"></span></div><div class="rows" data-scroll="e">${er.map(bookRowHtml).join('') || '<div class="empty">Nothing open on this side.</div>'}</div></div>
        </div>
        <div class="tray">${clHtml}<div class="side bk"><b class="num">${nb ? money(sb) : '·'}</b><span>${nb ? plural(nb, 'bank line') + ' picked' : 'the bank'}</span></div>
          <div class="diff ${cls} ${nb && ne ? 'go' : ''}" ${nb && ne ? 'data-key="Enter" title="Match what is picked"' : ''}><b class="num">${nb || ne ? money(diff) : '·'}</b><span>${nb || ne ? 'bank less books. ' : ''}${esc(hint)}${nb && ne ? '. <u>Match</u> <kbd>enter</kbd>' : ''}</span></div>
          <div class="side bo"><b class="num">${ne ? money(se) : '·'}</b><span>${ne ? plural(ne, 'entry', 'entries') + ' picked' : 'the books'}</span></div></div>
      </div></div>`;
  }

  // ---------- matched ----------
  function matchedList() {
    const order = new Map(FAMILY.map((f, i) => [f[0], i]));
    const firstSeq = m => B.get(m.bank[0]).seq;
    let l = D.matches.slice().sort((a, b) => order.get(a.fam) - order.get(b.fam) || firstSeq(a) - firstSeq(b));
    if (ui.mfilter === 'diff') l = l.filter(m => m.diff); else if (ui.mfilter === 'you') l = l.filter(m => m.by === 'orla' || m.conf !== 'sure'); else if (ui.mfilter !== 'all') l = l.filter(m => m.fam === ui.mfilter);
    const q = (ui.mq || '').trim().toLowerCase();
    if (q) l = l.filter(m => (m.bank.concat(m.books).map(id => { const x = line(id); return id + ' ' + (x.text || '') + ' ' + (x.who || '') + ' ' + (x.ref || '') + ' ' + plain(x.c) + ' ' + (x.by || ''); }).join(' ') + ' ' + m.why).toLowerCase().includes(q));
    return l;
  }
  const bl = id => { const b = B.get(id); return `<span class="ln"><span class="id">${b.id}</span> ${niceDate(b.date)} · ${esc(b.text)} <span class="num">${plain(b.c)}</span></span>`; };
  const el = id => { const e = E.get(id); return `<span class="ln"><span class="id">${e.id}</span> ${niceDate(e.date)} · ${esc(e.who && e.who !== 'Shop' ? e.who + ' ' + (e.ref || e.note || '') : cap(e.kind))} <span class="num">${plain(e.c)}</span></span>`; };
  function viewMatched() {
    const l = matchedList(), pages = Math.max(1, Math.ceil(l.length / PAGE));
    ui.mpage = Math.max(0, Math.min(ui.mpage, pages - 1));
    const page = l.slice(ui.mpage * PAGE, ui.mpage * PAGE + PAGE);
    ui.mi = Math.max(0, Math.min(ui.mi, page.length - 1));
    const rows = page.map((m, i) => {
      const cur = i === ui.mi;
      const b = cur ? m.bank.map(bl).join('') : bl(m.bank[0]) .replace('</span></span>', `</span>${m.bank.length > 1 ? ` <small>and ${m.bank.length - 1} more, ${plain(sumIds(m.bank))}</small>` : ''}</span>`);
      const e = cur ? m.books.map(el).join('') : m.books.length > 1 ? `<span class="ln">${m.books.length} entries <span class="num">${plain(sumIds(m.books))}</span></span>` : el(m.books[0]);
      const pill = (m.by === 'orla' ? '<span class="pill hand">by hand</span>' : m.conf !== 'sure' ? '<span class="pill likely">you agreed</span>' : '') + (m.bank.some(id => Y.flagged.has(id)) ? ' <span class="pill none" title="These lines agree with each other, but see Tell the owner">see page 4</span>' : '');
      return `<div class="mrow ${cur ? 'cur' : ''} ${S.checked[m.id] ? 'ok' : ''} ${ui._intro ? '' : 'in'}" style="${ui._intro ? '' : 'animation-delay:' + (i * 28) + 'ms'}" data-m="${m.id}" data-i="${i}"><div><span class="tick" data-tick="${m.id}" title="Checked by you"></span></div><div>${esc(famLabel(m))} ${pill}${cur ? '<button class="mini-act" data-key="u"><kbd>u</kbd> take apart</button>' : ''}</div><div class="b">${b}</div><div class="e">${e}</div><div class="df num ${m.diff ? '' : 'z'}">${m.diff ? signed(m.diff) : '0.00'}</div><div class="y">${esc(m.why)}</div></div>`;
    }).join('');
    const counts = new Map(); D.matches.forEach(m => counts.set(m.fam, (counts.get(m.fam) || 0) + 1));
    const chips = [['all', 'All', D.matches.length], ['diff', 'With a difference', D.matches.filter(m => m.diff).length], ['you', 'Decided by you', D.matches.filter(m => m.by === 'orla' || m.conf !== 'sure').length]].concat(FAMILY.filter(f => f[0] !== 'hand').map(f => [f[0], f[1], counts.get(f[0]) || 0])).filter(c => c[2] || c[0] === 'all')
      .map(c => `<button class="chip ${ui.mfilter === c[0] ? 'on' : ''}" data-chip="${c[0]}">${c[1]}<i>${c[2]}</i></button>`).join('');
    const dots = []; for (let p = 0; p < pages; p++) { const pg = l.slice(p * PAGE, p * PAGE + PAGE); dots.push(`<i class="${pg.every(m => S.checked[m.id]) ? 'ok' : ''} ${p === ui.mpage ? 'cur' : ''}" data-page="${p}" title="page ${p + 1}"></i>`); }
    const nChecked = l.filter(m => S.checked[m.id]).length;
    setTimeout(() => { ui._intro = true; }, 0);
    return `<div class="view matched-view"><div class="mhead"><h2>Matched before you sat down</h2><p>Each line says why. Read down the page, then <kbd>space</kbd> says the page is right and turns to the next.</p>${ui.editing === 'mq' || ui.mq ? `<input data-mq ${ui.editing === 'mq' ? 'data-autofocus' : ''} value="${esc(ui.mq || '')}" placeholder="find a name, number or amount" style="font:inherit;padding:4px 8px;border:1px solid var(--rule);border-radius:5px;width:230px">` : ''}<div class="chips">${chips}</div></div>
      <div class="mrows" data-scroll="m">${rows || '<div class="empty">Nothing of this kind.</div>'}</div>
      <div class="mfoot"><button data-key="ArrowLeft" title="Page back">‹</button><span>Page <b>${ui.mpage + 1}</b> of ${pages}</span><button data-key="ArrowRight" title="Next page">›</button><div class="pages">${dots.join('')}</div><span style="margin-left:auto"><b>${nChecked}</b> of ${l.length} checked by you</span><button class="act yes" data-key=" "><kbd>space</kbd> This page is right, next</button></div></div>`;
  }

  // ---------- adds up ----------
  function proofRows() {
    const bk = D.buckets;
    const rows = [{ k: 'books', total: true, first: true, label: 'The books say, at the end of the year', v: bk.closingBooks }];
    for (const b of bk.list) rows.push({ k: b.key, label: b.label, about: b.about, v: b.cents, n: b.groups.length + b.lines.length, b });
    rows.push({ k: 'bank', total: true, label: 'The bank says, at the end of the year', v: bk.closingBank });
    return rows;
  }
  function viewProof() {
    const bk = D.buckets, rows = proofRows();
    ui.li = Math.max(0, Math.min(ui.li, rows.length - 1));
    const maxAbs = Math.max(1, ...bk.list.map(b => Math.abs(b.cents)));
    const html = rows.map((r, i) => r.total
      ? `<div class="lrow total ${r.first ? 'first' : ''} ${i === ui.li ? 'cur' : ''}" data-l="${i}"><div class="l">${r.label}</div><div></div><div></div><div class="v num">${money(r.v)}</div></div>`
      : `<div class="lrow ${i === ui.li ? 'cur' : ''}" data-l="${i}"><div class="l">${r.v >= 0 ? 'add' : 'less'} <b>${esc(r.label)}</b></div><div class="n">${r.n} ${r.b.groups.length ? (r.n === 1 ? 'match' : 'matches') : (r.n === 1 ? 'line' : 'lines')}</div><div class="barc"><i class="${r.v >= 0 ? 'p' : 'm'}" style="width:${Math.max(1.5, Math.abs(r.v) / maxAbs * 50)}%"></i></div><div class="v num ${r.v < 0 ? 'neg' : ''}">${signed(r.v)}</div></div>`).join('');
    const ok = bk.ok;
    const r = rows[ui.li];
    let dr = '';
    if (r.k === 'books') {
      dr = `<h2>How the books' figure is reached</h2><p>The books do not carry a balance, so it is worked out.</p>
        <div class="dgroup"><div class="dl"><span></span><span></span><span class="tx">The bank's balance before its first line of the year<small>worked back from ${Y.bank[0].id}: ${money(Y.bank[0].bal)} after a line of ${money(Y.bank[0].c)}</small></span><span class="am num">${plain(bk.openingBank)}</span></div>
        ${bk.lastYearLines.map(id => { const b = B.get(id); return `<div class="dl bk"><span class="id">${b.id}</span><span>${niceDate(b.date)}</span><span class="tx">${esc(b.text)}<small>${/^CHECK/.test(b.text) ? 'written last December, already taken off in the books before the year began' : "belongs to last year's books, already counted there before the year began"}</small></span><span class="am num">${plain(b.c)}</span></div>`; }).join('')}
        <div class="dl"><span></span><span></span><span class="tx"><b>The books at the start of the year</b></span><span class="am num"><b>${plain(bk.openingBooks)}</b></span></div>
        <div class="dl bo"><span></span><span></span><span class="tx">All ${Y.books.length.toLocaleString('en-US')} entries of the year, added up</span><span class="am num">${plain(sum(Y.books, e => e.c))}</span></div>
        <div class="dl"><span></span><span></span><span class="tx"><b>The books at the end of the year</b></span><span class="am num"><b>${plain(bk.closingBooks)}</b></span></div></div>`;
    } else if (r.k === 'bank') {
      const lastB = Y.bank[Y.bank.length - 1];
      dr = `<h2>The bank's figure</h2><p>The balance printed after the last line of the statement.${Y.meta.statementOk ? ' The statement was added up line by line from the opening balance and every printed balance is right.' : ' Careful: the printed balances on the statement do not all follow from the amounts.'}</p>
        <div class="dgroup"><div class="dl"><span></span><span></span><span class="tx">Balance before the first line</span><span class="am num">${plain(bk.openingBank)}</span></div><div class="dl bk"><span></span><span></span><span class="tx">All ${Y.bank.length} lines of the year, added up</span><span class="am num">${plain(sum(Y.bank, b => b.c))}</span></div>
        <div class="dl bk"><span class="id">${lastB.id}</span><span>${niceDate(lastB.date)}</span><span class="tx">${esc(lastB.text)}<small>last line; balance after it</small></span><span class="am num"><b>${plain(bk.closingBank)}</b></span></div></div>`;
    } else {
      const b = r.b;
      dr = `<h2>${esc(b.label)}: ${signed(b.cents)}</h2><p>${esc(b.about)}</p>` +
        b.groups.map(m => `<div class="dgroup"><div class="gh"><span>${esc(m.why)}</span><b class="num" style="margin-left:14px">${signed(m.diff)}</b></div>${m.bank.map(dlB).join('')}${m.books.map(dlE).join('')}</div>`).join('') +
        (b.lines.length ? `<div class="dgroup">${b.lines.map(id => isBank(id) ? dlB(id, true) : dlE(id, true)).join('')}</div>` : '');
    }
    return `<div class="view proof"><div class="ladder" data-scroll="l"><h2>From the books to the bank, every cent</h2>
      <p class="lead">Start from what the books say. Add what the bank knows and the books do not, take off what the books have and the bank does not. What comes out has to be the bank's balance. Each number opens the lines behind it.</p>
      ${html}
      <div class="lrow total left ${bk.left ? 'bad' : ''}" style="border-top:1px solid var(--rule)"><div class="l">${bk.left ? 'The statement does not add up by' : 'Left over, not accounted for'}${!bk.left && bk.waiting ? `<small>every cent has a place; ${plural(bk.waiting, 'item')} above still ${bk.waiting === 1 ? 'waits' : 'wait'} for your yes or no</small>` : ''}</div><div></div><div></div><div class="v num">${bk.left ? money(bk.left) : '$0.00 ✓'}</div></div>
      </div><div class="drawer" data-scroll="d">${dr}</div></div>`;
  }
  function dlB(id, why) { const b = B.get(id); return `<div class="dl bk"><span class="id">${b.id}</span><span>${niceDate(b.date)}</span><span class="tx">${esc(b.text)}${why === true ? `<small>${esc(infoOf(id).why)}</small>` : ''}</span><span class="am num">${plain(b.c)}</span></div>`; }
  function dlE(id, why) { const e = E.get(id); return `<div class="dl bo"><span class="id">${e.id}</span><span>${niceDate(e.date)}</span><span class="tx">${esc(e.who && e.who !== 'Shop' ? e.who + ' ' + (e.ref || e.note) : cap(e.kind))} <span style="color:var(--ink-3)">${esc(e.by)}</span>${why === true ? `<small>${esc(infoOf(id).why)}</small>` : ''}</span><span class="am num">${plain(e.c)}</span></div>`; }

  // ---------- tell the owner ----------
  function viewOwner() {
    const f = Y.findings; ui.oi = Math.max(0, Math.min(ui.oi, f.length - 1));
    const serious = f.filter(x => x.level === 'serious');
    const card = (x, i) => {
      const pill = x.level === 'serious' ? '<span class="pill none">Not a mistake</span>' : x.level === 'ask' ? '<span class="pill likely">Worth a question</span>' : '<span class="pill sure">Looked at, nothing wrong</span>';
      const hotAcct = b => b.acct && x.level === 'serious' ? esc(b.text.replace(/\.\.\d+$/, '')) + `<b style="color:var(--bad)">..${b.acct}</b>` : esc(b.text);
      const bankTr = id => { const b = B.get(id); return `<tr><td class="id">${b.id}</td><td>${niceDate(b.date)}</td><td>${hotAcct(b)}</td><td class="am num">${plain(b.c)}</td></tr>`; };
      let lines = '';
      const paired = x.bank.length && x.books.length && x.bank.every(id => { const m = D.matchOf.get(id); return m && m.books.some(e => x.books.includes(e)); });
      if (paired) {
        lines = `<div class="lines"><table><tr><th>bank</th><th>date</th><th>what the bank printed</th><th style="text-align:right">amount</th><th>books</th><th>written down as</th><th>by</th></tr>` + x.bank.map(id => { const b = B.get(id), m = D.matchOf.get(id), es = m.books.filter(e => x.books.includes(e)).map(e => E.get(e));
          return `<tr><td class="id">${b.id}</td><td>${niceDate(b.date)}</td><td>${hotAcct(b)}</td><td class="am num">${plain(b.c)}</td><td class="id">${es.map(e => e.id).join(' ')}</td><td>${es.map(e => esc(e.ref || e.note || e.kind)).join(', ')}</td><td><b>${es.map(e => esc(e.by)).join(', ')}</b></td></tr>`; }).join('') +
          `<tr><td></td><td></td><td style="text-align:right;color:var(--ink-3)">${x.bank.length} payments</td><td class="am num" style="border-top:1.5px solid var(--ink)">${plain(sum(x.bank, id => B.get(id).c))}</td><td></td><td></td><td></td></tr></table></div>`;
      } else if (x.bank.length || x.books.length) {
        lines = `<div class="lines"><table>${x.bank.length ? `<tr><th>bank</th><th>date</th><th>what the bank printed</th><th style="text-align:right">amount</th></tr>` + x.bank.map(bankTr).join('') : ''}
        ${x.books.length ? `<tr><th>books</th><th>date</th><th>what was written down</th><th style="text-align:right">amount</th></tr>` + x.books.map(id => { const e = E.get(id); return `<tr><td class="id">${e.id}</td><td>${niceDate(e.date)}</td><td>${esc(e.who)} ${esc(e.ref)} <span style="color:var(--ink-3)">entered by</span> <b>${esc(e.by)}</b></td><td class="am num">${plain(e.c)}</td></tr>`; }).join('') : ''}</table></div>`;
      }
      for (const c of (x.compare || [])) lines += `<div class="cmp"><h3>${esc(c.title)}</h3><table>${c.bank.map(id => { const b = B.get(id); const m = D.matchOf.get(id); const es = m ? m.books.map(e => E.get(e)) : []; return `<tr><td class="id">${b.id}</td><td>${niceDate(b.date)}</td><td>${c.hot ? hotAcct(b) : esc(b.text)}</td><td class="am num">${plain(b.c)}</td><td style="color:var(--ink-2)">${es.map(e => esc((e.kind === 'expenses' ? 'expenses: ' + e.note : e.ref) + ', by ' + e.by)).join('; ')}</td></tr>`; }).join('')}${c.more ? `<tr><td></td><td></td><td style="color:var(--ink-3)">and ${c.more} more like these</td><td></td><td></td></tr>` : ''}</table></div>`;
      return `<div class="finding ${x.level} ${i === ui.oi ? 'cur' : ''}" data-f="${i}"><div class="fh"><h2>${esc(x.title)}</h2>${pill}</div><div class="fb"><div><p class="why">${esc(x.why)}</p>
        ${x.level !== 'cleared' && x.rests && x.rests.length && x.level === 'serious' ? `<h3 style="margin-top:16px">What it rests on</h3><ul>${x.rests.map(r => `<li>${esc(r)}</li>`).join('')}</ul>` : ''}
        ${x.next ? `<div class="next"><b>First:</b> ${esc(x.next)}</div>` : ''}</div><div>${lines}</div></div></div>`;
    };
    let html = '', sec = null;
    f.forEach((x, i) => {
      if (x.level !== sec) { sec = x.level; html += `<div class="osec"><h3>${sec === 'serious' ? 'More than a mistake' : sec === 'ask' ? 'Worth a question. Nobody is accused of anything here' : 'Looked odd, was checked, is fine'}</h3></div>`; }
      html += card(x, i);
    });
    return `<div class="view owner" data-scroll="o"><div class="inner"><h2 style="font-size:30px">${serious.length ? (serious.length === 1 ? 'One thing here is not a Friday afternoon mistake' : `${serious.length} things here are not Friday afternoon mistakes`) : 'Nothing here is more than a mistake'}</h2>
      <p class="lead">${serious.length ? 'Everything else that was wrong this year is ordinary: typed wrong, entered twice, forgotten. This is different, and it is set out below with what it rests on, so that it can be checked before anything is said to anyone.' : 'Everything that was wrong this year is ordinary: typed wrong, entered twice, forgotten. The matcher looked for payments to the wrong account, wages runs with an extra person and money to people here with nothing behind it, and found none.'}</p>
      ${html || ''}</div></div>`;
  }

  // ---------- for the accountant ----------
  function exportAnswer() {
    const matches = D.matches.map(m => ({ bank: m.bank, books: m.books, difference_cents: m.diff, why: m.why }));
    const only = l => ({ id: l.id, why: (S.notes[l.id] ? S.notes[l.id] + ' ' : '') + (D.propOf.has(l.id) ? 'Proposed match not yet agreed: ' + D.propOf.get(l.id).why : infoOf(l.id).why) });
    return { matches, only_in_bank: D.openBank.map(only), only_in_books: D.openBooks.map(only), tell_the_owner: Y.findings.filter(f => f.tell).map(f => ({ bank: f.bank, books: f.books, why: f.why })) };
  }
  function viewReport() {
    const bk = D.buckets, now = new Date();
    const famRows = FAMILY.map(f => { const ms = D.matches.filter(m => m.fam === f[0]); return ms.length ? `<tr><td>${f[1]}</td><td class="am">${ms.length}</td><td class="am">${sum(ms, m => m.bank.length)}</td><td class="am">${sum(ms, m => m.books.length)}</td><td class="am">${plain(sum(ms, m => sumIds(m.bank)))}</td><td class="am">${plain(sum(ms, m => m.diff))}</td></tr>` : ''; }).join('');
    const diffs = D.matches.filter(m => m.diff && m.rule !== 'card');
    const cards = D.matches.filter(m => m.rule === 'card');
    const serious = Y.findings.filter(f => f.level === 'serious'), ask = Y.findings.filter(f => f.level === 'ask'), cleared = Y.findings.filter(f => f.level === 'cleared');
    const openRow = l => `<tr><td class="idl">${l.id}</td><td>${niceDate(l.date)}</td><td>${esc(isBank(l.id) ? l.text : (l.who + ' ' + (l.ref || l.note || l.kind)))}</td><td class="am">${plain(l.c)}</td><td class="w">${esc((S.notes[l.id] ? 'Note: ' + S.notes[l.id] + '. ' : '') + (D.propOf.has(l.id) ? 'Proposed, not yet agreed: ' + D.propOf.get(l.id).why : infoOf(l.id).why))}</td></tr>`;
    const todo = [];
    for (const b of bk.list) {
      if (b.key === 'typed') b.groups.forEach(m => todo.push(`Correct ${m.books.join(', ')}: ${m.why}`));
      else if (b.key === 'short') todo.push(`${plural(b.groups.length, 'payment')} made in part: ${money(Math.abs(b.cents))} that the books show as settled had not moved by the end of the statement. Enter what actually moved, and carry the rest forward.`);
      else if (b.key === 'unwritten') todo.push(`${plural(b.groups.length, 'payment')} cover something that was never written down (${money(Math.abs(b.cents))}). Find the invoice or bill and enter it.`);
      else if (b.key === 'diff.other') todo.push(`${plural(b.groups.length, 'match', 'matches')} with a difference that is not explained (${money(Math.abs(b.cents))}): see section 4.`);
      else if (b.key === 'fees.card') todo.push(`Enter the card company's fees for the year: ${money(-b.cents)} over ${b.groups.length} weekly payouts.`);
      else if (b.key === 'fees.intl') todo.push(`Enter bank fees kept from payments from abroad: ${money(-b.cents)} (${b.groups.length} payments).`);
      else if (b.key === 'bank.charge') todo.push(`Enter the bank's account charges: ${money(-b.cents)} (${b.lines.length} months).`);
      else if (b.key === 'bank.interest') todo.push(`Enter interest received: ${money(b.cents)} (${b.lines.length} payments).`);
      else if (b.key === 'bank.debit') todo.push(`Direct debits never entered: ${money(-b.cents)} (${b.lines.length}). Find out what it is for, then enter or cancel.`);
      else if (b.key === 'bank.in') todo.push(`Enter ${plural(b.lines.length, 'customer payment')} that reached the bank and were never written down: ${money(b.cents)}.`);
      else if (b.key === 'bank.out') todo.push(`${plural(b.lines.length, 'payment')} out with no entry: ${money(-b.cents)}. Find the bill.`);
      else if (b.key === 'bank.twice') todo.push(`${plural(b.lines.length, 'bill')} paid twice: ${money(-b.cents)} to recover from the supplier (enter as money owed back).`);
      else if (b.key === 'books.twice') todo.push(`Take out ${plural(b.lines.length, 'entry', 'entries')} that were entered twice: ${b.lines.join(', ')} (${money(Math.abs(b.cents))}).`);
      else if (b.key === 'books.late') todo.push(`Nothing to do for ${plural(b.lines.length, 'entry', 'entries')} from the last days of the year (${money(Math.abs(b.cents))} net): they clear the bank in January.`);
      else if (b.key === 'books.uncashed') todo.push(`${plural(b.lines.length, 'check')} not cashed yet: ${money(Math.abs(b.cents))}. Timing only.`);
      else if (b.key === 'books.notbank') todo.push(`${plural(b.lines.length, 'entry', 'entries')} in the books with nothing at the bank (${money(Math.abs(b.cents))}): find the money or reverse the entry.`);
      else if (b.key === 'none') todo.push(`${plural(b.lines.length, 'line')} taken apart and not yet explained.`);
      else if (b.key === 'proposed') todo.push(`${plural(b.groups.length, 'proposed match', 'proposed matches')} not decided yet. Their lines are in the two lists of unmatched lines below, each marked as proposed.`);
    }
    const hand = D.matches.filter(m => m.by === 'orla'), agreed = D.matches.filter(m => m.by === 'machine' && m.conf !== 'sure');
    const model = Y.meta.cardModel;
    let sn = 0; const H = t => `<h2>${++sn}. ${t}</h2>`;
    const allChecks = bk.lastYearLines.every(id => /^CHECK/.test(B.get(id).text));
    return `<div class="view report" data-scroll="r"><div class="sheet">
      <div class="bar"><button data-act="print"><kbd>p</kbd> Print or save as PDF</button><button data-act="download"><kbd>d</kbd> Download matches.json</button><button data-act="csv">Download open lines as CSV</button></div>
      <h1>${esc(Y.name)}: bank reconciliation, ${Y.year}</h1>
      <p class="sub">One bank account. Statement lines ${Y.bank[0].id} to ${Y.bank[Y.bank.length - 1].id} (${niceDate(Y.bank[0].date)} to ${niceDate(Y.bank[Y.bank.length - 1].date)} ${Y.year}) against book entries ${Y.books[0].id} to ${Y.books[Y.books.length - 1].id}. Prepared by Orla, ${now.getDate()} ${MON[now.getMonth()]} ${now.getFullYear()}.</p>
      <div class="kv"><div><b>${money(bk.closingBank)}</b><span>bank, end of year</span></div><div><b>${money(bk.closingBooks)}</b><span>books, end of year</span></div><div><b>${money(bk.closingBank - bk.closingBooks)}</b><span>between them, all of it listed below</span></div><div><b>${money(bk.left)}</b><span>left over${bk.waiting ? `; ${plural(bk.waiting, 'item')} still to be decided` : ', every line has a reason'}</span></div></div>
      ${serious.length ? `<h2>Read this first</h2>${serious.map(x => `<div class="flag"><b>${esc(x.title)}</b><p>${esc(x.why)}</p><p class="idl">Bank: ${x.bank.join(', ')}<br>Books: ${x.books.join(', ')}</p></div>`).join('')}` : ''}
      ${H('From the books to the bank')}
      <table><tr><th>step</th><th class="am">lines</th><th class="am">amount</th></tr>
        <tr><td>Bank balance before the first line of the year</td><td></td><td class="am">${plain(bk.openingBank)}</td></tr>
        ${bk.lastYearLines.length ? `<tr><td>${allChecks ? `less ${plural(bk.lastYearLines.length, 'check')} written last December and cashed this January` : `${plural(bk.lastYearLines.length, 'line')} that belong to last year's books`} (${bk.lastYearLines.join(', ')}), already ${allChecks ? 'off' : 'in'} the books at the start</td><td class="am">${bk.lastYearLines.length}</td><td class="am">${plain(bk.lastYear)}</td></tr>` : ''}
        <tr><td>Books at the start of the year</td><td></td><td class="am">${plain(bk.openingBooks)}</td></tr>
        <tr><td>All entries of the year</td><td class="am">${Y.books.length}</td><td class="am">${plain(sum(Y.books, e => e.c))}</td></tr>
        <tr class="tot"><td>Books at the end of the year</td><td></td><td class="am">${plain(bk.closingBooks)}</td></tr>
        ${bk.list.map(b => `<tr><td>${b.cents >= 0 ? 'add' : 'less'} ${esc((b.key === 'proposed' ? 'proposed matches, not yet agreed' : b.label.charAt(0).toLowerCase() + b.label.slice(1)))}</td><td class="am">${b.groups.length + b.lines.length}</td><td class="am">${plain(b.cents)}</td></tr>`).join('')}
        <tr class="tot"><td>Bank at the end of the year, as worked out</td><td></td><td class="am">${plain(bk.closingBooks + sum(bk.list, b => b.cents))}</td></tr>
        <tr><td>Bank at the end of the year, as printed on the statement</td><td></td><td class="am">${plain(bk.closingBank)}</td></tr>
        <tr class="tot"><td>Difference</td><td></td><td class="am">${plain(bk.left)}</td></tr></table>
      ${H('What the books need')}<ol>${todo.map(t => `<li>${esc(t)}</li>`).join('')}</ol>
      ${H('What was matched')}
      <p>${D.matches.length} matches cover ${D.matchOf.size.toLocaleString('en-US')} of the ${(Y.bank.length + Y.books.length).toLocaleString('en-US')} lines. ${D.matches.length - hand.length - agreed.length} were made by the program on firm grounds (an invoice or check number, or the same name and amount, or a set that adds up in only one way); ${agreed.length} were proposed by the program and agreed by Orla; ${hand.length} were made by hand. The full list, each with its reason, is in matches.json.</p>
      <table><tr><th>kind</th><th class="am">matches</th><th class="am">bank lines</th><th class="am">entries</th><th class="am">bank total</th><th class="am">bank less books</th></tr>${famRows}</table>
      ${H('Matches where the two sides differ')}
      <p>${cards.length} weekly card payouts differ from the takings by the card company's fee${model ? ` (${(model.rate * 100).toFixed(2).replace(/0$/, '')}% of the week plus ${money(model.per)} for each line; it fits ${model.hits} of ${cards.length} weeks to the cent)` : ''}: ${money(-sum(cards, m => m.diff))} in all. The others:</p>
      <table><tr><th>bank</th><th>books</th><th class="am">bank less books</th><th>why</th></tr>${diffs.map(m => `<tr><td class="idl">${m.bank.join(' ')}</td><td class="idl">${m.books.join(' ')}</td><td class="am">${plain(m.diff)}</td><td class="w">${esc(m.why)}</td></tr>`).join('') || '<tr><td colspan="4">None.</td></tr>'}</table>
      ${hand.length + agreed.length ? `${H('Matches decided by a person')}<table><tr><th>bank</th><th>books</th><th class="am">bank less books</th><th>why</th></tr>${agreed.concat(hand).map(m => `<tr><td class="idl">${m.bank.join(' ')}</td><td class="idl">${m.books.join(' ')}</td><td class="am">${plain(m.diff)}</td><td class="w">${esc(m.why)}</td></tr>`).join('')}</table>` : ''}
      ${H(`In the bank only (${D.openBank.length})`)}
      <table><tr><th>line</th><th>date</th><th>text</th><th class="am">amount</th><th>why it stands alone</th></tr>${D.openBank.map(openRow).join('')}</table>
      ${H(`In the books only (${D.openBooks.length})`)}
      <table><tr><th>entry</th><th>date</th><th>what</th><th class="am">amount</th><th>why it stands alone</th></tr>${D.openBooks.map(openRow).join('')}</table>
      ${ask.length ? `${H('Questions still to ask')}${ask.map(x => `<p><b>${esc(x.title)}.</b> ${esc(x.why)}</p>`).join('')}` : ''}
      ${cleared.length ? `${H('Looked at and found in order')}${cleared.map(x => `<p><b>${esc(x.title)}.</b> ${esc(x.why)}</p>`).join('')}` : ''}
      <h2>How to read this</h2>
      <p>"Bank less books" is the bank's side of a match minus the books' side, in dollars. A bank line that pays three invoices is one match with three entries; an invoice paid in three parts is one match with three bank lines. Customers who pay from a company with another name were tied to their invoices by the invoice numbers on the bank lines${Y.meta.alias.filter(a => a.how !== 'name').length ? ' (' + Y.meta.alias.filter(a => a.how !== 'name').map(a => `${a.who} pays as ${a.bank}`).join('; ') + ')' : ''}. Check deposits were matched by finding the one set of open invoices that adds up to the deposit. Nothing was forced: where a line has no partner it is listed alone with the reason.</p>
    </div></div>`;
  }

  function helpHtml() {
    const r = (k, t) => `<div><span>${t}</span><kbd>${k}</kbd></div>`;
    return `<div class="help"><h2>Keys</h2><div class="g">
      ${r('1 2 3 4 5', 'the five pages')}${r('z', 'undo the last thing')}
      ${r('↑ ↓  or  k j', 'move')}${r('← →  or  h l', 'list, bank, books')}
      ${r('space', 'pick or unpick a line')}${r('enter', 'match what is picked')}
      ${r('x', 'agree with the reason, leave unmatched')}${r('a b c', 'pick a suggested answer')}
      ${r('g', 'pick what would close the difference')}${r('n', 'write a note on the item')}
      ${r('esc', 'unpick everything')}${r('tab', 'same as →')}
      ${r('o', 'open lines only, or every line')}${r('/', 'find a name, number or amount')}
      ${r('u', 'take a match apart')}${r('space (Matched)', 'page is right, turn to the next')}
      ${r('f', 'next kind (Matched)')}${r('p  d', 'print, download (Accountant)')}
      ${r('s', 'sound on or off')}${r('?', 'this card')}</div>
      <p style="color:var(--ink-2);margin:14px 0 0">Everything is kept as you go, on this machine. Close it on Friday, come back the next, it is where you left it. <button data-act="reset" style="margin-left:8px">Start the year again</button></p></div>`;
  }

  // ---------- keys ----------
  function setView(v) { if (ui.view === v) return; ui.view = v; ui.editing = null; ui.help = false; try { window.history.replaceState(null, '', location.pathname + location.search + '#' + v); } catch (e) { /* fine */ } Sound.page(); if (v === 'owner') { const s = Y.findings.some(f => f.level === 'serious'); if (s) Sound.grave(); } render(); const sc = $('[data-scroll="o"], [data-scroll="r"]'); if (sc) sc.scrollTop = 0; }
  function moveQueue(d) {
    const q = D.queue; if (!q.length) return; let i = q.findIndex(x => x.key === ui.qkey); i = Math.max(0, Math.min(q.length - 1, i + d));
    if (q[i].key === ui.qkey) return; ui.qkey = q[i].key; loadItem(); ui._reveal = true; Sound.tick(); render();
  }
  function key(e) {
    const k = e.key;
    if (e.target && e.target.matches && e.target.matches('input')) {
      if (k === 'Enter' || k === 'Escape') {
        if (e.target.dataset.note !== undefined && k === 'Enter') { const it = curItem(), v = e.target.value.trim(); ui.editing = null; commit(() => { it.bank.concat(it.books).forEach(i => { if (v) S.notes[i] = v; else delete S.notes[i]; }); }, v ? 'Note kept' : null, 'pick'); }
        else { if (k === 'Escape' && e.target.dataset.filter !== undefined) ui.filter = ''; if (k === 'Escape' && e.target.dataset.mq !== undefined) ui.mq = ''; ui.editing = null; render(); }
        e.preventDefault && e.preventDefault();
      }
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    let used = true;
    if (ui.help) { ui.help = false; render(); e.preventDefault && e.preventDefault(); return; }
    if (k >= '1' && k <= '5') { setView(['todo', 'matched', 'proof', 'owner', 'report'][+k - 1]); flashKey('1-5'); }
    else if (k === '?') { ui.help = true; render(); }
    else if (k === 'z') { undo(); flashKey('z'); }
    else if (k === 's') { S.sound = !S.sound; Sound.on = S.sound; save(); renderTop(); if (S.sound) Sound.pick(true); }
    else if (ui.view === 'todo') used = keyTodo(k);
    else if (ui.view === 'matched') used = keyMatched(k);
    else if (ui.view === 'proof') { if (k === 'ArrowDown' || k === 'j') { ui.li++; Sound.tick(); render(); flashKey('↑'); } else if (k === 'ArrowUp' || k === 'k') { ui.li--; Sound.tick(); render(); flashKey('↑'); } else used = false; }
    else if (ui.view === 'owner') { if (k === 'ArrowDown' || k === 'j') { ui.oi++; Sound.tick(); render(); focusFinding(); } else if (k === 'ArrowUp' || k === 'k') { ui.oi--; Sound.tick(); render(); focusFinding(); } else used = false; }
    else if (ui.view === 'report') {
      const sc = $('.report'), h = sc ? sc.clientHeight : 600;
      if (k === 'p') window.print(); else if (k === 'd') download();
      else if (k === 'ArrowDown' || k === 'j') sc.scrollBy({ top: 90 }); else if (k === 'ArrowUp' || k === 'k') sc.scrollBy({ top: -90 });
      else if (k === 'PageDown' || k === ' ') sc.scrollBy({ top: h * 0.85, behavior: 'smooth' }); else if (k === 'PageUp') sc.scrollBy({ top: -h * 0.85, behavior: 'smooth' });
      else if (k === 'Home') sc.scrollTo({ top: 0 }); else if (k === 'End') sc.scrollTo({ top: sc.scrollHeight });
      else used = false;
    }
    if (used && e.preventDefault) e.preventDefault();
  }
  function focusFinding() { const el = $('.finding.cur'); if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
  function keyTodo(k) {
    const order = ['queue', 'bank', 'books'];
    if (k === 'ArrowDown' || k === 'j' || k === 'ArrowUp' || k === 'k') {
      const d = (k === 'ArrowDown' || k === 'j') ? 1 : -1; flashKey('↑');
      if (ui.focus === 'queue') moveQueue(d);
      else { if (ui.focus === 'bank') ui.bi += d; else ui.ei += d; Sound.tick(); render(); }
    } else if (k === 'ArrowRight' || k === 'l' || k === 'Tab') { ui.focus = order[(order.indexOf(ui.focus) + 1) % 3]; cursorToPicked(); Sound.tick(); flashKey('←'); render(); }
    else if (k === 'ArrowLeft' || k === 'h') { ui.focus = order[(order.indexOf(ui.focus) + 2) % 3]; cursorToPicked(); Sound.tick(); flashKey('←'); render(); }
    else if (k === ' ') {
      flashKey('space');
      if (ui.focus === 'queue') { toast('→ moves to the bank and the books; space picks a line there'); }
      else { const rows = ui.focus === 'bank' ? bankRows() : bookRows(); const r = rows[ui.focus === 'bank' ? ui.bi : ui.ei]; if (r) toggleLine(r.id); }
    } else if (k === 'Enter') { flashKey('enter'); matchPicked(); }
    else if (k === 'x') { flashKey('x'); settle(); }
    else if (k === 'Escape') { ui.selB.clear(); ui.selE.clear(); Sound.back(); render(); }
    else if (k === 'a' || k === 'b' || k === 'c') {
      const it = curItem(), a = it && it.answers && it.answers['abc'.indexOf(k)]; flashKey('a');
      if (a) { if (a.books.length) ui.selE = new Set(a.books); else ui.selB = new Set(a.bank); ui._reveal = true; Sound.pick(true); render(); } else toast('No suggested answer for this one');
    } else if (k === 'g') {
      const cl = ui._closer;
      if (cl) { for (const id of cl.ids) (isBank(id) ? ui.selB : ui.selE).add(id); ui._reveal = true; Sound.pick(true); render(); } else toast('Nothing open adds up to the difference');
    } else if (k === 'n') { if (curItem()) { ui.editing = 'note'; render(); } }
    else if (k === 'o') { ui.all = !ui.all; flashKey('o'); ui._reveal = true; render(); }
    else if (k === '/') { ui.editing = 'filter'; render(); }
    else if (k === 'u') {
      flashKey('u');
      const rows = ui.focus === 'bank' ? bankRows() : ui.focus === 'books' ? bookRows() : null;
      const r = rows && rows[ui.focus === 'bank' ? ui.bi : ui.ei];
      const m = r && D.matchOf.get(r.id);
      if (m) takeApart(m); else toast(ui.all ? 'Put the cursor on a matched line (grey) to take its match apart' : 'o shows every line; then u on a matched line takes its match apart. Page 2 does the same.');
    } else return false;
    return true;
  }
  function cursorToPicked() {
    if (ui.focus === 'bank') { const rows = bankRows(); const i = rows.findIndex(r => ui.selB.has(r.id)); if (i >= 0) ui.bi = i; }
    if (ui.focus === 'books') { const rows = bookRows(); const i = rows.findIndex(r => ui.selE.has(r.id)); if (i >= 0) ui.ei = i; }
  }
  function keyMatched(k) {
    const l = matchedList(), pages = Math.max(1, Math.ceil(l.length / PAGE));
    const page = l.slice(ui.mpage * PAGE, ui.mpage * PAGE + PAGE);
    if (k === 'ArrowDown' || k === 'j') { if (ui.mi < page.length - 1) ui.mi++; else if (ui.mpage < pages - 1) { ui.mpage++; ui.mi = 0; } Sound.tick(); flashKey('↑'); render(); }
    else if (k === 'ArrowUp' || k === 'k') { if (ui.mi > 0) ui.mi--; else if (ui.mpage > 0) { ui.mpage--; ui.mi = PAGE - 1; } Sound.tick(); flashKey('↑'); render(); }
    else if (k === 'ArrowRight' || k === 'l' || k === ']') { if (ui.mpage < pages - 1) { ui.mpage++; ui.mi = 0; Sound.page(); } flashKey('←'); render(); }
    else if (k === 'ArrowLeft' || k === 'h' || k === '[') { if (ui.mpage > 0) { ui.mpage--; ui.mi = 0; Sound.page(); } flashKey('←'); render(); }
    else if (k === ' ') {
      flashKey('space');
      const all = page.every(m => S.checked[m.id]);
      history.push(JSON.stringify(S));
      page.forEach(m => { S.checked[m.id] = true; });
      if (ui.mpage < pages - 1) { ui.mpage++; ui.mi = 0; }
      save(); Sound.settle(); render();
      if (!all) toast(`${page.length} checked`);
    } else if (k === 'f') { const keys = ['all', 'diff'].concat(D.matches.some(m => m.by === 'orla' || m.conf !== 'sure') ? ['you'] : [], FAMILY.map(f => f[0]).filter(f => f !== 'hand' && D.matches.some(m => m.fam === f))); ui.mfilter = keys[(keys.indexOf(ui.mfilter) + 1) % keys.length]; ui.mpage = 0; ui.mi = 0; Sound.tick(); flashKey('f'); render(); }
    else if (k === 'u') { flashKey('u'); takeApart(page[ui.mi]); }
    else if (k === '/') { ui.editing = 'mq'; render(); }
    else if (k === 'Escape') { ui.mq = ''; ui.mpage = 0; ui.mi = 0; render(); }
    else return false;
    return true;
  }
  function download() {
    const blob = new Blob([JSON.stringify(exportAnswer(), null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `matches-${Y.year}.json`; a.click(); toast('matches.json downloaded, with everything you have done');
  }
  function downloadCsv() {
    const q = s => '"' + String(s).replace(/"/g, '""') + '"';
    const rows = [['side', 'id', 'date', 'what', 'amount', 'why']];
    D.openBank.forEach(b => rows.push(['bank', b.id, b.date, b.text, (b.c / 100).toFixed(2), infoOf(b.id).why]));
    D.openBooks.forEach(e => rows.push(['books', e.id, e.date, e.who + ' ' + e.ref, (e.c / 100).toFixed(2), infoOf(e.id).why]));
    const blob = new Blob([rows.map(r => r.map(q).join(',')).join('\n')], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `open-lines-${Y.year}.csv`; a.click();
  }

  // ---------- mouse (everything also works by keyboard) ----------
  function click(e) {
    Sound.wake();
    const t = e.target;
    let el;
    if ((el = t.closest('button'))) el.blur();
    if ((el = t.closest('[data-view]'))) return setView(el.dataset.view);
    if ((el = t.closest('[data-act]'))) {
      const a = el.dataset.act;
      if (a === 'print') window.print(); else if (a === 'download') download(); else if (a === 'csv') downloadCsv();
      else if (a === 'reset') { if (confirm('Forget everything done so far and start the year again?')) { history.push(JSON.stringify(S)); S = blank(); ui.help = false; derive(); loadItem(); save(); render(); toast('Started again. z brings it back.'); } }
      return;
    }
    if (t.closest('#helpbtn')) { ui.help = !ui.help; return render(); }
    if ((el = t.closest('[data-tick]'))) { const id = el.dataset.tick; const row = el.closest('[data-m]'); if (row) ui.mi = +row.dataset.i; return commit(() => { if (S.checked[id]) delete S.checked[id]; else S.checked[id] = true; }, null, 'pick'); }
    if ((el = t.closest('[data-key]'))) { const row = el.closest('[data-m]'); if (row) ui.mi = +row.dataset.i; return key({ key: el.dataset.key }); }
    if (t.closest('#soundbtn')) return key({ key: 's' });
    if (ui.help && !t.closest('.help')) { ui.help = false; return render(); }
    if ((el = t.closest('[data-q]'))) { ui.focus = 'queue'; if (ui.qkey !== el.dataset.q) { ui.qkey = el.dataset.q; loadItem(); ui._reveal = true; Sound.tick(); } return render(); }
    if ((el = t.closest('.pane [data-line]'))) { const bank = !!el.closest('.pane.bank'); ui.focus = bank ? 'bank' : 'books'; if (bank) ui.bi = +el.dataset.i; else ui.ei = +el.dataset.i; return toggleLine(el.dataset.line); }
    if ((el = t.closest('[data-chip]'))) { ui.mfilter = el.dataset.chip; ui.mpage = 0; ui.mi = 0; return render(); }
    if ((el = t.closest('[data-page]'))) { ui.mpage = +el.dataset.page; ui.mi = 0; return render(); }
    if ((el = t.closest('[data-m]'))) { ui.mi = +el.dataset.i; return render(); }
    if ((el = t.closest('[data-l]'))) { ui.li = +el.dataset.l; return render(); }
    if ((el = t.closest('[data-f]'))) { ui.oi = +el.dataset.f; return render(); }
  }
  function input(e) {
    if (e.target.dataset.mq !== undefined) { ui.mq = e.target.value; ui.mpage = 0; ui.mi = 0; const p = e.target.selectionStart; ui.editing = 'mq'; render(); const n = $('[data-mq]'); if (n) { n.focus(); n.setSelectionRange(p, p); } return; }
    if (e.target.dataset.filter !== undefined) { ui.filter = e.target.value; const p = e.target.selectionStart; ui.editing = 'filter'; render(); const n = $('[data-filter]'); if (n) { n.focus(); n.setSelectionRange(p, p); } } }

  // the first second: the lines that were matched before she sat down, counted in
  function countUp() {
    const b = $('#progress b'), bar = $('#progress .bar .m'); if (!b || !bar) return;
    const target = parseInt(b.textContent.replace(/,/g, ''), 10), w = parseFloat(bar.style.width), t0 = performance.now(), dur = 1500;
    let lastNote = -1;
    (function step(t) {
      const p = Math.max(0, Math.min(1, (t - t0) / dur)), e = 1 - Math.pow(1 - p, 3);
      const b2 = $('#progress b'), bar2 = $('#progress .bar .m'); if (!b2 || !bar2) return;
      b2.textContent = Math.round(target * e).toLocaleString('en-US'); bar2.style.width = (w * e) + '%';
      const n = Math.floor(e * 8); if (n !== lastNote && p < 1) { lastNote = n; Sound.count(n); }
      if (p < 1 && !ui._counted) requestAnimationFrame(step); else { b2.textContent = target.toLocaleString('en-US'); bar2.style.width = w + '%'; }
    })(t0);
    setTimeout(() => { ui._counted = true; }, dur + 100);
  }

  // ---------- start ----------
  async function boot() {
    Y = await (await fetch('/api/year')).json();
    B = new Map(Y.bank.map((b, i) => [b.id, Object.assign(b, { seq: i })])); E = new Map(Y.books.map((e, i) => [e.id, Object.assign(e, { seq: i })]));
    Y.flagged = new Set(); Y.findings.filter(f => f.level === 'serious').forEach(f => f.bank.concat(f.books).forEach(id => Y.flagged.add(id)));
    S = blank();
    SIG = [Y.year, Y.bank.length, Y.books.length, Y.meta.closingBank].join(':');
    if (!FILM) {
      let server = null, local = null;
      try { server = await (await fetch('/api/state')).json(); } catch (e) { /* offline */ }
      try { local = JSON.parse(localStorage.getItem('tern.state.' + Y.year) || 'null'); } catch (e) { /* none */ }
      // work is kept for one set of files: another year's work is left alone, not loaded over this one
      const pick = [server, local].filter(x => x && x.v === 1 && x.sig === SIG).sort((a, b) => (b.seq || 0) - (a.seq || 0))[0];
      if (pick) S = Object.assign(blank(), pick);
      else if (server && server.v === 1 && server.sig && server.sig !== SIG) ui._otherYear = true;
    }
    Sound.on = S.sound;
    const h = location.hash.slice(1); if (!FILM && ['todo', 'matched', 'proof', 'owner', 'report'].includes(h)) ui.view = h;
    if (FILM) $('#saved').textContent = ''; // the film keeps nothing, so it does not say "saved"
    fitPage(); window.addEventListener('resize', () => { fitPage(); render(); });
    derive(); loadItem(); render();
    countUp();
    if (S.seq && S.savedAt) { const d = new Date(S.savedAt); setTimeout(() => toast(`Welcome back. Everything is as you left it on ${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}.`), 900); }
    document.addEventListener('keydown', e => { Sound.wake(); key(e); });
    document.addEventListener('click', click);
    document.addEventListener('input', input);
    window.App = { key: k => key({ key: k }), ui, state: () => S, derived: () => D, year: () => Y, render, toast, FILM, setView, loadItem };
    document.dispatchEvent(new Event('app-ready'));
  }
  boot().catch(err => { document.getElementById('main').innerHTML = '<div class="empty">Could not open the year: ' + esc(err.message) + '</div>'; console.error(err); });
})();
