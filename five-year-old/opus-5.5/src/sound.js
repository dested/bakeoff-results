// All sound at run time: samples baked by audio/bake.mjs, a small mixer, and a little band that
// makes up its music as it goes. No call in here may ever throw into the game.

const LOOK = 0.24          // seconds of music scheduled ahead
const MAX_FX = 40, MAX_BAND = 34
const clamp = (x, a, b) => x < a ? a : x > b ? b : x
const CHORDS = {           // bass note, then a small ukulele-sized voicing; every one sits under C D E G A
  C: [36, 60, 64, 67, 72], C6: [36, 60, 64, 69, 72], Am: [45, 60, 64, 69, 72], Am7: [45, 60, 64, 67, 69], F: [41, 60, 65, 69, 72], F9: [41, 57, 60, 64, 67],
  G: [43, 59, 62, 67, 71], G6: [43, 59, 62, 64, 69], Gs: [43, 60, 62, 67, 74], Dm: [38, 57, 62, 65, 69], Dm7: [38, 60, 62, 65, 69], Em: [40, 59, 64, 67, 71], CE: [40, 60, 64, 67, 72],
}
// The tune. Three sighing steps down, a curl back up, and room at the end for a toot.
const THEME = [[0, 76, 1], [1, 79, .5], [1.5, 76, .5], [2, 72, 1], [3, 69, 1], [4, 67, 1.5], [5.5, 69, .5], [6, 72, 2], [8, 76, 1], [9, 79, .5], [9.5, 76, .5], [10, 74, 1], [11, 72, 1], [12, 74, 3],
  [16, 76, 1], [17, 79, .5], [17.5, 76, .5], [18, 72, 1], [19, 69, 1], [20, 67, 1.5], [21.5, 69, .5], [22, 72, 1], [23, 76, 1], [24, 74, 1], [25, 76, .5], [25.5, 74, .5], [26, 69, 1], [27, 74, 1], [28, 72, 2.5]]
const THEME_CH = [[0, 'C'], [2, 'Am'], [4, 'F9'], [6, 'C'], [8, 'C'], [10, 'Am'], [12, 'G'], [16, 'C'], [18, 'Am'], [20, 'F9'], [22, 'C'], [24, 'Dm7'], [26, 'G'], [28, 'C']]
const MOODS = ['meadow', 'golden', 'bath', 'sky', 'concert', 'night']
const PENTA = []
for (let o = 48; o < 100; o += 12) for (const p of [0, 2, 4, 7, 9]) PENTA.push(o + p)
// one-bar melody rhythms [[start, length], ...]
const CELLS = [[[0, 1], [1, .5], [1.5, .5], [2, 2]], [[0, .5], [.5, .5], [1, 1], [2, .5], [2.5, 1.5]], [[0, 1.5], [1.5, .5], [2, 1], [3, 1]], [[.5, .5], [1, 1], [2.5, .5], [3, 1]], [[0, 2], [2, .5], [2.5, .5], [3, 1]], [[0, .5], [.5, 1], [1.5, .5], [2, 2]]]

// melody shapes in pentatonic steps
const SHAPES = [[0, 1, 2, 0, 1], [0, 2, 1, 0, -1], [2, 1, 0, 1, 0], [0, -1, 0, 2, 1], [3, 2, 1, 0, 1], [0, 2, 3, 2, 0], [1, 0, -1, 1, 2], [0, 1, 3, 2, 1], [2, 3, 1, 0, 0]]

// ---------------------------------------------------------------------------------------------
// The band: hands out one section (usually 8 bars) at a time as a list of events
class Band {
  constructor(mood) { this.mood = mood; this.n = 0; this.last = {} }
  one(key, list) { let v; do v = list[Math.floor(Math.random() * list.length)]; while (list.length > 1 && v === this.last[key]); return this.last[key] = v }
  chance(p) { return Math.random() < p }
  section() {
    this.ev = []
    const r = this[this.mood](this.n++)
    this.ev.sort((a, b) => a.b - b.b)
    return { len: r.len, bpm: r.bpm, ev: this.ev }
  }
  put(b, i, m, g, o) { this.ev.push({ b: Math.max(0, b), i, m, g: g * (0.88 + 0.24 * Math.random()), ...o }) }
  chords(list, len, fn) { list.forEach(([b, c], k) => fn(b, (list[k + 1]?.[0] ?? len) - b, CHORDS[c], k)) }
  at(list, b) { let c = list[0][1]; for (const x of list) if (x[0] <= b + 1e-6) c = x[1]; return CHORDS[c] }

  strum(b, c, g, up) { const n = c.slice(1); if (up) n.reverse().pop(); n.forEach((m, k) => this.put(b + k * 0.022, 'pluck', m, g * (up ? 0.72 : 1) * (1 - k * 0.05), { p: -0.22 })) }
  uke(list, from, to, g, style = 0) {
    for (let b = from; b < to; b += 4) {
      if (style === 2) { for (let k = 0; k < 8; k++) { const c = this.at(list, b + k / 2), o = [1, 3, 2, 4, 1, 3, 4, 2][k]; if (k === 7 && this.chance(0.4)) continue; this.put(b + k / 2 + (k & 1 ? 0.045 : 0), 'pluck', c[o], g * (k & 3 ? 1 : 1.3), { p: -0.22 }) } continue }
      const pat = style ? [[0, 0], [1.5, 1], [2, 0], [3.5, 1]] : [[0, 0], [1, 0], [1.5, 1], [2.5, 1], [3, 0], [3.5, 1]]
      for (const [x, up] of pat) if (!(up && this.chance(0.13))) this.strum(b + x + (x % 1 ? 0.05 : 0), this.at(list, b + x), g * (x === 0 ? 1.1 : x === 3 ? 0.95 : 0.8), up)
    }
  }
  bass(list, len, g, style = 0) {
    this.chords(list, len, (b, d, c) => {
      const r = c[0], five = r + 7 > 48 ? r - 5 : r + 7
      for (let x = 0; x < d; x += style === 1 ? 4 : 2) this.put(b + x, 'bass', x % 4 ? five : r, g, { d: style === 1 ? Math.min(d, 3.6) : 1.5 })
      if (style === 2 && d >= 4) this.put(b + d - 0.5, 'bass', five, g * 0.6, { d: 0.45 })
    })
  }
  pad(list, len, g, oct = 0) { this.chords(list, len, (b, d, c) => { for (const k of [1, 2, 4]) this.put(b, 'pad', c[k] - 12 + oct * 12, g, { d: d, p: (k - 2) * 0.25 }) }) }
  // the theme, played a little differently every time
  theme(inst, g, { at = 0, oct = 0, slow = 1, vary = 0.3, from = 0, to = 32, stac = 0, p = 0.12, swing = 0.04 } = {}) {
    for (const [b, m, d] of THEME) {
      if (b < from || b >= to) continue
      const weak = b % 1 !== 0, x = at + (b - from) * slow + (weak ? swing : 0)
      if (weak && this.chance(vary * 0.35)) continue
      const o = { p }
      if (stac) o.d = stac; else if (inst === 'ocarina') o.d = d * slow * 0.96
      this.put(x, inst, m + oct * 12, g * (weak ? 0.78 : 1), o)
      if (d >= 1 && b % 4 && this.chance(vary * 0.22)) this.put(x - 0.12 * slow, inst, PENTA[PENTA.indexOf(m) + 1] + oct * 12, g * 0.45, { p, d: 0.2 }) // grace note
      if (d >= 2 && this.chance(vary)) { const k = PENTA.indexOf(m); [2, 3].forEach((s, j) => this.put(x + slow * (d - 1 + j * 0.5), inst, PENTA[k + s] + oct * 12, g * 0.5, { p, d: stac || 0.5 * slow })) }
    }
  }
  // a new tune from a motif: say it, move it, say it again, then answer it. The shape is kept and only
  // slides up or down to sit on each chord, which is what makes it sound meant.
  tune(inst, list, len, g, { lo = 62, hi = 82, p = 0.15, stac = 0, rest = 0.3, swing = 0.04 } = {}) {
    const A = this.one('cell', CELLS), B = this.one('cell', CELLS), sa = this.one('shape', SHAPES), sb = this.one('shape', SHAPES)
    const start = PENTA.indexOf(this.one('start', [67, 69, 72])), walk = this.one('walk', [[0, 1, 0, -1], [1, 0, 2, 0], [0, -1, 1, 0], [2, 1, 0, -1]])
    for (let bar = 0; bar < len / 4; bar++) {
      const q = bar % 4, end = bar === len / 4 - 1
      if (q === 3 && !end && this.chance(rest)) continue // breathe
      const cell = end ? [[0, 1], [1, 3]] : q === 3 ? B : A, sh = q === 3 ? sb : sa, late = bar >= 4 && q === 2 ? 1 : 0
      let k = start + walk[q] + late
      const c = this.at(list, bar * 4).slice(1).map(v => v % 12)
      for (const o of [0, -1, 1, -2, 2]) if (c.includes(PENTA[k + o] % 12)) { k += o; break }
      cell.forEach(([x, d], j) => {
        let i = k + sh[j % sh.length] - sh[0]
        if (end) i = j ? PENTA.indexOf(this.one('last', [72, 72, 76, 67])) : k
        else if (q === 3 && j === cell.length - 1) { const z = this.at(list, bar * 4 + x).slice(1).map(v => v % 12); for (const o of [0, -1, 1]) if (z.includes(PENTA[i + o] % 12)) { i += o; break } }
        while (PENTA[i] > hi) i -= 5
        while (PENTA[i] < lo) i += 5
        if (bar > 3 && x % 1 && this.chance(0.15)) return
        this.put(bar * 4 + x + (x % 1 ? swing : 0), inst, PENTA[i], g * (x % 2 ? 0.82 : 1), { p, d: stac || (inst === 'ocarina' ? d * 0.95 : undefined) })
      })
    }
  }
  // two or three notes now and then, like someone humming while they work
  fills(inst, list, from, to, g, { every = 4, oct = 1, p = 0.3 } = {}) {
    for (let b = from; b < to; b += every * (this.chance(0.3) ? 2 : 1)) {
      const c = this.at(list, b), up = this.chance(0.5), n = this.one('fill', [[2, 3, 4], [4, 3], [3, 4, 2], [4, 3, 2], [3, 4]]), t = this.one('fillt', [0.5, 0.5, 1, 0.75])
      ;(up ? n : [...n].reverse()).forEach((o, j) => this.put(b + j * t, inst, c[o] + 12 * oct, g * (1 - j * 0.15), { p, d: inst === 'ocarina' ? t * 1.6 : undefined }))
    }
  }
  toots(b) { this.put(b, 'toot', 55, 0.2, { v: 0 }); this.put(b + 0.5, 'toot', 48, 0.22, { v: 0 }) }
  soft(from, to, g, snare) { for (let b = from; b < to; b++) { this.put(b + 0.5 + 0.04, 'shaker', 0, g * (b & 1 ? 1 : 0.7), { p: 0.3 }); if (this.chance(0.6)) this.put(b, 'shaker', 0, g * 0.45, { p: 0.3 }); if (snare && b & 1) this.put(b, 'snare', 0, snare, { p: -0.1 }) } }

  meadow(n) {
    // what each stretch is: T the theme, N a new tune, F just strumming with little fills, R rest
    const k = n === 0 ? 'I' : 'TNFNRTNNFIRN'[(n - 1) % 12], v = n > 6, up = this.one('uke', [0, 1, 2])
    let ch = THEME_CH, len = 32
    if (k === 'I') { ch = [[0, 'C'], [4, 'F9'], [8, 'C'], [12, 'G']]; len = 16; this.uke(ch, 0, 16, 0.2, v ? up : 2); if (v) this.bass(ch, len, 0.32, 1); this.put(14, 'marimba', 67, 0.4); this.put(15, 'marimba', 69, 0.4) }
    else if (k === 'T') {
      const i = n === 1 ? 'marimba' : this.one('lead', ['marimba', 'kalimba', 'ocarina'])
      this.theme(i, i === 'ocarina' ? 0.36 : 0.58, { vary: n === 1 ? 0.1 : 0.5 }); this.uke(ch, 0, 28, 0.16, up); this.bass(ch, len, 0.4, v ? 2 : 0)
      if (v) { this.soft(0, 28, 0.28, 0.14); this.theme('musicbox', 0.15, { vary: 0, from: 16, at: 16, oct: 1, p: -0.3 }) }
      if (this.chance(0.45)) this.toots(30); else { this.put(30, 'marimba', 60, 0.36); this.put(30.5, 'marimba', 64, 0.32); this.put(31, 'marimba', 67, 0.32) }
    } else if (k === 'R') { // everyone puts their instrument down for a moment
      ch = this.one('rest', [[[0, 'Am7'], [8, 'F9'], [16, 'C'], [20, 'G6']], [[0, 'F9'], [8, 'C'], [16, 'F9'], [20, 'G6']]]); len = 24
      this.pad(ch, len, 0.15); this.uke(ch, 8, 24, 0.13, 2); this.fills('kalimba', ch, 2, 22, 0.28)
    } else {
      ch = this.one('ch', [[[0, 'Am'], [4, 'F'], [8, 'C'], [12, 'G'], [16, 'Am'], [20, 'F'], [24, 'G6'], [28, 'C']], [[0, 'F'], [4, 'C'], [8, 'Dm7'], [12, 'Am'], [16, 'F'], [20, 'CE'], [24, 'Dm7'], [28, 'G']], [[0, 'C'], [4, 'Em'], [8, 'F'], [12, 'C'], [16, 'Am'], [20, 'Em'], [24, 'F'], [28, 'Gs']], [[0, 'F9'], [8, 'C'], [16, 'Dm7'], [20, 'G'], [24, 'C']]])
      if (k === 'F') { this.fills(this.one('fl', ['kalimba', 'musicbox', 'ocarina']), ch, 2, 30, this.last.fl === 'ocarina' ? 0.22 : 0.32, { oct: this.last.fl === 'ocarina' ? 0 : 1 }) }
      else { const i = this.one('lead', ['kalimba', 'marimba', 'ocarina']); this.tune(i, ch, len, i === 'ocarina' ? 0.32 : 0.5) }
      this.uke(ch, 0, 32, 0.15, up); this.bass(ch, len, 0.38, this.one('bs', [0, 2, 1])); if (n > 2) this.soft(0, 32, 0.26, this.chance(0.4) ? 0.13 : 0)
      if (this.chance(0.35)) this.chords(ch, len, (b, d, c) => this.put(b + 2, 'harp', c[3], 0.22, { p: 0.35 }))
    }
    return { len, bpm: 96 }
  }

  golden(n) {
    const k = n % 6
    let ch = THEME_CH.map(([b, c]) => [b, c === 'Am' ? 'Am7' : c === 'G' ? 'G6' : c]), len = 32
    const arp = (from, to, g) => { for (let b = from; b < to; b += 1) { const c = this.at(ch, b), o = [1, 3, 2, 4][b % 4]; this.put(b, 'harp', c[o] - (b % 4 ? 0 : 12), g * (b % 4 ? 0.8 : 1.1), { p: -0.25 }); if (this.chance(0.45)) this.put(b + 0.5, 'harp', c[[3, 2, 4, 3][b % 4]], g * 0.55, { p: -0.25 }) } }
    if (k === 0) { ch = [[0, 'C'], [4, 'F9'], [8, 'Am7'], [12, 'G6']]; len = 16; arp(0, 16, 0.34); this.pad(ch, len, 0.15) }
    else if (k === 1 || k === 4) { this.theme(k === 1 ? 'kalimba' : 'ocarina', k === 1 ? 0.55 : 0.32, { vary: 0.35, swing: 0.02 }); arp(0, 30, 0.28); this.bass(ch, len, 0.36, 1); this.pad(ch.filter(c => c[0] % 4 === 0), len, 0.12); if (k === 4) for (let b = 1; b < 30; b += 2) this.put(b, 'snare', 0, 0.1) }
    else if (k === 3) { ch = [[0, 'F9'], [8, 'C'], [16, 'Am7'], [20, 'G6']]; len = 24; this.pad(ch, len, 0.17); this.fills('kalimba', ch, 1, 22, 0.27) }
    else { ch = this.one('ch', [[[0, 'F9'], [4, 'C'], [8, 'Dm7'], [12, 'Am7'], [16, 'F9'], [20, 'CE'], [24, 'Dm7'], [28, 'G6']], [[0, 'Am7'], [4, 'Em'], [8, 'F9'], [12, 'C'], [16, 'Dm7'], [20, 'Am7'], [24, 'F9'], [28, 'Gs']]]); this.tune(this.one('lead', ['ocarina', 'kalimba', 'marimba']), ch, len, this.last.lead === 'ocarina' ? 0.28 : 0.46, { swing: 0.02, rest: 0.5 }); arp(0, 32, 0.26); this.bass(ch, len, 0.34, 1); this.pad(ch, len, 0.1) }
    return { len, bpm: 76 }
  }

  bath(n) {
    const k = n % 7, pizz = 0.16
    let ch = THEME_CH, len = 32
    const bounce = (from, to, g) => { for (let b = from; b < to; b++) { const c = this.at(ch, b); if (b % 2 === 0) this.put(b, 'bass', b % 4 ? (c[0] + 7 > 48 ? c[0] - 5 : c[0] + 7) : c[0], g * 1.9, { d: 0.4 }); for (const m of [c[2], c[3]]) this.put(b + 0.5, 'pluck', m, g * (this.chance(0.1) ? 0.4 : 1), { d: pizz, p: -0.25 }) } }
    const drips = (from, to, g) => { for (let b = from; b < to; b += 4) { this.put(b + this.one('dr', [1.75, 2.75, 3.5, 3.25]), this.chance(0.5) ? 'drip' : 'pop', 0, g, { r: this.one('dp', [1, 1.335, 1.498, 0.891]), p: Math.random() - 0.5 }); this.put(b + 1, 'clap', 0, g * 0.35); this.put(b + 3, 'clap', 0, g * 0.35) } }
    if (k === 0) { ch = [[0, 'C'], [4, 'Am'], [8, 'F'], [12, 'G']]; len = 16; bounce(0, 16, 0.22); drips(8, 16, 0.3) }
    else if (k === 1 || k === 4) { this.theme('marimba', 0.55, { vary: k === 1 ? 0.2 : 0.6, stac: 0.5, swing: 0.06 }); if (k === 4) this.theme('pluck', 0.28, { vary: 0, oct: -1, stac: 0.3, p: -0.2, swing: 0.06 }); bounce(0, 29, 0.2); drips(0, 28, 0.28); this.soft(0, 28, 0.24, 0); if (this.chance(0.6)) this.toots(30); else this.put(30.5, 'pop', 0, 0.5, { r: 0.8 }) }
    else if (k === 5) { ch = [[0, 'Am'], [8, 'F'], [12, 'G']]; len = 16; for (let b = 0; b < 14; b += 1.5) this.put(b, this.chance(0.6) ? 'marimba' : 'drip', this.at(ch, b)[1 + Math.floor(Math.random() * 4)], 0.36, { p: Math.random() - 0.5 }); for (let b = 0; b < 16; b += 4) this.put(b, 'bass', this.at(ch, b)[0], 0.4, { d: 0.6 }) }
    else { ch = this.one('ch', [[[0, 'C'], [4, 'F'], [8, 'C'], [12, 'G'], [16, 'Am'], [20, 'F'], [24, 'G'], [28, 'C']], [[0, 'F'], [4, 'G'], [8, 'Em'], [12, 'Am'], [16, 'Dm7'], [20, 'G'], [24, 'C'], [28, 'Gs']], [[0, 'Am'], [4, 'Dm7'], [8, 'G'], [12, 'C'], [16, 'F'], [20, 'CE'], [24, 'Dm7'], [28, 'G']]]); this.tune(this.one('lead', ['marimba', 'pluck', 'kalimba']), ch, len, 0.48, { stac: 0.35, swing: 0.06 }); bounce(0, 32, 0.2); drips(0, 32, 0.28); if (k !== 2) this.soft(0, 32, 0.24, 0) }
    return { len, bpm: 104 }
  }

  sky(n) { // slow four, each beat rolling in threes
    const k = n % 5, len = k === 2 ? 16 : 32
    const ch = k === 1 || k === 3 ? [[0, 'C'], [4, 'Am7'], [8, 'F9'], [12, 'C'], [16, 'C'], [20, 'Am7'], [24, 'G6'], [28, 'Gs']] : k === 2 ? [[0, 'F9'], [8, 'C6']] : this.one('ch', [[[0, 'F9'], [8, 'C'], [16, 'Am7'], [24, 'G6']], [[0, 'C'], [8, 'Em'], [16, 'F9'], [24, 'Gs']], [[0, 'Am7'], [8, 'F9'], [16, 'C'], [24, 'G6']]])
    this.pad(ch, len, 0.17)
    if (k !== 2) for (let b = 0; b < len; b++) {
      const c = this.at(ch, b), up = [c[1] - 12, c[3] - 12, c[1], c[2], c[3], c[4], c[2] + 12, c[3] + 12], i = b % 4
      if (i === 3 && this.chance(0.55)) continue
      for (let t = 0; t < 3; t++) if (!(t && this.chance(0.15))) this.put(b + t / 3, 'harp', up[Math.min(7, i < 2 ? i * 3 + t : 7 - (i - 2) * 3 - t)], 0.26 * (t ? 0.75 : 1), { p: -0.4 + 0.1 * (i * 3 + t) % 0.8 })
    }
    if (k === 1 || k === 3) { this.theme(k === 1 ? 'ocarina' : 'musicbox', k === 1 ? 0.3 : 0.32, { slow: 2, to: 16, vary: 0.25, swing: 0 }); this.bass(ch, len, 0.28, 1) }
    else for (let b = k === 2 ? 1 : 4; b < len - 2; b += this.one('gap', [3, 4, 5])) { const c = this.at(ch, b), i = this.one('bell', ['musicbox', 'kalimba']); this.put(b, i, c[4] + 12, 0.26, { p: 0.35 }); this.put(b + 2 / 3, i, c[3] + 12, 0.2, { p: 0.35 }); if (this.chance(0.5)) this.put(b + 4 / 3, i, c[2] + 12, 0.16, { p: 0.35 }) }
    return { len, bpm: 63 }
  }

  concert(n) {
    const k = n % 6, len = 32, A = [[0, 'C'], [4, 'Am7'], [8, 'F9'], [12, 'Gs'], [16, 'C'], [20, 'Am7'], [24, 'F9'], [28, 'Gs']], B = [[0, 'Am7'], [4, 'F9'], [8, 'C'], [12, 'G6'], [16, 'Am7'], [20, 'F9'], [24, 'C'], [28, 'Gs']], ch = k === 3 || k === 4 ? B : A
    const thin = k === 2 || n === 0
    for (let b = 0; b < len; b += 4) {
      const c = this.at(ch, b), r = c[0], five = r + 7 > 48 ? r - 5 : r + 7, fill = b === 28
      for (const [x, g] of [[0, 1], [1.5, 0.55], [2, 0.9], ...(this.chance(0.35) ? [[3.5, 0.5]] : [])]) if (!(fill && x > 2)) this.put(b + x, 'kick', 0, 0.62 * g)
      if (!(thin && b < 16)) { this.put(b + 1, 'snare', 0, 0.5); if (!fill) this.put(b + 3, 'snare', 0, 0.55); if (k === 1 || k === 4 || k === 5) { this.put(b + 1, 'clap', 0, 0.2); if (!fill) this.put(b + 3, 'clap', 0, 0.2) } }
      if (fill) [[2.5, 0], [3, 1], [3.25, 1], [3.5, 2]].forEach(([x, v]) => this.put(b + x, 'tom', 0, 0.42, { r: [1.15, 1, 0.85][v], p: v * 0.3 - 0.3 }))
      for (let x = 0; x < 4; x += 0.5) this.put(b + x + (x % 1 ? 0.05 : 0), x % 1 ? 'shaker' : 'hat', 0, 0.34 * (x % 1 ? 1 : 0.7), { p: 0.3 })
      for (const [x, m, g, d] of this.chance(0.5) ? [[0, r, 1, 0.9], [1.5, r, 0.7, 0.4], [2, five, 0.85, 0.8], [3.5, five, 0.6, 0.4]] : [[0, r, 1, 1.2], [1.5, five, 0.7, 0.4], [2.5, r, 0.8, 0.8]]) this.put(b + x, 'bass', m, 0.62 * g, { d })
      if (k !== 2) for (const x of [0.5, 1.5, 2.5, 3.5]) if (this.chance(0.88)) for (const j of [3, 4]) this.put(b + x + 0.05, 'pluck', c[j] + (j === 3 ? 12 : 0), 0.13, { d: 0.14, p: -0.35 })
    }
    if (k === 5) this.theme('musicbox', 0.2, { from: 24, to: 32, at: 24, vary: 0, p: 0.4 })
    if (k === 0) this.theme('marimba', 0.4, { to: 8, vary: 0, oct: -1 })
    return { len, bpm: 100 }
  }

  night(n) {
    const k = n % 4, bpm = Math.max(50, 66 - n * 4), tired = Math.min(1, n / 5), g = 1 - 0.3 * tired
    let ch = THEME_CH.filter(c => c[0] % 4 === 0), len = 32
    if (k === 0 || k === 2) {
      this.theme('musicbox', 0.42 * g, { vary: 0.08 + 0.2 * (n > 3), swing: 0 })
      for (let b = 0; b < 32; b += 2) if (!(b % 4 && this.chance(0.3 + 0.5 * tired))) this.put(b, k ? 'harp' : 'musicbox', this.at(ch, b)[b % 4 ? 3 : 1] - (k ? 12 : 0), 0.17 * g, { p: -0.25 })
      this.pad(ch.filter(c => c[0] % 8 === 0), len, 0.08 * g)
    } else {
      ch = [[0, 'F9'], [8, 'C'], [16, 'Am7'], [20, 'C']]; len = 24; this.pad(ch, len, 0.12 * g)
      for (let b = 1; b < 21; b += this.one('gap', [3, 4, 5])) { const c = this.at(ch, b); this.put(b, 'musicbox', c[4], 0.3 * g, { p: 0.2 }); if (this.chance(0.7)) this.put(b + 1, 'musicbox', c[3], 0.24 * g, { p: 0.2 }) }
    }
    return { len, bpm }
  }
}

// ---------------------------------------------------------------------------------------------
// sounds with no fixed note: every play is nudged a hair sharp or flat so nothing is ever heard twice
const LOOSE = /^(toot\.(?!royal)|pop|bigpop|drip|rub|kernel|tap|bounce|giggle|laugh|gurgle|stretch|munch|foam|splash|flap|snail|crack|huh|ooh)/
const DUMMY = { stop() {}, set() {}, duration: 0.4 }
const LEN = { squeak: .25, classic: .75, tuba: 1.7, whistle: .8, motor: 1, wet: .85, airy: 1.2, question: .8, door: 1.3, bubble: .9, rocket: 2.2, deflate: 2.5, royal: 1.1, sleepy: .6, duck: .35 }

export class Sound {
  constructor() {
    this.off = false; this.beat = 0; this.bpm = 96; this.ctx = null
    this._bank = Object.create(null); this._last = {}; this._when = {}; this._fx = []; this._bandV = []; this._loops = []; this._m = null; this._want = null
    this._vol = 1; this._mvol = 1; this._hush = false; this._wait = 0; this._seen = -1; this._frozen = 0; this._duckT = 0
    if (typeof window !== 'undefined') {
      const wake = () => this.unlock()
      for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown']) window.addEventListener(e, wake, { capture: true, passive: true })
      const back = () => { if (!document.hidden) this._resume(); else if (this.ctx) this._quiet(this.ctx.suspend?.()) }
      document.addEventListener('visibilitychange', back); window.addEventListener('pageshow', back); window.addEventListener('focus', back)
    }
  }

  // ---- loading
  async load(url) {
    try {
      const raw = typeof url === 'string' || url instanceof URL ? await (await fetch(url)).arrayBuffer() : url.buffer ? url.buffer.slice(url.byteOffset, url.byteOffset + url.byteLength) : url
      const dv = new DataView(raw)
      if (dv.getUint32(0, true) !== 0x31535451) throw new Error('not a sound bank')
      const n = dv.getUint32(4, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 8, n)))
      this._raw = raw; this._base = 8 + n; this._bank = Object.assign(Object.create(null), head.sounds)
      let t = performance.now()
      for (const l of Object.values(this._bank)) for (const e of l) {
        this._buffer(e)
        if (performance.now() - t > 7) { await new Promise(r => setTimeout(r)); t = performance.now() }
      }
      if (Object.values(this._bank).every(l => l.every(e => e.b))) this._raw = true // decoded: let the file go
      return true
    } catch (err) { console.warn('sound: playing without it (' + (err && err.message) + ')'); return false }
  }
  _buffer(e) {
    if (e.b) return e.b
    try {
      const b = typeof AudioBuffer === 'function' ? new AudioBuffer({ length: e.n, sampleRate: e.r, numberOfChannels: 1 }) : this.ctx.createBuffer(1, e.n, e.r), out = b.getChannelData(0)
      if (e.c === 0) { const s = new Int16Array(this._raw, this._base + e.o, e.n); for (let i = 0; i < e.n; i++) out[i] = s[i] / 32768 }
      else {
        const s = new Int8Array(this._raw, this._base + e.o, e.n + Math.ceil(e.n / 64))
        for (let i = 0, o = 0; i < e.n;) { const k = 2 ** (-(s[o++] & 255) / 16) / 127, z = Math.min(e.n, i + 64); while (i < z) out[i++] = s[o++] * k }
      }
      return e.b = b
    } catch { return null }
  }

  // ---- context
  unlock() {
    try {
      if (!this.ctx) this._create()
      const c = this.ctx
      if (!c || c.state === 'running' && !this._stuck) return
      if (this._stuck) { this._stuck = false; this._create(); return this.unlock() } // iOS sometimes hands back a dead context after a lock: replace it
      const s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, 22050); s.connect(c.destination); s.start()
      this._resume()
    } catch {}
  }
  _quiet(p) { p?.catch?.(() => {}) }
  _resume() { const c = this.ctx; if (c && c.state !== 'running' && c.state !== 'closed') try { this._quiet(c.resume()) } catch {} }
  _create() {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext
    if (!AC) return
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback' } catch {} // sound even when the iPad is set to silent
    const old = this.ctx, loops = this._loops.filter(l => !l.dead)
    let c
    try { c = new AC({ latencyHint: 'interactive' }) } catch { try { c = new AC() } catch { return } }
    this._attach(c)
    if (old) { try { this._quiet(old.close()) } catch {} for (const l of loops) l.h = null }
  }
  _attach(c) {
    this.ctx = c; this._fx = []; this._bandV = []; this._seen = -1; this._frozen = 0
    const G = v => { const g = c.createGain(); g.gain.value = v; return g }
    const B = (type, f, g, q) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; if (g != null) b.gain.value = g; if (q) b.Q.value = q; return b }
    const D = (t, r, k, a, rel) => { const d = c.createDynamicsCompressor(); d.threshold.value = t; d.ratio.value = r; d.knee.value = k; d.attack.value = a; d.release.value = rel; return d }
    const n = this._n = { fx: G(1), amb: G(0.8), band: G(0.52), mvol: G(this._mvol), duck: G(1), hush: G(this._hush ? 0.03 : 1), bus: G(1), out: G(this._vol), verb: c.createConvolver(), fxSend: G(0.13), bandSend: G(0.22) }
    const shelf = B('highshelf', 6500, -4), low = B('highpass', 70), comp = D(-15, 3, 14, 0.006, 0.16), lim = D(-3, 18, 2, 0.001, 0.08), trim = G(0.85)
    n.verb.buffer = this._room(c)
    n.fx.connect(n.bus); n.amb.connect(n.bus); n.fx.connect(n.fxSend).connect(n.verb)
    n.band.connect(n.duck).connect(n.hush).connect(n.mvol).connect(n.bus); n.mvol.connect(n.bandSend).connect(n.verb)
    n.verb.connect(n.bus)
    n.bus.connect(low).connect(shelf).connect(comp).connect(n.out).connect(lim).connect(trim).connect(c.destination)
    if (this._m) { this._m.gain = null; this._m.clock = false }
  }
  _room(c) { // small warm room: a few early knocks, then a darkening tail
    const sr = c.sampleRate, n = Math.floor(sr * 0.95), b = c.createBuffer(2, n, sr)
    let s = 12345
    const rnd = () => ((s = Math.imul(s, 1103515245) + 12345 | 0) >>> 8 & 0xffff) / 32768 - 1
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch)
      let lp = 0, lp2 = 0, e = 0
      for (let i = 0; i < n; i++) { const t = i / sr, k = 0.5 * Math.exp(-t * 4) + 0.07; lp += k * (rnd() - lp); lp2 += (k + 0.1) * (lp - lp2); d[i] = lp2 * Math.exp(-t * 6.2) * Math.min(1, t / 0.012) * Math.min(1, (n - i) / (sr * 0.1)) }
      for (const [t, g] of [[0.011 + ch * 0.002, 0.5], [0.019 - ch * 0.003, 0.35], [0.031 + ch * 0.004, 0.25]]) { const o = Math.floor(t * sr); for (let j = 0; j < 24; j++) d[o + j] += g * 0.12 * Math.sin(Math.PI * j / 24) }
      for (const v of d) e += v * v
      e = 1 / Math.sqrt(e); for (let i = 0; i < n; i++) d[i] *= e * 1.1
    }
    return b
  }
  _live() { return !this.off && this.ctx != null && this.ctx.state === 'running' }

  // ---- voices
  _pick(name, f) {
    const all = this._bank[name]
    if (!all) return null
    const l = f ? all.filter(f) : all
    if (!l.length) return null
    let i = Math.floor(Math.random() * l.length)
    if (l.length > 1 && l[i] === this._last[name]) i = (i + 1 + Math.floor(Math.random() * (l.length - 1))) % l.length
    return this._last[name] = l[i]
  }
  // One sounding sample. Returns a handle; cleans itself up.
  _start(e, { gain, rate, pan, when, bus, list, max, loop, d, attack = 0, release = 0.04 }) {
    const c = this.ctx, b = this._buffer(e)
    if (!b) return { ...DUMMY }
    if (list && list.length >= max) this._steal(list)
    const src = c.createBufferSource(), g = c.createGain(), t = Math.max(c.currentTime, when), dur = e.n / e.r / rate
    src.buffer = b; src.playbackRate.value = rate; src.loop = !!loop
    let p = null
    if (c.createStereoPanner) { p = c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); src.connect(g).connect(p).connect(bus) } else src.connect(g).connect(bus)
    if (attack) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack) } else g.gain.setValueAtTime(gain, t)
    src.start(t)
    const v = { gain, t0: t, end: loop ? Infinity : t + dur, dead: false }
    const stop = (fade = 0.05, at = c.currentTime) => {
      if (v.dead || v.stopping && v.stopping <= at + fade) return
      v.stopping = at + fade; v.killed = at <= c.currentTime + 0.001
      try {
        const k = Math.max(0.004, fade / 4)
        if (at <= c.currentTime + 0.001) { g.gain.cancelScheduledValues(at); if (attack && at < t + attack) g.gain.setValueAtTime(gain * clamp((at - t) / attack, 0, 1), at) }
        g.gain.setTargetAtTime(0, at, k); src.stop(at + fade + k * 2); v.end = at + fade
      } catch {}
    }
    if (d && d < dur) stop(release, t + d)
    else if (loop && d) stop(release, t + d)
    src.onended = () => { v.dead = true; try { src.disconnect(); g.disconnect(); p?.disconnect() } catch {} if (list) { const i = list.indexOf(v); if (i >= 0) list.splice(i, 1) } }
    v.stop = stop
    list?.push(v)
    return {
      duration: d ? Math.min(d, loop ? d : dur) : dur,
      stop: (fade = 0.05) => stop(Math.max(0.008, fade)),
      set: ({ gain: G, pitch: P, pan: Q } = {}) => {
        if (v.dead || v.killed) return
        const n = c.currentTime
        if (G != null) { v.gain = G * (v.level || 1); g.gain.setTargetAtTime(v.gain, n, 0.02) }
        if (P != null) src.playbackRate.setTargetAtTime(Math.max(0.05, P * (v.base || 1)), n, 0.02)
        if (Q != null) p?.pan.setTargetAtTime(clamp(Q, -1, 1), n, 0.03)
      },
      _v: v,
    }
  }
  _steal(list) { // the one we will miss least: nearly finished, quiet, old
    const n = this.ctx.currentTime
    let best = null, bs = Infinity
    for (const v of list) { if (v.stopping && v.stopping <= n + 0.1) continue; const s = v.gain * clamp((v.end - n) / 0.8, 0, 1) - (n - v.t0) * 0.05 + (n - v.t0 < 0.06 ? 0.6 : 0); if (s < bs) { bs = s; best = v } }
    if (best) { best.stop(0.02); const i = list.indexOf(best); if (i >= 0) list.splice(i, 1) }
  }
  // the same sound twice in the same instant only gets louder and phasey: soften, then drop
  _crowd(key, when) {
    const w = this._when[key]
    if (w && Math.abs(when - w.t) < 0.025) return ++w.n > 2 ? 0 : 0.45
    this._when[key] = { t: when, n: 1 }
    return 1
  }

  play(name, { gain = 1, pitch = 1, pan = 0, delay = 0 } = {}) {
    const guess = { stop() {}, set() {}, duration: 0.5 / pitch }
    try {
      if (this.off) { const e = this._bank[name]?.[0]; if (e) guess.duration = e.n / e.r / pitch; return guess }
      const e = this._pick(name)
      if (!e) { if (this._raw && !this._warned?.[name]) { (this._warned ||= {})[name] = 1; console.warn('sound: no "' + name + '"') } return guess }
      if (LOOSE.test(name) && (pitch === 1 || name[4] === '.')) pitch *= 1 + (Math.random() - 0.5) * 0.06
      guess.duration = e.n / e.r / pitch
      if (!this._live()) return guess
      const when = this.ctx.currentTime + delay, k = this._crowd(name, when)
      if (!k) return guess
      const h = this._start(e, { gain: gain * k, rate: pitch, pan, when, bus: this._n.fx, list: this._fx, max: MAX_FX })
      return h
    } catch { return guess }
  }
  toot(kind = 'classic', { size = 0.5, pitch = 1, pan = 0, gain = 1, delay = 0 } = {}) {
    const s = clamp(size, 0, 1), rate = pitch * 2 ** ((0.5 - s) * 0.95)
    if (this._bank['toot.' + kind] || !this._raw) {
      const h = this.play('toot.' + kind, { gain: gain * (0.72 + 0.56 * s), pitch: rate, pan, delay })
      if (!this._raw) h.duration = (LEN[kind] || 0.75) / rate
      if (h._v) { h._v.base = rate / pitch; h._v.level = 0.72 + 0.56 * s } // set() keeps the size
      return h
    }
    return this.toot('classic', { size, pitch, pan, gain, delay })
  }
  note(inst, midi, { gain = 1, pan = 0, delay = 0, dur, voice = 0 } = {}) {
    const guess = { stop() {}, set() {}, duration: dur || 0.4 }
    try {
      if (!this._live()) return guess
      return this._note(inst, midi, { gain, pan, when: this.ctx.currentTime + delay, d: dur, v: voice, bus: this._n.fx, list: this._fx, max: MAX_FX, crowd: true }) || guess
    } catch { return guess }
  }
  _note(inst, midi, { gain, pan, when, d, v = 0, bus, list, max, crowd }) {
    const l = this._bank['note.' + inst]
    if (!l) return null
    const long = d != null && d > 0.4 ? 1 : 0
    let e = null, best = 99
    for (const x of l) { if (x.v != null && x.v !== v || x.s != null && x.s !== long) continue; const q = Math.abs(x.m - midi); if (q < best) { best = q; e = x } }
    if (!e) return null
    const k = crowd ? this._crowd(inst + midi, when) : 1
    if (!k) return null
    const rate = 2 ** ((midi - e.m) / 12), pad = !!e.l
    const h = this._start(e, { gain: gain * k, rate, pan, when, bus, list, max, loop: pad, d: pad ? d || 2 : d, attack: pad ? Math.min(1.1, (d || 2) * 0.4) : 0, release: pad ? 1.3 : inst === 'toot' ? 0.07 : 0.12 })
    if (h._v) h._v.base = rate
    return h
  }
  loop(name, { gain = 1, fade = 0.6 } = {}) {
    const self = this, e = this._bank[name]?.[0]
    const l = { gain, fade, pitch: 1, pan: 0, dead: false, h: null,
      start() { const x = self._bank[name]?.[0]; if (!l.dead && x && self._live()) try { l.h = self._start(x, { gain: l.gain, rate: l.pitch, pan: l.pan, when: self.ctx.currentTime, bus: self._n.amb, loop: true, attack: l.fade }) } catch {} } }
    if (this.off && !e) l.dead = true
    this._loops = this._loops.filter(x => !x.dead); this._loops.push(l)
    l.start() // if the context is still asleep, update() starts it later
    return { duration: Infinity, stop: (f = 0.6) => { l.dead = true; l.h?.stop(f); l.h = null }, set: o => { if (o?.gain != null) l.gain = o.gain; if (o?.pitch != null) l.pitch = o.pitch; if (o?.pan != null) l.pan = o.pan; l.h?.set(o) } }
  }

  // ---- music
  music(name, { fade = 1.5, restart = false } = {}) {
    name = MOODS.includes(name) ? name : null
    if (this._m && this._m.name === name && !restart) return
    this._fadeOut(this._m, fade); this._m = null
    if (!name) return
    this._m = { name, band: new Band(name), fade, gain: null, clock: false, q: [], qi: 0, base: 0, end: 0, segs: [] }
    this.beat = 0
    this._section(this._m)
  }
  _fadeOut(m, fade) {
    if (!m?.gain || !this.ctx) return
    const g = m.gain, n = this.ctx.currentTime
    try { g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(0, n, Math.max(0.01, fade / 3)) } catch {}
    setTimeout(() => { try { g.disconnect() } catch {} }, fade * 1000 * 2 + 3500)
  }
  _section(m) { const s = m.band.section(); m.base = m.end; m.end += s.len; m.q = s.ev; m.qi = 0; m.bpm = s.bpm; if (m.segs.length) { const l = m.segs[m.segs.length - 1]; m.segs.push({ b: m.base, t: l.t + (m.base - l.b) * 60 / l.bpm, bpm: s.bpm }); if (m.segs.length > 4) m.segs.shift() } else this.bpm = s.bpm }
  _head(m) { return m.qi < m.q.length ? m.base + m.q[m.qi].b : m.end }

  update(dt) {
    try {
      this._wait -= dt
      if (!this.off && this._wait <= 0) this._tend()
      const c = this.ctx
      const m = this._m
      if (!m) return
      if (!this._live()) { // no sound: just keep time
        m.clock = false
        this.beat += Math.min(dt, 0.5) * this.bpm / 60
        while (this._head(m) <= this.beat) { if (m.qi < m.q.length) m.qi++; else { m.segs = []; this._section(m); this.bpm = m.bpm } }
        return
      }
      const now = c.currentTime
      if (!m.gain) { const g = m.gain = c.createGain(); g.gain.setValueAtTime(0.0001, now); g.gain.linearRampToValueAtTime(1, now + Math.max(0.05, m.fade)); g.connect(this._n.band) }
      const last = m.segs[m.segs.length - 1], head = this._head(m)
      if (!m.clock) { m.clock = true; m.segs = [{ b: this.beat, t: now + 0.05, bpm: m.bpm }] }
      else if (last.t + (head - last.b) * 60 / last.bpm < now - 0.08) m.segs = [{ b: head, t: now + 0.04, bpm: m.bpm }] // we were stalled: pick up where we left off
      // schedule
      for (let guard = 0; guard < 400; guard++) {
        const s = m.segs[m.segs.length - 1], h = this._head(m), t = s.t + (h - s.b) * 60 / s.bpm
        if (t > now + LOOK) break
        if (m.qi >= m.q.length) { this._section(m); continue }
        const e = m.q[m.qi++]
        this._event(m, e, t, 60 / s.bpm)
      }
      let s = m.segs[0]
      for (const x of m.segs) if (x.t <= now) s = x
      const at = s.b + (now - s.t) * s.bpm / 60
      this.bpm = s.bpm
      this.beat += dt * s.bpm / 60 // glide with the frames, lean towards the audio clock
      this.beat += Math.abs(at - this.beat) > 0.3 ? at - this.beat : (at - this.beat) * 0.12
    } catch (err) { if (!this._err) { this._err = 1; console.warn('sound:', err) } }
  }
  _event(m, e, when, spb) {
    when += (Math.random() - 0.5) * 0.012 // human hands
    const d = e.d ? e.d * spb : undefined, o = { gain: e.g, pan: e.p || 0, when, bus: m.gain, list: this._bandV, max: MAX_BAND }
    if (e.m) return this._note(e.i, e.m, { ...o, d, v: e.v || 0 })
    const x = this._pick(e.i); if (x) this._start(x, { ...o, rate: e.r || 1 })
  }
  // Every so often: is the context awake? Did a lock or a phone call leave it frozen?
  _tend() {
    this._wait = 0.5
    const c = this.ctx
    if (!c) { if (this._raw && !this._tried) { this._tried = true; if (globalThis.document && !document.hidden) this._create() } return }
    if (c.state === 'running') {
      if (c.currentTime === this._seen) { if (++this._frozen > 3 && !this._stuck) { this._stuck = true; this._quiet(c.suspend?.().then(() => c.resume())) } } else { this._frozen = 0; this._stuck = false }
      this._seen = c.currentTime
      for (const l of this._loops) if (!l.dead && !l.h) l.start()
    } else if (!globalThis.document?.hidden && navigator.userActivation?.hasBeenActive !== false) { this._wait = 1.5; this._resume() }
  }

  _ramp(p, v, tc) { if (this.ctx && this._n) try { const t = this.ctx.currentTime; p.cancelScheduledValues(t); p.setTargetAtTime(v, t, tc) } catch {} }
  duck(amount = 0.6, seconds = 0.6) {
    if (!this._live()) return
    const p = this._n.duck.gain, t = this.ctx.currentTime
    try { p.cancelScheduledValues(t); p.setTargetAtTime(1 - clamp(amount, 0, 1), t, 0.04); p.setTargetAtTime(1, t + Math.max(0.05, seconds), 0.3) } catch {}
  }
  hush(on = true) { this._hush = !!on; if (this._n) this._ramp(this._n.hush.gain, on ? 0.03 : 1, on ? 0.18 : 0.45) }
  get volume() { return this._vol }
  set volume(v) { this._vol = clamp(+v || 0, 0, 1); if (this._n) this._ramp(this._n.out.gain, this._vol, 0.06) }
  get musicVolume() { return this._mvol }
  set musicVolume(v) { this._mvol = clamp(+v || 0, 0, 1); if (this._n) this._ramp(this._n.mvol.gain, this._mvol, 0.08) }
}
