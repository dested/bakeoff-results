// LAST REEF — procedural audio: every sound and the music are synthesized with WebAudio. No files.
// Sfx.unlock() must be called from a user gesture (main.js also retries it every 500 ms in film mode).

const A = (x) => Math.pow(2, (x - 69) / 12) * 440; // midi -> Hz
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.vol = 0.85;
    this.analyser = null;
    this.intensity = 0.15;   // smoothed
    this.target = 0.15;
    this.boss = false;
    this.paused = false;
    this.voices = [];
    this.last = {};
    this.combo = 0; this.comboT = 0;
    this.step = 0; this.nextT = 0; this.timer = null;
    this.started = false;
    this.wave = 0;
  }

  // ---------------------------------------------------------------- setup
  unlock() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC({ latencyHint: 'interactive' });
        this._build();
      }
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
      if (this.ctx.state === 'running' && !this.started) this._startMusic();
    } catch (e) { /* audio is optional */ }
  }

  _build() {
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : this.vol;
    this.comp = c.createDynamicsCompressor();
    this.comp.threshold.value = -14; this.comp.knee.value = 18; this.comp.ratio.value = 5; this.comp.attack.value = 0.004; this.comp.release.value = 0.2;
    this.analyser = c.createAnalyser(); this.analyser.fftSize = 256;
    this.makeup = c.createGain(); this.makeup.gain.value = 3.2;
    this.lim = c.createDynamicsCompressor();
    this.lim.threshold.value = -5; this.lim.knee.value = 0; this.lim.ratio.value = 20; this.lim.attack.value = 0.002; this.lim.release.value = 0.12;
    this.master.connect(this.comp); this.comp.connect(this.makeup); this.makeup.connect(this.lim); this.lim.connect(c.destination); this.master.connect(this.analyser);
    // buses
    this.sfxBus = c.createGain(); this.sfxBus.gain.value = 0.9; this.sfxBus.connect(this.master);
    this.musicBus = c.createGain(); this.musicBus.gain.value = 0.7; this.musicBus.connect(this.master);
    // reverb (generated impulse)
    const len = Math.floor(c.sampleRate * 2.4), ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch); let lp = 0;
      for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; lp += (w - lp) * 0.35; d[i] = lp * Math.pow(1 - i / len, 2.6); }
    }
    this.verb = c.createConvolver(); this.verb.buffer = ir;
    this.verbSend = c.createGain(); this.verbSend.gain.value = 0.5;
    this.verbOut = c.createGain(); this.verbOut.gain.value = 0.55;
    this.verbSend.connect(this.verb); this.verb.connect(this.verbOut); this.verbOut.connect(this.master);
    this.sfxBus.connect(this.verbSend);
    this.musicSend = c.createGain(); this.musicSend.gain.value = 0.6; this.musicBus.connect(this.musicSend); this.musicSend.connect(this.verb);
    // noise buffer
    const nl = c.sampleRate * 2, nb = c.createBuffer(1, nl, c.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nl; i++) nd[i] = Math.random() * 2 - 1;
    this.noiseBuf = nb;
  }

  setMuted(m) { this.muted = !!m; if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : this.vol, this.ctx.currentTime, 0.05); }
  setVolume(v) { this.vol = clamp(v, 0, 1); if (this.master && !this.muted) this.master.gain.setTargetAtTime(this.vol, this.ctx.currentTime, 0.05); }

  // ---------------------------------------------------------------- primitives
  get ok() { return this.ctx && this.ctx.state === 'running' && !this.muted; }

  _voiceOk(max = 28) {
    const t = this.ctx.currentTime;
    this.voices = this.voices.filter((e) => e > t);
    return this.voices.length < max;
  }
  _reg(end) { this.voices.push(end); }
  _gate(kind, minGap) {
    const t = this.ctx.currentTime;
    if (t - (this.last[kind] || -9) < minGap) return false;
    this.last[kind] = t; return true;
  }
  _pan(x) {
    const c = this.ctx;
    if (!c.createStereoPanner) return null;
    const p = c.createStereoPanner(); p.pan.value = clamp((x / 1600 * 2 - 1) * 0.6, -0.8, 0.8); return p;
  }
  _out(node, x, dest, wet = 1) {
    const p = x === undefined ? null : this._pan(x);
    const d = dest || this.sfxBus;
    if (p) { node.connect(p); p.connect(d); } else node.connect(d);
  }

  // oscillator with ADSR-ish envelope; f1 = end freq (glide)
  tone(type, f0, t, dur, vol, o = {}) {
    const c = this.ctx;
    const osc = c.createOscillator(), g = c.createGain();
    osc.type = type; osc.frequency.setValueAtTime(f0, t);
    if (o.f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t + dur * (o.glide || 1));
    if (o.detune) osc.detune.value = o.detune;
    const a = o.a ?? 0.003, rel = o.r ?? Math.max(0.02, dur * 0.6);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + rel);
    let node = g;
    osc.connect(g);
    if (o.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; g.connect(f); node = f; }
    if (o.vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = o.vib[0]; lg.gain.value = o.vib[1]; l.connect(lg); lg.connect(osc.frequency); l.start(t); l.stop(t + dur + rel + 0.05); }
    this._out(node, o.x, o.dest);
    osc.start(t); osc.stop(t + dur + rel + 0.05);
    this._reg(t + dur + rel);
    return osc;
  }
  noise(t, dur, vol, o = {}) {
    const c = this.ctx;
    const src = c.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const f = c.createBiquadFilter(); f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.f0 || 1000, t);
    if (o.f1) f.frequency.exponentialRampToValueAtTime(Math.max(30, o.f1), t + dur);
    f.Q.value = o.q ?? 1;
    const g = c.createGain();
    const a = o.a ?? 0.004, rel = o.r ?? Math.max(0.02, dur * 0.5);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + rel);
    src.connect(f); f.connect(g);
    this._out(g, o.x, o.dest);
    src.start(t, Math.random() * 1.5); src.stop(t + dur + rel + 0.05);
    this._reg(t + dur + rel);
  }

  // ---------------------------------------------------------------- sound effects
  sShot(type, x, boom, crit) {
    const t = this.ctx.currentTime, p = 0.92 + Math.random() * 0.16;
    switch (type) {
      case 'shrimp':
        this.tone('square', 2100 * p, t, 0.035, 0.05, { f1: 900 * p, x, lp: 5000 });
        this.noise(t, 0.02, 0.05, { type: 'highpass', f0: 5000, x });
        if (boom) { this.tone('sine', 150, t, 0.25, 0.22, { f1: 40, x }); this.noise(t, 0.2, 0.12, { type: 'lowpass', f0: 1800, f1: 200, x }); }
        if (crit) this.tone('triangle', 2600 * p, t + 0.02, 0.08, 0.05, { x });
        break;
      case 'urchin':
        for (let i = 0; i < 3; i++) this.noise(t + i * 0.022, 0.012, 0.035, { type: 'bandpass', f0: 3200 * p, q: 3, x });
        break;
      case 'cone':
        this.tone('sine', 190 * p, t, 0.22, 0.28, { f1: 55, x });
        this.tone('sine', 1500 * p, t, 0.12, 0.07, { f1: 500, x });
        this.noise(t, 0.12, 0.06, { type: 'bandpass', f0: 2400, f1: 600, q: 2, x });
        break;
      case 'archer':
        this.noise(t, 0.08, 0.08, { type: 'bandpass', f0: 1200 * p, f1: 3400, q: 2, x });
        this.tone('sine', 760 * p, t, 0.05, 0.035, { f1: 1500, x });
        break;
    }
  }
  sZap(n, x) {
    const t = this.ctx.currentTime, v = clamp(0.07 + n * 0.012, 0.07, 0.16), p = 0.9 + Math.random() * 0.2;
    const o = this.tone('sawtooth', 240 * p, t, 0.16, v, { f1: 90, x, lp: 3500 });
    this.noise(t, 0.14, v * 0.8, { type: 'highpass', f0: 2500, f1: 7000, x });
    for (let i = 1; i < Math.min(n, 5); i++) this.tone('square', (900 + i * 260) * p, t + i * 0.025, 0.03, 0.035, { f1: 400, x });
  }
  sBoom(r, x, clam) {
    const t = this.ctx.currentTime, s = clamp(r / 100, 0.4, 1.6);
    this.tone('sine', 120 * (clam ? 1.3 : 1), t, 0.28 * s, 0.34 * Math.min(1, s), { f1: 36, x });
    this.noise(t, 0.3 * s, 0.2 * Math.min(1, s), { type: 'lowpass', f0: 2200, f1: 160, x });
  }
  sKill(boss, x, bounty) {
    const t = this.ctx.currentTime;
    if (boss) {
      this.tone('sine', 110, t, 0.9, 0.5, { f1: 30, x: 800 });
      this.noise(t, 1.0, 0.35, { type: 'lowpass', f0: 3000, f1: 100, x: 800 });
      for (let i = 0; i < 5; i++) this.tone('triangle', A(60 + [0, 4, 7, 12, 16][i]), t + 0.12 + i * 0.07, 0.5, 0.09, { x: 800 });
      return;
    }
    const now = t;
    if (now - this.comboT > 0.45) this.combo = 0;
    this.comboT = now; this.combo = Math.min(this.combo + 1, 12);
    const f = (520 + Math.random() * 120) * Math.pow(1.045, this.combo);
    this.tone('sine', f, t, 0.05, 0.12, { f1: f * 2.1, x });
    if (bounty >= 14) this.tone('triangle', f * 2, t + 0.02, 0.09, 0.05, { x });
  }
  sLeak(cost, x) {
    const t = this.ctx.currentTime, big = cost >= 3;
    this.tone('sine', 85, t, 0.5, 0.55, { f1: 40, x });
    this.tone('sawtooth', 620, t, 0.45, 0.12, { f1: 190, x, lp: 1800, vib: [9, 22] });
    if (big) { this.tone('sawtooth', 460, t + 0.18, 0.5, 0.12, { f1: 130, lp: 1500, vib: [8, 22] }); this.noise(t, 0.5, 0.2, { type: 'lowpass', f0: 900, f1: 90 }); }
    this.noise(t, 0.2, 0.15, { type: 'lowpass', f0: 800, f1: 120, x });
  }
  sBuild(x) {
    const t = this.ctx.currentTime;
    this.tone('sine', 200, t, 0.09, 0.22, { f1: 520, x });
    this.tone('sine', 860, t + 0.06, 0.06, 0.08, { f1: 1200, x });
    this.noise(t, 0.05, 0.08, { type: 'bandpass', f0: 1500, q: 1, x });
  }
  sUpgrade(level, x) {
    const t = this.ctx.currentTime, base = 64 + (level - 1) * 3;
    const notes = level >= 3 ? [0, 4, 7, 12, 16] : [0, 4, 7, 12];
    notes.forEach((n, i) => this.tone('triangle', A(base + n), t + i * 0.065, 0.16, 0.12, { x, a: 0.004, r: 0.35 }));
    this.noise(t + 0.15, 0.25, 0.05, { type: 'highpass', f0: 6000, x });
    if (level >= 3) this.tone('sine', A(base - 12), t, 0.5, 0.18, { x });
  }
  sSell(x) { const t = this.ctx.currentTime; this.tone('sine', 1500, t, 0.06, 0.1, { x }); this.tone('sine', 2050, t + 0.07, 0.12, 0.1, { x }); }
  sUndo(x) { const t = this.ctx.currentTime; this.tone('triangle', 700, t, 0.1, 0.12, { f1: 300, x }); }
  sWave(boss, n) {
    const t = this.ctx.currentTime, f = boss ? 70 : 150 + (n % 5) * 9;
    this.tone('sine', f, t, 1.4, 0.3, { f1: f * 1.5, glide: 0.4, vib: [5, f * 0.025], lp: 900, a: 0.12, r: 1.0, dest: this.sfxBus });
    this.tone('sine', f * 2.01, t + 0.05, 1.3, 0.1, { f1: f * 2.7, glide: 0.4, vib: [5.3, 5], a: 0.15, r: 0.9 });
    if (boss) {
      this.tone('sawtooth', 55, t, 2.2, 0.2, { lp: 300, a: 0.3, r: 1.2 });
      this.tone('sawtooth', 58.3, t, 2.2, 0.16, { lp: 300, a: 0.3, r: 1.2 });
      for (let i = 0; i < 3; i++) this.tone('square', A(45 + i * 7), t + 0.4 + i * 0.35, 0.3, 0.1, { lp: 700, f1: A(43 + i * 7) });
    }
  }
  sIncome(amt) {
    const t = this.ctx.currentTime, n = amt > 120 ? 5 : amt > 50 ? 4 : 3;
    for (let i = 0; i < n; i++) this.tone('sine', 1700 + i * 330 + Math.random() * 50, t + i * 0.055, 0.07, 0.06);
  }
  sHeal() { const t = this.ctx.currentTime; this.tone('sine', 880, t, 0.1, 0.035, { r: 0.3 }); this.tone('sine', 1320, t + 0.06, 0.1, 0.03, { r: 0.3 }); }
  sNet(x) { const t = this.ctx.currentTime; this.tone('sawtooth', 95, t, 0.3, 0.12, { f1: 70, lp: 600, vib: [14, 12], x }); this.noise(t, 0.25, 0.1, { type: 'bandpass', f0: 500, f1: 250, q: 3, x }); }
  sFlash(x) { const t = this.ctx.currentTime; this.tone('sine', 400, t, 0.35, 0.2, { f1: 2400, x }); this.noise(t, 0.3, 0.1, { type: 'highpass', f0: 3000, x }); }
  sPulse(kind, x) {
    const t = this.ctx.currentTime;
    if (kind === 'jelly') { this.tone('sine', 520, t, 0.35, 0.07, { x, r: 0.6 }); this.tone('sine', 783, t, 0.3, 0.045, { x, r: 0.6 }); this.noise(t, 0.3, 0.035, { type: 'lowpass', f0: 800, f1: 300, x }); }
    else if (kind === 'maelstrom') { this.tone('sine', 300, t, 0.7, 0.18, { f1: 90, x }); this.noise(t, 0.7, 0.14, { type: 'bandpass', f0: 2000, f1: 300, q: 1.5, x }); }
    else if (kind === 'urchin') { for (let i = 0; i < 4; i++) this.noise(t + i * 0.018, 0.015, 0.04, { type: 'bandpass', f0: 2600 + i * 400, q: 4, x }); }
  }
  sStorm() { const t = this.ctx.currentTime; this.noise(t, 0.7, 0.22, { type: 'lowpass', f0: 600, f1: 90 }); this.tone('sine', 70, t, 0.5, 0.3, { f1: 38 }); }
  sMine(x) { const t = this.ctx.currentTime; this.tone('sine', 500, t, 0.05, 0.08, { f1: 800, x }); }
  sWin() {
    const t = this.ctx.currentTime;
    [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => { this.tone('triangle', A(60 + n), t + i * 0.12, 0.6, 0.14, { r: 1.2 }); this.tone('sine', A(72 + n), t + i * 0.12, 0.4, 0.06, { r: 1.0 }); });
  }
  sLose() {
    const t = this.ctx.currentTime;
    [0, -2, -5, -9, -12].forEach((n, i) => this.tone('triangle', A(57 + n), t + i * 0.28, 0.8, 0.16, { r: 1.6, lp: 900 }));
    this.tone('sawtooth', 45, t, 3, 0.2, { lp: 200, a: 0.5, r: 1.5 });
  }

  // UI feedback: 'click' | 'select' | 'error' | 'pause' | 'resume'
  ui(kind) {
    if (!this.ok || !this._voiceOk()) return;
    const t = this.ctx.currentTime;
    switch (kind) {
      case 'click': this.tone('sine', 1250, t, 0.025, 0.07, { f1: 900 }); break;
      case 'select': this.tone('sine', 640, t, 0.05, 0.08, { f1: 900 }); break;
      case 'error': this.tone('square', 130, t, 0.09, 0.09, { lp: 700 }); this.tone('square', 105, t + 0.11, 0.12, 0.09, { lp: 600 }); break;
      case 'pause': this.tone('sine', 600, t, 0.12, 0.1, { f1: 260 }); break;
      case 'resume': this.tone('sine', 300, t, 0.12, 0.1, { f1: 700 }); break;
    }
  }

  // ---------------------------------------------------------------- events
  onEvents(evs, game, view) {
    if (!this.ok || !evs) return;
    const c = this.ctx;
    this.wave = game.wave;
    const budget = { shot: 0, kill: 0, zap: 0 };
    for (let i = 0; i < evs.length; i++) {
      const e = evs[i];
      if (!this._voiceOk(30) && e.k !== 'leak' && e.k !== 'wave') continue;
      switch (e.k) {
        case 'shot': {
          const gap = e.t === 'shrimp' ? 0.045 : e.t === 'urchin' ? 0.09 : 0.06;
          if (this._gate('shot_' + e.t, gap) && budget.shot++ < 8) this.sShot(e.t, e.x, e.boom, e.crit);
          break;
        }
        case 'zap': if (this._gate('zap', 0.07) && budget.zap++ < 5) this.sZap(e.pts.length - 1, e.pts[0][0]); break;
        case 'storm': if (this._gate('storm', 0.4)) this.sStorm(); break;
        case 'pulse': if (this._gate('pulse_' + e.t, e.t === 'urchin' ? 0.12 : 0.25)) this.sPulse(e.t, e.x); break;
        case 'boom': if (this._gate('boom', 0.06)) this.sBoom(e.r, e.x, e.clam); break;
        case 'mine': if (this._gate('mine', 0.15)) this.sMine(e.x); break;
        case 'kill': if (e.boss || (this._gate('kill', 0.035) && budget.kill++ < 6)) this.sKill(e.boss, e.x, e.bounty); break;
        case 'leak': this.sLeak(e.cost, e.x); break;
        case 'heal': if (this._gate('heal', 0.5)) this.sHeal(); break;
        case 'net': if (this._gate('net', 0.2)) this.sNet(e.tx); break;
        case 'flash': this.sFlash(e.x); break;
        case 'build': this.sBuild(e.x); break;
        case 'upgrade': this.sUpgrade(e.level, e.x); break;
        case 'sell': this.sSell(e.x); break;
        case 'undo': this.sUndo(e.x); break;
        case 'wave': {
          const g = game; const boss = (g.enemies || []).some((x) => x.def && x.def.boss) || [10, 20, 25, 30].includes(e.n);
          this.sWave(boss, e.n); if (e.income > 0 && e.n > 1) setTimeout(() => this.ok && this.sIncome(e.income), 400);
          break;
        }
        case 'win': this.sWin(); break;
        case 'lose': this.sLose(); break;
      }
    }
  }

  // ---------------------------------------------------------------- music
  update(game, dtReal, view) {
    if (!this.ctx) return;
    if (this.ctx.state !== 'running') return;
    if (!this.started) this._startMusic();
    const w = game.wave || 0;
    let threat = 0, boss = false;
    const E = game.enemies;
    for (let i = 0; i < E.length; i++) {
      const e = E[i];
      if (e.def.boss) boss = true;
      const p = e.d / e.route.len;
      if (p > 0.7) threat += (p - 0.7) * 3.3;
    }
    this.boss = boss;
    const count = clamp(E.length / 60, 0, 1);
    this.target = clamp(0.12 + (w / 30) * 0.5 + clamp(threat, 0, 1) * 0.25 + count * 0.18 + (boss ? 0.15 : 0), 0, 1);
    if (game.phase === 'lost') this.target = 0.05;
    this.intensity += (this.target - this.intensity) * clamp(dtReal * 0.5, 0, 1);
    const paused = !!(view && view.paused) || game.phase !== 'play';
    if (paused !== this.paused) { this.paused = paused; this.musicBus.gain.setTargetAtTime(paused ? 0.3 : 0.7, this.ctx.currentTime, 0.2); }
    if (this.padFilter) this.padFilter.frequency.setTargetAtTime(500 + this.intensity * 1500, this.ctx.currentTime, 0.5);
    if (this.waveGain) this.waveGain.gain.setTargetAtTime(0.05 + 0.05 * Math.sin(this.ctx.currentTime * 0.2), this.ctx.currentTime, 0.5);
  }

  _startMusic() {
    if (this.started || !this.ctx) return;
    this.started = true;
    const c = this.ctx;
    this.step = 0; this.nextT = c.currentTime + 0.15;
    // ambient waves: looping noise through slow bandpass
    const src = c.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 380; f.Q.value = 0.6;
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.11; lg.gain.value = 160; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
    this.waveGain = c.createGain(); this.waveGain.gain.value = 0.06;
    src.connect(f); f.connect(this.waveGain); this.waveGain.connect(this.musicBus); src.start();
    // pad bus
    this.padFilter = c.createBiquadFilter(); this.padFilter.type = 'lowpass'; this.padFilter.frequency.value = 700; this.padFilter.Q.value = 0.7;
    this.padGain = c.createGain(); this.padGain.gain.value = 0.5;
    this.padFilter.connect(this.padGain); this.padGain.connect(this.musicBus);
    this.timer = setInterval(() => this._schedule(), 40);
  }

  _schedule() {
    const c = this.ctx;
    if (!c || c.state !== 'running') { if (c) this.nextT = Math.max(this.nextT, c.currentTime + 0.05); return; }
    const bpm = 92, sixteenth = 60 / bpm / 4;
    while (this.nextT < c.currentTime + 0.25) {
      this._musicStep(this.step, this.nextT, sixteenth);
      this.nextT += sixteenth; this.step++;
    }
  }

  _musicStep(step, t, dt) {
    const s16 = step % 16, bar = Math.floor(step / 16) % 8, chordI = Math.floor(bar / 2);
    // Am9 | Fmaj7#11 | Cmaj9 | Gsus2   (roots, chord tones as midi)
    const chords = [
      { r: 45, t: [57, 60, 64, 67, 71] },
      { r: 41, t: [53, 57, 60, 64, 66] },
      { r: 48, t: [55, 59, 62, 64, 67] },
      { r: 43, t: [55, 59, 62, 67, 69] },
    ];
    const ch = chords[chordI], I = this.intensity, beat = Math.floor(s16 / 4);
    const bossy = this.boss;
    // pad: new chord every 2 bars
    if (step % 32 === 0) {
      const len = dt * 32;
      ch.t.slice(0, 4).forEach((n, i) => {
        for (const det of [-9, 8]) {
          const o = this.ctx.createOscillator(), g = this.ctx.createGain();
          o.type = i % 2 ? 'sawtooth' : 'triangle'; o.frequency.value = A(n - (i === 0 ? 12 : 0)); o.detune.value = det;
          g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.045 + I * 0.025, t + len * 0.35); g.gain.linearRampToValueAtTime(0.0001, t + len * 1.08);
          o.connect(g); g.connect(this.padFilter); o.start(t); o.stop(t + len * 1.1 + 0.1);
        }
      });
    }
    // bass
    const bassPat = [0, 6, 10, 14];
    if (I > 0.12 && (bassPat.includes(s16) || (I > 0.55 && s16 === 3))) {
      const n = ch.r - (s16 === 10 ? 0 : 0) + (s16 === 14 ? 7 : 0);
      this.mTone('sine', A(n), t, dt * 3.5, 0.2 + I * 0.1, { lp: 600 });
      this.mTone('triangle', A(n + 12), t, dt * 1.5, 0.05, { lp: 900 });
    }
    // arpeggio (marimba-like)
    const arpDens = I < 0.3 ? 8 : I < 0.6 ? 4 : 2; // steps between notes
    if (s16 % arpDens === 0) {
      const seq = [0, 2, 1, 3, 2, 4, 3, 1];
      const idx = seq[(Math.floor(step / arpDens)) % seq.length];
      const n = ch.t[idx % ch.t.length] + (idx > 2 ? 12 : 0);
      const pan = Math.sin(step * 0.37) * 0.5;
      this.mTone('sine', A(n + 12), t, 0.16, 0.085 + I * 0.03, { r: 0.45, pan });
      this.mTone('triangle', A(n + 24), t, 0.04, 0.03, { r: 0.12, pan });
    }
    // percussion
    if (I > 0.32) {
      if (s16 % 4 === 0 && (s16 !== 12 || I > 0.6)) this.kick(t, 0.28 + I * 0.15);
      if (I > 0.5 && s16 % 2 === 1) this.mNoise(t, 0.03, 0.035 + I * 0.025, 'highpass', 7000);
      if (I > 0.62 && (s16 === 4 || s16 === 12)) this.mNoise(t, 0.09, 0.07, 'bandpass', 1800, 2);
    }
    if (I > 0.22 && s16 === 8 && bar % 2 === 1) this.mNoise(t, 0.12, 0.04, 'bandpass', 4200, 2);
    // boss: drone + stabs
    if (bossy) {
      if (s16 === 0 && bar % 2 === 0) { this.mTone('sawtooth', A(ch.r - 12), t, dt * 14, 0.11, { lp: 260, a: 0.2, r: 0.6 }); this.mTone('sawtooth', A(ch.r - 12) * 1.007, t, dt * 14, 0.09, { lp: 260, a: 0.2, r: 0.6 }); }
      if (s16 === 0 || s16 === 6 || s16 === 10) ch.t.slice(0, 3).forEach((n) => this.mTone('sawtooth', A(n - 12), t, dt * 2.2, 0.05, { lp: 1100, r: 0.2 }));
    }
  }

  mTone(type, f, t, dur, vol, o = {}) {
    const c = this.ctx, osc = c.createOscillator(), g = c.createGain();
    osc.type = type; osc.frequency.value = f;
    const a = o.a ?? 0.004, r = o.r ?? 0.12;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + r);
    let node = g; osc.connect(g);
    if (o.lp) { const f2 = c.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = o.lp; g.connect(f2); node = f2; }
    if (o.pan !== undefined && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = o.pan; node.connect(p); p.connect(this.musicBus); } else node.connect(this.musicBus);
    osc.start(t); osc.stop(t + dur + r + 0.05);
  }
  mNoise(t, dur, vol, type, f, q = 1) {
    const c = this.ctx, src = c.createBufferSource(); src.buffer = this.noiseBuf;
    const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(fl); fl.connect(g); g.connect(this.musicBus); src.start(t, Math.random()); src.stop(t + dur + 0.02);
  }
  kick(t, vol) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g); g.connect(this.musicBus); o.start(t); o.stop(t + 0.25);
  }
}
