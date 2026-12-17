// Toy-band instruments, each baked at several roots and shifted a little at run time, plus soft drums.
import { SR, TAU, buf, add, noise, shape, filt, modes, tone, ad, finish, mtof, lerp, SVF } from './dsp.mjs'

// Ukulele-ish Karplus-Strong string into a small wooden box
function pluck(R, m) {
  const f = mtof(m), s = 1.5, b = buf(s), P = SR / f, n = Math.floor(P - 0.5), fr = P - 0.5 - n, d = new Float64Array(n)
  const c = (1 - fr) / (1 + fr)
  for (let i = 0; i < n; i++) d[i] = R() * 2 - 1
  for (let k = 0; k < 3; k++) for (let i = 1; i < n; i++) d[i] = d[i] * 0.45 + d[i - 1] * 0.55 // felt thumb
  const pk = Math.floor(n * 0.28), e = d.map((v, i) => v - d[(i + pk) % n])
  let j = 0, last = 0, ax = 0, ay = 0
  const g = Math.exp(-1 / (f * lerp(0.62, 0.34, (m - 48) / 36)))
  for (let i = 0; i < b.length; i++) {
    const x = e[j], l = 0.5 * (x + last); last = x
    const y = c * l + ax - c * ay; ax = l; ay = y
    e[j] = y * g; if (++j === n) j = 0
    b[i] = x
  }
  const a = filt(b.slice(), 'bp', 420, 2), a2 = filt(b.slice(), 'bp', 980, 2.5)
  for (let i = 0; i < b.length; i++) b[i] = b[i] * 0.8 + a[i] * 0.55 + a2[i] * 0.3
  return filt(b, 'lp', 4200, 0.6)
}

const marimba = (R, m) => {
  const f = mtof(m), k = lerp(1.25, 0.55, (m - 45) / 40)
  const b = modes(1.1, [[f, 1, 0.3 * k], [f * 3.98, 0.22, 0.075 * k], [f * 9.1, 0.07, 0.028 * k]], 0.0015)
  return add(b, filt(shape(noise(R, 0.02), [[0, 1], [0.02, 0]]), 'bp', 700, 1), 0, 0.22)
}
const musicbox = (R, m) => {
  const f = mtof(m), k = lerp(1.2, 0.6, (m - 60) / 36)
  return modes(1.9, [[f, 1, 0.55 * k], [f * 1.0025, 0.35, 0.6 * k], [f * 2.003, 0.2, 0.3 * k], [f * 3.01, 0.06, 0.18 * k], [f * 5.42, 0.11, 0.07], [f * 8.9, 0.03, 0.03]], 0.0012)
}
const kalimba = (R, m) => {
  const f = mtof(m), k = lerp(1.2, 0.6, (m - 55) / 30)
  const b = modes(1.4, [[f, 1, 0.38 * k], [f * 1.004, 0.25, 0.42 * k], [f * 2, 0.16, 0.2 * k], [f * 2.9, 0.1, 0.06], [f * 5.3, 0.12, 0.035]], 0.002)
  add(b, filt(shape(noise(R, 0.03), [[0, 1], [0.03, 0]]), 'bp', 480, 1.4), 0, 0.3)
  return add(b, modes(0.1, [[310, 0.22, 0.016]], 0.001))
}
const bass = (R, m) => { // soft upright: enough 2nd-5th harmonic to be heard on a tablet
  const f = mtof(m), b = modes(1.2, [[f, 1, 0.4], [f * 2, 0.75, 0.3], [f * 3, 0.45, 0.2], [f * 4, 0.28, 0.14], [f * 5, 0.16, 0.1], [f * 6, 0.1, 0.07]], 0.006)
  return filt(add(b, filt(shape(noise(R, 0.025), [[0, 1], [0.025, 0]]), 'bp', 500, 1), 0, 0.18), 'lp', 1500, 0.6)
}
const harp = (R, m) => {
  const f = mtof(m), k = lerp(1.35, 0.5, (m - 43) / 45), l = []
  for (let n = 1; n < 12; n++) l.push([f * n * Math.sqrt(1 + 0.0001 * n * n), Math.abs(Math.sin(n * 1.1)) / n ** 1.5, 0.75 * k / n ** 0.75])
  return filt(modes(2, l, 0.003), 'lp', 4500, 0.6)
}
// breathy little ocarina
const ocarina = (R, m) => {
  const f = mtof(m), s = 1.7, b = buf(s), bp = new SVF(f * 1.5, 1.2)
  let p = 0
  for (let i = 0; i < b.length; i++) {
    const t = i / SR, vib = 0.16 * Math.sin(TAU * 5.1 * t) * Math.min(1, Math.max(0, (t - 0.25) / 0.4))
    p += f * 2 ** ((vib - 0.4 * Math.exp(-t / 0.03)) / 12) / SR
    const e = ad(t, 0.05, 99) * (t > 1.1 ? Math.max(0, 1 - (t - 1.1) / 0.6) ** 1.5 : 1)
    b[i] = e * (Math.sin(TAU * p) + 0.1 * Math.sin(TAU * 2 * p) + 0.07 * Math.sin(TAU * 3 * p) + bp.bp(R() * 2 - 1) * (0.1 + 0.25 * Math.exp(-t / 0.04)))
  }
  return b
}
// pad: every partial fits the loop a whole number of times, so it is seamless by construction
export const PAD = 3
function pad(R, m) {
  const f = mtof(m), b = buf(PAD), l = []
  for (let n = 1; n <= 7; n++) for (const c of [-5, -1.5, 2, 6]) {
    const fr = Math.round(f * n * 2 ** (c / 1200) * PAD) / PAD
    if (fr < 5000) l.push([fr, 1 / n ** 1.9 * R.r(0.7, 1), R() * TAU])
  }
  for (const [fr, g, ph] of l) { const w = TAU * fr / SR; for (let i = 0; i < b.length; i++) b[i] += g * Math.sin(w * i + ph) }
  return b
}

export function instruments(emit) {
  const set = (name, make, roots, db, rate) => { for (const m of roots) emit('note.' + name, R => finish(make(R, m), { db, hp: name === 'bass' ? 30 : 45, fout: 0.25 }), { m, rate }) }
  set('pluck', pluck, [48, 53, 58, 63, 68, 73, 78, 83], -20, 24000)
  set('marimba', marimba, [45, 51, 57, 63, 69, 75, 81], -20, 24000)
  set('musicbox', musicbox, [60, 66, 72, 78, 84, 90], -21, 24000)
  set('kalimba', kalimba, [55, 61, 67, 73, 79, 85], -20, 24000)
  set('bass', bass, [31, 36, 41, 46, 51], -21, 16000)
  set('harp', harp, [43, 49, 55, 61, 67, 73, 79, 85], -20.5, 24000)
  set('ocarina', ocarina, [60, 65, 70, 75, 80], -21, 24000)
  for (const m of [48, 55, 62, 69]) emit('note.pad', R => finish(pad(R, m), { db: -22, loop: true }), { m, rate: 16000, loop: 1 })
}

export function drums(emit) {
  const E = (n, k, db, f) => { for (let v = 0; v < k; v++) emit(n, R => finish(f(R, v), { db, fout: 0.02 })) }
  E('kick', 2, -19, (R, v) => { // the knock at 200-400 Hz is what the tablet speaker can play
    const b = tone(0.28, [[0, 330], [0.018, 150], [0.07, 78], [0.28, 58]], t => ad(t, 0.002, 0.075), [[1, 1], [2, 0.35], [3, 0.12]])
    return add(b, filt(shape(noise(R, 0.02), [[0, 1], [0.02, 0]]), 'bp', 420 + 60 * v, 1), 0, 0.5)
  })
  E('snare', 3, -22, (R, v) => { // brush
    const b = filt(shape(noise(R, 0.2), [[0, 0], [0.008, 1], [0.05, 0.4], [0.2, 0]]), 'bp', 2100 + 200 * v, 0.6)
    return add(b, modes(0.12, [[235, 0.5, 0.03], [390, 0.25, 0.02]], 0.001))
  })
  E('hat', 3, -28, (R, v) => filt(filt(shape(noise(R, 0.07), [[0, 0], [0.002, 1], [0.02, 0.3], [0.07, 0]]), 'hp', 4200, 0.7), 'lp', 8500 - 600 * v, 0.6))
  E('shaker', 4, -27, (R, v) => filt(shape(noise(R, 0.11), [[0, 0], [0.03 + v * 0.004, 1], [0.05, 0.5], [0.11, 0]]), 'bp', 4600 + 250 * v, 0.9))
  E('clap', 3, -21, (R, v) => {
    const b = buf(0.22)
    for (const t of [0, 0.011 + v * 0.002, 0.023]) add(b, filt(shape(noise(R, 0.12), t > 0.02 ? [[0, 1], [0.02, 0.4], [0.12, 0]] : [[0, 1], [0.012, 0]]), 'bp', 1250 + 120 * v, 1.3), t, 0.8)
    return filt(b, 'lp', 5000, 0.6)
  })
  E('tom', 3, -20, (R, v) => tone(0.4, [[0, [260, 210, 170][v]], [0.05, [200, 160, 125][v]], [0.4, [185, 150, 115][v]]], t => ad(t, 0.002, 0.1), [[1, 1], [1.6, 0.3], [2.3, 0.15]]))
}
