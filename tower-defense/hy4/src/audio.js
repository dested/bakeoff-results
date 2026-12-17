const Sound = {
  ctx: null,
  master: null,
  muted: false,
  last: {},
  ambient: null,
  ready: false,
  tries: 0,
  pulse: 0,

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC({ latencyHint: 'interactive' });
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.55;
      this.master.connect(this.ctx.destination);
      this.noise = this.makeNoise();
      this.ambience();
      this.ready = true;
      this.unlock();
    } catch (e) { this.ctx = null; }
  },
  makeNoise() {
    const n = Math.floor(this.ctx.sampleRate * 1.2);
    const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    let s = 12345;
    for (let i = 0; i < n; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; d[i] = (s / 0x3fffffff - 1) * 0.6; }
    return buf;
  },
  unlock() {
    if (!this.ctx) { this.init(); return; }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  },
  ambience() {
    const c = this.ctx;
    const g = c.createGain();
    g.gain.value = 0.055;
    g.connect(this.master);
    const filt = c.createBiquadFilter();
    filt.type = 'lowpass'; filt.frequency.value = 320;
    filt.connect(g);
    const src = c.createBufferSource();
    src.buffer = this.noise; src.loop = true; src.connect(filt); src.start();
    for (const [f, v] of [[55, 0.5], [82.4, 0.28], [110.3, 0.18]]) {
      const o = c.createOscillator();
      const og = c.createGain();
      o.type = 'sine'; o.frequency.value = f; og.gain.value = v * 0.16;
      o.connect(og); og.connect(g); o.start();
      const lfo = c.createOscillator(); const lg = c.createGain();
      lfo.frequency.value = 0.07 + f / 3000; lg.gain.value = v * 0.07;
      lfo.connect(lg); lg.connect(og.gain); lfo.start();
    }
    this.ambient = g;
  },
  tone(freq, dur, type, vol, slide, delay) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const c = this.ctx, t = c.currentTime + (delay || 0);
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol || 0.12), t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.03);
    this.pulse = 1;
  },
  burst(dur, vol, freq, delay) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const c = this.ctx, t = c.currentTime + (delay || 0);
    const s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 500; f.Q.value = 0.9;
    const g = c.createGain();
    g.gain.setValueAtTime(Math.max(0.0001, vol || 0.1), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master);
    s.start(t); s.stop(t + dur + 0.02);
    this.pulse = 1;
  },
  cue(name, arg) {
    if (!this.ctx) this.init();
    if (!this.ctx || this.muted) return;
    const now = performance.now();
    const gap = { shot: 90, kill: 130, hit: 160, boom: 140, leak: 260, build: 80, upgrade: 90, select: 60 }[name] || 0;
    if (gap && now - (this.last[name] || 0) < gap) return;
    this.last[name] = now;
    switch (name) {
      case 'shot': this.tone(680 + (arg || 0) * 40, 0.055, 'triangle', 0.025, 0.7); break;
      case 'beam': this.tone(880, 0.13, 'sawtooth', 0.028, 1.6); break;
      case 'boom': this.burst(0.22, 0.09, 240); this.tone(110, 0.22, 'sine', 0.07, 0.5); break;
      case 'kill': this.tone(420, 0.045, 'square', 0.012, 1.5); break;
      case 'build': this.tone(330, 0.1, 'triangle', 0.075, 1.5); this.tone(495, 0.13, 'sine', 0.05, 1.2, 0.07); break;
      case 'upgrade': this.tone(392, 0.1, 'triangle', 0.06); this.tone(523, 0.1, 'triangle', 0.06, 1, 0.08); this.tone(784, 0.18, 'sine', 0.055, 1, 0.16); break;
      case 'sell': this.tone(400, 0.12, 'triangle', 0.05, 0.55); break;
      case 'undo': this.tone(300, 0.08, 'sine', 0.05, 0.8); break;
      case 'leak': this.burst(0.4, 0.14, 160); this.tone(150, 0.42, 'sawtooth', 0.075, 0.45); break;
      case 'wave': this.tone(196, 0.5, 'sine', 0.08, 1.01); this.tone(294, 0.45, 'triangle', 0.05, 1.01, 0.05); this.burst(0.3, 0.05, 900); break;
      case 'clear': this.tone(523, 0.16, 'sine', 0.06); this.tone(659, 0.24, 'sine', 0.05, 1, 0.09); break;
      case 'win': [262, 330, 392, 523, 659].forEach((f, i) => this.tone(f, 0.9, 'triangle', 0.07, 1, i * 0.13)); break;
      case 'lose': this.tone(220, 1.2, 'sawtooth', 0.09, 0.35); this.burst(0.8, 0.08, 120); break;
      case 'select': this.tone(620, 0.035, 'sine', 0.025); break;
      case 'deny': this.tone(180, 0.09, 'square', 0.03, 0.8); break;
    }
  },
  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.55;
    if (!m) this.unlock();
  },
};
