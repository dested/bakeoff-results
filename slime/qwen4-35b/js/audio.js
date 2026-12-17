const PENT_LOW = [220.0, 261.63, 293.66, 329.63, 392.0];
const PENT_HIGH = [440.0, 523.25, 587.33, 659.25, 783.99];
const SEED_ARP = [523.25, 659.25, 783.99];

export class AmbientAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.wet = null;
    this.ready = false;
    this.dripT = 2.5;
    this.last = { feed: 0, cut: 0, seed: 0, stir: 0 };
    this._noiseBuf = null;
  }

  async start() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC({ latencyHint: 'interactive' });
        this._build();
      }
      if (this.ctx.state === 'suspended') await this.ctx.resume();
      this.ready = this.ctx.state === 'running';
      if (this.ready) this._fadeMaster(0.7, 2.5);
    } catch (e) {
      this.ready = false;
    }
  }

  _fadeMaster(v, t) {
    const now = this.ctx.currentTime;
    const g = this.master.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(Math.max(g.value, 0.0001), now);
    g.linearRampToValueAtTime(v, now + t);
  }

  _impulse(dur, decay) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
      }
    }
    return buf;
  }

  _noise(dur) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  _build() {
    const ctx = this.ctx;
    const master = ctx.createGain();
    master.gain.value = 0.0001;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20;
    comp.knee.value = 12;
    comp.ratio.value = 5;
    comp.attack.value = 0.01;
    comp.release.value = 0.25;
    master.connect(comp);
    comp.connect(ctx.destination);
    this.master = master;

    const conv = ctx.createConvolver();
    conv.buffer = this._impulse(3.0, 2.6);
    const wet = ctx.createGain();
    wet.gain.value = 0.5;
    wet.connect(conv);
    conv.connect(master);
    this.wet = wet;

    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 300;
    padFilter.Q.value = 0.6;
    const padGain = ctx.createGain();
    padGain.gain.value = 0.16;
    padFilter.connect(padGain);
    padGain.connect(master);
    const mk = (f, type, g, det) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = f;
      o.detune.value = det || 0;
      const og = ctx.createGain();
      og.gain.value = g;
      o.connect(og);
      og.connect(padFilter);
      o.start();
      return o;
    };
    mk(55, 'sine', 0.5);
    mk(82.41, 'sine', 0.34, 5);
    mk(110, 'triangle', 0.16, -4);
    mk(164.81, 'sine', 0.07, 3);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.031;
    const lfoG = ctx.createGain();
    lfoG.gain.value = 110;
    lfo.connect(lfoG);
    lfoG.connect(padFilter.frequency);
    lfo.start();

    if (!this._noiseBuf) this._noiseBuf = this._noise(2);
    const noise = ctx.createBufferSource();
    noise.buffer = this._noiseBuf;
    noise.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 850;
    bp.Q.value = 0.5;
    const airG = ctx.createGain();
    airG.gain.value = 0.01;
    noise.connect(bp);
    bp.connect(airG);
    airG.connect(master);
    noise.start();
    const lfo2 = ctx.createOscillator();
    lfo2.frequency.value = 0.047;
    const lfo2G = ctx.createGain();
    lfo2G.gain.value = 0.006;
    lfo2.connect(lfo2G);
    lfo2G.connect(airG.gain);
    lfo2.start();
    const lfo3 = ctx.createOscillator();
    lfo3.frequency.value = 0.019;
    const lfo3G = ctx.createGain();
    lfo3G.gain.value = 260;
    lfo3.connect(lfo3G);
    lfo3G.connect(bp.frequency);
    lfo3.start();
  }

  _throttle(kind, ms) {
    const n = performance.now();
    if (n - this.last[kind] < ms) return false;
    this.last[kind] = n;
    return true;
  }

  _note(freq, vel, dur, type, delay) {
    if (!this.ready) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + (delay || 0);
    const o = ctx.createOscillator();
    o.type = type || 'sine';
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vel, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = Math.min(3600, freq * 5);
    o.connect(f);
    f.connect(g);
    g.connect(this.master);
    g.connect(this.wet);
    o.start(t0);
    o.stop(t0 + dur + 0.1);
  }

  feed() {
    if (!this.ready || !this._throttle('feed', 130)) return;
    const f = PENT_LOW[(Math.random() * PENT_LOW.length) | 0] * (Math.random() < 0.25 ? 2 : 1);
    this._note(f, 0.09, 1.7, 'triangle');
  }

  cut() {
    if (!this.ready || !this._throttle('cut', 220)) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(2600, t0);
    bp.frequency.exponentialRampToValueAtTime(380, t0 + 0.28);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.1, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.32);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    g.connect(this.wet);
    src.start(t0);
    src.stop(t0 + 0.35);
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(90, t0);
    o.frequency.exponentialRampToValueAtTime(45, t0 + 0.2);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.12, t0);
    og.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.25);
    o.connect(og);
    og.connect(this.master);
    o.start(t0);
    o.stop(t0 + 0.3);
  }

  seed() {
    if (!this.ready || !this._throttle('seed', 260)) return;
    SEED_ARP.forEach((f, i) => this._note(f, 0.07, 1.3, 'sine', i * 0.08));
  }

  stir() {
    if (!this.ready || !this._throttle('stir', 320)) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 600;
    bp.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(0.05, t0 + 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.2);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    g.connect(this.wet);
    src.start(t0);
    src.stop(t0 + 1.3);
  }

  update(dt) {
    if (!this.ready) return;
    this.dripT -= dt;
    if (this.dripT <= 0) {
      this.dripT = 3.5 + Math.random() * 5;
      this._note(PENT_HIGH[(Math.random() * PENT_HIGH.length) | 0], 0.035, 2.6, 'sine');
    }
  }
}