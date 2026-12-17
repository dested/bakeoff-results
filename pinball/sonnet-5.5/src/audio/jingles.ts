// Rule-driven calls (the engine's 'sound' and 'show' effects), played in the soundtrack's key
// and on its grid.
import type { Instruments } from './instruments.ts';
import type { Mixer } from './mixer.ts';
import type { Music } from './music.ts';
import type { Samples } from './samples.ts';
import { chordTone, degree } from './theory.ts';

// shortest gap between two plays of the same call, seconds
const GAP: Record<string, number> = {
  reset: 0.25,
  nudge: 0.08,
  tilt: 1.5,
  warn: 0.3,
  save: 0.7,
  drain: 1.2,
  gameover: 3,
  skill: 0.8,
  multiplier: 0.4,
  extra: 1.5,
  combo: 0.25,
  lock: 0.8,
  multiball: 3,
  jackpot: 0.5,
  mode: 1.2,
};

export class Jingles {
  private mixer: Mixer;
  private inst: Instruments;
  private samples: Samples;
  private music: Music;
  private last = new Map<string, number>();
  private busyUntil = 0;
  private comboN = 0;
  private comboT = -10;
  private jackpotT = -10;
  private jackpotN = 0;

  constructor(mixer: Mixer, inst: Instruments, samples: Samples, music: Music) {
    this.mixer = mixer;
    this.inst = inst;
    this.samples = samples;
    this.music = music;
  }

  private allow(name: string, now: number): boolean {
    const prev = this.last.get(name) ?? -10;
    if (now - prev < (GAP[name] ?? 0.2)) return false;
    this.last.set(name, now);
    return true;
  }

  private hit(buf: AudioBuffer, t: number, gain: number, rate = 1, hall = 0, room = 0, pan = 0): void {
    this.mixer.play(buf, t, { gain, rate, hall, room, pan });
  }

  play(name: string, now: number): void {
    if (!this.allow(name, now)) return;
    const { inst, samples: sm, music, mixer } = this;
    const s16 = music.sixteenth;
    const score = music.score;
    const neon = music.neon;
    const low = score.scale[0] > 66 ? -12 : 0; // keep chords in one register across keys
    const t = music.nextGrid(now, 2);
    const tones = music.chordAt(t);
    const deg = (n: number) => degree(score, n) + low;
    // small calls step back while a big one is playing
    const soft = now < this.busyUntil ? 0.55 : 1;
    const lead = (at: number, midi: number, len: number, gain: number, pan = 0) =>
      inst.lead(t + at * s16, midi, len * s16, { gain, pan, neon, hall: 0.35, echo: 0.2 }, 'sfx');
    const stab = (at: number, midis: number[], len: number, gain: number, pan = 0) =>
      inst.stab(t + at * s16, midis, len * s16, { gain, pan }, 'sfx');
    const bell = (at: number, midi: number, gain: number, pan = 0) =>
      inst.bell(t + at * s16, midi, { gain, pan, hall: 0.45, echo: 0.2 });
    const pluck = (at: number, midi: number, gain: number, pan = 0) =>
      inst.pluck(t + at * s16, midi, s16 * 1.5, { gain, pan, bright: 1.5, hall: 0.3, echo: 0.2 }, 'sfx');

    switch (name) {
      case 'reset':
        this.hit(sm.reset, now, 0.5, 1, 0, 0.3);
        break;
      case 'nudge':
        this.hit(sm.nudge, now, 0.75, 1, 0, 0.3);
        break;
      case 'tilt':
        this.hit(sm.tilt, now, 0.55, 1, 0.1, 0.2);
        mixer.duck(now, 0.06, 1.8);
        this.busyUntil = now + 1.8;
        break;
      case 'warn':
        for (const at of [0, 0.16]) {
          inst.stab(now + at, [deg(7), deg(8)], 0.07, { gain: 2.4, bright: 0.9, hall: 0.1 }, 'sfx');
        }
        break;
      case 'save':
        mixer.duck(t, 0.6, 0.9);
        for (let i = 0; i < 6; i++) pluck(i, chordTone(tones, i), (0.7 + i * 0.07) * soft, i % 2 ? 0.35 : -0.35);
        bell(6, chordTone(tones, 7), 0.9 * soft);
        stab(6, [chordTone(tones, 0), chordTone(tones, 2), chordTone(tones, 4)], 3, 0.55 * soft);
        this.hit(sm.sparkle, t + 6 * s16, 0.2 * soft, 1, 0.4);
        break;
      case 'drain': {
        // end of ball: a falling line, the bonus counting up, then the total
        mixer.duck(t, 0.55, 1.9);
        lead(0, deg(11), 2, 0.9);
        lead(2, deg(9), 2, 0.85);
        lead(4, deg(7), 3, 0.85);
        for (let i = 0; i < 8; i++) {
          pluck(6 + i, deg(4 + i), 0.55 + i * 0.05, -0.5 + i * 0.14);
          this.hit(sm.rim, t + (6 + i) * s16, 0.14, 1 + i * 0.05, 0.15);
        }
        const end = 14;
        stab(end, [deg(0), deg(2), deg(4), deg(8)], 4, 0.95);
        bell(end, deg(14), 0.9);
        this.hit(sm.kick, t + end * s16, 0.6);
        this.hit(sm.crash, t + end * s16, 0.18, 1, 0.3);
        this.busyUntil = t + 16 * s16;
        break;
      }
      case 'gameover': {
        const beat = 4 * s16;
        mixer.duck(t, 0.12, 8 * beat);
        const chords: [number, number, number[]][] = [
          [0, 2, [deg(-2), deg(0), deg(2), deg(4)]],
          [2, 1, [deg(-4), deg(-2), deg(0), deg(3)]],
          [3, 2, [deg(-3), deg(-1) + 1, deg(1), deg(4)]],
          [5, 4, [deg(-7), deg(-3), deg(0), deg(2)]],
        ];
        for (const [at, len, notes] of chords) inst.pad(t + at * beat, notes, len * beat, { gain: 2.1, bright: 1.3, attack: 0.05 }, 'sfx');
        const tune: [number, number, number][] = [
          [0, deg(9), 1],
          [1, deg(7), 1],
          [2, deg(5), 1],
          [3, deg(6) + 1, 2],
          [5, deg(7), 4],
        ];
        for (const [at, midi, len] of tune) {
          lead(at * 4, midi, len * 3.6, 1.1);
          bell(at * 4, midi + 12, 0.4);
        }
        inst.bass(t + 5 * beat, deg(-14), 4 * beat, { gain: 0.8, squelch: 0.1 });
        this.hit(sm.impact, t + 5 * beat, 0.45, 0.8, 0.5);
        this.busyUntil = t + 9 * beat;
        break;
      }
      case 'skill':
        mixer.duck(t, 0.5, 1);
        for (let i = 0; i < 4; i++) {
          lead(i * 0.75, chordTone(tones, i * 2), 0.7, 0.75);
          bell(i * 0.75, chordTone(tones, i * 2) + 12, 0.5);
        }
        stab(3, [chordTone(tones, 0), chordTone(tones, 2), chordTone(tones, 4)], 5, 1);
        lead(3, chordTone(tones, 7), 5, 0.8);
        this.hit(sm.sparkle, t + 3 * s16, 0.3, 1, 0.5);
        this.hit(sm.impact, t + 3 * s16, 0.28, 1.4);
        this.busyUntil = t + 8 * s16;
        break;
      case 'multiplier':
        bell(0, chordTone(tones, 5), 0.9 * soft, -0.2);
        bell(2, chordTone(tones, 7), 1 * soft, 0.2);
        pluck(0, chordTone(tones, 2), 0.8 * soft);
        pluck(2, chordTone(tones, 4), 0.9 * soft);
        this.hit(sm.sparkle, t + 2 * s16, 0.14 * soft, 1.25, 0.4);
        break;
      case 'extra': {
        // the knocker, the oldest sound of winning
        this.hit(sm.knocker, now, 0.95, 1, 0, 0.45);
        mixer.duck(t, 0.35, 16 * s16);
        const tune: [number, number, number][] = [
          [1, deg(7), 0.8],
          [2, deg(7), 0.8],
          [3, deg(7), 0.8],
          [4, deg(11), 3],
          [8, deg(9), 1.6],
          [10, deg(11), 1.6],
          [12, deg(14), 5],
        ];
        for (const [at, midi, len] of tune) {
          lead(at, midi, len, 1);
          bell(at, midi + 12, 0.45);
        }
        stab(4, [deg(0), deg(2), deg(4)], 3, 0.9);
        stab(12, [deg(0), deg(4), deg(7), deg(9)], 5, 1);
        this.hit(sm.crash, t + 12 * s16, 0.25, 1, 0.3);
        this.hit(sm.impact, t + 12 * s16, 0.35, 1.2);
        this.busyUntil = t + 17 * s16;
        break;
      }
      case 'combo': {
        this.comboN = now - this.comboT < 6 ? Math.min(6, this.comboN + 1) : 1;
        this.comboT = now;
        const base = 1 + this.comboN;
        for (let i = 0; i < 4; i++) pluck(i * 0.5, chordTone(tones, base + i), (0.75 + i * 0.1) * soft, -0.45 + i * 0.3);
        bell(2, chordTone(tones, base + 5), 0.8 * soft);
        this.hit(sm.swish, now, 0.25 * soft, 1.2, 0.2);
        break;
      }
      case 'lock':
        mixer.duck(now, 0.45, 1.4);
        this.hit(sm.growl, now + 0.05, 0.75, 1, 0.35);
        this.hit(sm.reset, now + 0.02, 0.45, 0.7, 0, 0.3);
        lead(2, deg(4), 2, 0.9, -0.2);
        lead(4, deg(2), 2, 0.9);
        lead(6, deg(0), 2, 0.9, 0.2);
        lead(8, deg(4), 6, 1);
        stab(8, [deg(-7), deg(0), deg(4)], 5, 0.8);
        this.hit(sm.impact, t + 8 * s16, 0.4, 0.9, 0.3);
        this.busyUntil = t + 14 * s16;
        break;
      case 'multiball': {
        // alarm and riser into a drop that lands on the half bar, where the music turns urgent
        const drop = Math.max(music.nextGrid(now + 1.15, 8), now + 1.15);
        const len = drop - now;
        music.holdUrgentUntil(drop);
        mixer.duck(now, 0.4, len);
        this.hit(sm.riser, now, 0.62, sm.riser.duration / len, 0.25);
        const eighth = 2 * s16;
        for (let i = Math.floor(len / eighth); i >= 1; i--) {
          const at = drop - i * eighth;
          if (at > now) inst.lead(at, deg(i % 2 ? 11 : 7), eighth * 0.7, { gain: 0.75, neon: true, pan: i % 2 ? 0.4 : -0.4 }, 'sfx');
        }
        for (let i = 8; i >= 1; i--) this.hit(sm.snare, drop - (i * s16) / 2, 0.34 - i * 0.033, 1 + (8 - i) * 0.02, 0.1);
        this.hit(sm.impact, drop, 0.75, 1, 0.3);
        this.hit(sm.crash, drop, 0.34, 1, 0.4);
        this.hit(sm.sparkle, drop, 0.25, 0.9, 0.5);
        const at = (drop - t) / s16;
        const chord = [deg(0), deg(2), deg(4), deg(7)];
        stab(at, chord, 2, 1.1);
        stab(at + 3, chord, 2, 0.9, -0.3);
        stab(at + 6, chord.map((m) => m + 5), 4, 1, 0.3);
        for (let i = 0; i < 10; i++) bell(at + i * 0.66, deg(7 + i * 2), 0.6 - i * 0.04, i % 2 ? 0.5 : -0.5);
        this.busyUntil = drop + 8 * s16;
        break;
      }
      case 'jackpot': {
        const again = now - this.jackpotT < 5;
        this.jackpotT = now;
        this.jackpotN = again ? (this.jackpotN + 1) % 5 : 0;
        if (again) {
          // a run of jackpots: a short rising answer that leaves the music driving
          const up = this.jackpotN;
          mixer.duck(t, 0.72, 0.35);
          this.hit(sm.impact, t, 0.28, 1.5);
          for (let i = 0; i < 6; i++) bell(i * 0.5, chordTone(tones, up + i), 0.62, i % 2 ? 0.5 : -0.5);
          stab(0, [chordTone(tones, up), chordTone(tones, up + 2), chordTone(tones, up + 4)], 1.4, 0.75);
          this.busyUntil = t + 4 * s16;
          break;
        }
        mixer.duck(t, 0.42, 1.4);
        this.hit(sm.knocker, now, 0.6, 1.1, 0, 0.4);
        this.hit(sm.impact, t, 0.66, 1.1, 0.25);
        this.hit(sm.crash, t, 0.28, 1, 0.35);
        for (let i = 0; i < 14; i++) bell(i * 0.5, chordTone(tones, i), 0.75 - i * 0.015, i % 2 ? 0.55 : -0.55);
        const chord = [chordTone(tones, 0), chordTone(tones, 1), chordTone(tones, 2), chordTone(tones, 4)];
        stab(0, chord, 1.6, 1.15);
        stab(3, chord, 1.6, 1);
        stab(6, chord.map((m) => m + 12), 6, 0.85);
        lead(6, chordTone(tones, 7), 8, 0.8);
        this.hit(sm.sparkle, t + 6 * s16, 0.35, 1, 0.5);
        this.busyUntil = t + 14 * s16;
        break;
      }
      case 'mode':
        mixer.duck(t, 0.55, 0.9);
        this.hit(sm.riser, now, 0.3 * soft, sm.riser.duration / Math.max(0.3, t + 6 * s16 - now), 0.3);
        for (let i = 0; i < 3; i++) stab(i * 2, [deg(i * 2), deg(i * 2 + 2), deg(i * 2 + 4)], 1, (0.55 + i * 0.12) * soft, (i - 1) * 0.3);
        stab(6, [deg(7), deg(9), deg(11), deg(14)], 4, 0.9 * soft);
        this.hit(sm.impact, t + 6 * s16, 0.4 * soft, 1, 0.3);
        break;
      default:
        bell(0, chordTone(tones, 4), 0.7);
    }
  }

  /** light shows: only a little colour, the rules already speak through play() */
  show(name: string, now: number): void {
    if (!this.allow(`show:${name}`, now)) return;
    if (name === 'storm') this.hit(this.samples.thunder, now, 0.42, 1, 0.3);
    else if (name === 'sweep') {
      this.hit(this.samples.sparkle, now, 0.16, 0.85, 0.5);
      this.hit(this.samples.whooshUp, now, 0.2, 1.2, 0.3);
    } else if (name === 'flash') this.hit(this.samples.sparkle, now, 0.07, 1.3, 0.4);
  }
}
