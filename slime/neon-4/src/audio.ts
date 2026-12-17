import type { BrushState, ToolName } from './types';

// D Lydian / Dreamy aquatic harmonic scale (Hz)
const SCALE_HZ = [
  293.66, // D4
  329.63, // E4
  369.99, // F#4
  440.00, // A4
  493.88, // B4
  554.37, // C#5
  587.33, // D5
  659.25, // E5
  739.99, // F#5
  880.00, // A5
];

export class SlimeAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryBus: GainNode | null = null;
  private reverbSend: GainNode | null = null;
  private droneFilter: BiquadFilterNode | null = null;
  private pulseGain: GainNode | null = null;
  private swirlFilter: BiquadFilterNode | null = null;
  private swirlGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private initialized = false;
  private muted = false;
  private nextChimeAt = 0;
  private lastFoleyAt = 0;
  private lastTool: ToolName | null = null;
  private feedStep = 0;

  isMuted(): boolean {
    return this.muted;
  }

  isRunning(): boolean {
    return this.ctx?.state === 'running';
  }

  /**
   * Attempts to initialize and resume the procedural audio engine.
   * Safe to call on page load (for ?film=1) and again on user gestures.
   */
  unlock(fadeSec: number = 1.2): void {
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
      }
      if (!this.initialized) {
        this.buildGraph(fadeSec);
        this.initialized = true;
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
    } catch {
      // Ignore audio failures gracefully in restricted headless environments
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(muted ? 0.0 : 0.56, now, 0.12);
  }

  toggleMute(): boolean {
    if (!this.initialized) {
      this.muted = false;
      this.unlock(0.5);
      return false;
    }
    this.setMuted(!this.muted);
    return this.muted;
  }

  private buildGraph(fadeSec: number): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;

    // Gentle master dynamics compressor to keep sound silky & never clipping
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 18;
    comp.ratio.value = 4;
    comp.attack.value = 0.015;
    comp.release.value = 0.25;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    if (!this.muted) {
      master.gain.exponentialRampToValueAtTime(0.56, now + Math.max(0.15, fadeSec));
    }
    master.connect(comp);
    comp.connect(ctx.destination);
    this.masterGain = master;

    const dry = ctx.createGain();
    dry.gain.value = 0.72;
    dry.connect(master);
    this.dryBus = dry;

    // Procedural silky aquatic stereo convolver reverb
    const convolver = ctx.createConvolver();
    convolver.buffer = this.createReverbIR(ctx, 2.7, 2.9);

    const revFilter = ctx.createBiquadFilter();
    revFilter.type = 'lowpass';
    revFilter.frequency.value = 2600;

    const revGain = ctx.createGain();
    revGain.gain.value = 0.52;

    const revSend = ctx.createGain();
    revSend.gain.value = 0.85;
    revSend.connect(convolver);
    convolver.connect(revFilter);
    revFilter.connect(revGain);
    revGain.connect(master);
    this.reverbSend = revSend;

    // Pre-generate 2s filtered white noise buffer for fluid/cut textures
    this.noiseBuffer = this.createNoiseBuffer(ctx, 2.0);

    // --- 1. Deep Warm Agar Harmonic Drone (D2, A2, E3, F#3) ---
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 260;
    droneFilter.Q.value = 1.6;

    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.21;
    droneFilter.connect(droneGain);
    droneGain.connect(dry);
    droneGain.connect(revSend);
    this.droneFilter = droneFilter;

    const droneNotes: [number, OscillatorType, number, number][] = [
      [73.42, 'sine', 0.42, -0.12],     // D2 warm sub
      [73.68, 'triangle', 0.14, 0.12],  // D2 detuned shimmer
      [110.00, 'sine', 0.25, -0.22],    // A2 fifth
      [164.81, 'sine', 0.14, 0.24],     // E3 ninth
      [185.00, 'triangle', 0.08, -0.06],// F#3 major third
    ];

    for (const [freq, type, amp, pan] of droneNotes) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = amp;
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      osc.connect(g);
      g.connect(p);
      p.connect(droneFilter);
      osc.start(now);
    }

    // --- 2. Synchronized Peristaltic Heartbeat Voice (Carminia rhythm) ---
    const pulseOsc = ctx.createOscillator();
    pulseOsc.type = 'sine';
    pulseOsc.frequency.value = 55.0; // A1 soft warm throb
    const pulseOsc2 = ctx.createOscillator();
    pulseOsc2.type = 'triangle';
    pulseOsc2.frequency.value = 110.0;

    const pulseLp = ctx.createBiquadFilter();
    pulseLp.type = 'lowpass';
    pulseLp.frequency.value = 150;
    pulseLp.Q.value = 2.5;

    const pulseGain = ctx.createGain();
    pulseGain.gain.value = 0.0;

    pulseOsc.connect(pulseLp);
    pulseOsc2.connect(pulseLp);
    pulseLp.connect(pulseGain);
    pulseGain.connect(dry);
    pulseGain.connect(revSend);
    pulseOsc.start(now);
    pulseOsc2.start(now);
    this.pulseGain = pulseGain;

    // --- 3. Continuous Fluid Swirl Bed (activated dynamically when swirling) ---
    const swirlSrc = ctx.createBufferSource();
    swirlSrc.buffer = this.noiseBuffer;
    swirlSrc.loop = true;

    const swirlFilter = ctx.createBiquadFilter();
    swirlFilter.type = 'bandpass';
    swirlFilter.frequency.value = 420;
    swirlFilter.Q.value = 3.2;

    const swirlGain = ctx.createGain();
    swirlGain.gain.value = 0.0;

    swirlSrc.connect(swirlFilter);
    swirlFilter.connect(swirlGain);
    swirlGain.connect(dry);
    swirlGain.connect(revSend);
    swirlSrc.start(now);
    this.swirlFilter = swirlFilter;
    this.swirlGain = swirlGain;

    this.nextChimeAt = now + 0.8;
  }

  private createReverbIR(ctx: AudioContext, durationSec: number, decay: number): AudioBuffer {
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * durationSec);
    const buf = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let prev = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const env = Math.pow(1 - t, decay) * Math.min(1, i / (rate * 0.025));
        const white = Math.random() * 2 - 1;
        // One-pole lowpass smooths harsh top-end into silky aquatic bloom
        prev = prev * 0.58 + white * 0.42;
        data[i] = prev * env;
      }
    }
    return buf;
  }

  private createNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      // Soft pink-ish aquatic noise
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.14) * 1.4;
    }
    return buf;
  }

  update(time: number, brush: BrushState, pulseFreq: number): void {
    if (!this.ctx || !this.initialized || this.muted) return;
    if (this.ctx.state !== 'running') {
      // Gentle auto-retry when context can resume (e.g. film mode startup)
      void this.ctx.resume().catch(() => {});
      return;
    }

    const now = this.ctx.currentTime;

    // 1. Modulate drone warmth gently over time + brush activity
    const breath = 0.5 + 0.5 * Math.sin(time * 0.23);
    const actBoost = brush.active ? 190 : 0;
    this.droneFilter?.frequency.setTargetAtTime(195 + breath * 145 + actBoost, now, 0.25);

    // 2. Sync peristaltic sub-throb to Carminia's visual pulse wave!
    const pulseWave = Math.pow(0.5 + 0.5 * Math.sin(time * pulseFreq), 2.8);
    this.pulseGain?.gain.setTargetAtTime(0.02 + pulseWave * 0.095, now, 0.06);

    // 3. Organic ambient bioluminescent chimes (sparse, atmospheric, meditative)
    if (now >= this.nextChimeAt) {
      const idx = Math.floor(Math.random() * SCALE_HZ.length);
      const pan = (Math.random() - 0.5) * 1.3;
      const vol = 0.045 + Math.random() * 0.04;
      this.playGlassChime(SCALE_HZ[idx], vol, 1.8 + Math.random() * 1.6, pan);
      this.nextChimeAt = now + (brush.active ? 0.65 : 1.05) + Math.random() * 1.4;
    }

    // 4. Tactile interactive brush foley
    const speed = Math.hypot(brush.velX, brush.velY);
    if (brush.active && brush.tool === 'swirl') {
      const targetFreq = 260 + Math.min(speed * 26, 1300);
      const targetGain = Math.min(0.24, 0.06 + speed * 0.008);
      this.swirlFilter?.frequency.setTargetAtTime(targetFreq, now, 0.05);
      this.swirlGain?.gain.setTargetAtTime(targetGain, now, 0.07);
    } else {
      this.swirlGain?.gain.setTargetAtTime(0.0, now, 0.12);
    }

    if (brush.active) {
      const pan = (brush.currX - 0.5) * 1.5;
      const justStarted = this.lastTool !== brush.tool;
      const minGap =
        brush.tool === 'feed'
          ? 0.09
          : brush.tool === 'cut'
          ? 0.075
          : brush.tool === 'seed'
          ? 0.13
          : brush.tool === 'pulse'
          ? 0.22
          : 0.25;

      if (justStarted || now - this.lastFoleyAt >= minGap) {
        this.lastFoleyAt = now;
        if (brush.tool === 'feed') {
          const noteIdx = this.feedStep % SCALE_HZ.length;
          this.feedStep++;
          this.playDroplet(SCALE_HZ[noteIdx] * (1.0 + (1 - brush.currY) * 0.25), pan);
        } else if (brush.tool === 'cut') {
          this.playCutSlice(pan, Math.min(1, 0.35 + speed * 0.03));
        } else if (brush.tool === 'seed') {
          this.playSeedBloom(brush.seedSpecies, pan);
        } else if (brush.tool === 'pulse') {
          this.playSonarPulse(pan);
        }
      }
      this.lastTool = brush.tool;
    } else {
      this.lastTool = null;
    }
  }

  private playGlassChime(freq: number, volume: number, dur: number, pan: number): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    // Subtle harmonic overtone for crystalline bioluminescence
    const over = ctx.createOscillator();
    over.type = 'sine';
    over.frequency.setValueAtTime(freq * 2.002, now);
    const overGain = ctx.createGain();
    overGain.gain.setValueAtTime(0.18, now);
    overGain.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.45);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(volume, now + 0.025);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-0.9, Math.min(0.9, pan));

    osc.connect(env);
    over.connect(overGain);
    overGain.connect(env);
    env.connect(p);
    p.connect(this.dryBus!);
    p.connect(this.reverbSend!);

    osc.start(now);
    over.start(now);
    osc.stop(now + dur + 0.05);
    over.stop(now + dur + 0.05);
  }

  private playDroplet(freq: number, pan: number): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    // Gentle rising pitch envelope sounds like a delicate bioluminescent liquid droplet!
    osc.frequency.setValueAtTime(freq * 0.86, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.06, now + 0.085);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.075, now + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);

    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-0.9, Math.min(0.9, pan));

    osc.connect(env);
    env.connect(p);
    p.connect(this.dryBus!);
    p.connect(this.reverbSend!);

    osc.start(now);
    osc.stop(now + 0.4);
  }

  private playCutSlice(pan: number, intensity: number): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;

    // Short tactile filtered membrane slice + subtle warm low pluck
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1450 + Math.random() * 650, now);
      bp.frequency.exponentialRampToValueAtTime(420, now + 0.14);
      bp.Q.value = 3.5;

      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.linearRampToValueAtTime(0.11 * intensity, now + 0.012);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-0.9, Math.min(0.9, pan));

      src.connect(bp);
      bp.connect(ng);
      ng.connect(p);
      p.connect(this.dryBus!);
      p.connect(this.reverbSend!);
      src.start(now, Math.random() * 0.8, 0.18);
    }

    // Muted warm tension snap
    const snap = ctx.createOscillator();
    snap.type = 'triangle';
    snap.frequency.setValueAtTime(195 + Math.random() * 45, now);
    snap.frequency.exponentialRampToValueAtTime(92, now + 0.12);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.0001, now);
    sg.gain.linearRampToValueAtTime(0.065 * intensity, now + 0.008);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    snap.connect(sg);
    sg.connect(this.dryBus!);
    snap.start(now);
    snap.stop(now + 0.16);
  }

  private playSeedBloom(seedSpecies: number, pan: number): void {
    // Distinct harmonic interval per seeded species!
    const rootBySpecies = [293.66, 440.0, 220.0, 369.99, 329.63];
    const base = rootBySpecies[Math.min(4, Math.max(0, seedSpecies))];
    const jitter = 0.98 + Math.random() * 0.04;
    this.playGlassChime(base * jitter, 0.065, 0.9, pan - 0.15);
    this.playGlassChime(base * 1.498 * jitter, 0.045, 1.1, pan + 0.15);
  }

  private playSonarPulse(pan: number): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;

    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(146.83, now); // D3
    sub.frequency.exponentialRampToValueAtTime(62.0, now + 0.42);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);

    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-0.9, Math.min(0.9, pan));

    sub.connect(g);
    g.connect(p);
    p.connect(this.dryBus!);
    p.connect(this.reverbSend!);
    sub.start(now);
    sub.stop(now + 0.78);

    // Shimmering high harmonic ring
    this.playGlassChime(587.33, 0.06, 1.35, pan);
  }
}
