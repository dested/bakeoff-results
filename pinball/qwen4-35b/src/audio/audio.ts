import { GameEvent } from '../engine/game';

/**
 * Procedural WebAudio: synthesized SFX + a synthwave music loop.
 * No assets, no network. Everything is scheduled off the AudioContext clock.
 */
export class AudioEngine {
  ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private muted = false;
  private started = false;
  private lastSfxAt = 0;
  private sfxCount = 0;
  private wallCooldown = 0;
  private musicTimer: number | null = null;
  private nextNoteTime = 0;
  private step = 0;
  private bpm = 122;

  /** Create/resume the context. Safe to call repeatedly. */
  init() {
    if (!this.ctx) {
      const AC: typeof AudioContext =
        (window as any).AudioContext || (window as any).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.8;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.ratio.value = 6;
      this.master.connect(comp);
      comp.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.5;
      this.musicGain.connect(this.master);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.9;
      this.sfxGain.connect(this.master);

      const len = this.ctx.sampleRate * 1;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    this.startMusic();
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.8;
  }
  get isMuted() {
    return this.muted;
  }

  private startMusic() {
    if (!this.ctx || this.started) return;
    this.started = true;
    this.nextNoteTime = this.ctx.currentTime + 0.1;
    this.musicTimer = window.setInterval(() => this.schedule(), 40);
  }

  /** 16-step sequencer at 16th notes. Chords: Am F C G (synthwave staple). */
  private schedule() {
    const ctx = this.ctx!;
    const spb = 60 / this.bpm / 4;
    while (this.nextNoteTime < ctx.currentTime + 0.15) {
      this.playStep(this.step, this.nextNoteTime);
      this.nextNoteTime += spb;
      this.step = (this.step + 1) % 64;
    }
  }

  private playStep(s: number, t: number) {
    const bar = Math.floor(s / 16) % 4;
    const roots = [57, 53, 48, 55]; // A3 F3 C3 G3 (midi)
    const root = roots[bar];
    const b = s % 16;
    // kick on quarters
    if (b % 4 === 0) this.kick(t);
    // hat on off-beats
    if (b % 4 === 2) this.hat(t);
    // bass: driving 8ths
    if (b % 2 === 0) this.bass(t, root - 12);
    // arp: 16ths through the chord
    const chord = [0, 3, 7, 12, 7, 3];
    this.arp(t, root + chord[s % 6] + (b % 8 >= 4 ? 12 : 0));
    // pad: chord stab at bar start
    if (b === 0) this.pad(t, root);
  }

  private midiHz(m: number) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  private kick(t: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(0.9, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    o.connect(g);
    g.connect(this.musicGain!);
    o.start(t);
    o.stop(t + 0.25);
  }

  private hat(t: number) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 7000;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    src.connect(f);
    f.connect(g);
    g.connect(this.musicGain!);
    src.start(t);
    src.stop(t + 0.06);
  }

  private bass(t: number, midi: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.value = this.midiHz(midi);
    f.type = 'lowpass';
    f.frequency.setValueAtTime(900, t);
    f.frequency.exponentialRampToValueAtTime(250, t + 0.18);
    f.Q.value = 6;
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    o.connect(f);
    f.connect(g);
    g.connect(this.musicGain!);
    o.start(t);
    o.stop(t + 0.22);
  }

  private arp(t: number, midi: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'square';
    o.frequency.value = this.midiHz(midi);
    g.gain.setValueAtTime(0.06, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    o.connect(g);
    g.connect(this.musicGain!);
    o.start(t);
    o.stop(t + 0.12);
  }

  private pad(t: number, midi: number) {
    const ctx = this.ctx!;
    for (const iv of [0, 3, 7]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.value = this.midiHz(midi + 12 + iv);
      o.detune.value = (Math.random() - 0.5) * 12;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.05, t + 0.4);
      g.gain.linearRampToValueAtTime(0.0001, t + 1.8);
      o.connect(g);
      g.connect(this.musicGain!);
      o.start(t);
      o.stop(t + 1.9);
    }
  }

  // ---------- SFX ----------

  private blip(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, t?: number) {
    const ctx = this.ctx!;
    const now = t ?? ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, now);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), now + dur);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    o.connect(g);
    g.connect(this.sfxGain!);
    o.start(now);
    o.stop(now + dur + 0.02);
  }

  private noise(dur: number, vol: number, filterType: BiquadFilterType, freq: number, t?: number) {
    const ctx = this.ctx!;
    const now = t ?? ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfxGain!);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  handleEvents(events: GameEvent[]) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    // rate limit: a few sfx per frame window
    if (now - this.lastSfxAt > 0.05) this.sfxCount = 0;
    this.lastSfxAt = now;
    if (this.sfxCount > 6) return;
    this.sfxCount++;

    for (const e of events) {
      switch (e.type) {
        case 'bumper':
          this.noise(0.12, 0.5, 'lowpass', 1800);
          this.blip('sine', 420, 70, 0.16, 0.5);
          break;
        case 'sling':
          this.blip('square', 900, 300, 0.06, 0.28);
          break;
        case 'post':
          this.blip('triangle', 1300, 900, 0.08, 0.22);
          break;
        case 'target':
          this.blip('triangle', 1600, 1200, 0.14, 0.3);
          this.blip('triangle', 2400, 1800, 0.14, 0.15);
          break;
        case 'lane':
          this.blip('square', 700, 1050, 0.09, 0.25);
          break;
        case 'flipper':
          this.noise(0.03, 0.18, 'highpass', 2500);
          break;
        case 'launch':
          this.noise(0.35, 0.4, 'bandpass', 900);
          this.blip('sawtooth', 200, 900, 0.3, 0.2);
          break;
        case 'drain':
          this.blip('sawtooth', 320, 55, 0.5, 0.35);
          break;
        case 'save':
          this.blip('square', 500, 1000, 0.12, 0.3);
          this.blip('square', 750, 1500, 0.22, 0.25);
          break;
        case 'bonus':
          for (const iv of [0, 4, 7, 12]) this.blip('square', this.midiHz(69 + iv), this.midiHz(69 + iv), 0.3, 0.12);
          break;
        case 'gameover':
          this.blip('sawtooth', 400, 40, 1.0, 0.4);
          break;
        case 'stuck':
          this.blip('sine', 120, 60, 0.12, 0.3);
          break;
        case 'wall':
          if (now > this.wallCooldown) {
            this.wallCooldown = now + 0.09;
            this.noise(0.04, 0.12, 'lowpass', 1200);
          }
          break;
        default:
          break;
      }
    }
  }
}