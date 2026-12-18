// Generative sound: one drone voice per species (loudness follows its population,
// filter breathes with the simulation), sparse pentatonic "spores", and a sound per tool.

const PENTA = [0, 2, 4, 7, 9]; // D major pentatonic, relative to D
const D = 146.83;
const CHORDS = [
  [73.42, 110.0, 185.0, 329.63],
  [61.74, 92.5, 146.83, 220.0],
  [49.0, 73.42, 123.47, 185.0],
  [55.0, 82.41, 138.59, 246.94],
];
const note = (deg, oct) => D * Math.pow(2, oct + (PENTA[((deg % 5) + 5) % 5] + 12 * Math.floor(deg / 5)) / 12);

export class SlimeAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.pop = [0.25, 0.25, 0.25, 0.25];
    this.chord = 0;
    this.nextChord = 0;
    this.nextSpark = 0;
    this.lastTick = 0;
    this.swirl = null;
  }
  autostart() {
    this.unlock();
    // browsers may refuse until a gesture; keep trying quietly
    const iv = setInterval(() => {
      if (!this.ctx) this.unlock();
      else if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
      else clearInterval(iv);
    }, 500);
  }
  unlock() {
    if (!this.enabled) return;
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); return; }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    let ctx;
    try { ctx = new C({ latencyHint: 'playback' }); } catch { return; }
    this.ctx = ctx;
    ctx.resume().catch(() => {});
    const master = this.master = ctx.createGain();
    master.gain.value = 0;
    master.gain.setTargetAtTime(0.85, ctx.currentTime + 0.05, 1.2);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = 0.01; comp.release.value = 0.3;
    master.connect(comp).connect(ctx.destination);
    // reverb
    const rev = ctx.createConvolver();
    rev.buffer = this.impulse(4.2);
    this.rev = ctx.createGain(); this.rev.gain.value = 0.55;
    this.rev.connect(rev).connect(master);
    this.dry = ctx.createGain(); this.dry.gain.value = 0.8;
    this.dry.connect(master);
    // noise
    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noise = nb;
    // drones
    this.voices = [0, 1, 2, 3].map((s) => {
      const g = ctx.createGain(); g.gain.value = 0;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 400; f.Q.value = 2.5;
      const pan = ctx.createStereoPanner(); pan.pan.value = [-0.5, 0.45, -0.2, 0.3][s];
      const oscs = [-7, 7].map((det) => {
        const o = ctx.createOscillator();
        o.type = s === 3 ? 'triangle' : 'sawtooth';
        o.frequency.value = CHORDS[0][s];
        o.detune.value = det;
        o.connect(f); o.start();
        return o;
      });
      const sub = ctx.createOscillator(); sub.type = 'sine'; sub.frequency.value = CHORDS[0][s] / 2;
      const sg = ctx.createGain(); sg.gain.value = s === 0 ? 0.5 : 0.15; sub.connect(sg).connect(f); sub.start();
      f.connect(g).connect(pan);
      pan.connect(this.dry); pan.connect(this.rev);
      return { g, f, oscs, sub };
    });
    // swirl wind
    const ws = ctx.createBufferSource(); ws.buffer = nb; ws.loop = true;
    const wf = ctx.createBiquadFilter(); wf.type = 'bandpass'; wf.Q.value = 6; wf.frequency.value = 500;
    const wg = ctx.createGain(); wg.gain.value = 0;
    ws.connect(wf).connect(wg); wg.connect(this.dry); wg.connect(this.rev); ws.start();
    this.wind = { f: wf, g: wg };
  }
  impulse(sec) {
    const ctx = this.ctx, n = Math.floor(ctx.sampleRate * sec);
    const b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2);
    }
    return b;
  }
  toggle() {
    this.enabled = !this.enabled;
    if (!this.ctx) { if (this.enabled) this.unlock(); return; }
    this.master.gain.setTargetAtTime(this.enabled ? 0.85 : 0, this.ctx.currentTime, 0.2);
    if (this.enabled) this.ctx.resume();
  }
  get live() { return this.ctx && this.ctx.state === 'running' && this.enabled; }
  setPopulation(counts, N) {
    const tot = counts.reduce((a, b) => a + b, 0) || 1;
    this.pop = counts.map((c) => c / tot);
  }
  update(t) {
    if (!this.live) return;
    const ctx = this.ctx, now = ctx.currentTime;
    if (now - this.lastTick < 0.05) return;
    this.lastTick = now;
    if (now > this.nextChord) {
      this.chord = (this.chord + (this.nextChord === 0 ? 0 : 1)) % CHORDS.length;
      this.nextChord = now + 9;
      this.voices.forEach((v, s) => {
        const fr = CHORDS[this.chord][s];
        v.oscs.forEach((o) => o.frequency.setTargetAtTime(fr, now, 1.6));
        v.sub.frequency.setTargetAtTime(fr / 2, now, 1.6);
      });
    }
    this.voices.forEach((v, s) => {
      const br = Math.sin(t * 0.9 + s * 1.9); // same breathing as the shader
      const amp = 0.05 * Math.sqrt(Math.max(0.001, this.pop[s]) / 0.25) * (0.75 + 0.25 * br);
      v.g.gain.setTargetAtTime(amp, now, 0.3);
      v.f.frequency.setTargetAtTime(260 + 520 * (0.5 + 0.5 * br) * (1 + s * 0.35), now, 0.3);
    });
    if (now > this.nextSpark) {
      this.nextSpark = now + 0.25 + Math.random() * 1.4;
      const s = this.pickSpecies();
      this.bell(note(Math.floor(Math.random() * 8) + s, 1 + (s === 1 ? 1 : 0)), 0.035, (Math.random() - 0.5) * 1.4, 2.2);
    }
  }
  pickSpecies() {
    let r = Math.random(), s = 0;
    for (; s < 3; s++) { r -= this.pop[s]; if (r < 0) break; }
    return s;
  }
  bell(freq, amp, pan, dec = 1.4) {
    const ctx = this.ctx, t = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(amp, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
    const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan));
    g.connect(p); p.connect(this.dry); p.connect(this.rev);
    for (const [m, a] of [[1, 1], [2.76, 0.25], [5.4, 0.08]]) {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = freq * m;
      const og = ctx.createGain(); og.gain.value = a;
      o.connect(og).connect(g); o.start(t); o.stop(t + dec + 0.05);
    }
  }
  plop(freq, amp, pan) {
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(freq * 2.2, t);
    o.frequency.exponentialRampToValueAtTime(freq, t + 0.09);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    const p = ctx.createStereoPanner(); p.pan.value = pan;
    o.connect(g).connect(p); p.connect(this.dry); p.connect(this.rev);
    o.start(t); o.stop(t + 0.4);
  }
  whoosh(amp, freq, pan, dur = 0.25) {
    const ctx = this.ctx, t = ctx.currentTime;
    const s = ctx.createBufferSource(); s.buffer = this.noise;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.4;
    f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(freq * 0.4, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const p = ctx.createStereoPanner(); p.pan.value = pan;
    s.connect(f).connect(g).connect(p); p.connect(this.dry); p.connect(this.rev);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  strokeStart(tool, species, x) {
    if (!this.live) return;
    const pan = x * 2 - 1;
    if (tool === 4) this.plop(note(species * 2, -1), 0.3, pan);
    if (tool === 2) this.whoosh(0.35, 3200, pan, 0.3);
    if (tool === 1) this.bell(note(5 + Math.floor(Math.random() * 3), 0), 0.08, pan, 2.5);
    this.lastDrag = 0;
  }
  drag(tool, speed, x, y, species) {
    if (!this.live) return;
    const now = this.ctx.currentTime;
    const pan = x * 2 - 1;
    if (tool === 3) {
      this.wind.g.gain.setTargetAtTime(0.16, now, 0.15);
      this.wind.f.frequency.setTargetAtTime(300 + 900 * (0.5 + 0.5 * Math.sin(now * 2.2)), now, 0.1);
      return;
    }
    const gap = tool === 1 ? 0.13 : tool === 4 ? 0.075 : 0.06;
    if (now - (this.lastDrag || 0) < gap) return;
    this.lastDrag = now;
    if (tool === 1 && speed > 0.02) this.bell(note(Math.round((1 - y) * 9), 1), 0.045, pan, 1.8);
    if (tool === 2 && speed > 0.15) this.whoosh(Math.min(0.4, speed * 0.15), 1800 + speed * 900, pan, 0.18);
    if (tool === 4) this.plop(note(species * 2 + Math.floor(Math.random() * 5), 0), 0.12, pan);
  }
  strokeEnd() {
    if (!this.ctx) return;
    this.wind.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3);
  }
  event(name) {
    if (!this.live) return;
    if (name === 'reset') { for (let i = 0; i < 5; i++) setTimeout(() => this.bell(note(i * 2, 0), 0.06, (i - 2) * 0.3, 2.5), i * 90); }
  }
}
