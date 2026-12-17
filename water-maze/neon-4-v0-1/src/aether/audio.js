// Pure WebAudio Harmonic Resonance Synthesizer synced live to AetherWave frequency & mode

export class HarmonicAudio {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.nodes = null;
  }

  enable(freqHz = 260) {
    if (this.enabled) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.value = 0.0001;

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 900;
      filter.Q.value = 3.2;

      // Fundamental warm sine + perfect 5th harmonic + shimmering octave crystal overtone
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const osc3 = ctx.createOscillator();
      osc1.type = "sine";
      osc2.type = "triangle";
      osc3.type = "sine";

      const g1 = ctx.createGain();
      const g2 = ctx.createGain();
      const g3 = ctx.createGain();
      g1.gain.value = 0.45;
      g2.gain.value = 0.14;
      g3.gain.value = 0.12;

      osc1.connect(g1).connect(filter);
      osc2.connect(g2).connect(filter);
      osc3.connect(g3).connect(filter);
      filter.connect(master).connect(ctx.destination);

      osc1.start();
      osc2.start();
      osc3.start();

      this.ctx = ctx;
      this.nodes = { master, filter, osc1, osc2, osc3 };
    }

    if (this.ctx.state === "suspended") {
      this.ctx.resume();
    }
    this.enabled = true;
    this.update(freqHz, 1.0);
    this.nodes.master.gain.setTargetAtTime(0.11, this.ctx.currentTime, 0.15);
  }

  update(freqHz, intensity = 1.0) {
    if (!this.enabled || !this.ctx || !this.nodes) return;
    const t = this.ctx.currentTime;
    const base = Math.max(65, Math.min(720, freqHz * 0.5));
    this.nodes.osc1.frequency.setTargetAtTime(base, t, 0.06);
    this.nodes.osc2.frequency.setTargetAtTime(base * 1.498, t, 0.06); // Just 5th
    this.nodes.osc3.frequency.setTargetAtTime(base * 2.004, t, 0.06); // Warm detuned octave
    this.nodes.filter.frequency.setTargetAtTime(420 + base * 2.6 * intensity, t, 0.08);
  }

  pulse() {
    if (!this.enabled || !this.ctx || !this.nodes) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(44, t + 0.32);
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.38);
  }

  disable() {
    if (!this.enabled || !this.ctx || !this.nodes) return;
    this.enabled = false;
    this.nodes.master.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.12);
  }

  dispose() {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.nodes = null;
      this.enabled = false;
    }
  }
}
