// Small shared DSP toolkit. Pure maths on Float32Arrays, no WebAudio in here.

export const TAU = Math.PI * 2;
export const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, u) => a + (b - a) * u;
export const PENTA = [0, 2, 4, 7, 9];

/** Nearest note of C major pentatonic to a (fractional) midi number. */
export function snapPenta(m) {
  let best = m, d = 99;
  const oct = Math.floor(m / 12) * 12;
  for (let o = -12; o <= 12; o += 12) {
    for (const p of PENTA) {
      const c = oct + o + p, e = Math.abs(c - m);
      if (e < d) { d = e; best = c; }
    }
  }
  return best;
}

/** Deterministic 0..1 generator. */
export function makeRng(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Convenience wrapper around a 0..1 function. */
export function dice(rng) {
  const R = {
    next: rng,
    r: (a, b) => a + (b - a) * rng(),
    i: (a, b) => a + Math.floor(rng() * (b - a + 1)),
    pick: (arr) => arr[Math.min(arr.length - 1, Math.floor(rng() * arr.length))],
    chance: (p) => rng() < p,
    seed: () => (rng() * 4294967296) | 0,
  };
  return R;
}

/** Piecewise-linear curve [[u,v],...]. */
export function curve(pts, u) {
  const n = pts.length;
  if (u <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < n; i++) {
    if (u <= pts[i][0]) {
      const a = pts[i - 1], b = pts[i];
      return a[1] + (b[1] - a[1]) * ((u - a[0]) / (b[0] - a[0] || 1e-9));
    }
  }
  return pts[n - 1][1];
}

/** Cheap tanh-like saturator, exact +-1 at |x|>=3. */
export function sat(x) {
  if (x >= 3) return 1;
  if (x <= -3) return -1;
  const q = x * x;
  return (x * (27 + q)) / (27 + 9 * q);
}

/** Remove DC / infrasound in place. */
export function dcBlock(b, sr, hz = 28) {
  const k = Math.exp((-TAU * hz) / sr);
  let x1 = 0, y1 = 0;
  for (let i = 0; i < b.length; i++) {
    const x = b[i];
    y1 = x - x1 + k * y1;
    x1 = x;
    b[i] = y1;
  }
  return b;
}

/** Click-free edges. */
export function fadeEdges(b, sr, a = 0.0015, r = 0.008) {
  const na = Math.min(b.length >> 1, Math.ceil(a * sr)), nr = Math.min(b.length >> 1, Math.ceil(r * sr));
  for (let i = 0; i < na; i++) b[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / na);
  for (let i = 0; i < nr; i++) b[b.length - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / nr);
  return b;
}

/**
 * Perceptual-ish level: energy above ~150 Hz (tablet speakers hardly do lower) in
 * 100 ms windows; returns the loudest window's RMS, counting short blips for less.
 */
export function loudness(b, sr, hp = 150, win = 0.1) {
  const k = 1 - Math.exp((-TAU * hp) / sr);
  const W = Math.max(64, Math.floor(win * sr)), H = W >> 1;
  let y = 0, acc = 0, prev = 0, best = 0, c = 0;
  for (let i = 0; i < b.length; i++) {
    y += k * (b[i] - y);
    const h = b[i] - y * 0.85;
    acc += h * h;
    if (++c === H) { if (acc + prev > best) best = acc + prev; prev = acc; acc = 0; c = 0; }
  }
  if (acc + prev > best) best = acc + prev;
  return Math.sqrt(best / W);
}

export function peak(b) {
  let p = 0;
  for (let i = 0; i < b.length; i++) { const a = b[i] < 0 ? -b[i] : b[i]; if (a > p) p = a; }
  return p;
}

/** Bring to a target loudness, then softly fold anything above `ceil`. */
export function level(b, sr, target, ceil = 0.89, hp = 150) {
  const l = loudness(b, sr, hp);
  if (l < 1e-7) return b;
  let g = target / l;
  const p = peak(b) * g;
  if (p > ceil * 2.2) g *= (ceil * 2.2) / p; // never squash by more than ~7 dB
  const knee = ceil * 0.6, room = ceil - knee;
  for (let i = 0; i < b.length; i++) {
    let x = b[i] * g;
    if (x > knee) x = knee + room * sat((x - knee) / room);
    else if (x < -knee) x = -knee + room * sat((x + knee) / room);
    b[i] = x;
  }
  return b;
}

// ---------------------------------------------------------------- little generators

/** Decaying sine with pitch glide; `h` = [[ratio,amp,decayMul],...] for extra partials. */
export function addTone(out, sr, { t = 0, len = 0.3, f = 440, f1 = f, glide = 1, amp = 0.5, atk = 0.002, dec = 5, vib = 0, vibR = 5, h = null, hold = 0 }) {
  const n0 = Math.round(t * sr), N = Math.floor(len * sr);
  const parts = h || [[1, 1, 1]];
  const rel = Math.min(0.012, len * 0.3);
  for (const [ratio, a, dm] of parts) {
    if (f * ratio > sr * 0.45) continue;
    const pw = Math.log(f1 / f), moving = pw !== 0 || vib > 0;
    const fall = Math.exp((-dec * dm) / sr), nAtk = Math.max(1, atk * sr), nHold = nAtk + hold * sr, nRel = rel * sr;
    let ph = 0, e = 1, st = (TAU * f * ratio) / sr;
    // steady tones use a rotating phasor instead of Math.sin
    let re = 1, im = 0;
    const cr = Math.cos(st), ci = Math.sin(st);
    for (let i = 0; i < N; i++) {
      const j = n0 + i;
      if (j >= out.length) break;
      let y;
      if (moving) {
        if ((i & 15) === 0) st = (TAU * ratio * f * Math.exp(pw * Math.pow(i / N, glide)) * (1 + (vib ? vib * Math.sin((TAU * vibR * i) / sr) : 0))) / sr;
        ph += st;
        y = Math.sin(ph);
      } else {
        const q = re * cr - im * ci;
        im = re * ci + im * cr; re = q;
        y = im;
      }
      if (i > nHold) e *= fall;
      let g = i < nAtk ? i / nAtk : e;
      const left = N - i;
      if (left < nRel) g *= left / nRel;
      if (j >= 0) out[j] += y * amp * a * g;
    }
  }
}

/** Band-passed noise puff. f and env are curves over 0..1, q ~0.7..20. */
export function addNoise(out, sr, { t = 0, len = 0.2, f = [[0, 1000]], q = 1, amp = 0.5, env = [[0, 0], [0.1, 1], [1, 0]], seed = 1, flut = 0, flutR = 20, lp = 0 }) {
  const n0 = Math.round(t * sr), N = Math.floor(len * sr);
  let s = seed | 0 || 7, x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0 = 0, a1 = 0, a2 = 0, e = 0, de = 0, l = 0;
  const g = amp * Math.sqrt(q) * 1.6, lk = lp ? 1 - Math.exp((-TAU * lp) / sr) : 1;
  for (let i = 0; i < N; i++) {
    if ((i & 31) === 0) {
      const u = i / N, w = (TAU * clamp(curve(f, u), 20, sr * 0.45)) / sr;
      const al = Math.sin(w) / (2 * q), a0 = 1 + al;
      b0 = al / a0; a1 = (-2 * Math.cos(w)) / a0; a2 = (1 - al) / a0;
      let et = curve(env, Math.min(1, (i + 32) / N));
      if (flut) et *= 1 - flut * (0.5 + 0.5 * Math.sin((TAU * flutR * i) / sr));
      de = (et - e) / 32;
    }
    e += de;
    s = (Math.imul(s, 1664525) + 1013904223) | 0;
    const x = s * 4.656612873e-10;
    const y = b0 * (x - x2) - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    l += lk * (y - l);
    const j = n0 + i;
    if (j >= 0 && j < out.length) out[j] += l * g * e;
  }
}

/** The classic bubble "pop"/"blp": a rising chirp with a fast decay. */
export function addBlip(out, sr, { t = 0, f = 400, up = 1.8, len = 0.06, amp = 0.5, dec = 5 }) {
  const n0 = Math.round(t * sr), N = Math.floor(len * sr);
  let ph = 0;
  for (let i = 0; i < N; i++) {
    const j = n0 + i, u = i / N;
    if (j >= out.length) break;
    ph += (TAU * f * (1 + (up - 1) * u)) / sr;
    if (j < 0) continue;
    const e = Math.min(1, i / (0.0012 * sr)) * Math.exp(-dec * u) * (1 - u);
    out[j] += Math.sin(ph) * e * amp;
  }
}

/** Karplus-Strong pluck. bright 0..1, damp = seconds to -60 dB. */
export function pluck(sr, f, { len = 1.6, bright = 0.5, damp = 1.2, pos = 0.22, seed = 3, body = null, amp = 0.6 } = {}) {
  const N = Math.floor(len * sr), out = new Float32Array(N);
  const P = sr / f, L = Math.max(2, Math.floor(P - 0.5)), frac = P - 0.5 - L;
  const buf = new Float32Array(L);
  const R = makeRng(seed);
  let lp = 0;
  const bk = 0.12 + 0.8 * bright;
  for (let k = 0; k < 2; k++) for (let i = 0; i < L; i++) { lp += bk * (R() * 2 - 1 - lp); buf[i] = lp; }
  // pick position comb
  const pp = Math.max(1, Math.floor(L * pos)), cp = buf.slice();
  let mean = 0;
  for (let i = 0; i < L; i++) { buf[i] = cp[i] - cp[(i + L - pp) % L]; mean += buf[i]; }
  mean /= L;
  let mx = 0;
  for (let i = 0; i < L; i++) { buf[i] -= mean; mx = Math.max(mx, Math.abs(buf[i])); }
  for (let i = 0; i < L; i++) buf[i] /= mx || 1;
  const loss = Math.pow(0.001, 1 / (f * damp));
  const c = (1 - frac) / (1 + frac); // allpass for fine tuning
  let p = 0, prev = 0, ax = 0, ay = 0;
  for (let i = 0; i < N; i++) {
    const x = buf[p];
    out[i] = x;
    const y = (x * 0.5 + prev * 0.5) * loss;
    prev = x;
    ay = c * (y - ay) + ax; ax = y;
    buf[p] = ay;
    if (++p >= L) p = 0;
  }
  if (body) {
    const dry = out.slice();
    for (const [bf, q, g] of body) {
      const w = (TAU * bf) / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al;
      const b0 = al / a0, a1 = (-2 * Math.cos(w)) / a0, a2 = (1 - al) / a0;
      let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      for (let i = 0; i < N; i++) {
        const x = dry[i], y = b0 * (x - x2) - a1 * y1 - a2 * y2;
        x2 = x1; x1 = x; y2 = y1; y1 = y;
        out[i] += y * g;
      }
    }
  }
  const pk = peak(out) || 1;
  for (let i = 0; i < N; i++) out[i] *= amp / pk;
  return fadeEdges(out, sr, 0.0006, Math.min(0.15, len * 0.2));
}

/** Run a renderer that may be a generator to its end. */
export function drain(g) {
  if (!g || !g.next) return g;
  let q = g.next();
  while (!q.done) q = g.next();
  return q.value;
}
