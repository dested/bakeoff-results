// Procedural Web Audio hydro-acoustic synthesizer:
// Models real conduit flow rumble, aerated waterfall hiss, Minnaert resonant bubbles,
// stone-tank acoustic convolution reverb, and crystalline breakthrough water-bowl chimes.

export class HydroAudioEngine {
  constructor() {
    this.ctx = null;
    this.started = false;
    this.muted = false;
    this.bubbleTimer = 0;
    this.lastTime = 0;
    this.masterGain = null;
  }

  _createNoiseBuffer(ctx, durationSec = 4.0, color = 'pink') {
    const len = Math.floor(ctx.sampleRate * durationSec);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      let brown = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        if (color === 'pink') {
          b0 = 0.99886 * b0 + w * 0.0555179;
          b1 = 0.99332 * b1 + w * 0.0750759;
          b2 = 0.96900 * b2 + w * 0.1538520;
          b3 = 0.86650 * b3 + w * 0.3104856;
          b4 = 0.55000 * b4 + w * 0.5329522;
          b5 = -0.7616 * b5 - w * 0.0168980;
          data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.09;
          b6 = w * 0.115926;
        } else {
          brown = (brown + 0.03 * w) / 1.03;
          data[i] = brown * 2.4;
        }
      }
      // Crossfade last 2048 samples with start for clickless looping
      const xf = 2048;
      for (let i = 0; i < xf; i++) {
        const t = i / xf;
        data[len - xf + i] = data[len - xf + i] * (1 - t) + data[i] * t;
      }
    }
    return buf;
  }

  _createReverbIR(ctx, durationSec = 1.45) {
    const len = Math.floor(ctx.sampleRate * durationSec);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / ctx.sampleRate;
        const env = Math.exp(-t * 3.6) * (1.0 - Math.exp(-t * 140.0));
        const n = (Math.random() * 2 - 1) * env;
        lp = lp * 0.65 + n * 0.35;
        d[i] = lp * 0.7;
      }
    }
    return ir;
  }

  async start() {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') {
        try { await this.ctx.resume(); } catch {}
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    // Master bus + gentle DynamicsCompressor limiter
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.knee.value = 18;
    comp.ratio.value = 5;
    comp.attack.value = 0.006;
    comp.release.value = 0.18;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0.0 : 0.72;
    this.masterGain.connect(comp);
    comp.connect(ctx.destination);

    // Stone-tank reverb send
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this._createReverbIR(ctx, 1.35);
    this.reverbGain = ctx.createGain();
    this.reverbGain.gain.value = 0.34;
    this.reverb.connect(this.reverbGain);
    this.reverbGain.connect(this.masterGain);

    const pinkBuf = this._createNoiseBuffer(ctx, 4.0, 'pink');
    const brownBuf = this._createNoiseBuffer(ctx, 4.0, 'brown');

    // Layer 1: Deep Hydraulic Conduit Rumble
    const rumSrc = ctx.createBufferSource();
    rumSrc.buffer = brownBuf;
    rumSrc.loop = true;
    this.rumbleFilter = ctx.createBiquadFilter();
    this.rumbleFilter.type = 'lowpass';
    this.rumbleFilter.frequency.value = 210;
    this.rumbleFilter.Q.value = 1.1;
    this.rumbleGain = ctx.createGain();
    this.rumbleGain.gain.value = 0.001;
    rumSrc.connect(this.rumbleFilter);
    this.rumbleFilter.connect(this.rumbleGain);
    this.rumbleGain.connect(this.masterGain);
    this.rumbleGain.connect(this.reverb);
    rumSrc.start();

    // Layer 2: Pouring Jet & Waterfall Cascade Shimmer (dual modulated bandpasses)
    const casSrc = ctx.createBufferSource();
    casSrc.buffer = pinkBuf;
    casSrc.loop = true;
    this.cascadeFilter = ctx.createBiquadFilter();
    this.cascadeFilter.type = 'bandpass';
    this.cascadeFilter.frequency.value = 1150;
    this.cascadeFilter.Q.value = 0.75;
    this.cascadeGain = ctx.createGain();
    this.cascadeGain.gain.value = 0.001;
    casSrc.connect(this.cascadeFilter);
    this.cascadeFilter.connect(this.cascadeGain);
    this.cascadeGain.connect(this.masterGain);
    this.cascadeGain.connect(this.reverb);
    casSrc.start();

    // Layer 3: Exit Spillway Rush (brighter high-air spray on breakthrough!)
    const exitSrc = ctx.createBufferSource();
    exitSrc.buffer = pinkBuf;
    exitSrc.loop = true;
    this.exitFilter = ctx.createBiquadFilter();
    this.exitFilter.type = 'bandpass';
    this.exitFilter.frequency.value = 2200;
    this.exitFilter.Q.value = 0.65;
    this.exitGain = ctx.createGain();
    this.exitGain.gain.value = 0.0001;
    exitSrc.connect(this.exitFilter);
    this.exitFilter.connect(this.exitGain);
    this.exitGain.connect(this.masterGain);
    this.exitGain.connect(this.reverb);
    exitSrc.start();

    // Subtle organic LFO modulating cascade filter cutoff so water breathes naturally
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.37;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain);
    lfoGain.connect(this.cascadeFilter.frequency);
    lfo.start();

    this.started = true;
    this.lastTime = performance.now();
    if (ctx.state === 'suspended') {
      try { await ctx.resume(); } catch {}
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0.0 : 0.72, this.ctx.currentTime, 0.04);
    }
  }

  // Minnaert resonant water bubble (characteristic ascending-pitch liquid chirp!)
  _spawnBubble(energy, panVal = 0) {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const pan = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;

    // Smaller bubbles -> higher pitch (480Hz - 1950Hz)
    const f0 = 460 + Math.pow(Math.random(), 1.55) * 1550;
    const dur = 0.028 + Math.random() * 0.048;
    const amp = (0.015 + Math.random() * 0.032) * Math.min(1.2, 0.35 + energy);

    osc.type = 'sine';
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(f0 * (1.28 + Math.random() * 0.25), now + dur);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(amp, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    if (pan) {
      pan.pan.value = Math.max(-0.85, Math.min(0.85, panVal));
      osc.connect(gain);
      gain.connect(pan);
      pan.connect(this.masterGain);
      pan.connect(this.reverb);
    } else {
      osc.connect(gain);
      gain.connect(this.masterGain);
      gain.connect(this.reverb);
    }

    osc.start(now);
    osc.stop(now + dur + 0.01);
  }

  // Harmonic singing-water-bowl bloom when water first breaks out the maze exit!
  playBreakthroughChime() {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
    const now = this.ctx.currentTime;
    // Luminous D-major-9 crystalline water chord
    const notes = [293.66, 440.0, 587.33, 659.25, 739.99, 880.0];
    notes.forEach((freq, idx) => {
      const t0 = now + idx * 0.075;
      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc2.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t0);
      osc2.frequency.setValueAtTime(freq * 2.003, t0);

      const g2 = this.ctx.createGain();
      g2.gain.value = 0.14;
      osc.connect(g);
      osc2.connect(g2);
      g2.connect(g);

      const peak = 0.085 / Math.sqrt(idx + 1);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(peak, t0 + 0.035);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.4);

      g.connect(this.masterGain);
      g.connect(this.reverb);
      osc.start(t0);
      osc2.start(t0);
      osc.stop(t0 + 2.5);
      osc2.stop(t0 + 2.5);
    });
  }

  // Soft liquid shimmer when launching a Fluorescein Tracer Pulse
  playDyePulseCue() {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const t0 = now + idx * 0.055;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.03, t0 + 0.55);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.045, t0 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.75);
      osc.connect(g);
      g.connect(this.reverb);
      g.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.8);
    });
  }

  // Tactile stone-carve thud when breaching a wall
  playBreachCue() {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.16);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(g);
    g.connect(this.masterGain);
    g.connect(this.reverb);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  update(stats, faucetOn, paused) {
    if (!this.started || !this.ctx || this.ctx.state !== 'running') return;
    const nowMs = performance.now();
    const dt = Math.min(0.1, (nowMs - this.lastTime) / 1000);
    this.lastTime = nowMs;

    const t = this.ctx.currentTime;
    if (paused) {
      this.rumbleGain.gain.setTargetAtTime(0.001, t, 0.08);
      this.cascadeGain.gain.setTargetAtTime(0.001, t, 0.08);
      this.exitGain.gain.setTargetAtTime(0.0001, t, 0.08);
      return;
    }

    const fillFrac = Math.min(1.0, stats.liveParticles / Math.max(1, stats.maxParticles * 0.65));
    const speedNorm = Math.min(1.0, stats.avgSpeed / 46.0);
    const splash = Math.min(1.0, stats.splashEnergy);
    const exitNorm = Math.min(1.0, stats.exitedPerSec / 18000.0);

    // Smoothly sculpt continuous hydro-acoustic layers from real simulation telemetry
    const rumbleLevel = (0.04 + 0.26 * fillFrac * (0.35 + 0.65 * speedNorm)) * (faucetOn || fillFrac > 0.02 ? 1.0 : 0.2);
    const rumbleCutoff = 140 + 260 * speedNorm + 80 * splash;
    this.rumbleGain.gain.setTargetAtTime(rumbleLevel, t, 0.09);
    this.rumbleFilter.frequency.setTargetAtTime(rumbleCutoff, t, 0.1);

    const cascadeLevel = (faucetOn ? 0.09 : 0.0) + 0.19 * splash * (0.4 + 0.6 * fillFrac);
    const cascadeFreq = 860 + 950 * splash + 320 * speedNorm;
    this.cascadeGain.gain.setTargetAtTime(cascadeLevel, t, 0.08);
    this.cascadeFilter.frequency.setTargetAtTime(cascadeFreq, t, 0.12);

    const exitLevel = exitNorm * 0.18;
    this.exitGain.gain.setTargetAtTime(Math.max(0.0001, exitLevel), t, 0.08);

    // Trigger natural Minnaert babbling water bubbles synced to live turbulence & splashes!
    const bubbleRate = (faucetOn ? 5.5 : 0.5) + splash * 14.0 + exitNorm * 10.0;
    this.bubbleTimer -= dt * bubbleRate;
    if (this.bubbleTimer <= 0) {
      this.bubbleTimer = 0.5 + Math.random() * 1.1;
      const pan = (Math.random() * 2 - 1) * 0.72;
      this._spawnBubble(splash + (faucetOn ? 0.25 : 0.0), pan);
    }
  }

  destroy() {
    if (this.ctx) {
      try { this.ctx.close(); } catch {}
      this.ctx = null;
    }
    this.started = false;
  }
}
