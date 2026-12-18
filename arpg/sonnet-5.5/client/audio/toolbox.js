// Candlewick audio toolbox: tiny synthesis primitives on top of the Web Audio API.
// Every primitive takes a "voice context" V (see makeV) and a start time t, and routes into V.out
// (dry) and optionally V.rev / V.echo (wet sends).  Everything self-terminates; all sources are tracked.

export const TAU = Math.PI * 2;
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
export const dbToGain = (db) => Math.pow(10, db / 20);
export const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

// ------------------------------------------------------------------ noise buffers
const noiseCache = new WeakMap();
export function getNoise(ctx) {
  let n = noiseCache.get(ctx);
  if (n) return n;
  const sr = ctx.sampleRate, len = Math.floor(sr * 4), X = Math.floor(sr * 0.06);
  const rnd = mulberry32(90210);
  const mk = (gen) => {
    const src = new Float32Array(len + X);
    gen(src);
    // normalise to rms 0.4
    // remove DC and sub-audible drift (one-pole highpass ~12Hz), then normalise to rms 0.4
    { let m = 0; for (let i = 0; i < src.length; i++) m += src[i]; m /= src.length; for (let i = 0; i < src.length; i++) src[i] -= m;
      const a = Math.exp(-2 * Math.PI * 12 / sr); let px = 0, py = 0;
      for (let i = 0; i < src.length; i++) { const x = src[i]; py = a * (py + x - px); px = x; src[i] = py; } }
    let s = 0; for (let i = 0; i < src.length; i++) s += src[i] * src[i];
    const k = 0.4 / Math.sqrt(s / src.length);
    const buf = ctx.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = src[i] * k;
    // seamless loop: crossfade the head with the overshoot tail
    for (let i = 0; i < X; i++) {
      const w = Math.sin((0.5 * Math.PI * i) / X), c = Math.cos((0.5 * Math.PI * i) / X);
      d[i] = src[i] * k * w + src[len + i] * k * c;
    }
    return buf;
  };
  n = {
    white: mk((a) => { for (let i = 0; i < a.length; i++) a[i] = rnd() * 2 - 1; }),
    pink: mk((a) => {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < a.length; i++) {
        const w = rnd() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856;
        b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
        a[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362; b6 = w * 0.115926;
      }
    }),
    brown: mk((a) => {
      let l = 0;
      for (let i = 0; i < a.length; i++) { l = (l + 0.02 * (rnd() * 2 - 1)) / 1.02; a[i] = l; }
    }),
  };
  noiseCache.set(ctx, n);
  return n;
}

// ------------------------------------------------------------------ curves
const distCache = new Map();
export function distCurve(k) {
  k = Math.round(k * 10) / 10;
  let c = distCache.get(k);
  if (c) return c;
  const n = 1024;
  c = new Float32Array(n);
  const nk = Math.tanh(k);
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(k * x) / nk; }
  distCache.set(k, c);
  return c;
}
let _clip = null;
export function softClipCurve() {
  if (_clip) return _clip;
  const n = 4096;
  _clip = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; _clip[i] = 0.97 * Math.tanh(x * 1.1) / Math.tanh(1.1); }
  return _clip;
}

// Procedural impulse response: decaying stereo noise with frequency-dependent decay (darkens over time).
export function makeIR(ctx, o) {
  const sr = ctx.sampleRate, len = Math.floor(sr * o.seconds);
  const buf = ctx.createBuffer(2, len, sr);
  const rnd = mulberry32(o.seed || 7);
  const pre = Math.floor(sr * (o.pre ?? 0.012));
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0, lp2 = 0;
    // sparse early reflections
    const er = [];
    for (let k = 0; k < 7; k++) er.push([Math.floor(sr * (0.011 + rnd() * 0.07)), (rnd() < 0.5 ? -1 : 1) * (0.5 - k * 0.05)]);
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const env = Math.exp(-t * o.decay);
      const k = clamp((o.bright ?? 0.7) * Math.exp(-t * (o.damp ?? 1.5)) + 0.05, 0.05, 1);
      const w = rnd() * 2 - 1;
      lp += (w - lp) * k;
      lp2 += (lp - lp2) * Math.min(1, k * 1.6);
      let v = i < pre ? 0 : lp2 * env;
      const fi = Math.min(1, t / 0.004); v *= fi;
      d[i] = v;
    }
    for (const [pos, a] of er) if (pos < len) d[pos] += a * 0.35;
    // tail fade
    const fl = Math.floor(sr * 0.08);
    for (let i = 0; i < fl; i++) d[len - 1 - i] *= i / fl;
  }
  return buf;
}

// ------------------------------------------------------------------ voice context
export function makeV(E, out, rev, o = {}) {
  return {
    ctx: E.ctx, E, out, rev: rev || null, echo: o.echo || null, noise: E.noise,
    p: o.p ?? 1, s: o.s ?? 1, wet: o.wet ?? 1, rng: o.rng || Math.random,
    st: o.st || { end: 0 }, reg: o.reg || null,
  };
}
export const rr = (V, a, b) => a + (b - a) * V.rng();
export const pick = (V, arr) => arr[Math.floor(V.rng() * arr.length) % arr.length];

export function subVoice(V, o = {}) {
  const ctx = V.ctx;
  const out = ctx.createGain();
  out.gain.value = o.gain ?? 1;
  let node = out;
  if (o.lp) { const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = o.lp; node.connect(lp); node = lp; }
  if (o.pan && ctx.createStereoPanner) { const pn = ctx.createStereoPanner(); pn.pan.value = clamp(o.pan, -1, 1); node.connect(pn); node = pn; }
  node.connect(V.out);
  const W = Object.create(V);
  W.out = out;
  if (o.p) W.p = V.p * o.p;
  if (o.s) W.s = V.s * o.s;
  return W;
}

function track(V, src) {
  const E = V.E;
  E.stats.started++;
  if (V.reg) V.reg.add(src);
  src.onended = () => {
    E.stats.ended++;
    if (V.reg) V.reg.delete(src);
    try { src.disconnect(); } catch (e) { /* */ }
  };
}
export function runSrc(V, src, t, end, off) {
  if (off !== undefined) src.start(t, off); else src.start(t);
  if (end !== undefined) { src.stop(end); if (end > V.st.end) V.st.end = end; }
  track(V, src);
}

function outlet(V, node, o) {
  const ctx = V.ctx;
  const pan = o.pan ?? V.pan;
  if (pan && ctx.createStereoPanner) { const pn = ctx.createStereoPanner(); pn.pan.value = clamp(pan, -1, 1); node.connect(pn); pn.connect(o.dest || V.out); }
  else node.connect(o.dest || V.out);
  if (o.wet && V.rev) {
    const w = o.wet * V.wet * (V.gm ?? 1);
    if (w > 0.002) { const g = ctx.createGain(); g.gain.value = w; node.connect(g); g.connect(V.rev); }
  }
  if (o.echo && V.echo) {
    const g = ctx.createGain(); g.gain.value = o.echo * (V.gm ?? 1); node.connect(g); g.connect(V.echo);
  }
}

// ------------------------------------------------------------------ envelopes / filters
// AD (percussive): a, hold, d.   Sustained: a, dur, rel (+ optional sus,dec).  Times are scaled by V.s.
export function envelope(V, param, t, o, peak) {
  const s = V.s;
  peak = Math.max(peak, 0.0003);
  const a = Math.max(0.0015, (o.a ?? 0.003) * s);
  if (o.dur !== undefined) {
    const dur = Math.max(o.dur * s, a + 0.01), rel = Math.max(0.005, (o.rel ?? 0.15) * s);
    if (o.aexp) { param.setValueAtTime(0.0001, t); param.exponentialRampToValueAtTime(peak, t + a); }
    else { param.setValueAtTime(0, t); param.linearRampToValueAtTime(peak, t + a); }
    let lvl = peak;
    if (o.sus !== undefined && o.sus < 1) {
      lvl = Math.max(peak * o.sus, 0.0003);
      const dd = Math.min((o.dec ?? 0.2) * s, dur - a);
      param.exponentialRampToValueAtTime(lvl, t + a + dd);
    }
    param.setValueAtTime(lvl, t + dur);
    if (o.linrel) param.linearRampToValueAtTime(0, t + dur + rel);
    else { param.exponentialRampToValueAtTime(0.0001, t + dur + rel); param.setValueAtTime(0, t + dur + rel + 0.001); }
    return t + dur + rel;
  }
  const hold = (o.hold || 0) * s, d = Math.max(0.01, (o.d ?? 0.3) * s);
  param.setValueAtTime(0, t);
  param.linearRampToValueAtTime(peak, t + a);
  if (hold > 0) param.setValueAtTime(peak, t + a + hold);
  param.exponentialRampToValueAtTime(0.0001, t + a + hold + d);
  param.setValueAtTime(0, t + a + hold + d + 0.001);
  return t + a + hold + d;
}

function mkFilter(V, t, spec, defType, defDur) {
  const bq = V.ctx.createBiquadFilter();
  bq.type = spec.type || defType;
  const p = V.p;
  bq.frequency.setValueAtTime(clamp(spec.f * p, 20, 19000), t);
  if (spec.f2) {
    const tt = t + Math.max(0.005, (spec.t ?? defDur) * V.s);
    if (spec.lin) bq.frequency.linearRampToValueAtTime(clamp(spec.f2 * p, 20, 19000), tt);
    else bq.frequency.exponentialRampToValueAtTime(clamp(spec.f2 * p, 20, 19000), tt);
  }
  bq.Q.value = spec.q ?? 1;
  if (spec.gain !== undefined) bq.gain.value = spec.gain;
  return bq;
}

export function lfoTo(V, t, end, param, rate, depth, type = 'sine', ramp = 0) {
  const ctx = V.ctx;
  const l = ctx.createOscillator(); l.type = type; l.frequency.value = rate;
  const g = ctx.createGain();
  if (ramp > 0) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(depth, t + ramp * V.s); } else g.gain.value = depth;
  l.connect(g); g.connect(param);
  runSrc(V, l, t, end);
  return l;
}

function makeVib(V, t, end, vib) {
  const ctx = V.ctx;
  const l = ctx.createOscillator(); l.frequency.value = vib.r ?? 5;
  const g = ctx.createGain();
  const dl = (vib.delay ?? 0.1) * V.s, rp = (vib.ramp ?? 0.3) * V.s;
  g.gain.setValueAtTime(0, t); g.gain.setValueAtTime(0, t + dl); g.gain.linearRampToValueAtTime(vib.d ?? 8, t + dl + rp);
  l.connect(g);
  runSrc(V, l, t, end);
  return g;
}

function chain(V, t, end, head, env, o) {
  let node = head;
  const dur = (end - t) / V.s;
  const add = (spec, type) => {
    const bq = mkFilter(V, t, spec, type, dur);
    node.connect(bq); node = bq;
    if (spec.lfo) lfoTo(V, t, end + 0.03, bq.frequency, spec.lfo.r, spec.lfo.d, 'sine');
  };
  if (o.lp) add(o.lp, 'lowpass');
  if (o.hp) add(o.hp, 'highpass');
  if (o.bp) add(o.bp, 'bandpass');
  if (o.dist) { const ws = V.ctx.createWaveShaper(); ws.curve = distCurve(o.dist); node.connect(ws); node = ws; }
  node.connect(env);
  outlet(V, env, o);
}

// ------------------------------------------------------------------ oscillator stack (the workhorse)
// o: f, osc:[{type,det,m,g}], f2/glide, f0m/gs (scoop), vib:{r,d,delay,ramp}, lp/hp/bp:{f,f2,q,t,lfo}, dist, g, a/hold/d | a/dur/rel, wet, echo
export function stack(V, t, o) {
  const ctx = V.ctx, p = V.p, s = V.s;
  const env = ctx.createGain();
  const end = envelope(V, env.gain, t, o, o.g ?? 1);
  const stopT = end + 0.04;
  const head = ctx.createGain();
  const f = o.f * p;
  const vg = o.vib ? makeVib(V, t, stopT, o.vib) : null;
  const total = end - t;
  for (const spec of o.osc) {
    const osc = ctx.createOscillator();
    osc.type = spec.type || 'sine';
    const fr = f * (spec.m || 1);
    if (o.f0m) {
      osc.frequency.setValueAtTime(fr * o.f0m, t);
      osc.frequency.exponentialRampToValueAtTime(fr, t + Math.max(0.01, (o.gs ?? 0.05) * s));
    } else osc.frequency.setValueAtTime(fr, t);
    if (o.f2) {
      const gl = o.glide !== undefined ? o.glide * s : total;
      const f2 = o.f2 * p * (spec.m || 1);
      if (o.lin) osc.frequency.linearRampToValueAtTime(f2, t + gl); else osc.frequency.exponentialRampToValueAtTime(f2, t + gl);
    }
    if (spec.det || o.det) osc.detune.value = (spec.det || 0) + (o.det || 0);
    if (vg) vg.connect(osc.detune);
    if (spec.g !== undefined && spec.g !== 1) { const sg = ctx.createGain(); sg.gain.value = spec.g; osc.connect(sg); sg.connect(head); }
    else osc.connect(head);
    runSrc(V, osc, t, stopT);
  }
  chain(V, t, end, head, env, o);
  return { env, end };
}

export function tone(V, t, o) {
  return stack(V, t, { ...o, osc: [{ type: o.type || 'sine', det: 0, m: 1, g: 1 }] });
}

// Pitch-dropping sub/thump (kick-like). f -> f2
export function thump(V, t, o) {
  const d = o.d ?? 0.2;
  return tone(V, t, { type: o.type || 'sine', f: o.f ?? 120, f2: o.f2 ?? 45, glide: o.glide ?? d * 0.35, a: o.a ?? 0.002, d, g: o.g ?? 1, wet: o.wet, lp: o.lp, dist: o.dist, dest: o.dest });
}

// ------------------------------------------------------------------ noise
// o: color, filter ('lowpass'|'highpass'|'bandpass'), f, f2, q, ft (sweep time), flfo{r,d}; lp/hp/bp specs also accepted
function noiseSpecs(o) {
  const lo = { lp: o.lp, hp: o.hp, bp: o.bp };
  if (o.filter) {
    const k = o.filter === 'lowpass' ? 'lp' : o.filter === 'highpass' ? 'hp' : 'bp';
    lo[k] = { f: o.f, f2: o.f2, q: o.q, t: o.ft, lfo: o.flfo };
  }
  return lo;
}
export function noise(V, t, o = {}) {
  const ctx = V.ctx;
  const src = ctx.createBufferSource();
  src.buffer = V.noise[o.color || 'white'];
  src.loop = true;
  const env = ctx.createGain();
  const end = envelope(V, env.gain, t, o, o.g ?? 1);
  chain(V, t, end, src, env, { ...o, ...noiseSpecs(o) });
  runSrc(V, src, t, end + 0.04, V.rng() * 3.4);
  return { env, end };
}

// Amplitude-modulated noise: o.am = {r, d, type}
export function noiseAM(V, t, o) {
  // implemented by nesting a gain between filter and env
  const ctx = V.ctx;
  const src = ctx.createBufferSource();
  src.buffer = V.noise[o.color || 'white']; src.loop = true;
  const env = ctx.createGain();
  const end = envelope(V, env.gain, t, o, o.g ?? 1);
  const am = ctx.createGain(); am.gain.value = 1 - (o.am.d ?? 0.7) * 0.5;
  lfoTo(V, t, end + 0.03, am.gain, o.am.r, (o.am.d ?? 0.7) * 0.5, o.am.type || 'sine');
  src.connect(am);
  chain(V, t, end, am, env, { ...o, ...noiseSpecs(o) });
  runSrc(V, src, t, end + 0.04, V.rng() * 3.4);
  return { env, end };
}

// ------------------------------------------------------------------ FM and bells
export function fm(V, t, o) {
  const ctx = V.ctx, p = V.p, s = V.s;
  const env = ctx.createGain();
  const end = envelope(V, env.gain, t, o, o.g ?? 1);
  const stopT = end + 0.04;
  const car = ctx.createOscillator(); car.type = o.type || 'sine';
  const mod = ctx.createOscillator(); mod.type = o.mtype || 'sine';
  const f = o.f * p, ratio = o.ratio ?? 3.5, mf = f * ratio;
  car.frequency.setValueAtTime(f, t); mod.frequency.setValueAtTime(mf, t);
  if (o.f2) {
    const gl = o.glide !== undefined ? o.glide * s : end - t;
    car.frequency.exponentialRampToValueAtTime(o.f2 * p, t + gl);
    mod.frequency.exponentialRampToValueAtTime(o.f2 * p * ratio, t + gl);
  }
  if (o.mdet) mod.detune.value = o.mdet;
  const mg = ctx.createGain();
  const i0 = Math.max(0.001, o.idx ?? 2) * mf, i1 = Math.max(0.001, o.idx2 ?? 0.1) * mf;
  mg.gain.setValueAtTime(i0, t);
  mg.gain.exponentialRampToValueAtTime(i1, t + Math.max(0.01, (o.idxT ?? 0.3) * s));
  mod.connect(mg); mg.connect(car.frequency);
  if (o.vib) { const vg = makeVib(V, t, stopT, o.vib); vg.connect(car.detune); }
  chain(V, t, end, car, env, o);
  runSrc(V, car, t, stopT); runSrc(V, mod, t, stopT);
  return { env, end };
}

export function bell(V, t, o) {
  const f = o.f, d = o.d ?? 1.5, g = o.g ?? 1, wet = o.wet ?? 0.4;
  fm(V, t, { f, ratio: o.ratio ?? 3.5, idx: o.idx ?? 2.2, idx2: 0.12, idxT: d * 0.3, a: 0.002, d, g, wet, echo: o.echo, lp: o.lp, dest: o.dest });
  tone(V, t, { f: f * 2.0, a: 0.002, d: d * 0.45, g: g * 0.2, wet, echo: o.echo, dest: o.dest });
  if (o.hum) tone(V, t, { f: f * 0.5, a: 0.01, d: d * 0.8, g: g * 0.12, wet, dest: o.dest });
  if (o.tick) noise(V, t, { filter: 'highpass', f: 4500, a: 0.001, d: 0.012, g: g * 0.06 * o.tick, dest: o.dest });
}

// Inharmonic metal (clank / anvil / coin / gong).  ratios define the timbre.
export function metal(V, t, o) {
  const f = o.f, d = o.d ?? 0.4, g = o.g ?? 1, wet = o.wet ?? 0.2;
  const ratios = o.ratios || [1, 1.504, 1.82, 2.43, 2.76, 3.97, 5.43];
  for (let i = 0; i < ratios.length; i++) {
    const fr = f * ratios[i] * (1 + (V.rng() - 0.5) * (o.spread ?? 0.012));
    if (fr * V.p > 17000) continue;
    tone(V, t, { f: fr, a: 0.0008, d: d / (1 + i * 0.45), g: (g * (o.tilt ?? 0.8) ** i) * 0.45, wet, dest: o.dest, lp: o.lp });
  }
  if (o.tick !== 0) noise(V, t, { filter: 'bandpass', f: o.tickf ?? 3500, q: 0.8, a: 0.0005, d: 0.02, g: g * 0.35 * (o.tick ?? 1), dest: o.dest });
}

// Random high glassy pings.  o.rise: sort frequencies ascending in time.
export function sparkle(V, t, o) {
  const n = o.n ?? 6, f0 = o.f0 ?? 2000, f1 = o.f1 ?? 6000, span = o.span ?? 0.5;
  for (let i = 0; i < n; i++) {
    const u = o.rise ? (i + V.rng() * 0.8) / n : V.rng();
    const tt = t + (o.rise ? u : V.rng()) * span * V.s;
    const f = f0 * Math.pow(f1 / f0, o.rise ? u : V.rng());
    const g = (o.g ?? 0.3) * (0.4 + 0.6 * V.rng());
    tone(V, tt, { f, a: 0.001, d: (o.d ?? 0.25) * (0.5 + V.rng()), g, wet: o.wet ?? 0.5, dest: o.dest });
    tone(V, tt, { f: f * 2.01, a: 0.001, d: (o.d ?? 0.25) * 0.4, g: g * 0.3, wet: o.wet ?? 0.5, dest: o.dest });
  }
}

// ------------------------------------------------------------------ voice-like growl (formant filtered saw + rasp)
export const VOWELS = {
  a: [800, 1150, 2800], o: [450, 800, 2830], u: [325, 700, 2530], e: [500, 1800, 2700], i: [300, 2300, 3000],
  ae: [700, 1600, 2600], uh: [600, 1000, 2400],
};
export function growl(V, t, o) {
  const ctx = V.ctx, p = V.p, s = V.s;
  const env = ctx.createGain();
  const end = envelope(V, env.gain, t, { a: o.a ?? 0.05, dur: o.dur, rel: o.r ?? 0.2, aexp: true, sus: o.sus, dec: o.dec, linrel: o.linrel }, o.g ?? 1);
  const stopT = end + 0.04, dur = o.dur * s;
  const mix = ctx.createGain();
  const f0 = o.f0 * p, f1 = (o.f0b ?? o.f0) * p;
  const types = o.types || ['sawtooth'];
  const vg = o.vib ? makeVib(V, t, stopT, o.vib) : null;
  for (let k = 0; k < types.length; k++) {
    const osc = ctx.createOscillator(); osc.type = types[k];
    osc.frequency.setValueAtTime(f0 * (k ? 1.005 : 1), t);
    if (o.contour) { for (const [u, m] of o.contour) osc.frequency.linearRampToValueAtTime(Math.max(20, f0 * m * (k ? 1.005 : 1)), t + u * (end - t)); }
    else if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(f1 * (k ? 1.005 : 1), t + dur);
    if (k) osc.detune.value = o.det2 ?? 14;
    if (vg) vg.connect(osc.detune);
    if (o.jit) lfoTo(V, t, stopT, osc.detune, 11 + k * 3.7, o.jit);
    osc.connect(mix);
    runSrc(V, osc, t, stopT);
  }
  if (o.rasp) {
    const ns = ctx.createBufferSource(); ns.buffer = V.noise.white; ns.loop = true;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = (o.raspf ?? 500) * p;
    const rg = ctx.createGain(); rg.gain.value = o.rasp;
    ns.connect(hp); hp.connect(rg); rg.connect(mix);
    runSrc(V, ns, t, stopT, V.rng() * 3);
  }
  const v1 = o.v1 || VOWELS.a, v2 = o.v2 || v1;
  const sum = ctx.createGain();
  const Qs = o.q || [5, 6, 7], W = [1, 0.7, 0.4];
  for (let k = 0; k < 3; k++) {
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
    bp.frequency.setValueAtTime(v1[k] * p * (o.fs ?? 1), t);
    if (v2 !== v1) bp.frequency.linearRampToValueAtTime(v2[k] * p * (o.fs ?? 1), t + Math.max(0.01, dur));
    bp.Q.value = Qs[k] ?? 6;
    const gk = ctx.createGain(); gk.gain.value = W[k];
    mix.connect(bp); bp.connect(gk); gk.connect(sum);
  }
  let node = sum;
  const boost = ctx.createGain(); boost.gain.value = o.boost ?? 4; node.connect(boost); node = boost;
  if (o.am) {
    const am = ctx.createGain(); am.gain.value = 1 - o.am.d * 0.5;
    const l = lfoTo(V, t, stopT, am.gain, o.am.r, o.am.d * 0.5, o.am.type || 'sine');
    if (o.am.r2) l.frequency.exponentialRampToValueAtTime(o.am.r2, t + dur);
    node.connect(am); node = am;
  }
  if (o.dist) { const ws = ctx.createWaveShaper(); ws.curve = distCurve(o.dist); node.connect(ws); node = ws; }
  const lpf = o.lp === undefined ? 4500 : o.lp;
  if (lpf) { const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = lpf * p; node.connect(lp); node = lp; }
  node.connect(env);
  if (o.sub) {
    const so = ctx.createOscillator(); so.frequency.setValueAtTime(f0 * (o.subm ?? 1), t);
    if (f1 !== f0) so.frequency.exponentialRampToValueAtTime(f1 * (o.subm ?? 1), t + dur);
    const sg = ctx.createGain(); sg.gain.value = o.sub; so.connect(sg); sg.connect(env);
    runSrc(V, so, t, stopT);
  }
  outlet(V, env, o);
  return { env, end };
}

// Noise whoosh (bandpass sweep with swell)
export function whoosh(V, t, o) {
  const a = o.a ?? 0.08, d = o.d ?? 0.25;
  return noise(V, t, { color: o.color || 'pink', filter: 'bandpass', f: o.f ?? 500, f2: o.f2 ?? 2500, q: o.q ?? 1.2, ft: o.ft ?? (a + d) * 0.9, a, d, g: o.g ?? 1, wet: o.wet, dest: o.dest, hold: o.hold });
}

// Crackle: random micro-ticks over a bandpassed noise. o.dur, o.rate (ticks/s), o.decay (rate falls over time)
export function crackle(V, t, o) {
  const ctx = V.ctx;
  const dur = (o.dur ?? 0.5) * V.s, end = t + dur;
  const src = ctx.createBufferSource(); src.buffer = V.noise.white; src.loop = true;
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = (o.f ?? 3500) * V.p; bp.Q.value = o.q ?? 0.7;
  const g = ctx.createGain(); g.gain.setValueAtTime(0, t);
  let tk = t;
  const rate = o.rate ?? 40;
  while (tk < end) {
    const u = (tk - t) / dur;
    const r = rate * (o.decay ? Math.pow(1 - u, o.decay) + 0.05 : 1);
    tk += -Math.log(1 - V.rng()) / r;
    if (tk >= end) break;
    const a = (o.g ?? 0.5) * (0.2 + 0.8 * V.rng() * V.rng() * 1.6);
    const w = 0.0012 + V.rng() * 0.003;
    g.gain.setValueAtTime(a, tk); g.gain.setValueAtTime(0, tk + w);
  }
  src.connect(bp); bp.connect(g);
  outlet(V, g, o);
  runSrc(V, src, t, end + 0.02, V.rng() * 3);
}

// A single oscillator gated into n short pulses (crickets, frog croaks, insect chitters).
// o: f, f2 (per-pulse end pitch), fstep (pitch multiplier added per pulse), n, gap, w, g, gdecay, type, bp/lp/hp, wet
export function pulses(V, t, o) {
  const ctx = V.ctx, s = V.s, p = V.p;
  const osc = ctx.createOscillator(); osc.type = o.type || 'sine';
  const env = ctx.createGain(); env.gain.setValueAtTime(0, t);
  const gap = o.gap * s, w = o.w * s, a = Math.min(w * 0.4, o.a ?? 0.006 * s);
  const n = o.n ?? 4;
  for (let k = 0; k < n; k++) {
    const tk = t + k * gap;
    const fk = o.f * p * (1 + (o.fstep || 0) * k);
    osc.frequency.setValueAtTime(fk, tk);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2 * p * (1 + (o.fstep || 0) * k), tk + w);
    const gk = (o.g ?? 0.5) * Math.pow(o.gdecay ?? 1, k);
    env.gain.setValueAtTime(0, tk);
    env.gain.linearRampToValueAtTime(gk, tk + a);
    env.gain.linearRampToValueAtTime(0, tk + w);
  }
  const end = t + (n - 1) * gap + w + 0.01;
  chain(V, t, end, osc, env, o);
  runSrc(V, osc, t, end + 0.02);
  return { env, end };
}
