import { CaptureEvent, LaunchEvent, SparkEvent, WORLD_W } from '../sim/types';

// D Lydian celestial pentatonic / harmonic tuning (warm, serene, never dissonant)
const HARP_NOTES = [
  293.66, // D4
  329.63, // E4
  369.99, // F#4
  440.0,  // A4
  493.88, // B4
  554.37, // C#5
  587.33, // D5
  659.25, // E5
  739.99, // F#5
  880.0,  // A5
];

const SPARK_NOTES = [
  659.25,  // E5
  739.99,  // F#5
  880.0,   // A5
  987.77,  // B5
  1108.73, // C#6
  1174.66, // D6
  1318.51, // E6
];

export class Soundscape {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private convolver: ConvolverNode | null = null;
  private padFilter: BiquadFilterNode | null = null;
  private padGain: GainNode | null = null;

  private started = false;
  private muted = false;
  private lastLaunchSound = 0;
  private lastSparkSound = 0;
  private pendingSparks = 0;
  private sparkXSum = 0;
  private battleSmooth = 0;
  private noteStep = 0;

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(m ? 0 : 0.78, this.ctx.currentTime, 0.08);
    }
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  /** Safe to call repeatedly (on startup in film mode or on first user gesture). */
  ensureStarted(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return;
      }
      this.setupGraph();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private setupGraph(): void {
    const ctx = this.ctx;
    if (!ctx || this.started) return;
    this.started = true;

    // Gentle master dynamics compressor to ensure serene, silky headroom even in huge 500-unit clashes
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 18;
    comp.ratio.value = 3.5;
    comp.attack.value = 0.015;
    comp.release.value = 0.25;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.78;

    this.dryGain = ctx.createGain();
    this.dryGain.gain.value = 0.72;

    this.wetGain = ctx.createGain();
    this.wetGain.gain.value = 0.44;

    // Procedural stereo celestial hall reverb impulse (2.5s silky decay)
    this.convolver = ctx.createConvolver();
    this.convolver.buffer = this.buildReverbImpulse(ctx, 2.5, 2.7);

    this.dryGain.connect(comp);
    this.wetGain.connect(this.convolver);
    this.convolver.connect(comp);
    comp.connect(this.masterGain);
    this.masterGain.connect(ctx.destination);

    // Whisper-quiet cosmic harmonic pad bed (D2 + A2 + F#3 warm breathing chord)
    this.padFilter = ctx.createBiquadFilter();
    this.padFilter.type = 'lowpass';
    this.padFilter.frequency.value = 380;
    this.padFilter.Q.value = 0.7;

    this.padGain = ctx.createGain();
    this.padGain.gain.value = 0.0001;
    // Gentle fade-in over 2.2 seconds
    this.padGain.gain.setTargetAtTime(0.085, ctx.currentTime + 0.1, 1.1);

    this.padFilter.connect(this.padGain);
    this.padGain.connect(this.dryGain);
    this.padGain.connect(this.wetGain);

    const padFreqs: [number, OscillatorType, number][] = [
      [73.42, 'sine', 0.42],      // D2 warm sub foundation
      [110.0, 'triangle', 0.22],  // A2 fifth
      [146.83, 'sine', 0.24],     // D3 octave
      [220.45, 'sine', 0.14],     // A3 softly detuned shimmer
      [369.5, 'sine', 0.08],      // F#4 delicate celestial major third
    ];

    for (const [freq, type, amp] of padFreqs) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = amp;
      osc.connect(g);
      g.connect(this.padFilter);
      osc.start();
    }

    // Subtle slow LFO breathing on the pad filter cutoff
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 85;
    lfo.connect(lfoGain);
    lfoGain.connect(this.padFilter.frequency);
    lfo.start();
  }

  private buildReverbImpulse(ctx: AudioContext, duration: number, decay: number): AudioBuffer {
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * duration);
    const buf = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const env = Math.pow(1 - t, decay) * Math.min(1, i / (rate * 0.025));
        const white = Math.random() * 2 - 1;
        // Soft low-pass damping so reverb tail feels warm and velvety
        lp = lp * 0.72 + white * 0.28;
        data[i] = lp * env * 0.55;
      }
    }
    return buf;
  }

  private panForX(worldX: number): number {
    return Math.max(-0.75, Math.min(0.75, (worldX / WORLD_W) * 1.5 - 0.75));
  }

  private playTone(
    freq: number,
    vol: number,
    attack: number,
    decay: number,
    pan: number,
    type: OscillatorType = 'sine',
    harmonicAmp = 0.18
  ): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !this.dryGain || !this.wetGain || this.muted) return;

    const now = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + attack + decay);

    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    gain.connect(panner);
    panner.connect(this.dryGain);
    panner.connect(this.wetGain);

    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.connect(gain);
    osc.start(now);
    osc.stop(now + attack + decay + 0.04);

    if (harmonicAmp > 0.01) {
      const hOsc = ctx.createOscillator();
      hOsc.type = 'sine';
      hOsc.frequency.setValueAtTime(freq * 2.0, now);
      const hGain = ctx.createGain();
      hGain.gain.setValueAtTime(harmonicAmp, now);
      hGain.gain.exponentialRampToValueAtTime(0.001, now + attack + decay * 0.42);
      hOsc.connect(hGain);
      hGain.connect(gain);
      hOsc.start(now);
      hOsc.stop(now + attack + decay * 0.5 + 0.04);
    }
  }

  /** Delicate glass-harp pluck scaled by swarm size and stereo position. */
  onLaunch(e: LaunchEvent, isHuman: boolean): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.muted) return;
    const now = ctx.currentTime;
    const minGap = isHuman ? 0.045 : 0.11;
    if (now - this.lastLaunchSound < minGap) return;
    this.lastLaunchSound = now;

    const pan = this.panForX(e.x);
    const mag = Math.min(1, e.count / 110);
    // Larger armadas resonate deeper in the Lydian harp; quick scouts chime higher
    const idx = Math.max(
      0,
      Math.min(HARP_NOTES.length - 1, Math.round((1 - mag) * 6) + (this.noteStep++ % 3))
    );
    const baseFreq = HARP_NOTES[idx];
    const vol = (isHuman ? 0.11 : 0.062) * (0.65 + mag * 0.55);

    this.playTone(baseFreq, vol, 0.012, 0.72 + mag * 0.45, pan, 'triangle', 0.22);

    // Rich harmonic fifth bloom for big armada launches (> 55 units)
    if (e.count >= 55) {
      this.playTone(baseFreq * 1.498, vol * 0.52, 0.03, 0.85, pan, 'sine', 0.05);
    }
  }

  /** Accumulate 1-for-1 annihilation sparks to synthesize shimmering crystalline clash droplets. */
  onSpark(e: SparkEvent): void {
    this.pendingSparks++;
    this.sparkXSum += e.x;
  }

  /** Call once per animation frame to emit aggregated crystal combat shimmer & modulate ambient pad. */
  tick(dt: number): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') {
      this.pendingSparks = 0;
      this.sparkXSum = 0;
      return;
    }

    const intensity = Math.min(1, this.pendingSparks / 22);
    this.battleSmooth += (intensity - this.battleSmooth) * Math.min(1, dt * 3.0);

    // Gently open cosmic pad filter warmth during grand clashes
    if (this.padFilter) {
      const targetCutoff = 340 + this.battleSmooth * 480;
      this.padFilter.frequency.setTargetAtTime(targetCutoff, ctx.currentTime, 0.22);
    }

    const now = ctx.currentTime;
    if (this.pendingSparks > 0 && now - this.lastSparkSound >= 0.065) {
      this.lastSparkSound = now;
      const avgX = this.sparkXSum / this.pendingSparks;
      const pan = this.panForX(avgX);
      const countScale = Math.min(1, Math.sqrt(this.pendingSparks) / 5.5);

      const note = SPARK_NOTES[(this.noteStep++ + Math.floor(Math.random() * 3)) % SPARK_NOTES.length];
      // Delicate sparkling glass droplet
      this.playTone(note, 0.018 + countScale * 0.036, 0.004, 0.16 + countScale * 0.14, pan, 'sine', 0.08);
      if (this.pendingSparks >= 8) {
        const note2 = SPARK_NOTES[(this.noteStep + 2) % SPARK_NOTES.length];
        this.playTone(note2 * 1.002, 0.014 + countScale * 0.022, 0.008, 0.22, -pan * 0.4, 'sine', 0);
      }

      this.pendingSparks = 0;
      this.sparkXSum = 0;
    }
  }

  /** Resonant celestial chord when a star ignites into a new color. */
  onCapture(e: CaptureEvent, humanSide: number): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.muted) return;

    const pan = this.panForX(e.x);
    // Bigger stars ring deeper and richer (Nexus = D3, Beacon = E3/F#3, Main = A3, Ember = D4)
    const roots = [293.66, 220.0, 185.0, 146.83];
    const root = roots[Math.max(0, Math.min(3, e.tier))];
    const lostHumanStar = humanSide >= 0 && e.prevOwner === humanSide;

    if (lostHumanStar) {
      // Quiet descending minor sigh when you lose a star
      this.playTone(root * 1.5, 0.085, 0.02, 0.9, pan, 'sine', 0.12);
      setTimeout(() => {
        this.playTone(root * 1.189, 0.075, 0.02, 1.15, pan, 'sine', 0.08);
      }, 95);
      return;
    }

    const vol = (e.newOwner === humanSide || humanSide < 0 ? 0.12 : 0.08) * (0.85 + e.tier * 0.1);
    // Warm sub-bloom + rising major-9th celesta chord
    this.playTone(root * 0.5, vol * 0.72, 0.02, 0.65, pan, 'sine', 0);
    this.playTone(root, vol, 0.015, 1.35, pan, 'triangle', 0.2);
    setTimeout(() => {
      this.playTone(root * 1.5, vol * 0.78, 0.018, 1.45, pan, 'sine', 0.15);
    }, 55);
    if (e.tier >= 2 || e.prevOwner >= 0) {
      setTimeout(() => {
        this.playTone(root * 2.25, vol * 0.55, 0.022, 1.65, pan, 'sine', 0.08);
      }, 115);
    }
  }

  /** Serene lingering celestial cadence when a match concludes. */
  onVictory(humanWon: boolean): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.muted) return;
    const notes = humanWon
      ? [146.83, 220.0, 293.66, 369.99, 554.37, 659.25] // Radiant D major 9
      : [146.83, 220.0, 261.63, 329.63, 440.0];         // Reflective D minor 9
    notes.forEach((f, idx) => {
      setTimeout(() => {
        this.playTone(f, 0.085, 0.04, 2.8, (idx - 2.5) * 0.18, 'sine', 0.15);
      }, idx * 115);
    });
  }
}
