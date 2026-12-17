// Procedural WebAudio: brown-noise water roar (gain/filter follow the flow),
// a soft ambient pad, and a chime when the maze is solved. No audio files.
export class AudioEngine {
  constructor() { this.ctx = null; this.started = false; }

  start() {
    if (this.started) { this.ctx && this.ctx.state === 'suspended' && this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    const ctx = this.ctx = new C();
    this.started = true;
    this.master = ctx.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(ctx.destination);

    // water: looped brown noise -> lowpass -> gain
    const len = 2 * ctx.sampleRate;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      d[i] = last * 3.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    this.waterFilter = ctx.createBiquadFilter();
    this.waterFilter.type = 'lowpass';
    this.waterFilter.frequency.value = 700;
    this.waterFilter.Q.value = 0.6;
    this.waterGain = ctx.createGain();
    this.waterGain.gain.value = 0.0;
    src.connect(this.waterFilter);
    this.waterFilter.connect(this.waterGain);
    this.waterGain.connect(this.master);
    src.start();

    // gentle pad
    const padGain = ctx.createGain(); padGain.gain.value = 0.045;
    const pf = ctx.createBiquadFilter(); pf.type = 'lowpass'; pf.frequency.value = 520;
    [110, 164.81, 220.5].forEach((fr, i) => {
      const o = ctx.createOscillator();
      o.type = 'sine'; o.frequency.value = fr; o.detune.value = (i - 1) * 5;
      const g = ctx.createGain(); g.gain.value = i === 2 ? 0.35 : 0.5;
      o.connect(g); g.connect(pf); o.start();
    });
    pf.connect(padGain); padGain.connect(this.master);

    // autoplay policy: keep trying to resume (film mode has no user gesture)
    const tryResume = () => { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); };
    this._timer = setInterval(tryResume, 400);
    tryResume();
    document.addEventListener('pointerdown', tryResume, { once: true });
    document.addEventListener('keydown', tryResume, { once: true });
  }

  setFlow(x) {
    if (!this.started || !this.ctx) return;
    const t = this.ctx.currentTime;
    const g = Math.min(0.55, 0.06 + x * 0.5);
    this.waterGain.gain.setTargetAtTime(g, t, 0.12);
    this.waterFilter.frequency.setTargetAtTime(500 + x * 2400, t, 0.2);
  }

  chime() {
    if (!this.started || !this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx, t = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((fr, i) => {
      const o = ctx.createOscillator();
      o.type = 'sine'; o.frequency.value = fr;
      const g = ctx.createGain();
      const t0 = t + i * 0.09;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.16, t0 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.8);
      o.connect(g); g.connect(this.master);
      o.start(t0); o.stop(t0 + 2.0);
    });
  }
}
