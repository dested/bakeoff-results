// Synth primitives. A "voice" is a tiny struct { ctx, out, wet, t, p, srcs, end, n } — the destination node,
// optional reverb send node, start time, pitch multiplier, and bookkeeping. Primitives schedule nodes on it.
import { noiseBuffer, wave, ksPluck, shaperCurve, mtof } from './dsp.js';

const BASIC = new Set(['sine', 'square', 'sawtooth', 'triangle']);

/** Per-sample (a-rate) automation of filter coefficients is expensive in Chrome; sweeps are smooth enough at k-rate. */
export function kRate(...params) {
  for (const p of params) {
    try { p.automationRate = 'k-rate'; } catch (e) { /* unsupported: keep a-rate */ }
  }
}

export function voice(ctx, out, wet, t, p = 1) {
  return { ctx, out, wet, t, p, srcs: [], end: t, n: 0 };
}

/** Attack / hold / decay envelope. Decay `d` is time to -60 dB (exp) or to zero (rel:'lin'). */
function env(param, t0, o, peak) {
  const a = o.a ?? 0.004, h = o.h ?? 0, d = o.d ?? 0.2;
  param.setValueAtTime(0, t0);
  param.linearRampToValueAtTime(peak, t0 + a);
  if (h > 0) param.setValueAtTime(peak, t0 + a + h);
  const end = t0 + a + h + d;
  if (o.rel === 'lin') param.linearRampToValueAtTime(0, end);
  else {
    param.exponentialRampToValueAtTime(Math.max(1e-6, peak * 0.001), end);
    param.setValueAtTime(0, end + 0.001);
  }
  return end;
}

function freqAuto(param, t0, f, f2, glide, curve) {
  param.setValueAtTime(f, t0);
  if (f2 != null) {
    if (curve === 'lin') param.linearRampToValueAtTime(f2, t0 + glide);
    else param.exponentialRampToValueAtTime(Math.max(1, f2), t0 + glide);
  }
}

function pointsAuto(param, t0, pts, mul) {
  // pts: [[dt, value], ...]; first point sets, the rest exp-ramp
  param.setValueAtTime(pts[0][1] * mul, t0 + pts[0][0]);
  for (let i = 1; i < pts.length; i++) param.exponentialRampToValueAtTime(Math.max(1, pts[i][1] * mul), t0 + pts[i][0]);
}

function mkFilter(v, node, o, t0, total) {
  if (!o.flt) return node;
  const ctx = v.ctx;
  const f = ctx.createBiquadFilter();
  f.type = o.flt;
  kRate(f.frequency, f.Q, f.gain, f.detune);
  f.Q.value = o.Q ?? (o.flt === 'bandpass' ? 1.2 : 0.7);
  if (o.gain != null) f.gain.value = o.gain;
  const mul = o.fixf ? 1 : v.p;
  if (o.ffp) pointsAuto(f.frequency, t0, o.ffp, mul);
  else freqAuto(f.frequency, t0, o.ff * mul, o.ff2 != null ? o.ff2 * mul : null, o.fglide ?? total, o.fcurve);
  node.connect(f);
  v.n++;
  return f;
}

function finish(v, node, o, t0, end, src) {
  const ctx = v.ctx;
  let last = node;
  if (o.pan != null || o.pan2 != null) {
    const pn = ctx.createStereoPanner();
    pn.pan.setValueAtTime(o.pan ?? 0, t0);
    if (o.pan2 != null) pn.pan.linearRampToValueAtTime(o.pan2, end);
    last.connect(pn);
    last = pn;
    v.n++;
  }
  if (o.dry !== 0) last.connect(o.to || v.out);
  if (o.wet && v.wet) {
    const s = ctx.createGain();
    s.gain.value = o.wet;
    last.connect(s);
    s.connect(v.wet);
    v.n++;
  }
  src.stop(end + 0.03);
  v.srcs.push(src);
  if (end > v.end) v.end = end;
}

/** Optional amplitude tremolo / pitch vibrato via an LFO. */
export function lfo(v, param, rate, depth, t0, end, type = 'sine', rate2) {
  const ctx = v.ctx;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(rate, t0);
  if (rate2 != null) o.frequency.linearRampToValueAtTime(rate2, end);
  const g = ctx.createGain();
  g.gain.value = depth;
  o.connect(g);
  g.connect(param);
  o.start(t0);
  o.stop(end + 0.03);
  v.srcs.push(o);
  v.n += 2;
  return g;
}

function tremolo(v, node, o, t0, end) {
  if (!o.trem) return node;
  const ctx = v.ctx;
  const g = ctx.createGain();
  const [rate, depth, rate2] = o.trem;
  g.gain.value = 1 - depth / 2;
  lfo(v, g.gain, rate, depth / 2, t0, end, o.tremType || 'sine', rate2);
  node.connect(g);
  v.n++;
  return g;
}

function shaper(v, node, o) {
  if (!o.drive) return node;
  const ws = v.ctx.createWaveShaper();
  ws.curve = shaperCurve(v.ctx, o.drive);
  node.connect(ws);
  v.n++;
  return ws;
}

/**
 * Oscillator tone. o: { t, type, f, f2, glide, fcurve, fp, a, h, d, rel, vol, detune, vib:[rate,cents],
 *   trem:[rate,depth], flt, ff, ff2, Q, drive, pan, wet, to }
 */
export function tone(v, o) {
  const ctx = v.ctx;
  const t0 = v.t + (o.t || 0);
  const total = (o.a ?? 0.004) + (o.h ?? 0) + (o.d ?? 0.2);
  const osc = ctx.createOscillator();
  const type = o.type || 'sine';
  if (BASIC.has(type)) osc.type = type;
  else osc.setPeriodicWave(wave(ctx, type));
  const mul = o.fixp ? 1 : v.p;
  kRate(osc.frequency, osc.detune);
  if (o.fp) pointsAuto(osc.frequency, t0, o.fp, mul);
  else freqAuto(osc.frequency, t0, o.f * mul, o.f2 != null ? o.f2 * mul : null, o.glide ?? total, o.fcurve);
  if (o.detune) osc.detune.value = o.detune;
  const g = ctx.createGain();
  const end = env(g.gain, t0, o, o.vol ?? 0.5);
  if (o.vib) lfo(v, osc.detune, o.vib[0], o.vib[1], t0, end, 'sine', o.vib[2]);
  let node = shaper(v, osc, o);
  node = mkFilter(v, node, o, t0, total);
  node.connect(g);
  const last = tremolo(v, g, o, t0, end);
  osc.start(t0);
  v.n += 2;
  finish(v, last, o, t0, end, osc);
  return { osc, g };
}

/** Filtered noise burst. o: { t, color, rate, a, h, d, vol, flt, ff, ff2, ffp, Q, trem, drive, pan, wet } */
export function noise(v, o) {
  const ctx = v.ctx;
  const t0 = v.t + (o.t || 0);
  const total = (o.a ?? 0.004) + (o.h ?? 0) + (o.d ?? 0.2);
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx, o.color || 'white');
  src.loop = true;
  if (o.rate) src.playbackRate.value = o.rate;
  const g = ctx.createGain();
  const end = env(g.gain, t0, o, o.vol ?? 0.5);
  let node = mkFilter(v, src, o, t0, total);
  if (o.flt2) node = mkFilter(v, node, { flt: o.flt2, ff: o.ff_2, ff2: o.ff2_2, Q: o.Q2 }, t0, total);
  node = shaper(v, node, o);
  node.connect(g);
  const last = tremolo(v, g, o, t0, end);
  src.start(t0, Math.random() * 2);
  v.n += 2;
  finish(v, last, o, t0, end, src);
  return { src, g };
}

/**
 * Two-operator FM (bells, metal, clinks). o: { t, f, ratio, index, index2, ia, id, a, h, d, vol, type, mtype, wet, pan, flt.. }
 * index = modulation depth in multiples of the modulator frequency.
 */
export function fm(v, o) {
  const ctx = v.ctx;
  const t0 = v.t + (o.t || 0);
  const total = (o.a ?? 0.002) + (o.h ?? 0) + (o.d ?? 1);
  const mul = o.fixp ? 1 : v.p;
  const f = o.f * mul;
  const mf = f * (o.ratio ?? 1.4);
  const car = ctx.createOscillator();
  car.type = o.type || 'sine';
  const mod = ctx.createOscillator();
  mod.type = o.mtype || 'sine';
  kRate(mod.frequency, mod.detune, car.detune);
  car.frequency.setValueAtTime(f, t0);
  mod.frequency.setValueAtTime(mf, t0);
  if (o.f2) {
    car.frequency.exponentialRampToValueAtTime(o.f2 * mul, t0 + (o.glide ?? total));
    mod.frequency.exponentialRampToValueAtTime(o.f2 * mul * (o.ratio ?? 1.4), t0 + (o.glide ?? total));
  }
  const mg = ctx.createGain();
  const i1 = (o.index ?? 2) * mf;
  const i2 = (o.index2 ?? 0.05) * mf;
  mg.gain.setValueAtTime(i1, t0);
  mg.gain.exponentialRampToValueAtTime(Math.max(0.01, i2), t0 + (o.id ?? total * 0.6));
  mod.connect(mg);
  mg.connect(car.frequency);
  const g = ctx.createGain();
  const end = env(g.gain, t0, { a: 0.002, d: 1, ...o }, o.vol ?? 0.3);
  let node = mkFilter(v, car, o, t0, total);
  node.connect(g);
  const last = tremolo(v, g, o, t0, end);
  car.start(t0);
  mod.start(t0);
  mod.stop(end + 0.03);
  v.srcs.push(mod);
  v.n += 4;
  finish(v, last, o, t0, end, car);
  return { car, g };
}

/** Karplus-Strong pluck. o: { t, m (midi int), kind, vol, d (forced release), rate, flt.., wet, pan } */
export function pluck(v, o) {
  const ctx = v.ctx;
  const t0 = v.t + (o.t || 0);
  const ks = ksPluck(ctx, Math.round(o.m), o.kind || 'harp');
  const src = ctx.createBufferSource();
  src.buffer = ks.buf;
  const frac = o.m - Math.round(o.m);
  src.playbackRate.value = ks.rate * (o.fixp ? 1 : v.p) * Math.pow(2, frac / 12) * (o.rate || 1);
  const g = ctx.createGain();
  const vol = o.vol ?? 0.5;
  const len = ks.dur / src.playbackRate.value;
  const dur = Math.min(len, o.d ?? len);
  g.gain.setValueAtTime(vol, t0);
  if (dur < len) {
    g.gain.setValueAtTime(vol, t0 + Math.max(0.01, dur - 0.12));
    g.gain.linearRampToValueAtTime(0, t0 + dur);
  }
  let node = mkFilter(v, src, o, t0, dur);
  node.connect(g);
  src.start(t0);
  v.n += 2;
  finish(v, g, o, t0, t0 + dur, src);
  return { src, g };
}

export { mtof };
