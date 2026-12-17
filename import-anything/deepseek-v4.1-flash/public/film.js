const wait = (ms) => new Promise((r) => setTimeout(r, ms));

class FilmSound {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noise = null;
    this.tick = 0;
    this.padTimer = null;
    this.started = false;
  }
  async start() {
    if (this.started) return this;
    this.started = true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return this;
    try {
      this.ctx = new AC({ latencyHint: 'playback' });
      const ctx = this.ctx;
      if (ctx.state === 'suspended') { ctx.resume().catch(() => {}); }
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.knee.value = 16; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.25;
      this.master = ctx.createGain();
      this.master.gain.value = 0.0001;
      this.analyser = ctx.createAnalyser();
      this.analyser.fftSize = 1024;
      this.master.connect(comp); comp.connect(this.analyser); this.analyser.connect(ctx.destination);
      this._levelBuf = new Float32Array(this.analyser.fftSize);
      const now = ctx.currentTime;
      this.master.gain.setValueAtTime(0.0001, now);
      this.master.gain.exponentialRampToValueAtTime(0.82, now + 1.8);
      this.buildNoise();
      this.buildPad();
      this.padTimer = setInterval(() => this.ambientSparkle(), 2850);
      const resume = () => { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); };
      window.addEventListener('pointerdown', resume, { passive: true });
      window.addEventListener('mousedown', resume, { passive: true });
      window.addEventListener('keydown', resume, { passive: true });
      window.addEventListener('focus', resume, { passive: true });
      document.addEventListener('visibilitychange', resume, { passive: true });
      let tries = 0;
      const retry = setInterval(() => {
        if (!this.ctx || this.ctx.state === 'running' || ++tries > 40) { clearInterval(retry); return; }
        resume();
      }, 250);
    } catch (err) {
      console.warn('Film sound unavailable', err);
    }
    return this;
  }
  get ready() { return !!(this.ctx && this.master && this.ctx.state === 'running'); }
  level() {
    if (!this.analyser || !this._levelBuf) return 0;
    try {
      this.analyser.getFloatTimeDomainData(this._levelBuf);
      let sum = 0;
      for (let i = 0; i < this._levelBuf.length; i++) sum += this._levelBuf[i] * this._levelBuf[i];
      return Math.sqrt(sum / this._levelBuf.length);
    } catch { return 0; }
  }
  buildNoise() {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * 1.2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = white * 0.35 + last * 3.2;
    }
    this.noise = buf;
  }
  buildPad() {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const bus = ctx.createGain(); bus.gain.value = 0.062; bus.connect(this.master);
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 560; filter.Q.value = 0.35; filter.connect(bus);
    const notes = [73.42, 110.0, 146.83, 185.0, 220.0, 293.66, 329.63];
    notes.forEach((f, i) => {
      const g = ctx.createGain();
      g.gain.value = [0.6, 0.5, 0.42, 0.32, 0.34, 0.2, 0.14][i] || 0.2;
      g.connect(filter);
      const o1 = ctx.createOscillator(); o1.type = i < 2 ? 'sine' : 'triangle'; o1.frequency.value = f; o1.detune.value = (i % 2 ? -4 : 3);
      const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = f * 2.003; o2.detune.value = i % 2 ? 5 : -3;
      const g2 = ctx.createGain(); g2.gain.value = 0.13; o2.connect(g2); g2.connect(g);
      o1.connect(g); o1.start(now); o2.start(now);
    });
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.055;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 160;
    lfo.connect(lfoGain); lfoGain.connect(filter.frequency); lfo.start(now);
    const lfo2 = ctx.createOscillator(); lfo2.frequency.value = 0.09;
    const lfo2Gain = ctx.createGain(); lfo2Gain.gain.value = 0.018;
    lfo2.connect(lfo2Gain); lfo2Gain.connect(bus.gain); lfo2.start(now);
  }
  voice(freq, { when = 0, dur = 1.2, gain = 0.06, type = 'sine', pan = 0, sweepTo = null, attack = 0.006 } = {}) {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime + when;
    const osc = ctx.createOscillator(); osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (sweepTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, sweepTo), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let out = g;
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); out = p; }
    osc.connect(g); out.connect(this.master);
    osc.start(t); osc.stop(t + dur + 0.08);
  }
  bell(freq, opts = {}) {
    const { when = 0, gain = 0.055, dur = 2.2, pan = 0 } = opts;
    this.voice(freq, { when, dur, gain, type: 'sine', pan, attack: 0.008 });
    this.voice(freq * 2.0, { when, dur: dur * 0.62, gain: gain * 0.3, type: 'sine', pan: pan * 0.8, attack: 0.006 });
    this.voice(freq * 3.01, { when, dur: dur * 0.34, gain: gain * 0.1, type: 'sine', pan: pan * -0.6, attack: 0.005 });
  }
  noiseSweep({ when = 0, dur = 0.4, gain = 0.12, from = 300, to = 1800, q = 0.9, pan = 0 } = {}) {
    if (!this.ready || !this.noise) return;
    const ctx = this.ctx, t = ctx.currentTime + when;
    const src = ctx.createBufferSource(); src.buffer = this.noise; src.loop = true;
    const filt = ctx.createBiquadFilter(); filt.type = 'bandpass'; filt.Q.value = q;
    filt.frequency.setValueAtTime(from, t); filt.frequency.exponentialRampToValueAtTime(Math.max(40, to), t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let out = g;
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); out = p; }
    src.connect(filt); filt.connect(g); out.connect(this.master);
    src.start(t); src.stop(t + dur + 0.05);
  }
  ambientSparkle() {
    if (!this.ready) return;
    const seq = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66, 880.0, 739.99, 659.25, 987.77, 587.33, 1174.66];
    const f = seq[this.tick % seq.length]; this.tick++;
    const pan = ((this.tick * 37) % 100) / 100 * 1.3 - 0.65;
    this.bell(f, { gain: 0.018 + (this.tick % 3) * 0.004, dur: 2.6, pan });
    if (this.tick % 3 === 0) this.bell(f * 1.4983, { when: 0.42, gain: 0.011, dur: 2.2, pan: -pan });
  }
  hello() {
    const notes = [587.33, 739.99, 880.0, 1174.66];
    notes.forEach((f, i) => this.bell(f, { when: 0.1 + i * 0.12, gain: 0.05, dur: 2.4, pan: 0.25 - i * 0.12 }));
  }
  parse() {
    const notes = [587.33, 739.99, 880.0, 987.77, 1174.66];
    notes.forEach((f, i) => this.bell(f, { when: i * 0.085, gain: 0.06, dur: 2.0, pan: -0.3 + i * 0.15 }));
    this.bell(293.66, { gain: 0.05, dur: 2.6, pan: 0 });
  }
  hoverTick() { this.voice(1480, { dur: 0.06, gain: 0.014, type: 'sine', pan: 0.1 }); }
  click() {
    this.voice(680, { dur: 0.09, gain: 0.075, type: 'sine', sweepTo: 420, attack: 0.004 });
    this.voice(1360, { dur: 0.045, gain: 0.025, type: 'sine', attack: 0.003 });
  }
  drop() {
    this.noiseSweep({ dur: 0.42, gain: 0.1, from: 320, to: 2200, q: 0.8 });
    this.voice(128, { dur: 0.26, gain: 0.15, type: 'sine', sweepTo: 62, attack: 0.005 });
    this.voice(96, { dur: 0.5, gain: 0.1, type: 'sine', sweepTo: 70, attack: 0.005 });
  }
  key() {
    const base = 1050 + ((this.tick * 53) % 380);
    this.voice(base, { dur: 0.032, gain: 0.018, type: 'sine', attack: 0.002 });
  }
  error() {
    this.voice(196, { dur: 0.22, gain: 0.075, type: 'triangle', sweepTo: 150, attack: 0.008 });
    this.voice(147, { when: 0.09, dur: 0.24, gain: 0.06, type: 'triangle', sweepTo: 120, attack: 0.008 });
    this.noiseSweep({ dur: 0.16, gain: 0.02, from: 500, to: 220, q: 2 });
  }
  resolved(n = 0) {
    const seq = [659.25, 880.0, 739.99, 987.77, 880.0, 1174.66];
    const f = seq[n % seq.length];
    this.bell(f, { gain: 0.05, dur: 1.25, pan: 0.18 });
    this.bell(f * 1.5, { when: 0.075, gain: 0.032, dur: 1.2, pan: -0.15 });
  }
  allClear() {
    const notes = [587.33, 739.99, 880.0, 987.77, 1174.66, 1479.98];
    notes.forEach((f, i) => this.bell(f, { when: i * 0.095, gain: 0.055, dur: 2.6, pan: -0.35 + i * 0.14 }));
    this.bell(293.66, { gain: 0.06, dur: 3.0 });
    this.bell(369.99, { when: 0.12, gain: 0.045, dur: 3.0 });
  }
  commit() {
    this.noiseSweep({ dur: 0.75, gain: 0.075, from: 240, to: 2600, q: 1.1 });
    const notes = [293.66, 369.99, 440.0, 587.33, 739.99, 880.0, 1174.66];
    notes.forEach((f, i) => this.bell(f, { when: 0.18 + i * 0.055, gain: 0.048, dur: 3.2, pan: -0.45 + i * 0.14 }));
    this.voice(110, { when: 0.08, dur: 1.25, gain: 0.14, type: 'sine', sweepTo: 92, attack: 0.02 });
    this.voice(146.83, { when: 0.1, dur: 1.6, gain: 0.08, type: 'sine', attack: 0.05 });
  }
  undo() {
    this.noiseSweep({ dur: 0.6, gain: 0.06, from: 1400, to: 240, q: 0.9 });
    const notes = [880.0, 739.99, 587.33, 440.0];
    notes.forEach((f, i) => this.bell(f, { when: i * 0.08, gain: 0.05, dur: 1.8, pan: 0.3 - i * 0.15 }));
    this.voice(196, { when: 0.06, dur: 0.9, gain: 0.085, type: 'sine', sweepTo: 146.83, attack: 0.02 });
  }
  finale() {
    const notes = [293.66, 440.0, 587.33, 739.99, 880.0, 1174.66];
    notes.forEach((f, i) => this.bell(f, { when: i * 0.11, gain: 0.045, dur: 4.2, pan: -0.4 + i * 0.16 }));
    this.voice(73.42, { dur: 4.8, gain: 0.12, type: 'sine', attack: 0.8 });
    this.voice(110.0, { when: 0.1, dur: 4.6, gain: 0.07, type: 'sine', attack: 0.9 });
    this.voice(185.0, { when: 0.3, dur: 4.4, gain: 0.045, type: 'triangle', attack: 1.0 });
  }
  fadeOut(seconds = 4) {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    try {
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), t);
      this.master.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    } catch {}
    if (this.padTimer) { clearInterval(this.padTimer); this.padTimer = null; }
  }
}

export async function startFilm() {
  if (!window.Foxglove) return;
  const Fox = window.Foxglove;
  const page = window;
  if (!Fox.FILM) return;
  const q = (s) => document.querySelector(s);
  const app = q('.app');
  const cursorEl = q('#filmCursor');
  const ghostEl = q('#filmGhost');
  const sound = new FilmSound();
  const t0 = performance.now() + 120;
  const at = async (ms) => { const d = t0 + ms - performance.now(); if (d > 0) await wait(d); };
  const marks = [];
  const mark = (name) => { marks.push([name, Math.round(performance.now() - t0)]); console.log('[film]', name, Math.round(performance.now() - t0)); };

  window.__film = { t0, marks, sound, Fox };
  window.__dbg = { clicks: [], keys: [] };
  app.classList.add('film-camera');
  let camScale = 1;
  let cx = 1760, cy = 905;
  let ghostVisible = false;

  function placeCursor(x, y) {
    cx = x; cy = y;
    cursorEl.style.left = `${x}px`;
    cursorEl.style.top = `${y}px`;
  }
  function setGhostAt(x, y) {
    ghostEl.style.left = `${Math.round(x - 152)}px`;
    ghostEl.style.top = `${Math.round(y - 30)}px`;
  }
  async function showGhost() {
    ghostEl.innerHTML = `<span class="ghost-ico">${Fox.icon('file')}</span><div class="ghost-meta"><span>saltbox-accounts-export.csv</span><span class="ghost-sub">275 rows · CSV export</span></div>`;
    ghostEl.style.opacity = '0';
    ghostEl.hidden = false;
    setGhostAt(cx, cy);
    await wait(30);
    ghostEl.style.opacity = '1';
    ghostVisible = true;
  }
  async function hideGhost() {
    ghostEl.style.opacity = '0';
    ghostVisible = false;
    setTimeout(() => { if (!ghostVisible) ghostEl.hidden = true; }, 260);
  }
  async function moveCursor(tx, ty, dur = 700, opts = {}) {
    const sx = cx, sy = cy;
    const dx = tx - sx, dy = ty - sy;
    const dist = Math.hypot(dx, dy);
    if (dist < 2) { placeCursor(tx, ty); return; }
    const arc = opts.arc != null ? opts.arc : (opts.arc === 0 ? 0 : Math.sign(dx || 1) * Math.min(0.14, dist / 4200));
    const cpx = (sx + tx) / 2 + (dy ? -dy * arc : 0);
    const cpy = (sy + ty) / 2 + (dx ? dx * arc : 0) - Math.min(36, dist * 0.045);
    await new Promise((resolve) => {
      const startT = performance.now();
      const tick = () => {
        const p = Math.min(1, (performance.now() - startT) / dur);
        const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        const u = 1 - e;
        const x = u * u * sx + 2 * u * e * cpx + e * e * tx;
        const y = u * u * sy + 2 * u * e * cpy + e * e * ty;
        placeCursor(x, y);
        if (ghostVisible) setGhostAt(x, y);
        if (p < 1) requestAnimationFrame(tick); else resolve();
      };
      requestAnimationFrame(tick);
    });
  }
  async function clickAt(x, y, { moveDur = 260, pre = 40, hold = 45, sound: snd = 'click', arc = 0, noClick = false } = {}) {
    if (Math.hypot(cx - x, cy - y) > 3) await moveCursor(x, y, moveDur, { arc });
    await wait(pre);
    cursorEl.classList.add('down');
    if (snd === 'click') sound.click(); else if (snd === 'key') sound.key();
    await wait(hold);
    if (!noClick) {
      const raw = document.elementFromPoint(x, y);
      const target = raw && (raw.closest('button, input, a, select, textarea, [role="button"]') || raw);
      const clickInfo = target && (target.id || target.className || target.tagName);
      console.log('[film] click', Math.round(performance.now() - t0), clickInfo);
      window.__dbg.clicks.push({ t: Math.round(performance.now() - t0), x: Math.round(x), y: Math.round(y), target: clickInfo || 'none' });
      if (window.__dbg.clicks.length > 12) window.__dbg.clicks.shift();
      if (target) {
        if (target.matches('input, textarea')) target.focus({ preventScroll: true });
        target.click();
      }
    }
    await wait(20);
    cursorEl.classList.remove('down');
    await wait(45);
  }
  async function boxOf(selector) {
    const el = q(selector);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height, cx: r.x + r.width / 2, cy: r.y + r.height / 2 };
  }
  async function clickSelector(selector, opts = {}) {
    const b = await boxOf(selector);
    if (!b) { console.warn('[film] missing selector', selector); return false; }
    const fx = opts.fx != null ? opts.fx : 0.5;
    const fy = opts.fy != null ? opts.fy : 0.5;
    await clickAt(b.x + b.w * fx, b.y + b.h * fy, opts);
    return true;
  }
  async function typeText(text, speed = 30) {
    let ok = 0;
    const start = Math.round(performance.now() - t0);
    for (let i = 0; i < text.length; i++) {
      const typed = await window.__typeKey(text[i]);
      if (typed !== false) ok++;
      sound.key();
      const jitter = ((i * 17) % 9) - 4;
      await wait(Math.max(5, speed + jitter));
    }
    const ae = document.activeElement;
    window.__dbg.keys.push({ t: start, want: text.length, typed: ok, active: ae ? (ae.id || ae.className || ae.tagName) : 'none' });
    if (window.__dbg.keys.length > 8) window.__dbg.keys.shift();
  }
  async function ensureRowVisible(line) {
    const moved = await window.__ensureRow(line, camScale);
    if (moved) await wait(260);
  }
  async function settleCamera(scale, dur) {
    // Wait for a painted frame, then for the animated matrix to actually reach
    // the target. A stalled frame can otherwise leave clicks aimed at the
    // pre-zoom geometry even though the timeout has already elapsed.
    await new Promise((resolve) => requestAnimationFrame(() => resolve()));
    await wait(dur + 90);
    const start = performance.now();
    while (performance.now() - start < 1000) {
      const tr = getComputedStyle(app).transform;
      let a = 1;
      try { if (tr && tr !== 'none') a = new DOMMatrixReadOnly(tr).a; } catch {}
      if (Math.abs(a - scale) < 0.0008) break;
      await wait(45);
    }
  }
  async function cameraBR(scale, dur = 1300) {
    const W = window.innerWidth, H = window.innerHeight;
    const tx = -W * (scale - 1), ty = -H * (scale - 1);
    app.style.transition = `transform ${dur}ms cubic-bezier(.22,.8,.2,1)`;
    app.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
    camScale = scale;
    await settleCamera(scale, dur);
  }
  async function cameraCenter(scale, dur = 1250) {
    const W = window.innerWidth, H = window.innerHeight;
    const tx = (W - W * scale) / 2, ty = (H - H * scale) / 2;
    app.style.transition = `transform ${dur}ms cubic-bezier(.22,.8,.2,1)`;
    app.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
    camScale = scale;
    await settleCamera(scale, dur);
  }
  async function enterAndFix(line, value, { speed = 14, pauseBefore = 130 } = {}) {
    const inputSel = `.wait-row[data-line="${line}"] .fix-input`;
    const btnSel = `.wait-row[data-line="${line}"] .btn-fix`;
    await clickSelector(inputSel, { moveDur: 240, fx: 0.4, fy: 0.5, pre: 40, hold: 45 });
    await wait(60);
    if (document.activeElement !== q(inputSel)) {
      // One more attempt if the first click landed on a neighbouring node.
      await clickSelector(inputSel, { moveDur: 120, fx: 0.4, fy: 0.5, pre: 40, hold: 45 });
      await wait(60);
    }
    await typeText(value, speed);
    await wait(pauseBefore);
    await clickSelector(btnSel, { moveDur: 150, pre: 40, hold: 40 });
  }
  async function pickFix(line, value, { speed = 14, resolvedIdx = 0, pauseAfter = 340, invalid = null } = {}) {
    const btnSel = `.wait-row[data-line="${line}"] .btn-fix`;
    const inputSel = `.wait-row[data-line="${line}"] .fix-input`;
    await ensureRowVisible(line);
    if (invalid) {
      await clickSelector(inputSel, { moveDur: 240, fx: 0.4, fy: 0.5, pre: 40, hold: 45 });
      await wait(60);
      await typeText(invalid, 15);
      await wait(150);
      await clickSelector(btnSel, { moveDur: 150, pre: 40, hold: 40 });
      sound.error();
      await wait(880);
      // The row stayed put and was redrawn with an empty box: now enter the real value
    }
    await enterAndFix(line, value, { speed, pauseBefore: invalid ? 130 : 130 });
    const waitGone = async (ms) => {
      const start = performance.now();
      while (performance.now() - start < ms) {
        if (await window.__rowGone(line)) return true;
        await wait(45);
      }
      return await window.__rowGone(line);
    };
    await wait(540);
    let gone = await waitGone(300);
    if (!gone) {
      // If the save is still in flight, let it finish before deciding to retype.
      let waited = 0;
      while (Fox.state.pending && waited < 2600) {
        await wait(60);
        waited += 60;
        if (await window.__rowGone(line)) { gone = true; break; }
      }
      if (!gone) gone = await waitGone(750);
    }
    if (!gone) {
      // Defensive retry: make sure the row is in view, empty, and gets the right value.
      const iq = q(inputSel), bq = q(btnSel);
      console.log('[film] retry row', line, 'input=' + JSON.stringify(iq && iq.value), 'btn=' + JSON.stringify(bq && bq.textContent), 'pending=' + Fox.state.pending, 'keys=' + JSON.stringify(window.__dbg.keys.slice(-3)), 'clicks=' + JSON.stringify(window.__dbg.clicks.slice(-4)));
      await ensureRowVisible(line);
      if (await window.__rowGone(line)) gone = true;
    }
    if (!gone) {
      await clickSelector(inputSel, { moveDur: 200, fx: 0.4, fy: 0.5, pre: 40, hold: 45 });
      await wait(50);
      window.__clearActive();
      await typeText(value, speed);
      await wait(130);
      await clickSelector(btnSel, { moveDur: 150, pre: 40, hold: 40 });
      gone = await waitGone(1900);
    }
    sound.resolved(resolvedIdx);
    await wait(pauseAfter);
    return gone;
  }

  // In-page interaction bridges: everything the cursor touches is the real app.
  window.__dropRect = () => { const r = q('#dropZone').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; };
  window.__demoPromise = fetch('/demo/saltbox-accounts-export.csv').then((r) => r.text()).catch(() => null);
  window.__dispatchDrop = async () => {
    try {
      const text = await window.__demoPromise;
      if (!text) return false;
      const file = new File([text], 'saltbox-accounts-export.csv', { type: 'text/csv' });
      const dt = new DataTransfer();
      dt.items.add(file);
      const mk = (type) => new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt });
      window.dispatchEvent(mk('dragenter'));
      window.dispatchEvent(mk('dragover'));
      await wait(30);
      window.dispatchEvent(mk('drop'));
      return true;
    } catch (err) {
      console.warn('[film] synthetic drop failed', err);
      return false;
    }
  };
  window.__filmFallbackImport = async () => {
    const text = await window.__demoPromise;
    return Fox.importFile(new File([text], 'saltbox-accounts-export.csv', { type: 'text/csv' }));
  };
  window.__waitFor = (sel, timeout = 6000) => new Promise((resolve) => {
    const start = performance.now();
    const tick = () => {
      if (q(sel)) return resolve(true);
      if (performance.now() - start > timeout) return resolve(false);
      setTimeout(tick, 70);
    };
    tick();
  });
  window.__ensureRow = (line, scale) => {
    const row = q(`.wait-row[data-line="${line}"]`);
    const body = q('#waitingBody');
    if (!row || !body) return false;
    const r = row.getBoundingClientRect();
    const b = body.getBoundingClientRect();
    const pad = 26 * scale;
    if (r.bottom > b.bottom - pad) {
      body.scrollTop = body.scrollTop + (r.bottom - (b.bottom - pad)) / scale + 12;
      return true;
    }
    if (r.top < b.top + pad && body.scrollTop > 0) {
      body.scrollTop = body.scrollTop + (r.top - (b.top + pad)) / scale - 12;
      return true;
    }
    return false;
  };
  window.__rowGone = (line) => !q(`.wait-row[data-line="${line}"]`);
  window.__clearActive = () => {
    const el = document.activeElement;
    if (!el || !(el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(el, '');
    el.dispatchEvent(new Event('input', { bubbles: true }));
  };
  window.__scrollBook = (top) => { const el = q('#bookScroll'); if (el) el.scrollTo({ top, behavior: 'smooth' }); };
  window.__selectAllAndClear = () => {
    const el = q('#bookSearch');
    if (!el) return;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(el, '');
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.focus({ preventScroll: true });
  };
  window.__typeKey = async (ch) => {
    const el = document.activeElement;
    if (!el || !(el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return false;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(el, el.value + ch);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  };

  try {
    cursorEl.hidden = false;
    placeCursor(1760, 905);
    cursorEl.style.opacity = '0';
    await at(0);
    sound.start();
    // Audio start triggers on first frame; timeline continues even if the browser blocks sound.
    await wait(120);
    sound.hello();
    cursorEl.style.opacity = '1';
    mark('start');

    /* ---------- 1. Home: drag the Saltbox export onto the drop card ---------- */
    await moveCursor(1556, 782, 1250, { arc: 0.1 });
    await at(1650);
    await showGhost();
    sound.hoverTick();
    await at(1900);
    const dropRect = await window.__dropRect();
    const dropX = dropRect.x + dropRect.w * 0.44;
    const dropY = dropRect.y + dropRect.h * 0.43;
    // drag along, turning the drop card into its drag-over state halfway there
    const dragPromise = moveCursor(dropX, dropY - 30, 1520, { arc: -0.08 });
    await at(2700);
    q('#dropZone')?.classList.add('drag-over');
    ghostEl.style.transform = 'rotate(-1deg) scale(1.025)';
    await dragPromise;
    await at(3460);
    ghostEl.style.transform = 'rotate(2deg) scale(.97)';
    q('#dropZone')?.classList.remove('drag-over');
    sound.drop();
    hideGhost();
    // Real DragEvent with a real File goes through the app's own drop handler.
    const dropped = await window.__dispatchDrop();
    mark('drop:' + dropped);
    if (!dropped) {
      // Extremely defensive fallback: still exercise the app's import workflow.
      await window.__filmFallbackImport();
    }
    await at(3850);
    await moveCursor(1570, 800, 1000, { arc: -0.06 });
    await window.__waitFor('.review-head', 7000);
    mark('review-visible');

    /* ---------- 2. Review: the whole file, read automatically ---------- */
    cursorEl.style.opacity = '1';
    sound.parse();
    await wait(260);
    // cursor visits the summary equation, then the columns that were worked out automatically
    await moveCursor(360, 204, 780, { arc: 0.08 });
    await wait(330);
    await moveCursor(1228, 386, 620, { arc: 0.06 });
    sound.hoverTick();
    await wait(180);
    await moveCursor(1618, 386, 640, { arc: -0.05 });
    sound.hoverTick();
    await wait(380);
    await moveCursor(1490, 520, 600, { arc: 0.06 });
    await wait(280);
    // full-bleed close-up on the waiting rows
    await cameraBR(1.12, 1100);
    mark('zoomed');

    /* ---------- 3. Six waiting rows, fixed one at a time ---------- */
    await pickFix(18, 'nathansantoro@shoreline.example', { speed: 15, resolvedIdx: 0, pauseAfter: 340 });
    mark('fix18');
    await pickFix(57, 'wanda.merriweather81@lakemail.example', { speed: 15, resolvedIdx: 1, pauseAfter: 350 });
    mark('fix57');
    // Date: first show an impossible day being refused, then enter the real date
    await pickFix(15, '28/02/2020', { speed: 17, resolvedIdx: 2, pauseAfter: 360, invalid: '31/02/2020' });
    mark('fix15');
    await pickFix(91, '30/09/2023', { speed: 17, resolvedIdx: 3, pauseAfter: 340 });
    mark('fix91');
    await pickFix(94, '28/02/2020', { speed: 17, resolvedIdx: 4, pauseAfter: 340 });
    mark('fix94');
    await pickFix(129, '28/02/2022', { speed: 17, resolvedIdx: 5, pauseAfter: 340 });
    mark('fix129');
    await wait(420);
    sound.allClear();
    // hold on the all-clear, 275-of-275 state
    await wait(1500);
    await cameraBR(1, 1100);
    mark('unzoomed');
    await moveCursor(1500, 190, 320, { arc: 0.04 });
    await clickSelector('#commitBtn', { moveDur: 380, pre: 550 });
    mark('commit-click');
    await window.__waitFor('#receiptBanner', 6000);

    /* ---------- 4. The book: receipt, search, browse, undo ---------- */
    sound.commit();
    mark('book-visible');
    await wait(800);
    await moveCursor(1460, 212, 760, { arc: 0.06 });
    await wait(650);
    // search the book for "zo" — accents and all
    await clickSelector('#bookSearch', { moveDur: 700, fx: 0.45, fy: 0.5, pre: 90 });
    await wait(130);
    await typeText('zo', 170);
    await wait(1550);
    window.__selectAllAndClear();
    await wait(650);
    // move over the table, browse down the book, then back to the top
    await moveCursor(760, 720, 500, { arc: 0.05 });
    await wait(150);
    window.__scrollBook(560);
    await wait(1450);
    window.__scrollBook(0);
    await wait(920);
    // gentle centred close-up on the book and its receipt while moving to Undo
    await cameraCenter(1.03, 1100);
    mark('book-zoomed');
    await moveCursor(980, 215, 650, { arc: 0.05 });
    await wait(750);
    const undoBox = await boxOf('#receiptUndoBtn');
    if (undoBox) await moveCursor(undoBox.cx - 26, undoBox.cy + 2, 680, { arc: 0.05 });
    await wait(1320);
    if (undoBox) await clickAt(undoBox.cx - 26, undoBox.cy + 2, { pre: 280 });
    else await clickSelector('#receiptUndoBtn', { moveDur: 260, pre: 200 });
    mark('undo-click');
    sound.undo();
    let undoneOk = await window.__waitFor('.undo-banner', 2500);
    if (!undoneOk) {
      console.log('[film] undo retry');
      await clickSelector('#receiptUndoBtn', { moveDur: 200, pre: 100, hold: 50 });
      undoneOk = await window.__waitFor('.undo-banner', 2500);
    }
    mark('undone:' + undoneOk);
    // zoom back out as the empty, restored book settles
    const unzoom2 = cameraCenter(1, 1100);
    await wait(650);
    sound.finale();
    await moveCursor(1540, 850, 1500, { arc: -0.08 });
    await unzoom2.catch(() => {});
    mark('finale');
    // quiet final hold; music fades under the restored, empty book
    const leftMs = t0 + 60000 - performance.now();
    if (leftMs > 6500) {
      await at(56000);
      sound.fadeOut(3.9);
    } else {
      sound.fadeOut(Math.max(1.6, leftMs / 1000 - 0.25));
    }
    await at(59900);
    mark('end');
  } catch (err) {
    console.error('[film] failed', err);
    try { ghostEl.hidden = true; cursorEl.style.opacity = '1'; } catch {}
  }
}
