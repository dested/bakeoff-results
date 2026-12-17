// Synthesized ambient audio (no files). Starts by itself where autoplay allows.

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.started = false;
    this.lastThrough = 0;
    this.clickBudget = 0;
  }

  ensure() {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    const ctx = new AC();
    this.ctx = ctx;
    const master = ctx.createGain();
    master.gain.value = 0.55;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.knee.value = 22;
    comp.ratio.value = 6;
    comp.attack.value = 0.004;
    comp.release.value = 0.24;
    master.connect(comp);
    comp.connect(ctx.destination);
    this.master = master;

    // room tone: filtered noise
    const noiseBuf = this.noiseBuffer(2.5);
    const roomSrc = ctx.createBufferSource();
    roomSrc.buffer = noiseBuf; roomSrc.loop = true;
    const roomF = ctx.createBiquadFilter();
    roomF.type = 'lowpass'; roomF.frequency.value = 320; roomF.Q.value = 0.6;
    this.roomGain = ctx.createGain();
    this.roomGain.gain.value = 0.055;
    roomSrc.connect(roomF); roomF.connect(this.roomGain); this.roomGain.connect(master);
    roomSrc.start();

    // soft airy layer
    const airSrc = ctx.createBufferSource();
    airSrc.buffer = noiseBuf; airSrc.loop = true;
    const airF = ctx.createBiquadFilter();
    airF.type = 'bandpass'; airF.frequency.value = 1100; airF.Q.value = 0.5;
    this.airGain = ctx.createGain();
    this.airGain.gain.value = 0.012;
    airSrc.connect(airF); airF.connect(this.airGain); this.airGain.connect(master);
    airSrc.start();

    // scrape: bandpass noise driven by load-wall contact
    const scrSrc = ctx.createBufferSource();
    scrSrc.buffer = noiseBuf; scrSrc.loop = true;
    this.scrapeF = ctx.createBiquadFilter();
    this.scrapeF.type = 'bandpass'; this.scrapeF.frequency.value = 420; this.scrapeF.Q.value = 2.2;
    this.scrapeGain = ctx.createGain();
    this.scrapeGain.gain.value = 0;
    scrSrc.connect(this.scrapeF); this.scrapeF.connect(this.scrapeGain);
    this.scrapeGain.connect(master);
    scrSrc.start();

    // strain drone: two detuned oscillators
    this.droneGain = ctx.createGain();
    this.droneGain.gain.value = 0;
    const o1 = ctx.createOscillator(); o1.type = 'triangle'; o1.frequency.value = 54;
    const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = 81.5;
    const o3 = ctx.createOscillator(); o3.type = 'sine'; o3.frequency.value = 108.5;
    const dg = ctx.createGain();
    o1.connect(dg); o2.connect(dg); o3.connect(dg);
    dg.gain.value = 0.28;
    dg.connect(this.droneGain);
    this.droneGain.connect(master);
    o1.start(); o2.start(); o3.start();

    return ctx;
  }

  noiseBuffer(seconds) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 3.2;
    }
    return buf;
  }

  start() {
    const ctx = this.ensure();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    this.started = true;
    // keep trying if blocked
    if (!this._retry) {
      this._retry = setInterval(() => {
        if (this.ctx && this.ctx.state === 'suspended' && this.enabled) {
          this.ctx.resume().catch(() => {});
        }
      }, 2000);
    }
  }

  setEnabled(on) {
    this.enabled = on;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(on ? 0.55 : 0, t, 0.15);
    if (on && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  // called every frame with sim state
  update(sim, dt) {
    if (!this.ctx || !this.enabled || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;

    // contacts & speed drive scrape
    const speed = Math.hypot(sim.load.vx, sim.load.vy);
    const contact = sim.lastContactMag ? Math.min(1, sim.lastContactMag * 4) : 0;
    const scrape = Math.min(1, contact * (0.25 + Math.min(1, speed / 30)) * 1.6);
    this.scrapeGain.gain.setTargetAtTime(scrape * 0.16, t, 0.06);
    this.scrapeF.frequency.setTargetAtTime(300 + speed * 14, t, 0.12);

    // strain: average tension of pulling ants
    let tension = 0, np = 0;
    for (const a of sim.ants) {
      if (a.state === 'pull') { tension += a.tension / (a.Fmax || 26); np++; }
    }
    const meanT = np ? tension / np : 0;
    const load = np / Math.max(12, sim.ants.length * 0.35);
    this.droneGain.gain.setTargetAtTime(0.028 * meanT * Math.min(1, load), t, 0.25);

    // random tiny footfall clicks, rate scales with moving ants
    this.clickBudget += dt * 14 * Math.min(1, sim.ants.length / 60);
    if (this.clickBudget > 1) {
      this.clickBudget = 0;
      this.click(1400 + Math.random() * 900, 0.012 + Math.random() * 0.01);
    }

    // slit-cleared chime
    if (sim.through !== this.lastThrough) {
      this.lastThrough = sim.through;
      if (sim.through > 0) this.chime(sim.through);
    }
  }

  click(freq, gain) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.2;
    o.connect(f); f.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + 0.05);
  }

  chime(step) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const freqs = step === 1 ? [392, 523.25] : [523.25, 659.25, 783.99];
    freqs.forEach((fr, i) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = fr;
      const g = ctx.createGain();
      const t0 = t + i * 0.09;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.075, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.7);
      o.connect(g); g.connect(this.master);
      o.start(t0); o.stop(t0 + 0.8);
    });
  }
}
