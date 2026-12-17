// Every sound the page makes, made on the spot. Small, wooden and papery, like a shop counter.
let ctx: AudioContext | null = null
let out: GainNode
let room: ConvolverNode
let noise: AudioBuffer
let on = true
let level = 1.2
try { on = localStorage.getItem('foxglove-sound') !== 'off' } catch { /* private window */ }

export const soundOn = () => on
export function setSound(v: boolean) {
  on = v
  try { localStorage.setItem('foxglove-sound', v ? 'on' : 'off') } catch { /* private window */ }
  if (ctx) out.gain.setTargetAtTime(v ? level : 0, ctx.currentTime, 0.05)
}

export function wake() {
  if (!ctx) {
    try { ctx = new AudioContext({ latencyHint: 'interactive' }) } catch { return }
    out = ctx.createGain()
    out.gain.value = on ? level : 0
    const press = ctx.createDynamicsCompressor()
    press.threshold.value = -14
    press.ratio.value = 3
    const roof = ctx.createDynamicsCompressor()
    roof.threshold.value = -4
    roof.ratio.value = 20
    roof.attack.value = 0.002
    roof.knee.value = 2
    out.connect(press).connect(roof).connect(ctx.destination)
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const d = noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    const ir = ctx.createBuffer(2, ctx.sampleRate * 1.8, ctx.sampleRate)
    for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / x.length, 3.2) }
    room = ctx.createConvolver()
    room.buffer = ir
    const wet = ctx.createGain()
    wet.gain.value = 0.22
    room.connect(wet).connect(out)
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
}
for (const e of ['pointerdown', 'keydown', 'drop'] as const) window.addEventListener(e, wake, { capture: true })

const now = () => ctx!.currentTime
const live = () => !!ctx && ctx.state === 'running' && on

function hiss(t: number, len: number, freq: number, q: number, vol: number, type: BiquadFilterType = 'bandpass', sweepTo?: number) {
  const s = ctx!.createBufferSource(), f = ctx!.createBiquadFilter(), g = ctx!.createGain()
  s.buffer = noise
  f.type = type
  f.frequency.setValueAtTime(freq, t)
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + len)
  f.Q.value = q
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.012, len * 0.2))
  g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  s.connect(f).connect(g)
  g.connect(out)
  g.connect(room)
  s.start(t, Math.random() * 1.5, len + 0.05)
}
function tone(t: number, freq: number, len: number, vol: number, type: OscillatorType = 'sine', wet = true, attack = 0.004) {
  const o = ctx!.createOscillator(), g = ctx!.createGain()
  o.type = type
  o.frequency.value = freq
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  o.connect(g).connect(out)
  if (wet) g.connect(room)
  o.start(t)
  o.stop(t + len + 0.05)
}
// A wooden bar, struck: a marimba, more or less.
export function bar(t: number, midi: number, vol = 0.16, len = 0.9) {
  const f = 440 * Math.pow(2, (midi - 69) / 12)
  tone(t, f, len, vol)
  tone(t, f * 3.99, len * 0.28, vol * 0.28)
  tone(t, f * 9.2, 0.05, vol * 0.14)
  hiss(t, 0.02, 1800, 1, vol * 0.25)
}
function bell(t: number, f: number, vol: number) {
  for (const [r, v, l] of [[1, 1, 1.9], [2.01, 0.6, 1.3], [2.76, 0.4, 0.9], [5.4, 0.25, 0.5], [8.2, 0.12, 0.25]]) tone(t, f * r, l, vol * v)
}

const SCALE = [0, 2, 4, 7, 9]
const step = (i: number, root = 60) => root + SCALE[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5)

export const sound = {
  key() { if (live()) { const t = now(); hiss(t, 0.028, 2600 + Math.random() * 900, 1.4, 0.09); tone(t, 190 + Math.random() * 30, 0.04, 0.035, 'triangle', false) } },
  press() { if (live()) { const t = now(); hiss(t, 0.05, 900, 1, 0.16); tone(t, 130, 0.09, 0.16, 'triangle', false) } },
  lift() { if (live()) hiss(now(), 0.14, 900, 0.8, 0.06, 'bandpass', 2400) },
  over() { if (live()) { const t = now(); bar(t, 67, 0.09, 1.2); bar(t + 0.07, 72, 0.07, 1.2) } },
  drop() { if (live()) { const t = now(); hiss(t, 0.6, 2400, 0.7, 0.2, 'bandpass', 160); tone(t + 0.1, 82, 0.5, 0.3, 'sine'); tone(t + 0.1, 55, 0.6, 0.22, 'sine') } },
  // The file opening out into people: a run of cards, going up.
  deal(rows = 16) { if (live()) { const t = now(); for (let i = 0; i < rows; i++) { const at = t + i * 0.045; hiss(at, 0.035, 3200 + i * 90, 1.2, 0.07); if (i % 2 === 0) bar(at, step(i / 2, 60), 0.075, 0.7) } } },
  flip(n = 8) { if (live()) { const t = now(); for (let i = 0; i < n; i++) hiss(t + i * 0.05, 0.03, 4200 + Math.random() * 1500, 2, 0.04) } },
  print(lines = 10) { if (live()) { const t = now(); for (let i = 0; i < lines; i++) { const at = t + i * 0.075; hiss(at, 0.05, 2100 + (i % 3) * 260, 3, 0.07); hiss(at, 0.05, 5200, 2, 0.025) } } },
  tear() { if (live()) hiss(now(), 0.2, 1800, 0.6, 0.15, 'bandpass', 5200) },
  // One row put right: each a step higher than the last.
  right(i = 0) { if (live()) { const t = now(); bar(t, step(i, 64), 0.16); bar(t + 0.075, step(i + 2, 64), 0.12) } },
  many(n = 5, i = 0) { if (live()) { const t = now(); for (let k = 0; k < Math.min(n, 10); k++) bar(t + k * 0.06, step(i + k, 64), 0.11) } },
  wrong() { if (live()) { const t = now(); bar(t, 55, 0.14, 0.35); bar(t + 0.1, 54, 0.12, 0.35) } },
  // The drawer of an old till.
  till() { if (live()) { const t = now(); hiss(t, 0.07, 700, 1, 0.3); bell(t + 0.05, 1568, 0.1); bell(t + 0.17, 2093, 0.07); hiss(t + 0.22, 0.26, 500, 0.8, 0.16, 'lowpass'); tone(t + 0.42, 95, 0.16, 0.22, 'triangle') } },
  whole() { if (live()) { const t = now(); [60, 64, 67, 72, 76, 79].forEach((m, i) => bar(t + i * 0.085, m, 0.14, 1.6)); bell(t + 0.6, 1568, 0.06) } },
  back() { if (live()) { const t = now(); for (let i = 0; i < 12; i++) { const at = t + i * 0.05; hiss(at, 0.035, 4300 - i * 200, 1.2, 0.06); if (i % 2 === 0) bar(at, step(8 - i / 2, 57), 0.09, 0.7) } tone(t + 0.62, 98, 0.4, 0.18) } },
  stamp() { if (live()) { const t = now(); tone(t, 88, 0.14, 0.34, 'triangle'); hiss(t, 0.06, 420, 0.8, 0.3) } },
}

// A quiet tune for the film, played on the same wooden bars. It follows four chords and leaves room for the counter.
let stopTune: (() => void) | null = null
export function tune(seconds: number) {
  level = 2.7
  on = true // the film has sound, whatever was chosen on the page
  wake()
  if (!ctx) return
  out.gain.value = on ? level : 0
  stopTune?.()
  const bus = ctx.createGain()
  bus.gain.setValueAtTime(0.0001, ctx.currentTime)
  bus.gain.exponentialRampToValueAtTime(0.5, ctx.currentTime + 2.5)
  const soft = ctx.createBiquadFilter()
  soft.type = 'lowpass'
  soft.frequency.value = 2400
  bus.connect(soft).connect(out)
  const beat = 60 / 92
  const chords = [[48, 60, 64, 67, 71], [45, 57, 60, 64, 67], [41, 57, 60, 65, 69], [43, 55, 59, 62, 69]]
  const note = (t: number, midi: number, v: number, len: number, kind: 'bar' | 'pad' | 'bass') => {
    const f = 440 * Math.pow(2, (midi - 69) / 12)
    const o = ctx!.createOscillator(), g = ctx!.createGain()
    o.type = kind === 'bass' ? 'triangle' : 'sine'
    o.frequency.value = f
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(v, t + (kind === 'pad' ? len * 0.4 : 0.006))
    g.gain.exponentialRampToValueAtTime(0.0001, t + len)
    o.connect(g).connect(bus)
    if (kind !== 'bass') g.connect(room)
    o.start(t)
    o.stop(t + len + 0.1)
    if (kind === 'bar') { const h = ctx!.createOscillator(), hg = ctx!.createGain(); h.frequency.value = f * 4; hg.gain.setValueAtTime(v * 0.25, t); hg.gain.exponentialRampToValueAtTime(0.0001, t + 0.18); h.connect(hg).connect(bus); h.start(t); h.stop(t + 0.2) }
  }
  const start = ctx.currentTime + 0.1
  let bars = 0
  const first = [1, 3, 2, 4, 3, 2, 4, 3], second = [1, 2, 4, 2, 3, 4, 2, 4]
  // A small song on top once the customers are in: [beat, note] over four bars, then gone again.
  const song: [number, number][][] = [[[0, 79], [1.5, 76], [2, 74], [3, 72]], [[0, 76], [1.5, 72], [2.5, 69]], [[0, 77], [1, 76], [2, 74], [3, 69]], [[0, 74], [1.5, 71], [2.5, 67], [3.5, 69]]]
  const last = Math.floor((seconds - 4) / (4 * beat))
  const plan = () => {
    while (start + bars * 4 * beat < ctx!.currentTime + 1.5) {
      const t = start + bars * 4 * beat
      if (bars > last) return
      if (bars === last) {
        // Home.
        note(t, 48, 0.2, 4, 'bass')
        ;[60, 64, 67, 72, 76].forEach((m, i) => note(t + i * 0.07, m, 0.07, 3.2, 'bar'))
        bars++
        return
      }
      const c = chords[bars % 4]
      const pattern = bars >= 8 && bars < 18 ? second : first
      if (bars >= 10 && bars < 18) for (const [b, m] of song[bars % 4]) note(t + b * beat, m, 0.085, 1.1, 'bar')
      note(t, c[0], 0.2, beat * 3.6, 'bass')
      if (bars % 2 === 1) note(t + beat * 2.5, c[0] + 7, 0.1, beat * 1.2, 'bass')
      for (const n of c.slice(1)) note(t, n, 0.028, beat * 4.4, 'pad')
      if (bars >= 1) pattern.forEach((k, i) => { if (!(i === 5 && bars % 2)) note(t + i * beat * 0.5 + (i % 2 ? 0.018 : 0), c[k] + 12, 0.055 + (i === 0 ? 0.03 : 0) + Math.random() * 0.015, 0.8, 'bar') })
      if (bars >= 4) for (let i = 0; i < 8; i++) {
        const s = ctx!.createBufferSource(), f = ctx!.createBiquadFilter(), g = ctx!.createGain()
        const at = t + i * beat * 0.5
        s.buffer = noise; f.type = 'highpass'; f.frequency.value = 7000
        g.gain.setValueAtTime(i % 2 ? 0.03 : 0.014, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.05)
        s.connect(f).connect(g).connect(bus); s.start(at, Math.random(), 0.07)
      }
      bars++
    }
  }
  plan()
  const timer = setInterval(plan, 300)
  const end = setTimeout(() => stopTune?.(), seconds * 1000)
  stopTune = () => {
    clearInterval(timer)
    clearTimeout(end)
    bus.gain.setTargetAtTime(0.0001, ctx!.currentTime, 0.8)
    stopTune = null
  }
}
export const hush = () => stopTune?.()
