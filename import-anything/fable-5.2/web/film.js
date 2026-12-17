// One minute of somebody doing it. A pointer and a pair of hands; everything they touch is the real page,
// talking to the real server, in a customer book of its own that starts empty and is thrown away.
import { tone, hiss } from '/sound.js';

const FILE = 'Halfmoon Yoga - Sheet1.csv';
const wait = ms => new Promise(r => setTimeout(r, Math.max(0, ms)));
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

export async function film({ sound }) {
  const css = document.createElement('style');
  css.textContent = `html{cursor:none}*{cursor:none!important}
    .hand{position:fixed;left:0;top:0;z-index:999;pointer-events:none;width:2.1rem;filter:drop-shadow(0 .2rem .3rem #2c122966);will-change:transform}
    .hand svg{display:block;width:100%;transform-origin:20% 10%;transition:transform .09s}.hand.down svg{transform:scale(.86)}
    .btn.hov:not(:disabled){filter:brightness(1.1)}.col.hov{box-shadow:0 0 0 3px var(--fox-line)}.tab.hov{background:var(--ground-2)}
    .carry{position:absolute;left:1.5rem;top:1.7rem;display:grid;justify-items:center;gap:.35rem;width:12rem;transition:opacity .2s,scale .25s;font:600 .88rem/1.25 var(--body);text-align:center;color:#2c1229}
    .carry svg{width:3.9rem}.carry span{background:#fff;border-radius:.35rem;padding:.15rem .45rem}.carry.gone{opacity:0;scale:.5}`;
  document.head.append(css);
  const hand = document.createElement('div'); hand.className = 'hand';
  hand.innerHTML = `<svg viewBox="0 0 24 28"><path d="M3 1.500 20.500 16.800l-8 .6 4.600 8.700-3.500 1.700-4.400-8.800L3 24.500Z" fill="#fff" stroke="#2c1229" stroke-width="1.700" stroke-linejoin="round"/></svg>
    <div class="carry"><svg viewBox="0 0 48 60"><path d="M4 2h28l12 12v44H4Z" fill="#fff" stroke="#2c1229" stroke-width="2" stroke-linejoin="round"/><path d="M32 2v12h12" fill="#e6ecdf" stroke="#2c1229" stroke-width="2" stroke-linejoin="round"/><path d="M11 25h26M11 33h26M11 41h26M11 49h26M20 25v24M29 25v24" stroke="#a82a7e" stroke-width="2"/></svg><span>${FILE}</span></div>`;
  document.body.append(hand);

  let x = innerWidth * 0.3, y = innerHeight + 60;
  const put = () => { hand.style.transform = `translate(${x}px,${y}px)`; }; put();
  const t0 = performance.now(), now = () => (performance.now() - t0) / 1000, until = t => wait((t - now()) * 1000);
  const moveTo = (tx, ty, ms = 700) => new Promise(done => {
    const sx = x, sy = y, s = performance.now(), bow = Math.min(60, Math.hypot(tx - sx, ty - sy) * 0.08);
    const step = n => { const k = Math.min(1, (n - s) / ms), e = ease(k); x = sx + (tx - sx) * e; y = sy + (ty - sy) * e - Math.sin(Math.PI * e) * bow; put(); hover(); k < 1 ? requestAnimationFrame(step) : done(); };
    requestAnimationFrame(step);
  });
  let over = null; const hover = () => { const el = document.elementFromPoint(x, y)?.closest('button,.col,.drop'); if (el !== over) { over?.classList.remove('hov'); el?.classList.add('hov'); over = el; } };
  const at = (el, fx = 0.5, fy = 0.55) => { const r = el.getBoundingClientRect(); return [r.left + r.width * fx, r.top + r.height * fy]; };
  const find = async (f, ms = 6000) => { const end = performance.now() + ms; for (;;) { const el = typeof f === 'string' ? $(f) : f(); if (el) return el; if (performance.now() > end) throw new Error('film: not on the page: ' + f); await wait(40); } };
  const glide = (to, ms = 900) => new Promise(done => { // scrolls the way a wheel does
    const from = scrollY, max = document.documentElement.scrollHeight - innerHeight, end = Math.max(0, Math.min(max, to)), s = performance.now(); document.documentElement.style.scrollBehavior = 'auto';
    const step = n => { const k = Math.min(1, (n - s) / ms); scrollTo(0, from + (end - from) * ease(k)); k < 1 ? requestAnimationFrame(step) : done(); }; requestAnimationFrame(step);
  });
  const see = async (el, share = 0.45, ms = 700) => { const r = el.getBoundingClientRect(), want = scrollY + r.top + r.height / 2 - innerHeight * share; if (r.top < innerHeight * 0.16 || r.bottom > innerHeight * 0.84) await glide(want, ms); };
  const press = async (f, { ms = 650, fx, fy, pause = 90, show = true } = {}) => {
    let el = await find(f); if (show) await see(el); await moveTo(...at(el, fx, fy), ms); await wait(pause);
    el = (typeof f === 'string' ? $(f) : f()) || el; const [ax, ay] = at(el, fx, fy); if (Math.hypot(ax - x, ay - y) > 6) await moveTo(ax, ay, 160); // the page may have moved meanwhile
    hand.classList.add('down'); sound.tick(); await wait(80); el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); if (el.matches('input')) el.focus({ preventScroll: true }); else el.click(); hand.classList.remove('down'); await wait(60); return el;
  };
  const type = async (el, text, pace = 62) => {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    for (const c of text) { set.call(el, el.value + c); el.dispatchEvent(new Event('input', { bubbles: true })); sound.key(); await wait(pace * (0.65 + Math.random() * 0.7)); }
  };
  const row = (who, sel) => () => $$('.fix').find(f => f.querySelector('.who b')?.textContent.includes(who) && !f.classList.contains('done'))?.querySelector(sel);
  const button = re => () => $$('button').find(b => re.test(b.textContent) && !b.disabled);

  sound.on = true; sound.loud(2.3); music(sound);
  const bytes = await (await fetch('/seed/' + encodeURIComponent(FILE))).arrayBuffer();
  const file = new File([bytes], FILE, { type: 'text/csv' });
  const drag = kind => { const dt = new DataTransfer(); dt.items.add(file); dispatchEvent(new DragEvent(kind, { bubbles: true, cancelable: true, dataTransfer: dt })); };

  try {
    // 1. The file, carried in and dropped.
    await until(0.9); const drop = await find('#drop');
    moveTo(innerWidth * 0.34, innerHeight * 0.8, 900); await wait(420); drag('dragenter'); await wait(500);
    await moveTo(...at(drop, 0.4, 0.45), 900); await until(3.0);
    hand.classList.add('down'); await wait(90); hand.querySelector('.carry').classList.add('gone'); drag('drop'); hand.classList.remove('down');
    // 2. People they know.
    await find('.people .prow:nth-child(4)', 9000); await moveTo(innerWidth * 0.5, innerHeight * 0.62, 800); await until(7.1);
    let box = await press('#find', { fx: 0.35 }); await type(box, 'núñez', 105); await until(11.2);
    while (box.value) { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(box, box.value.slice(0, -1)); box.dispatchEvent(new Event('input', { bubbles: true })); sound.key(); await wait(45); }
    box.blur();
    // 3. The columns.
    const cols = await find('#columns'); await glide(cols.getBoundingClientRect().top + scrollY - innerHeight * 0.12, 1100);
    await moveTo(...at(await find('[data-col="6"]'), 0.6, 0.62), 700); await until(15.4);
    await moveTo(...at(await find('[data-col="7"]'), 0.6, 0.62), 600); await until(17.5);
    await moveTo(...at(await find('[data-col="11"]'), 0.55, 0.4), 550); await until(18.7);
    // 4. In they go.
    await press('#commit', { ms: 800 }); await until(21.9);
    // 5. The ones that wait. First the two the page can mend, if they say so.
    await press(row('Bill Cheung', '.leaf'), { ms: 800, pause: 420 }); await until(24.6);
    await press(row('Viola Cunningham', '.leaf'), { ms: 600, pause: 260 }); await until(27.0);
    // nine ruined phone numbers: one they know, and the rest in one go
    box = await press(row('Earl Haggerty', 'input'), { fx: 0.3 }); await type(box, '555 499 0147', 70); await press(row('Earl Haggerty', '.leaf'), { ms: 420, pause: 60 }); await until(32.0);
    await press('.job[data-kind="phone-ruined"] [data-do="blank"]', { ms: 750, pause: 200 }); await until(35.2);
    // three streets a spreadsheet lost
    box = await press(row('June Kirkpatrick', 'input'), { fx: 0.3 }); await type(box, '12 Larch St', 70); await press(row('June Kirkpatrick', '.leaf'), { ms: 420, pause: 60 }); await until(39.4);
    await press('.job[data-kind="sheet-error"] [data-do="blank"]', { ms: 700, pause: 200 }); await until(42.0);
    // and the last one
    box = await press(row('Claire Buchholz', 'input'), { fx: 0.6, ms: 600 }); await type(box, '@post.example', 62); await press(row('Claire Buchholz', '.leaf'), { ms: 420, pause: 80 }); await wait(500);
    glide(0, 700); await moveTo(innerWidth * 0.965, innerHeight * 0.62, 1000); await until(48.4);
    // 6. The book, and then all of it back out again.
    await press(button(/^Customer book/), { ms: 650, show: false }); await moveTo(innerWidth * 0.55, innerHeight * 0.55, 600); await until(51.0);
    await press(button(/^Receipts/), { ms: 480, show: false }); await wait(450);
    await press(button(/^Open$/), { ms: 480, show: false }); await wait(250);
    await press('#undo', { ms: 620, pause: 240, show: false }); await moveTo(innerWidth * 0.6, innerHeight * 0.6, 800); await until(57.2);
    location.hash = '#/'; moveTo(innerWidth * 0.8, innerHeight + 90, 1500);
  } catch (e) { console.error(e); }
}

// ---------- the music: a thumb piano, a soft bass, a shaker. Sixty seconds and it lands.
function music(sound) {
  let started = false;
  const go = () => {
    if (started) return; const ctx = sound.context(); if (ctx.state !== 'running') return; started = true;
    const T = ctx.currentTime + 0.12, beat = 60 / 104, bar = beat * 4, f = n => 440 * Math.pow(2, (n - 69) / 12);
    const pluck = (n, t, v) => { tone(f(n), t, 1.15, v, { attack: 0.003 }); tone(f(n) * 2.997, t, 0.16, v * 0.28, { attack: 0.001 }); tone(f(n + 12), t, 0.5, v * 0.2, { attack: 0.002 }); };
    const bass = (n, t, l, v) => { tone(f(n), t, l, v, { attack: 0.02, type: 'triangle' }); tone(f(n), t, l, v * 0.8, { attack: 0.02 }); };
    const pad = (ns, t, l, v) => ns.forEach(n => { const o = ctx.createOscillator(), g = ctx.createGain(), q = ctx.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = f(n); o.detune.value = Math.random() * 10 - 5; q.type = 'lowpass'; q.frequency.value = 650; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + l * 0.4); g.gain.linearRampToValueAtTime(0, t + l + 0.5); o.connect(q).connect(g).connect(sound.bus()); o.start(t); o.stop(t + l + 0.6); });
    // D major, warm and unhurried
    const CH = [[50, [62, 66, 69, 73, 76]], [47, [59, 62, 66, 69, 74]], [43, [59, 62, 67, 71, 74]], [45, [57, 61, 64, 69, 71]]];
    const A = [0, 2, 4, 1, 3, 2, 4, 3], B = [4, 2, 3, 1, 4, 3, 2, 0];
    for (let b = 0; b < 25; b++) {
      const t = T + b * bar, [root, ns] = CH[b % 4], part = b < 2 ? 0 : b < 9 ? 1 : b < 20 ? 2 : b < 23 ? 1 : 0;
      pad(ns.slice(0, 3), t, bar, part === 0 ? 0.012 : 0.016);
      if (part) { bass(root, t, beat * 1.7, 0.062); bass(root + (b % 2 ? 7 : 0), t + beat * 2.5, beat * 1.1, 0.048); }
      (b % 2 ? B : A).forEach((k, i) => { if (part === 0 && i % 2) return; if (part === 1 && (i === 3 || i === 6)) return; pluck(ns[k] + (part === 2 && i === 4 ? 12 : 0), t + i * beat / 2 + (i % 2 ? 0.012 : 0), (i % 4 === 0 ? 0.075 : 0.05) * (part === 0 ? 0.85 : 1)); });
      if (part === 2) for (let i = 0; i < 8; i++) hiss(t + i * beat / 2 + (i % 2 ? 0.015 : 0), 0.045, i % 2 ? 0.04 : 0.018, 6800, 1.2);
      if (part === 2) { tone(95, t, 0.16, 0.08, { to: 52 }); tone(95, t + beat * 2, 0.16, 0.06, { to: 52 }); }
    }
    const e = T + 25 * bar; [38, 50, 57, 62, 66, 69, 73].forEach((n, i) => { tone(f(n), e + i * 0.07, 3.2, 0.06, { attack: 0.004 }); }); pad([62, 66, 69], e, 2, 0.016);
  };
  go(); const ctx = sound.context(); ctx.addEventListener('statechange', go);
  const again = setInterval(() => { if (started) clearInterval(again); else { ctx.resume().catch(() => {}); go(); } }, 250);
  for (const k of ['pointerdown', 'keydown', 'pointermove']) addEventListener(k, () => { ctx.resume().catch(() => {}); }, { once: true });
}
