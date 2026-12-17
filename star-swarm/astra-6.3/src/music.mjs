// A 64 second phrase in D. Each chord supplies a bass, slow bowed partials,
// a high ostinato, and pitches for the stars that change hands during it.
const score = [
  [35, 47, 54, 57, 62, 66, 69, 73],
  [31, 50, 54, 57, 59, 62, 66, 69],
  [38, 50, 52, 57, 61, 66, 69, 76],
  [33, 45, 52, 59, 62, 64, 69, 73],
  [28, 47, 54, 55, 62, 66, 71, 74],
  [31, 43, 50, 57, 59, 62, 69, 74],
  [35, 47, 54, 57, 62, 66, 73, 76],
  [33, 45, 52, 57, 61, 64, 71, 76],
  [31, 43, 50, 54, 59, 62, 66, 69],
  [38, 50, 54, 57, 64, 66, 69, 73],
  [40, 47, 52, 55, 59, 66, 71, 74],
  [35, 47, 54, 57, 62, 66, 71, 73],
  [31, 43, 50, 57, 59, 62, 66, 74],
  [33, 45, 52, 57, 62, 64, 69, 76],
  [38, 45, 52, 54, 61, 66, 69, 73],
  [38, 50, 54, 57, 62, 64, 69, 76],
];
const freq = (n) => 440 * 2 ** ((n - 69) / 12);
export class Music {
  muted = false;
  begin() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const ctx = (this.ctx = new AudioContext({ latencyHint: 'interactive' }));
    const out = (this.out = ctx.createGain());
    out.gain.value = 0.77;
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -15;
    compressor.knee.value = 8;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.008;
    compressor.release.value = 0.3;
    out.connect(compressor).connect(ctx.destination);
    this.wash = ctx.createGain();
    this.wash.gain.value = 0.35;
    const impulse = ctx.createBuffer(2, ctx.sampleRate * 3, ctx.sampleRate);
    for (let k = 0; k < 2; k++) {
      const ch = impulse.getChannelData(k);
      let y = 0;
      for (let i = 0; i < ch.length; i++) {
        y = 0.54 * y + 0.46 * (Math.random() * 2 - 1);
        ch[i] = y * (1 - i / ch.length) ** 3;
      }
    }
    const reverb = ctx.createConvolver();
    reverb.buffer = impulse;
    this.wash.connect(reverb).connect(out);
    this.air = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const noise = this.air.getChannelData(0);
    for (let i = 0; i < noise.length; i++) noise[i] = Math.random() * 2 - 1;
    this.base = ctx.currentTime + 0.08;
    this.beat = 0;
    this.lastHit = 0;
    this.lastChime = 0;
    this.lastSend = 0;
    this.schedule();
    setInterval(() => this.schedule(), 230);
    ctx.resume().catch(() => {});
  }
  toggle() {
    this.begin();
    this.muted = !this.muted;
    this.out.gain.setTargetAtTime(this.muted ? 0 : 0.77, this.ctx.currentTime, 0.039);
  }
  voice(source, time, vol, attack, duration, pan, wet = true) {
    const ctx = this.ctx,
      g = ctx.createGain(),
      p = ctx.createStereoPanner();
    p.pan.value = pan;
    g.gain.setValueAtTime(0, time);
    g.gain.linearRampToValueAtTime(vol, time + attack);
    g.gain.exponentialRampToValueAtTime(0.00002, time + duration);
    source.connect(g).connect(p).connect(this.out);
    if (wet) p.connect(this.wash);
  }
  tone(f, time, vol, attack, duration, pan = 0, bend = 1) {
    const ctx = this.ctx,
      osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(f, time);
    if (bend !== 1) osc.frequency.exponentialRampToValueAtTime(f * bend, time + duration * 0.85);
    this.voice(osc, time, vol, attack, duration, pan);
    osc.start(time);
    osc.stop(time + duration + 0.01);
  }
  wind(t, vol, from, to, duration, pan) {
    const ctx = this.ctx,
      noise = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter();
    noise.buffer = this.air;
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(from, t);
    filter.frequency.exponentialRampToValueAtTime(to, t + duration * 0.7);
    filter.Q.value = 1.6;
    noise.connect(filter);
    this.voice(filter, t, vol, 0.17 * duration, duration, pan);
    noise.start(t);
    noise.stop(t + duration);
  }
  chime(n, t, v, pan) {
    const f = freq(n);
    this.tone(f, t, v, 0.014, 2.6, pan);
    this.tone(f * 2.002, t, v * 0.23, 0.009, 1.5, pan);
    this.tone(f * 3.01, t, v * 0.077, 0.002, 0.56, pan);
  }
  schedule() {
    const now = this.ctx.currentTime;
    while (this.base + this.beat * 0.5 < now + 0.8) {
      const b = this.beat++,
        t = this.base + b * 0.5;
      if (t < now - 0.06) continue;
      const k = (b >> 3) % 16,
        j = b % 8,
        chord = score[k];
      if (!j) {
        this.tone(freq(chord[0]), t, 0.115, 0.55, 8);
        this.tone(2 * freq(chord[0]), t, 0.048, 0.75, 6);
        for (let v = 1; v < 6; v++) {
          const f = freq(chord[v]),
            volume = 0.038 - v * 0.003;
          const pan = 0.64 * Math.sin(k * 3 + v * 4);
          this.tone(f * 0.998, t + 0.025 * v, volume, 1.68, 10.8, pan, 1.002);
          this.tone(f * 1.002, t + 0.14 * v, volume * 0.72, 2.37, 10, -pan, 1.003);
        }
      }
      const phrase = [6, 0, 5, 4, 0, 3, 5, 0, 7, 6, 0, 4, 5, 0, 0, 3];
      let index = phrase[b % 16];
      if (k >= 8 && k < 14) index = [5, 3, 4, 6, 5, 3, 4, 7][j];
      if (index && (k < 14 || j === 0 || j === 3)) {
        const n = chord[index] + (j === 0 && k % 4 === 0 ? 12 : 0);
        this.chime(n, t, j === 0 ? 0.043 : 0.022, Math.sin(b * 1.72) * 0.55);
        this.tone(freq(n), t + 0.751, 0.007, 0.015, 1.8, Math.cos(b * 1.72) * 0.6);
      }
      if (k > 2 && k < 14 && j % 2 === 0) {
        this.tone(freq(chord[0]) * 1.32, t, 0.041, 0.021, 0.86, 0, 0.66);
      }
    }
  }
  finish(victory) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const chord = score[Math.floor(Math.max(0, t - this.base) / 4) % 16];
    this.tone(freq(chord[0]), t, 0.103, 0.28, 4.5);
    const notes = victory ? [1, 3, 4, 5, 6] : [4, 3, 1];
    notes.forEach((index, i) => this.chime(chord[index], t + i * 0.125, 0.052, (i - 2) * 0.24));
  }
  tick(n) {
    if (this.ctx) this.chime(69 + ([0, 2, 5, 9, 12][n] || 0), this.ctx.currentTime, 0.049, 0);
  }
  effect(type, f) {
    if (!this.ctx || this.muted || type === 'birth' || type === 'join') return;
    const t = this.ctx.currentTime;
    const pan = Math.min(0.85, Math.max(-0.85, (f.to.x - 800) / 1150));
    const chord = score[Math.floor(Math.max(0, t - this.base) / 4) % 16];
    if (type === 'send' && t - this.lastSend > 0.14) {
      this.lastSend = t;
      const mine = f.side === 0;
      this.wind(t, mine ? 0.15 : 0.074, 230, 1550, 1.37, pan);
      this.tone(freq(chord[2]), t, mine ? 0.048 : 0.025, 0.064, 0.79, pan, 2.002);
      this.chime(chord[4 + f.from.k], t, mine ? 0.031 : 0.015, pan);
    } else if (type === 'capture' && t - this.lastChime > 0.29) {
      this.lastChime = t;
      this.wind(t, 0.13, 1200, 91, 1.62, pan);
      this.tone(111, t, 0.084, 0.027, 1.21, pan, 0.34);
      this.chime(chord[5], t, 0.05, pan);
      this.chime(chord[6], t + 0.095, 0.043, pan);
      this.chime(chord[7], t + 0.22, 0.04, pan);
    } else if ((type === 'hit' || type === 'cross') && t - this.lastHit > 0.068) {
      this.lastHit = t;
      this.wind(t, 0.058, 1800 + Math.random() * 2700, 190, 0.215, pan);
      this.tone(80 + 90 * Math.random(), t, 0.021, 0.003, 0.126, pan, 0.45);
    }
  }
}
