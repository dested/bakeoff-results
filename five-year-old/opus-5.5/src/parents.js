// The only words in the game. Press and hold the small dots in the top right corner for three
// seconds, then answer a sum. A wrong answer, or no answer, just closes it.
const CSS = `
#dots{position:absolute;top:max(10px,env(safe-area-inset-top));right:max(12px,env(safe-area-inset-right));width:34px;height:34px;pointer-events:none;opacity:.5;display:grid;grid-auto-flow:column;gap:4px;place-content:center;align-items:center}
#dots i{width:6px;height:6px;border-radius:50%;background:#fff;box-shadow:0 1px 3px #33264d66}
#dots svg{position:absolute;inset:-4px;transform:rotate(-90deg)}#dots circle{fill:none;stroke:#fff;stroke-width:3;stroke-dasharray:120;stroke-dashoffset:var(--o,120)}
#grown{position:absolute;inset:0;display:grid;place-items:center;background:#1d1640a8;font:500 17px/1.45 ui-rounded,"SF Pro Rounded",system-ui,sans-serif;color:#33264d;touch-action:manipulation;padding:16px;overflow:auto}
#grown .card{background:#fffaf2;border-radius:26px;padding:26px 28px;width:min(470px,100%);box-shadow:0 24px 70px #1d164088}
#grown h1{font-size:23px;margin:0 0 6px;text-wrap:balance}#grown p{margin:0 0 16px;color:#5f5378}#grown .row{display:flex;gap:10px;flex-wrap:wrap;margin:8px 0 20px}
#grown button{font:inherit;font-weight:650;color:#33264d;border:0;border-radius:14px;background:#efe6fa;padding:12px 18px;min-height:46px;cursor:pointer;flex:1 1 auto}#grown button[aria-pressed=true],#grown button.go{background:#6a4fd0;color:#fff}#grown button:focus-visible,#grown input:focus-visible{outline:3px solid #ff8a70;outline-offset:2px}
#grown .ans{display:block;text-align:center;font-size:32px;font-weight:700;background:#efe6fa;border-radius:14px;padding:6px;margin-bottom:12px}#grown .pad{display:grid;grid-template-columns:repeat(5,1fr);gap:10px}#grown .pad button{padding:12px 0}#grown button.hold{background:linear-gradient(90deg,#ff8a70 var(--p,0%),#efe6fa 0)}#grown label{display:grid;grid-template-columns:5em 1fr;align-items:center;gap:12px;margin:10px 0}#grown input{width:100%;accent-color:#6a4fd0;height:30px}#grown h2{font-size:15px;margin:20px 0 0}#grown small{color:#75698f;display:block}`;

export function parents(game) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
  const d = document.createElement('div'); d.id = 'dots'; d.setAttribute('aria-hidden', 'true'); d.innerHTML = '<svg viewBox="0 0 42 42"><circle cx="21" cy="21" r="19"/></svg><i></i><i></i><i></i>'; if (!game.film) document.body.append(d);
  const inCorner = (x, y) => x > game.w - 64 && y < 64; let open = null;
  game.onHold = (p) => { if (game.fast || open) return; const ok = inCorner(p.x, p.y) && inCorner(p.x0, p.y0) && game.pointers.size === 1; p.corner = ok ? (p.corner || 0) + game.dt : 0; d.style.setProperty('--o', ok ? 120 - 120 * Math.min(p.corner / 3, 1) : 120); if (p.corner > 3) { p.corner = 0; d.style.setProperty('--o', 120); game.upAll(); gate(); } };
  const up0 = game.up.bind(game); game.up = (id) => { d.style.setProperty('--o', 120); up0(id); };
  const show = (html) => { close(); open = document.createElement('div'); open.id = 'grown'; open.innerHTML = `<div class="card" role="dialog" aria-modal="true">${html}</div>`; document.body.append(open); open.addEventListener('pointerdown', (e) => { if (e.target === open) close(); }); return open; };
  const close = () => { clearTimeout(close.t); open?.remove(); open = null; };
  function gate() {
    const a = 6 + Math.floor(Math.random() * 4), b = 6 + Math.floor(Math.random() * 4), r = String(a * b); let typed = '';
    const e = show(`<h1>For grown-ups</h1><p>What is ${a} × ${b}?</p><output class="ans" aria-live="polite">&nbsp;</output><div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((v) => `<button data-v="${v}">${v}</button>`).join('')}</div>`);
    const wait = () => { clearTimeout(close.t); close.t = setTimeout(close, 12000); }; wait(); e.addEventListener('click', (ev) => { const v = ev.target.dataset?.v; if (v === undefined) return; wait(); typed += v; e.querySelector('.ans').textContent = typed; if (typed === r) panel(); else if (typed.length >= r.length) close(); });
  }
  function panel() {
    const s = game.save.set, P = (k, v) => `aria-pressed="${s[k] === v}"`;
    const e = show(`<h1>Queen of Toots</h1><p>There is nothing to win or lose, and nothing to buy. A day in the game runs from morning to bedtime and then stays asleep.</p>
<label>Sounds<input type="range" id="v" min="0" max="1" step=".05" value="${s.volume}"></label><label>Music<input type="range" id="m" min="0" max="1" step=".05" value="${s.music}"></label>
<h2>How long is a day, about?</h2><div class="row"><button data-day=".55" ${P('day', .55)}>8 minutes</button><button data-day="1" ${P('day', 1)}>15 minutes</button><button data-day="1.7" ${P('day', 1.7)}>25 minutes</button></div>
<div class="row"><button class="go" data-act="bed">Start bedtime now</button><button data-act="close">Back to the game</button></div>
<small>Her unicorns and their hats are remembered on this device only. Nothing is sent anywhere.</small><div class="row" style="margin:12px 0 0"><button class="hold" data-act="forget">Hold to forget them and start fresh</button></div>`);
    e.querySelector('#v').oninput = (ev) => { s.volume = game.sound.volume = +ev.target.value; game.sound.play('pop', {}); game.store(); }; e.querySelector('#m').oninput = (ev) => { s.music = game.sound.musicVolume = +ev.target.value; game.store(); };
    const hold = e.querySelector('.hold'); let t0 = 0, raf = 0; const run = () => { const k = (performance.now() - t0) / 3000; hold.style.setProperty('--p', Math.min(k, 1) * 100 + '%'); if (k >= 1) { game.forget(); location.reload(); return; } raf = requestAnimationFrame(run); }, stop = () => { cancelAnimationFrame(raf); hold.style.setProperty('--p', '0%'); };
    hold.addEventListener('pointerdown', () => { t0 = performance.now(); run(); }); for (const k of ['pointerup', 'pointerleave', 'pointercancel']) hold.addEventListener(k, stop);
    e.addEventListener('click', (ev) => { const b = ev.target, a = b.dataset?.act; if (b.dataset?.day) { s.day = +b.dataset.day; for (const q of e.querySelectorAll('[data-day]')) q.setAttribute('aria-pressed', q === b); game.store(); } else if (a === 'close') close(); else if (a === 'bed') { close(); if (game.place !== game.places.bed) game.travel('bed'); } });
  }
}
