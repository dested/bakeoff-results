import * as C from './core.js';
import * as A from './audio.js';
import { renderReport } from './report.js';

const { money, fd, esc, plural, titleCase, B, E } = C;
export const store = new C.Store();
export const ui = {
  screen: 'open', cur: { open: 0, matched: 0, stmt: 0, owner: 0 }, selKey: null,
  picker: null, menu: null, drawer: null, help: false,
  filter: 'all', stmtMode: 'diff', q: '', expanded: new Set(), lastFresh: new Set(), reportMode: false, introP: 1,
};
const $ = s => document.querySelector(s);

// ---------- small html helpers ----------
const bankTbl = ids => `<table class="lines"><tr><th>Line</th><th>Date</th><th>The bank says</th><th class="r">Amount</th></tr>` +
  ids.map(i => { const l = B.get(i); return `<tr><td class="id">${l.id}</td><td>${fd(l.date)}</td><td>${esc(l.text)}</td><td class="r num">${money(l.c)}</td></tr>`; }).join('') +
  (ids.length > 1 ? `<tr class="tot"><td colspan="3">${ids.length} lines</td><td class="r num">${money(ids.reduce((a, i) => a + B.get(i).c, 0))}</td></tr>` : '') + `</table>`;
const booksTbl = ids => `<table class="lines"><tr><th>Entry</th><th>Date</th><th>The books say</th><th class="r">Amount</th></tr>` +
  ids.map(i => { const e = E.get(i); return `<tr><td class="id">${e.id}</td><td>${fd(e.date)}</td><td>${esc(e.who)}${e.ref ? ' \u00b7 ' + esc(e.ref) : ''}<div class="sub" style="color:var(--muted);font-size:12.5px">${esc(e.kind)} \u00b7 by ${esc(e.by)}${e.note ? ' \u00b7 \u201c' + esc(e.note) + '\u201d' : ''}</div></td><td class="r num">${money(e.c)}</td></tr>`; }).join('') +
  (ids.length > 1 ? `<tr class="tot"><td colspan="3">${ids.length} entries</td><td class="r num">${money(ids.reduce((a, i) => a + E.get(i).c, 0))}</td></tr>` : '') + `</table>`;
const sumB = ids => ids.reduce((a, i) => a + B.get(i).c, 0);
const sumE = ids => ids.reduce((a, i) => a + E.get(i).c, 0);
const confChip = c => c >= 0.95 ? `<span class="chip ok">Sure</span>` : c >= 0.9 ? `<span class="chip ok">Quite sure</span>` : c >= 0.8 ? `<span class="chip thread">Likely \u00b7 ${Math.round(c * 100)}%</span>` : `<span class="chip warn">Not sure \u00b7 ${Math.round(c * 100)}%</span>`;
const diffText = d => d === 0 ? 'No difference' : `Bank ${d < 0 ? 'less' : 'more'} by ${money(Math.abs(d))}`;
const kbd = (k, hot) => `<kbd class="key${hot ? ' hot' : ''}" data-k="${esc(k)}">${esc(k)}</kbd>`;

export function toast(msg, withUndo) {
  const t = $('#toast');
  t.innerHTML = esc(msg) + (withUndo ? ' ' + kbd('U') + ' to undo' : '');
  t.classList.add('on');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove('on'), 2600);
}

// ---------- top bar & keys ----------
function renderTop() {
  const c = C.counts(store);
  const owner = C.D.findings.length;
  const tabs = [
    ['open', '1', 'Open', c.work, false], ['matched', '2', 'Matched', c.groups, false],
    ['stmt', '3', 'Adds up', null, false], ['owner', '4', 'For the owner', owner || null, owner > 0],
    ['report', '5', 'Hand-over', null, false]];
  $('#top').innerHTML = `
    <div class="brand"><b>Tern Street Bindery</b><span>${C.D.meta.year} \u00b7 the bank against the books</span></div>
    <nav>${tabs.map(([k, key, label, n, alert]) => `<button class="${ui.screen === k ? 'on' : ''}" data-go="${k}">${kbd(key)}${label}${n != null ? `<span class="n${alert ? ' alert' : ''}">${n}</span>` : ''}</button>`).join('')}</nav>
    <div class="top-right">
      <span title="Everything you do is saved on this computer's server"><i class="dot ${store.saveState === 'saving' ? 'saving' : ''}"></i> ${C.FILM ? 'Nothing is kept' : store.saveState === 'saving' ? 'Saving\u2026' : 'Saved'}</span>
      <button data-act="undo" title="Undo the last thing">${kbd('U')} Undo${store.events.length ? ` <span class="num">(${store.events.length})</span>` : ''}</button>
      <button data-act="sound" title="Sound on or off">${kbd('S')} ${A.isOn() ? 'Sound on' : 'Sound off'}</button>
      <button data-act="help">${kbd('?')} Keys</button>
    </div>`;
}

function hints() {
  let h = [];
  if (ui.picker) h = [['Tab', 'other side'], ['\u2191\u2193', 'move'], ['Space', 'pick'], ['Enter', 'match'], ['/', 'search'], ['C', 'clear'], ['Esc', 'close']];
  else if (ui.menu) h = [['1\u20135', 'choose'], ['Esc', 'cancel']];
  else if (ui.drawer) h = [['Esc', 'close']];
  else if (ui.screen === 'open') h = [['J K', 'move'], ['Enter', 'accept'], ['X', 'not these'], ['M', 'match by hand'], ['E', 'explain'], ['A B C', 'take that answer'], ['U', 'undo']];
  else if (ui.screen === 'matched') h = [['J K', 'move'], ['Space', 'checked'], ['V', 'tick a page'], ['Enter', 'details'], ['D', 'take apart'], ['R', 'redo by hand'], ['F', 'filter'], ['/', 'search'], ['U', 'undo']];
  else if (ui.screen === 'stmt') h = [['J K', 'move'], ['Enter', 'open the lines'], ['T', 'the accountant\u2019s way'], ['Esc', 'close']];
  else if (ui.screen === 'owner') h = [['J K', 'move'], ['Enter', 'open the lines']];
  else h = [['P', 'print'], ['Esc', 'back']];
  $('#keys').innerHTML = h.map(([k, t]) => `<span class="hint">${k.split(' ').map(x => kbd(x)).join('')} ${t}</span>`).join('') + `<span class="sp"></span><span>${C.D.matches.length ? '' : ''}Everything stays until you take it apart</span>`;
}

// ---------- render ----------
export function render(opts = {}) {
  renderTop();
  const main = $('#main');
  const scrollKeep = {};
  main.querySelectorAll('[data-scroll]').forEach(el => scrollKeep[el.dataset.scroll] = el.scrollTop);
  let html = '';
  switch (ui.screen) {
    case 'open': html = viewOpen(); break;
    case 'matched': html = viewMatched(); break;
    case 'stmt': html = viewStmt(); break;
    case 'owner': html = viewOwner(); break;
    case 'report': html = `<div class="reportwrap" data-scroll="rep"><div class="reportbar"><button class="btn primary" data-act="print">${kbd('P')} Print or save as PDF</button><button class="btn" data-act="csv">Download as a spreadsheet</button><a class="btn" href="/report" target="_blank" style="text-decoration:none;color:inherit">Open as its own page</a></div>${renderReport(store, {})}</div>`; break;
  }
  if (ui.picker) html += viewPicker();
  main.innerHTML = html;
  if (ui.lastScreen !== ui.screen && main.firstElementChild) { main.firstElementChild.classList.add('slidein'); }
  ui.lastScreen = ui.screen;
  main.querySelectorAll('[data-scroll]').forEach(el => { if (scrollKeep[el.dataset.scroll] != null) el.scrollTop = scrollKeep[el.dataset.scroll]; });
  const cur = main.querySelector('.card.sel, .mrow.cur, button.srow.cur, .linkbtn.cur, .prow.cur');
  if (cur && !opts.noScroll) cur.scrollIntoView({ block: 'nearest' });
  if (ui.picker) { main.querySelectorAll('.pcol .prow.cur').forEach(el => el.scrollIntoView({ block: 'nearest' })); }
  hints();
  renderDrawer();
  renderMenu();
}
let prevCounts = null;
store.on(() => { render(); bump(); });
function bump() {
  const c = C.counts(store);
  if (prevCounts) {
    if (c.groups !== prevCounts.groups) document.querySelectorAll('.hero em, nav button:nth-child(2) .n').forEach(el => { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); });
    if (c.work !== prevCounts.work) document.querySelectorAll('nav button:nth-child(1) .n').forEach(el => { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); });
  }
  prevCounts = { groups: c.groups, work: c.work };
}

// ---------- OPEN ----------
function currentWork() {
  const work = C.buildWork(store);
  let idx = work.findIndex(w => w.key === ui.selKey);
  if (idx < 0) idx = Math.min(ui.cur.open, Math.max(0, work.length - 1));
  ui.cur.open = idx; ui.selKey = work[idx] ? work[idx].key : null;
  return work;
}
function cardTitle(w) {
  if (w.type === 'proposal') {
    const m = w.m; const e = E.get(m.books[0]); const l = B.get(m.bank[0]);
    const lead = m.rule === 'card' ? 'Cardpoint week' : (e ? e.who : l.payer);
    return `${esc(lead)}`;
  }
  const get = w.side === 'bank' ? B : E;
  if (w.type === 'group') return esc(C.groupLabel(w.side, w.ids));
  const x = get.get(w.ids[0]);
  return w.side === 'bank' ? esc(titleCase(x.payer || x.text)) : esc(x.who + (x.ref ? ' \u00b7 ' + x.ref : ''));
}
function cardSub(w) {
  if (w.type === 'proposal') {
    const m = w.m;
    return `${m.bank.map(i => i + ' ' + money(B.get(i).c)).join(' + ')} \u21c4 ${m.books.map(i => i + ' ' + money(E.get(i).c)).join(' + ')}. ${esc(m.tags.join(', '))}`;
  }
  const o = C.catOf(w.ids[0]);
  if (w.type === 'group') return esc(groupLead(w).split('. ')[0] + '.');
  return esc(o.why);
}
function cardChip(w) {
  if (w.type === 'proposal') return confChip(w.m.conf);
  const c = w.cat;
  const cls = c === 'timing' || c === 'bank only' || c === 'last year' ? '' : c === 'missing' || c === 'paid twice' ? 'bad' : 'warn';
  const lab = { 'bank only': 'Bank only', 'last year': 'Last year', missing: 'Missing', 'paid twice': 'Paid twice', 'entered twice': 'Entered twice', timing: 'Timing', open: 'Open' }[c] || c;
  return `<span class="chip ${cls}">${lab}</span>`;
}
function cardAmt(w) {
  if (w.type === 'proposal') {
    const d = w.m.diff;
    return `${money(Math.max(Math.abs(sumB(w.m.bank)), Math.abs(sumE(w.m.books))))}<small>${d === 0 ? 'adds up' : 'differs ' + money(Math.abs(d))}</small>`;
  }
  const get = w.side === 'bank' ? B : E;
  const s = w.ids.reduce((a, i) => a + get.get(i).c, 0);
  return `${money(s)}<small>${w.side === 'bank' ? 'at the bank' : 'in the books'}</small>`;
}

function viewOpen() {
  const c = C.counts(store);
  const work = currentWork();
  const sel = work[ui.cur.open];
  const k = ui.introP;
  const kk = n => Math.round(n * k);
  const needs = work.filter(w => w.type === 'proposal' || w.cat === 'missing' || w.cat === 'paid twice' || w.cat === 'entered twice').length;
  const engineA = C.D.matches.filter(m => m.tier === 'A').length;
  const explainedBank = C.D.bank.filter(l => store.explained.has(l.id) && !store.bankIn.has(l.id)).length;
  const openBank = c.totalBank - c.matchedBank - explainedBank;
  const started = store.events.length > 0 && k === 1;
  const hero = `
    <div class="hero">
      <h1>${started ? (work.length ? `${C.D.meta.year}: ` : `${C.D.meta.year} is done. `) : `${C.D.meta.year} opened. `}<em data-go="matched" style="cursor:pointer">${kk(c.groups)} matches</em> ${started ? 'made' : 'are already made'}${started && work.length ? `, ${work.length} left` : '.'}</h1>
      <p>${plural(kk(c.matchedBank), 'bank line')} of ${c.totalBank} and ${kk(c.matchedBooks).toLocaleString('en-US')} of ${c.totalBooks.toLocaleString('en-US')} entries sit in a match, each with its reason. ${work.length ? `${plural(work.length, 'thing')} left to look at, ${needs} of them need a decision.` : 'Nothing is left to look at.'}</p>
      <div class="bar"><i class="a" style="width:${(kk(c.matchedBank) / c.totalBank * 100).toFixed(2)}%"></i><i class="b" style="width:${(explainedBank / c.totalBank * 100 * k).toFixed(2)}%"></i><i class="c" style="width:${(openBank / c.totalBank * 100 * k).toFixed(2)}%"></i></div>
      <div class="barlegend"><span><i style="background:var(--ok)"></i>matched ${kk(c.matchedBank)} of ${c.totalBank} bank lines</span>${explainedBank ? `<span><i style="background:#7fb994"></i>explained by you ${explainedBank}</span>` : ''}<span><i style="background:var(--warn)"></i>open ${Math.round(openBank * k)}</span></div>
    </div>`;
  let list = '';
  if (!work.length) list = `<div class="empty"><h2>Nothing left to look at.</h2><p>Every line is matched or explained.</p><div class="actions" style="justify-content:center;margin-top:18px"><button class="btn primary" data-go="stmt">${kbd('3')} See that it adds up</button><button class="btn" data-go="owner">${kbd('4')} What the owner has to hear</button><button class="btn" data-go="report">${kbd('5')} The hand-over</button></div></div>`;
  else {
    let lastSec = null;
    const sec = w => ((w.type === 'group' || w.cat === 'bank only' || w.cat === 'last year' || w.cat === 'timing') ? 'Routine: agree and move on' : 'Needs you, biggest money first');
    list = `<ol class="work" data-scroll="work" style="opacity:${k < 1 ? Math.max(0, (k - 0.4) / 0.6).toFixed(2) : 1}">` + work.map((w, i) => {
      const s = sec(w); let h = '';
      if (s !== lastSec) { h = `<h3>${s}</h3>`; lastSec = s; }
      return h + `<li class="card ${i === ui.cur.open ? 'sel' : ''} ${ui.lastFresh.has(w.key) ? 'fresh' : ''}" data-card="${i}">
        <div class="amt num">${cardAmt(w)}</div>
        <div><div class="t">${cardTitle(w)}</div><div class="s">${cardSub(w)}</div></div>
        <div>${cardChip(w)}</div></li>`;
    }).join('') + `</ol>`;
  }
  return `<div class="open"><div class="open-left">${hero}${list}</div><div class="open-right" data-scroll="detail" style="opacity:${k < 1 ? Math.max(0, (k - 0.6) / 0.4).toFixed(2) : 1}">${sel ? detailHtml(sel) : ''}</div></div>`;
}

function candHtml(cands, offerKeys = true) {
  if (!cands.length) return '';
  return cands.slice(0, 3).map((cd, i) => {
    const get = cd.side === 'bank' ? B : E;
    const who = cd.ids.map(id => { const x = get.get(id); return cd.side === 'bank' ? `${x.id} ${esc(x.text)} <span class="num">${money(x.c)}</span>` : `${x.id} ${esc(x.who)} ${esc(x.ref || '')} <span class="num">${money(x.c)}</span>`; }).join('<br>+ ');
    return `<div class="cand" data-cand="${i}"><div class="k">${offerKeys ? kbd('ABC'[i]) : ''}</div><div><div class="who">${who}</div><div class="reasons">${esc(cd.why.join(' \u00b7 '))}</div></div><div><span class="meter"><i style="width:${Math.min(100, cd.score)}%"></i></span><b>${C.confLabel(cd.score)}</b></div></div>`;
  }).join('');
}

function primaryFor(w) {
  if (w.type === 'proposal') return { label: 'Accept this match', act: 'accept' };
  const side = w.side;
  const cands = C.candidates(store, side, w.ids[0], 3);
  w._cands = cands;
  const top = cands[0];
  if (top && top.score >= 62 && w.ids.length === 1) return { label: 'Match with ' + top.ids.join(' + '), act: 'cand0' };
  const o = C.catOf(w.ids[0]);
  const key = C.defaultReason(side === 'bank' ? 'bank' : 'books', w.ids);
  return { label: 'Agree: ' + C.reasonLabel(side === 'bank' ? 'bank' : 'books', key).split(' \u2013 ')[0], act: 'agree', key };
}

function noAnswer(w, side) {
  const other = side === 'bank' ? 'books' : 'bank';
  switch (w.cat) {
    case 'entered twice': return 'Nothing at the bank belongs to this one, as it should be: the money arrived once. The twin above is the one that is matched.';
    case 'paid twice': return 'Nothing in the books belongs to this one, as it should be: the bill was written down once. Ask the supplier for the money back.';
    case 'missing': return side === 'bank' ? 'Nothing in the books looks like it. The money is in the bank and nobody wrote it down.' : `Nothing at the bank looks like it, so the money never came or has not come yet.`;
    case 'timing': return 'Nothing at the bank yet, as expected: it was written down in the last days of the year.';
    case 'bank only': return 'The books have no entry for these, as expected: nobody writes down bank charges, interest or standing debits unless they are told to.';
    case 'last year': return 'The books have nothing for these, as expected: they were taken out of the books last December.';
    default: return `Nothing on the ${other} side looks like it.`;
  }
}
function groupLead(w) {
  const x = (w.side === 'bank' ? B : E).get(w.ids[0]);
  if (w.side === 'bank' && x.kind === 'debit') return `${plural(w.ids.length, 'direct debit')} of ${money(-x.c)} to ${titleCase(x.payer)}, the first on ${fd(x.date)}, and none of them is in the books. Nobody wrote down what it is for. Somebody signed up for it: find out who, and whether it is still wanted. The usual answer is to add an entry for each.`;
  if (w.side === 'bank' && x.kind === 'charge') return `The bank's monthly account charge, ${money(-x.c)} each month. It is never written down in the books; the books should show it as a bank charge.`;
  if (w.side === 'bank' && x.kind === 'interest') return `Interest the bank paid into the account. It is never written down in the books; the books should show it as income.`;
  if (w.side === 'bank' && x.kind === 'check') return `Checks written last December and not cashed until January. The books already took them out last year, so this year's books have nothing for them. They belong to last year.`;
  if (w.side === 'books') return `Written down in the last days of the year, so the bank gets them in January. Next year's reconciliation will find their other side.`;
  return C.CATS[w.cat].hint;
}
function detailHtml(w) {
  if (w.type === 'proposal') {
    const m = w.m;
    const e0 = E.get(m.books[0]);
    const d = m.diff;
    return `
      <h1 class="big-title">${esc(m.rule === 'card' ? 'Cardpoint payout' : (e0 ? e0.who : titleCase(B.get(m.bank[0]).payer || '')))} <span style="font-size:15px;vertical-align:middle">${confChip(m.conf)}</span></h1>
      <p class="lead">The matcher found one answer, but it is the kind of answer that looks right and may not be. Look at both sides, then accept or say no.</p>
      <div class="panel"><h2>The two sides</h2>
        <div class="pair"><div><div class="side-head bank">At the bank</div>${bankTbl(m.bank)}</div><div class="mid">\u21c4</div><div><div class="side-head books">In the books</div>${booksTbl(m.books)}</div></div>
        <div class="diffbox ${d === 0 ? 'zero' : 'nz'}"><b class="num">${d === 0 ? '$0.00' : money(d, { sign: true })}</b><span>${diffText(d)}</span></div>
      </div>
      <div class="panel"><h2>Why the matcher thinks so</h2><div class="pad"><div class="why">${esc(m.why)}</div><p style="margin:10px 0 0;color:var(--muted);font-size:13px">${m.tags.map(t => `<span class="chip" style="margin-right:6px">${esc(t)}</span>`).join('')}</p></div></div>
      <div class="actions"><button class="btn primary" data-act="accept">${kbd('Enter')} Accept this match</button><button class="btn" data-act="reject">${kbd('X')} Not these</button><button class="btn" data-act="pick">${kbd('M')} Pick the lines myself</button></div>`;
  }
  const side = w.side; const get = side === 'bank' ? B : E;
  const first = get.get(w.ids[0]);
  const o = C.catOf(w.ids[0]);
  const cat = C.CATS[w.cat] || C.CATS.open;
  const prim = primaryFor(w);
  const cands = w._cands || [];
  const titleBank = w.type === 'group' ? C.groupLabel(side, w.ids) : (w.cat === 'missing' ? 'Money moved here and nobody wrote it down' : cat.title);
  const lines = side === 'bank' ? bankTbl(w.ids) : booksTbl(w.ids);
  let twin = '';
  if (w.cat === 'entered twice' && C.D.dupsBooks[w.ids[0]]) twin = `<div class="panel"><h2>The twin</h2>${booksTbl([C.D.dupsBooks[w.ids[0]], w.ids[0]])}</div>`;
  if (w.cat === 'paid twice' && C.D.dupsBank[w.ids[0]]) twin = `<div class="panel"><h2>Both payments</h2>${bankTbl([C.D.dupsBank[w.ids[0]], w.ids[0]])}</div>`;
  return `
    <h1 class="big-title">${esc(titleBank)}</h1>
    <p class="lead">${w.type === 'group' ? esc(groupLead(w)) : esc(o.why)}</p>
    <div class="panel"><h2><span class="side-tag ${side}">${side === 'bank' ? 'At the bank' : 'In the books'}</span><span class="chip ${side}">${plural(w.ids.length, side === 'bank' ? 'line' : 'entry', side === 'bank' ? 'lines' : 'entries')} \u00b7 ${money(w.ids.reduce((a, i) => a + get.get(i).c, 0))}</span></h2>${lines}</div>
    ${twin}
    <div class="panel"><h2>${cands.length ? 'The most likely answers' : 'Likely answers'}</h2>${cands.length ? candHtml(cands) : `<div class="pad" style="color:var(--ink-2)">${esc(noAnswer(w, side))}</div>`}</div>
    <div class="actions"><button class="btn primary" data-act="${prim.act}">${kbd('Enter')} ${esc(prim.label)}</button><button class="btn" data-act="explain">${kbd('E')} Explain it another way</button><button class="btn" data-act="pick">${kbd('M')} Pick the lines myself</button></div>`;
}

// ---------- PICKER ----------
function pickerRows(side) {
  const p = ui.picker;
  const q = p.q.trim().toLowerCase();
  const pool = side === 'bank' ? store.openBankLines() : store.openBookEntries();
  const anchor = p.anchor;
  let rows = pool.map(x => {
    let s = 0;
    if (anchor && anchor.side !== side) {
      // relevance to the anchor lines
      const anchors = anchor.ids.map(i => (anchor.side === 'bank' ? B : E).get(i));
      const sumA = anchors.reduce((a, y) => a + y.c, 0);
      for (const a of anchors) {
        const l = side === 'bank' ? x : a, e = side === 'bank' ? a : x;
        const nm = (l.who && l.who === e.who) ? 24 : (C.similar(l.payer || l.text, e.who) >= 0.5 ? 14 : 0);
        const am = l.c === e.c ? 48 : (C.typoKind(l.c, e.c) ? 32 : 0);
        const part = ((x.c < 0) === (sumA < 0) && Math.abs(x.c) <= Math.abs(sumA)) ? 6 : 0;
        const inv = (e.inv && l.refs && l.refs.includes(e.inv)) ? 24 : 0;
        const lag = C.dayDiff(l.date, e.date); const dt = lag >= -2 && lag <= 12 ? 8 : 0;
        s = Math.max(s, nm + am + part + inv + dt);
      }
    }
    return { x, s };
  });
  if (q) rows = rows.filter(r => (r.x.id + ' ' + (r.x.text || '') + ' ' + (r.x.who || '') + ' ' + (r.x.ref || '') + ' ' + (r.x.payer || '') + ' ' + (r.x.note || '') + ' ' + money(r.x.c)).toLowerCase().includes(q));
  rows.sort((a, b) => b.s - a.s || Math.abs(b.x.c) - Math.abs(a.x.c) || a.x.date.localeCompare(b.x.date));
  return rows;
}
function viewPicker() {
  const p = ui.picker;
  const rb = pickerRows('bank'), rk = pickerRows('books');
  p.rb = rb; p.rk = rk;
  p.curB = Math.min(p.curB, Math.max(0, rb.length - 1)); p.curK = Math.min(p.curK, Math.max(0, rk.length - 1));
  const sb = [...p.selB].reduce((a, i) => a + B.get(i).c, 0), sk = [...p.selK].reduce((a, i) => a + E.get(i).c, 0);
  const diff = sb - sk;
  const ok = p.selB.size > 0 && p.selK.size > 0;
  const row = (r, i, side) => {
    const x = r.x, on = (side === 'bank' ? p.selB : p.selK).has(x.id), cur = p.col === side && (side === 'bank' ? p.curB : p.curK) === i;
    return `<div class="prow ${on ? 'on' : ''} ${cur ? 'cur' : ''}" data-prow="${side}:${i}"><span class="cb">${on ? '\u2713' : ''}</span><span style="font-weight:650;color:var(--ink-2)">${x.id}</span>
      <span class="tx">${side === 'bank' ? esc(x.text) : esc(x.who) + (x.ref ? ' \u00b7 ' + esc(x.ref) : '')}<small>${fd(x.date)}${side === 'books' ? ' \u00b7 ' + esc(x.by) : ''}${r.s >= 40 ? ' <span class="sc">\u2605 likely</span>' : ''}</small></span><span class="am num">${money(x.c)}</span></div>`;
  };
  const guess = diff === 0 ? '' : (Math.abs(diff) <= 2500 && C.typoKind(sb, sk) == null ? '' : '');
  const anim = p.anim; p.anim = false;
  return `<div class="picker ${anim ? 'anim' : ''}">
    <div class="picker-head"><h2>Match by hand</h2><input id="pq" placeholder="Search names, amounts, invoice numbers  (/)" value="${esc(p.q)}"><span style="color:var(--muted)">Pick one or several on either side. The difference is always below.</span></div>
    <div class="picker-cols">
      <div class="pcol ${p.col === 'bank' ? 'act' : ''}"><div class="side-head bank">At the bank \u00b7 ${rb.length} open</div><div class="plist" data-scroll="pb">${rb.map((r, i) => row(r, i, 'bank')).join('') || '<div class="empty" style="padding:30px">No open bank lines.</div>'}</div></div>
      <div class="pcol ${p.col === 'books' ? 'act' : ''}"><div class="side-head books">In the books \u00b7 ${rk.length} open</div><div class="plist" data-scroll="pk">${rk.map((r, i) => row(r, i, 'books')).join('') || '<div class="empty" style="padding:30px">No open entries.</div>'}</div></div>
    </div>
    <div class="dock">
      <div class="sum"><small>Bank \u00b7 ${p.selB.size} picked</small><b class="num">${money(sb)}</b></div><span class="op">\u2212</span>
      <div class="sum"><small>Books \u00b7 ${p.selK.size} picked</small><b class="num">${money(sk)}</b></div><span class="op">=</span>
      <div class="sum res ${diff === 0 && ok ? 'zero' : 'nz'}"><small>Difference</small><b class="num">${ok ? (diff === 0 ? '$0.00' : money(diff, { sign: true })) : '\u2013'}</b></div>
      ${ok && diff !== 0 ? `<input class="note" id="pnote" placeholder="Why do they differ? (a fee, a typo\u2026)" value="${esc(p.note)}">` : `<div class="msg">${!ok ? (p.selB.size ? 'Now pick the entries on the books side.' : p.selK.size ? 'Now pick the lines on the bank side.' : 'Pick lines on both sides. Tab switches side, Space picks.') : 'It adds up to the cent.'}</div>`}
      <span style="flex:1"></span>
      <button class="btn" data-act="pclose">${kbd('Esc')} Close</button>
      <button class="btn primary" data-act="pmatch" ${ok ? '' : 'disabled'}>${kbd('Enter')} Match them</button>
    </div></div>`;
}
export function openPicker(anchor) {
  ui.picker = { col: anchor && anchor.side === 'bank' ? 'books' : 'bank', curB: 0, curK: 0, selB: new Set(), selK: new Set(), q: '', note: '', anchor: anchor || null, anim: true };
  if (anchor) { for (const id of anchor.ids) (anchor.side === 'bank' ? ui.picker.selB : ui.picker.selK).add(id); }
  if (anchor && anchor.preset) { for (const id of anchor.preset) (anchor.side === 'bank' ? ui.picker.selK : ui.picker.selB).add(id); }
  render();
}
function pickerKey(e) {
  const p = ui.picker;
  const typing = e.target && (e.target.id === 'pq' || e.target.id === 'pnote');
  if (e.key === 'Escape') { if (typing) { e.target.blur(); } else { ui.picker = null; } render(); return true; }
  if (typing) {
    if (e.target.id === 'pq') { if (e.key === 'Enter') { e.target.blur(); } else return false; setTimeout(() => { p.q = $('#pq') ? $('#pq').value : p.q; }, 0); return true; }
    if (e.target.id === 'pnote' && e.key === 'Enter') { p.note = e.target.value; doPickerMatch(); return true; }
    return false;
  }
  const col = p.col; const list = col === 'bank' ? p.rb : p.rk; const key = col === 'bank' ? 'curB' : 'curK';
  switch (e.key) {
    case 'Tab': p.col = col === 'bank' ? 'books' : 'bank'; A.cue('move'); render(); return true;
    case 'ArrowDown': case 'j': p[key] = Math.min(list.length - 1, p[key] + 1); A.cue('move'); render(); return true;
    case 'ArrowUp': case 'k': p[key] = Math.max(0, p[key] - 1); A.cue('move'); render(); return true;
    case 'ArrowLeft': case 'h': p.col = 'bank'; render(); return true;
    case 'ArrowRight': case 'l': p.col = 'books'; render(); return true;
    case ' ': { const r = list[p[key]]; if (r) { const s = col === 'bank' ? p.selB : p.selK; if (s.has(r.x.id)) s.delete(r.x.id); else s.add(r.x.id); A.cue('select'); render(); } return true; }
    case 'Enter': doPickerMatch(); return true;
    case 'c': case 'C': p.selB.clear(); p.selK.clear(); render(); return true;
    case '/': setTimeout(() => { const i = $('#pq'); if (i) i.focus(); }, 0); e.preventDefault(); return true;
  }
  return true;
}
function doPickerMatch() {
  const p = ui.picker;
  if (!p.selB.size || !p.selK.size) { toast('Pick at least one line on each side'); return; }
  const note = p.note.trim();
  const sb = [...p.selB].reduce((a, i) => a + B.get(i).c, 0), sk = [...p.selK].reduce((a, i) => a + E.get(i).c, 0);
  const ev = store.push({ type: 'match', bank: [...p.selB], books: [...p.selK], note: note || '' });
  ui.picker = null;
  A.cue('match');
  toast(sb === sk ? 'Matched. It adds up.' : 'Matched with a difference of ' + money(sb - sk), true);
  render();
}

// ---------- actions on the open list ----------
function selected() { const w = C.buildWork(store); const i = ui.cur.open; return w[i] || null; }
export function act(name, arg) {
  const w = ui.screen === 'open' ? selected() : null;
  switch (name) {
    case 'undo': { const ev = store.undo(); if (ev) { A.cue('undo'); toast('Undone: ' + describe(ev)); } else toast('Nothing to undo'); return; }
    case 'accept': if (w && w.type === 'proposal') { const m = w.m; store.push({ type: 'accept', id: m.id }); A.cue('accept'); toast(`Matched ${m.bank.join(' + ')} with ${m.books.join(' + ')}`, true); } return;
    case 'reject': if (w && w.type === 'proposal') { store.push({ type: 'reject', id: w.m.id }); A.cue('reject'); toast('Left open. Both sides are on the list.', true); } return;
    case 'pick': if (w) { if (w.type === 'proposal') openPicker({ side: 'bank', ids: w.m.bank.slice(), preset: w.m.books.slice() }); else openPicker({ side: w.side, ids: w.ids.slice() }); } else openPicker(null); return;
    case 'explain': if (w && w.type !== 'proposal') openMenu(w); return;
    case 'agree': if (w && w.type !== 'proposal') { const key = C.defaultReason(w.side === 'bank' ? 'bank' : 'books', w.ids); store.push({ type: 'explain', ids: w.ids.slice(), reason: key, note: '' }); A.cue('accept'); toast(`Cleared ${plural(w.ids.length, 'item')}: ${C.reasonLabel(w.side === 'bank' ? 'bank' : 'books', key).split(' \u2013 ')[0]}`, true); } return;
    case 'cand0': case 'cand1': case 'cand2': {
      if (!w || w.type === 'proposal') return; const i = +name.slice(4); const cd = (C.candidates(store, w.side, w.ids[0], 3))[i]; if (!cd) return;
      const bank = w.side === 'bank' ? w.ids.slice() : cd.ids.slice(), books = w.side === 'bank' ? cd.ids.slice() : w.ids.slice();
      const sb = sumB(bank), se = sumE(books);
      store.push({ type: 'match', bank, books, note: '' }); A.cue('match'); toast(sb === se ? 'Matched. It adds up.' : 'Matched with a difference of ' + money(sb - se), true); return;
    }
    case 'sound': toggleSound(); return;
    case 'help': ui.help = !ui.help; render(); return;
    case 'print': window.print(); return;
    case 'csv': downloadCsv(); return;
    case 'pclose': ui.picker = null; render(); return;
    case 'pmatch': doPickerMatch(); return;
  }
}
function describe(ev) {
  return { accept: 'accepted a match', reject: 'said no to a match', match: 'matched by hand', unmatch: 'took a match apart', explain: 'cleared as explained', unexplain: 'reopened' }[ev.type] || ev.type;
}
export async function toggleSound() {
  if (A.isOn()) { A.disable(); toast('Sound off'); } else { const s = await A.enable(); A.cue('accept'); toast(s === 'running' ? 'Sound on' : 'Sound is blocked by the browser until you press a key'); }
  render();
}

// ---------- explain menu ----------
function openMenu(w) { ui.menu = { w, cur: 0, other: false }; render(); }
function renderMenu() {
  const el = $('#modal');
  if (!ui.menu) { el.classList.remove('on'); el.innerHTML = ''; return; }
  const w = ui.menu.w; const side = w.side === 'bank' ? 'bank' : 'books';
  const opts = C.REASONS[side];
  el.innerHTML = `<div class="menu"><h2>What is this?</h2>${opts.map((o, i) => `<div class="opt ${i === ui.menu.cur ? 'cur' : ''}" data-opt="${i}">${kbd(String(i + 1))}<span>${esc(o.label)}</span></div>`).join('')}${ui.menu.other ? `<input id="mnote" placeholder="A few words, then Enter" autofocus>` : ''}</div>`;
  el.classList.add('on');
  if (ui.menu.other) setTimeout(() => { const i = $('#mnote'); if (i) i.focus(); }, 0);
}
function chooseReason(i, note) {
  const w = ui.menu.w; const side = w.side === 'bank' ? 'bank' : 'books'; const o = C.REASONS[side][i]; if (!o) return;
  if (o.key === 'other' && note == null) { ui.menu.other = true; renderMenu(); return; }
  store.push({ type: 'explain', ids: w.ids.slice(), reason: o.key, note: note || '' });
  ui.menu = null; A.cue('accept'); toast('Cleared: ' + o.label.split(' \u2013 ')[0], true); render();
}

// ---------- MATCHED ----------
function matchRows() {
  let gs = [...store.groups.values()];
  const q = ui.q.trim().toLowerCase();
  if (ui.filter === 'less') gs = gs.filter(g => g.conf < 0.95);
  if (ui.filter === 'diff') gs = gs.filter(g => g.diff !== 0);
  if (ui.filter === 'many') gs = gs.filter(g => g.bank.length + g.books.length > 2 && g.rule !== 'card');
  if (ui.filter === 'card') gs = gs.filter(g => g.rule === 'card');
  if (ui.filter === 'hand') gs = gs.filter(g => g.src === 'hand' || g.src === 'accepted');
  if (q) gs = gs.filter(g => (g.id + ' ' + g.why + ' ' + g.bank.map(i => B.get(i).text + ' ' + B.get(i).id + ' ' + money(B.get(i).c)).join(' ') + ' ' + g.books.map(i => E.get(i).who + ' ' + E.get(i).ref + ' ' + E.get(i).id + ' ' + money(E.get(i).c)).join(' ')).toLowerCase().includes(q));
  gs.sort((a, b) => (a.conf < 0.95 ? 0 : 1) - (b.conf < 0.95 ? 0 : 1) || (a.diff !== 0 ? 0 : 1) - (b.diff !== 0 ? 0 : 1) || (a.conf - b.conf) || B.get(a.bank[0] || 'B0').date.localeCompare(B.get(b.bank[0] || 'B0').date) || a.id.localeCompare(b.id));
  return gs;
}
function sideLines(ids, side, expanded) {
  const get = side === 'bank' ? B : E;
  const one = id => { const x = get.get(id); return side === 'bank'
    ? `<div>${esc(x.text)}<div class="sub">${x.id} \u00b7 ${fd(x.date)}</div></div>`
    : `<div>${esc(x.who)}${x.ref ? ' \u00b7 ' + esc(x.ref) : ''}<div class="sub">${x.id} \u00b7 ${fd(x.date)}${x.note ? ' \u00b7 ' + esc(x.note) : ''}</div></div>`; };
  if (ids.length <= 4 || expanded) return ids.map(one).join('');
  const xs = ids.map(i => get.get(i));
  const first = xs.map(x => x.date).sort()[0], last = xs.map(x => x.date).sort().pop();
  const kinds = [...new Set(xs.map(x => x.kind === 'card sales' ? 'days of card sales' : x.kind === 'card refund' ? 'refunds' : x.kind))];
  if (xs.every(x => x.kind === 'card sales' || x.kind === 'card refund')) {
    const nr = xs.filter(x => x.kind === 'card refund').length, ns = xs.length - nr;
    return `<div>Shop \u00b7 ${plural(ns, 'day')} of card sales${nr ? ' and ' + plural(nr, 'refund') : ''}<div class="sub">${xs[0].id}\u2013${xs[xs.length - 1].id} \u00b7 ${fd(first)} to ${fd(last)} \u00b7 Enter shows them</div></div>`;
  }
  return ids.slice(0, 3).map(one).join('') + `<div class="sub">\u2026 and ${ids.length - 3} more \u00b7 Enter shows them</div>`;
}
function viewMatched() {
  const gs = matchRows(); ui.mrows = gs;
  ui.cur.matched = Math.min(ui.cur.matched, Math.max(0, gs.length - 1));
  const nchk = gs.filter(g => store.checked.has(g.id)).length;
  const seg = [['all', 'All'], ['less', 'Less sure'], ['diff', 'With a difference'], ['many', 'Several lines'], ['card', 'Card weeks'], ['hand', 'By hand']];
  const rows = gs.map((g, i) => {
    const ex = ui.expanded.has(g.id);
    const bl = sideLines(g.bank, 'bank', ex);
    const el = sideLines(g.books, 'books', ex);
    const sbk = sumB(g.bank), ske = sumE(g.books);
    const chk = store.checked.has(g.id);
    return `<div class="mrow ${i === ui.cur.matched ? 'cur' : ''} ${chk ? 'chk' : ''}" data-mrow="${i}">
      <span class="cbx">${chk ? '\u2713' : ''}</span>
      <span>${g.conf >= 0.95 ? '<span class="chip ok">Sure</span>' : confChip(g.conf)}</span>
      <div class="l">${bl}</div><div class="am num">${money(sbk)}</div><div class="ar">\u21c4</div>
      <div class="l">${el}</div><div class="am num">${money(ske)}</div>
      <div class="num" style="font-weight:600;color:${g.diff ? 'var(--warn)' : 'var(--ok)'}">${g.diff ? money(g.diff, { sign: true }) : 'adds up'}</div>
      <div class="why">${esc(g.why)}${(g.tags || []).includes('by hand') ? ' <span class="chip thread">by hand</span>' : ''}${ui.expanded.has(g.id) ? `<div style="margin-top:6px"><button class="linkbtn" data-unmatch="${esc(g.id)}">Take this apart</button></div>` : ''}</div></div>`;
  }).join('');
  return `<div class="matched"><div class="mbar"><h1>Matched</h1><div class="seg">${seg.map(([k, l]) => `<button class="${ui.filter === k ? 'on' : ''}" data-filter="${k}">${l}</button>`).join('')}</div>
    <input id="mq" placeholder="Search a name, amount, invoice\u2026  (/)" value="${esc(ui.q)}"><span style="color:var(--muted);margin-left:auto">${plural(gs.length, 'match', 'matches')} \u00b7 ${nchk} checked</span></div>
    <div class="mlist" data-scroll="mlist"><div class="mhead"><span></span><span>Sure?</span><span>At the bank</span><span style="text-align:right">Amount</span><span></span><span>In the books</span><span style="text-align:right">Amount</span><span>Difference</span><span>Why</span></div>${rows || '<div class="empty">Nothing here.</div>'}</div></div>`;
}

// ---------- STATEMENT ----------
function viewStmt() {
  const S = C.statement(store);
  ui.stmt = S;
  const M = C.D.meta;
  const rowCount = S.rows.length;
  ui.cur.stmt = Math.min(ui.cur.stmt, rowCount + 2);
  const sgn = n => `<span class="${n < 0 ? 'neg' : n > 0 ? 'pos' : ''}">${n === 0 ? '$0.00' : money(n, { sign: true })}</span>`;
  const maxAbs = Math.max(1, Math.abs(S.diff), Math.abs(S.opening), ...S.rows.map(r => Math.abs(r.amount)));
  const dv = n => `<div class="dv"><i class="${n < 0 ? 'neg' : 'pos'}" style="width:${(Math.abs(n) / maxAbs * 50).toFixed(2)}%"></i></div>`;
  const rows = S.rows.map((r, i) => `<button class="srow ${ui.cur.stmt === i + 3 ? 'cur' : ''}" data-srow="${i}"><div class="lab"><b>${esc(r.label)}</b><small>${r.bank.length ? plural(r.bank.length, 'bank line') : ''}${r.bank.length && r.books.length ? ' and ' : ''}${r.books.length ? plural(r.books.length, 'entry', 'entries') : ''}</small></div>${dv(r.amount)}<div class="amt num">${sgn(r.amount)}</div></button>`).join('');
  const un = S.unexplained;
  return `<div class="stmt" data-scroll="stmt"><div class="stmt-in">
    <div class="stmt-head"><div><h1>${un === 0 ? 'It adds up. Every cent.' : 'Not quite there yet.'}</h1>
    <p class="sub">The bank ends the year on one number and the books on another. The difference is made of the lines below and nothing else. Press a number to see the lines behind it.</p></div>
    <div class="checkline ${un === 0 ? '' : 'nz'}">${un === 0 ? '\u2713 Every cent accounted for<small>Nothing left over</small>' : `\u26a0 ${money(un)} not accounted for yet`}</div></div>
    <div class="bigtwo">
      <button class="bigno bank ${ui.cur.stmt === 0 ? 'cur' : ''}" data-srow="bank"><small>The bank at ${fd(M.lastDate)}</small><b>${money(S.bankClose)}</b><span>from ${money(S.bankOpen)} at the start of the year</span></button>
      <button class="bigno books ${ui.cur.stmt === 1 ? 'cur' : ''}" data-srow="books"><small>The books at ${fd(M.lastDate)}</small><b>${money(S.booksClose)}</b><span>from ${money(S.booksOpen)}: three December checks were already taken out</span></button>
      <button class="bigno diff ${ui.cur.stmt === 2 ? 'cur' : ''}" data-srow="matches"><small>The bank is lower by</small><b>${money(S.diff)}</b><span>${plural(store.groups.size, 'match', 'matches')} made; what is left is below</span></button>
    </div>
    ${ui.stmtMode === 'classic' ? classicHtml(S, sgn) : ''}
    <div class="panel" ${ui.stmtMode === 'classic' ? 'hidden' : ''}><h2>What the difference is made of</h2>
      <div class="srow startrow"><div class="lab"><b>Where the two started</b><small>The books began the year lower because three checks written in December had not been cashed yet</small></div>${dv(S.opening)}<div class="amt num">${sgn(S.opening)}</div></div>
      ${rows}
      <div class="srow total"><div class="lab"><b>Bank minus books at the end of the year</b></div>${dv(S.diff)}<div class="amt num">${money(S.diff)}</div></div>
    </div>
    <p style="color:var(--ink-2);margin:0">Lines you have explained by hand are counted under the reason you gave. Lines still open are counted under what the matcher thinks they are. ${kbd('T')} shows the same thing the way an accountant writes it.</p>
  </div></div>`;
}
function classicHtml(S, sgn) {
  const c = S.classic;
  const row = (r, sign) => `<button class="srow ${''}" data-srow="${r.idx}"><div class="lab"><b>${esc(r.label)}</b><small>${r.bank.length ? plural(r.bank.length, 'bank line') : ''}${r.bank.length && r.books.length ? ' and ' : ''}${r.books.length ? plural(r.books.length, 'entry', 'entries') : ''}</small></div><div></div><div class="amt num">${sgn(r.amount)}</div></button>`;
  const ok = c.adjBank === c.adjBooks;
  return `<div class="panel"><h2>The bank, adjusted <span style="text-transform:none;letter-spacing:0;font-weight:500">what the bank will show once the entries below reach it</span></h2>
      <button class="srow" data-srow="bank"><div class="lab"><b>Balance per the bank at ${fd(C.D.meta.lastDate)}</b></div><div></div><div class="amt num">${money(S.bankClose)}</div></button>
      ${c.bankAdj.map(r => row(r)).join('') || '<div class="srow"><div class="lab"><small>Nothing in transit.</small></div></div>'}
      <div class="srow total"><div class="lab"><b>Adjusted bank balance</b></div><div></div><div class="amt num">${money(c.adjBank)}</div></div></div>
    <div class="panel"><h2>The books, adjusted <span style="text-transform:none;letter-spacing:0;font-weight:500">what the books will show once the corrections below are made</span></h2>
      <button class="srow" data-srow="books"><div class="lab"><b>Balance per the books at ${fd(C.D.meta.lastDate)}</b></div><div></div><div class="amt num">${money(S.booksClose)}</div></button>
      ${c.booksAdj.map(r => row(r)).join('')}
      <div class="srow total"><div class="lab"><b>Adjusted books balance</b></div><div></div><div class="amt num">${money(c.adjBooks)}</div></div>
      <div class="checkline ${ok ? '' : 'nz'}">${ok ? '\u2713 The two agree. The three December checks are in neither list: the books took them out last year and the bank took them out in January.' : `\u26a0 The two differ by ${money(c.adjBank - c.adjBooks)}.`}</div></div>`;
}
function openStmtRow(i) {
  const S = ui.stmt || C.statement(store);
  if (i === 'bank') return openDrawer({ title: 'The bank balance, month by month', monthly: 'bank' });
  if (i === 'books') return openDrawer({ title: 'The books balance, month by month', monthly: 'books' });
  if (i === 'matches') { ui.screen = 'matched'; render(); return; }
  const r = S.rows[+i]; if (!r) return;
  openDrawer({ title: r.label, bank: r.bank, books: r.books, amount: r.amount, groups: r.groups });
}

// ---------- OWNER ----------
function viewOwner() {
  const F = C.D.findings, N = C.D.notes;
  ui.olinks = [];
  const linkBtn = (bank, books, label) => { const idx = ui.olinks.length; ui.olinks.push({ bank, books, title: label }); return `<button class="linkbtn ${ui.cur.owner === idx ? 'cur' : ''}" data-olink="${idx}">Show the lines</button>`; };
  const fhtml = F.map((f, fi) => `<div class="finding"><div class="pad">
      <div class="total num">${C.money(f.amount)}</div>
      <h2>${esc(f.title)}</h2>
      <p class="sum">${esc(f.summary)}</p>
      <ul>${f.evidence.map(ev => `<li><span class="bul"></span><span>${esc(ev.text)}</span>${(ev.bank.length || ev.books.length) ? linkBtn(ev.bank, ev.books, f.title) : '<span></span>'}</li>`).join('')}</ul>
      <div class="caveat">${esc(f.caveat)}</div>
      <div class="actions" style="margin-top:14px">${linkBtn(f.bank, f.books, f.title).replace('Show the lines', 'Show all the payments and bills')}</div>
    </div></div>`).join('');
  const nhtml = N.map(n => `<div class="finding note"><div class="pad"><h2 style="font-size:22px">${esc(n.title)}</h2><p class="sum" style="margin-bottom:10px">${esc(n.text)}</p>${linkBtn(n.bank, n.books || [], n.title)}</div></div>`).join('');
  return `<div class="owner" data-scroll="owner"><div class="owner-in">
    <h1>${F.length ? 'What the owner has to hear' : 'Nothing here that is not an ordinary mistake'}</h1>
    <p class="sub" style="color:var(--ink-2);max-width:74ch">${F.length ? 'Most of what is wrong in these books is Friday afternoon. This is not. Each point says what it rests on, and what it does not show.' : 'Everything that differs looks like typing, timing, fees or a missed entry.'}</p>
    ${fhtml}
    ${N.length ? `<h1 style="font-size:26px;margin-top:34px">Also worth knowing</h1><p style="color:var(--ink-2)">None of these is proof of anything. They are things a careful person would want to ask about.</p>${nhtml}` : ''}
  </div></div>`;
}

// ---------- DRAWER ----------
export function openDrawer(d) { ui.drawer = d; renderDrawer(); }
function monthly(side) {
  const M = C.D.meta; const rows = [];
  const items = side === 'bank' ? C.D.bank : C.D.books;
  const byM = new Map();
  for (const x of items) { const k = x.date.slice(0, 7); if (!byM.has(k)) byM.set(k, { n: 0, s: 0, ids: [] }); const o = byM.get(k); o.n++; o.s += x.c; o.ids.push(x.id); }
  let bal = side === 'bank' ? M.bankOpen : M.booksOpen;
  const open = ui.drawer.months || (ui.drawer.months = new Set());
  rows.push(`<tr><td>Start of the year</td><td class="r"></td><td class="r num">${money(bal)}</td></tr>`);
  for (const [k, o] of [...byM.entries()].sort()) {
    bal += o.s;
    const name = new Date(k + '-15T12:00').toLocaleString('en-US', { month: 'long' });
    rows.push(`<tr data-month="${k}" style="cursor:pointer"><td><b>${open.has(k) ? '\u25be' : '\u25b8'} ${name}</b></td><td class="r num">${o.n} ${side === 'bank' ? 'lines' : 'entries'} \u00b7 ${money(o.s, { sign: true })}</td><td class="r num">${money(bal)}</td></tr>`);
    if (open.has(k)) rows.push(`<tr><td colspan="3" style="padding:0">${side === 'bank' ? bankTbl(o.ids) : booksTbl(o.ids)}</td></tr>`);
  }
  return `<table class="lines"><tr><th>Month (press to open its lines)</th><th class="r">Moved</th><th class="r">Balance after</th></tr>${rows.join('')}</table>`;
}
function renderDrawer() {
  const el = $('#drawer'); const d = ui.drawer;
  if (!d) { el.classList.remove('on'); el.setAttribute('aria-hidden', 'true'); return; }
  let body = '';
  if (d.monthly) body = `<h3 style="color:var(--muted)">${d.monthly === 'bank' ? 'Opening balance is the first bank line\u2019s balance less its amount. Closing is the last line\u2019s balance.' : 'The books start where the bank started, less three checks written in December.'}</h3>` + monthly(d.monthly);
  else {
    if (d.bank && d.bank.length) body += `<h3 style="color:var(--bank)">At the bank \u00b7 ${plural(d.bank.length, 'line')}</h3>` + bankTbl(d.bank);
    if (d.books && d.books.length) body += `<h3 style="color:var(--books)">In the books \u00b7 ${plural(d.books.length, 'entry', 'entries')}</h3>` + booksTbl(d.books);
    if (d.groups && d.groups.length) body += `<h3 style="color:var(--muted)">Why each difference</h3><div style="padding:0 22px 16px">${d.groups.map(id => { const g = store.groups.get(id); return g ? `<p style="margin:6px 0">${esc(g.why)}</p>` : ''; }).join('')}</div>`;
  }
  el.innerHTML = `<div class="dh"><h2>${esc(d.title)}${d.amount != null ? ` <span class="num" style="color:var(--thread)">${money(d.amount, { sign: true })}</span>` : ''}</h2><button class="btn" data-act="dclose">${kbd('Esc')}</button></div><div class="db">${body}</div>`;
  el.classList.add('on'); el.setAttribute('aria-hidden', 'false');
}

// ---------- a spreadsheet for the accountant ----------
export function downloadCsv() {
  const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const rows = [['status', 'kind', 'bank lines', 'bank date', 'bank text', 'bank amount', 'books entries', 'books who and reference', 'books amount', 'bank minus books', 'why', 'decided by', 'checked']];
  const d = c => (c / 100).toFixed(2);
  const sumB = ids => ids.reduce((a, i) => a + B.get(i).c, 0), sumE = ids => ids.reduce((a, i) => a + E.get(i).c, 0);
  for (const g of [...store.groups.values()].sort((a, b) => (B.get(a.bank[0] || 'B0001').date).localeCompare(B.get(b.bank[0] || 'B0001').date))) {
    rows.push(['matched', g.rule, g.bank.join(' '), g.bank.length ? B.get(g.bank[0]).date : '', g.bank.map(i => B.get(i).text).join(' + '), d(sumB(g.bank)), g.books.join(' '), g.books.map(i => E.get(i).who + ' ' + E.get(i).ref).join(' + '), d(sumE(g.books)), d(g.diff), g.why, g.src === 'engine' ? 'matcher' : g.src === 'hand' ? 'by hand' : 'matcher, accepted', store.checked.has(g.id) ? 'yes' : '']);
  }
  for (const l of C.D.bank) if (!store.bankIn.has(l.id)) { const x = store.explained.get(l.id); rows.push(['bank only', '', l.id, l.date, l.text, d(l.c), '', '', '', '', (x ? C.reasonLabel('bank', x.reason) + (x.note ? ' (' + x.note + ')' : '') + '. ' : '') + C.catOf(l.id).why, x ? 'by hand' : 'matcher', '']); }
  for (const e of C.D.books) if (!store.bookIn.has(e.id)) { const x = store.explained.get(e.id); rows.push(['books only', '', '', '', '', '', e.id, e.who + ' ' + e.ref, d(e.c), '', (x ? C.reasonLabel('books', x.reason) + (x.note ? ' (' + x.note + ')' : '') + '. ' : '') + C.catOf(e.id).why, x ? 'by hand' : 'matcher', '']); }
  const blob = new Blob([rows.map(r => r.map(q).join(',')).join('\n')], { type: 'text/csv' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `tern-street-${C.D.meta.year}-reconciliation.csv`; document.body.appendChild(a); a.click(); a.remove();
  toast('Saved as a spreadsheet');
}

// ---------- keyboard ----------
export function go(screen) {
  if (ui.screen !== screen) { A.cue('screen'); }
  ui.screen = screen; ui.picker = null; ui.menu = null; ui.drawer = null; ui.help = false; render();
}
function moveCur(n, max) { return Math.max(0, Math.min(max, n)); }
export function onKey(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key;
  if (A.isOn()) A.tryResume();
  // help overlay
  if (ui.help) { if (k === 'Escape' || k === '?') { ui.help = false; render(); } return; }
  if (ui.picker) { if (pickerKey(e)) { e.preventDefault(); } return; }
  if (ui.menu) {
    if (k === 'Escape') { ui.menu = null; render(); e.preventDefault(); return; }
    if (ui.menu.other) { if (k === 'Enter') { const v = $('#mnote').value; chooseReason(C.REASONS[ui.menu.w.side === 'bank' ? 'bank' : 'books'].findIndex(o => o.key === 'other'), v || 'noted'); } return; }
    if (/^[1-9]$/.test(k)) { chooseReason(+k - 1); e.preventDefault(); return; }
    if (k === 'ArrowDown' || k === 'j') { ui.menu.cur++; render(); e.preventDefault(); return; }
    if (k === 'ArrowUp' || k === 'k') { ui.menu.cur = Math.max(0, ui.menu.cur - 1); render(); e.preventDefault(); return; }
    if (k === 'Enter') { chooseReason(ui.menu.cur); e.preventDefault(); }
    return;
  }
  const t = e.target;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) {
    if (k === 'Escape' || k === 'Enter') { t.blur(); render(); e.preventDefault(); }
    else if (t.id === 'mq') { setTimeout(() => { ui.q = t.value; const pos = t.selectionStart; render(); const n = $('#mq'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }, 0); }
    return;
  }
  if (ui.drawer && k === 'Escape') { ui.drawer = null; render(); e.preventDefault(); return; }
  if (/^[1-5]$/.test(k)) { go(['open', 'matched', 'stmt', 'owner', 'report'][+k - 1]); e.preventDefault(); return; }
  if (k === '?') { ui.help = true; render(); showHelp(); e.preventDefault(); return; }
  if (k === 'u' || k === 'U') { act('undo'); e.preventDefault(); return; }
  if (k === 's' || k === 'S') { act('sound'); e.preventDefault(); return; }
  if (ui.screen === 'open') return openKey(e);
  if (ui.screen === 'matched') return matchedKey(e);
  if (ui.screen === 'stmt') return stmtKey(e);
  if (ui.screen === 'owner') return ownerKey(e);
  if (ui.screen === 'report' && (k === 'p' || k === 'P')) { window.print(); e.preventDefault(); }
}
function hasCand(i) { const w = selected(); return !!(w && w.type !== 'proposal' && w._cands && w._cands[i]); }
function openKey(e) {
  const k = e.key; const work = C.buildWork(store);
  const keyHot = x => { const el = document.querySelector(`#keys kbd[data-k="${x}"]`); if (el) { el.classList.add('hot'); setTimeout(() => el.classList.remove('hot'), 220); } };
  if (k === 'j' || k === 'ArrowDown') { ui.cur.open = moveCur(ui.cur.open + 1, work.length - 1); ui.selKey = work[ui.cur.open]?.key; A.cue('move'); render(); e.preventDefault(); return; }
  if (k === 'k' || k === 'ArrowUp') { ui.cur.open = moveCur(ui.cur.open - 1, work.length - 1); ui.selKey = work[ui.cur.open]?.key; A.cue('move'); render(); e.preventDefault(); return; }
  if (k === 'Home' || k === 'g') { ui.cur.open = 0; ui.selKey = work[0]?.key; A.cue('move'); render(); e.preventDefault(); return; }
  if (k === 'End' || k === 'G') { ui.cur.open = work.length - 1; ui.selKey = work[ui.cur.open]?.key; A.cue('move'); render(); e.preventDefault(); return; }
  const w = work[ui.cur.open];
  if (!w) { if (k === 'm' || k === 'M') { openPicker(null); e.preventDefault(); } return; }
  const gone = () => { ui.lastFresh = new Set(); };
  if (k === 'Enter') { e.preventDefault(); if (w.type === 'proposal') act('accept'); else { primaryFor(w); const p = primaryFor(w); act(p.act); } return; }
  if (k === 'x' || k === 'X') { act('reject'); e.preventDefault(); return; }
  if (k === 'm' || k === 'M') { act('pick'); e.preventDefault(); return; }
  if (k === 'e' || k === 'E') { act('explain'); e.preventDefault(); return; }
  if (k === 'a' || k === 'b' || k === 'c' || k === 'A' || k === 'B' || k === 'C') { act('cand' + 'abc'.indexOf(k.toLowerCase())); e.preventDefault(); return; }
}
function curTo(i) {
  const rows = document.querySelectorAll('.mrow');
  if (!rows.length) return;
  const old = rows[ui.cur.matched]; if (old) old.classList.remove('cur');
  ui.cur.matched = i;
  const nw = rows[i]; if (nw) { nw.classList.add('cur'); nw.scrollIntoView({ block: 'nearest' }); }
}
function matchedKey(e) {
  const k = e.key; const n = (ui.mrows || []).length;
  if (k === 'j' || k === 'ArrowDown') { curTo(moveCur(ui.cur.matched + 1, n - 1)); A.cue('move'); e.preventDefault(); }
  else if (k === 'k' || k === 'ArrowUp') { curTo(moveCur(ui.cur.matched - 1, n - 1)); A.cue('move'); e.preventDefault(); }
  else if (k === 'Home' || k === 'g') { curTo(0); e.preventDefault(); }
  else if (k === 'End' || k === 'G') { curTo(n - 1); e.preventDefault(); }
  else if (k === 'PageDown') { curTo(moveCur(ui.cur.matched + 15, n - 1)); A.cue('page'); e.preventDefault(); }
  else if (k === 'PageUp') { curTo(moveCur(ui.cur.matched - 15, n - 1)); A.cue('page'); e.preventDefault(); }
  else if (k === ' ') { const g = ui.mrows[ui.cur.matched]; if (g) { store.toggleChecked(g.id); A.cue('select'); ui.cur.matched = moveCur(ui.cur.matched + 1, n - 1); render(); } e.preventDefault(); }
  else if (k === 'Enter') { const g = ui.mrows[ui.cur.matched]; if (g) { if (ui.expanded.has(g.id)) ui.expanded.delete(g.id); else ui.expanded.add(g.id); render({ noScroll: false }); } e.preventDefault(); }
  else if (k === 'v' || k === 'V') { const from = ui.cur.matched; let cnt = 0; for (let i = from; i < Math.min(n, from + 20); i++) { if (!store.checked.has(ui.mrows[i].id)) { store.checked.add(ui.mrows[i].id); cnt++; } } store.save(); ui.cur.matched = moveCur(from + 20, n - 1); A.cue('page'); toast(`Ticked ${cnt} as checked`); render(); e.preventDefault(); }
  else if (k === 'r' || k === 'R') { const g = ui.mrows[ui.cur.matched]; if (g) { const bank = g.bank.slice(), books = g.books.slice(); store.push({ type: 'unmatch', id: g.id }); ui.screen = 'open'; openPicker({ side: 'bank', ids: bank, preset: books }); A.cue('reject'); } e.preventDefault(); }
  else if (k === 'd' || k === 'D') { const g = ui.mrows[ui.cur.matched]; if (g) { store.push({ type: 'unmatch', id: g.id }); A.cue('reject'); toast('Taken apart. The lines are back on the open list.', true); } e.preventDefault(); }
  else if (k === 'f' || k === 'F') { const order = ['all', 'less', 'diff', 'many', 'card', 'hand']; ui.filter = order[(order.indexOf(ui.filter) + 1) % order.length]; ui.cur.matched = 0; A.cue('move'); render(); e.preventDefault(); }
  else if (k === '/') { const i = $('#mq'); if (i) { i.focus(); i.select(); } e.preventDefault(); }
}
function stmtKey(e) {
  const k = e.key; const n = (ui.stmt ? ui.stmt.rows.length : 0) + 3;
  if (k === 't' || k === 'T') { ui.stmtMode = ui.stmtMode === 'classic' ? 'diff' : 'classic'; A.cue('page'); render(); e.preventDefault(); return; }
  if (k === 'j' || k === 'ArrowDown') { ui.cur.stmt = moveCur(ui.cur.stmt + 1, n - 1); A.cue('move'); render(); e.preventDefault(); }
  else if (k === 'k' || k === 'ArrowUp') { ui.cur.stmt = moveCur(ui.cur.stmt - 1, n - 1); A.cue('move'); render(); e.preventDefault(); }
  else if (k === 'Enter') { const c = ui.cur.stmt; openStmtRow(c === 0 ? 'bank' : c === 1 ? 'books' : c === 2 ? 'matches' : c - 3); A.cue('page'); e.preventDefault(); }
}
function ownerKey(e) {
  const k = e.key; const n = (ui.olinks || []).length;
  if (k === 'j' || k === 'ArrowDown') { ui.cur.owner = moveCur(ui.cur.owner + 1, n - 1); A.cue('move'); render(); e.preventDefault(); }
  else if (k === 'k' || k === 'ArrowUp') { ui.cur.owner = moveCur(ui.cur.owner - 1, n - 1); A.cue('move'); render(); e.preventDefault(); }
  else if (k === 'Enter') { const l = ui.olinks[ui.cur.owner]; if (l) { openDrawer({ title: l.title, bank: l.bank, books: l.books }); A.cue('page'); } e.preventDefault(); }
}
function showHelp() {
  const m = $('#modal');
  m.innerHTML = `<div class="menu" style="width:700px"><h2>Keys</h2><div class="helpgrid">
    ${[['1 2 3 4 5', 'Open, Matched, Adds up, For the owner, Hand-over'], ['J K  \u2191 \u2193', 'Move down and up the list'], ['Enter', 'Do the main thing: accept, agree, open the lines'], ['X', 'Not these (a proposed match is wrong)'], ['M', 'Match by hand: pick one or several lines on either side'], ['A B C', 'Take the first, second or third likely answer'], ['Space', 'In the picker: pick a line. In Matched: tick it as checked'], ['Tab', 'In the picker: switch between bank and books'], ['E', 'Explain a line that has no match'], ['D', 'In Matched: take a match apart'], ['R', 'In Matched: take it apart and pick the lines again'], ['V', 'In Matched: tick the next twenty as checked'], ['U', 'Undo the last thing, as far back as you like'], ['/', 'Search'], ['S', 'Sound on or off'], ['Esc', 'Close whatever is open']].map(([a, b]) => `<span>${a.split('  ').map(x => x.split(' ').map(y => kbd(y)).join('')).join(' ')}</span><span>${b}</span>`).join('')}
  </div><div class="pad" style="padding:0 22px 18px;color:var(--ink-2)">Everything you do is saved as you go. Come back on Friday and it is all still there.</div></div>`;
  m.classList.add('on');
  const close = ev => { if (ev.type === 'click' && ev.target.closest('.menu')) return; ui.help = false; m.classList.remove('on'); m.innerHTML = ''; m.removeEventListener('click', close); };
  m.addEventListener('click', close);
}

// ---------- mouse ----------
export function onClick(e) {
  const t = e.target;
  const go_ = t.closest('[data-go]'); if (go_) { go(go_.dataset.go); return; }
  const a = t.closest('[data-act]'); if (a) { if (a.dataset.act === 'dclose') { ui.drawer = null; render(); } else act(a.dataset.act); return; }
  const card = t.closest('[data-card]'); if (card) { ui.cur.open = +card.dataset.card; const w = C.buildWork(store)[ui.cur.open]; ui.selKey = w && w.key; render(); return; }
  const cand = t.closest('[data-cand]'); if (cand) { act('cand' + cand.dataset.cand); return; }
  const mo = t.closest('[data-month]'); if (mo && ui.drawer) { const set = ui.drawer.months || (ui.drawer.months = new Set()); const k = mo.dataset.month; if (set.has(k)) set.delete(k); else set.add(k); const sc = document.querySelector('#drawer .db').scrollTop; renderDrawer(); document.querySelector('#drawer .db').scrollTop = sc; return; }
  const f = t.closest('[data-filter]'); if (f) { ui.filter = f.dataset.filter; ui.cur.matched = 0; render(); return; }
  const mr = t.closest('[data-mrow]'); if (mr) { const un = t.closest('[data-unmatch]'); if (un) { store.push({ type: 'unmatch', id: un.dataset.unmatch }); A.cue('reject'); toast('Taken apart. The lines are back on the open list.', true); return; } if (t.closest('.cbx')) { const g = ui.mrows[+mr.dataset.mrow]; store.toggleChecked(g.id); return; } ui.cur.matched = +mr.dataset.mrow; const g = ui.mrows[ui.cur.matched]; if (ui.expanded.has(g.id)) ui.expanded.delete(g.id); else ui.expanded.add(g.id); render(); return; }
  const sr = t.closest('[data-srow]'); if (sr) { openStmtRow(sr.dataset.srow); return; }
  const ol = t.closest('[data-olink]'); if (ol) { const l = ui.olinks[+ol.dataset.olink]; openDrawer({ title: l.title, bank: l.bank, books: l.books }); return; }
  const pr = t.closest('[data-prow]'); if (pr && ui.picker) { const [side, i] = pr.dataset.prow.split(':'); const p = ui.picker; p.col = side; p[side === 'bank' ? 'curB' : 'curK'] = +i; const r = (side === 'bank' ? p.rb : p.rk)[+i]; const s = side === 'bank' ? p.selB : p.selK; if (r) { if (s.has(r.x.id)) s.delete(r.x.id); else s.add(r.x.id); } render(); return; }
  const op = t.closest('[data-opt]'); if (op && ui.menu) { chooseReason(+op.dataset.opt); return; }
  if (ui.menu && t.id === 'modal') { ui.menu = null; render(); }
}
export function onInput(e) {
  if (e.target.id === 'pq' && ui.picker) { ui.picker.q = e.target.value; const pos = e.target.selectionStart; render(); const n = $('#pq'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }
  if (e.target.id === 'pnote' && ui.picker) { ui.picker.note = e.target.value; }
  if (e.target.id === 'mq') { ui.q = e.target.value; const pos = e.target.selectionStart; render(); const n = $('#mq'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }
}
