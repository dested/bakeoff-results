/**
 * Procedural Web Audio API bio-acoustic and foley synthesizer.
 * Zero external audio assets — all sounds generated mathematically in real time:
 * - Warm laboratory tabletop room tone
 * - Organic ant chitin leg-pattering micro-grains
 * - Wood-on-plaster load sliding friction
 * - Rigid-body wall knock & acrylic edge scrape
 * - Subtle mechanical tension pulse during jams
 * - Warm marimba/kalimba chimes when Slit 1 and Slit 2 are cleared
 */

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;

  // Continuous foley nodes
  private glideGain: GainNode | null = null;
  private glideFilter: BiquadFilterNode | null = null;
  private scrapeGain: GainNode | null = null;
  private scrapeFilter: BiquadFilterNode | null = null;
  private tensionGain: GainNode | null = null;
  private bedGain: GainNode | null = null;

  private muted = false;
  private initialized = false;
  private lastKnockTime = 0;
  private patterAccum = 0;
  private lastThrough = 0;

  constructor(autoStart = false) {
    if (autoStart) {
      this.ensureStarted();
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(m ? 0 : 0.72, this.ctx.currentTime, 0.04);
    }
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    if (!this.muted) this.ensureStarted();
    return this.muted;
  }

  ensureStarted(): void {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.initialized) {
      try {
        this.ctx = new AudioCtx();
        this.buildGraph();
        this.initialized = true;
      } catch {
        return;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private buildGraph(): void {
    const ctx = this.ctx!;

    // Master compressor -> master gain -> destination
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 18;
    comp.ratio.value = 4;
    comp.attack.value = 0.008;
    comp.release.value = 0.14;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.72;
    comp.connect(this.masterGain);
    this.masterGain.connect(ctx.destination);

    // Pre-generate 3-second seamless pink/white noise buffer
    const sr = ctx.sampleRate;
    const len = sr * 3;
    const buf = ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
      b6 = white * 0.115926;
    }
    this.noiseBuf = buf;

    // 1. Subtle warm studio room tone + gentle organic harmonic air bed
    const roomSrc = ctx.createBufferSource();
    roomSrc.buffer = buf;
    roomSrc.loop = true;
    const roomFilter = ctx.createBiquadFilter();
    roomFilter.type = 'bandpass';
    roomFilter.frequency.value = 180;
    roomFilter.Q.value = 0.6;
    const roomGain = ctx.createGain();
    roomGain.gain.value = 0.09;
    roomSrc.connect(roomFilter);
    roomFilter.connect(roomGain);
    roomGain.connect(comp);
    roomSrc.start();

    // Soft warm acoustic drone (D2 + A2)
    this.bedGain = ctx.createGain();
    this.bedGain.gain.value = 0.018;
    const droneLP = ctx.createBiquadFilter();
    droneLP.type = 'lowpass';
    droneLP.frequency.value = 260;
    this.bedGain.connect(droneLP);
    droneLP.connect(comp);

    for (const freq of [73.42, 110.0, 146.83]) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const og = ctx.createGain();
      og.gain.value = freq < 100 ? 0.55 : freq < 130 ? 0.32 : 0.16;
      osc.connect(og);
      og.connect(this.bedGain);
      osc.start();
    }

    // 2. Wood-on-plaster load sliding friction
    const glideSrc = ctx.createBufferSource();
    glideSrc.buffer = buf;
    glideSrc.loop = true;
    this.glideFilter = ctx.createBiquadFilter();
    this.glideFilter.type = 'bandpass';
    this.glideFilter.frequency.value = 540;
    this.glideFilter.Q.value = 2.4;
    this.glideGain = ctx.createGain();
    this.glideGain.gain.value = 0;
    glideSrc.connect(this.glideFilter);
    this.glideFilter.connect(this.glideGain);
    this.glideGain.connect(comp);
    glideSrc.start();

    // 3. Acrylic wall contact scrape
    const scrapeSrc = ctx.createBufferSource();
    scrapeSrc.buffer = buf;
    scrapeSrc.loop = true;
    this.scrapeFilter = ctx.createBiquadFilter();
    this.scrapeFilter.type = 'bandpass';
    this.scrapeFilter.frequency.value = 1420;
    this.scrapeFilter.Q.value = 5.5;
    this.scrapeGain = ctx.createGain();
    this.scrapeGain.gain.value = 0;
    scrapeSrc.connect(this.scrapeFilter);
    this.scrapeFilter.connect(this.scrapeGain);
    this.scrapeGain.connect(comp);
    scrapeSrc.start();

    // 4. Subtle low-frequency tension pulse when crowd is jammed
    const tensionOsc = ctx.createOscillator();
    tensionOsc.type = 'triangle';
    tensionOsc.frequency.value = 64;
    const tensionLfo = ctx.createOscillator();
    tensionLfo.type = 'sine';
    tensionLfo.frequency.value = 2.1;
    const tensionLfoGain = ctx.createGain();
    tensionLfoGain.gain.value = 0.012;
    this.tensionGain = ctx.createGain();
    this.tensionGain.gain.value = 0;
    const tensionLP = ctx.createBiquadFilter();
    tensionLP.type = 'lowpass';
    tensionLP.frequency.value = 140;
    tensionOsc.connect(tensionLP);
    tensionLP.connect(this.tensionGain);
    tensionLfo.connect(tensionLfoGain);
    tensionLfoGain.connect(this.tensionGain.gain);
    this.tensionGain.connect(comp);
    tensionOsc.start();
    tensionLfo.start();
  }

  /** Reset slit-chime state when starting a new seed. */
  resetMilestones(through = 0): void {
    this.lastThrough = through;
  }

  /** Update continuous audio textures from current simulation telemetry (called once per render frame). */
  update(opts: {
    realDt: number;
    speedMult: number;
    loadSpeed: number;
    loadOmega: number;
    wallImpulse: number;
    wallSlideSpeed: number;
    antCount: number;
    searchingCount: number;
    avgStall: number;
    through: 0 | 1 | 2;
    paused: boolean;
  }): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') {
      this.lastThrough = opts.through;
      return;
    }

    const now = this.ctx.currentTime;
    const active = opts.paused ? 0 : 1;
    const speedNorm = Math.min(2.2, Math.sqrt(Math.max(1, opts.speedMult)));

    // 1. Wood-on-plaster glide
    const motion = opts.loadSpeed + Math.abs(opts.loadOmega) * 1.3;
    const targetGlide = active * Math.min(0.24, motion * 0.14 * (0.7 + 0.3 * speedNorm));
    this.glideGain!.gain.setTargetAtTime(targetGlide, now, 0.06);
    this.glideFilter!.frequency.setTargetAtTime(420 + Math.min(600, motion * 320), now, 0.08);

    // 2. Wall scrape
    const targetScrape = active * Math.min(0.14, opts.wallSlideSpeed * 0.16);
    this.scrapeGain!.gain.setTargetAtTime(targetScrape, now, 0.05);
    this.scrapeFilter!.frequency.setTargetAtTime(1250 + Math.min(700, opts.wallSlideSpeed * 650), now, 0.06);

    // 3. Subtle jam tension
    const jamLevel = Math.max(0, opts.avgStall - 0.22) * (motion < 0.35 ? 1 : 0.25);
    this.tensionGain!.gain.setTargetAtTime(active * Math.min(0.045, jamLevel * 0.07), now, 0.25);

    // 4. Warm ambient bed swells subtly with motion
    this.bedGain!.gain.setTargetAtTime(0.015 + active * Math.min(0.028, motion * 0.018), now, 0.3);

    // 5. Wall knock transient
    if (!opts.paused && opts.wallImpulse > 0.12 && now - this.lastKnockTime > 0.13) {
      this.playWallKnock(Math.min(1, opts.wallImpulse * 0.45));
      this.lastKnockTime = now;
    }

    // 6. Organic ant leg-pattering micro-grains
    if (!opts.paused && opts.antCount > 0) {
      const rate = Math.min(34, (6 + opts.antCount * 0.16 + opts.searchingCount * 0.12) * Math.min(1.6, speedNorm));
      this.patterAccum += opts.realDt * rate;
      let fired = 0;
      while (this.patterAccum >= 1 && fired < 3) {
        this.patterAccum -= 1;
        this.playChitinTick(0.014 + Math.random() * 0.018);
        fired++;
      }
      if (this.patterAccum > 3) this.patterAccum = 0;
    }

    // 7. Slit clearance chimes
    if (opts.through > this.lastThrough) {
      if (opts.through === 1) {
        this.playSlitChime(1);
      } else if (opts.through === 2) {
        this.playSlitChime(2);
      }
      this.lastThrough = opts.through;
    }
  }

  private playChitinTick(vol: number): void {
    const ctx = this.ctx!;
    if (!this.noiseBuf || !this.masterGain) return;
    const now = ctx.currentTime + Math.random() * 0.012;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 3400 + Math.random() * 3400;
    bp.Q.value = 3.2;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(vol, now + 0.002);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.014 + Math.random() * 0.01);

    src.connect(bp);
    bp.connect(env);
    env.connect(this.masterGain);
    const offset = Math.random() * 2.5;
    src.start(now, offset, 0.035);
  }

  private playWallKnock(strength: number): void {
    const ctx = this.ctx!;
    if (!this.masterGain) return;
    const now = ctx.currentTime;
    const baseFreq = 185 + Math.random() * 65;

    for (const [mult, decay, amp] of [
      [1.0, 0.075, 0.16 * strength],
      [2.38, 0.042, 0.07 * strength],
    ] as const) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * mult * 1.12, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * mult, now + 0.015);
      const env = ctx.createGain();
      env.gain.setValueAtTime(Math.max(0.0001, amp), now);
      env.gain.exponentialRampToValueAtTime(0.0001, now + decay);
      osc.connect(env);
      env.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + decay + 0.01);
    }
  }

  private playSlitChime(slit: 1 | 2): void {
    const ctx = this.ctx!;
    if (!this.masterGain) return;
    const now = ctx.currentTime;
    const notes =
      slit === 1
        ? [
            { freq: 293.66, delay: 0.0, dur: 1.3, vol: 0.14 },  // D4
            { freq: 440.0, delay: 0.11, dur: 1.5, vol: 0.12 },  // A4
          ]
        : [
            { freq: 293.66, delay: 0.0, dur: 2.2, vol: 0.15 },  // D4
            { freq: 369.99, delay: 0.10, dur: 2.3, vol: 0.13 }, // F#4
            { freq: 440.0, delay: 0.20, dur: 2.5, vol: 0.13 },  // A4
            { freq: 587.33, delay: 0.31, dur: 2.8, vol: 0.12 }, // D5
            { freq: 659.25, delay: 0.43, dur: 2.8, vol: 0.08 }, // E5
          ];

    for (const n of notes) {
      const t0 = now + n.delay;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = n.freq;

      const overtone = ctx.createOscillator();
      overtone.type = 'triangle';
      overtone.frequency.value = n.freq * 2;
      const ovGain = ctx.createGain();
      ovGain.gain.value = 0.16;

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(n.vol, t0 + 0.014);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + n.dur);

      osc.connect(env);
      overtone.connect(ovGain);
      ovGain.connect(env);
      env.connect(this.masterGain);

      osc.start(t0);
      overtone.start(t0);
      osc.stop(t0 + n.dur + 0.02);
      overtone.stop(t0 + n.dur + 0.02);
    }
  }

  /** Subtle organic tactile pop when user drops or removes an ant with the mouse. */
  playInteractiveBlip(kind: 'add' | 'remove'): void {
    this.ensureStarted();
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    const f0 = kind === 'add' ? 520 : 340;
    const f1 = kind === 'add' ? 740 : 210;
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(f1, now + 0.055);
    const env = ctxGain(this.ctx, 0.07, now, 0.065);
    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.075);
  }
}

function ctxGain(ctx: AudioContext, peak: number, start: number, dur: number): GainNode {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, start);
  g.gain.linearRampToValueAtTime(peak, start + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  return g;
}
