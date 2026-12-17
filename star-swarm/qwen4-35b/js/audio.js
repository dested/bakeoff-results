export class Sound {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.lastBattle = 0;
    this.lastSend = 0;
    this.ambientNodes = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
      return this.ctx;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -24;
    comp.ratio.value = 6;
    this.master.connect(comp);
    comp.connect(this.ctx.destination);
    this.startAmbient();
    return this.ctx;
  }

  startAmbient() {
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.value = 0.0;
    g.gain.linearRampToValueAtTime(0.05, ctx.currentTime + 4);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 320;
    lp.Q.value = 0.4;
    g.connect(lp);
    lp.connect(this.master);

    const freqs = [55, 82.41, 110.5, 164.8];
    const gains = [1, 0.6, 0.35, 0.18];
    const oscs = [];
    freqs.forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = i % 2 === 0 ? "sine" : "triangle";
      o.frequency.value = f;
      o.detune.value = (i - 1.5) * 4;
      const og = ctx.createGain();
      og.gain.value = gains[i];
      o.connect(og);
      og.connect(g);
      o.start();
      oscs.push(o);
    });

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.05;
    const lfoG = ctx.createGain();
    lfoG.gain.value = 90;
    lfo.connect(lfoG);
    lfoG.connect(lp.frequency);
    lfo.start();

    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    noise.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 480;
    bp.Q.value = 0.7;
    const ng = ctx.createGain();
    ng.gain.value = 0.012;
    noise.connect(bp);
    bp.connect(ng);
    ng.connect(this.master);
    noise.start();

    const nlfo = ctx.createOscillator();
    nlfo.frequency.value = 0.033;
    const nlfoG = ctx.createGain();
    nlfoG.gain.value = 0.007;
    nlfo.connect(nlfoG);
    nlfoG.connect(ng.gain);
    nlfo.start();

    this.ambientNodes = { g, oscs, lfo, noise, nlfo };
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) {
      this.master.gain.cancelScheduledValues(this.ctx.currentTime);
      this.master.gain.linearRampToValueAtTime(m ? 0 : 0.5, this.ctx.currentTime + 0.15);
    }
  }

  blip(freq, dur, vol, type = "triangle") {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  send(size, units) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastSend < 0.07) return;
    this.lastSend = now;
    const f = 180 + size * 55 + Math.min(120, units * 0.4);
    this.blip(f, 0.22, 0.07);
    this.blip(f * 1.5, 0.14, 0.03, "sine");
  }

  capture(size) {
    if (!this.ctx || this.muted) return;
    const f = 330 + size * 60;
    this.blip(f, 0.9, 0.1, "sine");
    this.blip(f * 1.498, 1.1, 0.06, "sine");
    this.blip(f * 2, 0.7, 0.03, "triangle");
  }

  battle(intensity) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastBattle < 0.12) return;
    this.lastBattle = now;
    const vol = Math.min(0.09, 0.02 + intensity * 0.004);
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.09);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 700 + Math.random() * 500;
    bp.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    src.start(t);
  }

  win() {
    if (!this.ctx || this.muted) return;
    const notes = [261.6, 329.6, 392.0, 523.3];
    notes.forEach((f, i) => {
      setTimeout(() => this.blip(f, 1.4, 0.09, "sine"), i * 180);
    });
  }

  click() {
    this.blip(880, 0.05, 0.03, "sine");
  }
}