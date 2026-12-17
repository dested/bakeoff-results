// Cartoon unicorn: a glottal pulse through moving vowel shapes, sized for a very small head. Wordless.
import { SR, TAU, cv, SVF, filt, add, buf, lerp, clamp, noise, shape, blip, finish, ad } from './dsp.mjs'

const V = { // formants F1..F4
  a: [980, 1560, 3000, 4300], A: [820, 1450, 2950, 4200], '@': [650, 1600, 2950, 4200], e: [600, 2350, 3200, 4400], E: [780, 2150, 3100, 4400],
  i: [390, 2850, 3600, 4700], o: [620, 1060, 2900, 4100], u: [430, 980, 2800, 4000], y: [340, 2900, 3700, 4700], m: [330, 1250, 2500, 3600], n: [360, 1750, 2700, 3700], w: [360, 760, 2600, 3900],
}

/* dur; f pitch curve; a loudness curve; br breath curve; vow [[t, vowel], ...]; vib [Hz, semitones, from]; trem [Hz, depth, from]; tense 0..1; nas lowpass curve */
export function voice(R, o) {
  const { dur, jit = 0.006, shim = 0.05, tense = 0.5, vib, trem, lp = 6500 } = o
  const N = Math.ceil((dur + 0.06) * SR), y = new Float64Array(N)
  const f = cv(o.f, true), a = cv(o.a), br = cv(o.br ?? 0.12), nas = o.nas && cv(o.nas, true)
  const F = [0, 1, 2, 3].map(k => cv(o.vow.map(([t, v]) => [t, V[v][k] * (o.size || 1)]), true))
  const BW = [125, 150, 210, 300], st = [0, 1, 2, 3].map(() => ({ A: 0, B: 0, C: 0, y1: 0, y2: 0 }))
  const asp = new SVF(2200, 0.5), tilt = new SVF(lerp(3200, 9000, tense), 0.6), nl = new SVF(5000, 0.7)
  let pe = 0, ph = 0, per = 1, amp = 1, w = 0, oq = lerp(0.68, 0.48, tense)
  for (let i = 0; i < N; i++) {
    const t = i / SR
    if ((i & 31) === 0) {
      for (let k = 0; k < 4; k++) {
        const s = st[k], fr = F[k](t), bw = BW[k] * 1.25, r = Math.exp(-Math.PI * bw / SR)
        s.C = -r * r; s.B = 2 * r * Math.cos(TAU * fr / SR); s.A = 1 - s.B - s.C
      }
      if (nas) nl.set(nas(t), 0.7)
    }
    let st2 = 0
    if (vib) st2 = vib[1] * Math.sin(TAU * vib[0] * t) * clamp((t - (vib[2] || 0)) / 0.12 + 0.2)
    ph += f(t) * 2 ** (st2 / 12) * per / SR
    if (ph >= 1) { ph -= 1; per = 1 + jit * R.g(); amp = 1 + shim * R.g(); w = w * 0.9 + 0.1 * R.g() }
    const x = ph / oq
    const g = x < 1 ? Math.exp(2 * x) * Math.sin(1.25 * Math.PI * x) * 0.19 : -0.98 * Math.exp(-(ph - oq) * 22)
    let A = a(t)
    if (trem) A *= 1 - trem[1] * (0.5 + 0.5 * Math.sin(TAU * trem[0] * t)) * clamp((t - (trem[2] || 0)) / 0.1)
    const n = asp.hp(R() * 2 - 1) * br(t) * (0.45 + 0.55 * (x < 1 ? Math.sin(Math.PI * x) : 0))
    const e = tilt.lp(g * A * amp)
    let v = e + (e - pe) * 2.2 + n * 1.5 // lips radiate the top end
    pe = e
    for (let k = 0; k < 4; k++) { const s = st[k], r = s.A * v + s.B * s.y1 + s.C * s.y2; s.y2 = s.y1; s.y1 = r; v = r }
    y[i] = nas ? nl.lp(v) : v
  }
  return filt(y, 'lp', lp, 0.6)
}

const hiss = (R, d, env, f, q = 1) => filt(shape(noise(R, d), env), 'bp', f, q)
const puff = (d, a = 0.02, r = 0.05, s = 1) => [[0, 0], [a, s], [Math.max(a + 0.005, d - r), s * 0.8], [d, 0]]

// Ha-ha engine: list of [start, length, pitch, strength]
function haha(R, l, v1, v2, o = {}) {
  const end = l[l.length - 1], dur = end[0] + end[1] + 0.05, f = [], a = [], br = [], vow = []
  for (const [t, d, p, g] of l) {
    f.push([t, p * 0.92], [t + d * 0.35, p * 1.1], [t + d, p * 0.82])
    a.push([t, 0], [t + 0.028, 0], [t + 0.045, g], [t + d * 0.7, g * 0.7], [t + d, 0])
    br.push([t, 0.0], [t + 0.012, 0.34 * g], [t + 0.04, 0.2 * g], [t + d * 0.7, 0.07], [t + d, 0.02])
    vow.push([t, v1], [t + d * 0.5, v2], [t + d, v1])
  }
  return voice(R, { dur, f, a, br, vow, tense: 0.5, ...o })
}

function crunch(R, d, n, f = 1900) {
  const b = buf(d)
  for (let i = 0; i < n; i++) { const t = d * 0.75 * R() ** 1.3; add(b, hiss(R, 0.02, [[0, 1], [0.004, 0.5], [0.02, 0]], f * R.r(0.6, 1.5), 2), t, R.r(0.3, 1)) }
  return b
}

const L = {
  giggle: [7, -17.5, (R, v) => {
    const n = [4, 5, 6, 3, 5, 7, 4][v], base = [610, 560, 680, 540, 640, 700, 500][v], l = []
    let t = 0.01
    for (let i = 0; i < n; i++) {
      const x = i / n, d = R.r(0.085, 0.11), up = [1 - 0.28 * x, 1 - 0.2 * x, 1 - 0.3 * x, 1 + 0.15 * x, i & 1 ? 1.12 - 0.2 * x : 0.95 - 0.2 * x, 1 - 0.35 * x, 1 - 0.1 * x][v]
      l.push([t, d, base * up * R.r(0.97, 1.03), (1 - 0.5 * x) * (i === 0 ? 0.8 : 1)]); t += d + R.r(0.025, 0.045)
    }
    const b = haha(R, l, v % 3 === 1 ? 'e' : 'i', v % 3 === 1 ? 'E' : 'e')
    if (v === 2 || v === 5) { const o = buf(b.length / SR + 0.28); add(o, b); add(o, voice(R, { dur: 0.16, f: [[0, 620], [0.16, 940]], a: 0, br: [[0, 0], [0.08, 0.4], [0.16, 0]], vow: [[0, 'e'], [0.16, 'i']] }), b.length / SR + 0.03, 1); return o } // breath back in
    return b
  }],
  laugh: [4, -16, (R, v) => {
    const n = [6, 7, 5, 8][v], base = [430, 390, 460, 420][v], l = []
    let t = 0.01
    for (let i = 0; i < n; i++) { const x = i / n, d = R.r(0.12, 0.15) * (i === 0 ? 1.35 : 1); l.push([t, d, base * (v === 2 ? 1 - 0.1 * x : 1.12 - 0.32 * x) * R.r(0.96, 1.04), 1 - 0.45 * x]); t += d + R.r(0.03, 0.055) }
    return haha(R, l, 'A', v === 3 ? 'o' : 'a', { tense: 0.65 })
  }],
  gasp: [3, -18, (R, v) => {
    const d = [0.32, 0.42, 0.26][v], b = voice(R, { dur: d, f: [[0, 520], [d * 0.6, 900], [d, 980]], a: [[0, 0], [d * 0.45, 0.12], [d * 0.8, 0.22], [d, 0]], br: [[0, 0], [0.05, 0.55], [d * 0.75, 1], [d * 0.92, 0.3], [d, 0]], vow: [[0, 'o'], [d * 0.5, 'A'], [d, 'a']], tense: 0.3 })
    return b
  }],
  ooh: [4, -18, (R, v) => {
    const d = [0.6, 0.75, 0.5, 0.85][v], f = [[[0, 400], [0.22, 600], [d, 430]], [[0, 380], [0.2, 420], [0.45, 660], [d, 560]], [[0, 620], [d, 400]], [[0, 400], [0.3, 520], [0.5, 440], [d, 640]]][v]
    return voice(R, { dur: d, f, a: puff(d, 0.06, 0.18), br: 0.1, vow: [[0, 'w'], [0.08, 'u'], [d * 0.6, 'u'], [d, 'w']], vib: [5.5, 0.25, 0.25], tense: 0.35 })
  }],
  huh: [4, -17.5, (R, v) => {
    const d = [0.34, 0.42, 0.28, 0.5][v], p = [420, 380, 460, 400][v]
    return voice(R, { dur: d, f: [[0, p], [d * 0.45, p * 0.95], [d, p * [1.6, 1.75, 1.5, 1.9][v]]], a: [[0, 0], [0.045, 0], [0.07, 1], [d * 0.8, 0.8], [d, 0]], br: [[0, 0], [0.015, 0.35], [0.06, 0.15], [d, 0.05]], vow: [[0, '@'], [d * 0.5, 'A'], [d, v & 1 ? 'n' : '@']], tense: 0.45 })
  }],
  yum: [3, -17, (R, v) => {
    const m = [0.0, 0.32, 0.18][v], d = m + 0.6, p = [470, 440, 520][v]
    return voice(R, { dur: d, f: m ? [[0, p * 0.9], [m * 0.5, p * 1.15], [m, p * 0.95], [m + 0.18, p * 1.35], [d, p * 0.8]] : [[0, p * 0.95], [0.18, p * 1.35], [d, p * 0.78]], a: [[0, 0], [0.04, 0.7], [m + 0.05, 0.7], [m + 0.16, 1], [m + 0.28, 0.8], [d - 0.12, 0.6], [d, 0]], br: 0.05,
      vow: m ? [[0, 'm'], [m - 0.04, 'm'], [m + 0.04, 'y'], [m + 0.16, 'A'], [m + 0.26, 'm'], [d, 'm']] : [[0, 'y'], [0.05, 'y'], [0.16, 'A'], [0.27, 'm'], [d, 'm']],
      nas: m ? [[0, 900], [m - 0.02, 900], [m + 0.05, 5500], [m + 0.2, 5500], [m + 0.28, 900], [d, 800]] : [[0, 5500], [0.2, 5500], [0.28, 900], [d, 800]], tense: 0.5 })
  }],
  munch: [3, -17.5, (R, v) => {
    const b = buf(0.95), p = [340, 380, 310][v]
    for (let i = 0; i < 3; i++) {
      const t = 0.01 + i * [0.27, 0.23, 0.29][v] + R.r(0, 0.015), k = R.r(0.94, 1.06) * (1 - i * 0.05)
      add(b, crunch(R, 0.11, 13 - i * 3, 2100 - i * 250), t, 0.75 - i * 0.12)
      add(b, voice(R, { dur: 0.19, f: [[0, p * k], [0.08, p * 1.2 * k], [0.19, p * 0.85 * k]], a: [[0, 0], [0.03, 0.7], [0.09, 1], [0.15, 0.6], [0.19, 0]], br: 0.04, vow: [[0, 'n'], [0.04, 'n'], [0.1, 'o'], [0.15, 'm'], [0.19, 'm']], nas: [[0, 1000], [0.04, 1200], [0.09, 4500], [0.15, 1000]], tense: 0.5 }), t + 0.035, 0.9)
    }
    return b
  }],
  gulp: [3, -17, (R, v) => {
    const b = buf(0.5), k = [1, 1.18, 0.88][v]
    add(b, hiss(R, 0.03, [[0, 0], [0.004, 1], [0.03, 0]], 900 * k, 2), 0, 0.5)
    let p = 0
    const f = cv([[0, 520 * k], [0.07, 190 * k], [0.12, 210 * k], [0.2, 620 * k]], true), e = cv([[0, 0], [0.01, 0.8], [0.07, 1], [0.1, 0.25], [0.13, 0.9], [0.17, 0.7], [0.23, 0]])
    for (let i = 0; i < 0.24 * SR; i++) { const t = i / SR; p += f(t) / SR; b[i + 320] += (Math.sin(TAU * p) + 0.3 * Math.sin(TAU * 2 * p)) * e(t) }
    add(b, blip(700 * k, 0.012, 1), 0.25, 0.35)
    return b
  }],
  yawn: [2, -18.5, (R, v) => {
    const d = [1.7, 1.45][v]
    return voice(R, { dur: d, f: [[0, 360], [d * 0.3, 560], [d * 0.45, 590], [d * 0.8, 330], [d, 260]], a: [[0, 0], [0.2, 0.35], [d * 0.4, 1], [d * 0.7, 0.7], [d, 0]], br: [[0, 0.05], [0.15, 0.45], [d * 0.35, 0.22], [d * 0.8, 0.25], [d, 0]], vow: [[0, '@'], [d * 0.3, 'a'], [d * 0.55, 'a'], [d * 0.75, 'o'], [d, 'w']], vib: [5, 0.2, 0.5], tense: 0.35 })
  }],
  snore: [3, -19, (R, v) => {
    const di = [0.95, 1.05, 0.85][v], b = buf(di + 1.45), r0 = [34, 29, 38][v]
    // in: a soft rattle. The flap is slow enough to count
    const s = buf(di)
    let t = 0.02
    while (t < di - 0.03) {
      const x = t / di, A = Math.sin(Math.PI * x) ** 0.7 * R.r(0.65, 1)
      const n = hiss(R, 0.03, [[0, 0], [0.003, 1], [0.012, 0.35], [0.03, 0]], R.r(500, 720) + 500 * x, 1.6)
      add(s, n, t, A); add(s, blip(R.r(210, 250) + 70 * x, 0.009, 0.2, 0.002), t, A * 0.5)
      t += R.r(0.9, 1.1) / (r0 + 14 * x)
    }
    add(b, s, 0, 0.9)
    // out: a tiny whistling sigh
    const o = di + 0.22, d = 1.1
    add(b, hiss(R, d, [[0, 0], [0.12, 0.7], [0.6, 0.5], [d, 0]], x => 1500 - 500 * x, 1.4), o, 0.16)
    add(b, voice(R, { dur: d, f: [[0, 760], [0.25, 880], [d, 520]], a: [[0, 0], [0.18, 0.16], [0.7, 0.12], [d, 0]], br: [[0, 0], [0.15, 0.3], [0.7, 0.2], [d, 0]], vow: [[0, 'w'], [d, 'u']], tense: 0.1, vib: [6, 0.3, 0.1] }), o, 0.8)
    return b
  }],
  whinny: [3, -17.5, (R, v) => {
    const d = [1.0, 1.2, 0.8][v], top = [980, 880, 1080][v]
    return voice(R, { dur: d, f: [[0, top * 0.6], [0.1, top], [d * 0.4, top * 0.88], [d, top * 0.42]], a: [[0, 0], [0.04, 0.9], [d * 0.6, 0.9], [d, 0]], br: [[0, 0.2], [d * 0.7, 0.14], [d, 0.3]], vow: [[0, 'i'], [0.12, 'E'], [d * 0.6, 'e'], [d, '@']], vib: [[12, 11, 13][v], 2.1, 0.08], trem: [[12, 11, 13][v], 0.75, 0.1], tense: 0.6, lp: 5500 })
  }],
  sneeze: [3, -16.5, (R, v) => {
    const b = buf(1.35), k = [1, 1.15, 0.92][v]
    let t = 0.01
    for (let i = 0; i < (v === 1 ? 1 : 2); i++) { const d = 0.2 + i * 0.06; add(b, voice(R, { dur: d, f: [[0, 480 * k], [d, (640 + 90 * i) * k]], a: [[0, 0], [0.05, 0.4], [d, 0]], br: [[0, 0], [0.1, 0.65], [d, 0]], vow: [[0, '@'], [d, 'a']], tense: 0.3 }), t, 0.7); t += d + 0.11 }
    add(b, filt(filt(hiss(R, 0.16, [[0, 0], [0.006, 1], [0.05, 0.7], [0.16, 0]], x => 3000 - 5000 * x, 0.9), 'lp', 5200, 0.6), 'lp', 5200, 0.6), t, 1.1)
    add(b, voice(R, { dur: 0.42, f: [[0, 900 * k], [0.08, 760 * k], [0.42, 380 * k]], a: [[0, 0], [0.03, 0], [0.06, 1.2], [0.2, 0.7], [0.42, 0]], br: [[0, 0.4], [0.1, 0.2], [0.42, 0.1]], vow: [[0, 'y'], [0.1, 'u'], [0.42, 'u']], tense: 0.6 }), t + 0.03, 1.1)
    return b
  }],
  shiver: [3, -18, (R, v) => {
    const d = [0.95, 0.8, 1.1][v]
    return voice(R, { dur: d, f: [[0, 400], [0.2, 480], [d * 0.6, 430], [d, 330]], a: puff(d, 0.04, 0.2), br: 0.18, vow: [[0, 'm'], [0.06, 'w'], [0.2, '@'], [d, 'w']], vib: [9, 0.7, 0], trem: [[25, 23, 27][v], 0.92, 0], tense: 0.5 })
  }],
  sigh: [3, -19, (R, v) => {
    const d = [0.75, 0.9, 0.6][v]
    return voice(R, { dur: d, f: [[0, 560], [0.1, 600], [d, 280]], a: [[0, 0], [0.06, 0], [0.14, 0.4], [d * 0.6, 0.2], [d, 0]], br: [[0, 0], [0.04, 0.8], [0.2, 0.45], [d, 0]], vow: [[0, 'i'], [0.15, 'i'], [d * 0.6, 'u'], [d, 'w']], tense: 0.2 })
  }],
  strain: [4, -17.5, (R, v) => {
    const d = [1.0, 1.15, 0.9, 1.3][v], p = [340, 300, 380, 320][v]
    return voice(R, { dur: d, f: [[0, p], [0.15, p * 1.12], [d * 0.6, p * 1.35], [d * 0.92, p * 1.95], [d, p * 1.8]], a: [[0, 0], [0.05, 0.6], [d * 0.7, 0.9], [d * 0.95, 1], [d, 0]], br: 0.06, vow: [[0, 'n'], [d * 0.5, 'n'], [d, 'i']], nas: [[0, 1300], [d, 2600]], vib: [8.5, 0.55, 0.2], trem: [17, 0.4, 0.25], jit: 0.03, shim: 0.2, tense: 0.85 })
  }],
  yay: [4, -16.5, (R, v) => {
    const d = [0.65, 0.8, 0.55, 0.9][v], p = [520, 480, 600, 540][v]
    return voice(R, { dur: d, f: [[0, p], [0.14, p * 1.5], [d * 0.5, p * [1.35, 1.5, 1.3, 1.25][v]], [d * 0.75, p * [1.2, 1.6, 1.1, 1.5][v]], [d, p]], a: puff(d, 0.035, 0.18), br: 0.1, vow: [[0, 'y'], [0.05, 'y'], [0.17, 'E'], [d * 0.6, 'e'], [d, 'i']], vib: [6, 0.35, 0.25], tense: 0.6 })
  }],
  hum: [3, -20.5, (R, v) => {
    const n = [[392, 440, 523], [523, 440, 392], [330, 392, 440, 392]][v], f = [], a = [], st = 0.27
    n.forEach((x, i) => { f.push([i * st + (i ? 0.02 : 0), x], [(i + 1) * st - 0.03, x]); a.push([i * st, i ? 0.35 : 0], [i * st + 0.06, 1], [(i + 1) * st - 0.04, 0.75]) })
    const d = n.length * st + 0.15; a.push([d, 0])
    return voice(R, { dur: d, f, a, br: 0.03, vow: [[0, 'm'], [d, 'm']], nas: 1100, vib: [5.5, 0.2, 0.2], tense: 0.4 })
  }],
  oops: [3, -17.5, (R, v) => {
    const b = buf(0.62), p = [600, 540, 660][v]
    add(b, voice(R, { dur: 0.17, f: [[0, p * 0.85], [0.06, p * 1.1], [0.17, p * 0.9]], a: puff(0.17, 0.02, 0.025), br: 0.08, vow: [[0, 'u'], [0.12, 'u'], [0.17, 'w']], tense: 0.55 }), 0, 1)
    if (v === 1) add(b, voice(R, { dur: 0.24, f: [[0, p * 0.85], [0.24, p * 0.62]], a: puff(0.24, 0.02, 0.1), br: 0.1, vow: [[0, 'm'], [0.05, 'o'], [0.24, 'u']], tense: 0.5 }), 0.24, 0.9)
    else { add(b, blip(700, 0.01, 0.8), 0.2, 0.35); add(b, hiss(R, 0.17, [[0, 0], [0.03, 1], [0.17, 0]], 4300, 1.6), 0.235, 0.14) }
    return b
  }],
}

export function voices(emit) {
  for (const [name, [n, db, make]] of Object.entries(L)) for (let v = 0; v < n; v++) emit(name, R => finish(make(R, v), { db, hp: 110 }))
}
