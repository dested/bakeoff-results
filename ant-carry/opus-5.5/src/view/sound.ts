/**
 * Everything you hear is made here, from what the simulation is doing:
 *  - feet: a patter of tiny ticks, as loud as the crowd in view is busy;
 *  - drag: wood sliding over the floor, following the speed of the load;
 *  - knocks: the load meeting a wall;
 *  - plucks: one soft note each time an ant has had enough and tries another way, pitched by the way it turns to;
 *  - a pad under it all that opens when the load moves and changes chord with each slit.
 */
import { Mode } from '../sim/ant.ts';
import type { World } from '../sim/world.ts';

// Two octaves of a pentatonic scale per stage, in Hz.
const SCALES = [
  [146.83, 174.61, 196.0, 220.0, 261.63, 293.66, 349.23, 392.0, 440.0, 523.25],
  [174.61, 196.0, 220.0, 261.63, 293.66, 349.23, 392.0, 440.0, 523.25, 587.33],
  [196.0, 220.0, 246.94, 293.66, 329.63, 392.0, 440.0, 493.88, 587.33, 659.25],
];
const CHORDS = [
  [73.42, 110.0, 174.61, 220.0],
  [87.31, 130.81, 196.0, 220.0],
  [98.0, 146.83, 246.94, 293.66],
];

export class Sound {
  on = false;
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private room!: ConvolverNode;
  private feet!: GainNode;
  private drag!: GainNode;
  private dragTone!: BiquadFilterNode;
  private pad!: GainNode;
  private padTone!: BiquadFilterNode;
  private voices: OscillatorNode[] = [];
  private readonly fed = new Map<number, number>();
  private knockLevel = 0;
  private knockPeak = 0;
  private lastKnock = 0;
  private lastPluck = 0;
  private stage = 0;
  private world: World | null = null;

  /** In the film the sound starts by itself. Elsewhere it waits for the button. */
  arm(auto: boolean) {
    if (!auto) return;
    this.on = true;
    this.start();
    const wake = () => {
      if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
    };
    for (const e of ['pointerdown', 'pointermove', 'keydown', 'focus', 'visibilitychange']) addEventListener(e, wake);
    const id = setInterval(() => {
      wake();
      if (this.ctx?.state === 'running') clearInterval(id);
    }, 250);
  }

  toggle() {
    this.on = !this.on;
    if (this.on) this.start();
    if (this.ctx) this.out.gain.setTargetAtTime(this.on ? 1.25 : 0, this.ctx.currentTime, 0.08);
  }

  private start() {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    let ctx: AudioContext;
    try {
      ctx = new AudioContext();
    } catch {
      this.on = false;
      return;
    }
    this.ctx = ctx;
    void ctx.resume();
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.ratio.value = 6;
    limiter.connect(ctx.destination);
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.out.gain.setTargetAtTime(1.25, ctx.currentTime, 0.4);
    this.out.connect(limiter);

    this.room = ctx.createConvolver();
    this.room.buffer = this.buffer(2.2, 2, (t) => (Math.random() * 2 - 1) * Math.exp(-t * 3.2) * 0.5);
    const wet = ctx.createGain();
    wet.gain.value = 0.42;
    this.room.connect(wet).connect(this.out);

    // Feet: a long loop of very short ticks.
    const rate = ctx.sampleRate;
    const loop = ctx.createBuffer(2, rate * 5, rate);
    for (let c = 0; c < 2; c++) {
      const d = loop.getChannelData(c);
      for (let k = 0; k < 900; k++) {
        const at = Math.floor(Math.random() * (d.length - 600));
        const f = 1800 + Math.random() * 5200;
        const a = 0.12 + 0.5 * Math.random() ** 4;
        const life = 0.0006 + Math.random() * 0.0016;
        for (let i = 0; i < 500; i++) {
          const t = i / rate;
          d[at + i] += a * Math.sin(2 * Math.PI * f * t) * Math.exp(-t / life);
        }
      }
    }
    this.feet = this.looped(loop, 0.0);
    const soft = ctx.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = 5200;
    this.feet.connect(soft).connect(this.out);

    // Drag: brown noise with a little stick and slip.
    let b = 0;
    const noise = this.buffer(6, 2, (t) => {
      b = b * 0.985 + (Math.random() * 2 - 1) * 0.12;
      return b * (0.65 + 0.35 * Math.sin(t * 2 * Math.PI * 7) * Math.sin(t * 2 * Math.PI * (4 / 3)));
    });
    this.drag = this.looped(noise, 0);
    this.dragTone = ctx.createBiquadFilter();
    this.dragTone.type = 'bandpass';
    this.dragTone.frequency.value = 300;
    this.dragTone.Q.value = 0.6;
    const dull = ctx.createBiquadFilter();
    dull.type = 'lowpass';
    dull.frequency.value = 900;
    this.drag.connect(this.dragTone).connect(dull).connect(this.out);

    // Pad.
    this.pad = ctx.createGain();
    this.pad.gain.value = 0.05;
    this.padTone = ctx.createBiquadFilter();
    this.padTone.type = 'lowpass';
    this.padTone.frequency.value = 300;
    this.padTone.Q.value = 0.3;
    this.pad.connect(this.padTone);
    this.padTone.connect(this.out);
    this.padTone.connect(this.room);
    CHORDS[0].forEach((f, i) => {
      for (const cents of [-5, 5]) {
        const o = ctx.createOscillator();
        o.type = i === 0 ? 'triangle' : 'sawtooth';
        o.frequency.value = f;
        o.detune.value = cents + i;
        const g = ctx.createGain();
        g.gain.value = i === 0 ? 0.55 : 0.16;
        const p = ctx.createStereoPanner();
        p.pan.value = (cents / 5) * 0.5;
        o.connect(g).connect(p).connect(this.pad);
        o.start();
        this.voices.push(o);
      }
    });
  }

  private buffer(seconds: number, channels: number, f: (t: number) => number) {
    const ctx = this.ctx!;
    const b = ctx.createBuffer(channels, Math.floor(seconds * ctx.sampleRate), ctx.sampleRate);
    for (let c = 0; c < channels; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < d.length; i++) d[i] = f(i / ctx.sampleRate);
    }
    return b;
  }

  private looped(b: AudioBuffer, gain: number): GainNode {
    const s = this.ctx!.createBufferSource();
    s.buffer = b;
    s.loop = true;
    const g = this.ctx!.createGain();
    g.gain.value = gain;
    s.connect(g);
    s.start();
    return g;
  }

  /** Called with the largest wall impulse of every simulated step. A jump over the running level is a knock. */
  knock(p: number) {
    if (p > this.knockLevel * 2.5 + 0.35) this.knockPeak = Math.max(this.knockPeak, p - this.knockLevel);
    this.knockLevel += (p - this.knockLevel) * 0.2;
  }

  cleared(n: number) {
    if (!this.ctx || !this.on) return;
    this.setStage(n);
    // A small rising figure on the new chord.
    const s = SCALES[n];
    const run = n === 2 ? [0, 2, 3, 5, 7, 8, 9] : [0, 2, 4, 5, 7];
    run.forEach((k, i) => this.pluck(s[k], 0.3, (i / run.length) * 1.2 - 0.6, this.ctx!.currentTime + 0.05 + i * 0.11, 1.6));
  }

  private setStage(n: number) {
    if (this.stage === n || !this.ctx) return;
    this.stage = n;
    const t = this.ctx.currentTime;
    CHORDS[n].forEach((f, i) => {
      this.voices[i * 2].frequency.setTargetAtTime(f, t, 0.25);
      this.voices[i * 2 + 1].frequency.setTargetAtTime(f, t, 0.25);
    });
  }

  private pluck(f: number, level: number, pan: number, at: number, length = 0.5) {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(level, at + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0004, at + length);
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-0.9, Math.min(0.9, pan));
    g.connect(p);
    p.connect(this.out);
    p.connect(this.room);
    // A wooden bar: the fundamental, and an overtone near the fourth that dies at once.
    for (const [k, a, l] of [[1, 1, length], [3.93, 0.22, length * 0.22], [9.4, 0.06, 0.05]]) {
      const o = ctx.createOscillator();
      o.frequency.value = f * k;
      const og = ctx.createGain();
      og.gain.setValueAtTime(a, at);
      og.gain.exponentialRampToValueAtTime(0.0005, at + l);
      o.connect(og).connect(g);
      o.start(at);
      o.stop(at + length + 0.05);
    }
  }

  private thud(level: number, pan: number) {
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    p.connect(this.out);
    p.connect(this.room);
    for (const [f, a, l] of [[118, 1, 0.16], [287, 0.5, 0.09], [710, 0.28, 0.05], [1460, 0.12, 0.03]]) {
      const o = ctx.createOscillator();
      o.frequency.setValueAtTime(f * (1 + 0.25 * level), t);
      o.frequency.exponentialRampToValueAtTime(f, t + 0.03);
      const g = ctx.createGain();
      g.gain.setValueAtTime(a * level * 0.55, t);
      g.gain.exponentialRampToValueAtTime(0.0004, t + l);
      o.connect(g).connect(p);
      o.start(t);
      o.stop(t + l + 0.02);
    }
  }

  update(world: World, rate: number, span: number) {
    if (!this.ctx || !this.on || this.ctx.state !== 'running') {
      this.knockPeak = 0;
      return;
    }
    const ctx = this.ctx;
    const t = ctx.currentTime;
    if (world !== this.world) {
      this.world = world;
      this.fed.clear();
    }
    if (world.through !== this.stage) this.setStage(world.through);
    const near = Math.min(1, 5 / span); // louder from close by
    const fast = Math.min(1, Math.log2(Math.max(1, rate)) / 5);
    const still = rate < 0.05;
    let walking = 0;
    for (const a of world.ants) {
      if (a.mode === Mode.Search || a.mode === Mode.Climb) walking++;
      const was = this.fed.get(a.id) ?? 0;
      if (a.stubborn > was + 0.5 && t - this.lastPluck > 0.07) {
        const scale = SCALES[this.stage];
        const k = Math.floor(((Math.atan2(a.wantY, a.wantX) / Math.PI + 1) / 2) * scale.length) % scale.length;
        this.pluck(scale[k], 0.11 + 0.08 * Math.random(), a.x / 12, t + Math.random() * 0.06, 0.55);
        this.lastPluck = t;
      }
      this.fed.set(a.id, a.stubborn);
    }
    const speed = Math.min(1, (Math.hypot(world.load.vx, world.load.vy) + Math.abs(world.load.va) * 2) / 0.8);
    this.feet.gain.setTargetAtTime(still ? 0 : (0.05 + 0.3 * near) * Math.min(1.4, 0.35 + walking / 130) * (1 + fast * 0.6), t, 0.12);
    this.drag.gain.setTargetAtTime(still ? 0 : speed * (0.2 + 0.3 * near) * (0.8 + fast * 0.4), t, 0.07);
    this.dragTone.frequency.setTargetAtTime(190 + 220 * speed + 160 * fast, t, 0.1);
    this.pad.gain.setTargetAtTime(still ? 0.02 : 0.11 + 0.05 * speed, t, 0.5);
    this.padTone.frequency.setTargetAtTime(220 + 620 * speed + 250 * this.stage, t, 0.6);
    if (this.knockPeak > 0 && t - this.lastKnock > 0.14) {
      this.thud(Math.min(1, 0.2 + this.knockPeak / 4) * (0.6 + 0.6 * near), Math.max(-0.8, Math.min(0.8, world.load.x / 10)));
      this.lastKnock = t;
    }
    this.knockPeak = 0;
  }
}
