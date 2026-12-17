// The desk: sound-effect and music buses, shared reverbs and echo, and the master chain
// (glue compressor, limiter, soft ceiling) that keeps dense multiball from ever clipping.
import { impulseResponse, makeRand, clamp } from './dsp.ts';

export interface Sends {
  room?: number; // short cabinet reverb
  hall?: number; // long reverb
  echo?: number; // tempo ping-pong
}

export interface PlayOpts extends Sends {
  gain?: number;
  rate?: number;
  pan?: number;
  dest?: AudioNode;
  lowpass?: number;
}

interface Bus {
  dry: GainNode;
  room: GainNode;
  hall: GainNode;
  echo: GainNode;
}

export interface Volumes {
  master?: number;
  sfx?: number;
  music?: number;
}

// static mix trims, set by measurement
const SFX_TRIM = 0.77;
const MUSIC_TRIM = 0.68;
const DRIVE_IN = 0.55; // level into the glue compressor
const CEILING = 0.84; // about -1.5 dBFS
const MAX_VOICES = 90;

export class Mixer {
  ctx: BaseAudioContext;
  sfx: Bus;
  music: Bus;
  /** music parts that duck under each kick drum */
  pumped: GainNode;
  private musicTone: BiquadFilterNode;
  private musicDuck: GainNode;
  private sfxVol: GainNode[] = [];
  private musicVol: GainNode;
  private musicSends: GainNode[] = [];
  private sendDucks: GainNode[] = [];
  private master: GainNode;
  private echoL: DelayNode;
  private echoR: DelayNode;
  private ends: number[] = [];
  private nodes: AudioNode[] = [];

  constructor(ctx: BaseAudioContext) {
    this.ctx = ctx;
    const rand = makeRand(77);
    const g = (v = 1, to?: AudioNode) => {
      const n = ctx.createGain();
      n.gain.value = v;
      if (to) n.connect(to);
      this.nodes.push(n);
      return n;
    };

    // master chain, built from the output backwards
    this.master = g(1, ctx.destination);
    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(2049);
    const knee = 0.56;
    for (let i = 0; i < curve.length; i++) {
      const x = ((i / (curve.length - 1)) * 2 - 1) * 2; // the curve covers -2..2
      const a = Math.abs(x);
      const y = a <= knee ? a : knee + (CEILING - knee) * Math.tanh((a - knee) / (CEILING - knee));
      curve[i] = Math.sign(x) * y;
    }
    shaper.curve = curve;
    shaper.connect(this.master);
    const half = g(0.5, shaper);
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -5;
    limiter.knee.value = 2;
    limiter.ratio.value = 16;
    limiter.attack.value = 0.0015;
    limiter.release.value = 0.09;
    limiter.connect(half);
    const trim = g(0.74, limiter);
    const glue = ctx.createDynamicsCompressor();
    glue.threshold.value = -15;
    glue.knee.value = 10;
    glue.ratio.value = 2.4;
    glue.attack.value = 0.012;
    glue.release.value = 0.2;
    glue.connect(trim);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 33;
    hp.connect(glue);
    const air = ctx.createBiquadFilter();
    air.type = 'highshelf';
    air.frequency.value = 4500;
    air.gain.value = 2.5;
    air.connect(hp);
    const pre = g(DRIVE_IN, air);
    this.nodes.push(shaper, limiter, glue, hp, air);

    // effects returns
    const room = ctx.createConvolver();
    room.normalize = false;
    room.buffer = impulseResponse(ctx, rand, 0.45, { bright: 7500, dark: 2200, predelay: 0.004 });
    room.connect(g(0.9, pre));
    const hall = ctx.createConvolver();
    hall.normalize = false;
    hall.buffer = impulseResponse(ctx, rand, 2.4, { bright: 6500, dark: 1100, predelay: 0.022 });
    hall.connect(g(0.95, pre));

    const echoIn = g(1);
    this.echoL = ctx.createDelay(1.5);
    this.echoR = ctx.createDelay(1.5);
    const echoLp = ctx.createBiquadFilter();
    echoLp.type = 'lowpass';
    echoLp.frequency.value = 2800;
    const echoHp = ctx.createBiquadFilter();
    echoHp.type = 'highpass';
    echoHp.frequency.value = 300;
    echoIn.connect(echoHp);
    echoHp.connect(this.echoL);
    this.echoL.connect(this.echoR);
    this.echoR.connect(echoLp);
    echoLp.connect(g(0.42, this.echoL));
    const panner = (p: number) => {
      const n = ctx.createStereoPanner();
      n.pan.value = p;
      n.connect(pre);
      this.nodes.push(n);
      return n;
    };
    this.echoL.connect(panner(-0.65));
    this.echoR.connect(panner(0.65));
    this.nodes.push(room, hall, this.echoL, this.echoR, echoLp, echoHp);
    this.setEchoTime(0.4);

    // sound effects bus: the volume sits on each of its four outputs
    const sfxLeg = (to: AudioNode) => {
      const vol = g(SFX_TRIM, to);
      this.sfxVol.push(vol);
      return g(1, vol);
    };
    this.sfx = { dry: sfxLeg(pre), room: sfxLeg(room), hall: sfxLeg(hall), echo: sfxLeg(echoIn) };

    // music bus: dry and pumped parts share a tone filter (closed during bonus / tilt)
    this.musicVol = g(MUSIC_TRIM, pre);
    this.musicDuck = g(1, this.musicVol);
    this.musicTone = ctx.createBiquadFilter();
    this.musicTone.type = 'lowpass';
    this.musicTone.frequency.value = 18000;
    this.musicTone.Q.value = 0.3;
    this.musicTone.connect(this.musicDuck);
    this.nodes.push(this.musicTone);
    this.pumped = g(1, this.musicTone);
    // each music send has its own copy of the volume and the duck, so tails follow them too
    const send = (to: AudioNode) => {
      const vol = g(MUSIC_TRIM, to);
      const duck = g(1, vol);
      this.musicSends.push(vol);
      this.sendDucks.push(duck);
      return duck;
    };
    this.music = { dry: g(1, this.musicTone), room: send(room), hall: send(hall), echo: send(echoIn) };
  }

  setEchoTime(seconds: number): void {
    this.echoL.delayTime.value = seconds;
    this.echoR.delayTime.value = seconds;
  }

  setVolumes(v: Volumes): void {
    const t = this.ctx.currentTime;
    const curve = (x: number) => Math.pow(clamp(x, 0, 1), 1.6);
    const set = (p: AudioParam, value: number) => {
      p.cancelScheduledValues(t);
      p.setTargetAtTime(value, t, 0.02);
    };
    if (v.master !== undefined) set(this.master.gain, curve(v.master));
    if (v.sfx !== undefined) for (const n of this.sfxVol) set(n.gain, SFX_TRIM * curve(v.sfx));
    if (v.music !== undefined) {
      set(this.musicVol.gain, MUSIC_TRIM * curve(v.music));
      for (const n of this.musicSends) set(n.gain, MUSIC_TRIM * curve(v.music));
    }
  }

  /** side-chain style dip on a kick */
  pump(t: number, depth: number): void {
    const p = this.pumped.gain;
    p.setTargetAtTime(1 - depth, t, 0.004);
    p.setTargetAtTime(1, t + 0.035, 0.085);
  }

  /** make room for a jingle or an impact */
  duck(t: number, level: number, hold: number): void {
    for (const n of [this.musicDuck, ...this.sendDucks]) {
      n.gain.cancelScheduledValues(t);
      n.gain.setTargetAtTime(level, t, 0.025);
      n.gain.setTargetAtTime(1, t + hold, 0.28);
    }
  }

  /** fade the soundtrack up from near silence */
  swell(t: number, seconds: number): void {
    for (const n of [this.musicDuck, ...this.sendDucks]) {
      n.gain.cancelScheduledValues(t);
      n.gain.setValueAtTime(0.55, t);
      n.gain.linearRampToValueAtTime(1, t + seconds);
    }
  }

  /** muffle the music (bonus count, game over) or open it again */
  musicCutoff(hz: number, t: number, speed = 0.25): void {
    this.musicTone.frequency.cancelScheduledValues(t);
    this.musicTone.frequency.setTargetAtTime(hz, t, speed);
  }

  /** false when too many voices are sounding; `spare` keeps headroom for important ones */
  canPlay(spare = 0): boolean {
    this.prune();
    return this.ends.length < MAX_VOICES - spare;
  }

  private prune(): void {
    const now = this.ctx.currentTime;
    this.ends = this.ends.filter((e) => e > now);
  }

  /** connect a finished voice to its bus and its effect sends */
  route(node: AudioNode, bus: Bus, o: PlayOpts, end: number): void {
    const ctx = this.ctx;
    let head = node;
    if (o.pan) {
      const p = ctx.createStereoPanner();
      p.pan.value = clamp(o.pan, -1, 1);
      head.connect(p);
      head = p;
    }
    head.connect(o.dest ?? bus.dry);
    for (const k of ['room', 'hall', 'echo'] as const) {
      const amt = o[k];
      if (!amt) continue;
      const s = ctx.createGain();
      s.gain.value = amt;
      head.connect(s);
      s.connect(bus[k]);
    }
    this.ends.push(end);
    if (this.ends.length > MAX_VOICES * 2) this.prune();
  }

  /** one-shot sample on the given bus (default: sound effects) */
  play(buf: AudioBuffer, t: number, o: PlayOpts = {}, bus: Bus = this.sfx): AudioBufferSourceNode {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const rate = o.rate ?? 1;
    src.playbackRate.value = rate;
    let head: AudioNode = src;
    if (o.lowpass && o.lowpass < 15000) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = o.lowpass;
      f.Q.value = 0.5;
      head.connect(f);
      head = f;
    }
    const gn = ctx.createGain();
    gn.gain.value = o.gain ?? 1;
    head.connect(gn);
    this.route(gn, bus, o, t + buf.duration / rate);
    src.start(t);
    return src;
  }

  dispose(): void {
    for (const n of this.nodes) n.disconnect();
    this.nodes = [];
  }
}
