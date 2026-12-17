// One physics event in, one (or two) sounds out. Loudness and brightness follow the impact
// speed, position sets the stereo placement, and floods of small hits are thinned.
import type { Ev } from '../engine/physics.ts';
import { clamp, makeRand, type Rand } from './dsp.ts';
import type { Instruments } from './instruments.ts';
import type { Mixer, PlayOpts } from './mixer.ts';
import type { Music } from './music.ts';
import type { Samples } from './samples.ts';
import { chordTone } from './theory.ts';

export class Sfx {
  width = 520;
  private mixer: Mixer;
  private samples: Samples;
  private inst: Instruments;
  private music: Music;
  private rand: Rand = makeRand(9001);
  private last = new Map<string, number>();
  private recent: number[] = []; // times of the last few wall / rubber ticks
  private turn = 0;
  private spinN = 0;
  private spinT = -10;

  constructor(mixer: Mixer, samples: Samples, inst: Instruments, music: Music) {
    this.mixer = mixer;
    this.samples = samples;
    this.inst = inst;
    this.music = music;
  }

  private allow(key: string, t: number, gap: number): boolean {
    const prev = this.last.get(key);
    if (prev !== undefined && t - prev < gap && t >= prev) return false;
    this.last.set(key, t);
    return true;
  }

  /** at most three rail ticks in any 50 ms */
  private tickBudget(t: number): boolean {
    while (this.recent.length && t - this.recent[0] > 0.05) this.recent.shift();
    if (this.recent.length >= 3) return false;
    this.recent.push(t);
    return true;
  }

  private jitter(spread = 0.06): number {
    return 1 + (this.rand() - 0.5) * spread;
  }

  private pick(list: AudioBuffer[]): AudioBuffer {
    this.turn = (this.turn + 1) % 997;
    return list[this.turn % list.length];
  }

  private play(buf: AudioBuffer, t: number, o: PlayOpts): void {
    this.mixer.play(buf, t, o);
  }

  private chime(t: number, midi: number, gain: number, pan: number, hall = 0.3, echo = 0): void {
    this.inst.bell(t, midi, { gain, pan, hall, echo });
  }

  event(e: Ev, t: number): void {
    const sm = this.samples;
    const pan = clamp((e.x / this.width - 0.5) * 1.5, -0.8, 0.8);
    const n = (ref: number) => clamp(e.v / ref, 0, 1);
    const tones = () => this.music.chordAt(t);

    switch (e.k) {
      case 'bumper': {
        if (!this.allow(`bumper${e.i}`, t, 0.045)) return;
        const k = e.i % 3;
        this.play(sm.bumper[k], t, { gain: 0.66 + 0.26 * n(1500), rate: (0.93 + k * 0.07) * this.jitter(0.04), pan, room: 0.22 });
        this.chime(t + 0.006, chordTone(tones(), [0, 2, 4][k]) + 12, 0.7, pan * 1.1, 0.3);
        break;
      }
      case 'sling':
        if (!this.allow(`sling${e.i}`, t, 0.06)) return;
        this.play(this.pick(sm.sling), t, { gain: 0.56 + 0.24 * n(1600), rate: this.jitter(), pan: pan * 1.2, room: 0.22 });
        break;
      case 'target':
        if (!this.allow(`target${e.i}`, t, 0.09)) return;
        this.play(this.pick(sm.target), t, { gain: 0.45 + 0.3 * n(1600), rate: 1 + (e.i % 3) * 0.05, pan, room: 0.22 });
        this.chime(t + 0.01, chordTone(tones(), 3 + (e.i % 3)), 0.55, pan, 0.3);
        break;
      case 'drop':
        if (!this.allow(`drop${e.i}`, t, 0.08)) return;
        this.play(this.pick(sm.drop), t, { gain: 0.66 + 0.24 * n(1600), rate: 0.95 + (e.i % 3) * 0.06, pan, room: 0.3 });
        this.chime(t + 0.03, chordTone(tones(), e.i % 3), 0.45, pan, 0.35);
        break;
      case 'rollover':
        if (!this.allow(`rollover${e.i}`, t, 0.12)) return;
        this.play(sm.wall[0], t, { gain: 0.2, rate: 0.8, pan });
        this.chime(t, chordTone(tones(), 5 + (e.i % 3)), 0.8, pan, 0.4, 0.3);
        break;
      case 'spinner': {
        if (!this.allow('spinner', t, 0.024)) return;
        const speed = n(45);
        this.spinN = t - this.spinT < 0.45 ? this.spinN + 1 : 0;
        this.spinT = t;
        this.play(this.pick(sm.spin), t, { gain: 0.36 + 0.34 * speed, rate: 0.82 + 0.36 * speed, pan, room: 0.18 });
        this.chime(t, chordTone(tones(), 3 + (this.spinN % 8)), 0.2, pan, 0.25);
        break;
      }
      case 'saucer':
        if (!this.allow('saucer', t, 0.2)) return;
        this.play(sm.gulp, t, { gain: 0.82, pan: pan * 0.7, hall: 0.22, room: 0.2 });
        this.mixer.duck(t, 0.55, 0.55);
        break;
      case 'eject':
        if (!this.allow('eject', t, 0.1)) return;
        this.play(sm.eject, t, { gain: 0.9, pan: pan * 0.7, room: 0.4, hall: 0.16 });
        break;
      case 'sensor':
        if (e.v < 900 || !this.allow('sensor', t, 0.25)) return;
        this.play(sm.swish, t, { gain: 0.08 + 0.2 * n(3000), rate: 0.9 + 0.4 * n(3000), pan });
        break;
      case 'kickback':
        if (!this.allow('kickback', t, 0.2)) return;
        this.play(sm.kickback, t, { gain: 0.85, pan, room: 0.3, hall: 0.2 });
        break;
      case 'rampEnter': {
        if (!this.allow(`ramp${e.i}`, t, 0.15)) return;
        const speed = n(2000);
        this.play(sm.whooshUp, t, { gain: 0.3 + 0.3 * speed, rate: 0.82 + 0.45 * speed, pan, hall: 0.18 });
        this.play(this.pick(sm.wall), t, { gain: 0.22, rate: 0.62, pan });
        break;
      }
      case 'rampExit': {
        if (!this.allow(`exit${e.i}`, t, 0.2)) return;
        // wire clank onto the inlane, then the reward chime
        this.play(this.pick(sm.wall), t, { gain: 0.34, rate: 0.7, pan, room: 0.35 });
        this.play(this.pick(sm.rubber), t + 0.012, { gain: 0.3, rate: 1.1, pan });
        const c = tones();
        this.chime(t, chordTone(c, 4), 0.75, pan * 0.6, 0.45, 0.3);
        this.chime(t + this.music.sixteenth, chordTone(c, 7), 0.75, -pan * 0.6, 0.45, 0.3);
        break;
      }
      case 'rampFail':
        if (!this.allow(`fail${e.i}`, t, 0.2)) return;
        this.play(sm.whooshDown, t, { gain: 0.34 + 0.2 * n(1500), pan, hall: 0.15 });
        break;
      case 'drain':
        if (!this.allow('drain', t, 0.15)) return;
        this.play(sm.drain, t, { gain: 0.66, pan: pan * 0.5, hall: 0.3 });
        this.play(sm.trough, t + 0.7, { gain: 0.42, pan: 0.2, room: 0.45 });
        this.mixer.duck(t, 0.62, 0.7);
        break;
      case 'wall':
        if (!this.allow('wall', t, 0.012) || !this.tickBudget(t) || !this.mixer.canPlay(20)) return;
        this.play(this.pick(sm.wall), t, {
          gain: 0.05 + 0.34 * Math.pow(n(2600), 1.3),
          rate: (0.86 + 0.24 * n(2600)) * this.jitter(0.12),
          lowpass: 2200 + 14000 * n(2400),
          pan,
          room: 0.18,
        });
        break;
      case 'rubber':
        if (!this.allow('rubber', t, 0.022) || !this.tickBudget(t)) return;
        this.play(this.pick(sm.rubber), t, { gain: 0.1 + 0.44 * n(2200), rate: (0.9 + 0.2 * n(2200)) * this.jitter(0.1), pan, room: 0.15 });
        break;
      case 'flip':
        // the loudest, driest thing on the table: it answers the player's finger
        if (!this.allow(`flip${e.i}`, t, 0.03)) return;
        this.play(this.pick(sm.flipUp), t, { gain: 0.76, rate: this.jitter(0.05), pan: pan * 1.25, room: 0.26 });
        break;
      case 'unflip':
        if (!this.allow(`unflip${e.i}`, t, 0.03)) return;
        this.play(this.pick(sm.flipDown), t, { gain: 0.36, rate: this.jitter(0.08), pan: pan * 1.25, room: 0.2 });
        break;
      case 'flipperHit':
        if (!this.allow('flipperHit', t, 0.04)) return;
        this.play(this.pick(sm.flipperHit), t, { gain: 0.16 + 0.52 * n(2200), rate: 0.9 + 0.25 * n(2200), pan, room: 0.2 });
        break;
      case 'ballHit':
        if (!this.allow('ballHit', t, 0.035)) return;
        this.play(this.pick(sm.ballHit), t, { gain: 0.16 + 0.5 * n(2000), rate: this.jitter(0.1), pan, room: 0.25 });
        break;
      case 'plunge':
        if (!this.allow('plunge', t, 0.15)) return;
        this.play(sm.plunge, t, { gain: 0.55 + 0.35 * n(2000), rate: 0.88 + 0.22 * n(2000), pan: 0.55, room: 0.3 });
        break;
      case 'ballSearch':
        if (!this.allow('ballSearch', t, 0.5)) return;
        this.play(sm.search, t, { gain: 0.55, pan: 0, room: 0.35 });
        break;
      case 'escape':
        break;
    }
  }
}
