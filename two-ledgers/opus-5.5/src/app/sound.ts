// Every sound is made here, from noise and a few strings. Off until she asks for it; the film has it on.
class Sound {
  ctx: AudioContext | null = null; out!: GainNode; room!: ConvolverNode; wet!: GainNode; noise!: AudioBuffer;
  on = false;
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const c = (this.ctx = new AudioContext({ latencyHint: "interactive" }));
    this.out = c.createGain(); this.out.gain.value = 2.9;
    const limit = c.createDynamicsCompressor(); limit.threshold.value = -9; limit.knee.value = 6; limit.ratio.value = 12; limit.attack.value = 0.002; limit.release.value = 0.16;
    this.out.connect(limit).connect(c.destination);
    const n = c.sampleRate * 2; this.noise = c.createBuffer(1, n, c.sampleRate);
    const d = this.noise.getChannelData(0); let seed = 7; for (let i = 0; i < n; i++) { seed = (seed * 16807) % 2147483647; d[i] = (seed / 2147483647) * 2 - 1; }
    // a small room with paper on the walls
    const len = c.sampleRate * 1.7, ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const x = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < len; i++) { seed = (seed * 16807) % 2147483647; const v = (seed / 2147483647) * 2 - 1; lp += (v - lp) * (0.5 - 0.42 * (i / len)); x[i] = lp * Math.pow(1 - i / len, 3.2); } }
    this.room = c.createConvolver(); this.room.buffer = ir; this.wet = c.createGain(); this.wet.gain.value = 0.34; this.room.connect(this.wet).connect(this.out);
    c.resume();
    const wake = () => c.resume(); ["pointerdown", "keydown", "pointermove"].forEach(e => window.addEventListener(e, wake, { passive: true }));
  }
  get t() { return this.ctx!.currentTime; }
  private hiss(at: number, dur: number, f0: number, f1: number, q: number, gain: number, pan = 0) {
    const c = this.ctx!; const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const f = c.createBiquadFilter(); f.type = "bandpass"; f.Q.value = q; f.frequency.setValueAtTime(f0, at); f.frequency.exponentialRampToValueAtTime(f1, at + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(gain, at + dur * 0.25); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    const p = c.createStereoPanner(); p.pan.value = pan; s.connect(f).connect(g).connect(p); p.connect(this.out); p.connect(this.room);
    s.start(at, (at * 0.37) % 1.5); s.stop(at + dur + 0.05);
  }
  /** A soft string: struck felt, a few partials, a little detune. */
  note(midi: number, at: number, vel = 0.2, dur = 1.8, pan = 0, dark = 1) {
    const c = this.ctx!, f = 440 * 2 ** ((midi - 69) / 12), g = c.createGain(), lp = c.createBiquadFilter(), p = c.createStereoPanner();
    lp.type = "lowpass"; lp.frequency.setValueAtTime(Math.min(9000, f * 7 * dark), at); lp.frequency.exponentialRampToValueAtTime(Math.max(200, f * 1.6), at + dur * 0.7);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vel, at + 0.008); g.gain.exponentialRampToValueAtTime(vel * 0.35, at + 0.28); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    p.pan.value = pan;
    for (const [m, a, dt] of [[1, 1, -2], [1, 0.8, 2.5], [2, 0.28, 1], [3, 0.1, 0], [4.02, 0.05, 0]] as const) { const o = c.createOscillator(); o.type = m === 1 ? "triangle" : "sine"; o.frequency.value = f * m; o.detune.value = dt; const og = c.createGain(); og.gain.value = a * 0.5; o.connect(og).connect(lp); o.start(at); o.stop(at + dur + 0.05); }
    lp.connect(g).connect(p); p.connect(this.out); p.connect(this.room);
  }
  /** A held chord, slow to come and slow to go. */
  pad(midis: number[], at: number, dur: number, vel = 0.03, bright = 700) {
    const c = this.ctx!, g = c.createGain(), lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.Q.value = 0.4; lp.frequency.setValueAtTime(bright * 0.5, at); lp.frequency.linearRampToValueAtTime(bright, at + dur * 0.5); lp.frequency.linearRampToValueAtTime(bright * 0.45, at + dur + 1.2);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vel, at + Math.min(1.1, dur * 0.4)); g.gain.setValueAtTime(vel, at + dur * 0.8); g.gain.linearRampToValueAtTime(0, at + dur + 1.2);
    midis.forEach((m, i) => { for (const d of [-7, 6]) { const o = c.createOscillator(), p = c.createStereoPanner(); o.type = "sawtooth"; o.frequency.value = 440 * 2 ** ((m - 69) / 12); o.detune.value = d + i; p.pan.value = (d > 0 ? 1 : -1) * (0.25 + i * 0.1); o.connect(p).connect(lp); o.start(at); o.stop(at + dur + 1.3); } });
    lp.connect(g); g.connect(this.out); g.connect(this.room);
  }
  private knock(at: number, f: number, gain: number, pan = 0) {
    const c = this.ctx!, o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner(); o.frequency.setValueAtTime(f * 1.7, at); o.frequency.exponentialRampToValueAtTime(f, at + 0.03);
    g.gain.setValueAtTime(gain, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.09); p.pan.value = pan; o.connect(g).connect(p); p.connect(this.out); p.connect(this.room); o.start(at); o.stop(at + 0.1);
  }
  get live() { return this.on && this.ctx?.state === "running"; }
  tick(pan = 0, gain = 0.05) { if (!this.live) return; this.knock(this.t, 1500, gain, pan); this.hiss(this.t, 0.03, 4200, 3000, 2, gain * 0.7, pan); }
  private lastStitch = 0; private step = 0;
  /** The year going in: a tick for the needle, and a string that climbs with the months. */
  stitch(_n: number, x: number) {
    if (!this.live) return; const t = this.t; if (t - this.lastStitch < 0.085) return; this.lastStitch = t; const pan = x - 0.5;
    this.knock(t, 900 + 700 * x, 0.035, pan); this.hiss(t, 0.05, 2600, 4800, 2.5, 0.018, pan);
    const chord = [[50, 57, 62, 66, 69], [55, 59, 62, 67, 71], [47, 54, 59, 62, 66], [45, 57, 61, 64, 69]][Math.floor(x * 11.99) % 4];
    const s = this.step++; if (s % 2 === 0) this.note(chord[(s / 2) % 5] + (x > 0.5 && s % 4 === 0 ? 12 : 0), t, 0.07 + 0.05 * x, 1.5, pan);
  }
  /** The needle goes through, the thread is drawn after it. */
  sew() { if (!this.live) return; const t = this.t; this.knock(t, 620, 0.22); this.hiss(t + 0.03, 0.34, 900, 3600, 1.4, 0.11, -0.2); this.knock(t + 0.36, 420, 0.2, 0.15); this.note(this.next(), t + 0.36, 0.16, 2.4); this.note(this.last - 12, t + 0.37, 0.08, 2.6); }
  knot() { if (!this.live) return; const t = this.t; this.knock(t, 300, 0.22); this.knock(t + 0.09, 360, 0.15); this.note(this.next(), t + 0.1, 0.11, 1.8); }
  snip() { if (!this.live) return; const t = this.t; this.hiss(t, 0.05, 5200, 2600, 4, 0.22); this.hiss(t + 0.08, 0.04, 6200, 3600, 4, 0.16); }
  page() { if (!this.live) return; const t = this.t; this.hiss(t, 0.3, 1200, 5200, 0.7, 0.1, -0.3); this.hiss(t + 0.17, 0.2, 4200, 900, 0.8, 0.07, 0.3); this.knock(t + 0.33, 180, 0.12, 0.2); }
  bell() { if (!this.live) return; const t = this.t; [50, 57, 62, 66, 69, 74].forEach((m, i) => this.note(m, t + i * 0.07, 0.13, 4.5, (i - 2.5) * 0.15)); }
  low() { if (!this.live) return; const t = this.t; this.note(38, t, 0.3, 5, -0.1, 0.6); this.note(45, t + 0.02, 0.16, 5, 0.1, 0.6); this.note(53, t + 0.9, 0.1, 4, 0, 0.7); this.note(52, t + 1.9, 0.1, 4.5, 0, 0.7); }
  private scale = [62, 64, 66, 69, 71, 74, 76, 78, 81]; private n = 0; last = 62;
  next() { const walk = [0, 2, 4, 3, 5, 7, 6, 8]; this.last = this.scale[walk[this.n++ % walk.length]]; return this.last; }
}
export const sound = new Sound();
