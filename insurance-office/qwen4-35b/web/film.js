// The film. Sixty seconds, one morning, three claims, played by itself on the
// real pages against the real rules. Nothing here is a slide or a caption: it is
// the portal, driven by a cursor, with sound.

import { api } from './api.js';
import { qs, qsa, toast } from './util.js';

// app.js is still finishing its own boot when the film is imported, so the film
// takes what it needs from the window rather than importing it back.
const hp = () => window.__hp;

let started = false;

// ------------------------------------------------------------------ sound

const sound = (() => {
  let ctx = null;
  let master = null;
  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    return ctx;
  }
  function env(node, t0, a, d, peak) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d);
    node.connect(g);
    g.connect(master);
    return g;
  }
  function blip(freq, dur, peak = 0.2, type = 'sine', when = 0) {
    const c = ensure(); if (!c || c.state !== 'running') return;
    const t0 = c.currentTime + when;
    const o = c.createOscillator();
    o.type = type; o.frequency.value = freq;
    env(o, t0, 0.005, dur, peak);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }
  function noise(dur, peak, hp = 800) {
    const c = ensure(); if (!c || c.state !== 'running') return;
    const t0 = c.currentTime;
    const n = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, n, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = c.createBufferSource(); src.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
    src.connect(f); env(f, t0, 0.002, dur, peak);
    src.start(t0);
  }
  return {
    resume() { const c = ensure(); if (c && c.state === 'suspended') c.resume().catch(() => {}); },
    running() { return !!ctx && ctx.state === 'running'; },
    tick() { blip(1500, 0.05, 0.10, 'triangle'); noise(0.03, 0.05, 2000); },
    key() { blip(2400 + Math.random() * 500, 0.02, 0.035, 'square'); },
    swipe() { noise(0.16, 0.05, 500); },
    good() { blip(659, 0.16, 0.16); blip(988, 0.22, 0.14, 'sine', 0.09); },
    great() { blip(523, 0.14, 0.15); blip(784, 0.16, 0.14, 'sine', 0.1); blip(1046, 0.3, 0.13, 'sine', 0.2); },
    bad() { blip(150, 0.18, 0.2, 'sawtooth'); },
  };
})();

// ------------------------------------------------------------------ cursor

let cursor = null;
function ensureCursor() {
  if (cursor) return cursor;
  cursor = document.createElement('div');
  cursor.className = 'film-cursor';
  cursor.innerHTML = `<svg width="22" height="22" viewBox="0 0 24 24"><path d="M5 3l14 8-6 1.6-3.4 6.2z" fill="#fff" stroke="#14342a" stroke-width="1.4"/></svg>`;
  cursor.style.left = '960px';
  cursor.style.top = '760px';
  cursor.style.opacity = '0';
  document.body.appendChild(cursor);
  return cursor;
}

function moveCursor(x, y) {
  const c = ensureCursor();
  c.style.left = x + 'px';
  c.style.top = y + 'px';
  return wait(430);
}

function ripple(x, y) {
  const r = document.createElement('div');
  r.className = 'film-ripple';
  r.style.left = x + 'px';
  r.style.top = y + 'px';
  document.body.appendChild(r);
  setTimeout(() => r.remove(), 520);
}

async function centreOf(el) {
  el.scrollIntoView({ block: 'center', behavior: 'auto' });
  await wait(320);
  const r = el.getBoundingClientRect();
  return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
}

async function click(el, { sound: s = true } = {}) {
  if (!el) return false;
  const { x, y } = await centreOf(el);
  await moveCursor(x, y);
  ripple(x, y);
  cursor.classList.remove('click');
  void cursor.offsetWidth;
  cursor.classList.add('click');
  if (s) sound.tick();
  el.click();
  await wait(260);
  return true;
}

async function typeInto(el, text, perChar = 34) {
  el.focus();
  el.value = '';
  el.dispatchEvent(new Event('input', { bubbles: true }));
  for (const ch of text) {
    el.value += ch;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    if (Math.random() < 0.4) sound.key();
    await wait(perChar + Math.random() * 26);
  }
  await wait(160);
}

async function selectInto(el, value) {
  el.value = value;
  el.dispatchEvent(new Event('change', { bubbles: true }));
  sound.tick();
  await wait(300);
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function find(sel, tries = 40, gap = 150) {
  for (let i = 0; i < tries; i++) {
    const el = qs(sel);
    if (el) return el;
    await wait(gap);
  }
  return null;
}

async function as(userId) {
  await api.signIn(userId);
  hp().state.person = await api.session();
  await hp().refreshReport();
  if (location.hash && location.hash !== '#/') location.hash = '#/';
  hp().render();
  await wait(700);
}

// ------------------------------------------------------------------ the film

async function play() {
  if (started) return;
  started = true;
  window.__filmLock = true;
  ensureCursor();
  sound.resume();
  const wake = () => sound.resume();
  window.addEventListener('pointerdown', wake, { once: true });
  window.addEventListener('keydown', wake, { once: true });

  // the same morning every time
  await api.filmReset().catch(() => {});
  await wait(500);

  const t0 = Date.now();
  const at = (ms) => wait(Math.max(0, ms - (Date.now() - t0)));

  await at(600);
  cursor.style.transition = 'left .45s cubic-bezier(.4,0,.2,1), top .45s cubic-bezier(.4,0,.2,1), opacity .6s';
  cursor.style.opacity = '1';
  sound.swipe();

  // ---- the door: pick a name
  await at(1200);
  const graceCard = qsa('.person').find((b) => b.textContent.includes('Grace Adeyemi'));
  if (graceCard) await click(graceCard);
  await wait(1400);

  // ---- her morning
  await at(4200);
  const firstCard = await find('.cw');
  if (firstCard) { await moveCursor(700, 420); await wait(500); }

  // ---- the list, and the claim at the top of it
  await at(6600);
  hp().navigate('/claims?open=1');
  await wait(900);
  sound.swipe();
  const row = await find('table.grid tbody tr');
  if (row) await click(row);
  await wait(1200);

  // ---- claim 26-0049: a note, a reserve, a payment inside her limit, then closed
 
  const note = await find('#note-text');
  if (note) {
    await click(note, { sound: false });
    await typeInto(note, 'Physio invoice in. Four visits approved. Cyclist is steady, no claim for lost wages.', 22);
    const save = await find('#note-go');
    if (save) await click(save);
    sound.good();
  }
  await wait(700);

  const reserve = await find('#reserve-input');
  if (reserve) {
    await click(reserve, { sound: false });
    await typeInto(reserve, '23172.30', 40);
    const set = await find('#reserve-go');
    if (set) await click(set);
    sound.good();
  }
  await wait(700);

  const payee = await find('#pay-payee');
  if (payee) {
    await click(payee, { sound: false });
    await typeInto(payee, 'Harbor Physiotherapy', 30);
    const amount = await find('#pay-amount');
    await typeInto(amount, '4200.00', 45);
    const go = await find('#pay-go');
    if (go) await click(go);
    sound.great();
  }
  await wait(900);

  const statusSel = await find('#status-select');
  if (statusSel) {
    await selectInto(statusSel, 'closed');
    const set = await find('#status-go');
    if (set) await click(set);
    sound.great();
  }
  await wait(1500);

  // ---- claim 2: over her limit, so it waits; the supervisor signs it
  await at(21500);
  hp().navigate('/claims/26-0386');
  await wait(1100);
  sound.swipe();
  const payee2 = await find('#pay-payee');
  if (payee2) {
    await click(payee2, { sound: false });
    await typeInto(payee2, 'Harrow Landing Auto Body', 28);
    const amount2 = await find('#pay-amount');
    await typeInto(amount2, '18400.00', 42);
    const go2 = await find('#pay-go');
    if (go2) await click(go2);
    sound.bad(); // it did not go out: it is waiting for a signature
    toast('Over your limit, so it waits for a second signature.');
  }
  await wait(1600);

  await at(26500);
  await as('cbellamy');
  await wait(600);
 
  const signBtn = await find('div.payrow[data-goto="/claims/26-0386"] [data-sign]') || await find('[data-sign]');
  if (signBtn) {
    await click(signBtn);
    sound.great();
  }
  await wait(900);

  await at(30500);
  hp().navigate('/claims/26-0386');
  await wait(1100);
  const statusSel2 = await find('#status-select');
  if (statusSel2) {
    await selectInto(statusSel2, 'closed');
    const set2 = await find('#status-go');
    if (set2) await click(set2);
    sound.great();
  }
  await wait(1400);

  // ---- claim 3: intake opens one and hands it on
  await at(35000);
  await as('ksimms');
  await wait(500);
  hp().navigate('/new');
  await wait(900);
  sound.swipe();
  const pq = await find('#pol-q');
  if (pq) {
    await click(pq, { sound: false });
    await typeInto(pq, 'Palmquist', 45);
    await wait(900);
    const pol = await find('#pol-results [data-pol]');
    if (pol) await click(pol);
    await wait(700);
    await selectInto(await find('#f-loss'), 'COL');
    const wh = await find('#f-whathappened');
    if (wh) {
      await typeInto(wh, 'Curtis called: backed into the boathouse wall at the dock. No injuries. Photos to follow by email.', 20);
    }
    await selectInto(await find('#f-adjuster'), 'gadeyemi');
    const go3 = await find('#f-go');
    if (go3) await click(go3);
    sound.great();
  }
  await wait(1400);

  // ---- the numbers, as the auditor sees them
  await at(43000);
  await as('hstrand');
  await wait(400);
  hp().navigate('/report');
  await wait(1500);
  sound.swipe();

  // a slow pass over the numbers, so the drill-downs are seen
  await at(47000);
  await moveCursor(760, 430);
  await wait(900);
  await moveCursor(1240, 430);
  await wait(900);
  await moveCursor(980, 620);
  await wait(1200);
  await moveCursor(520, 700);
  await wait(1200);
  await moveCursor(1420, 520);
  await wait(1500);
  sound.good();

  await at(58500);
  cursor.style.opacity = '0.85';
  await wait(1500);
 
}

export async function startFilmSafe() {
  try { await play(); } catch (e) { console.error('the film stopped:', e); }
}
