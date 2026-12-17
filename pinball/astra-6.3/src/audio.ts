import type { Game, GameEvent } from './physics'
import { clamp, MID } from './table'

const note = (n: number) => 440 * 2 ** ((n - 69) / 12)
const beat = 60 / 118
// Four sixteenths to the beat. Voicings in MIDI semitones.
const verse = [
  [33, 57, 60, 64, 71],
  [33, 57, 60, 64, 69],
  [29, 53, 60, 64, 69],
  [29, 53, 60, 65, 69],
  [36, 55, 60, 64, 67],
  [36, 55, 60, 64, 71],
  [31, 55, 59, 62, 69],
  [31, 55, 59, 62, 67],
]
const bridge = [
  [29, 53, 57, 60, 64],
  [31, 55, 59, 62, 67],
  [33, 57, 60, 64, 69],
  [33, 57, 60, 64, 67],
  [29, 53, 57, 60, 64],
  [31, 55, 59, 62, 67],
  [28, 56, 59, 64, 68],
  [28, 56, 59, 62, 68],
]
const hook = [
  [0, 76, 5],
  [6, 79, 2],
  [9, 76, 3],
  [12, 72, 4],
  [16, 69, 6],
  [23, 72, 2],
  [26, 76, 5],
  [32, 74, 3],
  [36, 72, 6],
  [44, 69, 3],
  [48, 67, 3],
  [52, 69, 7],
  [61, 72, 2],
  [64, 76, 5],
  [70, 79, 2],
  [73, 81, 6],
  [80, 79, 5],
  [86, 76, 4],
  [92, 72, 2],
  [96, 74, 6],
  [104, 71, 4],
  [110, 67, 4],
  [116, 69, 3],
  [120, 71, 3],
  [124, 74, 3],
]
export class AudioRack {
  ctx: AudioContext
  master: GainNode
  music: GainNode
  fx: GainNode
  noise: AudioBuffer
  echo: DelayNode
  roll: GainNode
  rollPan: StereoPannerNode
  rollFilter: BiquadFilterNode
  next = 0
  step = 0
  started = false
  muted = false
  timer: number
  constructor() {
    const c = (this.ctx = new AudioContext({ latencyHint: 'interactive' }))
    const limiter = c.createDynamicsCompressor()
    limiter.threshold.value = -10
    limiter.knee.value = 6
    limiter.ratio.value = 7
    limiter.attack.value = 0.003
    limiter.release.value = 0.15
    limiter.connect(c.destination)
    this.master = c.createGain()
    this.master.gain.value = 0.88
    this.master.connect(limiter)
    this.music = c.createGain()
    this.music.gain.value = 0.6
    this.music.connect(this.master)
    this.fx = c.createGain()
    this.fx.gain.value = 0.86
    this.fx.connect(this.master)
    const echo = (this.echo = c.createDelay(1)),
      feedback = c.createGain()
    echo.delayTime.value = beat * 0.75
    feedback.gain.value = 0.27
    const lp = c.createBiquadFilter()
    lp.frequency.value = 3500
    echo.connect(lp).connect(feedback)
    feedback.connect(echo)
    feedback.connect(this.music)
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)
    const samples = this.noise.getChannelData(0)
    for (let j = 0; j < samples.length; j++) samples[j] = Math.random() * 2 - 1
    const rollSource = c.createBufferSource()
    this.roll = c.createGain()
    this.rollPan = c.createStereoPanner()
    this.rollFilter = c.createBiquadFilter()
    this.rollFilter.type = 'bandpass'
    this.rollFilter.Q.value = 1.9
    rollSource.buffer = this.noise
    rollSource.loop = true
    rollSource.connect(this.rollFilter).connect(this.roll).connect(this.rollPan).connect(this.fx)
    this.roll.gain.value = 0
    rollSource.start()
    this.timer = window.setInterval(() => this.schedule(), 36)
  }
  play() {
    const c = this.ctx
    if (c.state === 'suspended') void c.resume()
    if (!this.started) {
      this.started = true
      this.next = c.currentTime + 0.055
      this.schedule()
    }
  }
  levels(muted: boolean, music: boolean, paused: boolean) {
    this.muted = muted
    const t = this.ctx.currentTime
    this.master.gain.setTargetAtTime(muted ? 0 : paused ? 0.13 : 0.88, t, 0.05)
    this.music.gain.setTargetAtTime(music ? 0.65 : 0, t, 0.07)
    if (paused) this.roll.gain.setTargetAtTime(0, t, 0.04)
  }
  route(n: AudioNode, pan: number, dest: AudioNode, echo = false) {
    const p = this.ctx.createStereoPanner()
    p.pan.value = clamp(pan, -1, 1)
    n.connect(p).connect(dest)
    if (echo) p.connect(this.echo)
  }
  tone(
    t: number,
    f: number,
    end: number,
    dur: number,
    amp: number,
    type: OscillatorType,
    pan: number,
    dest: AudioNode,
    attack = 0.002,
    cut = 0,
    echo = false,
    hold = 0,
  ) {
    const c = this.ctx,
      o = c.createOscillator(),
      v = c.createGain()
    o.type = type
    o.frequency.setValueAtTime(f, t)
    if (end !== f) o.frequency.exponentialRampToValueAtTime(end, t + dur * 0.77)
    v.gain.setValueAtTime(0, t)
    v.gain.linearRampToValueAtTime(amp, t + attack)
    if (hold) v.gain.setValueAtTime(amp * 0.8, t + hold)
    v.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    if (cut) {
      const filter = c.createBiquadFilter()
      filter.frequency.setValueAtTime(cut, t)
      filter.frequency.exponentialRampToValueAtTime(cut * 0.3, t + dur)
      o.connect(filter).connect(v)
    } else o.connect(v)
    this.route(v, pan, dest, echo)
    o.start(t)
    o.stop(t + dur + 0.02)
  }
  hiss(
    t: number,
    f: number,
    dur: number,
    amp: number,
    pan: number,
    dest: AudioNode,
    kind: BiquadFilterType = 'bandpass',
    attack = 0.002,
  ) {
    const c = this.ctx,
      o = c.createBufferSource(),
      filter = c.createBiquadFilter(),
      v = c.createGain()
    o.buffer = this.noise
    filter.type = kind
    filter.frequency.value = f
    filter.Q.value = 0.75
    v.gain.setValueAtTime(0, t)
    v.gain.linearRampToValueAtTime(amp, t + attack)
    v.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(filter).connect(v)
    this.route(v, pan, dest)
    o.start(t, Math.random() * 0.35)
    o.stop(t + dur)
  }
  schedule() {
    const c = this.ctx
    if (!this.started || c.state !== 'running') return
    if (this.next < c.currentTime - 0.02) this.next = c.currentTime + 0.01
    while (this.next < c.currentTime + 0.155) {
      const t = this.next,
        k = this.step++ % 512,
        s = k % 16,
        bar = k >> 4
      this.next += beat / 4
      const [root, ...chord] = (bar >= 16 && bar < 24 ? bridge : verse)[bar % 8]
      const m = this.music,
        space = bar >= 16 && bar < 20
      if (s === 0) {
        chord.forEach((n, i) => {
          for (const d of [-1, 1])
            this.tone(
              t,
              note(n) * 2 ** (d / 175),
              note(n) * 2 ** (d / 175),
              beat * 5,
              0.024,
              'sawtooth',
              d * 0.53,
              m,
              0.16 + i * 0.07,
              1100,
              false,
              beat * 3.36,
            )
        })
        if (bar % 8 === 0) this.hiss(t, 5700, 1.58, 0.17, 0.31, m, 'highpass')
      }
      if (!space && (s % 4 === 0 || (s === 14 && bar % 4 === 3))) {
        this.tone(t, 138, 38, 0.4, 0.64, 'sine', 0, m)
        this.tone(t, 2660, 50, 0.052, 0.14, 'triangle', 0, m)
      }
      if (s % 8 === 4 && (!space || s === 12)) {
        this.tone(t, 222, 134, 0.22, 0.3, 'triangle', 0, m)
        this.hiss(t, 1850, 0.29, 0.34, 0, m)
        this.hiss(t + 0.015, 3800, 0.23, 0.27, -0.14, m)
        this.hiss(t + 0.036, 2800, 0.38, 0.13, 0.33, m)
      }
      if (s % 2 === 0 || bar % 4 === 3) {
        const off = s % 4 === 2
        this.hiss(t, 8900, off ? 0.18 : 0.057, off ? 0.138 : 0.083, ((s % 8) - 4) * 0.12, m, 'highpass')
      }
      if ((s % 2 === 0 || ((s === 7 || s === 15) && bar % 2)) && (!space || s % 4 === 2)) {
        const n = note(root + ([6, 12, 15].includes(s) ? 12 : 0))
        this.tone(t, n, n, beat * 0.54, 0.19, 'sawtooth', 0, m, 0.007, 580, false, 0.071)
        this.tone(t, n, n, beat * 0.49, 0.18, 'sine', 0, m, 0.006, 0, false, 0.064)
      }
      if ((s % 2 === 1 || s === 10) && bar % 8 !== 7) {
        const n = chord[[0, 1, 2, 1, 3, 2, 1, 3][s >> 1]] + 12
        this.tone(t, note(n), note(n), 0.32, 0.051, 'square', s % 4 < 2 ? -0.52 : 0.52, m, 0.008, 2130, true)
      }
      if ((bar >= 8 && bar < 16) || bar >= 24 || bar < 4) {
        const h = hook.find(([start]) => start === k % 128)
        if (h) {
          const n = note(h[1] - (bar < 4 ? 12 : 0))
          for (const d of [0.996, 1.004])
            this.tone(
              t,
              n * d,
              n * d,
              (h[2] * beat) / 4 + 0.25,
              0.065,
              'sawtooth',
              d < 1 ? -0.22 : 0.22,
              m,
              0.023,
              3100,
              true,
              ((h[2] * beat) / 4) * 0.79,
            )
        }
      }
      if (bar % 8 === 7 && s === 4) this.hiss(t, 3600, beat * 3, 0.17, 0, m, 'bandpass', beat * 2.87)
    }
  }
  rolling(g: Game) {
    const b = g.balls[0]
    const v = b && !b.served ? Math.min(1, Math.hypot(b.vx, b.vy) / 1400) : 0
    const t = this.ctx.currentTime
    this.roll.gain.setTargetAtTime(v * (b && b.ramp >= 0 ? 0.28 : 0.12), t, 0.04)
    this.rollFilter.frequency.setTargetAtTime(130 + v * 400, t, 0.04)
    this.rollPan.pan.setTargetAtTime(b ? (b.x - MID) / 490 : 0, t, 0.03)
  }
  hit(e: GameEvent) {
    if (this.muted || !this.started) return
    const t = this.ctx.currentTime,
      pan = (e.x - MID) / 505,
      m = this.fx
    const blip = (
      hz: number,
      end: number,
      dur: number,
      vol: number,
      type: OscillatorType = 'sine',
      off = 0,
    ) => this.tone(t + off, hz, end, dur, vol, type, pan, m)
    const click = (f: number, d: number, v: number) => this.hiss(t, f, d, v, pan, m)
    const chord = (notes: number[], dt = 0.062) => {
      notes.forEach((n, i) => {
        blip(note(n), note(n), 0.42, 0.165, 'triangle', i * dt)
        blip(note(n + 12), note(n + 12), 0.23, 0.035, 'sine', i * dt)
      })
    }
    const force = clamp(e.value / 1000, 0.15, 1)
    switch (e.type) {
      case 'pull':
        blip(110, 350, 0.63, 0.05, 'triangle')
        click(800, 0.17, 0.19)
        break
      case 'launch':
        click(1700, 0.28, 0.54)
        blip(197, 45, 0.28, 0.45)
        blip(390, 1190, 0.29, 0.09, 'triangle')
        break
      case 'release':
        click(698, 0.07, 0.29)
        blip(178, 103, 0.126, 0.16, 'triangle')
        break
      case 'flip':
        click(1160, 0.086, 0.48)
        click(3900, 0.038, 0.39)
        blip(194, 56, 0.18, 0.35)
        blip(830, 270, 0.054, 0.16, 'triangle')
        break
      case 'bat':
      case 'rubber':
        blip(194, 71, 0.143, 0.29 * force)
        click(1470, 0.065, 0.45 * force)
        break
      case 'clack':
      case 'metal':
        click(3200, 0.078, 0.32 * force)
        blip(1760, 1650, 0.19, 0.069 * force)
        blip(650, 410, 0.12, 0.15 * force)
        break
      case 'pop': {
        const n = [72, 76, 79][Number(e.key.slice(3)) % 3]
        click(980, 0.095, 0.33)
        blip(251, 58, 0.177, 0.42)
        blip(note(n), note(n), 0.29, 0.137, 'triangle')
        blip(note(n + 12), note(n + 12), 0.22, 0.072)
        break
      }
      case 'target':
        click(1880, 0.085, 0.47)
        chord([76, 81], 0.048)
        break
      case 'sling':
        click(1580, 0.098, 0.32)
        blip(410, 89, 0.23, 0.24, 'triangle')
        break
      case 'roll':
        chord([69, 72])
        break
      case 'lane':
        chord([76, 79, 84])
        break
      case 'scoop':
      case 'ramp':
        chord(e.label === 'JACKPOT' ? [72, 76, 79, 81, 84, 88, 91] : [69, 72, 76, 81])
        break
      case 'eject':
        click(770, 0.1, 0.48)
        blip(210, 85, 0.15, 0.36)
        break
      case 'skill':
      case 'bonus':
        chord([69, 76, 81, 88], 0.11)
        break
      case 'multi':
        this.hiss(t, 2080, 1.2, 0.32, 0, m, 'bandpass', 0.38)
        chord([57, 60, 64, 67, 69, 72, 76, 79, 81, 84, 88, 93], 0.085)
        break
      case 'lost':
        click(475, 0.25, 0.57)
        blip(101, 38, 0.44, 0.42)
        break
      case 'drain':
        blip(438, 86, 0.62, 0.17, 'triangle')
        break
      case 'save':
        chord([64, 69, 72, 76])
        break
      case 'over':
        chord([76, 72, 67, 64, 57], 0.18)
        break
      case 'nudge':
        click(535, 0.31, 0.5)
        if (e.label) blip(113, 71, 0.4, 0.14, 'sawtooth')
        break
    }
  }
}
