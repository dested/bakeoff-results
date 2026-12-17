import { World, GEO, TUNE, countCleared } from './sim.js';

const q = new URLSearchParams(location.search);
const FILM = q.get('film') === '1';
const SPEEDMAX = q.get('speed') === 'max';
const DT = 1 / 120;
const FILM_MULT = 3;
const FILM_SEEDS = [10, 4, 9, 1, 7, 3];

function initialSeed() {
  const s = q.get('seed');
  if (s != null && Number.isFinite(Number(s))) return (Number(s) >>> 0);
  return FILM ? FILM_SEEDS[0] : (Math.random() * 1e9) >>> 0;
}

// ---------------------------------------------------------------------------
// Procedural sound: a low nest drone, soft ant chatter, slit chimes, a chord
// on success. No audio files, no network. Starts itself on load (film).
// ---------------------------------------------------------------------------
class Sound {
  constructor() { this.ctx = null; this.on = true; this.t = 0; this.chatter = 0; }
  ensure() {
    if (this.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const c = this.ctx = new AC();
      const master = this.master = c.createGain();
      master.gain.value = 0.9;
      master.connect(c.destination);
      // low drone
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 220;
      const dg = this.droneGain = c.createGain(); dg.gain.value = 0.0;
      lp.connect(dg); dg.connect(master);
      for (const [f, type, amp] of [[55, 'sine', 0.5], [82.4, 'triangle', 0.22], [110, 'sine', 0.12]]) {
        const o = c.createOscillator(); o.type = type; o.frequency.value = f;
        const g = c.createGain(); g.gain.value = amp;
        o.connect(g); g.connect(lp); o.start();
      }
      // slow breathing LFO on the drone
      const lfo = c.createOscillator(); lfo.frequency.value = 0.09;
      const lg = c.createGain(); lg.gain.value = 0.018;
      lfo.connect(lg); lg.connect(dg.gain); lfo.start();
      // noise buffer for chatter / wind
      const n = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const d = n.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.noise = n;
      // faint wind bed
      const src = c.createBufferSource(); src.buffer = n; src.loop = true;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 320; bp.Q.value = 0.6;
      const wg = c.createGain(); wg.gain.value = 0.008;
      src.connect(bp); bp.connect(wg); wg.connect(master); src.start();
    } catch (e) { this.ctx = null; }
  }
  resume() {
    this.ensure();
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }
  start() {
    this.resume();
    if (this.droneGain) this.droneGain.gain.setTargetAtTime(this.on ? 0.05 : 0, this.ctx.currentTime, 1.2);
  }
  setOn(v) {
    this.on = v;
    if (this.droneGain) this.droneGain.gain.setTargetAtTime(v ? 0.05 : 0, this.ctx.currentTime, 0.2);
  }
  tick(dt, activity) {
    if (!this.ctx || !this.on || this.ctx.state !== 'running') return;
    this.chatter += dt * (3 + activity * 22);
    if (this.chatter >= 1) {
      this.chatter = 0;
      const c = this.ctx, t = c.currentTime;
      const src = c.createBufferSource(); src.buffer = this.noise;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass';
      bp.frequency.value = 1600 + Math.random() * 2600; bp.Q.value = 3;
      const g = c.createGain();
      const off = Math.random() * 1.5;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.02 + Math.random() * 0.02, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      src.connect(bp); bp.connect(g); g.connect(this.master);
      src.start(t, off); src.stop(t + 0.06);
    }
  }
  note(freq, when, dur, amp, type = 'sine') {
    if (!this.ctx || !this.on) return;
    const c = this.ctx, t = c.currentTime + when;
    const o = c.createOscillator(); o.type = type; o.frequency.value = freq;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(amp, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  }
  slit(k) { this.note(392, 0, 0.5, 0.08); this.note(523.25, 0.08, 0.6, 0.07); this.note(659.25, 0.16, 0.7, 0.06); }
  success() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.note(f, i * 0.13, 1.3, 0.075, 'triangle')); }
}

// ---------------------------------------------------------------------------
class App {
  constructor() {
    this.canvas = document.getElementById('c');
    this.ctx = this.canvas.getContext('2d', { alpha: false });
    this.sound = new Sound();
    this.debug = true;
    this.paused = false;
    this.muted = false;
    this.speed = FILM ? FILM_MULT : (SPEEDMAX ? 'max' : 1);
    this.antCount = 160;
    this.acc = 0;
    this.filmIndex = 0;
    this.doneAt = 0;
    this.lastFrame = performance.now();
    this.lastHud = 0;
    this.consumedEvents = 0;
    this.toastTimer = 0;
    this.view = { scale: 1, ox: 0, oy: 0 };

    window.__ants = { seed: 0, time: 0, through: 0, done: false };
    window.__sound = this.sound;

    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.bindUI();
    if (FILM) document.body.classList.add('film');
    this.newRun(initialSeed());
    requestAnimationFrame((t) => this.loop(t));
    // try to start sound immediately (film / autoplay), keep trying briefly
    this.sound.start();
    let tries = 0;
    const iv = setInterval(() => { this.sound.resume(); if (++tries > 30) clearInterval(iv); }, 200);
    window.addEventListener('pointerdown', () => this.sound.resume(), { once: true });
    window.addEventListener('keydown', () => this.sound.resume(), { once: true });
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth, h = window.innerHeight;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.dpr = dpr; this.W = w; this.H = h;
    const margin = 8;
    const scale = Math.min((w - margin * 2) / GEO.W, (h - margin * 2) / GEO.H);
    this.view.scale = scale;
    this.view.ox = (w - GEO.W * scale) / 2;
    this.view.oy = (h - GEO.H * scale) / 2;
  }
  px(x, y) { const v = this.view; return [v.ox + x * v.scale, v.oy + y * v.scale]; }
  toSim(x, y) { const v = this.view; return { x: (x - v.ox) / v.scale, y: (y - v.oy) / v.scale }; }

  newRun(seed, antCount = this.antCount) {
    this.world = new World(seed, { antCount, maxTime: 600 });
    this.antCount = antCount;
    this.acc = 0;
    this.consumedEvents = 0;
    this.doneAt = 0;
    window.__ants.seed = seed;
    this.lastSeed = seed;
    document.getElementById('s-seed').textContent = seed;
    document.getElementById('antslide').value = antCount;
    document.getElementById('antnum').textContent = antCount;
  }

  nextFilmSeed() { this.filmIndex = (this.filmIndex + 1) % FILM_SEEDS.length; return FILM_SEEDS[this.filmIndex]; }

  bindUI() {
    const $ = (id) => document.getElementById(id);
    const slide = $('antslide');
    slide.addEventListener('input', () => {
      const n = Number(slide.value);
      this.antCount = n; $('antnum').textContent = n;
      if (this.world) this.world.setAntCount(n);
    });
    const speeds = $('speeds');
    speeds.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      this.speed = b.dataset.s === 'max' ? 'max' : Number(b.dataset.s);
      [...speeds.children].forEach((c) => c.classList.toggle('active', c === b));
    });
    $('b-seed').addEventListener('click', () => { this.filmIndex = 0; this.newRun((Math.random() * 1e9) >>> 0); });
    $('b-restart').addEventListener('click', () => this.newRun(this.lastSeed));
    $('b-pause').addEventListener('click', (e) => { this.paused = !this.paused; e.target.textContent = this.paused ? 'PLAY' : 'PAUSE'; e.target.classList.toggle('active', this.paused); });
    const dbg = $('b-debug');
    dbg.addEventListener('click', () => { this.debug = !this.debug; dbg.textContent = 'INTENTIONS: ' + (this.debug ? 'ON' : 'OFF'); dbg.classList.toggle('active', !this.debug); });
    const mute = $('b-mute');
    mute.addEventListener('click', () => { this.muted = !this.muted; this.sound.setOn(!this.muted); mute.textContent = 'SOUND: ' + (this.muted ? 'OFF' : 'ON'); });

    this.canvas.addEventListener('pointerdown', (e) => {
      const r = this.canvas.getBoundingClientRect();
      const p = this.toSim(e.clientX - r.left, e.clientY - r.top);
      if (p.x < 1 || p.x > GEO.W - 1 || p.y < 1 || p.y > GEO.H - 1) return;
      if (e.shiftKey || e.button === 2) this.world.removeAntNear(p, 5);
      else this.world.addAntAt(p);
      this.antCount = this.world.ants.length;
      slide.value = Math.round(this.antCount);
      $('antnum').textContent = this.antCount;
    });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space') { e.preventDefault(); $('b-pause').click(); }
    });
    // set initial active speed button
    [...speeds.children].forEach((c) => c.classList.toggle('active',
      (this.speed === 'max' && c.dataset.s === 'max') || Number(c.dataset.s) === this.speed));
  }

  // ---- stepping ----------------------------------------------------------
  advance(dtReal) {
    const w = this.world;
    if (this.paused || w.done) return;
    const BUDGET = this.speed === 'max' ? 40 : 30; // ms of compute per frame
    let steps = 0;
    const cap = 4000;
    if (this.speed === 'max') {
      const t0 = performance.now();
      while (!w.done && steps < cap && performance.now() - t0 < BUDGET) { w.step(DT); steps++; }
    } else {
      const mult = FILM ? (typeof this.speed === 'number' ? this.speed : 1) : this.speed;
      this.acc += dtReal * mult;
      const t0 = performance.now();
      while (!w.done && this.acc >= DT && steps < cap && performance.now() - t0 < BUDGET) {
        w.step(DT); this.acc -= DT; steps++;
      }
      if (this.acc > 0.5) this.acc = 0.5;
    }
  }

  handleEvents() {
    const ev = this.world.events;
    for (let i = this.consumedEvents; i < ev.length; i++) {
      const e = ev[i];
      if (e.type === 'slit') { this.sound.slit(e.k); this.flash(e.k === 0 ? 'SLIT 1 CLEARED' : 'SLIT 2 CLEARED', 1.4); }
      if (e.type === 'done') { this.sound.success(); this.flash('THROUGH BOTH SLITS', 2.2); }
    }
    this.consumedEvents = ev.length;
  }
  flash(text, secs) {
    const t = document.getElementById('toast');
    t.textContent = text; t.classList.add('show');
    this.toastTimer = performance.now() + secs * 1000;
  }

  updateHud(now) {
    if (now - this.lastHud < 90) return;
    this.lastHud = now;
    const w = this.world, $ = (id) => document.getElementById(id);
    $('s-time').textContent = w.time.toFixed(1) + ' s';
    $('s-speed').textContent = this.speed === 'max' ? 'MAX' : (FILM ? (this.speed + '×') : (this.speed + '×'));
    let pull = 0, search = 0;
    for (const a of w.ants) { if (a.state === 'pull') pull++; else search++; }
    $('s-ants').textContent = w.ants.length;
    $('s-pc').textContent = pull + ' / ' + search;
    const th = countCleared(w);
    $('s-through').textContent = th + ' / 2';
    $('pip0').classList.toggle('on', w.cleared[0]);
    $('pip1').classList.toggle('on', w.cleared[1]);
    $('s-status').textContent = w.done ? (th >= 2 ? 'THROUGH!' : 'STUCK') : (th >= 2 ? 'THROUGH!' : 'AT WORK');
  }

  loop(now) {
    let dtReal = (now - this.lastFrame) / 1000;
    this.lastFrame = now;
    if (dtReal > 0.06) dtReal = 0.06;
    if (dtReal < 0) dtReal = 0;

    this.sound.resume();
    this.advance(dtReal);
    this.handleEvents();

    // activity = fraction pulling, drives chatter
    let pull = 0; for (const a of this.world.ants) if (a.state === 'pull') pull++;
    this.sound.tick(dtReal, this.world.ants.length ? pull / this.world.ants.length : 0);

    this.render();
    this.updateHud(now);

    const w = this.world;
    window.__ants.seed = w.seed;
    window.__ants.time = w.time;
    window.__ants.through = countCleared(w);
    window.__ants.done = w.done;

    if (this.toastTimer && now > this.toastTimer) { document.getElementById('toast').classList.remove('show'); this.toastTimer = 0; }

    if (FILM && w.done) {
      if (!this.doneAt) this.doneAt = now;
      if (now - this.doneAt > 2600) { this.newRun(this.nextFilmSeed()); }
    }
    requestAnimationFrame((t) => this.loop(t));
  }

  // ---- rendering ---------------------------------------------------------
  render() {
    const ctx = this.ctx, v = this.view;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    // background
    ctx.fillStyle = '#080c12';
    ctx.fillRect(0, 0, this.W, this.H);
    const [x0, y0] = this.px(0, 0);
    const rw = GEO.W * v.scale, rh = GEO.H * v.scale;
    // scent field: cool on the left, warmer toward the nest on the right
    const grad = ctx.createLinearGradient(x0, 0, x0 + rw, 0);
    grad.addColorStop(0, '#0a1320');
    grad.addColorStop(0.55, '#101821');
    grad.addColorStop(1, '#1d1a14');
    ctx.fillStyle = grad;
    ctx.fillRect(x0, y0, rw, rh);
    // warm nest glow
    const [nx, ny] = this.px(158, 48);
    const rg = ctx.createRadialGradient(nx, ny, 0, nx, ny, 380);
    rg.addColorStop(0, 'rgba(242,160,61,0.10)');
    rg.addColorStop(1, 'rgba(242,160,61,0)');
    ctx.fillStyle = rg; ctx.fillRect(x0, y0, rw, rh);
    // faint scent isoclines (vertical hairlines) and grid
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(150,180,210,0.035)';
    ctx.beginPath();
    for (let gx = 0; gx <= GEO.W; gx += 10) { const [X] = this.px(gx, 0); ctx.moveTo(X, y0); ctx.lineTo(X, y0 + rh); }
    for (let gy = 0; gy <= GEO.H; gy += 10) { const [, Y] = this.px(0, gy); ctx.moveTo(x0, Y); ctx.lineTo(x0 + rw, Y); }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(242,160,61,0.05)';
    ctx.beginPath();
    for (let gx = 0; gx <= GEO.W; gx += 20) { const [X] = this.px(gx, 0); ctx.moveTo(X, y0); ctx.lineTo(X, y0 + rh); }
    ctx.stroke();
    // room border
    ctx.strokeStyle = 'rgba(140,170,200,0.22)'; ctx.lineWidth = 2;
    ctx.strokeRect(x0, y0, rw, rh);

    this.drawWalls();
    this.drawNest();
    this.drawSlitGlows();
    this.drawLoad();
    this.drawAnts();
    this.drawLabels();
  }

  drawWalls() {
    const ctx = this.ctx;
    for (const r of this.world.walls) {
      const [ax, ay] = this.px(r.x0, r.y0);
      const w = (r.x1 - r.x0) * this.view.scale, h = (r.y1 - r.y0) * this.view.scale;
      const g = ctx.createLinearGradient(ax, ay, ax + w, ay);
      if (r.kind === 'wall') { g.addColorStop(0, '#46566a'); g.addColorStop(0.5, '#5a6c82'); g.addColorStop(1, '#3c4a5c'); }
      else { g.addColorStop(0, '#1b2634'); g.addColorStop(1, '#1b2634'); }
      ctx.fillStyle = g;
      this.roundRect(ax, ay, w, h, Math.min(3, w / 4));
      ctx.fill();
      ctx.strokeStyle = r.kind === 'wall' ? 'rgba(180,205,230,0.30)' : 'rgba(120,150,180,0.10)';
      ctx.lineWidth = 1; ctx.stroke();
      if (r.kind === 'wall') {
        // top bevel highlight
        ctx.fillStyle = 'rgba(200,220,240,0.10)';
        ctx.fillRect(ax + 1, ay + 1, Math.max(1, w - 2), 2);
      }
    }
  }
  roundRect(x, y, w, h, r) {
    const c = this.ctx; r = Math.max(0, Math.min(r, w / 2, h / 2));
    c.beginPath();
    c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r); c.closePath();
  }

  drawSlitGlows() {
    const ctx = this.ctx, s = this.view.scale;
    for (let k = 0; k < 2; k++) {
      const wx = GEO.wallX[k], sc = GEO.slitC[k], sh = GEO.slitH;
      const [cx, cy] = this.px(wx, sc);
      const gw = GEO.wallT * s + 12, gh = 2 * sh * s;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(gw, gh) * 0.75);
      g.addColorStop(0, this.world.cleared[k] ? 'rgba(127,224,160,0.13)' : 'rgba(242,160,61,0.10)');
      g.addColorStop(1, 'rgba(242,160,61,0)');
      ctx.fillStyle = g; ctx.fillRect(cx - gh * 0.8, cy - gh * 0.8, gh * 1.6, gh * 1.6);
      // amber corner ticks at the slit edges
      ctx.strokeStyle = this.world.cleared[k] ? 'rgba(127,224,160,0.75)' : 'rgba(242,160,61,0.7)';
      ctx.lineWidth = 2;
      for (const e of [sc - sh, sc + sh]) {
        const [, ey] = this.px(0, e);
        ctx.beginPath(); ctx.moveTo(cx - 7, ey); ctx.lineTo(cx + 7, ey); ctx.stroke();
      }
    }
  }

  drawNest() {
    const ctx = this.ctx;
    const [nx, ny] = this.px(158, 48);
    ctx.save();
    ctx.translate(nx, ny);
    // mound
    ctx.fillStyle = 'rgba(242,160,61,0.13)';
    ctx.beginPath(); ctx.ellipse(0, 8, 40, 16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(242,160,61,0.5)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(0, 6 + i * 2, 30 - i * 8, 11 - i * 3, 0, Math.PI, Math.PI * 2); ctx.stroke(); }
    ctx.fillStyle = '#0a0d12';
    ctx.beginPath(); ctx.ellipse(0, 6, 8, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(242,160,61,0.85)';
    ctx.font = '700 11px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('NEST', 0, 34);
    ctx.fillStyle = 'rgba(242,160,61,0.55)';
    ctx.font = '10px ui-monospace, monospace';
    ctx.fillText('scent ↑ stronger this way', 0, -18);
    ctx.restore();
  }

  drawLoad() {
    const ctx = this.ctx, w = this.world;
    const p = w.body.getPosition(), a = w.body.getAngle(), L = w.L, s = this.view.scale;
    const [cx, cy] = this.px(p.x, p.y);
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(a); ctx.scale(s, s);
    // soft shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    this.roundRectLocal(-L.tc / 2 + 0.35, -L.Lc / 2 + 0.35, L.tc, L.Lc, 0.6); ctx.fill();
    this.roundRectLocal(-L.Ls + 0.35, -L.ts / 2 + 0.35, L.Ls, L.ts, 0.6); ctx.fill();
    // body gradient
    const g = ctx.createLinearGradient(-7, -7, 7, 7);
    g.addColorStop(0, '#ffc46a'); g.addColorStop(0.5, '#f2a03d'); g.addColorStop(1, '#d97b26');
    ctx.fillStyle = g;
    ctx.strokeStyle = '#7a4713'; ctx.lineWidth = 0.16;
    this.roundRectLocal(-L.tc / 2, -L.Lc / 2, L.tc, L.Lc, 0.5); ctx.fill(); ctx.stroke();
    this.roundRectLocal(-L.Ls, -L.ts / 2, L.Ls, L.ts, 0.5); ctx.fill(); ctx.stroke();
    // highlight along the crossbar
    ctx.fillStyle = 'rgba(255,240,210,0.30)';
    this.roundRectLocal(-L.tc / 2 + 0.15, -L.Lc / 2 + 0.3, 0.4, L.Lc - 0.6, 0.2); ctx.fill();
    // centre boss / pivot hint
    ctx.fillStyle = 'rgba(90,50,10,0.55)';
    ctx.beginPath(); ctx.arc(0, 0, 0.55, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // grip dots (where ants are attached) drawn in world space
    ctx.fillStyle = 'rgba(20,14,4,0.55)';
    const { c, ss } = { c: Math.cos(a), ss: Math.sin(a) };
    for (const ant of w.ants) {
      if (ant.state !== 'pull') continue;
      const gp = w.toWorld(ant.grip, c, ss);
      const [gx, gy] = this.px(gp.x, gp.y);
      ctx.beginPath(); ctx.arc(gx, gy, Math.max(1.3, 0.18 * s), 0, Math.PI * 2); ctx.fill();
    }
  }
  roundRectLocal(x, y, w, h, r) {
    const c = this.ctx; r = Math.max(0.05, Math.min(r, w / 2, h / 2));
    c.beginPath();
    c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r); c.closePath();
  }

  drawAnts() {
    const ctx = this.ctx, w = this.world, s = this.view.scale;
    const bodyL = Math.max(3.2, 1.35 * s), bodyW = Math.max(1.8, 0.72 * s);
    // intention arrows first (behind ants)
    if (this.debug) {
      ctx.lineWidth = 1.2;
      for (const ant of w.ants) {
        const [ax, ay] = this.px(ant.p.x, ant.p.y);
        let col;
        if (ant.state === 'pull') col = ant.frust > 0.55 ? 'rgba(232,116,106,0.9)' : 'rgba(127,224,160,0.75)';
        else col = 'rgba(121,169,214,0.55)';
        const d = ant.want, L = (ant.state === 'pull' ? 2.3 : 1.8) * s;
        const ex = ax + d.x * L, ey = ay + d.y * L;
        ctx.strokeStyle = col;
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ex, ey); ctx.stroke();
        // arrowhead
        const ah = 0.5 * s;
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - d.x * ah - d.y * ah * 0.6, ey - d.y * ah + d.x * ah * 0.6);
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - d.x * ah + d.y * ah * 0.6, ey - d.y * ah - d.x * ah * 0.6);
        ctx.stroke();
      }
    }
    for (const ant of w.ants) {
      const [ax, ay] = this.px(ant.p.x, ant.p.y);
      const d = ant.want;
      let col, glow = 0;
      if (ant.state === 'pull') {
        if (ant.frust > 0.55) { col = '#e8746a'; glow = 6; }
        else { col = '#7fe0a0'; glow = 5; }
      } else col = '#79a9d6';
      const ang = Math.atan2(d.y, d.x);
      ctx.save(); ctx.translate(ax, ay); ctx.rotate(ang);
      if (glow) { ctx.shadowColor = col; ctx.shadowBlur = glow; }
      // abdomen
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.ellipse(-bodyL * 0.22, 0, bodyL * 0.5, bodyW * 0.5, 0, 0, Math.PI * 2); ctx.fill();
      // thorax + head
      ctx.beginPath(); ctx.ellipse(bodyL * 0.16, 0, bodyL * 0.24, bodyW * 0.42, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(bodyL * 0.42, 0, bodyW * 0.32, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      // legs / antennae
      ctx.strokeStyle = col; ctx.lineWidth = Math.max(0.7, 0.09 * s); ctx.globalAlpha = 0.8;
      for (const sg of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(0, sg * bodyW * 0.2); ctx.lineTo(-bodyL * 0.1, sg * bodyW * 0.85); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(bodyL * 0.1, sg * bodyW * 0.2); ctx.lineTo(bodyL * 0.25, sg * bodyW * 0.8); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(bodyL * 0.48, sg * bodyW * 0.12); ctx.lineTo(bodyL * 0.68, sg * bodyW * 0.4); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    }
  }

  drawLabels() {
    const ctx = this.ctx;
    ctx.font = '700 11px ui-monospace, monospace';
    ctx.textAlign = 'center';
    for (let k = 0; k < 2; k++) {
      const [wx] = this.px(GEO.wallX[k], 0);
      const [, ty] = this.px(0, 7);
      ctx.fillStyle = this.world.cleared[k] ? 'rgba(127,224,160,0.9)' : 'rgba(160,185,210,0.65)';
      ctx.fillText('SLIT ' + (k + 1) + (this.world.cleared[k] ? '  ✓' : ''), wx, ty);
    }
    // scent direction arrow along the bottom
    const [bx, by] = this.px(20, GEO.H - 6);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(242,160,61,0.5)';
    ctx.font = '10px ui-monospace, monospace';
    ctx.fillText('scent gradient  →  toward nest', bx, by);
  }
}

new App();
