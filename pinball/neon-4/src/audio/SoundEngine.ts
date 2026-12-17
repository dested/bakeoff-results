import type { GameEvent } from '../engine/events';
import type { PinballEngine } from '../engine/PinballEngine';

type MusicStyle = 'synthwave' | 'clockwork' | 'cosmic';

const SCALES: Record<MusicStyle, number[]> = {
  // D minor / Dorian synthwave
  synthwave: [146.83, 174.61, 196.0, 220.0, 261.63, 293.66, 349.23, 392.0, 440.0, 523.25],
  // C harmonic/art-deco clockwork
  clockwork: [130.81, 155.56, 174.61, 196.0, 233.08, 261.63, 311.13, 349.23, 392.0, 466.16],
  // E Lydian/space cosmic
  cosmic: [164.81, 185.0, 207.65, 246.94, 277.18, 329.63, 369.99, 415.3, 493.88, 554.37],
};

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  // Continuous ball rolling bed
  private rollFilter: BiquadFilterNode | null = null;
  private rollGain: GainNode | null = null;

  public muted = false;
  public musicEnabled = true;
  private musicStyle: MusicStyle = 'synthwave';
  private musicTimer: number | null = null;
  private musicStep = 0;
  private highIntensity = false;
  private isTilted = false;
  private lastWallSoundTime = 0;
  private lastSpinnerSoundTime = 0;

  public ensureStarted(): boolean {
    if (typeof window === 'undefined') return false;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();

      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.knee.value = 18;
      comp.ratio.value = 6;
      comp.attack.value = 0.003;
      comp.release.value = 0.14;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.85;

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.92;

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicEnabled ? 0.28 : 0;

      this.sfxGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.masterGain.connect(comp);
      comp.connect(this.ctx.destination);

      this.createNoiseBuffer();
      this.setupRollingBed();
      this.startMusicLoop();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx.state === 'running';
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.85, this.ctx.currentTime, 0.02);
    }
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(enabled ? 0.28 : 0, this.ctx.currentTime, 0.05);
    }
  }

  public setMusicStyle(style: MusicStyle): void {
    this.musicStyle = style;
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.06) * 2.2));
    }
    this.noiseBuffer = buf;
  }

  private setupRollingBed(): void {
    if (!this.ctx || !this.noiseBuffer || !this.sfxGain) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 260;
    filter.Q.value = 2.4;

    const gain = this.ctx.createGain();
    gain.gain.value = 0;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start();

    this.rollFilter = filter;
    this.rollGain = gain;
  }

  public updateContinuous(engine: PinballEngine): void {
    if (!this.ctx || this.ctx.state !== 'running') return;

    this.highIntensity = engine.multiballActive || engine.frenzyTimer > 0;
    this.isTilted = engine.tilted || engine.mode !== 'playing';

    // Update rolling ball noise bed
    if (this.rollGain && this.rollFilter) {
      let maxSpeed = 0;
      let onRamp = false;
      for (const b of engine.balls) {
        if (b.capturedBySaucerId || b.inShooterLane) continue;
        const spd = b.layer === 1 ? Math.abs(b.rampVs) : Math.hypot(b.vx, b.vy);
        if (spd > maxSpeed) maxSpeed = spd;
        if (b.layer === 1) onRamp = true;
      }
      const norm = Math.min(1, maxSpeed / 1400);
      const targetGain = engine.mode === 'playing' ? norm * (onRamp ? 0.14 : 0.085) : 0;
      const targetFreq = onRamp ? 620 + norm * 480 : 180 + norm * 320;
      const now = this.ctx.currentTime;
      this.rollGain.gain.setTargetAtTime(targetGain, now, 0.04);
      this.rollFilter.frequency.setTargetAtTime(targetFreq, now, 0.05);
    }
  }

  public processEvents(events: GameEvent[]): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    for (const ev of events) {
      this.handleEvent(ev);
    }
  }

  private handleEvent(ev: GameEvent): void {
    switch (ev.type) {
      case 'flipper':
        this.playFlipper(ev.active);
        break;
      case 'plunger_launch':
        this.playPlungerLaunch(ev.speed);
        break;
      case 'bumper_hit':
        this.playBumper(ev.comboCount);
        break;
      case 'slingshot_hit':
        this.playSlingshot();
        break;
      case 'target_hit':
        this.playTarget(ev.dropped);
        break;
      case 'bank_complete':
        this.playArpeggio([523.25, 659.25, 783.99, 1046.5], 0.055, 'triangle', 0.24);
        break;
      case 'rollover_hit':
        this.playChime(880 + (ev.id.charCodeAt(ev.id.length - 1) % 5) * 110, 0.14);
        break;
      case 'lane_group_complete':
        this.playArpeggio([587.33, 739.99, 880, 1174.66], 0.06, 'sine', 0.22);
        break;
      case 'spinner_tick':
        this.playSpinnerTick(ev.speed);
        break;
      case 'saucer_capture':
        this.playSaucerCapture();
        break;
      case 'saucer_eject':
        this.playSaucerEject();
        break;
      case 'ramp_enter':
        this.playRampWhoosh();
        break;
      case 'ramp_complete':
        this.playRampComplete(ev.combo);
        break;
      case 'skill_shot':
        this.playArpeggio([523.25, 659.25, 783.99, 987.77, 1318.5], 0.055, 'triangle', 0.28);
        break;
      case 'ball_locked':
        this.playArpeggio([392, 493.88, 587.33, 783.99], 0.08, 'sawtooth', 0.22);
        break;
      case 'multiball_start':
        this.playMultiballFanfare();
        break;
      case 'jackpot':
        this.playJackpotFanfare(ev.superJackpot);
        break;
      case 'frenzy_start':
        this.playArpeggio([440, 554.37, 659.25, 880, 1108.73], 0.05, 'sawtooth', 0.22);
        break;
      case 'ball_save':
      case 'kickback':
        this.playKickback();
        break;
      case 'wall_hit':
        this.playWallHit(ev.speed, ev.material);
        break;
      case 'ball_ball_hit':
        this.playSteelClack(ev.speed);
        break;
      case 'nudge':
        this.playNudge(ev.tilted);
        break;
      case 'ball_drain':
        this.playDrain();
        break;
      case 'game_start':
        this.playArpeggio([293.66, 369.99, 440, 587.33], 0.06, 'triangle', 0.22);
        break;
    }
  }

  private playFlipper(active: boolean): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    // Solenoid mechanical thump
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(active ? 155 : 95, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + (active ? 0.055 : 0.04));

    g.gain.setValueAtTime(active ? 0.42 : 0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.07);

    // Crisp cabinet snap transient
    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = active ? 1350 : 750;
      bp.Q.value = 2.0;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(active ? 0.34 : 0.12, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
      n.connect(bp);
      bp.connect(ng);
      ng.connect(this.sfxGain);
      n.start(now);
      n.stop(now + 0.04);
    }
  }

  private playBumper(combo: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    // Punchy pop-bumper coil thump
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(190, now);
    sub.frequency.exponentialRampToValueAtTime(48, now + 0.085);
    sg.gain.setValueAtTime(0.55, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    sub.connect(sg);
    sg.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 0.1);

    // Energetic synth ping escalating with bumper combo!
    const scale = SCALES[this.musicStyle];
    const freq = scale[(combo + 3) % scale.length] * 2;
    const ping = this.ctx.createOscillator();
    const pg = this.ctx.createGain();
    ping.type = 'sawtooth';
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3400, now);
    lp.frequency.exponentialRampToValueAtTime(600, now + 0.14);

    ping.frequency.setValueAtTime(freq, now);
    ping.frequency.exponentialRampToValueAtTime(freq * 1.18, now + 0.04);
    pg.gain.setValueAtTime(0.22, now);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    ping.connect(lp);
    lp.connect(pg);
    pg.connect(this.sfxGain);
    ping.start(now);
    ping.stop(now + 0.17);
  }

  private playSlingshot(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.04);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.11);
    g.gain.setValueAtTime(0.26, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  private playTarget(dropped: boolean): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(dropped ? 620 : 880, now);
    osc.frequency.exponentialRampToValueAtTime(dropped ? 260 : 1320, now + 0.09);
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  private playSpinnerTick(speed: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastSpinnerSoundTime < 0.025) return;
    this.lastSpinnerSoundTime = now;

    const pitch = Math.min(3400, 1200 + speed * 42);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 1.4, now + 0.022);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.03);
  }

  private playPlungerLaunch(speed: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const norm = Math.min(1, speed / 1800);

    // Metallic coiled spring release twang
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(420, now);
    bp.frequency.exponentialRampToValueAtTime(1600, now + 0.22);
    bp.Q.value = 3;

    osc.frequency.setValueAtTime(105, now);
    osc.frequency.exponentialRampToValueAtTime(240 + norm * 180, now + 0.18);
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  private playSaucerCapture(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    // Hollow drop + sci-fi charge-up sweep
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.55);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.62);
  }

  private playSaucerEject(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.14);
    g.gain.setValueAtTime(0.55, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  private playRampWhoosh(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(1240, now + 0.28);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  private playRampComplete(combo: number): void {
    const semitoneShift = Math.pow(2, Math.min(8, combo - 1) / 12);
    const notes = [440, 554.37, 659.25, 880].map((f) => f * semitoneShift);
    this.playArpeggio(notes, 0.055, 'triangle', 0.28);
  }

  private playMultiballFanfare(): void {
    this.playArpeggio([293.66, 369.99, 440, 587.33, 739.99, 880, 1174.66], 0.065, 'sawtooth', 0.26);
  }

  private playJackpotFanfare(isSuper: boolean): void {
    const notes = isSuper
      ? [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093]
      : [440, 554.37, 659.25, 880, 1108.73, 1318.5];
    this.playArpeggio(notes, 0.055, 'sawtooth', 0.28);
  }

  private playKickback(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.18);
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.23);
  }

  private playWallHit(speed: number, material: 'metal' | 'rubber'): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastWallSoundTime < 0.032) return;
    this.lastWallSoundTime = now;

    const vol = Math.min(0.2, (speed / 1600) * 0.18);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = material === 'metal' ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(material === 'metal' ? 2100 + Math.random() * 400 : 210, now);
    osc.frequency.exponentialRampToValueAtTime(material === 'metal' ? 1400 : 75, now + 0.035);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.042);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  private playSteelClack(speed: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const vol = Math.min(0.32, (speed / 1200) * 0.3);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(3600, now);
    osc.frequency.exponentialRampToValueAtTime(1900, now + 0.03);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.036);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  private playNudge(tilted: boolean): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(tilted ? 180 : 120, now);
    osc.frequency.exponentialRampToValueAtTime(tilted ? 32 : 55, now + (tilted ? 0.65 : 0.16));
    g.gain.setValueAtTime(0.36, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (tilted ? 0.68 : 0.18));
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + (tilted ? 0.7 : 0.2));
  }

  private playDrain(): void {
    this.playArpeggio([392, 349.23, 293.66, 220], 0.09, 'sawtooth', 0.2);
  }

  private playChime(freq: number, vol: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  private playArpeggio(
    freqs: number[],
    stepSec: number,
    type: OscillatorType,
    vol: number,
  ): void {
    if (!this.ctx || !this.sfxGain) return;
    const start = this.ctx.currentTime;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 3600;
    lp.connect(this.sfxGain);

    freqs.forEach((f, idx) => {
      if (!this.ctx) return;
      const t = start + idx * stepSec;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + stepSec * 2.4);
      osc.connect(g);
      g.connect(lp);
      osc.start(t);
      osc.stop(t + stepSec * 2.6);
    });
  }

  private startMusicLoop(): void {
    if (this.musicTimer !== null) return;
    // Driving 128 BPM 16th-note groove (117ms per step)
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || !this.musicGain || !this.musicEnabled || this.muted) {
        return;
      }
      if (this.isTilted) return;

      const now = this.ctx.currentTime;
      const scale = SCALES[this.musicStyle];
      const step = this.musicStep % 16;
      const bar = Math.floor(this.musicStep / 16) % 4;
      this.musicStep++;

      // Chord root progression across 4 bars: i -> VI -> III -> VII
      const rootOffsets = [0, 3, 2, 4];
      const rootIdx = rootOffsets[bar];

      // 1. Warm driving bass pulse on 8th notes
      if (step % 2 === 0) {
        const bassOsc = this.ctx.createOscillator();
        const bassLp = this.ctx.createBiquadFilter();
        const bassGain = this.ctx.createGain();
        bassOsc.type = 'sawtooth';
        const bassFreq = scale[rootIdx] * (step % 4 === 2 ? 0.5 : 0.5) * (step === 6 || step === 14 ? 1.5 : 1);
        bassOsc.frequency.setValueAtTime(bassFreq, now);
        bassLp.type = 'lowpass';
        bassLp.frequency.setValueAtTime(this.highIntensity ? 1100 : 580, now);
        bassLp.frequency.exponentialRampToValueAtTime(160, now + 0.14);

        bassGain.gain.setValueAtTime(0.32, now);
        bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        bassOsc.connect(bassLp);
        bassLp.connect(bassGain);
        bassGain.connect(this.musicGain);
        bassOsc.start(now);
        bassOsc.stop(now + 0.17);
      }

      // 2. Melodic synth arpeggio (elevates octave & density during Multiball / Frenzy!)
      const arpPattern = [0, 2, 4, 2, 5, 4, 2, 1, 0, 4, 5, 7, 5, 4, 2, 4];
      if (this.highIntensity || step % 2 === 0 || step % 3 === 0) {
        const noteIdx = (rootIdx + arpPattern[step]) % scale.length;
        const octave = this.highIntensity ? 2 : 1;
        const arpOsc = this.ctx.createOscillator();
        const arpGain = this.ctx.createGain();
        arpOsc.type = this.musicStyle === 'clockwork' ? 'triangle' : 'square';
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = this.highIntensity ? 2600 : 1450;

        arpOsc.frequency.setValueAtTime(scale[noteIdx] * octave, now);
        arpGain.gain.setValueAtTime(this.highIntensity ? 0.14 : 0.09, now);
        arpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        arpOsc.connect(lp);
        lp.connect(arpGain);
        arpGain.connect(this.musicGain);
        arpOsc.start(now);
        arpOsc.stop(now + 0.12);
      }

      // 3. Soft punchy electronic kick on beats 0, 4, 8, 12
      if (step % 4 === 0) {
        const kick = this.ctx.createOscillator();
        const kg = this.ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(120, now);
        kick.frequency.exponentialRampToValueAtTime(42, now + 0.09);
        kg.gain.setValueAtTime(this.highIntensity ? 0.42 : 0.28, now);
        kg.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        kick.connect(kg);
        kg.connect(this.musicGain);
        kick.start(now);
        kick.stop(now + 0.12);
      }

      // 4. Crisp off-beat hi-hat sparkle during high intensity
      if (this.noiseBuffer && (step % 4 === 2 || (this.highIntensity && step % 2 === 1))) {
        const hat = this.ctx.createBufferSource();
        hat.buffer = this.noiseBuffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 7200;
        const hg = this.ctx.createGain();
        hg.gain.setValueAtTime(this.highIntensity ? 0.09 : 0.045, now);
        hg.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
        hat.connect(hp);
        hp.connect(hg);
        hg.connect(this.musicGain);
        hat.start(now);
        hat.stop(now + 0.035);
      }
    }, 117);
  }

  public dispose(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
