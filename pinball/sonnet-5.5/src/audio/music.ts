// The soundtrack: a 16th-note sequencer with lookahead. Layers come in with intensity, the
// hook answers in 8-bar phrases, and multiball / timed modes cut to an urgent section.
import { makeRand, clamp, type Rand } from './dsp.ts';
import type { Instruments } from './instruments.ts';
import type { Mixer } from './mixer.ts';
import type { Samples } from './samples.ts';
import { GROOVES, SCORES, chordTone, hz, velocity, type Chord, type Score, type ThemeName } from './theory.ts';

export interface MusicState {
  intensity: number;
  urgent: boolean;
  phase: 'ready' | 'play' | 'bonus' | 'over';
}

type SectionName = 'main' | 'urgent' | 'calm';

const UP = [0.2, 0.46, 0.72]; // intensity needed to step up a layer
const DOWN = [0.12, 0.34, 0.58]; // and to fall back again

const ARP_A = [0, 1, 2, 3, 4, 3, 2, 1, 2, 3, 4, 5, 4, 3, 2, 1];
const ARP_B = [0, 2, 4, 5, 2, 4, 5, 7, 3, 5, 7, 5, 4, 2, 1, 2];

// bass lines as semitones above the chord root
type Line = Record<number, number>;
const BASS_GROOVE: Record<ThemeName, Line[]> = {
  abyss: [
    {},
    { 0: 0, 2: 0, 4: 0, 6: 0, 8: 0, 10: 0, 12: 0, 14: 0 },
    { 0: 0, 3: 0, 6: 12, 8: 0, 10: 0, 11: 12, 14: 7 },
    { 0: 0, 2: 0, 3: 12, 6: 0, 7: 0, 8: 0, 10: 12, 11: 0, 13: 7, 14: 12 },
    { 0: 0, 1: 0, 2: 12, 3: 0, 4: 0, 5: 12, 6: 0, 7: 0, 8: 0, 9: 0, 10: 12, 11: 0, 12: 0, 13: 12, 14: 7, 15: 12 },
  ],
  neon: [
    {},
    { 0: 0, 2: 0, 4: 0, 6: 0, 8: 0, 10: 0, 12: 0, 14: 0 },
    { 0: 0, 2: 12, 4: 0, 6: 12, 8: 0, 10: 12, 12: 0, 14: 12 },
    { 0: 0, 2: 12, 4: 0, 6: 12, 7: 12, 8: 0, 10: 12, 12: 0, 14: 12, 15: 7 },
    { 0: 0, 1: 0, 2: 12, 3: 0, 4: 0, 5: 0, 6: 12, 7: 0, 8: 0, 9: 0, 10: 12, 11: 0, 12: 0, 13: 0, 14: 12, 15: 12 },
  ],
};

export class Music {
  private mixer: Mixer;
  private inst: Instruments;
  private samples: Samples;
  private rand: Rand = makeRand(4242);
  private theme: ThemeName | null = 'abyss';
  private playing = false;
  private nextT = 0;
  private step = 0;
  private bar = 0;
  private section: SectionName = 'calm';
  private level = 0;
  private smooth = 0;
  private stateT = -1;
  private state: MusicState = { intensity: 0, urgent: false, phase: 'ready' };
  private chord: Chord = SCORES.abyss.main.chords[0];
  private log: { t: number; tones: number[] }[] = [];
  private urgentFrom = 0;

  constructor(mixer: Mixer, inst: Instruments, samples: Samples) {
    this.mixer = mixer;
    this.inst = inst;
    this.samples = samples;
    this.setTheme('abyss', 0);
  }

  /** the key in use; jingles fall back to the abyss key when there is no music */
  get score(): Score {
    return SCORES[this.theme ?? 'abyss'];
  }

  get sixteenth(): number {
    return 60 / this.score.bpm / 4;
  }

  get neon(): boolean {
    return this.theme === 'neon';
  }

  setTheme(name: ThemeName | 'none', now: number): void {
    const next = name === 'none' ? null : name;
    const changed = next !== this.theme;
    this.theme = next;
    this.mixer.setEchoTime(this.sixteenth * 3);
    if (!changed) return;
    this.log = [];
    this.chord = this.score.main.chords[0];
    this.section = 'calm';
    this.restart(now + 0.25);
    // silence what is already scheduled; for 'none' stay down until its tails have gone
    if (this.playing) this.mixer.duck(now, 0, next ? 0.2 : 4);
  }

  start(now: number): void {
    if (this.playing) return;
    this.playing = true;
    this.restart(now + 0.06);
    this.mixer.swell(now, 1.4);
  }

  stop(): void {
    this.playing = false;
  }

  private restart(t: number): void {
    this.nextT = t;
    this.step = 0;
    this.bar = 0;
  }

  setState(s: MusicState, now: number): void {
    const dt = this.stateT < 0 ? 0.016 : clamp(now - this.stateT, 0, 0.5);
    this.stateT = now;
    this.state = s;
    const target = s.phase === 'play' ? clamp(s.intensity, 0, 1) : 0;
    const tau = target > this.smooth ? 0.45 : 4.5;
    this.smooth += (target - this.smooth) * (1 - Math.exp(-dt / tau));
  }

  /** keep the urgent section back until the jingle's drop */
  holdUrgentUntil(t: number): void {
    this.urgentFrom = t;
  }

  /** next time on the music grid; div is in 16ths (2 = 8th, 4 = beat, 8 = half bar) */
  nextGrid(now: number, div: number): number {
    if (!this.playing || !this.theme) return now;
    const s16 = this.sixteenth;
    let n = Math.ceil((now + 0.005 - this.nextT) / s16) + this.step;
    while (((n % div) + div) % div !== 0) n++;
    return this.nextT + (n - this.step) * s16;
  }

  /** chord tones sounding at time t, so that playfield chimes stay in harmony */
  chordAt(t: number): number[] {
    for (let i = this.log.length - 1; i >= 0; i--) if (this.log[i].t <= t + 0.02) return this.log[i].tones;
    return this.chord.tones;
  }

  private mark(t: number, tones: number[]): void {
    this.log.push({ t, tones });
    if (this.log.length > 12) this.log.shift();
  }

  tick(now: number, ahead: number): void {
    if (!this.playing || !this.theme) return;
    const s16 = this.sixteenth;
    if (this.nextT < now - 0.03) {
      // fell behind (hidden tab, resumed context): skip, never burst
      const missed = Math.ceil((now + 0.02 - this.nextT) / s16);
      this.nextT += missed * s16;
      this.bar += Math.floor((this.step + missed) / 16);
      this.step = (this.step + missed) % 16;
    }
    while (this.nextT < now + ahead) {
      this.maybeSwitch(this.nextT);
      this.playStep(this.nextT, this.step);
      this.nextT += s16;
      if (++this.step === 16) {
        this.step = 0;
        this.bar++;
      }
    }
  }

  private maybeSwitch(t: number): void {
    const s = this.state;
    let want: SectionName = s.phase === 'bonus' || s.phase === 'over' ? 'calm' : s.urgent ? 'urgent' : 'main';
    if (want === 'urgent' && t < this.urgentFrom - this.sixteenth / 2) want = 'main';
    if (want === this.section) return;
    const step = this.step;
    const boundary = want === 'urgent' ? step % 8 === 0 : this.section === 'urgent' && want === 'main' ? step === 0 : step % 4 === 0;
    if (!boundary) return;
    const from = this.section;
    this.section = want;
    this.step = 0;
    this.bar = 0;
    if (want !== 'calm' && (from === 'urgent' || want === 'urgent')) {
      this.drum(this.samples.crash, t, 0.3, 0, 1, 0.4);
      if (want === 'urgent') this.drum(this.samples.impact, t, 0.32);
    }
  }

  private drum(buf: AudioBuffer, t: number, gain: number, pan = 0, rate = 1, hall = 0, room = 0): void {
    this.mixer.play(buf, t, { gain, pan, rate, hall, room }, this.mixer.music);
  }

  private updateLevel(): void {
    while (this.level < 3 && this.smooth >= UP[this.level]) this.level++;
    while (this.level > 0 && this.smooth < DOWN[this.level - 1]) this.level--;
  }

  private playStep(t: number, s: number): void {
    const theme = this.theme as ThemeName;
    const score = SCORES[theme];
    const neon = theme === 'neon';
    const s16 = this.sixteenth;
    const section = this.section;
    const part = section === 'urgent' ? score.urgent : score.main;
    const bar = this.bar % 8;
    const phrase = Math.floor(this.bar / 8);

    if (s === 0 || s === 8) this.updateLevel();
    let level = this.level;
    if (this.state.phase === 'play') level = Math.max(1, level);
    if (section === 'urgent') level = Math.max(2, level);
    if (section === 'calm') level = 0;

    if (s === 0) {
      this.chord = part.chords[bar];
      this.mark(t, this.chord.tones);
    } else if (s === 8 && this.chord.late) this.mark(t, this.chord.late.tones);
    const chord = this.chord;
    const late = s >= 8 ? chord.late : undefined;
    const tones = late?.tones ?? chord.tones;
    const voicing = late?.pad ?? chord.pad;

    // ---- pad ----
    const padGain = section === 'calm' ? 0.95 : [0.98, 0.85, 0.8, 0.72][level];
    const bright = (neon ? 1.35 : 1) * (0.85 + level * 0.18 + (section === 'urgent' ? 0.2 : 0));
    if (s === 0) this.inst.pad(t, chord.pad, (chord.late ? 8 : 16) * s16, { gain: padGain, bright });
    if (s === 8 && chord.late) this.inst.pad(t, chord.late.pad, 8 * s16, { gain: padGain, bright, attack: 0.08 });

    // ---- drums ----
    const fill = section !== 'calm' && level >= 2 && bar === 7 && s >= 10;
    if (section !== 'calm') {
      const g = GROOVES[theme][section === 'urgent' ? 4 : level];
      const sm = this.samples;
      const jitter = () => (this.rand() - 0.5) * 0.006;
      const vel = () => 0.9 + this.rand() * 0.2;
      let v: number;
      if ((v = velocity(g.kick, s))) {
        this.drum(sm.kick, t, 0.66 * v);
        if (v > 0.5) this.mixer.pump(t, (neon ? 0.55 : 0.5) * v);
      }
      if (!fill) {
        if ((v = velocity(g.snare, s))) this.drum(neon ? sm.gated : sm.snare, t, (neon ? 0.4 : 0.34) * v * vel(), 0, 1, neon ? 0.12 : 0.1, 0.15);
        if ((v = velocity(g.clap, s))) this.drum(sm.clap, t, 0.32 * v, 0.05, 1, 0.18, 0.1);
        if ((v = velocity(g.hat, s))) this.drum(sm.hat[s % 3], Math.max(t + jitter(), t - 0.002), 0.26 * v * vel(), 0.28);
        if ((v = velocity(g.open, s))) this.drum(sm.openHat, t, 0.14 * v, -0.22);
        if ((v = velocity(g.rim, s))) this.drum(sm.rim, t, 0.17 * v, 0.45, 1, 0.3);
      }
      if ((v = velocity(g.shaker, s))) this.drum(sm.shaker, t + Math.abs(jitter()), 0.18 * v * vel(), -0.45);
      if (fill) {
        const k = s - 10;
        this.drum(sm.tom, t, 0.26 + k * 0.035, 0.5 - k * 0.2, 1.35 - k * 0.12, 0.25);
        if (s >= 13) this.drum(sm.snare, t, 0.12 + (s - 13) * 0.07);
      }
      if (s === 0 && bar === 0 && level >= 2 && this.bar > 0) this.drum(sm.crash, t, 0.22, 0, 1, 0.3);
    }

    // ---- bass ----
    const root = chord.bass;
    if (level === 0) {
      if (s === 0) this.inst.bass(t, root, 16 * s16, { gain: section === 'calm' ? 0.38 : 0.42, squelch: 0.15, dest: this.mixer.pumped });
    } else {
      const line = BASS_GROOVE[theme][section === 'urgent' ? 4 : level];
      const semi = line[s];
      if (semi !== undefined) {
        const long = level === 1 ? 1.6 : section === 'urgent' ? 0.8 : 1.4;
        this.inst.bass(t, root + semi, long * s16, {
          gain: (s % 4 === 0 ? 0.92 : 0.72) * (neon ? 0.95 : 1),
          squelch: 0.5 + level * 0.3 + (section === 'urgent' ? 0.5 : 0),
          dest: this.mixer.pumped,
        });
      }
    }

    // ---- arpeggio ----
    const hookOn =
      section === 'urgent' || (section === 'main' && (level >= 2 || (level === 1 && (phrase % 2 === 1 || bar >= 4))));
    let arp = false;
    if (level === 0) arp = s === 0 || s === 6 || s === 12;
    else if (level === 1) arp = s % 2 === 0;
    else arp = true;
    if (arp) {
      const pattern = level >= 3 || section === 'urgent' ? ARP_B : ARP_A;
      const lift = section === 'urgent' && s % 4 !== 0 ? 12 : 0;
      const accent = s % 3 === 0 ? 1 : 0.66;
      const base = level === 0 ? 0.62 : level === 1 ? 0.7 : hookOn ? 0.58 : 0.76;
      this.inst.pluck(t, chordTone(tones, pattern[s]) + lift, s16 * (level === 0 ? 3 : 1.3), {
        gain: base * accent,
        pan: (s % 4 < 2 ? -1 : 1) * 0.42,
        bright: (neon ? 1.2 : 0.75) + level * 0.16,
        type: neon ? 'sawtooth' : undefined,
        echo: level === 0 ? 0.55 : 0.26,
        hall: level === 0 ? 0.55 : 0.22,
      });
    }

    // ---- the hook ----
    const notes = part.hook[bar];
    if (hookOn) {
      for (const [at, midi, len] of notes) {
        if (at !== s) continue;
        const gain = section === 'urgent' ? 0.95 : level === 1 ? 0.8 : 1;
        this.inst.lead(t, midi, len * s16 * 0.94, { gain, neon, pan: 0.06 });
        // from the second time round the bells double it an octave up
        if (level >= 3 && phrase % 2 === 1) this.inst.bell(t, midi + 12, { gain: 0.28, pan: -0.3, hall: 0.4 }, 'music');
      }
    } else if (section === 'main' || this.state.phase === 'over') {
      // only a distant bell hints at the tune
      const first = notes[0];
      if (first && s === first[0] && (bar >= 2 || phrase > 0)) this.inst.bell(t, first[1], { gain: 0.42, hall: 0.7, echo: 0.4, pan: 0.2 }, 'music');
    }

    // ---- stabs ----
    if (section === 'urgent' && (s === 0 || s === 3 || s === 6 || s === 10)) {
      this.inst.stab(t, voicing, s16 * 0.9, { gain: s === 0 ? 0.6 : 0.42, pan: s % 4 === 2 ? 0.25 : -0.25 });
    } else if (section === 'main' && level >= 3 && (s === 6 || s === 14)) {
      this.inst.stab(t, voicing, s16, { gain: 0.34, echo: 0.3 });
    }

    // ---- deep water ----
    if (!neon && level <= 1) {
      if (s === 0 && this.bar % 4 === 0) this.drum(this.samples.sonar, t, 0.17, this.bar % 8 ? 0.45 : -0.45, 1, 0.9);
      if (this.rand() < 0.07) {
        const b = this.samples.bubble[Math.floor(this.rand() * this.samples.bubble.length)];
        this.drum(b, t + this.rand() * s16, 0.035 + this.rand() * 0.05, this.rand() * 1.6 - 0.8, 0.8 + this.rand() * 0.6, 0.5);
      }
      if (s === 4 && this.bar % 8 === 1) this.whale(t, tones);
    }
  }

  /** a slow call from far below, bending between two chord tones */
  private whale(t: number, tones: number[]): void {
    const ctx = this.mixer.ctx;
    const end = t + 2.6;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.028, t + 0.8);
    gain.gain.setTargetAtTime(0, t + 1.6, 0.3);
    const vib = ctx.createOscillator();
    vib.frequency.value = 5;
    const depth = ctx.createGain();
    depth.gain.value = 18;
    vib.connect(depth);
    for (const [mult, amp] of [
      [1, 1],
      [2.005, 0.22],
    ]) {
      const o = ctx.createOscillator();
      const f = hz(tones[1]) * mult;
      o.frequency.setValueAtTime(f * 0.75, t);
      o.frequency.exponentialRampToValueAtTime(f, t + 0.7);
      o.frequency.setValueAtTime(f, t + 1.1);
      o.frequency.exponentialRampToValueAtTime((hz(tones[2]) * mult) / 1, t + 1.7);
      o.frequency.exponentialRampToValueAtTime(f * 0.66, t + 2.5);
      depth.connect(o.detune);
      const g = ctx.createGain();
      g.gain.value = amp;
      o.connect(g);
      g.connect(gain);
      o.start(t);
      o.stop(end);
    }
    vib.start(t);
    vib.stop(end);
    this.mixer.route(gain, this.mixer.music, { hall: 1.1, echo: 0.35, pan: -0.35 }, end);
  }
}
