// The only words in the game. Behind two corners held together and a sum.
export class GrownUps {
  constructor(game, audio, save) {
    Object.assign(this, { game, audio, save }); this.open = false; this.hold = 0; this.c = {}; this.el = document.getElementById('grown'); [this.L, this.R] = document.querySelectorAll('.corner');
    addEventListener('keydown', (e) => { if (e.key === 'P' && !this.open) this.ask(); else if (e.key === 'Escape') this.close(); });
    addEventListener('blur', () => { this.c = {}; this.mark(); });
    this.el.addEventListener('pointerdown', (e) => { this.alive = 0; if (e.target === this.el) this.close(); });
  }
  where(e) { const s = Math.max(64, Math.min(innerWidth, innerHeight) * 0.11); return e.clientY > s ? null : e.clientX < s ? 'l' : e.clientX > innerWidth - s ? 'r' : null; }
  down(e) { const w = this.where(e); if (w) this.c[w] = e.pointerId; this.mark(); }
  move(e) { for (const k in this.c) if (this.c[k] === e.pointerId && this.where(e) !== k) delete this.c[k]; this.mark(); }
  up(e) { for (const k in this.c) if (this.c[k] === e.pointerId) delete this.c[k]; this.mark(); }
  mark() { this.L.classList.toggle('on', 'l' in this.c); this.R.classList.toggle('on', 'r' in this.c); }
  tick(dt) { if (this.open) { this.alive += dt; if (this.alive > (this.asking ? 12 : 90)) this.close(); return; } if ('l' in this.c && 'r' in this.c && this.game.ptrs.size <= 2) { this.hold += dt; if (this.hold > 3) { this.hold = 0; this.c = {}; this.mark(); this.ask(); } } else this.hold = 0; }
  show(html) { this.game.liftAll(); this.open = true; this.alive = 0; this.el.hidden = false; this.el.innerHTML = `<div class="card" role="dialog" aria-label="For grown-ups">${html}</div>`; }
  close() { this.open = false; this.asking = false; this.el.hidden = true; this.el.innerHTML = ''; }
  ask() { const a = 6 + Math.floor(Math.random() * 4), b = 12 + Math.floor(Math.random() * 7); let s = ''; this.asking = true; this.show(`<h1>For grown-ups</h1><p>What is ${a} × ${b}?</p><div class="ans" aria-live="polite">&nbsp;</div><div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(n => `<button data-n="${n}">${n}</button>`).join('')}</div>`); const out = this.el.querySelector('.ans'); this.el.querySelectorAll('[data-n]').forEach(k => k.onclick = () => { s += k.dataset.n; out.textContent = s; const v = String(a * b); if (s === v) { this.asking = false; this.menu(); } else if (s.length >= v.length) this.close(); }); }
  menu() {
    const s = this.save, g = this.game, met = 1 + s.friends.length; const sel = (c) => c ? ' class="sel"' : '';
    this.show(`<h1>For grown-ups</h1><p>She is in charge of a herd of unicorns. Press anything and it puffs up; let go and it toots. Toots fill the rainbow. When the rainbow is full there is a parade, then she puts everyone to bed and the day is over. It never asks her to come back.</p>
    <h2>Dinner is ready?</h2><div class="row"><button class="main" data-a="bed">Start bedtime now (a minute or two)</button></div>
    <h2>How long a day lasts</h2><div class="row">${[[0.5, 'Short, about 8 min'], [1, 'Normal, about 15 min'], [1.7, 'Long, about 25 min']].map(([v, t]) => `<button data-len="${v}"${sel(s.len === v)}>${t}</button>`).join('')}</div>
    <h2><label for="vol">Sound</label></h2><input id="vol" type="range" min="0" max="1" step="0.05" value="${s.vol}"><h2><label for="mus">Music</label></h2><input id="mus" type="range" min="0" max="1" step="0.05" value="${s.mus}">
    <h2>Calmer picture</h2><div class="row"><button data-calm="0"${sel(!s.calm)}>Wobbly and bright</button><button data-calm="1"${sel(s.calm)}>No shaking or flashes</button></div>
    <h2>Her herd</h2><p>Day ${s.day}. ${met} of 6 unicorns met, ${s.foods.length} of 9 foods tried. This is kept on this device only; nothing is sent anywhere.</p><div class="row"><button data-a="new">Start a new morning</button><button class="quiet" data-a="forget">Forget everything</button></div>
    <div class="row end"><button class="main" data-a="close">Back to the meadow</button></div>`);
    const E = this.el; E.querySelector('#vol').oninput = (e) => { this.alive = 0; s.vol = +e.target.value; this.audio.setVolume(s.vol); s.write(); }; E.querySelector('#mus').oninput = (e) => { this.alive = 0; s.mus = +e.target.value; this.audio.setMusicVolume(s.mus); s.write(); };
    const pickOne = (sl, fn) => E.querySelectorAll(sl).forEach(b => b.onclick = () => { fn(b); E.querySelectorAll(sl).forEach(o => o.classList.toggle('sel', o === b)); s.write(); }); pickOne('[data-len]', b => s.len = +b.dataset.len); pickOne('[data-calm]', b => s.calm = b.dataset.calm === '1');
    E.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { const a = b.dataset.a; if (a === 'close') this.close(); if (a === 'bed') { this.close(); g.bedtimeNow(); } if (a === 'new') { this.close(); g.start(); } if (a === 'forget') { if (b.dataset.sure) { s.forget(); g.button.on = false; this.close(); g.start(); } else { b.dataset.sure = 1; b.textContent = 'Really forget? Press again'; } } });
  }
}
