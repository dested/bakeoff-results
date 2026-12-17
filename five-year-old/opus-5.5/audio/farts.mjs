// The stars of the show. A fart is a pressurised flapping valve: every flap is one asymmetric puff
// (slow open, snap shut) with its own timing error, strength and spit, rung through a soft body.
import { SR, TAU, cv, SVF, filt, add, buf, lerp, clamp, mtof, noise, shape, blip, finish, ad } from './dsp.mjs'

/* Options (curves are [[t,v],...]):
   dur; f pitch curve Hz; p pressure curve 0..1; jit period jitter; shim strength jitter; sub period doubling (brrrap)
   oq open fraction; hard 0..1 snap; air turbulence; wet droplets per flap; flut/flutRate cheek wobble depth/Hz
   hop register breaks per second (the voice-crack of farts); plosive strength of the opening p;
   sput curve 0..1 how much it stutters; wob slow pitch wander (semitones); body [[f,q,gain],...]; lp; drive; dry */
export function fart(R, o) {
  const { dur, jit = 0.035, shim = 0.24, sub = 0, oq = 0.5, hard = 0.6, air = 0.35, wet = 0, flut = 0, flutRate = 26, wob = 0.5, lp = 5200, drive = 1.3, dry = 0.35, drift = 0.06, vib, hop = 0, plosive = 0.5 } = o
  const N = Math.ceil((dur + 0.09) * SR), ex = new Float64Array(N), nz = new Float64Array(N), dr = new Float64Array(N)
  const f = cv(o.f, true), p = cv(o.p), sp = cv(o.sput || 0), fr = cv(flutRate), fd = cv(flut)
  let t = 0.003, k = 0, walk = 0, fph = 0.35 + 0.3 * R(), left = 4, kick = 0, grid = t, shut = true, hm = 0, ht = 0
  while (t < dur) {
    const P = p(t)
    if (P < 0.02) { shut = true; t += 0.001; grid = t; left = 4; kick = 0.5; continue }
    const s = sp(t)
    if (s > 0.02 && left <= 0) {            // the valve slaps shut until pressure builds again
      t += lerp(0.006, 0.05, s) * R.r(0.6, 1.5)
      left = Math.max(1, Math.round(lerp(10, 1.6, Math.min(1, s * 1.25)) * R.r(0.6, 1.5)))
      kick = 0.5 + 0.5 * s; grid = t
      continue
    }
    if (shut) { // lips part: a soft p
      shut = false
      const a = Math.floor(t * SR), q = plosive * Math.min(1, p(t + 0.02) * 1.2)
      for (let i = 0; i < 0.016 * SR && a + i < N; i++) { const u = i / SR; nz[a + i] += (R() * 2 - 1) * q * 1.1 * ad(u, 0.0012, 0.0035); ex[a + i] += q * 0.5 * Math.sin(TAU * (210 - 5000 * u) * u) * ad(u, 0.001, 0.005) }
    }
    left--
    // now and then the flap jumps to another mode for a few beats and falls back
    if (hop && ht <= 0 && R() < hop / f(t)) { ht = R.r(0.03, 0.1); hm = R.pick([3.6, 5, 4.2, -3.5, 7]) }
    const F = f(t), T0 = 1 / F
    walk += -walk * Math.min(1, T0 * 14) + R.g() * Math.sqrt(T0 * 14)
    let st = wob * walk * 0.5 + kick * 1.2 + (ht > 0 ? hm : 0)
    ht -= T0
    if (vib) st += vib[1] * Math.sin(TAU * vib[0] * t) * clamp((t - vib[2]) / 0.25)
    const T = T0 * Math.max(0.5, 1 + jit * R.g() + (k & 1 ? sub : -sub)) / 2 ** (st / 12)
    fph += T * fr(t) * (1 + 0.35 * R.g())
    const wave = 0.5 - 0.5 * Math.cos(TAU * fph), D = fd(t)
    let A = P * (1 - D + D * wave ** 0.7 * 1.25) * Math.max(0.12, 1 + shim * R.g()) * (1 + 0.45 * kick) * (k & 1 ? 1 - sub * 2 : 1)
    kick *= 0.55
    const tw = Math.min(0.011, clamp(oq * (1 + 0.1 * R.g()), 0.12, 0.85) * T)
    const ta = Math.min(T * 0.16, lerp(0.0011, 0.00009, clamp(hard * (0.55 + 0.5 * A))))
    const i0 = Math.ceil(t * SR), i1 = Math.min(N, Math.ceil((t + tw + ta * 7 + 0.004) * SR))
    const spit = air * A * (0.6 + 0.8 * R())
    for (let i = i0; i < i1; i++) {
      const u = i / SR - t, x = u / tw
      if (x < 1) {
        ex[i] += A * Math.exp(2.2 * x) * Math.sin(1.25 * Math.PI * x) * 0.157
        nz[i] += (R() * 2 - 1) * spit * Math.sin(Math.PI * x)
      } else {
        const d = u - tw
        ex[i] -= A * 1.0 * Math.exp(-d / ta)
        nz[i] += (R() * 2 - 1) * spit * 1.3 * Math.exp(-d / 0.0013)
      }
    }
    if (R() < wet) {
      const b = blip(R.r(480, 2100), R.r(0.0015, 0.0055) * (1 + wet), R.r(0.2, 1), 0.0005) // a droplet
      add(dr, b, t + R() * T * 0.8, A * R.r(0.12, 0.45) * (0.6 + 0.5 * wet))
    }
    if (o.lock) { grid += T0 / 2 ** (st / 12); t = Math.max(t + T * 0.5, grid + T0 * (jit * R.g() + (k & 1 ? sub : -sub) * 0.5)) } else t += T
    k++
  }
  // the body: a few soft resonances that breathe with the pressure
  const body = o.body || [[280, 2.4, 0.8], [640, 3, 1.35], [1250, 3.4, 0.95], [2500, 3, 0.45]]
  const fl = body.map(([bf, q]) => ({ s: new SVF(bf, q), bf, q, ph: R() * TAU, r: R.r(2, 6), h: R() * TAU }))
  const nf = new SVF(o.airF || 2100, 0.75), y = new Float64Array(N), sweep = o.sweep && cv(o.sweep)
  let lk = 0
  for (let i = 0; i < N; i++) {
    const t = i / SR
    if ((i & 31) === 0) {
      const P = p(t), w = sweep ? sweep(t) : 1
      lk = P
      for (const m of fl) m.s.set(m.bf * w * (1 + 0.14 * (P - 0.6) + drift * (Math.sin(TAU * m.r * t + m.ph) * 0.6 + Math.sin(TAU * m.r * 2.7 * t + m.h) * 0.4)), m.q)
    }
    const n = nf.bp(nz[i] + (R() * 2 - 1) * air * 0.07 * lk), x = ex[i] + n * 0.9 + dr[i] * 0.5
    let v = x * dry + n * 0.5 + dr[i] * 0.6
    for (let j = 0; j < fl.length; j++) v += body[j][2] * fl[j].s.bp(x) * 1.6
    y[i] = v
  }
  // gentle saturation at a known level, then take the edge off
  let e = 0, c = 0
  for (const v of y) if (Math.abs(v) > 1e-3) { e += v * v; c++ }
  const g = drive * 0.42 / Math.sqrt(e / (c || 1) + 1e-9)
  for (let i = 0; i < N; i++) y[i] = Math.tanh(y[i] * g + 0.12) - 0.1194
  filt(y, 'lp', lp, 0.6); filt(y, 'lp', Math.min(8500, lp * 1.5), 0.6); filt(y, 'hp', 60, 0.7)
  return y
}

// Pressure curve for separate puffs [[start, length, strength], ...]
const puffs = (l, at = 0.006, rel = 0.35) => {
  const out = [[0, 0]]
  for (const [t, d, a] of l) out.push([t, 0], [t + at, a], [t + d * (1 - rel), a * 0.75], [t + d, 0])
  return out
}
const wiggle = (R, pts, amt = 0.05) => pts.map(([t, v]) => [t, v * (1 + amt * R.g())])
const PIP = [[430, 3, 0.8], [900, 3, 0.9], [1900, 3, 0.35]]

const K = {
  squeak: { n: 6, db: -17, make(R, v) {
    const s = [
      { dur: 0.17, f: [[0, 330], [0.05, 440], [0.17, 520]], p: [[0, 0], [0.01, 1], [0.1, 0.7], [0.17, 0]] },
      { dur: 0.22, f: [[0, 480], [0.06, 400], [0.22, 270]], p: [[0, 0], [0.01, 1], [0.12, 0.6], [0.22, 0]] },
      { dur: 0.3, f: [[0, 300], [0.1, 380], [0.18, 340], [0.3, 600]], p: puffs([[0, 0.11, 0.8], [0.15, 0.13, 1]]) },
      { dur: 0.33, f: [[0, 360], [0.12, 520], [0.2, 420], [0.33, 350]], p: [[0, 0], [0.015, 0.9], [0.2, 0.7], [0.33, 0]], sput: [[0.18, 0], [0.32, 0.6]] },
      { dur: 0.2, f: [[0, 260], [0.04, 420], [0.2, 400]], p: [[0, 0], [0.008, 1], [0.12, 0.8], [0.2, 0]] },
      { dur: 0.32, f: [[0, 420], [0.1, 470], [0.2, 500], [0.32, 640]], p: puffs([[0, 0.06, 0.8], [0.09, 0.06, 0.8], [0.18, 0.12, 1]]) },
    ][v]
    return fart(R, { jit: 0.02, shim: 0.2, oq: 0.55, hard: 0.5, air: 0.25, flut: 0.35, flutRate: 42, wob: 0.6, lp: 5000, body: PIP, dry: 0.5, ...s })
  } },

  classic: { n: 6, db: -14.5, make(R, v) {
    const s = [
      // the perfect medium one: confident, falls away, stutters out
      { dur: 0.68, f: [[0, 105], [0.05, 158], [0.2, 146], [0.45, 108], [0.68, 78]], p: [[0, 0], [0.012, 1], [0.25, 0.85], [0.5, 0.5], [0.68, 0.12]], sput: [[0.36, 0], [0.5, 0.45], [0.68, 0.85]] },
      // brrrap ... pip!
      { dur: 0.8, f: [[0, 120], [0.06, 142], [0.35, 118], [0.5, 92], [0.62, 300], [0.72, 420]], p: [[0, 0], [0.01, 1], [0.3, 0.9], [0.5, 0.4], [0.53, 0], [0.63, 0], [0.64, 0.5], [0.69, 0.4], [0.73, 0]], sput: [[0.3, 0], [0.5, 0.5], [0.55, 0]] },
      // starts shy, then commits
      { dur: 0.75, f: [[0, 92], [0.18, 100], [0.3, 175], [0.5, 150], [0.75, 95]], p: [[0, 0], [0.02, 0.45], [0.17, 0.4], [0.24, 1], [0.5, 0.85], [0.75, 0.1]], sput: [[0, 0.35], [0.18, 0.2], [0.24, 0], [0.5, 0], [0.75, 0.8]] },
      // long roll
      { dur: 0.95, f: [[0, 135], [0.08, 128], [0.4, 112], [0.6, 122], [0.95, 70]], p: [[0, 0], [0.01, 1], [0.6, 0.8], [0.95, 0.1]], sput: [[0.5, 0], [0.95, 0.95]], flut: 0.5, flutRate: [[0, 30], [0.95, 17]] },
      // cut off as if nothing happened
      { dur: 0.46, f: [[0, 110], [0.1, 150], [0.46, 178]], p: [[0, 0], [0.01, 1], [0.4, 0.95], [0.46, 0]] },
      // two bumps
      { dur: 0.8, f: [[0, 140], [0.2, 108], [0.3, 160], [0.8, 84]], p: [[0, 0], [0.01, 1], [0.2, 0.5], [0.24, 0], [0.28, 0], [0.295, 1], [0.6, 0.6], [0.8, 0.1]], sput: [[0.5, 0], [0.8, 0.85]] },
    ][v]
    return fart(R, { jit: 0.045, shim: 0.28, sub: 0.05, hop: 1.6, flut: 0.4, flutRate: 27, air: 0.42, wet: 0.1, hard: 0.65, wob: 0.8, ...s, f: wiggle(R, s.f) })
  } },

  tuba: { n: 4, db: -14, make(R, v) {
    const s = [
      { dur: 1.5, f: [[0, 70], [0.1, 92], [0.6, 86], [1.1, 72], [1.5, 55]], p: [[0, 0], [0.03, 1], [0.9, 0.85], [1.5, 0.12]], sput: [[0.9, 0], [1.5, 0.75]] },
      { dur: 1.9, f: [[0, 62], [0.2, 74], [0.8, 78], [1.2, 68], [1.6, 60], [1.75, 190], [1.9, 250]], p: [[0, 0], [0.04, 0.9], [1.2, 1], [1.58, 0.4], [1.6, 0], [1.72, 0], [1.735, 0.5], [1.82, 0.4], [1.88, 0]], sput: [[1.1, 0], [1.58, 0.6], [1.62, 0]] },
      { dur: 1.3, f: [[0, 98], [0.3, 80], [0.7, 66], [1.3, 60]], p: [[0, 0], [0.02, 1], [0.8, 0.8], [1.3, 0.1]], sput: [[0.6, 0], [1.3, 0.9]] },
      { dur: 2.1, f: [[0, 66], [0.5, 84], [1, 68], [1.4, 88], [2.1, 58]], p: [[0, 0], [0.05, 0.8], [0.5, 1], [1, 0.65], [1.4, 1], [2.1, 0.1]], sput: [[1.5, 0], [2.1, 0.8]] },
    ][v]
    return fart(R, { jit: 0.035, shim: 0.2, sub: 0.06, hop: 0.8, flut: 0.28, flutRate: 15, air: 0.3, hard: 0.6, oq: 0.45, wob: 0.6, lp: 3600, drive: 1.6, body: [[225, 2.4, 0.7], [440, 3, 1.2], [800, 3.4, 1.1], [1500, 3, 0.5]], ...s, f: wiggle(R, s.f, 0.03) })
  } },

  whistle: { n: 4, db: -17, make(R, v) {
    const s = [
      { dur: 0.75, f: [[0, 230], [0.2, 300], [0.6, 620], [0.75, 760]], p: [[0, 0], [0.02, 0.8], [0.55, 1], [0.75, 0]] },
      { dur: 1.0, f: [[0, 260], [0.35, 330], [0.45, 300], [0.85, 700], [1, 900]], p: [[0, 0], [0.02, 0.7], [0.8, 1], [1, 0]] },
      { dur: 0.85, f: [[0, 210], [0.3, 420], [0.5, 380], [0.7, 600], [0.85, 420]], p: [[0, 0], [0.02, 0.8], [0.6, 1], [0.85, 0]], sput: [[0.65, 0], [0.85, 0.5]] },
      { dur: 0.6, f: [[0, 340], [0.35, 560], [0.6, 980]], p: [[0, 0], [0.015, 0.8], [0.45, 1], [0.6, 0]] },
    ][v]
    return fart(R, { jit: 0.018, shim: 0.16, flut: [[0, 0.5], [0.3, 0.28], [1, 0.15]], flutRate: 38, oq: 0.66, hard: 0.3, air: 0.3, airF: 2600, wob: 0.5, lp: 4500, dry: 0.9, body: [[520, 2, 0.6], [1050, 2.2, 0.5], [2200, 3, 0.2]], ...s })
  } },

  motor: { n: 4, db: -15, make(R, v) {
    const [a, z, n] = [[9, 17, 12], [16, 8, 12], [12, 13, 11], [7, 20, 16]][v], l = []
    let t = 0
    for (let i = 0; i < n; i++) { const r = lerp(a, z, i / (n - 1)) * R.r(0.9, 1.1); l.push([t, Math.min(0.052, 0.62 / r), R.r(0.75, 1) * (i > n - 3 && v === 1 ? 0.6 : 1)]); t += 1 / r }
    return fart(R, { dur: t, f: [[0, 120], [t * 0.5, 140], [t, v === 1 ? 88 : 165]], p: puffs(l, 0.003, 0.5), jit: 0.05, shim: 0.2, air: 0.5, hard: 0.75, wet: 0.08, oq: 0.45, lp: 4800 })
  } },

  wet: { n: 5, db: -15, make(R, v) {
    const s = [
      { dur: 0.8, f: [[0, 95], [0.2, 125], [0.8, 72]], p: [[0, 0], [0.01, 1], [0.5, 0.8], [0.8, 0.1]], sput: [[0, 0.15], [0.4, 0.3], [0.8, 0.8]] },
      { dur: 1.1, f: [[0, 85], [0.3, 110], [0.6, 80], [1.1, 95]], p: [[0, 0], [0.01, 1], [0.35, 0.5], [0.5, 1], [1.1, 0.1]], sput: [[0, 0.25], [1.1, 0.75]] },
      { dur: 0.55, f: [[0, 130], [0.55, 80]], p: [[0, 0], [0.008, 1], [0.3, 0.9], [0.55, 0.05]], sput: [[0, 0.1], [0.55, 0.7]] },
      { dur: 1.0, f: [[0, 78], [0.5, 140], [1, 92]], p: [[0, 0], [0.02, 0.6], [0.5, 1], [1, 0.1]], sput: [[0, 0.4], [0.5, 0.15], [1, 0.8]] },
      { dur: 0.7, f: [[0, 110], [0.35, 90], [0.7, 150]], p: [[0, 0], [0.01, 1], [0.3, 0.7], [0.6, 0.9], [0.7, 0]], sput: [[0, 0.2], [0.7, 0.5]] },
    ][v]
    return fart(R, { jit: 0.09, shim: 0.42, hop: 2.5, flut: 0.6, flutRate: 19, air: 0.95, airF: 1700, wet: 0.75, hard: 0.55, oq: 0.55, wob: 1.1, lp: 5200, body: [[250, 2.2, 0.9], [560, 2.6, 1], [1150, 2.8, 0.75], [2300, 2.2, 0.35]], ...s })
  } },

  airy: { n: 4, db: -20, make(R, v) {
    const d = [0.9, 1.25, 0.7, 1.05][v], b = buf(d + 0.35), a = noise(R, d)
    shape(a, [[0, 0], [0.12, 0.7], [d * 0.6, 1], [d * 0.9, 0.35], [d, 0]])
    const w = R() * 9
    for (let i = 0; i < a.length; i++) { const t = i / SR; a[i] *= 0.72 + 0.28 * Math.sin(TAU * (17 * t + 2 * Math.sin(t * 9 + w))) * Math.sin(t * 11 + w) }
    const c = a.slice()
    filt(a, 'bp', t => 900 + 500 * Math.sin(Math.PI * t / d) + 90 * Math.sin(t * 23 + w), 1.1)
    filt(c, 'bp', t => 2500 + 700 * t / d, 1.3)
    add(b, a, 0, 2); add(b, c, 0, 0.85)
    filt(b, 'lp', 4200, 0.6)
    const pip = fart(R, { dur: [0.1, 0.15, 0.08, 0.2][v], f: [[0, 260], [0.1, [420, 330, 520, 230][v]]], p: [[0, 0], [0.008, 1], [0.06, 0.7], [[0.1, 0.15, 0.08, 0.2][v], 0]], air: 0.4, jit: 0.04, oq: 0.5, body: PIP, sput: v === 3 ? 0.4 : 0, lp: 4200 })
    return add(b, pip, d + 0.02 + 0.05 * (v & 1), 0.95)
  } },

  question: { n: 4, db: -15, make(R, v) {
    const s = [
      { dur: 0.72, f: [[0, 118], [0.15, 128], [0.4, 104], [0.55, 150], [0.72, 300]], p: [[0, 0], [0.012, 1], [0.4, 0.6], [0.62, 0.9], [0.72, 0]] },
      { dur: 0.6, f: [[0, 140], [0.25, 112], [0.6, 360]], p: [[0, 0], [0.012, 0.9], [0.25, 0.6], [0.5, 1], [0.6, 0]] },
      { dur: 0.85, f: [[0, 108], [0.28, 100], [0.4, 120], [0.65, 190], [0.85, 250]], p: puffs([[0, 0.28, 1], [0.37, 0.48, 1]], 0.012, 0.2) },
      { dur: 0.95, f: [[0, 130], [0.4, 92], [0.7, 130], [0.95, 420]], p: [[0, 0], [0.012, 1], [0.45, 0.6], [0.8, 0.9], [0.95, 0]], sput: [[0.2, 0], [0.45, 0.35], [0.6, 0]] },
    ][v]
    return fart(R, { jit: 0.035, shim: 0.22, flut: [[0, 0.4], [0.5, 0.2]], flutRate: 27, air: 0.35, wob: 0.4, hard: 0.6, ...s })
  } },

  door: { n: 4, db: -16.5, make(R, v) {
    const s = [
      { dur: 1.25, f: [[0, 13], [0.4, 28], [0.8, 70], [1.25, 34]] },
      { dur: 1.5, f: [[0, 45], [0.5, 22], [0.9, 16], [1.3, 60], [1.5, 120]] },
      { dur: 1.0, f: [[0, 18], [0.7, 85], [1, 150]] },
      { dur: 1.6, f: [[0, 24], [0.5, 60], [0.8, 26], [1.3, 75], [1.6, 20]] },
    ][v], d = s.dur
    return fart(R, { p: [[0, 0], [0.01, 0.8], [d * 0.7, 1], [d * 0.95, 0.7], [d, 0]], jit: 0.1, shim: 0.25, oq: 0.5, hard: 0.85, air: 0.22, airF: 1500, wob: 0.8, flut: 0, lp: 4200, drive: 1.1, dry: 0.12, drift: 0.12,
      body: [[310, 6, 1], [640, 8, 1.1], [1120, 9, 0.8], [1900, 7, 0.35]], sweep: [[0, 0.85], [d * 0.6, 1.12], [d, 0.95]], ...s })
  } },

  bubble: { n: 5, db: -16, make(R, v) {
    const n = [4, 6, 3, 5, 8][v], b = buf(n * 0.17 + 0.4), l = []
    let t = 0.005
    for (let i = 0; i < n; i++) { const d = R.r(0.07, 0.12) * (v === 4 ? 0.7 : 1); l.push([t, d, R.r(0.7, 1)]); t += d + R.r(0.02, 0.07) * (1 + i * 0.12) }
    // muffled fart heard through water...
    add(b, filt(fart(R, { dur: t, f: [[0, 95], [t, 75]], p: puffs(l, 0.012, 0.5), jit: 0.07, air: 0.2, hard: 0.4, lp: 1100, body: [[260, 3, 1], [520, 4, 0.8]] }), 'lp', 900, 0.9), 0, 0.5)
    // ...and the big blubs it makes
    for (const [s, d, a] of l) {
      add(b, blip(R.r(170, 250), d * 0.42, R.r(1.3, 2), 0.01), s, a * 1.1)
      add(b, blip(R.r(330, 460), d * 0.2, 1.3, 0.005), s + d * 0.55, a * 0.5)
      for (let j = R.i(4); j > 0; j--) add(b, blip(R.r(600, 1300), R.r(0.006, 0.014), 1, 0.002), s + d * R.r(0.4, 1.3), a * R.r(0.08, 0.28))
    }
    return filt(b, 'lp', 3400, 0.7)
  } },

  rocket: { n: 3, db: -13.5, make(R, v) {
    const s = [
      { dur: 2.1, f: [[0, 62], [0.5, 95], [1.4, 150], [1.75, 165], [2.1, 80]] },
      { dur: 2.4, f: [[0, 70], [0.3, 110], [0.9, 90], [1.7, 170], [2.4, 95]] },
      { dur: 2.2, f: [[0, 80], [1.1, 130], [1.7, 210], [1.95, 150], [2.2, 75]] },
    ][v], d = s.dur
    const b = fart(R, { p: [[0, 0], [0.04, 0.55], [0.5, 0.85], [d * 0.75, 1], [d, 0.1]], sput: [[d * 0.76, 0], [d, 0.85]], jit: 0.06, shim: 0.3, sub: 0.07, hop: 1.5, flut: [[0, 0.65], [1.2, 0.4], [d, 0.6]], flutRate: [[0, 17], [1.4, 34], [d, 18]], air: 0.95, airF: 1500, wet: 0.12, hard: 0.8, wob: 0.9, drive: 1.9, lp: 5200, ...s })
    const n = noise(R, d * 0.82)
    shape(n, [[0, 0], [0.3, 0.6], [d * 0.65, 1], [d * 0.82, 0]]); filt(n, 'bp', t => 500 + 450 * t, 0.8)
    return add(b, n, 0, 0.28)
  } },

  deflate: { n: 3, db: -15, make(R, v) {
    const d = [2.5, 2.3, 2.8][v], pts = [], top = [430, 360, 500][v], w = [5.2, 6.5, 4.3][v]
    for (let t = 0; t <= d; t += 0.03) {
      const x = t / d, base = top * (1 - 0.62 * x ** 1.3), dep = lerp(0.12, 0.42, x)
      pts.push([t, base * 2 ** (dep * (Math.sin(TAU * w * (t + 0.12 * Math.sin(t * 5 + v))) * 0.8 + 0.5 * Math.sin(t * 17.3 + v * 2)))])
    }
    return fart(R, { dur: d, f: pts, p: [[0, 0], [0.02, 1], [d * 0.6, 0.85], [d * 0.88, 0.45], [d, 0.08]], sput: [[d * 0.72, 0], [d, 0.9]], jit: 0.05, shim: 0.3, hop: 2.2, flut: [[0, 0.5], [d * 0.6, 0.65], [d, 0.8]], flutRate: [[0, 46], [d * 0.6, 34], [d, 15]], air: 0.75, airF: 2300, wet: 0.1, hard: 0.7, oq: 0.45, wob: 0.8, drive: 1.5, lp: 5200,
      body: [[480, 2.2, 0.8], [950, 2.8, 1], [1750, 3, 0.6], [2900, 2.5, 0.3]] })
  } },

  royal: { n: 4, db: -14.5, make(R, v) {
    const n = [[55, 55, 60], [48, 52, 55], [52, 55, 60], [55, 52, 48]][v], L = [0.13, 0.13, 0.62], b = buf(1.35)
    let t = 0
    n.forEach((m, i) => {
      const d = L[i], f = mtof(m)
      add(b, fart(R, { dur: d, f: [[0, f * 0.88], [0.03, f], [d * 0.8, f], [d, f * (i === 2 ? 0.8 : 0.97)]], p: [[0, 0], [0.008, 1], [d * 0.8, 0.85], [d, 0]], vib: i === 2 ? [6, 0.45, 0.12] : 0, sput: i === 2 ? [[d * 0.8, 0], [d, 0.5]] : 0,
        jit: 0.018, shim: 0.16, flut: 0.22, flutRate: 30, air: 0.28, wob: 0.15, oq: 0.42, hard: 0.75, lp: 5000, body: [[340, 2.2, 0.8], [760, 2.6, 1.3], [1400, 3, 1.1], [2500, 3, 0.5]] }), t, i === 2 ? 1 : 0.9)
      t += d + [0.055, 0.06, 0][i]
    })
    return b
  } },

  sleepy: { n: 4, db: -21, make(R, v) {
    const s = [
      { dur: 0.6, f: [[0, 130], [0.2, 142], [0.6, 96]], sput: [[0.2, 0], [0.6, 0.6]] },
      { dur: 0.42, f: [[0, 160], [0.42, 125]], sput: 0 },
      { dur: 0.8, f: [[0, 110], [0.4, 128], [0.8, 150]], sput: [[0, 0.35], [0.4, 0.1], [0.8, 0.6]] },
      { dur: 0.7, f: [[0, 150], [0.3, 105], [0.5, 125], [0.7, 100]], sput: [[0.3, 0.2], [0.7, 0.8]] },
    ][v], d = s.dur
    return fart(R, { p: [[0, 0], [0.05, 0.6], [d * 0.6, 0.55], [d, 0.05]], jit: 0.04, shim: 0.25, flut: 0.4, flutRate: 20, air: 0.4, airF: 900, hard: 0.2, oq: 0.6, wob: 0.7, lp: 950, body: [[260, 2, 1], [480, 2.5, 0.7]], ...s })
  } },

  duck: { n: 5, db: -15.5, make(R, v) {
    const l = [[[0, 0.2, 1]], [[0, 0.13, 0.9], [0.18, 0.2, 1]], [[0, 0.26, 1]], [[0, 0.1, 0.9], [0.14, 0.1, 0.9], [0.28, 0.2, 1]], [[0, 0.16, 1], [0.22, 0.12, 0.7]]][v]
    const last = l[l.length - 1], d = last[0] + last[1], f = [], sw = []
    for (const [t, n] of l) { const k = R.r(0.94, 1.06); f.push([t, 225 * k], [t + n * 0.3, 290 * k], [t + n, 195 * k]); sw.push([t, 0.7], [t + n * 0.4, 1.25], [t + n, 0.8]) }
    return fart(R, { dur: d, f, sweep: sw, p: puffs(l, 0.008, 0.45), jit: 0.03, shim: 0.2, sub: 0.06, flut: 0.25, flutRate: 33, air: 0.4, airF: 2400, oq: 0.3, hard: 0.9, wob: 0.4, dry: 0.15, drive: 1.5, lp: 5200, body: [[420, 3, 0.35], [1050, 5, 1.2], [1650, 5, 1], [2900, 4, 0.35]] })
  } },
}

// In-tune farts. voice 0 = round tuba cheeks, voice 1 = nasal kazoo cheeks.
export function tootNote(R, midi, long, voice) {
  const f = mtof(midi), d = long ? 1.6 : 0.36, hi = clamp((midi - 43) / 36)
  const vib = long ? [5.6, 0.22, 0.28] : 0
  const base = { dur: d, f: [[0, f * 2 ** (-1.3 / 12)], [0.035, f], [d, f]], vib, wob: 0.05, lock: true, plosive: 0.35, jit: lerp(0.012, 0.014, hi), sub: lerp(0.012, 0.03, hi),
    p: [[0, 0], [0.006, 1], [0.05, 0.92], [d - (long ? 0.22 : 0.12), 0.8], [d, 0]], sput: long ? [[d - 0.2, 0], [d, 0.35]] : 0 }
  const on = x => f * Math.max(1, Math.round(x / f)) // resonances sit on harmonics: clearer pitch
  const tr = Math.max(1, f / 260) // resonances ride up with the note so high ones keep their body
  return voice === 0
    ? fart(R, { ...base, shim: 0.22, flut: lerp(0.28, 0.42, hi), flutRate: lerp(23, 31, hi), air: 0.42, oq: 0.55, hard: 0.45, dry: 0.5, drive: 1.35, lp: lerp(3000, 4600, hi), drift: 0.02, body: [[on(310), 1.8, 0.9], [on(500 * tr), 2.2, 1], [on(950 * tr ** 0.8), 2.6, 0.6], [1700 * tr ** 0.5, 2.5, 0.25]] })
    : fart(R, { ...base, shim: 0.2, flut: lerp(0.28, 0.42, hi), flutRate: lerp(27, 35, hi), air: 0.5, airF: 2700, oq: 0.32, hard: 0.85, dry: 0.3, drive: 1.5, lp: 5400, drift: 0.02, body: [[on(330), 1.6, 0.8], [on(880 * tr ** 0.6), 3.4, 1.1], [on(1500 * tr ** 0.5), 3.6, 0.8], [2700, 3, 0.35]] })
}

export const ROOTS = [45, 49, 53, 57, 61, 65, 69, 73, 77]

export function farts(emit) {
  for (const [name, k] of Object.entries(K)) for (let v = 0; v < k.n; v++)
    emit('toot.' + name, R => finish(k.make(R, v), { db: k.db, fout: 0.008, hp: 85 }))
  for (const voice of [0, 1]) for (const root of ROOTS) for (const long of [0, 1])
    emit('note.toot', R => finish(tootNote(R, root, long, voice), { db: -16.5, fout: 0.01, trim: !long }), { m: root, v: voice, s: long })
}
