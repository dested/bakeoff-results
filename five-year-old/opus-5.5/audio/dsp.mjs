// Small per-sample DSP toolbox shared by every sound recipe. Everything renders at SR, mono, Float64.
export const SR = 32000
export const TAU = Math.PI * 2
export const lerp = (a, b, x) => a + (b - a) * x
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x
export const mtof = m => 440 * 2 ** ((m - 69) / 12)
export const buf = s => new Float64Array(Math.max(1, Math.ceil(s * SR)))

export function hash(s) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

// Seeded random: R() in 0..1, R.r(a,b) range, R.i(n) integer, R.g() gaussian-ish, R.s() in -1..1
export function rng(seed) {
  let a = seed >>> 0
  const R = () => {
    a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  R.r = (lo, hi) => lo + (hi - lo) * R()
  R.i = n => Math.floor(R() * n)
  R.s = () => R() * 2 - 1
  R.g = () => (R() + R() + R() + R() - 2) * 1.73
  R.pick = l => l[Math.floor(R() * l.length)]
  return R
}

// Breakpoint curve [[t,v],...] -> function of time. `exp` interpolates in log space (use for pitch).
export function cv(pts, exp = false) {
  if (typeof pts === 'function') return pts
  if (typeof pts === 'number') return () => pts
  const n = pts.length, T = pts.map(p => p[0]), V = pts.map(p => exp ? Math.log(p[1]) : p[1])
  let i = 0
  return t => {
    if (t <= T[0]) return exp ? Math.exp(V[0]) : V[0]
    if (t >= T[n - 1]) return exp ? Math.exp(V[n - 1]) : V[n - 1]
    if (t < T[i]) i = 0
    while (t > T[i + 1]) i++
    const x = (t - T[i]) / (T[i + 1] - T[i] || 1e-9), s = x * x * (3 - 2 * x)
    const v = V[i] + (V[i + 1] - V[i]) * (x * 0.4 + s * 0.6)
    return exp ? Math.exp(v) : v
  }
}

// State variable filter, stable under modulation
export class SVF {
  constructor(f = 1000, q = 0.7) { this.a = this.b = 0; this.set(f, q) }
  set(f, q) {
    const g = Math.tan(Math.PI * Math.min(f, SR * 0.46) / SR), k = 1 / q
    this.k = k; this.a1 = 1 / (1 + g * (g + k)); this.a2 = g * this.a1; this.a3 = g * this.a2
  }
  run(x) {
    const v3 = x - this.b, v1 = this.a1 * this.a + this.a2 * v3, v2 = this.b + this.a2 * this.a + this.a3 * v3
    this.a = 2 * v1 - this.a; this.b = 2 * v2 - this.b
    this.v1 = v1; return v2
  }
  lp(x) { return this.run(x) }
  bp(x) { this.run(x); return this.v1 * this.k }
  hp(x) { const l = this.run(x); return x - this.k * this.v1 - l }
}

// Filter a whole buffer in place. f (and q) may be functions of time.
export function filt(b, type, f, q = 0.707) {
  const fn = typeof f === 'function', s = new SVF(fn ? f(0) : f, q)
  for (let i = 0; i < b.length; i++) {
    if (fn && (i & 15) === 0) s.set(f(i / SR), q)
    b[i] = s[type](b[i])
  }
  return b
}

export function add(dst, src, t = 0, g = 1) {
  const o = Math.round(t * SR), n = Math.min(src.length, dst.length - o)
  for (let i = Math.max(0, -o); i < n; i++) dst[i + o] += src[i] * g
  return dst
}

export function noise(R, s) { const b = buf(s); for (let i = 0; i < b.length; i++) b[i] = R() * 2 - 1; return b }
export function shape(b, env) { const e = cv(env); for (let i = 0; i < b.length; i++) b[i] *= e(i / SR); return b }
export const sat = (b, d) => { for (let i = 0; i < b.length; i++) b[i] = Math.tanh(b[i] * d); return b }
export const gainTo = (b, peak) => { let m = 0; for (const v of b) m = Math.max(m, Math.abs(v)); if (m) for (let i = 0; i < b.length; i++) b[i] *= peak / m; return b }

// Percussive envelope: quick smooth rise then exponential fall
export const ad = (t, a, d) => t < 0 ? 0 : t < a ? 0.5 - 0.5 * Math.cos(Math.PI * t / a) : Math.exp(-(t - a) / d)

// A struck/blown tone: frequency curve, amplitude function, optional harmonics [[mult, gain], ...]
export function tone(s, f, env, harm = [[1, 1]], ph = 0) {
  const b = buf(s), F = cv(f, true), E = cv(env)
  let p = ph
  for (let i = 0; i < b.length; i++) {
    const t = i / SR, fr = F(t)
    p += fr / SR
    let v = 0
    for (const [m, g] of harm) if (fr * m < 12000) v += g * Math.sin(TAU * p * m)
    b[i] = v * E(t)
  }
  return b
}

// Underwater bubble: damped sine whose pitch climbs as it nears the surface
export function blip(f, tau, rise = 1.2, a = 0.0015, len = 0) {
  const b = buf(len || tau * 7)
  let p = 0
  for (let i = 0; i < b.length; i++) {
    const t = i / SR
    p += f * (1 + rise * (1 - Math.exp(-t / (tau * 1.4)))) / SR
    b[i] = Math.sin(TAU * p) * ad(t, a, tau)
  }
  return b
}

// Bank of decaying modes [[freq, gain, tau], ...]
export function modes(s, list, attack = 0.001) {
  const b = buf(s)
  for (const [f, g, tau] of list) {
    if (f > 11000) continue
    const w = TAU * f / SR, c = 2 * Math.cos(w), d = Math.exp(-1 / (tau * SR))
    let s1 = -Math.sin(w), s2 = -Math.sin(2 * w), e = g
    for (let i = 0; i < b.length; i++) {
      const v = c * s1 - s2; s2 = s1; s1 = v
      b[i] += v * e; e *= d
    }
  }
  const n = attack * SR
  for (let i = 0; i < n; i++) b[i] *= i / n
  return b
}

// Loudness as heard through a tablet: ignores deep bass, 80 ms integration, looks at the loud part only
export function loudness(b) {
  const hp = new SVF(190, 0.7), hp2 = new SVF(1600, 0.6), W = Math.floor(0.08 * SR), H = W >> 2
  const acc = []
  let e = 0, n = 0
  for (let i = 0; i < b.length; i++) {
    const x = hp.hp(b[i]), y = x + 0.5 * hp2.hp(x)
    e += y * y
    if (++n === H) { acc.push(e); e = 0; n = 0 }
  }
  acc.push(e)
  const w = []
  for (let i = 0; i < acc.length; i++) w.push(((acc[i] || 0) + (acc[i + 1] || 0) + (acc[i + 2] || 0) + (acc[i + 3] || 0)) / (4 * H))
  w.sort((a, c) => c - a)
  const k = Math.max(1, Math.ceil(w.length * 0.35))
  let s = 0
  for (let i = 0; i < k; i++) s += w[i]
  return 10 * Math.log10(s / k + 1e-12)
}

// DC removal, loudness normalise, soft peak limit, fades. `keep` trims trailing silence.
export function finish(b, { db = -18, fin = 0.0015, fout = 0.012, loop = false, trim = true, hp = 45, lim = 0.62 } = {}) {
  if (hp && !loop) filt(b, 'hp', hp, 0.7)
  let g = 10 ** ((db - loudness(b)) / 20), m = 0
  for (let i = 0; i < b.length; i++) m = Math.max(m, Math.abs(b[i]))
  g = Math.min(g, 2.2 / (m || 1)) // never squash more than about 7 dB of peak
  const K = 0.93 - lim
  let last = 0
  for (let i = 0; i < b.length; i++) {
    const x = b[i] * g, a = Math.abs(x)
    b[i] = a < lim ? x : Math.sign(x) * (lim + K * Math.tanh((a - lim) / K))
    if (Math.abs(b[i]) > 0.0012) last = i
  }
  if (loop) return b
  if (trim) b = b.slice(0, Math.min(b.length, last + Math.ceil(0.012 * SR)))
  const ni = Math.max(1, fin * SR), no = Math.max(1, Math.min(fout * SR, b.length / 3))
  for (let i = 0; i < ni && i < b.length; i++) b[i] *= i / ni
  for (let i = 0; i < no; i++) b[b.length - 1 - i] *= i / no
  return b
}

// Turn a buffer of length loop+xf into a seamless loop by folding the tail over the head
export function seam(b, loopSec) {
  const n = Math.round(loopSec * SR), x = b.length - n, o = b.slice(0, n)
  for (let i = 0; i < x; i++) { const a = i / x; o[i] = b[i] * Math.sin(a * Math.PI / 2) + b[n + i] * Math.cos(a * Math.PI / 2) }
  return o
}

// Windowed-sinc resample (downwards); wrap for loops
export function resample(b, to, wrap = false) {
  if (to === SR) return b
  const r = SR / to, n = Math.floor(b.length / r), o = new Float64Array(n), fc = 0.94 / r, W = 20
  const L = Math.round(to / gcd(to, SR)), K = []
  for (let p = 0; p < L; p++) {
    const fr = (p * r) % 1, k = new Float64Array(W * 2)
    let s = 0
    for (let j = 0; j < W * 2; j++) {
      const x = j - W + 1 - fr, w = 0.5 + 0.5 * Math.cos(Math.PI * x / W)
      s += k[j] = (Math.abs(x) < 1e-9 ? fc : Math.sin(Math.PI * x * fc) / (Math.PI * x)) * (Math.abs(x) < W ? w : 0)
    }
    for (let j = 0; j < W * 2; j++) k[j] /= s
    K.push(k)
  }
  for (let i = 0; i < n; i++) {
    const c = Math.floor(i * r + 1e-9), k = K[i % L]
    let v = 0
    for (let j = 0; j < W * 2; j++) { let q = c + j - W + 1; if (wrap) q = (q + b.length) % b.length; if (q >= 0 && q < b.length) v += b[q] * k[j] }
    o[i] = v
  }
  return o
}
const gcd = (a, b) => b ? gcd(b, a % b) : a
