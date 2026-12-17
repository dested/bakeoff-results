// Steel on wood: a continuous rumble for each of the fastest balls. On a ramp the same
// loop goes through two resonances so it sounds hollow and raised.
import { clamp } from './dsp.ts';
import type { Mixer } from './mixer.ts';
import type { Samples } from './samples.ts';

export interface RollBall {
  id: number;
  x: number;
  vx: number;
  vy: number;
  mode: number;
  z: number;
}

interface Voice {
  id: number | null;
  src: AudioBufferSourceNode;
  lp: BiquadFilterNode;
  floor: GainNode;
  bpA: BiquadFilterNode;
  bpB: BiquadFilterNode;
  ramp: GainNode;
  pan: StereoPannerNode;
  sent: number[]; // last values sent, to keep the automation lists short
}

const VOICES = 4;

export class Roller {
  private voices: Voice[] = [];
  private mixer: Mixer;
  private samples: Samples;

  constructor(mixer: Mixer, samples: Samples) {
    this.mixer = mixer;
    this.samples = samples;
  }

  start(): void {
    if (this.voices.length) return;
    const ctx = this.mixer.ctx;
    for (let i = 0; i < VOICES; i++) {
      const src = ctx.createBufferSource();
      src.buffer = this.samples.roll;
      src.loop = true;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 500;
      lp.Q.value = 0.9;
      const floor = ctx.createGain();
      floor.gain.value = 0;
      const band = (f: number, q: number) => {
        const b = ctx.createBiquadFilter();
        b.type = 'bandpass';
        b.frequency.value = f;
        b.Q.value = q;
        return b;
      };
      const bpA = band(520, 5);
      const bpB = band(1350, 8);
      const ramp = ctx.createGain();
      ramp.gain.value = 0;
      const pan = ctx.createStereoPanner();
      src.connect(lp).connect(floor).connect(pan);
      src.connect(bpA).connect(ramp);
      src.connect(bpB).connect(ramp);
      ramp.connect(pan);
      pan.connect(this.mixer.sfx.dry);
      const send = ctx.createGain();
      send.gain.value = 0.12;
      pan.connect(send);
      send.connect(this.mixer.sfx.room);
      src.start(ctx.currentTime, (i * this.samples.roll.duration) / VOICES);
      this.voices.push({ id: null, src, lp, floor, bpA, bpB, ramp, pan, sent: [] });
    }
  }

  private set(v: Voice, slot: number, p: AudioParam, value: number, now: number, tau = 0.03): void {
    const prev = v.sent[slot];
    if (prev !== undefined && Math.abs(prev - value) <= Math.abs(value) * 0.03 + 0.002) return;
    v.sent[slot] = value;
    p.setTargetAtTime(value, now, tau);
  }

  update(balls: RollBall[], width: number, now: number): void {
    const moving = balls
      .filter((b) => b.mode === 0 || b.mode === 1)
      .map((b) => ({ b, speed: Math.hypot(b.vx, b.vy) }))
      .sort((a, b) => b.speed - a.speed)
      .slice(0, VOICES);
    for (const v of this.voices) if (v.id !== null && !moving.some((m) => m.b.id === v.id)) v.id = null;
    for (const m of moving) {
      if (this.voices.some((v) => v.id === m.b.id)) continue;
      const free = this.voices.find((v) => v.id === null);
      if (free) free.id = m.b.id;
    }
    const crowd = moving.length > 1 ? 1 / Math.sqrt(moving.length * 0.8) : 1;
    for (const v of this.voices) {
      const m = v.id === null ? undefined : moving.find((q) => q.b.id === v.id);
      if (!m) {
        this.set(v, 0, v.floor.gain, 0, now, 0.04);
        this.set(v, 1, v.ramp.gain, 0, now, 0.04);
        continue;
      }
      const s = clamp(m.speed / 2200, 0, 1);
      const on = clamp((m.speed - 25) / 120, 0, 1) * crowd;
      const raised = m.b.mode === 1;
      this.set(v, 0, v.floor.gain, raised ? 0 : on * (0.07 + 0.36 * Math.pow(s, 0.85)), now);
      this.set(v, 1, v.ramp.gain, raised ? on * (0.6 + 1.3 * Math.pow(s, 0.7)) : 0, now, 0.02);
      this.set(v, 2, v.lp.frequency, 240 + m.speed * 1.15, now);
      this.set(v, 3, v.src.playbackRate, 0.68 + 0.75 * s, now, 0.06);
      this.set(v, 4, v.bpA.frequency, 470 + m.speed * 0.2 + m.b.z * 1.5, now);
      this.set(v, 5, v.bpB.frequency, 1250 + m.speed * 0.45 + m.b.z * 3, now);
      this.set(v, 6, v.pan.pan, clamp((m.b.x / width - 0.5) * 1.5, -0.8, 0.8), now);
    }
  }

  silence(now: number): void {
    for (const v of this.voices) {
      v.id = null;
      this.set(v, 0, v.floor.gain, 0, now, 0.05);
      this.set(v, 1, v.ramp.gain, 0, now, 0.05);
    }
  }

  dispose(): void {
    for (const v of this.voices) {
      v.src.stop();
      v.pan.disconnect();
    }
    this.voices = [];
  }
}
