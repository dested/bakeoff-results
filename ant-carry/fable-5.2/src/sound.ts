/**
 * All sound is synthesised from what the colony is doing: feet, the load's drag,
 * knocks on the wall, creaks under strain. Over that, a small instrument played
 * by the ants themselves: every ant that bites on plucks a note placed by where
 * it stands; every ant that changes its mind mutes a low one.
 */
import { BIT, CHANGED_MIND, type World } from './sim/world.ts';
import { ROOM } from './sim/room.ts';

const midi = (n: number): number => 440 * 2 ** ((n - 69) / 12);
const BEAT = 60 / 92, LOUD = 0.85;
/** Chords by stage: not yet through, between the walls, out. */
const CHORDS: number[][][] = [
  [[38, 57, 60, 64, 65], [34, 53, 57, 62, 65], [41, 55, 60, 64, 69], [36, 55, 58, 62, 64]],
  [[43, 58, 62, 65, 69], [38, 57, 60, 65, 69], [34, 58, 62, 65, 70], [41, 57, 60, 64, 67]],
  [[41, 60, 64, 67, 69], [36, 60, 64, 67, 71], [34, 58, 62, 65, 69], [41, 57, 60, 65, 72]],
];

export class Sound {
  ctx: AudioContext | null = null;
  on = true;
  private out!: GainNode; private wet!: GainNode; private noise!: AudioBuffer;
  private feet!: GainNode; private feetSrc!: AudioBufferSourceNode;
  private drag!: GainNode; private dragF!: BiquadFilterNode;
  private pad!: GainNode; private padF!: BiquadFilterNode; private voices: OscillatorNode[] = []; private bass!: OscillatorNode;
  private nextSlot = 0; private slot = 0; private queue: { x: number; kind: number }[] = [];
  private stage = 0; private push = 0; private lastKnock = 0; private lastCreak = 0;
  private agree = 0; private asked = 0;

  /** Try to start at once; browsers that insist on a click get one later. */
  start(): void {
    if (this.ctx) { void this.ctx.resume(); return; }
    let ctx: AudioContext;
    try { ctx = new AudioContext({ latencyHint: 'playback' }); } catch { return; }
    this.ctx = ctx;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; comp.release.value = 0.2;
    this.out = ctx.createGain(); this.out.gain.value = this.on ? LOUD : 0; this.out.connect(comp); const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.1; comp.connect(lim); lim.connect(ctx.destination);
    const rate = ctx.sampleRate;
    this.noise = ctx.createBuffer(1, rate * 3, rate); const nd = this.noise.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const ir = ctx.createBuffer(2, rate * 2.2, rate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < d.length; i++) { const t = i / rate; lp += (Math.random() * 2 - 1 - lp) * (0.5 * Math.exp(-t * 2) + 0.06); d[i] = lp * Math.exp(-t * 3.2) * Math.min(1, t * 400); } }
    const conv = ctx.createConvolver(); conv.buffer = ir; this.wet = ctx.createGain(); this.wet.gain.value = 0.55; this.wet.connect(conv); conv.connect(this.out);

    // Room tone.
    const hum = this.loop(this.noise), hf = this.filter('lowpass', 180, 0.5), hg = this.gain(0.03); hum.connect(hf); hf.connect(hg); hg.connect(this.out);
    // Feet: a loop of thousands of tiny ticks.
    const fb = ctx.createBuffer(2, rate * 4, rate);
    for (let c = 0; c < 2; c++) {
      const d = fb.getChannelData(c);
      for (let k = 0; k < 1500; k++) {
        const at = (Math.random() * (d.length - 800)) | 0, amp = 0.08 + 0.5 * Math.random() ** 4, len = 25 + Math.random() * 130, tone = 0.4 + Math.random() * 1.1;
        for (let i = 0; i < len * 4; i++) d[at + i] += amp * Math.exp(-i / len) * Math.sin(i * tone) * (0.5 + Math.random() * 0.5);
      }
    }
    this.feetSrc = this.loop(fb); const ff = this.filter('highpass', 2300, 0.3); this.feet = this.gain(0); this.feetSrc.connect(ff); ff.connect(this.feet); this.feet.connect(this.out); this.feet.connect(this.wet);
    // The load's underside on plaster.
    const ds = this.loop(this.noise); ds.playbackRate.value = 0.6; this.dragF = this.filter('bandpass', 420, 0.9); this.drag = this.gain(0);
    ds.connect(this.dragF); this.dragF.connect(this.drag); this.drag.connect(this.out); this.drag.connect(this.wet);
    // Pad: it opens up when the crowd agrees and closes when it argues.
    this.pad = this.gain(0.0); this.padF = this.filter('lowpass', 400, 0.8); this.padF.connect(this.pad); this.pad.connect(this.out); this.pad.connect(this.wet);
    for (let i = 0; i < 8; i++) {
      const o = ctx.createOscillator(); o.type = i % 2 ? 'sawtooth' : 'triangle'; o.detune.value = (i % 2 ? 1 : -1) * (4 + i);
      const g = this.gain(i % 2 ? 0.05 : 0.12), p = ctx.createStereoPanner(); p.pan.value = (i / 7) * 1.4 - 0.7; o.connect(g); g.connect(p); p.connect(this.padF); o.start(); this.voices.push(o);
    }
    this.bass = ctx.createOscillator(); this.bass.type = 'sine'; const bg = this.gain(0.15); this.bass.connect(bg); bg.connect(this.pad); this.bass.start();
    this.chord(0, true);
    this.nextSlot = ctx.currentTime + 0.1;
    void ctx.resume();
  }

  setOn(on: boolean): void { this.on = on; if (this.ctx) this.out.gain.setTargetAtTime(on ? LOUD : 0, this.ctx.currentTime, 0.05); }

  private loop(b: AudioBuffer): AudioBufferSourceNode { const s = this.ctx!.createBufferSource(); s.buffer = b; s.loop = true; s.start(); return s; }
  private filter(t: BiquadFilterType, f: number, q: number): BiquadFilterNode { const n = this.ctx!.createBiquadFilter(); n.type = t; n.frequency.value = f; n.Q.value = q; return n; }
  private gain(v: number): GainNode { const g = this.ctx!.createGain(); g.gain.value = v; return g; }

  private current(): number[] { return CHORDS[this.stage][((this.slot / 32) | 0) % 4]; }
  private chord(at: number, now = false): void {
    const c = this.current();
    for (let i = 0; i < 8; i++) this.voices[i].frequency.setTargetAtTime(midi(c[1 + (i >> 1)] - (i > 5 ? 12 : 0)), at, now ? 0.01 : 0.12);
    this.bass.frequency.setTargetAtTime(midi(c[0]), at, now ? 0.01 : 0.05);
  }

  private pluck(note: number, at: number, vel: number, pan: number, muted: boolean): void {
    const ctx = this.ctx!, g = ctx.createGain(), p = ctx.createStereoPanner(); p.pan.value = pan;
    const f = midi(note), len = muted ? 0.16 : 1.5;
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vel, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0004, at + len);
    for (const [m, a, d] of [[1, 1, len], [2.01, 0.22, len * 0.5], [5.42, 0.16, 0.07]] as const) {
      const o = ctx.createOscillator(), k = ctx.createGain(); o.frequency.value = f * m; k.gain.setValueAtTime(a, at); k.gain.exponentialRampToValueAtTime(0.001, at + d); o.connect(k); k.connect(g); o.start(at); o.stop(at + len + 0.05);
    }
    g.connect(p); p.connect(this.out); p.connect(this.wet);
  }

  private knock(force: number, pan: number): void {
    const ctx = this.ctx!, t = ctx.currentTime, v = Math.min(0.7, 0.14 + force * 0.016), p = ctx.createStereoPanner(); p.pan.value = pan; p.connect(this.out); p.connect(this.wet);
    for (const [f, a, d] of [[96, 1, 0.2], [233, 0.5, 0.11], [512, 0.22, 0.05], [1210, 0.08, 0.025]] as const) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(f * 1.12, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.03);
      g.gain.setValueAtTime(v * a, t); g.gain.exponentialRampToValueAtTime(0.0004, t + d); o.connect(g); g.connect(p); o.start(t); o.stop(t + d + 0.02);
    }
  }

  private creak(level: number, pan: number): void {
    const ctx = this.ctx!, t = ctx.currentTime, o = ctx.createOscillator(), f = this.filter('bandpass', 700 + Math.random() * 900, 7), g = ctx.createGain(), p = ctx.createStereoPanner(); p.pan.value = pan;
    const d = 0.18 + Math.random() * 0.35, b = 34 + Math.random() * 40; o.type = 'sawtooth'; o.frequency.setValueAtTime(b, t); o.frequency.linearRampToValueAtTime(b * (0.7 + Math.random() * 0.9), t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + d * 0.4); g.gain.linearRampToValueAtTime(0, t + d);
    o.connect(f); f.connect(g); g.connect(p); p.connect(this.out); p.connect(this.wet); o.start(t); o.stop(t + d + 0.02);
  }

  /** The whole load just passed a slit. */
  cleared(n: number): void {
    if (!this.ctx) return;
    this.stage = Math.min(2, n); this.slot = 0; const t = Math.max(this.ctx.currentTime, this.nextSlot); this.chord(t);
    const c = this.current(), run = n === 2 ? [c[1], c[2], c[3], c[4], c[1] + 12, c[2] + 12, c[3] + 12, c[4] + 12, c[1] + 24] : [c[1], c[2], c[3], c[4], c[1] + 12];
    run.forEach((m, i) => this.pluck(m, t + i * BEAT / 4, 0.24, i / run.length - 0.4, false));
    this.knock(22, 0);
  }

  /** Called once a frame with what the world is doing now. `near` is 0 far to 1 close up. */
  update(w: World, speed: number, near: number): void {
    const ctx = this.ctx; const ev = w.events;
    if (ctx && ctx.state === 'suspended' && performance.now() - this.asked > 800) { this.asked = performance.now(); void ctx.resume(); }
    if (!ctx || ctx.state !== 'running' || !this.on) { ev.length = 0; return; }
    const t = ctx.currentTime, L = w.load, v = Math.hypot(L.vx, L.vy) + Math.abs(L.w) * 2, pan = Math.max(-0.8, Math.min(0.8, L.x / 13));
    for (let i = 0; i < ev.length; i += 3) if (ev[i] === BIT || ev[i] === CHANGED_MIND) this.queue.push({ kind: ev[i], x: ev[i + 1] });
    ev.length = 0;
    if (this.queue.length > 14) this.queue.splice(0, this.queue.length - 14);
    const run = speed > 0 ? 1 : 0, quick = Math.min(1.6, 1 + Math.log2(Math.max(1, speed)) * 0.1);
    this.feet.gain.setTargetAtTime(run * (0.05 + 0.30 * near) * Math.min(1.3, w.ants.length / 140), t, 0.15); this.feetSrc.playbackRate.setTargetAtTime(0.9 * quick, t, 0.2);
    this.drag.gain.setTargetAtTime(run * Math.min(0.45, v * 0.24) * (0.6 + 0.6 * near), t, 0.08); this.dragF.frequency.setTargetAtTime(260 + 520 * Math.min(1.4, v) * quick, t, 0.1);
    // Knocks when the load meets a wall, creaks while it is held against one.
    const force = w.load.wallPush;
    if (run && force > 4 && this.push < 1.5 && t - this.lastKnock > 0.28) { this.knock(force * (0.5 + v), pan); this.lastKnock = t; }
    this.push += (force - this.push) * 0.12;
    if (run && this.push > 9 && v < 0.25 && t - this.lastCreak > 0.5 && Math.random() < 0.04) { this.creak(0.05 + 0.07 * near, pan); this.lastCreak = t; }
    let pulling = 0; for (const a of w.ants) if (a.pulling) pulling++;
    const agree = pulling > 3 ? Math.min(1, Math.hypot(w.netX, w.netY) / (pulling * 0.55)) * Math.min(1, 0.35 + v) : 0;
    this.agree += (agree - this.agree) * 0.03;
    this.pad.gain.setTargetAtTime(0.14 + 0.5 * this.agree + (this.stage === 2 ? 0.12 : 0), t, 0.5);
    this.padF.frequency.setTargetAtTime(320 + 2200 * this.agree * this.agree + (this.stage === 2 ? 500 : 0), t, 0.3);

    while (this.nextSlot < t + 0.12) {
      if (this.nextSlot < t - 0.5) this.nextSlot = t;
      if (this.slot % 32 === 0) this.chord(this.nextSlot);
      const c = this.current();
      for (let k = 0; k < 2 && this.queue.length; k++) {
        const e = this.queue.shift()!, u = Math.max(0, Math.min(0.999, (e.x - ROOM.x0) / (ROOM.x1 - ROOM.x0)));
        if (e.kind === BIT) this.pluck(c[1 + ((u * 4) | 0)] + (Math.random() < 0.3 ? 24 : 12), this.nextSlot, 0.09 + 0.08 * Math.random(), u * 1.4 - 0.7, false);
        else if (Math.random() < 0.6) this.pluck(c[1 + ((Math.random() * 2) | 0)] - 12, this.nextSlot, 0.15, u * 1.4 - 0.7, true);
      }
      this.slot++; this.nextSlot += BEAT / 4;
    }
  }
}
