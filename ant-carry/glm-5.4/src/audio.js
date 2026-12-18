// audio.js — procedural sound: room tone, scuttling that follows the colony, a thump when the load knocks a wall, a chime per slit.
export class Sound {
  constructor() { this.ctx = null; this.on = true; this.ready = false; this.lastHit = 0; this.jam = 0; }
  start() {
    if (!this.on) return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      const ctx = this.ctx = new AC();
      const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = noise.getChannelData(0);
      let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = (b + 0.02 * w) / 1.02; d[i] = b * 3.5; }
      this.master = ctx.createGain(); this.master.gain.value = 0.9; this.master.connect(ctx.destination);
      // room tone
      const src = ctx.createBufferSource(); src.buffer = noise; src.loop = true;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260;
      this.tone = ctx.createGain(); this.tone.gain.value = 0.0;
      src.connect(lp).connect(this.tone).connect(this.master); src.start();
      // scuttle: white noise band-passed, gain follows activity
      const wn = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), wd = wn.getChannelData(0);
      for (let i = 0; i < wd.length; i++) wd[i] = Math.random() * 2 - 1;
      const src2 = ctx.createBufferSource(); src2.buffer = wn; src2.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3200; bp.Q.value = 0.7;
      this.scuttle = ctx.createGain(); this.scuttle.gain.value = 0;
      src2.connect(bp).connect(this.scuttle).connect(this.master); src2.start();
      // jam drone
      const o1 = ctx.createOscillator(); o1.type = 'sine'; o1.frequency.value = 55;
      const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = 82.4;
      this.drone = ctx.createGain(); this.drone.gain.value = 0;
      o1.connect(this.drone); o2.connect(this.drone); this.drone.connect(this.master); o1.start(); o2.start();
      this.noise = wn;
      this.ready = true;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }
  update(col, dt, pulling) {
    if (!this.ready || !this.on) return;
    const t = this.ctx.currentTime;
    const walk = col.counts().walk / 160;
    const act = Math.min(1, walk * 0.7 + pulling / 30 + Math.hypot(col.vx, col.vy) * 0.3);
    this.scuttle.gain.setTargetAtTime(0.012 + act * 0.035, t, 0.15);
    this.tone.gain.setTargetAtTime(0.05, t, 0.5);
    const speed = Math.hypot(col.vx, col.vy);
    this.jam = speed < 0.08 && col.contacts.length ? this.jam + dt : 0;
    this.drone.gain.setTargetAtTime(this.jam > 1.5 ? 0.035 : 0, t, 0.6);
  }
  hit(v) {
    if (!this.ready || !this.on) return;
    const t = this.ctx.currentTime; if (t - this.lastHit < 0.12) return; this.lastHit = t;
    const src = this.ctx.createBufferSource(); src.buffer = this.noise;
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 180;
    const g = this.ctx.createGain(); const amp = Math.min(0.5, 0.08 + v * 0.12);
    g.gain.setValueAtTime(amp, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    src.connect(lp).connect(g).connect(this.master); src.start(t, Math.random()); src.stop(t + 0.25);
  }
  chime(k) {
    if (!this.ready || !this.on) return;
    const t = this.ctx.currentTime;
    const notes = k >= 2 ? [523.25, 659.25, 783.99, 1046.5] : [k ? 659.25 : 523.25, k ? 783.99 : 659.25];
    notes.forEach((f, i) => {
      const o = this.ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
      const g = this.ctx.createGain(); const t0 = t + i * 0.16;
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.07, t0 + 0.03); g.gain.exponentialRampToValueAtTime(0.0008, t0 + 1.4);
      o.connect(g).connect(this.master); o.start(t0); o.stop(t0 + 1.5);
    });
  }
}
