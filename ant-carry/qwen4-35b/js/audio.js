export class Audio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.started = false;
    this.muted = false;
    this._lastThud = 0;
    this._prevThrough = 0;
    this._prevDelivered = false;
    this._droneGain = null;
  }

  async start() {
    if (this.started) { this.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.6;
      this.master.connect(this.ctx.destination);
      this._drone();
      this.started = true;
      this.resume();
      return true;
    } catch (e) {
      this.started = false;
      return false;
    }
  }

  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }

  _drone() {
    const t = this.ctx.currentTime;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.06, t + 2.5);
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 260;
    const o1 = this.ctx.createOscillator(); o1.type = 'sine'; o1.frequency.value = 55;
    const o2 = this.ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = 82.41;
    const o3 = this.ctx.createOscillator(); o3.type = 'sine'; o3.frequency.value = 110;
    const g3 = this.ctx.createGain(); g3.gain.value = 0.25;
    o1.connect(g); o2.connect(g); o3.connect(g3); g3.connect(g);
    g.connect(filt); filt.connect(this.master);
    o1.start(); o2.start(); o3.start();
    this._droneGain = g;
  }

  setActivity(level) {
    if (this._droneGain && this.ctx) {
      this._droneGain.gain.setTargetAtTime(0.045 + 0.05 * level, this.ctx.currentTime, 0.6);
    }
  }

  thud(strength) {
    if (!this.started || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this._lastThud < 0.085) return;
    this._lastThud = now;
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(120, now);
    o.frequency.exponentialRampToValueAtTime(42, now + 0.11);
    const g = this.ctx.createGain();
    const amp = Math.min(0.5, 0.1 + strength * 0.4);
    g.gain.setValueAtTime(amp, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    o.connect(g); g.connect(this.master);
    o.start(now); o.stop(now + 0.16);
  }

  chime(freqs) {
    if (!this.started || this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    freqs.forEach((f, i) => {
      const o = this.ctx.createOscillator();
      o.type = 'triangle'; o.frequency.value = f;
      const g = this.ctx.createGain();
      const st = t + i * 0.13;
      g.gain.setValueAtTime(0.0001, st);
      g.gain.exponentialRampToValueAtTime(0.16, st + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.6);
      o.connect(g); g.connect(this.master);
      o.start(st); o.stop(st + 0.65);
    });
  }

  update(sim) {
    if (!this.started || this.muted || !this.ctx) return;
    if (sim.lastHit > 0.06) this.thud(sim.lastHit);
    if (sim.through > this._prevThrough) {
      this.chime(sim.through >= 2 ? [523.25, 659.25, 783.99, 1046.5] : [523.25, 783.99]);
      this._prevThrough = sim.through;
    }
    if (sim.delivered && !this._prevDelivered) {
      this.chime([659.25, 783.99, 1046.5, 1318.5]);
      this._prevDelivered = true;
    }
    this.setActivity(Math.min(1, sim.stats.hauling / 120));
  }

  resetEvents() {
    this._prevThrough = 0;
    this._prevDelivered = false;
    this._lastThud = 0;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.6;
    return this.muted;
  }
}