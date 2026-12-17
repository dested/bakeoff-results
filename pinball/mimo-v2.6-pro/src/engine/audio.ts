import type { GameEvent } from './types';

/**
 * Procedural Web Audio: every sound is synthesised at runtime (no assets, so
 * the build has zero remote dependencies).  Music is a light synthwave loop
 * built from scheduled oscillator notes.
 */
export class PinballAudio {
  ctx: AudioContext | null = null;
  master: GainNode | null = null;
  musicGain: GainNode | null = null;
  sfxGain: GainNode | null = null;
  private started = false;
  private musicTimer: number | null = null;
  private nextNoteTime = 0;
  private step = 0;
  private noiseBuf: AudioBuffer | null = null;
  muted = false;
  musicOn = true;

  get ready(): boolean {
    return !!this.ctx && this.ctx.state === 'running';
  }

  /** Create the context; safe to call many times.  Resumes when allowed. */
  init(): void {
    if (!this.ctx) {
      const AC: typeof AudioContext =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC({ latencyHint: 'interactive' });
      } catch {
        return;
      }
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.9;
      this.master.connect(this.ctx.destination);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.85;
      this.sfxGain.connect(this.master);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.22;
      this.musicGain.connect(this.master);

      const len = Math.floor(this.ctx.sampleRate * 0.5);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    if (!this.started && this.ctx.state === 'running') {
      this.started = true;
      this.nextNoteTime = this.ctx.currentTime + 0.1;
      this.scheduleMusic();
    }
  }

  resume(): void {
    this.init();
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.02);
    }
  }

  setMusic(on: boolean): void {
    this.musicOn = on;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(on ? 0.22 : 0, this.ctx.currentTime, 0.05);
    }
  }

  handle(event: GameEvent): void {
    if (!this.ctx || this.muted) return;
    switch (event.kind) {
      case 'bumper':
        this.bumper(event.power, event.x);
        break;
      case 'sling':
        this.sling(event.power);
        break;
      case 'target':
        this.target(event.x);
        break;
      case 'flipper':
        this.flip();
        break;
      case 'launch':
        this.launch();
        break;
      case 'drain':
        this.drain();
        break;
      case 'wall':
        if (event.power > 260) this.wall(event.power);
        break;
      case 'gameover':
        this.gameOver();
        break;
      default:
        break;
    }
  }

  private env(gain: number, attack: number, decay: number, when?: number): GainNode | null {
    if (!this.ctx || !this.sfxGain) return null;
    const t = when ?? this.ctx.currentTime;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    g.connect(this.sfxGain);
    return g;
  }

  private tone(freq: number, dur: number, type: OscillatorType, gain: number, slide = 0, when?: number): void {
    if (!this.ctx) return;
    const t = when ?? this.ctx.currentTime;
    const g = this.env(gain, 0.004, dur, t);
    if (!g) return;
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide !== 0) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
    o.connect(g);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private noise(dur: number, filterFreq: number, gain: number, q = 1, when?: number): void {
    if (!this.ctx || !this.noiseBuf) return;
    const t = when ?? this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = filterFreq;
    f.Q.value = q;
    const g = this.env(gain, 0.003, dur, t);
    if (!g) return;
    src.connect(f);
    f.connect(g);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  bumper(power: number, x: number): void {
    const base = 320 + (x % 211);
    this.tone(base, 0.16, 'triangle', 0.28, -base * 0.45);
    this.tone(base * 2, 0.09, 'sine', 0.14, -base);
    this.noise(0.07, 1800, 0.12 * Math.min(1, power / 1200), 2);
  }

  sling(power: number): void {
    this.noise(0.1, 900, 0.2 * Math.min(1, power / 1400), 1.4);
    this.tone(180, 0.1, 'square', 0.1, -60);
  }

  target(x: number): void {
    this.tone(520 + (x % 173), 0.12, 'square', 0.12, 120);
  }

  flip(): void {
    this.noise(0.05, 2400, 0.12, 1.2);
    this.tone(140, 0.06, 'triangle', 0.12, -40);
  }

  launch(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.noise(0.32, 700, 0.16, 0.8, t);
    const g = this.env(0.18, 0.02, 0.34, t);
    if (g && this.ctx) {
      const o = this.ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(120, t);
      o.frequency.exponentialRampToValueAtTime(420, t + 0.3);
      o.connect(g);
      o.start(t);
      o.stop(t + 0.4);
    }
  }

  wall(power: number): void {
    this.noise(0.05, 1200, 0.08 * Math.min(1, power / 2200), 1);
  }

  drain(): void {
    this.tone(300, 0.5, 'triangle', 0.22, -220);
    this.tone(150, 0.7, 'sine', 0.16, -90);
    this.noise(0.5, 400, 0.1, 0.7);
  }

  gameOver(): void {
    const seq = [392, 349, 294, 233];
    seq.forEach((f, i) => this.tone(f, 0.32, 'triangle', 0.18, -f * 0.2, (this.ctx?.currentTime ?? 0) + i * 0.16));
  }

  // ---------------------------------------------------------------- music
  private scheduleMusic(): void {
    if (!this.ctx) return;
    const LOOKAHEAD = 0.6;
    while (this.nextNoteTime < this.ctx.currentTime + LOOKAHEAD) {
      this.playMusicStep(this.nextNoteTime, this.step);
      this.step = (this.step + 1) % 64;
      this.nextNoteTime += 0.125; // 8th notes @ 120bpm (0.25s beat)
    }
    if (this.musicTimer !== null) window.clearTimeout(this.musicTimer);
    this.musicTimer = window.setTimeout(() => this.scheduleMusic(), 120);
  }

  private playMusicStep(t: number, step: number): void {
    if (!this.ctx || !this.musicGain || !this.musicOn) return;
    const bar = Math.floor(step / 16) % 4;
    // minor-ish progression over 4 bars
    const roots = [55, 49, 43.65, 49]; // A1 G1 F1 G1
    const root = roots[bar];
    // bass on downbeats
    if (step % 4 === 0) {
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.24, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      g.connect(this.musicGain);
      const o = this.ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = root * (step % 8 === 0 ? 1 : 2);
      o.connect(g);
      o.start(t);
      o.stop(t + 0.26);
    }
    // arpeggio
    const arpIdx = [0, 3, 7, 12, 7, 3, 10, 7][step % 8];
    const semi = Math.pow(2, arpIdx / 12);
    const freq = root * 4 * semi;
    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.0001, t);
    g2.gain.linearRampToValueAtTime(step % 2 === 0 ? 0.1 : 0.05, t + 0.008);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    g2.connect(this.musicGain);
    const o2 = this.ctx.createOscillator();
    o2.type = 'square';
    o2.frequency.value = freq;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 1400;
    o2.connect(filt);
    filt.connect(g2);
    o2.start(t);
    o2.stop(t + 0.2);
    // soft pad every bar
    if (step % 16 === 0) {
      [1, 1.2, 1.5].forEach((m, i) => {
        const pg = this.ctx!.createGain();
        pg.gain.setValueAtTime(0.0001, t);
        pg.gain.linearRampToValueAtTime(0.045, t + 0.4);
        pg.gain.exponentialRampToValueAtTime(0.0001, t + 1.9);
        pg.connect(this.musicGain!);
        const po = this.ctx!.createOscillator();
        po.type = 'sawtooth';
        po.frequency.value = root * 2 * m * (i === 2 ? 1.002 : 1);
        const pf = this.ctx!.createBiquadFilter();
        pf.type = 'lowpass';
        pf.frequency.value = 520;
        po.connect(pf);
        pf.connect(pg);
        po.start(t);
        po.stop(t + 2);
      });
    }
    // hat
    if (step % 2 === 1) this.noise(0.03, 7000, 0.025, 1, t);
  }

  stop(): void {
    if (this.musicTimer !== null) window.clearTimeout(this.musicTimer);
    this.musicTimer = null;
    if (this.ctx) void this.ctx.close().catch(() => undefined);
    this.ctx = null;
  }
}

export const audio = new PinballAudio();
