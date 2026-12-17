// Everything that is not a fart, a unicorn or an instrument.
import { SR, TAU, cv, SVF, filt, add, buf, lerp, clamp, noise, shape, blip, modes, tone, ad, finish, seam, mtof, rng, sat } from './dsp.mjs'
import { fart } from './farts.mjs'
import { voice } from './voice.mjs'

const hiss = (R, d, env, f, q = 1) => filt(shape(noise(R, d), env), 'bp', f, q)
const bellish = (f, s = 1, t = 0.4) => modes(s, [[f, 1, t], [f * 2.01, 0.3, t * 0.6], [f * 2.99, 0.14, t * 0.35], [f * 5.1, 0.06, t * 0.12]], 0.0015)

// The bubble pop. A taut film snaps (tiny tick), the air inside rings like a lip-pop: a short note
// that leaps upward as the hole opens, with a round low "b" under it.
function popSnd(R, f, { rise = 1.5, tau = 0.017, low = 0.5, tick = 0.5, wet = 0.3 } = {}) {
  const b = buf(Math.max(0.15, tau * 8))
  let p = 0, q = 0
  for (let i = 0; i < b.length; i++) {
    const t = i / SR, fr = f * (1 + rise * (1 - Math.exp(-t / 0.017)))
    p += fr / SR; q += f * 0.55 * (1 + 0.6 * Math.exp(-t / 0.006)) / SR
    b[i] = Math.sin(TAU * p) * ad(t, 0.0012, tau) + low * Math.sin(TAU * q) * ad(t, 0.002, tau * 0.95) + 0.16 * Math.sin(TAU * 2 * p) * ad(t, 0.0008, tau * 0.5)
  }
  add(b, hiss(R, 0.006, [[0, 1], [0.006, 0]], 2600, 0.8), 0, tick)
  if (wet) for (let j = 0; j < 2; j++) add(b, blip(f * R.r(2, 3.2), R.r(0.003, 0.006), 0.8, 0.0008), R.r(0.018, 0.05), wet * R.r(0.2, 0.6))
  return filt(b, 'lp', 6500, 0.6)
}

function chirpy(R, notes) { // little bird / whistle syllables: [t, dur, f0, f1, gain]
  const b = buf(Math.max(...notes.map(n => n[0] + n[1])) + 0.05)
  for (const [t, d, f0, f1, g = 1] of notes) add(b, tone(d, [[0, f0], [d, f1]], x => Math.sin(Math.PI * Math.min(1, x / d)) ** 0.8, [[1, 1], [2, 0.12]]), t, g)
  return b
}

function slide(R, pts, d) { // slide whistle
  const F = cv(pts, true), b = buf(d), bp = new SVF(1000, 2)
  let p = 0
  for (let i = 0; i < b.length; i++) {
    const t = i / SR, f = F(t) * (1 + 0.008 * Math.sin(TAU * 7 * t)); p += f / SR
    if ((i & 31) === 0) bp.set(f, 2)
    b[i] = (Math.sin(TAU * p) + 0.12 * Math.sin(TAU * 2 * p) + 0.1 * Math.sin(TAU * 3 * p) + 0.18 * bp.bp(R() * 2 - 1)) * ad(t, 0.02, 9) * clamp((d - t) / 0.06)
  }
  return b
}

function brass(R, f, d) { // toy trumpet
  const b = buf(d + 0.06), lp = new SVF(800, 0.8), v = R() * TAU
  let p = 0
  for (let i = 0; i < b.length; i++) {
    const t = i / SR, e = ad(t, 0.018, 99) * clamp((d + 0.05 - t) / 0.05)
    p += f * (1 - 0.03 * Math.exp(-t / 0.02) + 0.006 * Math.sin(TAU * 5.8 * t + v) * clamp((t - 0.15) / 0.2)) / SR
    let x = 0
    for (let n = 1; n < 12 && f * n < 7000; n++) x += Math.sin(TAU * p * n) / n ** 0.8
    if ((i & 31) === 0) lp.set(700 + (f * 4.2) * e * (0.75 + 0.25 * Math.exp(-t / 0.06)), 0.8)
    b[i] = lp.lp(x) * e
  }
  for (let i = 0; i < b.length; i++) b[i] = Math.tanh(b[i] * 0.9)
  return add(filt(b.slice(), 'bp', 1250, 1.5), b, 0, 0.55)
}

const splat = (R, n, span, lo, hi, g = 1) => { // shower of droplets
  const b = buf(span + 0.12)
  for (let i = 0; i < n; i++) add(b, blip(R.r(lo, hi), R.r(0.004, 0.016), R.r(0.3, 1.3), 0.001), span * R() ** 1.6, g * R.r(0.15, 0.8) * (1 - 0.6 * i / n))
  return b
}

const creak = (R, d, f, g = 1) => fart(R, { dur: d, f, p: [[0, 0], [0.02, 0.8], [d * 0.8, 1], [d, 0]], jit: 0.13, shim: 0.35, oq: 0.3, hard: 0.95, air: 0.1, dry: 0.08, wob: 0.8, lp: 3800, drift: 0.1, body: [[420, 9, 1], [860, 10, 1], [1480, 10, 0.6], [2300, 8, 0.3]] })

const S = {
  pop: [8, -18, (R, v) => popSnd(R, [430, 520, 620, 740, 360, 560, 860, 480][v], { rise: [1.5, 1.3, 1.6, 1.2, 1.8, 2, 1.3, 1][v], tau: [0.019, 0.017, 0.015, 0.013, 0.023, 0.016, 0.012, 0.02][v], low: [0.5, 0.5, 0.4, 0.4, 0.6, 0.35, 0.35, 0.65][v] })],
  bigpop: [4, -16, (R, v) => {
    const b = buf(0.5), f = [230, 270, 200, 310][v]
    add(b, popSnd(R, f, { rise: 1.9, tau: 0.04, low: 0.7, tick: 0.9, wet: 0 })); add(b, popSnd(R, f * 2.1, { rise: 1.2, tau: 0.018, low: 0.2, tick: 0.3 }), 0.004, 0.6)
    add(b, hiss(R, 0.14, [[0, 0], [0.003, 1], [0.03, 0.35], [0.14, 0]], 1100, 0.7), 0, 0.6)
    return add(b, splat(R, 9, 0.28, 700, 2200), 0.04, 0.35)
  }],
  bubbleup: [4, -19, (R, v) => {
    const d = [0.5, 0.65, 0.42, 0.8][v], b = buf(d + 0.1), f = cv([[0, 190], [d * 0.7, 420], [d, [720, 820, 640, 900][v]]], true)
    let p = 0
    for (let i = 0; i < d * SR; i++) { const t = i / SR, w = 1 + 0.07 * Math.sin(TAU * (9 + 14 * t) * t); p += f(t) * w / SR; b[i] = (Math.sin(TAU * p) + 0.25 * Math.sin(TAU * 2 * p)) * Math.sin(Math.PI * Math.min(1, t / d)) ** 0.6 * (0.75 + 0.25 * Math.sin(TAU * 19 * t)) }
    add(b, hiss(R, d, [[0, 0], [d * 0.5, 1], [d, 0]], t => 700 + 1500 * t / d, 1.5), 0, 0.14)
    return b
  }],
  sparkle: [4, -22, (R, v) => {
    const b = buf(1.2), sc = [84, 86, 88, 91, 93, 96, 98, 100]
    let t = 0
    for (let i = 0; i < 9; i++) { add(b, bellish(mtof(sc[clamp(i + R.i(3) - 1 + (v & 1), 0, 7)]), 0.5, 0.13), t, R.r(0.4, 1) * (1 - i * 0.06)); t += R.r(0.035, 0.08) }
    return filt(b, 'lp', 6500, 0.6)
  }],
  twinkle: [4, -22, (R, v) => { const b = buf(0.8), n = [[88, 93], [91, 96], [93, 88], [84, 91]][v]; add(b, bellish(mtof(n[0]), 0.6, 0.18)); add(b, bellish(mtof(n[1]), 0.65, 0.22), 0.09, 0.9); return filt(b, 'lp', 6500, 0.6) }],
  chime: [3, -20, (R, v) => { const b = buf(2), n = [[72, 76, 79, 84], [72, 79, 84, 88], [76, 81, 84, 88]][v]; n.forEach((m, i) => add(b, bellish(mtof(m), 1.6, 0.5), i * 0.085, 1 - i * 0.1)); return b }],
  boing: [4, -17, (R, v) => {
    const d = [0.75, 0.6, 0.9, 0.5][v], b = buf(d), f = [170, 210, 140, 250][v]
    let p = 0
    for (let i = 0; i < b.length; i++) {
      const t = i / SR, w = 13 + 10 * t / d
      p += f * (1 + 0.7 * t / d) * (1 + 0.28 * Math.exp(-t * 3.5) * Math.sin(TAU * w * t)) / SR
      b[i] = (Math.sin(TAU * p) + 0.6 * Math.sin(TAU * 2 * p) + 0.5 * Math.sin(TAU * 3.02 * p) + 0.25 * Math.sin(TAU * 5.1 * p)) * ad(t, 0.003, d * 0.28)
    }
    return filt(b, 'lp', t => 2800 * Math.exp(-t * 2) + 700, 0.8)
  }],
  bounce: [4, -18, (R, v) => tone(0.26, [[0, 210 + 35 * v], [0.05, 330 + 40 * v], [0.26, 260 + 30 * v]], t => ad(t, 0.003, 0.055), [[1, 1], [2, 0.4], [3, 0.16]])],
  splash: [4, -18.5, (R, v) => { const b = buf(0.8); add(b, hiss(R, 0.45, [[0, 0], [0.012, 1], [0.1, 0.5], [0.45, 0]], t => 1900 - 1500 * t, 0.6), 0, 0.7); add(b, blip(260 + 40 * v, 0.04, 1.4, 0.004), 0.02, 0.9); add(b, splat(R, 18, 0.5, 600, 2400), 0.05, 0.6); return filt(b, 'lp', 6000, 0.6) }],
  bigsplash: [3, -15.5, (R, v) => { const b = buf(1.5); add(b, hiss(R, 1.1, [[0, 0], [0.02, 1], [0.25, 0.5], [1.1, 0]], t => 1500 - 900 * t, 0.5), 0, 0.9); add(b, blip(150 + 25 * v, 0.09, 1.5, 0.006), 0.01, 1.2); add(b, blip(300, 0.05, 1.3, 0.004), 0.12, 0.7); add(b, splat(R, 46, 1, 450, 2300), 0.12, 0.6); return filt(b, 'lp', 5500, 0.6) }],
  drip: [5, -20, (R, v) => { const f = [640, 820, 980, 720, 1150][v], b = buf(0.2); add(b, blip(f, 0.016, 1.3, 0.0012)); add(b, blip(f * 1.7, 0.008, 1), 0.045, 0.3); return b }],
  rub: [6, -20, (R, v) => { // wet finger on a balloon/skin: stick-slip squeak whose pitch follows the stroke
    const d = R.r(0.16, 0.27), a = [520, 640, 760, 480, 900, 700][v], up = v & 1 ? 1.5 : 0.72
    const b = fart(R, { dur: d, f: [[0, a * 0.8], [d * 0.4, a * 1.15], [d, a * up]], p: [[0, 0], [0.03, 0.8], [d * 0.7, 1], [d, 0]], jit: 0.025, shim: 0.3, flut: 0.4, flutRate: 55, oq: 0.6, hard: 0.45, air: 0.5, airF: 2600, wet: 0.06, wob: 1.2, lp: 4800, dry: 0.5, body: [[700, 2.5, 0.6], [1500, 3, 0.9], [2600, 3, 0.4]] })
    return b
  }],
  foam: [4, -23, (R, v) => { const d = 0.35 + 0.08 * v, b = filt(hiss(R, d, [[0, 0], [0.06, 1], [0.18, 0.5], [d, 0]], 1300 + 150 * v, 0.6), 'lp', 4200, 0.6); for (let i = 0; i < 24; i++) add(b, blip(R.r(1500, 3400), 0.0025, 0.5, 0.0006), d * 0.8 * R(), 0.16 * R()); return b }],
  fizz: [3, -24, (R, v) => { const b = buf(1.1); add(b, filt(hiss(R, 1, [[0, 0], [0.05, 0.7], [0.5, 0.4], [1, 0]], 3600, 0.8), 'lp', 6500, 0.6), 0, 0.3); for (let i = 0; i < 130; i++) add(b, blip(R.r(1300, 4200), 0.002, 0.5, 0.0005), R() ** 1.5, 0.7 * R()); return b }],
  whoosh: [4, -20, (R, v) => { const d = [0.5, 0.65, 0.4, 0.8][v]; return filt(hiss(R, d, t => Math.sin(Math.PI * Math.min(1, t / d)) ** 1.6, t => 380 + 1500 * Math.sin(Math.PI * Math.min(1, t / d)) ** 1.4, 1.1), 'lp', 4500, 0.6) }],
  flap: [4, -20, (R, v) => { const b = buf(0.5), n = [2, 3, 2, 1][v]; for (let i = 0; i < n; i++) add(b, filt(hiss(R, 0.1, [[0, 0], [0.025, 1], [0.1, 0]], 620 + 90 * v, 0.8), 'lp', 2400, 0.6), i * 0.12, 1 - i * 0.12); return b }],
  gurgle: [4, -16, (R, v) => { // hungry tummy: a wandering low growl with bubbles squeezing through
    const d = [0.9, 1, 0.8, 1.15][v], b = buf(d + 0.1), k = [1, 0.85, 1.2, 0.95][v]
    add(b, fart(R, { dur: d, f: [[0, 120 * k], [d * 0.2, 210 * k], [d * 0.4, 130 * k], [d * 0.6, 260 * k], [d * 0.8, 150 * k], [d, 330 * k]], p: [[0, 0], [0.06, 0.6], [d * 0.35, 0.9], [d * 0.45, 0.35], [d * 0.65, 1], [d * 0.9, 0.5], [d, 0]], jit: 0.14, shim: 0.5, flut: 0.6, flutRate: 14, oq: 0.6, hard: 0.2, air: 0.12, wob: 3, lp: 1500, body: [[300, 5, 1], [560, 6, 0.9], [980, 5, 0.35]], sweep: [[0, 0.8], [d * 0.3, 1.35], [d * 0.5, 0.85], [d * 0.75, 1.5], [d, 1]], drift: 0.2 }), 0, 0.75)
    let t = 0.04
    while (t < d - 0.08) { add(b, blip(R.r(190, 480) * k, R.r(0.014, 0.034), R.r(0.5, 1.8), 0.006), t, R.r(0.3, 0.9)); t += R.r(0.035, 0.13) }
    return filt(b, 'lp', 2600, 0.7)
  }],
  stretch: [5, -18, (R, v) => { // one pump: breath goes in, rubber complains
    const d = [0.42, 0.5, 0.38, 0.55, 0.46][v], a = 290 + 45 * v
    const b = fart(R, { dur: d, f: [[0, a * 0.7], [d * 0.5, a * 1.1], [d, a * 1.65]], p: [[0, 0], [0.05, 0.5], [d * 0.8, 1], [d, 0]], jit: 0.05, shim: 0.4, flut: 0.6, flutRate: [[0, 30], [d, 60]], oq: 0.5, hard: 0.6, air: 0.3, airF: 1900, wob: 1.5, lp: 3800, dry: 0.3, body: [[560, 4, 1], [1180, 5, 0.9], [2000, 4, 0.3]], sweep: [[0, 0.8], [d, 1.3]] })
    return add(b, hiss(R, d, [[0, 0], [d * 0.6, 1], [d, 0]], t => 600 + 1600 * t / d, 1.2), 0, 0.35)
  }],
  trumpet: [3, -16.5, (R, v) => {
    const l = [[[0, 0.11, 67], [0.14, 0.11, 67], [0.28, 0.11, 67], [0.42, 0.55, 72]], [[0, 0.16, 60], [0.2, 0.16, 64], [0.4, 0.16, 67], [0.6, 0.6, 72]], [[0, 0.22, 67], [0.27, 0.09, 64], [0.39, 0.09, 67], [0.51, 0.6, 72]]][v], b = buf(1.4)
    l.forEach(([t, d, m], i) => { add(b, brass(R, mtof(m), d), t, i === 3 ? 1 : 0.85); if (i === 3) add(b, brass(R, mtof(m - 8), d), t + 0.004, 0.5) })
    return filt(b, 'lp', 5000, 0.6)
  }],
  salute: [3, -17, (R, v) => { const b = modes(0.25, [[310 + 30 * v, 1, 0.022], [640 + 40 * v, 0.7, 0.014], [1180, 0.35, 0.008], [150, 0.7, 0.04]], 0.001); add(b, b.slice(), 0.11, 0.9); return add(b, hiss(R, 0.02, [[0, 1], [0.02, 0]], 1400, 1), 0.11, 0.3) }],
  crack: [4, -19, (R, v) => { const b = buf(0.22), n = 5 + 2 * v; for (let i = 0; i < n; i++) { const t = 0.16 * R() ** 1.7; add(b, modes(0.04, [[R.r(1100, 2600), 1, 0.004], [R.r(600, 1000), 0.7, 0.006]], 0.0004), t, R.r(0.3, 1)); add(b, hiss(R, 0.01, [[0, 1], [0.01, 0]], 2800, 1.2), t, 0.35 * R()) } return filt(b, 'lp', 6000, 0.6) }],
  hatch: [3, -18, (R, v) => { const b = buf(1.1); for (let i = 0; i < 15; i++) { const t = 0.34 * R(); add(b, modes(0.05, [[R.r(1000, 2400), 1, 0.005], [R.r(500, 900), 0.8, 0.008]], 0.0004), t, R.r(0.3, 1)) } add(b, popSnd(R, 420 + 70 * v), 0.36, 1); [79, 84, 88].forEach((m, i) => add(b, bellish(mtof(m + (v === 2 ? 3 : 0)), 0.55, 0.16), 0.42 + i * 0.07, 0.4)); return filt(b, 'lp', 6000, 0.6) }],
  confetti: [3, -16, (R, v) => { const b = buf(1.3); add(b, hiss(R, 0.1, [[0, 0], [0.001, 1], [0.02, 0.35], [0.1, 0]], 1000, 0.6), 0, 1.3); add(b, tone(0.12, [[0, 420], [0.12, 130]], t => ad(t, 0.001, 0.025)), 0, 1); for (let i = 0; i < 70; i++) add(b, hiss(R, 0.02, [[0, 0], [0.004, 1], [0.02, 0]], R.r(1800, 4200), 2), 0.08 + 1 * R() ** 1.4, 0.16 * R()); const s = chirpy(R, [[0, 0.22, 500, 1250 + 120 * v, 0.2]]); return filt(add(b, s, 0.02), 'lp', 6000, 0.6) }],
  kernel: [6, -19, (R, v) => { const b = popSnd(R, 380 + 75 * v, { rise: 0.7, tau: 0.011, low: 0.6, tick: 1, wet: 0 }); return add(b, hiss(R, 0.05, [[0, 1], [0.012, 0.3], [0.05, 0]], 1500 + 130 * v, 0.8), 0, 0.55) }],
  applause: [2, -19, (R, v) => {
    const b = buf(2.7), cl = []
    for (let i = 0; i < 8; i++) cl.push(filt(hiss(R, 0.035, [[0, 1], [0.008, 0.45], [0.035, 0]], R.r(950, 2100), R.r(1.2, 2.2)), 'lp', 5000, 0.6))
    for (let c = 0; c < 13; c++) { const r = R.r(0.13, 0.2); for (let t = R.r(0, 0.25); t < 2.35; t += r * R.r(0.85, 1.15)) add(b, cl[R.i(8)], t, 5 * R.r(0.4, 1) * Math.min(1, 0.4 + t * 3) * clamp((2.6 - t) / 0.9)) }
    for (let i = 0; i < 6; i++) { const p = R.r(520, 880), d = R.r(0.4, 0.75); add(b, voice(R, { dur: d, f: [[0, p], [d * 0.4, p * 1.45], [d, p * 1.15]], a: [[0, 0], [0.06, 1], [d * 0.7, 0.7], [d, 0]], br: 0.15, vow: [[0, 'y'], [0.15, i & 1 ? 'a' : 'E'], [d, i & 1 ? 'u' : 'e']], size: R.r(1.1, 1.3) }), 0.05 + R.r(0, 1.5), 0.7) }
    return b
  }],
  thunder: [3, -18, (R, v) => { // far-off, round and friendly
    const d = 2 + 0.3 * v, b = noise(R, d), w = noise(R, d); filt(w, 'lp', 7, 0.5)
    shape(b, [[0, 0], [0.08, 1], [0.3, 0.55], [0.6, 0.8], [1.2, 0.4], [d, 0]])
    for (let i = 0; i < b.length; i++) b[i] *= 0.6 + 14 * Math.abs(w[i])
    filt(b, 'lp', t => 620 - 160 * t, 0.7); filt(b, 'lp', 900, 0.6)
    return add(b, tone(0.6, [[0, 170], [0.6, 80]], t => ad(t, 0.02, 0.16)), 0.03, 0.4)
  }],
  slideup: [3, -20, (R, v) => slide(R, [[0, 380], [0.5 + 0.1 * v, 1250 + 100 * v], [0.6 + 0.1 * v, 1300 + 100 * v]], 0.6 + 0.1 * v)],
  slidedown: [3, -20, (R, v) => slide(R, [[0, 1250], [0.08, 1300], [0.65 + 0.1 * v, 340 - 20 * v]], 0.68 + 0.1 * v)],
  quack: [4, -18, (R, v) => { const two = v & 1, d = two ? 0.34 : 0.22, k = [1, 1.1, 0.9, 1.2][v]; return fart(R, { dur: d, f: two ? [[0, 330 * k], [0.05, 420 * k], [0.14, 300 * k], [0.18, 350 * k], [0.24, 440 * k], [d, 290 * k]] : [[0, 320 * k], [0.06, 430 * k], [d, 280 * k]], p: two ? [[0, 0], [0.01, 1], [0.1, 0.7], [0.14, 0], [0.18, 0], [0.19, 1], [d, 0]] : [[0, 0], [0.01, 1], [0.14, 0.8], [d, 0]], jit: 0.01, shim: 0.08, oq: 0.3, hard: 0.85, air: 0.25, flut: 0.1, wob: 0.2, dry: 0.15, lp: 5000, body: [[1100, 5, 1.2], [1750, 5, 0.9], [2900, 4, 0.3]], sweep: [[0, 0.8], [0.07, 1.2], [d, 0.85]] }) }],
  tweet: [6, -22, (R, v) => filt(chirpy(R, [
    [[0, 0.08, 1900, 2700], [0.12, 0.08, 2000, 2800], [0.24, 0.16, 2900, 2100]], [[0, 0.05, 2500, 3100], [0.08, 0.05, 2500, 3100], [0.16, 0.05, 2500, 3100], [0.24, 0.05, 2600, 3200]],
    [[0, 0.25, 1700, 2300], [0.3, 0.2, 2300, 1800]], [[0, 0.07, 2900, 2200], [0.1, 0.07, 2700, 2000], [0.2, 0.22, 1900, 2600]], [[0, 0.12, 2100, 2900], [0.16, 0.06, 2900, 2500]], [[0, 0.3, 1500, 2100, 0.9], [0.36, 0.08, 2200, 2800], [0.48, 0.08, 2200, 2800]]][v]), 'lp', 5500, 0.6)],
  snail: [4, -18, (R, v) => { const b = buf(0.6), k = [1, 1.15, 0.85, 1.3][v]; add(b, blip(200 * k, 0.07, 1.6, 0.02), 0, 1); add(b, blip(310 * k, 0.05, 1.1, 0.012), 0.11, 0.8); add(b, fart(R, { dur: 0.3, f: [[0, 90], [0.3, 140]], p: [[0, 0], [0.05, 0.6], [0.3, 0]], air: 0.3, wet: 0.5, hard: 0.2, lp: 1400 }), 0.02, 0.35); return filt(b, 'lp', 2800, 0.7) }],
  thud: [3, -17, (R, v) => { const b = tone(0.35, [[0, 300 - 20 * v], [0.03, 150], [0.35, 90]], t => ad(t, 0.002, 0.055), [[1, 1], [2, 0.45], [3.1, 0.2]]); add(b, filt(hiss(R, 0.09, [[0, 1], [0.02, 0.4], [0.09, 0]], 480, 0.8), 'lp', 1500, 0.6), 0, 0.9); return add(b, tone(0.2, [[0, 210], [0.2, 110]], t => ad(t, 0.002, 0.03), [[1, 1], [2, 0.4]]), 0.15, 0.35) }],
  sungiggle: [3, -18, (R, v) => { // warm and big, with a glow around it
    const b = buf(1.4), p = [360, 330, 390][v]
    for (let i = 0; i < 4 + (v & 1); i++) { const d = 0.15, k = p * (1 + [0.2, 0.32, 0.2, 0.1, 0][i]); add(b, voice(R, { dur: d, f: [[0, k * 0.92], [0.05, k * 1.1], [d, k * 0.85]], a: [[0, 0], [0.02, 0], [0.05, 1], [d, 0]], br: [[0, 0], [0.015, 0.3], [0.05, 0.1], [d, 0]], vow: [[0, 'o'], [0.07, 'a'], [d, 'o']], size: 0.85, tense: 0.4 }), 0.02 + i * 0.185, 1 - 0.12 * i); add(b, bellish(mtof([72, 76, 79, 84, 88][i]), 0.6, 0.25), 0.04 + i * 0.185, 0.03) }
    return b
  }],
  castle: [1, -16, (R, v) => {
    const b = buf(2.9); add(b, creak(R, 1.5, [[0, 18], [0.5, 42], [0.9, 30], [1.5, 75]]), 0, 0.6)
    const n = noise(R, 1.9); shape(n, [[0, 0], [0.4, 0.6], [0.9, 1], [1.9, 0]]); filt(n, 'lp', 480, 0.8)
    for (let i = 0; i < n.length; i++) n[i] *= 0.7 + 0.3 * Math.sin(TAU * 11 * i / SR + 3 * Math.sin(i / 5000)); add(b, n, 0.9, 1.7)
    for (let i = 0; i < 26; i++) add(b, modes(0.09, [[R.r(240, 700), 1, 0.014], [R.r(700, 1300), 0.4, 0.008]], 0.001), 1 + 1.2 * R(), 0.5 * R())
    return add(b, tone(0.5, [[0, 260], [0.04, 130], [0.5, 80]], t => ad(t, 0.003, 0.1), [[1, 1], [2, 0.5], [3, 0.25]]), 2.15, 1.5)
  }],
  snow: [2, -23, (R, v) => { const b = buf(2.2), sc = [84, 86, 88, 91, 93, 96, 98]; for (let i = 0; i < 26; i++) add(b, bellish(mtof(R.pick(sc)), 0.7, R.r(0.08, 0.25)), 1.5 * R(), R.r(0.1, 0.6)); add(b, hiss(R, 2, t => Math.sin(Math.PI * Math.min(1, t / 2)), t => 3000 + 900 * Math.sin(t * 4), 2), 0, 0.1); return filt(b, 'lp', 6000, 0.6) }],
  heart: [3, -19, (R, v) => { // mwah
    const b = buf(0.6), p = [420, 480, 380][v]
    add(b, voice(R, { dur: 0.16, f: [[0, p], [0.16, p * 1.15]], a: [[0, 0], [0.05, 0.6], [0.16, 0.3]], br: 0, vow: [[0, 'm'], [0.16, 'm']], nas: 900 }), 0, 0.8)
    add(b, tone(0.05, [[0, 900], [0.05, 2100]], t => ad(t, 0.002, 0.012), [[1, 1], [2, 0.2]]), 0.15, 0.3); add(b, hiss(R, 0.025, [[0, 1], [0.025, 0]], 2100, 1.5), 0.15, 0.35)
    return add(b, voice(R, { dur: 0.3, f: [[0, p * 1.25], [0.08, p * 1.35], [0.3, p * 0.85]], a: [[0, 0], [0.03, 1], [0.15, 0.6], [0.3, 0]], br: 0.15, vow: [[0, 'w'], [0.09, 'a'], [0.3, '@']], tense: 0.4 }), 0.165, 1)
  }],
  blanket: [4, -23, (R, v) => { const b = buf(0.6); add(b, filt(hiss(R, 0.32, [[0, 0], [0.07, 1], [0.32, 0]], 750 + 120 * v, 0.6), 'lp', 2600, 0.6), 0, 1); add(b, filt(hiss(R, 0.25, [[0, 0], [0.05, 1], [0.25, 0]], 1100, 0.6), 'lp', 2400, 0.6), 0.2 + 0.03 * v, 0.6); return b }],
  click: [2, -21, (R, v) => { const b = buf(0.14); add(b, modes(0.05, [[1500 + 200 * v, 1, 0.004], [720, 0.8, 0.007], [2700, 0.3, 0.002]], 0.0004)); add(b, modes(0.05, [[1100 + 100 * v, 1, 0.004], [520, 0.8, 0.008]], 0.0004), 0.055, 0.6); return b }],
  bell: [3, -20, (R, v) => { const f = [880, 1047, 784][v]; return modes(1.8, [[f * 0.5, 0.25, 0.7], [f, 1, 0.55], [f * 1.19, 0.16, 0.35], [f * 1.5, 0.22, 0.3], [f * 2.02, 0.35, 0.25], [f * 2.7, 0.1, 0.12], [f * 3.9, 0.06, 0.07]], 0.0015) }],
  magic: [3, -20.5, (R, v) => { const b = buf(1.5), sc = [60, 64, 67, 69, 72, 74, 76, 79, 81, 84, 86, 88, 91, 93]; sc.forEach((m, i) => add(b, bellish(mtof(m + [0, 3, -2][v] * 0 + (v === 2 ? 5 : 0)), 0.5, 0.15), 0.05 * i * (1 - 0.018 * i) + R.r(0, 0.008), 0.5 + 0.4 * i / 14)); add(b, hiss(R, 0.9, [[0, 0], [0.6, 1], [0.9, 0]], t => 700 + 3000 * t, 2.5), 0, 0.18); return filt(b, 'lp', 6500, 0.6) }],
  tap: [4, -23, (R, v) => modes(0.07, [[620 + 80 * v, 1, 0.008], [1350 + 130 * v, 0.3, 0.004]], 0.0012)],
  grow: [3, -19.5, (R, v) => { const b = buf(0.85), d = 0.6; let p = 0; const f = cv([[0, 170], [0.3, 330], [d, 760 + 80 * v]], true); for (let i = 0; i < d * SR; i++) { const t = i / SR, st = Math.floor(t * 18) / 18; p += lerp(f(t), f(st), 0.7) / SR; b[i] = (Math.sin(TAU * p) + 0.3 * Math.sin(TAU * 2 * p) + 0.15 * Math.sin(TAU * 3 * p)) * (0.35 + 0.65 * Math.abs(Math.cos(Math.PI * t * 18)) ** 0.5) * ad(t, 0.03, 9) * clamp((d - t) / 0.05) } add(b, bellish(mtof(84 + [0, 3, 7][v]), 0.3, 0.1), d - 0.02, 0.5); return add(b, hiss(R, d, [[0, 0], [0.3, 1], [d, 0]], t => 900 + 1500 * t, 1), 0, 0.12) }],
  boom: [3, -17, (R, v) => { const f = [130.8, 98, 110][v], b = modes(1.5, [[f, 1, 0.35], [f * 1.5, 0.7, 0.28], [f * 2, 0.5, 0.2], [f * 2.45, 0.3, 0.14], [f * 3, 0.2, 0.1], [f * 4.1, 0.1, 0.05]], 0.003); return add(b, filt(shape(noise(R, 0.05), [[0, 1], [0.05, 0]]), 'lp', 600, 0.7), 0, 0.7) }],
  tada: [3, -16, (R, v) => {
    const b = buf(1.7), C = [[[67, 60, 64], [72, 64, 67]], [[65, 69, 60], [72, 67, 64]], [[67, 71, 62], [76, 72, 67]]][v]
    C[0].forEach(m => add(b, brass(R, mtof(m), 0.12), 0, 0.5)); C[1].forEach(m => add(b, brass(R, mtof(m), 0.85), 0.17, 0.55)); [84, 88, 91, 96].forEach((m, i) => add(b, bellish(mtof(m), 0.9, 0.3), 0.2 + i * 0.06, 0.2))
    return filt(add(b, tone(0.3, [[0, 300], [0.02, 140], [0.3, 90]], t => ad(t, 0.002, 0.07), [[1, 1], [2, 0.4]]), 0.17, 0.5), 'lp', 5500, 0.6)
  }],
}

// Events on a loop wrap around the end, continuous noise is cross-folded: no seam either way
function wrapAdd(dst, src, t, g) { const o = Math.round(t * SR), n = dst.length; for (let i = 0; i < src.length; i++) dst[(o + i) % n] += src[i] * g }
const bed = (R, s, f) => { const x = noise(R, s + 0.6); f(x); return seam(x, s) }

const LOOPS = {
  rain: [6, -24, R => {
    const b = bed(R, 6, x => { filt(x, 'bp', 1500, 0.45); filt(x, 'lp', 3800, 0.6) })
    for (let i = 0; i < b.length; i++) b[i] *= 0.26
    for (let i = 0; i < 190; i++) wrapAdd(b, blip(R.r(700, 2600), R.r(0.002, 0.007), 0.7, 0.0008), 6 * R(), 0.34 * R() ** 2)
    return b
  }],
  crickets: [7, -29, R => {
    const b = buf(7)
    for (const [f, per, n, g, o] of [[2900, 1.75, 4, 1, 0.2], [3350, 1.4, 3, 0.6, 0.9], [2550, 2.3333, 5, 0.45, 1.3]]) for (let k = 0; k * per < 6.99; k++) {
      const t0 = o + k * per + R.r(0, 0.06)
      for (let j = 0; j < n; j++) wrapAdd(b, tone(0.045, f * R.r(0.995, 1.005), t => Math.sin(Math.PI * t / 0.045) ** 1.5 * (0.75 + 0.25 * Math.sin(TAU * 90 * t))), t0 + j * 0.062, g * (0.6 + 0.4 * j / n))
    }
    const n = bed(R, 7, x => { filt(x, 'bp', 600, 0.5); filt(x, 'lp', 1500, 0.6) }); for (let i = 0; i < b.length; i++) b[i] = b[i] * 0.5 + n[i] * 0.05
    return b
  }],
  wind: [8, -25, R => {
    const n = 8 * SR, a = bed(R, 8, x => filt(x, 'bp', t => 420 + 190 * Math.sin(TAU * t / 8) + 110 * Math.sin(TAU * t / 8 * 3 + 1), 1.8)), c = bed(R, 8, x => filt(x, 'bp', t => 900 + 260 * Math.sin(TAU * t / 8 * 2 + 2), 2.2))
    const b = new Float64Array(n)
    for (let i = 0; i < n; i++) { const t = i / SR; b[i] = a[i] * (0.65 + 0.35 * Math.sin(TAU * t / 8 - 0.5)) + c[i] * 0.3 * (0.5 + 0.5 * Math.sin(TAU * t / 8 * 2 + 1)) }
    return b
  }],
  bathroom: [8, -27, R => {
    const b = bed(R, 8, x => { filt(x, 'lp', 500, 0.6) }); for (let i = 0; i < b.length; i++) b[i] *= 0.02
    for (const [t, f] of [[0.5, 700], [2.35, 940], [2.6, 1250], [4.4, 640], [6.1, 820], [7.2, 1100]]) for (const [dt, g] of [[0, 1], [0.09, 0.22], [0.17, 0.14], [0.26, 0.08]]) wrapAdd(b, blip(f, 0.018, 1.2, 0.0015), t + dt, g)
    return b
  }],
}

const DULL = new Set(['wind', 'bathroom', 'thunder', 'boom']) // nothing above a few kHz in these
const BRIGHT = new Set(['sparkle', 'twinkle', 'snow', 'fizz', 'tweet', 'magic', 'click', 'crack'])
export function effects(emit) {
  for (const [name, [n, db, make]] of Object.entries(S)) for (let v = 0; v < n; v++) emit(name, R => finish(make(R, v), { db }), { rate: BRIGHT.has(name) ? 32000 : DULL.has(name) ? 16000 : 24000 })
  for (const [name, [s, db, make]] of Object.entries(LOOPS)) emit(name, R => finish(make(R), { db, loop: true }), { loop: 1, rate: DULL.has(name) ? 16000 : 24000 })
}
