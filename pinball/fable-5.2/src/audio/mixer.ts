// The desk: buses, sidechain, reverb, echo, bus compression and the safety limiter.
import type { Bank } from './bank';
import { clamp } from './dsp';

/** DynamicsCompressor with the browser's automatic make-up gain cancelled (knee 0: exact). */
function comp(ctx: BaseAudioContext, o: { t: number; r: number; a: number; rel: number; knee?: number; make?: number }) {
  const c = ctx.createDynamicsCompressor(), g = ctx.createGain(); c.threshold.value = o.t; c.ratio.value = o.r; c.attack.value = o.a; c.release.value = o.rel; c.knee.value = o.knee ?? 0;
  const k = o.knee ?? 0, full = o.t + k * 0.55 + (-o.t - k) / o.r; // level that 0 dB comes out at
  g.gain.value = 10 ** ((0.6 * full + (o.make ?? 0)) / 20); c.connect(g); return { in: c as AudioNode, out: g as AudioNode, node: c };
}
/** Straight below -2.5 dB, then rounds off and never passes -1.4 dBFS. */
function ceiling(ctx: BaseAudioContext) {
  const pre = ctx.createGain(), w = ctx.createWaveShaper(), n = 8193, c = new Float32Array(n), K = 0.72, R = 0.13; pre.gain.value = 0.25;
  for (let i = 0; i < n; i++) { const x = ((i / (n - 1)) * 2 - 1) * 4, a = Math.abs(x); c[i] = Math.sign(x) * (a < K ? a : K + R * Math.tanh((a - K) / R)); }
  w.curve = c; w.oversample = '4x'; pre.connect(w); return { in: pre as AudioNode, out: w as AudioNode };
}
const gain = (ctx: BaseAudioContext, v = 1) => { const g = ctx.createGain(); g.gain.value = v; return g; };

export class Mixer {
  /** music inputs: `pumped` is pushed down by the kick, `dry` is not */
  readonly pumped: GainNode; readonly dry: GainNode;
  readonly reverbIn: GainNode; readonly echoIn: GainNode;
  /** effects inputs */
  readonly sfx: GainNode; readonly cues: GainNode; readonly rolls: GainNode;
  /** everything, after the limiter: tap this to record */
  readonly out: GainNode;
  private duckG: GainNode; private side: GainNode; private musicVol: GainNode; private sfxVol: GainNode; private master: GainNode;
  private verb: { c: ConvolverNode; g: GainNode } | null = null; private verbOut: GainNode; private echoL: DelayNode; private echoR: DelayNode; private fb: GainNode[];
  private roomC: ConvolverNode; private lastDuck = 0; private vols = { master: 1, sfx: 1, music: 1, mute: false, kSfx: 1, kMusic: 1 };
  constructor(private ctx: BaseAudioContext, private bank: Bank) {
    this.pumped = gain(ctx); this.dry = gain(ctx); this.reverbIn = gain(ctx); this.echoIn = gain(ctx); this.sfx = gain(ctx); this.cues = gain(ctx); this.rolls = gain(ctx); this.out = gain(ctx);
    this.duckG = gain(ctx); this.side = gain(ctx); this.musicVol = gain(ctx); this.sfxVol = gain(ctx); this.master = gain(ctx); this.verbOut = gain(ctx);
    // music
    const sum = gain(ctx), glue = comp(ctx, { t: -15, r: 2.2, a: 0.012, rel: 0.16, knee: 6 }), air = ctx.createBiquadFilter(), low = ctx.createBiquadFilter(), mud = ctx.createBiquadFilter(), pres = ctx.createBiquadFilter();
    air.type = 'highshelf'; air.frequency.value = 7500; air.gain.value = 3.5; pres.type = 'peaking'; pres.frequency.value = 2600; pres.Q.value = 0.6; pres.gain.value = 2; low.type = 'highpass'; low.frequency.value = 28; mud.type = 'peaking'; mud.frequency.value = 310; mud.Q.value = 0.7; mud.gain.value = -1.8;
    this.pumped.connect(this.duckG).connect(sum); this.dry.connect(sum); sum.connect(low).connect(mud).connect(pres).connect(air).connect(glue.in); glue.out.connect(this.side).connect(this.musicVol);
    this.reverbIn.gain.value = 0.9; this.verbOut.connect(this.duckG);
    // ping-pong echo with a dull, tape-like loop
    const mk = () => { const d = ctx.createDelay(2), f = ctx.createBiquadFilter(), h = ctx.createBiquadFilter(), g = gain(ctx, 0.4), p = ctx.createStereoPanner(); d.delayTime.value = 0.36; f.type = 'lowpass'; f.frequency.value = 3800; h.type = 'highpass'; h.frequency.value = 260; d.connect(f).connect(h).connect(g); h.connect(p).connect(this.duckG); return { d, g, p }; };
    const l = mk(), r = mk(); l.p.pan.value = -0.7; r.p.pan.value = 0.7; this.echoIn.connect(l.d); l.g.connect(r.d); r.g.connect(l.d); this.echoL = l.d; this.echoR = r.d; this.fb = [l.g, r.g]; const ev = gain(ctx, 0.25); l.p.connect(ev); r.p.connect(ev); ev.connect(this.reverbIn);
    // machine: direct sound plus the room it stands in
    // (each compressor delays by 6 ms, so effects only go through the final limiter: flippers must feel instant)
    this.roomC = ctx.createConvolver(); const roomG = gain(ctx, 0.34), roomIn = gain(ctx);
    this.sfx.gain.value = 1.4; this.rolls.gain.value = 1.3; this.sfx.connect(this.sfxVol); this.rolls.connect(this.sfxVol); this.sfx.connect(roomIn); const rr = gain(ctx, 0.35); this.rolls.connect(rr).connect(roomIn); roomIn.connect(this.roomC).connect(roomG).connect(this.sfxVol);
    this.cues.connect(this.sfxVol); this.sfxVol.connect(this.master);
    // master
    const bus = comp(ctx, { t: -10, r: 1.6, a: 0.02, rel: 0.22, knee: 6 }), lim = comp(ctx, { t: -3.5, r: 20, a: 0.001, rel: 0.075 }), top = ceiling(ctx);
    this.musicVol.connect(bus.in); bus.out.connect(this.master); this.master.connect(lim.in); lim.out.connect(top.in); top.out.connect(this.out); this.out.connect(ctx.destination);
    bank.want(['space:machine'], 0); void bank.when(['space:machine']).then(() => { const e = bank.get('space:machine'); if (e) this.roomC.buffer = e.buf; });
  }
  setSpace(name: string) {
    const key = 'space:' + name; this.bank.want([key], 0);
    void this.bank.when([key]).then(() => {
      const e = this.bank.get(key); if (!e) return; const c = this.ctx.createConvolver(), g = gain(this.ctx, 0), t = this.ctx.currentTime, old = this.verb; c.buffer = e.buf; this.reverbIn.connect(c).connect(g).connect(this.verbOut);
      g.gain.setTargetAtTime(1, t, 0.1); this.verb = { c, g }; if (old) { old.g.gain.setTargetAtTime(0, t, 0.4); setTimeout(() => { this.reverbIn.disconnect(old.c); old.g.disconnect(); }, 2500); }
    });
  }
  setEcho(secs: number, fb: number) { const t = this.ctx.currentTime; for (const d of [this.echoL, this.echoR]) d.delayTime.setTargetAtTime(clamp(secs, 0.02, 1.9), t, 0.05); for (const g of this.fb) g.gain.setTargetAtTime(clamp(fb, 0, 0.85), t, 0.05); }
  /** One kick's worth of pumping. Call in time order. */
  kick(t: number, depth: number, beat: number) { if (depth <= 0 || t <= this.lastDuck + 0.05) return; this.lastDuck = t; const p = this.duckG.gain; p.setTargetAtTime(1 - depth, Math.max(0, t - 0.004), 0.006); p.setTargetAtTime(1, t + 0.045, Math.min(0.16, beat * 0.22)); }
  resetKick() { const t = this.ctx.currentTime; this.lastDuck = 0; this.duckG.gain.cancelScheduledValues(t); this.duckG.gain.setTargetAtTime(1, t, 0.03); }
  private duckEnd = 0; private duckAmt = 0;
  /** Push the music down for a moment. */
  duckMusic(amount: number, secs: number, at = this.ctx.currentTime) {
    amount = clamp(amount, 0, 1); secs = clamp(secs, 0, 30); const t = Math.max(at, this.ctx.currentTime); if (t + secs < this.duckEnd && amount <= this.duckAmt) return;
    const p = this.side.gain; p.cancelScheduledValues(t); p.setTargetAtTime(1 - amount, t, amount > 0.3 ? 0.02 : 0.005); p.setTargetAtTime(1, t + secs, 0.05 + Math.min(0.4, secs * 0.3)); this.duckEnd = t + secs; this.duckAmt = amount;
  }
  volume(v: Partial<typeof this.vols>) {
    for (const k of ['master', 'sfx', 'music', 'kSfx', 'kMusic'] as const) { const x = v[k]; if (typeof x === 'number' && Number.isFinite(x)) this.vols[k] = clamp(x, 0, 2); } if (typeof v.mute === 'boolean') this.vols.mute = v.mute;
    const s = this.vols, t = this.ctx.currentTime; this.master.gain.setTargetAtTime(s.mute ? 0 : s.master, t, 0.015); this.sfxVol.gain.setTargetAtTime(s.sfx * s.kSfx, t, 0.015); this.musicVol.gain.setTargetAtTime(s.music * s.kMusic, t, 0.015);
  }
}
