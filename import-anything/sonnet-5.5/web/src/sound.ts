// Every sound is made here, from nothing: small wooden notes, paper, keys — and a tune for the film.

let ctx: AudioContext | null = null
let master: GainNode
let fx: GainNode
let tune: GainNode
let room: ConvolverNode
let muted = false
const LOUD = 2.6
try {
  muted = localStorage.getItem('foxglove-mute') === '1'
} catch {}

export const isMuted = () => muted
export function setMuted(m: boolean) {
  muted = m
  try {
    localStorage.setItem('foxglove-mute', m ? '1' : '0')
  } catch {}
  if (ctx) master.gain.value = m ? 0 : 0.9
}

function audio(): AudioContext | null {
  if (!ctx) {
    try {
      ctx = new AudioContext()
    } catch {
      return null
    }
    master = ctx.createGain()
    master.gain.value = muted ? 0 : 0.9
    const squash = ctx.createDynamicsCompressor()
    squash.threshold.value = -10
    squash.ratio.value = 8
    squash.attack.value = 0.004
    master.connect(squash).connect(ctx.destination)
    // a small warm room
    room = ctx.createConvolver()
    const len = Math.floor(ctx.sampleRate * 1.6)
    const ir = ctx.createBuffer(2, len, ctx.sampleRate)
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch)
      let seed = 7 + ch
      for (let i = 0; i < len; i++) {
        seed = (seed * 16807) % 2147483647
        d[i] = ((seed / 2147483647) * 2 - 1) * Math.pow(1 - i / len, 3)
      }
    }
    room.buffer = ir
    const wet = ctx.createGain()
    wet.gain.value = 0.22
    room.connect(wet).connect(master)
    fx = ctx.createGain()
    fx.gain.value = 1.5
    fx.connect(master)
    fx.connect(room)
    tune = ctx.createGain()
    tune.gain.value = LOUD
    tune.connect(master)
    tune.connect(room)
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

export function wake() {
  audio()
}

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12)

function note(out: AudioNode, midi: number, at: number, dur: number, vol: number, type: OscillatorType = 'sine', attack = 0.004) {
  const c = ctx!
  const o = c.createOscillator()
  const g = c.createGain()
  o.type = type
  o.frequency.value = hz(midi)
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(vol, at + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  o.connect(g).connect(out)
  o.start(at)
  o.stop(at + dur + 0.05)
}

/** a marimba-like wooden note */
function wood(out: AudioNode, midi: number, at: number, vol: number) {
  note(out, midi, at, 0.55, vol)
  note(out, midi + 24, at, 0.09, vol * 0.25)
  note(out, midi + 12, at, 0.2, vol * 0.12, 'triangle')
}

let noiseBuffer: AudioBuffer | null = null
function noise(at: number, dur: number, vol: number, freq: number, q = 1, sweep?: number) {
  const c = ctx!
  if (!noiseBuffer) {
    noiseBuffer = c.createBuffer(1, c.sampleRate, c.sampleRate)
    const d = noiseBuffer.getChannelData(0)
    let seed = 1
    for (let i = 0; i < d.length; i++) {
      seed = (seed * 48271) % 2147483647
      d[i] = (seed / 2147483647) * 2 - 1
    }
  }
  const src = c.createBufferSource()
  src.buffer = noiseBuffer
  const f = c.createBiquadFilter()
  f.type = 'bandpass'
  f.frequency.setValueAtTime(freq, at)
  if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, at + dur)
  f.Q.value = q
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(vol, at + Math.min(0.02, dur / 4))
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  src.connect(f).connect(g).connect(fx)
  src.start(at, Math.random() * 0.5)
  src.stop(at + dur + 0.05)
}

export type Sfx = 'pick' | 'drop' | 'read' | 'type' | 'click' | 'fix' | 'commit' | 'undo'

export function play(s: Sfx) {
  const c = audio()
  if (!c || muted) return
  const t = c.currentTime + 0.01
  if (s === 'pick') noise(t, 0.16, 0.45, 2400, 1.2, 4200)
  if (s === 'drop') {
    noise(t, 0.22, 0.3, 700, 0.7, 250)
    note(fx, 38, t, 0.3, 0.45)
  }
  if (s === 'read') [72, 76, 79, 83, 84, 88].forEach((n, i) => wood(fx, n, t + i * 0.07, 0.12))
  if (s === 'type') noise(t, 0.035, 0.55 + Math.random() * 0.2, 2600 + Math.random() * 1500, 2.5)
  if (s === 'click') {
    noise(t, 0.03, 0.8, 1800, 3)
    note(fx, 91, t, 0.05, 0.12)
  }
  if (s === 'fix') {
    wood(fx, 79, t, 0.2)
    wood(fx, 84, t + 0.09, 0.22)
  }
  if (s === 'commit') {
    ;[60, 64, 67, 72, 76, 79].forEach((n, i) => wood(fx, n, t + i * 0.055, 0.22))
    note(fx, 48, t, 1.2, 0.2)
    note(fx, 84, t + 0.4, 1.4, 0.08)
  }
  if (s === 'undo') {
    noise(t, 0.6, 0.14, 3000, 1.4, 300)
    ;[79, 76, 72, 67, 64, 60].forEach((n, i) => wood(fx, n, t + i * 0.085, 0.18))
  }
}

/** A minute of unhurried morning-in-the-shop music, scheduled all at once. */
export function playTune(seconds: number) {
  const c = audio()
  if (!c) return
  const beat = 60 / 92
  const bar = beat * 4
  // Fmaj7 – Am7 – Dm9 – Bbmaj7, then home
  const chords = [
    [53, 57, 60, 64],
    [57, 60, 64, 67],
    [50, 57, 60, 64],
    [46, 53, 57, 62],
  ]
  const lines = [
    [0, 76, 1.5, 72, 2, 69, 3, 72],
    [0, 74, 1, 72, 2.5, 76],
    [0, 77, 0.5, 76, 1.5, 72, 3, 69],
    [0, 74, 2, 70, 3.5, 72],
    [0, 81, 1.5, 79, 2, 76, 3, 72],
    [0, 76, 1, 79, 2.5, 72],
    [0, 77, 1.5, 81, 2, 79, 3.5, 76],
    [0, 74, 1, 77, 2, 72],
  ]
  const t0 = c.currentTime + 0.05
  const bars = Math.floor(seconds / bar)
  tune.gain.setValueAtTime(0.0001, t0)
  tune.gain.exponentialRampToValueAtTime(LOUD, t0 + 1.2)
  tune.gain.setValueAtTime(LOUD, t0 + seconds - 3.5)
  tune.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds - 0.3)
  for (let b = 0; b < bars; b++) {
    const at = t0 + b * bar
    const last = b === bars - 1
    const chord = chords[last ? 0 : b % 4]
    for (const n of chord) note(tune, n, at, bar * 1.1, 0.03, 'triangle', 0.35)
    note(tune, chord[0] - 12, at, beat * 1.8, 0.12, 'sine', 0.02)
    if (!last) note(tune, chord[0] - 12, at + beat * 2.5, beat * 1.2, 0.08, 'sine', 0.02)
    // plucked arpeggio
    if (b >= 2 && !last) for (let i = 0; i < 8; i++) wood(tune, chord[[0, 2, 1, 3, 2, 3, 1, 2][i]] + 12, at + i * beat * 0.5, i % 2 ? 0.025 : 0.045)
    if (b >= 4 && !last) {
      const line = lines[b % 8]
      for (let i = 0; i < line.length; i += 2) wood(tune, line[i + 1], at + line[i] * beat, 0.085)
    }
    if (last) [65, 69, 72, 76, 81].forEach((n, i) => wood(tune, n, at + i * 0.11, 0.1))
    // brushed hat
    if (b >= 6 && !last) for (let i = 1; i < 8; i += 2) noise(at + i * beat * 0.5, 0.05, 0.022, 7000, 1.5)
  }
}
