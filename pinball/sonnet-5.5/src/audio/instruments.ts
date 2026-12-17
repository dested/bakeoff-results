// Pitched voices shared by the soundtrack and the jingles.
import type { Mixer, Sends } from './mixer.ts';
import { BELL_HZ, type Samples } from './samples.ts';
import { hz } from './theory.ts';
import { clamp } from './dsp.ts';

export interface NoteOpts extends Sends {
  gain?: number;
  pan?: number;
  dest?: AudioNode;
  bright?: number; // filter cutoff multiplier
}

export type Line = 'music' | 'sfx';

export class Instruments {
  private mixer: Mixer;
  private samples: Samples;
  private glass: PeriodicWave;
  private reed: PeriodicWave;

  constructor(mixer: Mixer, samples: Samples) {
    this.mixer = mixer;
    this.samples = samples;
    const wave = (amps: number[]) => {
      const re = new Float32Array(amps.length + 1);
      const im = new Float32Array(amps.length + 1);
      amps.forEach((a, i) => (im[i + 1] = a));
      return mixer.ctx.createPeriodicWave(re, im);
    };
    this.glass = wave([1, 0.5, 0.12, 0.2, 0, 0.08, 0, 0.04]);
    this.reed = wave([1, 0.1, 0.55, 0.05, 0.3, 0.03, 0.2, 0, 0.12, 0, 0.08]);
  }

  private bus(line: Line) {
    return line === 'music' ? this.mixer.music : this.mixer.sfx;
  }

  private osc(type: OscillatorType | PeriodicWave, f: number, t: number, end: number, detune = 0): OscillatorNode {
    const o = this.mixer.ctx.createOscillator();
    if (typeof type === 'string') o.type = type as OscillatorType;
    else o.setPeriodicWave(type);
    o.frequency.value = f;
    o.detune.value = detune;
    o.start(t);
    o.stop(end);
    return o;
  }

  private env(t: number, peak: number, attack: number, hold: number, release: number): GainNode {
    const g = this.mixer.ctx.createGain();
    g.gain.value = 0;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.setTargetAtTime(peak * 0.72, t + attack, Math.max(0.02, hold * 0.4));
    g.gain.setTargetAtTime(0, t + Math.max(attack, hold), release / 4);
    return g;
  }

  private lowpass(t: number, from: number, to: number, tau: number, q: number): BiquadFilterNode {
    const f = this.mixer.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.Q.value = q;
    f.frequency.setValueAtTime(clamp(from, 40, 16000), t);
    f.frequency.setTargetAtTime(clamp(to, 40, 16000), t, tau);
    return f;
  }

  /** wide, slowly breathing chord */
  pad(t: number, midis: number[], dur: number, o: NoteOpts & { type?: OscillatorType; attack?: number } = {}, line: Line = 'music'): void {
    const ctx = this.mixer.ctx;
    const end = t + dur + 1.3;
    const bright = o.bright ?? 1;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 0.8;
    filter.frequency.setValueAtTime(850 * bright, t);
    filter.frequency.linearRampToValueAtTime(2100 * bright, t + dur * 0.55);
    filter.frequency.linearRampToValueAtTime(1000 * bright, t + dur + 0.5);
    const peak = (o.gain ?? 1) * 0.052;
    const env = ctx.createGain();
    env.gain.value = 0;
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(peak, t + (o.attack ?? 0.28));
    // released on the bar line, so it overlaps the next chord's attack with no hole between
    env.gain.setValueAtTime(peak, t + dur);
    env.gain.setTargetAtTime(0, t + dur, 0.3);
    for (const side of [-1, 1]) {
      const pan = ctx.createStereoPanner();
      pan.pan.value = side * 0.62;
      pan.connect(filter);
      for (const m of midis) this.osc(o.type ?? 'sawtooth', hz(m), t, end, side * 8 + (m % 3) - 1).connect(pan);
    }
    filter.connect(env);
    this.mixer.route(env, this.bus(line), { dest: o.dest, hall: o.hall ?? 0.55, echo: o.echo }, end);
  }

  bass(t: number, midi: number, dur: number, o: NoteOpts & { squelch?: number } = {}): void {
    const end = t + dur + 0.12;
    const f = hz(midi);
    const env = this.env(t, (o.gain ?? 1) * 0.22, 0.006, dur, 0.09);
    const squelch = o.squelch ?? 1;
    const lp = this.lowpass(t, f * 4 + 900 * squelch * (o.bright ?? 1), f * 2.5 + 110, 0.06, 5);
    this.osc('sawtooth', f, t, end).connect(lp);
    this.osc('square', f * 2, t, end, 6).connect(lp);
    lp.connect(env);
    const sub = this.mixer.ctx.createGain();
    sub.gain.value = 0.85;
    this.osc('sine', f, t, end).connect(sub);
    sub.connect(env);
    this.mixer.route(env, this.mixer.music, { dest: o.dest }, end);
  }

  /** short filtered pluck for arpeggios and fanfares */
  pluck(t: number, midi: number, dur: number, o: NoteOpts & { type?: OscillatorType } = {}, line: Line = 'music'): void {
    const end = t + dur + 0.2;
    const f = hz(midi);
    const env = this.env(t, (o.gain ?? 1) * 0.12, 0.003, dur * 0.6, 0.16);
    const lp = this.lowpass(t, f * 7 * (o.bright ?? 1), f * 1.6, 0.055, 2.5);
    this.osc(o.type ?? this.reed, f, t, end).connect(lp);
    this.osc(this.glass, f * 2, t, end, 7).connect(lp);
    lp.connect(env);
    this.mixer.route(env, this.bus(line), o, end);
  }

  /** the singing voice that carries the hook */
  lead(t: number, midi: number, dur: number, o: NoteOpts & { neon?: boolean } = {}, line: Line = 'music'): void {
    const ctx = this.mixer.ctx;
    const end = t + dur + 0.45;
    const f = hz(midi);
    const env = this.env(t, (o.gain ?? 1) * 0.106, o.neon ? 0.012 : 0.028, dur, 0.34);
    const lp = this.lowpass(t, (o.neon ? 5200 : 3600) * (o.bright ?? 1), o.neon ? 2600 : 1900, 0.18, 1.6);
    const vib = this.osc('sine', 5.4, t, end);
    const depth = ctx.createGain();
    depth.gain.value = 0;
    depth.gain.setValueAtTime(0, t + 0.16);
    depth.gain.linearRampToValueAtTime(13, t + 0.42);
    vib.connect(depth);
    const voices: [OscillatorType | PeriodicWave, number, number][] = o.neon
      ? [
          ['sawtooth', f, -9],
          ['sawtooth', f, 9],
          ['square', f / 2, 0],
        ]
      : [
          [this.glass, f, -5],
          [this.reed, f, 6],
          ['sine', f * 2, 3],
        ];
    voices.forEach(([type, freq, cents], i) => {
      const osc = this.osc(type, freq, t, end, cents);
      // a little scoop into the note
      osc.detune.setValueAtTime(cents - 45, t);
      osc.detune.linearRampToValueAtTime(cents, t + 0.055);
      depth.connect(osc.detune);
      if (i === 2) {
        const g = ctx.createGain();
        g.gain.value = 0.3;
        osc.connect(g);
        g.connect(lp);
      } else osc.connect(lp);
    });
    lp.connect(env);
    this.mixer.route(env, this.bus(line), { ...o, hall: o.hall ?? 0.4, echo: o.echo ?? 0.3 }, end);
  }

  /** brassy chord hit */
  stab(t: number, midis: number[], dur: number, o: NoteOpts = {}, line: Line = 'music'): void {
    const end = t + dur + 0.3;
    const env = this.env(t, (o.gain ?? 1) * 0.06, 0.008, dur, 0.2);
    const lp = this.lowpass(t, 5200 * (o.bright ?? 1), 700, 0.11, 2);
    for (const m of midis) {
      this.osc('sawtooth', hz(m), t, end, -7).connect(lp);
      this.osc('sawtooth', hz(m), t, end, 8).connect(lp);
    }
    lp.connect(env);
    this.mixer.route(env, this.bus(line), { ...o, hall: o.hall ?? 0.4 }, end);
  }

  bell(t: number, midi: number, o: NoteOpts = {}, line: Line = 'sfx'): void {
    this.mixer.play(
      this.samples.bell,
      t,
      { gain: (o.gain ?? 1) * 0.3, rate: hz(midi) / BELL_HZ, pan: o.pan, dest: o.dest, hall: o.hall, echo: o.echo, room: o.room },
      this.bus(line),
    );
  }
}
