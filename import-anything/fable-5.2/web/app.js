import { html, render, useState, useEffect, useRef, useCallback, useLayoutEffect } from '/vendor/preact-htm.js';
import { foxglove } from '/foxglove.js';
import { Receipt, slipOf } from '/receipt.js';
import { sound } from '/sound.js';
import { int, money, plural, day, sayDate, listOf } from '/say.js';

const params = new URLSearchParams(location.search);
export const FILM = params.get('film') === '1';
// The film has a book of its own, empty every time, that nobody else can see.
const PRACTICE = FILM ? `film-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}` : params.get('practice') ? `practice-${params.get('practice')}` : null;

export async function api(path, { method = 'GET', body, raw } = {}) {
  const headers = {}; if (PRACTICE) headers['x-practice-book'] = PRACTICE;
  let r;
  try { r = await fetch('/api/' + path, { method, headers, body: raw ?? (body === undefined ? undefined : JSON.stringify(body)) }); }
  catch { throw new Error('The till isn’t answering. Check that Foxglove is still running, then try again. Nothing is lost.'); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'That didn’t work.');
  return d;
}
// Where the keyboard goes after something moved.
const focusSoon = sel => setTimeout(() => { const el = document.querySelector(sel); if (el && document.activeElement?.tagName !== 'INPUT') el.focus({ preventScroll: true }); }, 60);
const wait = ms => new Promise(r => setTimeout(r, ms));

let reading = ''; // the name of the file that was just dropped

// ---------- the whole page

function App() {
  const [route, setRoute] = useState(parse());
  const [book, setBook] = useState({ customers: 0, imports: [] });
  const [busy, setBusy] = useState(null);
  const [oops, setOops] = useState(null);
  const [drag, setDrag] = useState(false);
  const [toast, setToast] = useState(null);
  const [noise, setNoise] = useState(sound.on);

  useEffect(() => { const f = () => setRoute(parse()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  useEffect(() => { scrollTo({ top: 0, behavior: 'instant' }); setToast(null); }, [route.page, route.id]);
  const refresh = useCallback(() => api('book').then(setBook).catch(() => {}), []);
  useEffect(() => { refresh(); }, [route.page, route.id]);
  const tell = useCallback((text, act) => { setToast(text ? { text, act, k: Date.now() } : null); }, []);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), toast.act ? 20000 : 5000); return () => clearTimeout(t); }, [toast]);

  const bring = useCallback(async file => {
    if (!file) return;
    setOops(null); setBusy(file.name); reading = file.name; sound.swallow();
    try {
      const [d] = await Promise.all([api(`imports?name=${encodeURIComponent(file.name)}`, { method: 'POST', raw: file }), wait(FILM ? 900 : 450)]);
      await api(`imports/${d.id}/reuse`, { method: 'POST' });
      const v = await api(`imports/${d.id}`);
      if (!v.rows) { setOops(`We opened ${file.name}, but there are no customers in it that we can see. Is it the right file?`); location.hash = '#/'; }
      else location.hash = `#/list/${d.id}`;
    } catch (e) { setOops(`${file.name}: ${e.message}`); location.hash = '#/'; }
    setBusy(null);
  }, []);
  useEffect(() => { window.foxgloveBring = bring; }, [bring]);

  // the whole window is the place to drop it
  useEffect(() => {
    let depth = 0; const has = e => [...(e.dataTransfer?.types || [])].includes('Files');
    const enter = e => { if (!has(e)) return; e.preventDefault(); depth++; setDrag(true); };
    const over = e => { if (has(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } };
    const leave = e => { if (!has(e)) return; depth = Math.max(0, depth - 1); if (!depth) setDrag(false); };
    const drop = e => { if (!has(e)) return; e.preventDefault(); depth = 0; setDrag(false); const fs = [...e.dataTransfer.files]; if (fs.length > 1) tell(`One list at a time. We’ve opened ${fs[0].name}.`); bring(fs[0]); };
    addEventListener('dragenter', enter); addEventListener('dragover', over); addEventListener('dragleave', leave); addEventListener('drop', drop);
    return () => { removeEventListener('dragenter', enter); removeEventListener('dragover', over); removeEventListener('dragleave', leave); removeEventListener('drop', drop); };
  }, [bring]);

  const go = h => { location.hash = h; };
  const tab = (h, on, kids) => html`<button class="tab" aria-current=${on ? 'page' : null} onClick=${() => go(h)}>${kids}</button>`;
  return html`<div class=${drag ? 'dragging' : ''}>
    <div class="top">
      <button class="brand" onClick=${() => go('#/')} aria-label="Foxglove, start page"><img src="/icon.svg" alt="" /><span>Foxglove</span></button>
      <nav aria-label="Pages">
        ${tab('#/', route.page === 'home' || route.page === 'list', 'Bring in a list')}
        ${tab('#/book', route.page === 'book', html`Customer book<b>${int(book.customers)}</b>`)}
        ${book.imports.length > 0 && tab('#/receipts', route.page === 'receipts', html`Receipts<b>${book.imports.length}</b>`)}
        <button class="tab sound" aria-pressed=${noise} title=${noise ? 'Till sounds are on' : 'Till sounds are off'} onClick=${() => { sound.set(!noise); setNoise(!noise); }}><span class="sr">Till sounds</span>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4Z" />${noise ? html`<path d="M17 8.500a5 5 0 0 1 0 7M19.500 6a9 9 0 0 1 0 12" />` : html`<path d="m17 9.500 5 5m0-5-5 5" />`}</svg></button>
      </nav>
    </div>
    ${busy ? html`<${Reading} name=${busy} />`
      : route.page === 'home' ? html`<${Landing} bring=${bring} oops=${oops} book=${book} go=${go} />`
      : route.page === 'list' ? html`<${Import} key=${route.id} id=${route.id} tell=${tell} onBook=${refresh} go=${go} />`
      : route.page === 'book' ? html`<${BookPage} go=${go} cur=${book.currency} />`
      : html`<${Receipts} book=${book} refresh=${refresh} tell=${tell} go=${go} />`}
    <div class="whole" aria-hidden="true"><span>Let go, and we’ll read it</span></div>
    ${toast && html`<div class="toast" role="status" key=${toast.k}><span>${toast.text}</span>${toast.act && html`<button class="link" onClick=${() => { toast.act.run(); setToast(null); }}>${toast.act.label}</button>`}</div>`}
  </div>`;
}
function parse() {
  const p = location.hash.replace(/^#\/?/, '').split('/');
  return p[0] === 'list' && p[1] ? { page: 'list', id: p[1] } : p[0] === 'book' ? { page: 'book' } : p[0] === 'receipts' ? { page: 'receipts' } : { page: 'home' };
}

// ---------- before

function Landing({ bring, oops, book, go }) {
  const pick = useRef(), plants = useRef();
  useEffect(() => { plants.current.innerHTML = foxglove({ seed: 33, bells: 24, lean: -0.5 }) + foxglove({ seed: 7 }) + foxglove({ seed: 21, lean: 0.55, bells: 22 }); }, []);
  const open = book.imports.find(i => i.state === 'in' && i.in + i.parked < i.rows);
  return html`<main class="land">
    <div>
      <h1>Bring your customers with you</h1>
      <p class="lead">Drop the list that came out of your old till, program or spreadsheet. We work out how it was written and show you your customers.</p>
      <div class="drop" id="drop" onClick=${() => pick.current.click()}>
        <div><h2>Drop your customer list here</h2><p>Most lists end in .csv, .txt or .xlsx</p></div>
        <button class="btn go big" onClick=${e => { e.stopPropagation(); pick.current.click(); }}>Choose the file</button>
        <input ref=${pick} type="file" class="sr" tabindex="-1" aria-hidden="true" onClick=${e => e.stopPropagation()} onChange=${e => { bring(e.target.files[0]); e.target.value = ''; }} />
      </div>
      ${oops && html`<p class="oops" role="alert">${oops}</p>`}
      <p class="calm">Nothing goes in your customer book until you say so, and you can take it all back afterwards.${book.customers > 0 ? html` Your book has ${plural(book.customers, 'customer')} now.` : ''}</p>
      ${open && html`<p class="calm"><button class="link" onClick=${() => go(`#/list/${open.id}`)}>${plural(open.rows - open.in - open.parked, 'row')} from ${open.name} ${open.rows - open.in - open.parked === 1 ? 'is' : 'are'} still waiting for you</button></p>`}
    </div>
    <div class="plants" ref=${plants}></div>
  </main>`;
}
function Reading({ name }) { return html`<main class="reading" role="status"><img class="bell" src="/icon.svg" alt="" /><h1>Reading your list</h1><p>${name}</p></main>`; }

// ---------- one list

function Import({ id, tell, onBook, go }) {
  const [v, setV] = useState(null), [bad, setBad] = useState(null), [print, setPrint] = useState(0), [working, setWorking] = useState(false);
  const load = useCallback(() => api(`imports/${id}/view`).then(d => { setV(d); reading = ''; return d; }).catch(e => setBad(e.message)), [id]);
  useEffect(() => { load().then(() => sound.print()); }, [id]);
  const act = async f => { setWorking(true); try { return await f(); } catch (e) { tell(e.message); } finally { setWorking(false); } };
  if (bad) return html`<main class="room-page"><div class="headline"><h1>This list isn’t here any more</h1><p>${bad}</p></div><button class="btn go" onClick=${() => go('#/')}>Bring in a list</button></main>`;
  if (!v) return reading ? html`<${Reading} name=${reading} />` : html`<main class="reading" role="status"></main>`;

  const { tally: t, plan: p } = v, done = v.state === 'in', undone = v.state === 'undone';
  const commit = () => act(async () => {
    await api(`imports/${id}/commit`, { method: 'POST' }); sound.ding(); tell(null);
    await load(); onBook(); setPrint(x => x + 1); scrollTo({ top: 0, behavior: 'smooth' }); focusSoon('#headline');
  });
  const undo = () => act(async () => {
    await api(`imports/${id}/undo`, { method: 'POST' }); sound.void(); setPrint(x => x + 1);
    await load(); onBook(); scrollTo({ top: 0, behavior: 'smooth' }); focusSoon('#headline');
  });
  const afresh = () => act(async () => { await api(`imports/${id}/afresh`, { method: 'POST' }); await load(); tell('This is the file as it arrived.'); focusSoon('#headline'); });
  const title = undone ? 'All taken back'
    : done && !t.waiting && !t.ready ? (t.parked ? `${int(v.peopleIn)} are in your book` : `All ${int(v.peopleIn)} are in your book`)
    : done ? `${int(v.peopleIn)} are in your book, ${plural(t.waiting, 'row').replace(' ', '\u00a0')} ${t.waiting === 1 ? 'is' : 'are'} waiting for you`
    : v.people === 1 ? 'Here is your customer' : `Here are your ${int(v.people)} customers`;
  return html`<main class="desk">
    <div>
      <div class="headline"><h1 id="headline" tabindex="-1">${title}</h1>
        ${undone ? html`<p>Your book is exactly as it was before <span class="file">${v.name}</span>. The list is still here if you want to put it back.</p>`
          : done ? html`<p>From <span class="file">${v.name}</span>. ${t.waiting ? 'Put the rest right below, now or another day. They’ll wait here.' : 'Every row in the file is accounted for. You can take it all back, today or next week, from the receipt.'}</p>`
          : html`<p>We read <span class="file">${v.name}</span>${v.rows !== v.people ? html`: ${int(v.rows)} rows, ${int(v.people)} different people` : ''}. Look for a few you know well. ${v.twin ? '' : v.book ? 'Nothing from this list is in your book yet.' : 'Nothing is in your book yet.'}</p>`}
      </div>
      ${v.twin && !done && !undone && html`<p class="say calm">You’ve brought in this same file before, on ${day(v.twin.at)}. ${p.added || p.changed ? `This time ${[p.added && plural(p.added, 'customer') + ' would be new', p.changed && plural(p.changed, 'customer') + ' would change'].filter(Boolean).join(' and ')}.` : 'Everybody in it who can go in is already in your book. There is nothing to add, and nobody is doubled.'}</p>`}
      ${v.reused > 0 && !v.twin && !done && !undone && html`<p class="say">You’ve worked on this same file before, so what you typed then is filled in already. <button class="link" id="afresh" onClick=${afresh}>Start this file afresh</button></p>`}
      ${v.seconds.length > 0 && !done && html`<p class="say">This file is ${v.seconds.length === 1 ? 'two' : v.seconds.length + 1} lists, one under the other. The ${v.seconds.length === 1 ? 'second has its' : 'others have their'} own headings (line ${listOf(v.seconds)}), in another order, so we’ve lined them up with the first.</p>`}
      ${v.mended.length > 0 && !done && html`<p class="say">${plural(v.mended.length, 'row')} had come apart because of a comma inside an address or a note. ${v.mended.length === 1 ? 'It’s' : 'They’re'} back in one piece: ${listOf(v.mended.slice(0, 6).map(m => 'line ' + m.line))}${v.mended.length > 6 ? ' and more' : ''}.</p>`}
      ${done && t.waiting > 0 && html`<${Problems} v=${v} id=${id} load=${load} onBook=${onBook} tell=${tell} />`}
      ${v.changes.length > 0 && html`<${Changes} v=${v} />`}
      <${People} v=${v} id=${id} />
      ${v.clashCount > 0 && !done && !undone && html`<${Clashes} v=${v} />`}
      <${Columns} v=${v} id=${id} load=${load} tell=${tell} />
      ${!(done && t.waiting > 0) && html`<${Problems} v=${v} id=${id} load=${load} onBook=${onBook} tell=${tell} />`}
      <${Aside} v=${v} id=${id} load=${load} tell=${tell} />
    </div>
    <aside class="side" aria-label="What will happen">
      <div class="till"><${Next} v=${v} commit=${commit} undo=${undo} working=${working} go=${go} /><div class="slot"></div></div>
      <div class="paper-out" key=${'r' + print}><${Receipt} v=${v} toWaiting=${() => document.getElementById('waiting')?.scrollIntoView({ behavior: 'smooth' })} /></div>
    </aside>
  </main>`;
}

function Next({ v, commit, undo, working, go }) {
  const { tally: t, plan: p } = v, n = p.added + p.changed, key = [v.state, n, p.added, t.waiting, t.ready].join('-');
  const what = [p.added && html`<b>${plural(p.added, 'new customer')}</b> will go in your book`, p.changed && html`<b>${plural(p.changed, 'customer')}</b> you already have will be brought up to date`].filter(Boolean);
  if (v.state === 'in' && !t.ready) return html`<div class="next" key=${key}>
    <p>${t.waiting ? html`${plural(t.waiting, 'row')} still to put right. ` : ''}Changed your mind? Whoever was new goes, and whoever changed goes back to how they were.</p>
    <button class="btn" id="undo" disabled=${working} onClick=${undo}>Take this whole list back</button>
    ${!t.waiting && html`<button class="btn go" onClick=${() => go('#/book')}>Open the customer book</button>`}</div>`;
  if (v.state === 'undone') return html`<div class="next" key=${key}><p>Gone from your book. If you change your mind, the list can go straight back in.</p>
    <button class="btn" id="commit" disabled=${working || !t.ready} onClick=${commit}>Put ${plural(p.added + p.changed + p.same, 'customer')} back in the book</button>
    <p class="or"><button class="link" onClick=${() => go('#/')}>Use a different file</button></p></div>`;
  const words = !t.ready ? html`Nothing can go in yet. ` : !n ? html`Everybody in this list is <b>already in your book</b>, and nothing about them would change. ` : html`${what[0]}${what[1] ? html`, and ${what[1]}` : ''}. ${!p.changed && v.book > 0 ? 'Nobody you already have changes. ' : ''}`;
  const label = p.added && p.changed ? `Put ${int(p.added)} in, bring ${int(p.changed)} up to date` : p.added ? `Put ${plural(p.added, 'customer')} in the book` : p.changed ? `Bring ${plural(p.changed, 'customer')} up to date` : t.ready ? 'Nothing to put in' : 'Nothing ready yet';
  return html`<div class="next" key=${key}><p>${words}${t.waiting > 0 ? html`${t.ready ? 'The other ' : ''}${plural(t.waiting, 'row')} ${t.waiting === 1 ? 'waits' : 'wait'} here until you’ve put ${t.waiting === 1 ? 'it' : 'them'} right.` : ''}</p>
    ${v.twin && !n ? html`<button class="btn go big" onClick=${() => go(`#/list/${v.twin.id}`)}>Open the list you already have</button>` : html`<button class="btn go big" id="commit" disabled=${working || !t.ready || !n} onClick=${commit}>${label}</button>`}
    ${v.state === 'in' && html`<button class="btn" id="undo" disabled=${working} onClick=${undo}>Take this whole list back</button>`}
    ${v.state !== 'in' && html`<p class="or"><button class="link" onClick=${() => go('#/')}>Use a different file</button></p>`}</div>`;
}

// ---------- who you already have, and what this list would change

const WORD = { name: 'Name', email: 'E-mail', phone: 'Phone', street: 'Street', city: 'Town', postcode: 'Postcode', since: 'Customer since', owesCents: 'Owes you', mayEmail: 'E-mail ok' };
const sayer = v => (f, x) => x === null || x === undefined ? 'nothing' : f === 'owesCents' ? (x < 0 ? `you owe ${money(-x, v.currency)}` : money(x, v.currency)) : f === 'since' ? sayDate(x) : f === 'mayEmail' ? (x ? 'yes' : 'no') : x;
const Diffs = ({ list, say, all }) => html`<ul class="lines chg">${(all ? list : list.slice(0, 5)).map(c => html`<li><b class="nm">${c.name}${c.lines && html`<small>lines ${listOf(c.lines)}</small>`}</b><span class="tx">${c.fields.map(f => html`<span class="ch"><i>${WORD[f.field] || f.field}</i> ${(f.was || (f.from === null ? [] : [f.from])).map(x => html`<s>${say(f.field, x)}</s> `)}<b>${say(f.field, f.to)}</b></span>`)}</span></li>`)}</ul>`;
function Clashes({ v }) {
  const [all, setAll] = useState(false), n = v.clashCount, owe = v.clashes.filter(c => c.fields.some(f => f.field === 'owesCents'));
  const list = [...owe, ...v.clashes.filter(c => !owe.includes(c))]; // money first
  return html`<details class="quiet twice" open><summary>${n === 1 ? 'One person is' : `${int(n)} people are`} in this list more than once, and the rows don’t say the same</summary><p>The row further down counts, because it is the newer one.${owe.length ? ` For ${owe.length === 1 ? 'one of them' : int(owe.length) + ' of them'} that changes what they owe.` : ''}</p>
    <${Diffs} list=${list} say=${sayer(v)} all=${all} />${!all && n > 5 && html`<p><button class="link" onClick=${() => setAll(true)}>Show all ${int(n)}</button></p>`}</details>`;
}
function Changes({ v }) {
  const [all, setAll] = useState(false);
  return html`<section class="block" style="margin-top:0"><header><h2>${plural(v.plan.changed, 'customer')} you already have would change</h2><p>The list says something newer about them. Everything else about them stays.</p></header>
    <${Diffs} list=${v.changes} say=${sayer(v)} all=${all} />
    ${!all && v.changes.length > 5 && html`<p style="margin-top:.6rem"><button class="link" onClick=${() => setAll(true)}>Show all ${int(v.changes.length)}</button></p>`}</section>`;
}

// ---------- the people

function People({ v, id, start = innerHeight > 960 ? 5 : 4 }) {
  const [q, setQ] = useState(''), [only, setOnly] = useState(''), [n, setN] = useState(start), [d, setD] = useState(null), first = useRef(true);
  useEffect(() => { let live = true; const t = setTimeout(() => api(`imports/${id}/people?q=${encodeURIComponent(q)}&only=${only}&n=${n}`).then(x => { if (live) { setD(x); setTimeout(() => { first.current = false; }, 900); } }), q ? 90 : 0); return () => { live = false; clearTimeout(t); }; }, [q, only, n, v.version, v.state, v.tally.in, v.book]);
  const joined = v.tally.joinedFile + v.tally.joinedBook;
  useEffect(() => { if ((only === 'waiting' && !v.tally.waiting) || (only === 'joined' && !joined) || (only === 'new' && !v.tally.new)) setOnly(''); }, [v.version, v.tally.waiting, joined]);
  const roles = v.columns.map(c => c.role), has = { addr: ['address', 'street', 'city', 'postcode', 'citypost'].some(r => roles.includes(r)), since: roles.includes('since'), owes: roles.includes('owes') || roles.includes('credit'), may: roles.includes('may') || roles.includes('maynot') };
  const chip = (k, label, c) => c > 0 && html`<button class="chip" aria-pressed=${only === k} onClick=${() => { setOnly(k); setN(start); }}>${label} <b>${int(c)}</b></button>`;
  return html`<section class="crowd" aria-label="Your customers">
    <div class="find">
      <label><span class="sr">Find somebody you know</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round" aria-hidden="true"><circle cx="10.500" cy="10.500" r="6.500" /><path d="m15.500 15.500 5 5" /></svg>
        <input id="find" type="search" placeholder="Find somebody you know" value=${q} onInput=${e => { setQ(e.target.value); setN(start); }} /></label>
      <div class="chips">${chip('', 'Everybody', v.rows)}${joined > 0 && chip('new', 'New', v.tally.new)}${joined > 0 && chip('joined', 'Same person again', joined)}${chip('waiting', 'Waiting', v.tally.waiting)}</div>
    </div>
    ${d && html`<div class=${`people ${first.current ? 'in' : ''}`} style=${gridFor(has)}>
      <${Heads} has=${has} />
      ${d.rows.map((r, i) => html`<${Person} key=${r.line} r=${r} i=${i} cur=${v.currency} has=${has} />`)}
      ${!d.rows.length && html`<p class="nobody">${q ? `Nobody called “${q}” in this list.` : 'Nobody here.'}</p>`}
      ${d.total > d.rows.length && html`<div class="foot"><button class="btn" onClick=${() => setN(n + (n < 50 ? 50 : 200))}>Show more (${int(d.total - d.rows.length)} to go)</button></div>`}
    </div>`}
  </section>`;
}

const ALL = { addr: true, since: true, owes: true, may: true };
const gridFor = has => `--cols:minmax(9.6rem,1fr) minmax(13rem,1.75fr) ${has.addr ? 'minmax(8.6rem,1.12fr)' : ''} ${has.since ? '6.3rem' : ''} ${has.owes ? 'minmax(5.4rem,.55fr)' : ''} ${has.may ? '4.6rem' : ''}`;
const Heads = ({ has }) => html`<div class="prow hd" aria-hidden="true"><span>Name</span><span class="c-mail">E-mail and phone</span>${has.addr && html`<span class="c-addr">Where they live</span>`}${has.since && html`<span class="c-since">Since</span>`}${has.owes && html`<span class="c-owes num">Owes you</span>`}${has.may && html`<span class="c-may">E-mail ok</span>`}</div>`;
const none = t => html`<span class="none">${t || '–'}</span>`;
export function Person({ r, i = 0, cur, has = ALL }) {
  const v = r.v, p = r.problem, bad = f => p && p.field === f && p.raw;
  const extra = Object.entries(v.extra || {}).filter(([, x]) => x);
  return html`<div class=${`prow ${r.what === 'waiting' ? 'waiting' : ''}`} style=${`--i:${Math.min(i, 12)}`}>
    <div class="c-name"><span class="one nm" title=${v.name || ''}>${v.name || none('No name')}</span>
      ${r.what === 'waiting' ? html`<span class="flag">waiting, line ${r.line}</span>` : r.what === 'parked' ? html`<span class="flag out">left out, line ${r.line}</span>` : r.what === 'file' ? html`<span class="flag join">same person as line ${r.with}</span>` : r.what === 'book' ? html`<span class="flag join">${r.in ? 'was in' : 'already in'} your book</span>` : ''}</div>
    <div class="c-mail"><span class="mail">${bad('email') ? html`<mark>${p.raw}</mark>` : v.email ? html`${v.email.split('@')[0]}<wbr />@${v.email.split('@')[1]}` : none('no e-mail')}</span><span class="one sub">${bad('phone') ? html`<mark>${p.raw}</mark>` : v.phone || none('no phone')}</span></div>
    ${has.addr && html`<div class="c-addr"><span class="one" title=${v.street || ''}>${bad('street') ? html`<mark>${p.raw}</mark>` : v.street || none('')}</span><span class="one sub">${[v.postcode, v.city].filter(Boolean).join(' ')}</span></div>`}
    ${has.since && html`<div class="c-since"><span class="one">${bad('since') ? html`<mark>${p.raw}</mark>` : v.since ? sayDate(v.since) : none()}</span></div>`}
    ${has.owes && html`<div class="c-owes num">${v.owesCents === null ? none() : v.owesCents === 0 ? html`<span class="none"><small class="nar3">owes </small>nothing</span>` : v.owesCents > 0 ? html`<span class="they"><small class="nar3">owes you </small>${money(v.owesCents, cur)}</span>` : html`<span class="we" title="You owe them">you owe<br />${money(-v.owesCents, cur)}</span>`}</div>`}
    ${has.may && html`<div class="c-may">${v.mayEmail === null ? none('not said') : v.mayEmail ? html`<span class="yes">Yes</span>` : html`<span class="no">No</span>`}</div>`}
    ${(extra.length > 0 || has.since || has.may) && html`<div class=${`more ${extra.length ? '' : 'nar'}`}>${has.since && v.since && html`<span class="nar"><b>Since</b> ${sayDate(v.since)}</span>`}${has.may && v.mayEmail !== null && html`<span class="nar"><b>E-mail ok</b> ${v.mayEmail ? 'yes' : 'no'}</span>`}${extra.slice(0, 5).map(([k, x]) => html`<span title=${x}><b>${k}</b> ${x}</span>`)}</div>`}
  </div>`;
}

// ---------- the columns

const ROLE = {
  name: 'Name', first: 'First name', last: 'Last name', infix: 'Middle of the name', email: 'E-mail', phone: 'Phone', address: 'Whole address', street: 'Street', street2: 'Second line of the street', house: 'House number', city: 'Town', postcode: 'Postcode', citypost: 'Town and postcode',
  since: 'Customer since', owes: 'What they owe you', credit: 'What you owe them', may: 'OK to e-mail', maynot: 'Doesn’t want e-mail', extra: 'Kept as a note',
};
const SPARE = { name: 'Name, as a stand-in', first: 'First name, as a stand-in', last: 'Last name, as a stand-in', phone: 'Second phone', email: 'Second e-mail', street: 'Second street', city: 'Second town', postcode: 'Second postcode' };
const HELP = { address: 'Street, town and postcode in one', name: 'First and last name together', extra: 'The book has no place for it, but it stays with the customer', may: 'A yes means we may', maynot: 'A yes or a tick means we may not', credit: 'Money the shop owes the customer' };

function Columns({ v, id, load, tell }) {
  const [open, setOpen] = useState(null), [fresh, setFresh] = useState(null);
  const locked = v.tally.in > 0;
  useEffect(() => { if (open === null) return; const f = e => { if (e.type === 'keydown' ? e.key === 'Escape' : !e.target.closest('.col.open')) setOpen(null); }; addEventListener('pointerdown', f); addEventListener('keydown', f); return () => { removeEventListener('pointerdown', f); removeEventListener('keydown', f); }; }, [open]);
  const reset = async () => { try { await api(`imports/${id}/columns/0`, { method: 'PATCH', body: { role: null } }); sound.tick(); await load(); tell('Every column is back to how we read it.'); } catch (e) { tell(e.message); } };
  const set = async (c, role, opts) => {
    setOpen(null);
    try { const r = await api(`imports/${id}/columns/${c.index}`, { method: 'PATCH', body: { role, opts } }); sound.tick(); setFresh(c.index); await load(); focusSoon(`[data-col="${c.index}"] .is`); setTimeout(() => setFresh(null), 1300);
      tell(`“${c.heading}” is now: ${ROLE[role].toLowerCase()}.${(r.moved || []).map(m => ` “${m.heading}” is ${m.role === 'extra' ? 'kept as a note instead' : 'now: ' + ROLE[m.role].toLowerCase()}.`).join('')}`, { label: 'Back to how you read it', run: reset }); } catch (e) { tell(e.message); }
  };
  return html`<section class="block" id="columns"><header><h2>What we took each column for</h2><p>${locked ? 'These are in your book now. To change a column, take the list back first.' : 'Wrong about one? Press it and pick the right one.'}${!locked && v.columns.some(c => c.touched) && html` <button class="link" id="reset" onClick=${reset}>Back to how you read it</button>`}</p></header>
    <div class="cols">${v.columns.map(c => html`<div key=${c.index} class=${`col ${c.role === 'extra' ? 'extra' : ''} ${open === c.index ? 'open' : ''} ${fresh === c.index ? 'new' : ''}`} data-col=${c.index}>
      <div class="hd">${c.called ? html`Column ${c.index + 1}, you called it <b>${c.heading}</b>` : c.named ? html`In your file: <b>${c.heading}</b>` : html`Column ${c.index + 1}, <b>no heading</b>`}</div>
      <button class="is" disabled=${locked} aria-haspopup="menu" aria-expanded=${open === c.index} onClick=${() => setOpen(open === c.index ? null : c.index)}>${c.backup ? SPARE[c.backup] : ROLE[c.role]}<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m2 4 4 4 4-4" /></svg></button>
      <ul>${c.samples.map(s => html`<li>${!s.raw ? html`<span class="blank">(empty)</span>` : ''}<span class=${same(s, v.currency, c.role) ? '' : 'raw'} title=${s.raw}>${s.raw.replace(/\n/g, ' ⏎ ')}</span>${!same(s, v.currency, c.role) && html`<span class="read">${shown(s.read, v.currency, c.role)}</span>`}</li>`)}</ul>
      ${c.role === 'extra' && !locked && (!c.named || c.called) && c.filled > 0 && html`<${CallIt} c=${c} id=${id} load=${load} tell=${tell} />`}
      ${c.note && html`<p class=${`note ${c.sure ? '' : 'q'}`}>${c.note}${c.sure ? '' : ' Is that right?'}</p>`}
      ${open === c.index && html`<${Menu} c=${c} set=${set} />`}
    </div>`)}</div></section>`;
}
const shown = (x, cur, role) => Array.isArray(x) ? x.join(' · ') : typeof x === 'number' ? (x < 0 ? `you owe ${money(-x, cur)}` : x === 0 ? 'owes nothing' : money(x, cur)) : role === 'may' || role === 'maynot' ? (x === 'Yes' ? 'Yes, e-mail is fine' : 'No e-mail') : x;
const same = (s, cur, role) => s.read === null || (!Array.isArray(s.read) && String(shown(s.read, cur, role)).replace(/\s+/g, ' ').trim() === s.raw.replace(/\s+/g, ' ').trim());

function CallIt({ c, id, load, tell }) {
  const [x, setX] = useState(c.called ? c.heading : '');
  return html`<form class="call" onSubmit=${async e => { e.preventDefault(); if (!x.trim()) return; try { await api(`imports/${id}/columns/${c.index}`, { method: 'PATCH', body: { label: x } }); await load(); tell(`Kept as “${x.trim()}”.`); } catch (er) { tell(er.message); } }}><input aria-label="What is this?" placeholder="What is this? Locker, size…" value=${x} onInput=${e => setX(e.target.value)} /><button class="btn" disabled=${!x.trim() || x.trim() === c.heading}>Name it</button></form>`;
}

function Menu({ c, set }) {
  const ref = useRef(); useEffect(() => { ref.current.querySelector('[aria-checked=true]')?.focus({ preventScroll: true }); }, []);
  const item = (role, label, help, on, opts = {}) => html`<button role="menuitemradio" aria-checked=${on} data-role=${role} onClick=${() => set(c, role, opts)}>${label}${help && html`<small>${help}</small>`}</button>`;
  const eg = c.samples.map(s => /^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{2,4})/.exec(s.raw)).find(m => m && m[1] !== m[2]);
  const keys = e => { if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return; e.preventDefault(); const b = [...ref.current.querySelectorAll('button')], i = b.indexOf(document.activeElement); b[(i + (e.key === 'ArrowDown' ? 1 : b.length - 1)) % b.length].focus(); };
  const say = (o) => { if (!eg) return ''; const [, a, b, y] = eg, d = o === 'dmy' ? +a : +b, m = o === 'dmy' ? +b : +a; const M = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m - 1]; return M ? `${eg[0]} is ${d} ${M}` : `${eg[0]} would not be a day`; };
  // what it is now comes first; for dates, the other way round is right beneath it
  const dates = c.dates && [['dmy', 'Customer since, day first'], ['mdy', 'Customer since, month first']].sort((a, b) => (b[0] === c.order) - (a[0] === c.order)).map(([o, l]) => item('since', l, say(o), c.role === 'since' && c.order === o, { order: o }));
  const kept = c.role === 'since' && dates ? dates : html`${item(c.role, ROLE[c.role], HELP[c.role], true)}${dates || ''}`;
  return html`<div class="menu" role="menu" ref=${ref} onKeyDown=${keys} aria-label="What is this column?">
    ${kept}
    ${[['name', '', HELP.name], ['first'], ['last'], ['email'], ['phone'], ['street'], ['city'], ['postcode'], ['address', '', HELP.address], ['since'], ['owes'], ['credit', '', HELP.credit], ['may', '', HELP.may], ['maynot', '', HELP.maynot], ['extra', '', HELP.extra]]
      .filter(([r]) => r !== c.role && !(r === 'since' && c.dates)).map(([r, , help]) => item(r, ROLE[r], help, false))}
  </div>`;
}

// ---------- the rows that wait

const ASK = { name: 'Type the name', email: 'Type the e-mail address', phone: 'Type the phone number', street: 'Type the street', city: 'Type the town', postcode: 'Type the postcode', since: 'Type the date', owesCents: 'Type the amount', mayEmail: 'yes or no' };
const IT = { name: 'the name', email: 'the e-mail', phone: 'the phone number', street: 'the street', city: 'the town', postcode: 'the postcode', since: 'the date', owesCents: 'the amount', mayEmail: 'it' };

function Problems({ v, id, load, onBook, tell }) {
  const live = v.state === 'in', t = v.tally;
  const push = async (changes, where) => { // type it, and when the rest is already in the book, put it in too
    const r = changes.values || changes.lines ? await api(`imports/${id}/rows`, { method: 'PATCH', body: changes }) : await api(`imports/${id}/rows/${where}`, { method: 'PATCH', body: changes });
    if (live) { await api(`imports/${id}/commit`, { method: 'POST' }); }
    return r;
  };
  const after = async () => { await load(); onBook(); };
  const has = (...r) => v.columns.some(c => r.includes(c.role) || (r.includes('phone') && (c.backup === 'phone' || c.backup === 'email'))), hasName = has('name', 'first', 'last'), hasReach = has('email', 'phone');
  const toColumns = () => document.getElementById('columns')?.scrollIntoView({ behavior: 'smooth' });
  const park = async (line, out, name) => { await api(`imports/${id}/park/${line}`, { method: 'PATCH', body: { out } }); sound.tick(); await load(); if (out) { tell(`${name} is left out.`, { label: 'Bring them back', run: () => park(line, false, name) }); focusSoon(document.querySelector('#waiting h2') ? '#waiting h2' : '#headline'); } else { tell(`${name || 'That row'} is back with the ones that wait.`); focusSoon(`[data-line="${line}"] input`); } };
  const back = async (lines, field) => { await api(`imports/${id}/rows`, { method: 'DELETE', body: { lines: [].concat(lines), field } }); sound.tick(); await after(); focusSoon(`[data-line="${[].concat(lines)[0]}"] input`); };
  const right = html`<${Parked} v=${v} park=${park} /><${Righted} v=${v} back=${back} />`;
  if (!t.waiting && v.state === 'undone') return '';
  if (!t.waiting) return t.parked || v.fixed.length ? html`<section class="block" id="waiting">${right}</section>` : v.state === 'reading' ? html`<section class="block" id="waiting"><p class="alldone">No problems. Every row in this file has a name and a way to reach them, and everything in it can be read.</p></section>` : '';
  return html`<section class="block" id="waiting"><header><h2 tabindex="-1">${plural(t.waiting, 'row')} waiting for you</h2><p>${live ? 'Each one goes in your book as soon as it’s right.' : 'The others don’t have to wait for these. Put them right now, or after the rest is in.'}</p></header>
    <div class="jobs">${!hasName && html`<article class="job"><header><div><h3>No column is marked as the name</h3><p>That’s why everybody is waiting. Say which column has the names, and they’ll all come right at once.</p></div><div class="acts"><button class="btn go" onClick=${toColumns}>Show me the columns</button></div></header></article>`}
      ${hasName && !hasReach && html`<article class="job"><header><div><h3>No column is marked as e-mail or phone</h3><p>A customer needs one of the two. Say which column it is, if your file has one.</p></div><div class="acts"><button class="btn go" onClick=${toColumns}>Show me the columns</button></div></header></article>`}
      ${v.groups.filter(g => hasName || g.kind !== 'no-name').map(g => html`<${Job} key=${g.key} g=${g} live=${live} push=${push} after=${after} tell=${tell} park=${park} back=${back} />`)}</div>${right}</section>`;
}
const Parked = ({ v, park }) => v.parked.length > 0 && html`<details class="quiet" open><summary>You’ve left ${v.parked.length === 1 ? 'one person' : int(v.parked.length) + ' people'} out</summary><ul class="lines">${v.parked.map(p => html`<li><span class="ln">line ${p.line}</span><span class="tx">${p.name || 'No name'}</span><button class="link" onClick=${() => park(p.line, false, p.name)}>Bring them back</button></li>`)}</ul></details>`;

const Righted = ({ v, back }) => v.fixed.length > 0 && html`<details class="quiet" open=${v.fixed.length <= 6}><summary>You’ve put ${plural(v.fixed.length, 'row')} right</summary><ul class="lines">${v.fixed.map(p => html`<li><span class="ln">line ${p.line}</span><span class="tx"><b>${p.name || 'No name'}</b>${p.fields.map(f => html` · ${WORD[f.field].toLowerCase()} ${f.to === null ? 'left empty' : sayer(v)(f.field, f.to)}`)}</span><button class="link" onClick=${() => back(p.line)}>Change it</button></li>`)}</ul></details>`;

function Job({ g, live, push, after, tell, park, back }) {
  const [all, setAll] = useState(false), [busy, setBusy] = useState(false), [done, setDone] = useState({});
  const all_ = k => k === 2 ? 'both' : `all ${int(k)}`;
  const offered = g.rows.filter(r => r.suggestion), blankable = g.rows.filter(r => r.canBlank);
  const many = async (changes, count, ok) => { setBusy(true); try { const r = await push(changes); sound.many(Math.min(count, 12)); const d = {}; const lines = (changes.lines || Object.keys(changes.values)).map(Number); for (const l of lines) d[l] = ok; setDone(d); await wait(620); await after(); setDone({}); tell(`${!ok.startsWith('Left') ? `${plural(count, g.what)} put right` : `${plural(count, g.what)} left empty`}${live && !r.waiting ? ', and in your book' : ''}.${r.waiting ? ` ${r.waiting === count ? (count === 1 ? 'That row also needs' : 'Those rows also need') : `${int(r.waiting)} of them also need${r.waiting === 1 ? 's' : ''}`} something else.` : ''}`, { label: 'Not right, change it', run: () => back(lines, g.field) }); focusSoon(document.querySelector('#waiting h2') ? '#waiting h2' : '#headline'); } catch (e) { tell(e.message); } setBusy(false); };
  const shown = all ? g.rows : g.rows.slice(0, g.rows.length > 10 ? 8 : 10);
  return html`<article class="job" data-kind=${g.kind} data-field=${g.field}>
    <header><div><h3>${g.title}</h3>${g.help && html`<p>${g.help}</p>`}</div>
      <div class="acts">
        ${g.kind === 'yesno' && html`${[['yes', 'Yes, we may'], ['no', 'No'], ['', 'Leave it empty']].map(([x, l]) => html`<button class="btn" disabled=${busy} onClick=${() => many({ field: g.field, value: x, lines: g.rows.map(r => r.line) }, g.rows.length, l)}>${g.count > 1 ? `${l}${x === '' ? '' : ', all ' + g.count}` : l}</button>`)}`}
        ${offered.length > 1 && html`<button class="btn leaf" data-do="offer" disabled=${busy} onClick=${() => many({ field: g.field, values: Object.fromEntries(offered.map(r => [r.line, r.suggestion])) }, offered.length, 'Put right')}>Fix ${all_(offered.length)} the way shown</button>`}
        ${blankable.length > 1 && g.kind !== 'yesno' && html`<button class="btn" data-do="blank" disabled=${busy} onClick=${() => many({ field: g.field, value: '', lines: blankable.map(r => r.line) }, blankable.length, 'Left empty')}>Leave ${IT[g.field]} empty for ${blankable.length === g.rows.length ? all_(blankable.length) : `the ${int(blankable.length)} we can reach another way`}</button>`}
      </div></header>
    ${g.alike && g.count > 1 && g.kind !== 'yesno' && html`<${OneForAll} g=${g} busy=${busy} many=${many} />`}
    ${shown.map(r => html`<${Fix} key=${r.line} g=${g} r=${r} live=${live} push=${push} after=${after} tell=${tell} park=${park} back=${back} done=${done[r.line]} />`)}
    ${!all && g.rows.length > 10 && html`<div class="foot"><button class="btn" onClick=${() => setAll(true)}>Show all ${int(g.count)}</button></div>`}
  </article>`;
}
function OneForAll({ g, busy, many }) {
  const [x, setX] = useState('');
  return html`<div class="fix"><div class="who"><b>The same for all ${int(g.count)}?</b> <span class="ln">Type it once</span></div><form onSubmit=${e => { e.preventDefault(); if (x.trim()) many({ field: g.field, value: x, lines: g.rows.map(r => r.line) }, g.count, x); }}><input aria-label=${ASK[g.field]} placeholder=${ASK[g.field]} value=${x} onInput=${e => setX(e.target.value)} /><button class="btn" disabled=${busy || !x.trim()}>Use for all</button></form></div>`;
}

const SAYWHY = ['date-impossible', 'email-words', 'email-broken', 'phone-short', 'phone-long', 'phone-words', 'lost-letter', 'date-unreadable', 'date-part', 'not-a-name'];
function Fix({ g, r, live, push, after, done, tell, park, back }) {
  const asks = g.kind === 'no-contact' ? null : r.suggestion || (['phone-ruined', 'sheet-error', 'no-name', 'yesno'].includes(g.kind) ? '' : r.raw);
  const [x, setX] = useState(asks || ''), [still, setStill] = useState(null), [ok, setOk] = useState(null), [busy, setBusy] = useState(false), box = useRef();
  const hold = ok || done;
  const save = async (value, what) => {
    setBusy(true); setStill(null);
    const field = g.kind === 'no-contact' && value && !/@/.test(value) ? 'phone' : g.field;
    try {
      const d = await push({ [field]: value }, r.line);
      if (d.waiting && d.field === field) { setStill(d.reason); box.current?.focus(); setBusy(false); return; }
      sound.good(); setOk(what || (typeof d.value === 'string' ? (field === 'since' ? sayDate(d.value) : d.value) : value));
      const rows = [...document.querySelectorAll('.fix input')], next = rows[rows.indexOf(box.current) + 1];
      await wait(520); next?.focus({ preventScroll: true }); await after();
      tell(`${who}: ${!value ? `${IT[g.field]} left empty` : field === 'since' && d.value ? sayDate(d.value) : value}.`, { label: 'Not right, change it', run: () => back(r.line, field) }); if (!next) focusSoon(document.querySelector('#waiting h2') ? '#waiting h2' : '#headline');
    } catch (e) { setStill(e.message); }
    setBusy(false);
  };
  const who = r.v.name || r.v.email || r.v.phone || 'Somebody';
  const ctx = [g.kind !== 'no-name' && g.field !== 'email' && r.v.email, g.field !== 'phone' && r.v.phone, r.v.street, r.v.city].filter(Boolean).slice(0, 1).join(' · ');
  const why = r.left > 1 || SAYWHY.includes(g.kind) ? r.reason.replace(/^“[^”]*” /, 'It ').replace(/^It (is|has|isn|looks|would|stops)/, 'This $1') + (r.left > 1 ? ` And ${r.left - 1} more to put right after this.` : '') : '';
  return html`<div class=${`fix ${g.field === 'email' ? 'long' : ''} ${hold ? 'done' : ''}`} data-line=${r.line}>
    <div class="who"><b>${who}</b><span class="ln">line ${r.line}${ctx ? ' · ' + ctx : ''}</span>
      ${(r.raw || why) && html`<span class="was">${r.raw ? html`<span class="bad">${r.raw.length > 80 ? r.raw.slice(0, 80) + '…' : r.raw}</span> ` : ''}${why}</span>`}</div>
    ${hold ? html`<span class="ok">✓ ${hold}</span>` : html`
    <form onSubmit=${e => { e.preventDefault(); if (x.trim() && x.trim() !== r.raw) save(x.trim()); else setStill(x.trim() ? 'That is what the file says now. Put it right first.' : 'Type something first.'); }}><input ref=${box} class=${r.suggestion && x === r.suggestion ? 'hint' : ''} aria-label=${`${ASK[g.field]}, ${who}`} placeholder=${g.kind === 'no-contact' ? 'E-mail or phone' : ASK[g.field]} value=${x} onInput=${e => { setX(e.target.value); setStill(null); }} autocomplete="off" spellcheck="false" />
      <button class=${`btn ${x.trim() && x.trim() !== r.raw ? 'leaf' : ''}`} disabled=${busy || !x.trim() || x.trim() === r.raw}>${live ? 'Put it in' : 'That’s right'}</button>
      ${r.canBlank && html`<button type="button" class="btn out" disabled=${busy} title=${`Leave ${IT[g.field]} empty`} onClick=${() => save('', 'Left empty')}>Leave it empty</button>`}
      <button type="button" class="btn out quietly" disabled=${busy} onClick=${() => park(r.line, true, who)}>Leave this person out</button></form>
    ${still && html`<p class="still" role="alert">${still}</p>`}`}
  </div>`;
}

// ---------- the lines that aren't customers

const WHY = { heading: 'the headings', 'heading-again': 'the headings again', title: 'a title', page: 'a page line', total: 'a total', report: 'a line about the report', section: 'a heading in the middle', rule: 'a line across the page', told: 'you said so' };
function Aside({ v, id, load, tell }) {
  if (!v.aside.length && !v.told.length) return '';
  const it = async (line, customer) => { try { await api(`imports/${id}/lines/${line}`, { method: 'PATCH', body: { customer } }); await load(); if (customer) tell(`Line ${line} now counts as a customer.`, { label: 'No, it isn’t one', run: () => it(line, false) }); else tell(null); } catch (e) { tell(e.message); } };
  const told = v.told.length > 0 && !v.tally.in && html`<ul class="lines">${v.told.map(a => html`<li><span class="ln">line ${a.line}</span><span class="tx">${a.label}</span><span class="wy">counts as a customer, because you said so</span><button class="link" onClick=${() => it(a.line, false)}>It isn’t one</button></li>`)}</ul>`;
  if (!v.aside.length) return html`<div class="block">${told}</div>`;
  return html`${told && html`<div class="block">${told}</div>`}<details class="quiet block"><summary>${plural(v.aside.length, 'line')} in the file ${v.aside.length === 1 ? 'isn’t a customer' : 'aren’t customers'}${v.blanks ? `, and ${int(v.blanks)} ${v.blanks === 1 ? 'is' : 'are'} blank` : ''}</summary>
    <ul class="lines">${v.aside.slice(0, 300).map(a => html`<li><span class="ln">line ${a.line}</span><span class="tx">${a.label}</span><span class="wy">${WHY[a.why]}</span>${!['heading', 'heading-again', 'rule'].includes(a.why) && !v.tally.in && html`<button class="link" onClick=${() => it(a.line, true)}>It is a customer</button>`}</li>`)}</ul></details>`;
}

// ---------- the book, and every receipt

function BookPage({ go, cur }) {
  const [list, setList] = useState(null), [q, setQ] = useState(''), [n, setN] = useState(60);
  useEffect(() => { api('customers').then(setList); }, []);
  if (!list) return html`<main class="reading"></main>`;
  const f = q.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim(), dg = q.replace(/\D/g, '');
  const hit = !f ? list : list.filter(c => [c.name, c.email, c.street, c.city].join(' ').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(f) || (dg.length > 2 && (c.phone || '').replace(/\D/g, '').includes(dg)));
  const sorted = [...hit].sort((a, b) => last(a.name).localeCompare(last(b.name)));
  return html`<main class="room-page"><div class="headline"><h1>${list.length ? `${plural(list.length, 'customer')} in your book` : 'Your book is empty'}</h1>${!list.length && html`<p>Bring in a list, and everybody on it will be here.</p>`}</div>
    ${list.length ? html`<div class="find"><label><span class="sr">Find somebody</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round" aria-hidden="true"><circle cx="10.500" cy="10.500" r="6.500" /><path d="m15.500 15.500 5 5" /></svg><input type="search" placeholder="Find somebody" value=${q} onInput=${e => { setQ(e.target.value); setN(60); }} /></label></div>
      <div class="people" style=${gridFor(ALL)}><${Heads} has=${ALL} />
        ${sorted.slice(0, n).map(c => html`<${Person} key=${c.id} r=${{ v: c, what: '' }} cur=${cur} />`)}
        ${!sorted.length && html`<p class="nobody">Nobody called “${q}” in your book.</p>`}
        ${sorted.length > n && html`<div class="foot"><button class="btn" onClick=${() => setN(n + 200)}>Show more (${int(sorted.length - n)} to go)</button></div>`}</div>` : html`<button class="btn go big" onClick=${() => go('#/')}>Bring in a list</button>`}
  </main>`;
}
const last = s => { const w = (s || '').split(' '); return (w.slice(1).join(' ') || w[0]) + ' ' + w[0]; };

function Receipts({ book, refresh, tell, go }) {
  const [busy, setBusy] = useState(null);
  const run = async (i, what) => { setBusy(i.id); try { const r = await api(`imports/${i.id}/${what}`, { method: 'POST' }); if (what === 'undo') { sound.void(); tell(`${i.name} is taken back. ${plural(r.gone, 'customer')} gone${r.restored ? `, ${int(r.restored)} back to how they were` : ''}${r.stay ? `. ${int(r.stay)} stay, because another list has them too` : ''}.`); } else sound.ding(); await refresh(); } catch (e) { tell(e.message); } setBusy(null); };
  return html`<main class="room-page"><div class="headline"><h1>Every list you’ve brought in</h1><p>Any of them can be taken back whole, whenever you like. Lists you brought in later stay.</p></div>
    <div class="pile">${book.imports.map(i => html`<div key=${i.id}><${Receipt} small=${true} v=${slipOf(i)} />
      <button class="btn" onClick=${() => go(`#/list/${i.id}`)}>${i.state === 'in' && i.tally.waiting ? `Open, ${plural(i.tally.waiting, 'row')} waiting` : 'Open'}</button>
      ${i.state === 'in' ? html`<button class="btn" disabled=${busy === i.id} onClick=${() => run(i, 'undo')}>Take this whole list back</button>` : html`<button class="btn" disabled=${busy === i.id} onClick=${() => run(i, 'commit')}>Put it back in the book</button>`}</div>`)}
      ${!book.imports.length && html`<p class="empty">Nothing brought in yet.</p>`}</div></main>`;
}

if (FILM) sound.on = true;
render(html`<${App} />`, document.getElementById('app'));
if (FILM) import('/film.js').then(m => m.film({ api, sound }));
