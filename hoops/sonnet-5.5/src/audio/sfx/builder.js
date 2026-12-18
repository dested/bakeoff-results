// Tiny synthesis helper used by every SFX/crowd/music recipe. A Builder wraps one "sound event": it creates oscillators /
// noise sources with envelopes and filters, all routed into `out`, and cleans the graph up when the last source ends.
// It works on any BaseAudioContext (live AudioContext or OfflineAudioContext).
import { crushCurve, softClipCurve, asymClipCurve } from '../core/util.js';

const curveCache = new Map();
function curve(name) {
  let c = curveCache.get(name);
  if (c) return c;
  const m = /^(clip|asym|crush)(\d+(?:\.\d+)?)$/.exec(name);
  if (!m) throw new Error('unknown curve ' + name);
  const v = parseFloat(m[2]);
  c = m[1] === 'clip' ? softClipCurve(v) : m[1] === 'asym' ? asymClipCurve(v) : crushCurve(v);
  curveCache.set(name, c);
  return c;
}

export class Builder {
  /**
   * @param {BaseAudioContext} ctx
   * @param {object} noise     noise bank (see core/noise.js)
   * @param {AudioNode} out    destination for everything this builder creates
   * @param {number} t0        start time (ctx time)
   * @param {Function} [done]  called once every source has ended (graph is already disconnected)
   */
  constructor(ctx, noise, out, t0, done) {
    this.ctx = ctx;
    this.noise = noise;
    this.out = out;
    this.t0 = t0;
    this.done = done;
    this.pending = 0;
    this.end = t0; // latest stop time
    this.nodes = 0;
  }

  _track(src, stopT) {
    this.pending++;
    if (stopT > this.end) this.end = stopT;
    src.onended = () => {
      if (--this.pending === 0) this.finish();
    };
  }

  finish() {
    try { this.out.disconnect(); } catch (e) { /* already gone */ }
    if (this.done) this.done();
  }

  /** Call after the recipe has built its graph: if nothing was created, release immediately. */
  seal() {
    if (this.pending === 0) this.finish();
  }

  // ---- shared pieces --------------------------------------------------------------------------------------------------
  _filter(spec, t, total) {
    const f = this.ctx.createBiquadFilter();
    f.type = spec.type;
    f.frequency.setValueAtTime(spec.f, t);
    if (spec.to != null && spec.to !== spec.f) f.frequency.exponentialRampToValueAtTime(Math.max(20, spec.to), t + (spec.sweep ?? total));
    if (spec.q != null) f.Q.value = spec.q;
    if (spec.gain != null) f.gain.value = spec.gain;
    this.nodes++;
    return f;
  }

  /** Builds a chain of filters from shorthand options: lp / hp / bp = number | [f, to?, q?], filt = [spec...]. */
  _chain(src, o, t, total) {
    let node = src;
    const add = (type, v) => {
      const spec = typeof v === 'number' ? { type, f: v } : Array.isArray(v) ? { type, f: v[0], to: v[1], q: v[2] } : { type, ...v };
      const f = this._filter(spec, t, total);
      node.connect(f);
      node = f;
    };
    if (o.hp != null) add('highpass', o.hp);
    if (o.bp != null) add('bandpass', o.bp);
    if (o.lp != null) add('lowpass', o.lp);
    if (o.pk != null) add('peaking', o.pk);
    if (o.filt) for (const s of o.filt) add(s.type, s);
    return node;
  }

  _env(param, t, a, hold, d, g, exp = true) {
    param.setValueAtTime(0.0001, t);
    param.linearRampToValueAtTime(g, t + a);
    if (hold > 0) param.setValueAtTime(g, t + a + hold);
    if (exp) param.exponentialRampToValueAtTime(Math.max(g * 0.0008, 1e-5), t + a + hold + d);
    else param.linearRampToValueAtTime(0.0001, t + a + hold + d);
  }

  _finishChain(node, o, t, a, hold, d, total) {
    // optional amplitude modulation (tremolo / chatter)
    if (o.am) {
      const am = this.ctx.createGain();
      const depth = o.am[1];
      am.gain.value = 1 - depth / 2;
      const lfo = this.ctx.createOscillator();
      lfo.type = o.am[2] || 'sine';
      lfo.frequency.value = o.am[0];
      const lg = this.ctx.createGain();
      lg.gain.value = depth / 2;
      lfo.connect(lg).connect(am.gain);
      lfo.start(t);
      lfo.stop(t + total + 0.04);
      this._track(lfo, t + total + 0.04);
      node.connect(am);
      node = am;
      this.nodes += 3;
    }
    if (o.shape) {
      const ws = this.ctx.createWaveShaper();
      ws.curve = curve(o.shape);
      node.connect(ws);
      node = ws;
      this.nodes++;
    }
    const env = this.ctx.createGain();
    this._env(env.gain, t, a, hold, d, o.g ?? 1, o.curve !== 'lin');
    node.connect(env);
    env.connect(o.dest || this.out);
    this.nodes++;
    return env;
  }

  // ---- sources --------------------------------------------------------------------------------------------------------
  /**
   * Oscillator voice. o: { type|wave, f, to?, sweep?, lin?, t?, a?, hold?, d?, g?, det?, vib?:[hz,cents], am?:[hz,depth,type?],
   * lp/hp/bp/pk/filt, shape?:'clip4'|'crush6'..., dest? }
   */
  tone(o) {
    const ctx = this.ctx;
    const t = this.t0 + (o.t || 0);
    const a = o.a ?? 0.002, hold = o.hold || 0, d = o.d ?? 0.2;
    const total = a + hold + d;
    const osc = ctx.createOscillator();
    if (o.wave) osc.setPeriodicWave(o.wave); else osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t);
    if (o.to != null && o.to !== o.f) {
      const sw = t + (o.sweep ?? total);
      if (o.lin) osc.frequency.linearRampToValueAtTime(o.to, sw); else osc.frequency.exponentialRampToValueAtTime(o.to, sw);
    }
    if (o.det) osc.detune.value = o.det;
    if (o.vib) {
      const lfo = ctx.createOscillator();
      lfo.frequency.value = o.vib[0];
      const lg = ctx.createGain();
      lg.gain.value = o.vib[1];
      lfo.connect(lg).connect(osc.detune);
      lfo.start(t);
      lfo.stop(t + total + 0.04);
      this._track(lfo, t + total + 0.04);
      this.nodes += 2;
    }
    const node = this._chain(osc, o, t, total);
    this._finishChain(node, o, t, a, hold, d, total);
    osc.start(t);
    osc.stop(t + total + 0.04);
    this._track(osc, t + total + 0.04);
    this.nodes += 2;
    return osc;
  }

  /** Noise voice. o.kind: 'white'|'pink'|'brown'|'crackle'. Same options as tone() minus pitch. */
  noiseBurst(o) {
    const ctx = this.ctx;
    const t = this.t0 + (o.t || 0);
    const a = o.a ?? 0.002, hold = o.hold || 0, d = o.d ?? 0.1;
    const total = a + hold + d;
    const src = ctx.createBufferSource();
    const buf = this.noise[o.kind || 'white'];
    src.buffer = buf;
    const room = this.noise.dur - total - 0.1;
    if (room > 0.05) {
      src.start(t, Math.random() * room);
    } else {
      src.loop = true;
      src.start(t, Math.random() * buf.duration);
    }
    if (o.rate) src.playbackRate.value = o.rate;
    src.stop(t + total + 0.04);
    const node = this._chain(src, o, t, total);
    this._finishChain(node, o, t, a, hold, d, total);
    this._track(src, t + total + 0.04);
    this.nodes += 2;
    return src;
  }

  /** Inharmonic partial bank (metal, bells, glass). parts: [[ratio, gain, decayScale], ...] */
  ring(f, parts, o = {}) {
    for (const [r, g, dk] of parts) {
      this.tone({
        type: 'sine', f: f * r, t: o.t, a: o.a ?? 0.001, d: (o.d ?? 0.4) * (dk ?? 1), g: (o.g ?? 1) * g,
        det: o.det, dest: o.dest, hp: o.hp, lp: o.lp, am: o.am,
      });
    }
  }

  /** A sub-bus with optional waveshaper/filters: returns an input node; its output goes to `out`. */
  bus({ shape, lp, hp, gain = 1, dest, pan } = {}) {
    const ctx = this.ctx;
    let first = ctx.createGain();
    first.gain.value = gain;
    let node = first;
    const connect = (n) => { node.connect(n); node = n; this.nodes++; };
    if (hp != null) { const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp; connect(f); }
    if (shape) { const w = ctx.createWaveShaper(); w.curve = curve(shape); connect(w); }
    if (lp != null) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; connect(f); }
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; connect(p); }
    node.connect(dest || this.out);
    this.nodes++;
    return first;
  }
}
