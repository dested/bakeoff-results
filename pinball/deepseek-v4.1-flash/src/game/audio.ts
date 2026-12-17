import type { GameEvent } from './engine';
import type { ThemeConfig } from './types';

type Ctx = AudioContext;

interface Chord {
  semi: number;
  minor: boolean;
}

const MINOR_PROG: Chord[] = [
  { semi: 0, minor: true },
  { semi: 8, minor: false },
  { semi: 3, minor: false },
  { semi: 10, minor: false },
];

const MAJOR_PROG: Chord[] = [
  { semi: 0, minor: false },
  { semi: 7, minor: false },
  { semi: 9, minor: true },
  { semi: 5, minor: false },
];

const ARP_PATTERN = [0, 1, 2, 3, 2, 1, 0, 2, 1, 3, 2, 4, 3, 2, 1, 2];
const BASS_PATTERN = [0, 0, 12, 0, 0, 12, 0, 7, 0, 0, 12, 0, 0, 12, 7, 12];
const LEAD_PATTERN = [3, 4, 5, 4, 3, 2, 1, 2, 3, 5, 4, 3, 2, 1, 0, 2];

function midiToFreq(m: number): number {
  return 440 * Math.pow(2, (m - 69) / 12);
}

export class GameAudio {
  private ctx: Ctx | null = null;
  private master!: GainNode;
  private musicBus!: GainNode;
  private sfxBus!: GainNode;
  private delay!: DelayNode;
  private delaySend!: GainNode;
  private noiseBuf: AudioBuffer | null = null;
  private timer: number | null = null;
  private step = 0;
  private nextNoteTime = 0;
  private musicPlaying = false;
  private bpm = 110;
  private root = 33;
  private chords: Chord[] = MINOR_PROG;
  private spinTick = 0;
  enabled = true;
  private sfxStagger = 0;

  get ready(): boolean {
    return !!this.ctx && this.ctx.state === 'running';
  }

  get contextState(): string {
    return this.ctx ? this.ctx.state : 'none';
  }

  get playing(): boolean {
    return this.musicPlaying && this.enabled && this.ready;
  }

  init(): void {
    if (this.ctx) return;
    const AC: typeof AudioContext | undefined =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    try {
      const ctx = new AC({ latencyHint: 'interactive' });
      this.ctx = ctx;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.004;
      comp.release.value = 0.22;
      this.master = ctx.createGain();
      this.master.gain.value = this.enabled ? 0.82 : 0.0001;
      this.musicBus = ctx.createGain();
      this.musicBus.gain.value = 0.72;
      this.sfxBus = ctx.createGain();
      this.sfxBus.gain.value = 0.9;
      this.musicBus.connect(comp);
      this.sfxBus.connect(comp);
      comp.connect(this.master);
      this.master.connect(ctx.destination);
      this.delay = ctx.createDelay(1.0);
      this.delay.delayTime.value = 0.255;
      const fb = ctx.createGain();
      fb.gain.value = 0.28;
      const delayFilter = ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 2400;
      this.delaySend = ctx.createGain();
      this.delaySend.gain.value = 0.36;
      this.delaySend.connect(this.delay);
      this.delay.connect(delayFilter);
      delayFilter.connect(fb);
      fb.connect(this.delay);
      delayFilter.connect(this.musicBus);

      const len = Math.floor(ctx.sampleRate * 1.4);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
      ctx.onstatechange = () => {
        if (ctx.state === 'running' && this.musicPlaying) {
          this.nextNoteTime = ctx.currentTime + 0.08;
        }
      };
    } catch {
      this.ctx = null;
    }
  }

  unlock(): void {
    this.init();
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(on ? 0.82 : 0.0001, t, 0.04);
  }

  setTheme(theme: ThemeConfig, restart = false): void {
    this.bpm = Math.max(70, Math.min(150, theme.music?.bpm ?? 110));
    this.root = theme.music?.root ?? 33;
    this.chords = theme.music?.mode === 'major' ? MAJOR_PROG : MINOR_PROG;
    if (restart) {
      this.step = 0;
      if (this.ctx) this.nextNoteTime = this.ctx.currentTime + 0.08;
    }
  }

  startMusic(theme: ThemeConfig): void {
    this.init();
    this.setTheme(theme, true);
    this.musicPlaying = true;
    this.unlock();
    if (this.timer !== null) return;
    this.timer = window.setInterval(() => this.scheduler(), 28);
  }

  stopMusic(): void {
    this.musicPlaying = false;
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  private scheduler(): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicPlaying || !this.enabled) return;
    if (ctx.state !== 'running') return;
    const stepDur = 60 / this.bpm / 4;
    if (this.nextNoteTime < ctx.currentTime - 0.25) this.nextNoteTime = ctx.currentTime + 0.06;
    let guard = 0;
    while (this.nextNoteTime < ctx.currentTime + 0.14 && guard < 8) {
      this.scheduleStep(this.step, this.nextNoteTime, stepDur);
      this.step += 1;
      this.nextNoteTime += stepDur;
      guard += 1;
    }
  }

  private scheduleStep(step: number, t: number, stepDur: number): void {
    const bar = Math.floor(step / 16);
    const s = step % 16;
    const chord = this.chords[bar % 4];
    const phraseBar = bar % 8;
    const third = chord.minor ? 3 : 4;
    const bassRoot = this.root + chord.semi;
    const chordsRoot = bassRoot + 36;
    const triad = [0, third, 7];

    // Pad chord once per bar.
    if (s === 0) {
      const padDur = stepDur * 16;
      for (let i = 0; i < 3; i++) {
        const f = midiToFreq(bassRoot + 24 + triad[i]);
        this.tone('sawtooth', f * 0.9965, t, padDur * 1.02, 0.036, this.musicBus, {
          attack: 0.35,
          filterType: 'lowpass',
          filterFreq: 880 + phraseBar * 50,
          filterQ: 0.8,
          detune: -5,
        });
        this.tone('sawtooth', f * 1.0035, t, padDur * 1.02, 0.036, this.musicBus, {
          attack: 0.35,
          filterType: 'lowpass',
          filterFreq: 880 + phraseBar * 50,
          filterQ: 0.8,
          detune: 5,
        });
      }
    }

    // Drums.
    if (s === 0 || s === 4 || s === 8 || s === 12) {
      this.kick(t, s === 0 ? 0.64 : 0.54);
    }
    if (s === 14 && bar % 2 === 1) this.kick(t, 0.34);
    if (s === 4 || s === 12) this.snare(t, 0.42);
    if (s % 2 === 0) this.hat(t, s % 4 === 2 ? 0.16 : 0.09, s % 4 === 2);
    if (s % 2 === 1 && phraseBar >= 2) this.hat(t, 0.045, false);

    // Bass line.
    {
      const off = BASS_PATTERN[s];
      const f = midiToFreq(bassRoot + off);
      const dur = stepDur * 0.92;
      this.tone('sawtooth', f, t, dur, 0.2, this.musicBus, {
        attack: 0.006,
        filterType: 'lowpass',
        filterFreq: 420 + (s % 4 === 2 ? 520 : 240),
        filterQ: 3.2,
      });
      this.tone('square', f / 2, t, dur * 0.95, 0.09, this.musicBus, { attack: 0.008, filterType: 'lowpass', filterFreq: 240 });
    }

    // Arpeggio (with delay send).
    {
      const idx = ARP_PATTERN[s];
      const oct = idx >= 3 ? 12 : 0;
      const toneIdx = idx % 3;
      const f = midiToFreq(chordsRoot + triad[toneIdx] + oct);
      const gain = (phraseBar === 0 || phraseBar === 1 ? 0.045 : 0.07) * (s % 4 === 0 ? 1.1 : 0.9);
      const dest = this.delaySend;
      this.tone('sawtooth', f, t, stepDur * 1.45, gain, dest, {
        attack: 0.004,
        filterType: 'lowpass',
        filterFreq: 2900,
        filterQ: 2.2,
      });
      this.tone('triangle', f * 2, t, stepDur * 0.9, gain * 0.35, this.musicBus, { attack: 0.004 });
    }

    // Lead melody in second half of every 8-bar phrase.
    if (phraseBar >= 4) {
      const every = s % 2 === 0;
      if (every) {
        const note = LEAD_PATTERN[Math.floor(s / 2)];
        const base = note >= 3 ? 12 : 0;
        const f = midiToFreq(chordsRoot + triad[note % 3] + base);
        this.tone('sawtooth', f, t, stepDur * 1.9, 0.042, this.delaySend, {
          attack: 0.02,
          filterType: 'lowpass',
          filterFreq: 2100,
          filterQ: 1.5,
          detune: -4,
        });
        this.tone('sawtooth', f * 1.005, t, stepDur * 1.9, 0.03, this.musicBus, {
          attack: 0.02,
          filterType: 'lowpass',
          filterFreq: 1800,
        });
      }
    }

    // Sparkle accent at the top of each 8-bar phrase.
    if (phraseBar === 7 && (s === 10 || s === 13)) {
      const f = midiToFreq(chordsRoot + triad[(s + 1) % 3] + 12);
      this.tone('sine', f, t, 0.35, 0.06, this.delaySend, { attack: 0.003 });
    }
  }

  private kick(t: number, gain: number): void {
    if (!this.ctx) return;
    this.tone('sine', 150, t, 0.22, gain, this.musicBus, { freqEnd: 44, attack: 0.003, });
    this.noise(t, 0.02, gain * 0.18, 'highpass', 1800, undefined, 0.7, this.musicBus);
  }

  private snare(t: number, gain: number): void {
    this.noise(t, 0.18, gain * 0.6, 'bandpass', 1900, undefined, 0.7, this.musicBus);
    this.tone('triangle', 190, t, 0.11, gain * 0.5, this.musicBus, { freqEnd: 120, attack: 0.002 });
  }

  private hat(t: number, gain: number, open: boolean): void {
    this.noise(t, open ? 0.11 : 0.045, gain, 'highpass', 7600, undefined, 0.9, this.musicBus);
  }

  private tone(
    type: OscillatorType,
    freq: number,
    t0: number,
    dur: number,
    gain: number,
    dest: AudioNode,
    opts: {
      freqEnd?: number;
      attack?: number;
      detune?: number;
      filterType?: BiquadFilterType;
      filterFreq?: number;
      filterQ?: number;
    } = {},
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (opts.freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), t0 + dur);
    if (opts.detune) osc.detune.value = opts.detune;
    const g = ctx.createGain();
    const attack = opts.attack ?? 0.004;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, gain), t0 + Math.min(attack, dur * 0.5));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let node: AudioNode = osc;
    if (opts.filterType) {
      const filter = ctx.createBiquadFilter();
      filter.type = opts.filterType;
      filter.frequency.setValueAtTime(opts.filterFreq ?? 1200, t0);
      filter.Q.value = opts.filterQ ?? 1;
      node.connect(filter);
      node = filter;
    }
    node.connect(g);
    g.connect(dest);
    osc.start(t0);
    osc.stop(t0 + dur + 0.04);
  }

  private noise(
    t0: number,
    dur: number,
    gain: number,
    filterType: BiquadFilterType,
    f0: number,
    f1: number | undefined,
    q: number,
    dest: AudioNode,
  ): void {
    const ctx = this.ctx;
    if (!ctx || !this.noiseBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(f0, t0);
    if (f1) filter.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    filter.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, gain), t0 + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(dest);
    src.start(t0);
    src.stop(t0 + dur + 0.03);
  }

  private sfxTone(type: OscillatorType, f0: number, f1: number | null, dur: number, gain: number, attack = 0.004, delay = 0): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + 0.001 + delay + this.sfxStagger;
    this.tone(type, f0, t, dur, gain, this.sfxBus, { freqEnd: f1 ?? undefined, attack });
  }

  private sfxNoise(dur: number, gain: number, f0: number, f1: number | undefined, type: BiquadFilterType = 'bandpass', q = 1): void {
    const ctx = this.ctx;
    if (!ctx) return;
    this.noise(ctx.currentTime + 0.001 + this.sfxStagger, dur, gain, type, f0, f1, q, this.sfxBus);
  }

  private chordNote(semiOffset: number): number {
    const step = Math.floor(this.step / 4);
    const chord = this.chords[Math.floor(step / 4) % 4];
    const third = chord.minor ? 3 : 4;
    const triad = [0, third, 7];
    return midiToFreq(this.root + 36 + chord.semi + triad[semiOffset % 3] + 12 * Math.floor(semiOffset / 3));
  }

  playEvents(events: GameEvent[]): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !this.enabled) return;
    for (const ev of events) {
      this.sfxStagger = Math.min(0.09, this.sfxStagger + 0.002);
      switch (ev.type) {
        case 'flipper': {
          const side = ev.data?.side === 'right';
          const base = side ? 132 : 112;
          this.sfxTone('sine', base, base * 0.45, 0.085, 0.34, 0.002);
          this.sfxNoise(0.035, 0.14, 1100, undefined, 'bandpass', 1.2);
          this.sfxTone('triangle', side ? 420 : 360, 210, 0.04, 0.07, 0.002);
          break;
        }
        case 'bumper': {
          const p = 1 + ((this.sfxStagger * 1000) % 4) * 0.06;
          this.sfxTone('triangle', 640 * p, 320 * p, 0.14, 0.28, 0.003);
          this.sfxTone('square', 1280 * p, 640 * p, 0.05, 0.06, 0.002);
          this.sfxNoise(0.045, 0.16, 2600, 700, 'bandpass', 1.4);
          break;
        }
        case 'slingshot':
          this.sfxNoise(0.08, 0.24, 2000, 650, 'bandpass', 1.2);
          this.sfxTone('triangle', 760, 320, 0.09, 0.14, 0.002);
          break;
        case 'standup':
          this.sfxTone('sine', 1380, 1320, 0.16, 0.13, 0.002);
          this.sfxTone('triangle', 2070, 2040, 0.11, 0.06, 0.002);
          this.sfxNoise(0.025, 0.1, 3600, undefined, 'highpass', 0.8);
          break;
        case 'dropTarget':
          this.sfxTone('square', 240, 130, 0.08, 0.15, 0.002);
          this.sfxTone('sine', 1560, 1500, 0.15, 0.1, 0.002, 0.01);
          this.sfxNoise(0.05, 0.18, 1800, 600, 'bandpass', 1.2);
          break;
        case 'bankComplete': {
          const notes = [0, 2, 3, 5];
          notes.forEach((n, i) => this.sfxTone('triangle', this.chordNote(n), null, 0.24, 0.16, 0.003, i * 0.065));
          this.sfxTone('sawtooth', this.chordNote(0) / 2, null, 0.32, 0.11, 0.01, 0.1);
          break;
        }
        case 'lane': {
          const order = Number(ev.data?.order ?? 0);
          this.sfxTone('triangle', this.chordNote(order), null, 0.2, 0.15, 0.003);
          this.sfxTone('sine', this.chordNote(order + 3), null, 0.25, 0.07, 0.004, 0.03);
          break;
        }
        case 'lanesComplete': {
          [0, 2, 4, 5, 7].forEach((n, i) => this.sfxTone('triangle', this.chordNote(n), null, 0.28, 0.16, 0.003, i * 0.07));
          break;
        }
        case 'spinner':
          this.spinTick = (this.spinTick + 1) % 5;
          this.sfxTone('triangle', 1900 + this.spinTick * 140, 1650 + this.spinTick * 140, 0.045, 0.07, 0.002);
          break;
        case 'saucer':
          this.sfxTone('sine', 280, 920, 0.2, 0.2, 0.004);
          this.sfxTone('triangle', 920, 420, 0.26, 0.12, 0.004, 0.17);
          this.sfxNoise(0.32, 0.12, 500, 2200, 'bandpass', 2);
          break;
        case 'saucerEject':
          this.sfxTone('sine', 620, 180, 0.22, 0.16, 0.003);
          this.sfxNoise(0.22, 0.14, 1600, 400, 'bandpass', 1.3);
          break;
        case 'jackpot': {
          this.sfxTone('sine', 92, 38, 0.5, 0.48, 0.003);
          const seq = [0, 2, 3, 5, 6, 8, 9, 11];
          seq.forEach((n, i) => {
            this.sfxTone('sawtooth', this.chordNote(n), null, 0.3, 0.13, 0.004, 0.05 + i * 0.06);
            this.sfxTone('triangle', this.chordNote(n) * 2, null, 0.26, 0.08, 0.003, 0.05 + i * 0.06);
          });
          this.sfxNoise(0.7, 0.15, 4200, 9000, 'highpass', 0.7);
          break;
        }
        case 'combo': {
          const mult = Number(ev.data?.multiplier ?? 2);
          this.sfxTone('triangle', 620 + mult * 85, 920 + mult * 85, 0.1, 0.1, 0.003);
          break;
        }
        case 'launch':
          this.sfxNoise(0.42, 0.2, 350, 2800, 'bandpass', 1.4);
          this.sfxTone('sawtooth', 120, 520, 0.34, 0.14, 0.01);
          this.sfxTone('sine', 150, 54, 0.14, 0.3, 0.002);
          break;
        case 'bonus':
          this.sfxTone('triangle', 880, 880, 0.16, 0.13, 0.003);
          this.sfxTone('triangle', 1320, 1320, 0.3, 0.12, 0.003, 0.09);
          break;
        case 'drain':
          this.sfxTone('sawtooth', 330, 72, 0.55, 0.16, 0.004);
          this.sfxTone('sine', 190, 46, 0.5, 0.22, 0.004);
          this.sfxNoise(0.35, 0.12, 600, 120, 'lowpass', 0.8);
          break;
        case 'nextBall':
          this.sfxTone('triangle', 523, 523, 0.16, 0.1, 0.004);
          this.sfxTone('triangle', 784, 784, 0.24, 0.1, 0.004, 0.11);
          break;
        case 'gameOver':
          [0, -2, -5, -9].forEach((s, i) => this.sfxTone('sawtooth', 330 * Math.pow(2, s / 12), null, 0.4, 0.12, 0.01, i * 0.16));
          break;
        case 'ballSearch':
          this.sfxTone('sine', 170, 240, 0.2, 0.11, 0.01);
          this.sfxTone('sine', 240, 170, 0.2, 0.11, 0.01, 0.22);
          break;
        case 'escape':
          this.sfxTone('sawtooth', 260, 60, 0.5, 0.25, 0.003);
          break;
        default:
          break;
      }
    }
    this.sfxStagger = 0;
  }
}
