import type { GameEvent } from '../core/types';
import { ArcadeVoiceSynth } from './voiceSynth';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private crowdGain: GainNode | null = null;
  private crowdFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private voiceSynth = new ArcadeVoiceSynth();

  private muted = false;
  private musicEnabled = true;
  private initialized = false;
  private stepIndex = 0;
  private nextStepTime = 0;
  private musicPlaying = false;
  private lastVoiceTime = 0;
  private lastShotClockTick = -1;

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.82, this.ctx.currentTime, 0.02);
    }
    return this.muted;
  }

  /** Safe to call on page load (for ?film=1) and on every user gesture */
  public unlock(): void {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.setupGraph();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.musicPlaying && this.ctx.state === 'running') {
      this.startMusicLoop();
    }
  }

  private setupGraph(): void {
    const ctx = this.ctx!;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 18;
    comp.ratio.value = 6;
    comp.attack.value = 0.004;
    comp.release.value = 0.16;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.82;

    this.sfxGain = ctx.createGain();
    this.sfxGain.gain.value = 0.95;

    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = 0.34;

    this.sfxGain.connect(comp);
    this.musicGain.connect(comp);
    comp.connect(this.masterGain);
    this.masterGain.connect(ctx.destination);

    // Pre-generate 2 seconds of white noise buffer for crowd/swishes/drums
    const len = ctx.sampleRate * 2;
    this.noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    // Continuous arena crowd bed!
    const crowdSrc = ctx.createBufferSource();
    crowdSrc.buffer = this.noiseBuffer;
    crowdSrc.loop = true;

    this.crowdFilter = ctx.createBiquadFilter();
    this.crowdFilter.type = 'bandpass';
    this.crowdFilter.frequency.value = 720;
    this.crowdFilter.Q.value = 0.7;

    this.crowdGain = ctx.createGain();
    this.crowdGain.gain.value = 0.04;

    crowdSrc.connect(this.crowdFilter);
    this.crowdFilter.connect(this.crowdGain);
    this.crowdGain.connect(this.sfxGain);
    crowdSrc.start();

    this.initialized = true;
  }

  private startMusicLoop(): void {
    if (!this.ctx || this.musicPlaying) return;
    this.musicPlaying = true;
    this.nextStepTime = this.ctx.currentTime + 0.05;
  }

  public update(crowdExcitement: number, shotClock: number, isLive: boolean): void {
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') {
      // Periodically attempt resume (critical for unattended ?film=1 autoplay!)
      this.ctx.resume().catch(() => {});
      return;
    }
    if (!this.initialized) return;
    if (!this.musicPlaying) this.startMusicLoop();

    const now = this.ctx.currentTime;

    // 1. Dynamic crowd roar swelling with arena excitement!
    if (this.crowdGain && this.crowdFilter) {
      const targetGain = isLive ? 0.038 + crowdExcitement * 0.14 : 0.025;
      const targetFreq = 640 + crowdExcitement * 760;
      this.crowdGain.gain.setTargetAtTime(targetGain, now, 0.09);
      this.crowdFilter.frequency.setTargetAtTime(targetFreq, now, 0.1);
    }

    // 2. Urgent shot clock ticking in last 5 seconds!
    if (isLive && shotClock > 0.1 && shotClock <= 5.0) {
      const sec = Math.ceil(shotClock);
      if (sec !== this.lastShotClockTick) {
        this.lastShotClockTick = sec;
        this.playTone(980, 980, 0.055, 'square', 0.12);
      }
    } else {
      this.lastShotClockTick = -1;
    }

    // 3. 1990s Funk/Hip-Hop Arcade Groove Sequencer (114 BPM = 16th note ~0.1315s)
    if (this.musicEnabled && this.musicPlaying) {
      const stepDur = 60 / 114 / 4;
      while (this.nextStepTime < now + 0.14) {
        this.scheduleMusicStep(this.stepIndex, this.nextStepTime, isLive);
        this.nextStepTime += stepDur;
        this.stepIndex = (this.stepIndex + 1) % 64;
      }
    }
  }

  private scheduleMusicStep(step: number, t: number, intense: boolean): void {
    const ctx = this.ctx!;
    const out = this.musicGain!;
    const barStep = step % 16;

    // Boom-bap 90s Arcade Kick!
    if (barStep === 0 || barStep === 7 || barStep === 10 || (step % 32 === 26)) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(135, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.11);
      g.gain.setValueAtTime(0.55, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.16);
    }

    // Punchy Snare on beats 2 & 4
    if (barStep === 4 || barStep === 12) {
      this.scheduleNoiseHit(t, 0.12, 1900, 1.1, 0.28, out);
      const body = ctx.createOscillator();
      const g = ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(215, t);
      body.frequency.exponentialRampToValueAtTime(110, t + 0.06);
      g.gain.setValueAtTime(0.24, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      body.connect(g);
      g.connect(out);
      body.start(t);
      body.stop(t + 0.09);
    }

    // Crisp Hi-Hat groove
    if (barStep % 2 === 0 || barStep === 15) {
      const accent = barStep % 4 === 2 ? 0.11 : 0.055;
      this.scheduleNoiseHit(t, 0.04, 7200, 2.5, accent, out);
    }

    // Funky Slap Synth Bass in D minor / Dorian!
    const bassPattern: Record<number, number> = {
      0: 73.42,  // D2
      3: 73.42,
      6: 87.31,  // F2
      8: 98.0,   // G2
      10: 110.0, // A2
      12: 98.0,
      14: 87.31,
      15: 65.41, // C2
    };
    const bassFreq = bassPattern[barStep];
    if (bassFreq) {
      // Shift root up to F / G in bars 3-4 for authentic arena progression
      const mult = step >= 48 ? 1.3348 : step >= 32 ? 1.1892 : 1.0;
      const osc = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(bassFreq * mult, t);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(1350, t);
      flt.frequency.exponentialRampToValueAtTime(260, t + 0.12);
      g.gain.setValueAtTime(0.32, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.connect(flt);
      flt.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.16);
    }

    // Stadium Brass / Organ Stabs (classic 90s arcade basketball hype!)
    if (intense && (step === 0 || step === 14 || step === 32 || step === 46 || step === 56)) {
      const chord =
        step >= 48
          ? [392.0, 466.16, 587.33] // Gm7
          : step >= 32
            ? [349.23, 440.0, 523.25] // F
            : [293.66, 349.23, 440.0]; // Dm
      for (const freq of chord) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.085, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        const flt = ctx.createBiquadFilter();
        flt.type = 'lowpass';
        flt.frequency.setValueAtTime(2200, t);
        osc.connect(flt);
        flt.connect(g);
        g.connect(out);
        osc.start(t);
        osc.stop(t + 0.24);
      }
    }
  }

  private scheduleNoiseHit(
    t: number,
    dur: number,
    fc: number,
    q: number,
    vol: number,
    dest: AudioNode
  ): void {
    const ctx = this.ctx!;
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(fc, t);
    flt.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(dest);
    src.start(t, Math.random() * 0.5, dur);
  }

  public handleEvents(events: GameEvent[]): void {
    if (!this.ctx || this.ctx.state !== 'running') return;

    for (const ev of events) {
      switch (ev.type) {
        case 'dribble':
          this.playDribble(ev.intensity ?? 0.6);
          break;
        case 'squeak':
          this.playSqueak();
          break;
        case 'pass':
          this.playWhoosh(520, 260, 0.08, 0.14);
          break;
        case 'shot_release':
          if ((ev.intensity ?? 0) >= 0.9) {
            // Crisp green-release chime!
            this.playTone(880, 1320, 0.12, 'triangle', 0.2);
          }
          break;
        case 'swish':
          this.playSwish(ev.intensity ?? 0.8);
          break;
        case 'rim_hit':
          this.playRimClank(ev.intensity ?? 0.75);
          break;
        case 'backboard_hit':
          this.playTone(170, 68, 0.1, 'triangle', 0.28);
          break;
        case 'dunk':
        case 'alley_oop':
          this.playDunkSmash(ev.intensity ?? 0.9);
          break;
        case 'block':
          this.playBlockSmack();
          break;
        case 'shove':
          this.playShoveImpact(ev.intensity ?? 0.8);
          break;
        case 'steal':
          this.playWhoosh(1200, 320, 0.1, 0.24);
          this.playTone(460, 740, 0.08, 'triangle', 0.18);
          break;
        case 'rebound':
          this.playTone(145, 78, 0.07, 'sine', 0.22);
          break;
        case 'on_fire':
          this.playFireIgnition();
          break;
        case 'heating_up':
          this.playTone(440, 660, 0.18, 'sawtooth', 0.18);
          break;
        case 'goaltend':
        case 'shot_clock_violation':
          this.playWhistle();
          break;
        case 'quarter_end':
        case 'overtime':
        case 'match_end':
          this.playArenaBuzzer();
          break;
        case 'replay_start':
          this.playReplayStinger();
          break;
      }

      if (ev.voiceLine) {
        this.playVoiceLine(ev.voiceLine);
      }
    }
  }

  public playUIClick(confirm = false): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    this.playTone(confirm ? 660 : 480, confirm ? 990 : 540, 0.075, 'triangle', 0.18);
  }

  private playDribble(intensity: number): void {
    const t = this.ctx!.currentTime;
    const osc = this.ctx!.createOscillator();
    const g = this.ctx!.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140 + intensity * 25, t);
    osc.frequency.exponentialRampToValueAtTime(54, t + 0.065);
    g.gain.setValueAtTime(0.16 * intensity, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
    osc.connect(g);
    g.connect(this.sfxGain!);
    osc.start(t);
    osc.stop(t + 0.08);
  }

  private playSqueak(): void {
    const t = this.ctx!.currentTime;
    const osc = this.ctx!.createOscillator();
    const g = this.ctx!.createGain();
    const f0 = 2600 + Math.random() * 800;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(f0 * 1.38, t + 0.045);
    osc.frequency.exponentialRampToValueAtTime(f0 * 0.92, t + 0.09);
    g.gain.setValueAtTime(0.045, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
    osc.connect(g);
    g.connect(this.sfxGain!);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  private playSwish(intensity: number): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(2200, t);
    flt.frequency.exponentialRampToValueAtTime(4800, t + 0.09);
    flt.frequency.exponentialRampToValueAtTime(1100, t + 0.26);
    flt.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.01, t);
    g.gain.linearRampToValueAtTime(0.45 * intensity, t + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.sfxGain!);
    src.start(t, 0, 0.3);
  }

  private playRimClank(intensity: number): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const freqs = [318, 612, 945];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f * (0.96 + Math.random() * 0.08), t);
      g.gain.setValueAtTime((0.24 / (idx + 1)) * intensity, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14 + idx * 0.04);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.22);
    });
  }

  private playDunkSmash(intensity: number): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    // Thunderous sub-bass drop
    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(115, t);
    sub.frequency.exponentialRampToValueAtTime(30, t + 0.36);
    subG.gain.setValueAtTime(0.85 * intensity, t);
    subG.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
    sub.connect(subG);
    subG.connect(this.sfxGain!);
    sub.start(t);
    sub.stop(t + 0.44);

    // Rim iron spring crash + crisp impact noise!
    this.playRimClank(1.0);
    this.scheduleNoiseHit(t, 0.26, 950, 0.8, 0.55 * intensity, this.sfxGain!);
    this.playSwish(1.0);
  }

  private playBlockSmack(): void {
    const t = this.ctx!.currentTime;
    this.scheduleNoiseHit(t, 0.12, 1650, 0.9, 0.52, this.sfxGain!);
    this.playTone(230, 68, 0.13, 'sawtooth', 0.36);
  }

  private playShoveImpact(intensity: number): void {
    const t = this.ctx!.currentTime;
    this.playTone(130, 44, 0.18, 'triangle', 0.55 * intensity);
    this.scheduleNoiseHit(t, 0.14, 720, 0.7, 0.4 * intensity, this.sfxGain!);
  }

  private playFireIgnition(): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    // Flame roar sweep
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const flt = ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(240, t);
      flt.frequency.exponentialRampToValueAtTime(2400, t + 0.45);
      flt.Q.value = 1.4;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.45, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      src.connect(flt);
      flt.connect(g);
      g.connect(this.sfxGain!);
      src.start(t, 0, 0.68);
    }
    // Power-up rising brass fifth!
    this.playTone(293.66, 587.33, 0.35, 'sawtooth', 0.22);
    this.playTone(440.0, 880.0, 0.38, 'sawtooth', 0.18);
  }

  private playWhistle(): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoG = ctx.createGain();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2780, t);
    lfo.frequency.value = 34;
    lfoG.gain.value = 95;
    lfo.connect(lfoG);
    lfoG.connect(osc.frequency);
    g.gain.setValueAtTime(0.24, t);
    g.gain.setValueAtTime(0.24, t + 0.28);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
    osc.connect(g);
    g.connect(this.sfxGain!);
    osc.start(t);
    lfo.start(t);
    osc.stop(t + 0.38);
    lfo.stop(t + 0.38);
  }

  private playArenaBuzzer(): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    for (const freq of [118, 157, 236]) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.24, t);
      g.gain.setValueAtTime(0.24, t + 0.72);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.92);
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.value = 1200;
      osc.connect(flt);
      flt.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.95);
    }
  }

  private playReplayStinger(): void {
    const t = this.ctx!.currentTime;
    this.playWhoosh(320, 2200, 0.24, 0.25);
    this.playTone(587.33, 587.33, 0.14, 'sawtooth', 0.15);
    setTimeout(() => {
      if (this.ctx && this.ctx.state === 'running') {
        this.playTone(880, 880, 0.2, 'sawtooth', 0.16);
      }
    }, 110);
    void t;
  }

  private playWhoosh(f1: number, f2: number, dur: number, vol: number): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(f1, t);
    flt.frequency.exponentialRampToValueAtTime(f2, t + dur);
    flt.Q.value = 2.0;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.sfxGain!);
    src.start(t, 0, dur + 0.02);
  }

  private playTone(
    fStart: number,
    fEnd: number,
    dur: number,
    type: OscillatorType,
    vol: number
  ): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(fStart, t);
    if (fEnd !== fStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, fEnd), t + dur);
    }
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.sfxGain!);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private playVoiceLine(key: string): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    // Prevent announcer overlapping himself
    if (now - this.lastVoiceTime < 0.72) return;
    const buf = this.voiceSynth.getBuffer(ctx, key);
    if (!buf) return;
    this.lastVoiceTime = now;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = 0.78;
    src.connect(g);
    g.connect(this.sfxGain!);
    src.start(now);

    // Briefly duck music so the PA announcer cuts cleanly through!
    if (this.musicGain) {
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(0.18, now, 0.03);
      this.musicGain.gain.setTargetAtTime(0.34, now + buf.duration * 0.85, 0.14);
    }
  }
}
