import { BEAT, random } from './course.js'

// Lines are in scale degrees. The sound of a coin completes the melody.
const themes = [
  [2, 4, 5, 3, 2, 1, 0, 1, 2, 3, 4, 6, 5, 3, 2, 1, 0, 2, 1, 3, 2, 1, 0, -2],
  [4, 5, 7, 6, 4, 3, 2, 4, 3, 2, 1, -1, 0, 1, 3, 4, 3, 5, 4, 6, 5, 4, 3, 1],
  [0, 1, 3, 4, 2, 1, 0, -1, 0, 2, 4, 5, 6, 4, 5, 3, 2, 4, 3, 2, 0, 1, -2, -1],
  [5, 4, 3, 1, 0, 2, 3, 1, 2, 3, 5, 6, 7, 6, 5, 4, 3, 1, 0, 1, 3, 2, 1, 0]
]
const chords = [
  [38, 45, 54, 57, 64],
  [35, 42, 50, 57, 62],
  [31, 38, 47, 57, 62],
  [33, 40, 50, 57, 64],
  [40, 47, 55, 59, 66],
  [42, 49, 57, 61, 64]
]
const bars = [
  [0, 1, 2, 3, 2, 3],
  [1, 5, 2, 0, 4, 3],
  [4, 1, 2, 3, 0, 3],
  [2, 0, 1, 5, 2, 3]
]
const notes = [62, 64, 66, 69, 71]
const hz = (n) => 440 * Math.pow(2, (n - 69) / 12)
const degree = (d) => hz(notes[(d + 10) % 5] + 12 * Math.floor(d / 5))
export class Sound {
  constructor() {
    this.rng = random(567)
    this.muted = false
  }
  init() {
    if (!window.AudioContext) return
    if (!this.ac) {
      const ac = (this.ac = new AudioContext({ latencyHint: 'interactive' }))
      const master = (this.master = ac.createGain())
      master.gain.value = this.muted ? 0 : 0.85
      const comp = ac.createDynamicsCompressor()
      comp.threshold.value = -17
      comp.knee.value = 10
      comp.ratio.value = 3
      comp.attack.value = 0.003
      comp.release.value = 0.185
      const output = ac.createGain()
      output.gain.value = 1.26
      master.connect(comp).connect(output).connect(ac.destination)
      const noise = (this.noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate))
      const data = noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = this.rng() * 2 - 1
      // A short stereo room followed by two quiet tempo delays.
      const ir = ac.createBuffer(2, ac.sampleRate * 1.45, ac.sampleRate)
      for (let ch = 0; ch < 2; ch++) {
        let impulse = ir.getChannelData(ch)
        for (let i = 0; i < impulse.length; i++) {
          impulse[i] = (this.rng() * 2 - 1) * Math.exp((-6.6 * i) / impulse.length) * Math.min(1, i / 620)
        }
      }
      const room = ac.createConvolver()
      room.buffer = ir
      const send = (this.send = ac.createGain())
      send.gain.value = 0.24
      send.connect(room).connect(master)
      for (let k = 0; k < 2; k++) {
        const delay = ac.createDelay(),
          gain = ac.createGain(),
          pan = ac.createStereoPanner()
        delay.delayTime.value = BEAT * (0.75 + 0.5 * k)
        pan.pan.value = k ? 0.63 : -0.63
        gain.gain.value = k ? 0.31 : 0.47
        send.connect(delay).connect(gain).connect(pan).connect(master)
      }
    }
    if (this.ac.state === 'suspended') this.ac.resume().catch(() => {})
  }
  level(mute, paused) {
    this.muted = mute || paused
    if (!this.ac) return
    this.master.gain.setTargetAtTime(this.muted ? 0 : 0.85, this.ac.currentTime, 0.022)
  }
  play(node, end, t, d, v, attack, pan, wet) {
    const ac = this.ac
    const gain = ac.createGain(),
      p = ac.createStereoPanner()
    p.pan.value = pan
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(v, t + attack)
    gain.gain.exponentialRampToValueAtTime(0.00008, t + d)
    end.connect(gain).connect(p).connect(this.master)
    if (wet) p.connect(this.send)
    node.start(t)
    node.stop(t + d + 0.02)
  }
  tone(t, freq, d, v, pan = 0, shape = 'sine', to = 0, attack = 0.004, wet = true) {
    const wave = this.ac.createOscillator()
    wave.type = shape
    wave.frequency.setValueAtTime(freq, t)
    if (to) wave.frequency.exponentialRampToValueAtTime(to, t + d * 0.63)
    this.play(wave, wave, t, d, v, attack, pan, wet)
  }
  air(t, freq, end, d, v, pan = 0, q = 0.81) {
    const src = this.ac.createBufferSource(),
      filter = this.ac.createBiquadFilter()
    src.buffer = this.noise
    src.loop = true
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(freq, t)
    filter.frequency.exponentialRampToValueAtTime(end, t + d)
    filter.Q.value = q
    src.connect(filter)
    this.play(src, filter, t, d, v, 0.009, pan, false)
  }
  pluck(t, f, d, v, pan) {
    this.tone(t, f, d, v, pan, 'triangle', f * 0.998)
    this.tone(t, f * 2.008, d * 0.66, v * 0.28, pan)
    this.tone(t, f * 3.012, d * 0.25, v * 0.13, pan)
    this.tone(t, f * 4.18, 0.095, v * 0.055, pan)
    this.air(t, f * 3, f, 0.11, v * 0.3, pan)
  }
  beat(n, x, hit = {}, bonus = false) {
    if (!this.ac || this.muted) return
    // In browsers that require a click for audio, avoid queuing a whole
    // song at time zero while the user is playing with the mouse.
    if (n > 0 && this.ac.state === 'suspended') return
    const t = this.ac.currentTime + 0.006,
      s = Math.floor(n / 24) % 4,
      b = n % 24
    const line = themes[s],
      chord = chords[bars[s][Math.floor(b / 4)]]
    const f = degree(line[b]),
      side = x * 0.15
    // Round low drum, the knock of the marble, the higher ceramic partials.
    this.tone(t, 140, n % 2 ? 0.182 : 0.312, n % 2 ? 0.17 : 0.29, 0, 'sine', 49, 0.003, false)
    this.tone(t, 388, 0.101, 0.104, side, 'sine', 218)
    this.tone(t, 1520, 0.073, 0.042, side, 'sine', 1370)
    this.air(t, 3200, 460, 0.131, 0.081, side)
    this.tone(t + 0.014, f * 2.728, 0.141, 0.021, side)
    this.air(t + 0.049, 610, 1610, 0.4, 0.028, side)
    this.pluck(t + 0.009, f, 0.84, hit.coin ? 0.142 : 0.092, side)
    if (hit.coin) {
      this.tone(t + 0.023, 2 * f, 0.54, 0.064, side)
      this.tone(t + 0.031, 3 * f, 0.42, 0.023, side)
      this.tone(t + 0.064, 4 * f, 0.26, 0.014, side)
    }
    if (bonus) {
      for (let j = 1; j <= 3; j++) this.pluck(t + 0.092 * j, degree(4 + j), 0.64, 0.063, j * 0.34 - 0.66)
    }
    if (hit.edge) {
      this.air(t, 5200, 420, 0.35, 0.097, side)
      this.tone(t + 0.034, 339, 0.24, 0.09, side, 'sine', 1280)
    }
    // A sustained answer to each four-note phrase.
    if (b % 4 === 0) {
      for (let i = 2; i <= 4; i++) {
        let h = hz(chord[i])
        this.tone(t, h, 3.74, 0.054, (i - 3) * 0.64, 'triangle', h * 1.002, 0.32)
        this.tone(t, h * 0.996, 3.95, 0.032, (3 - i) * 0.63, 'sine', h * 0.993, 0.44)
      }
    }
    if (b % 2 === 0) {
      const bass = hz(chord[b % 4 === 2 && b > 7 ? 1 : 0])
      this.tone(t, bass, 1.38, 0.163, 0, 'sine', bass * 0.995, 0.018, false)
      this.tone(t, bass * 2, 0.74, 0.056, -0.1, 'triangle', bass * 1.005 * 2, 0.01)
    }
    if (b % 2 === 1 || s === 1) {
      this.air(t + 0.5 * BEAT, 4900, 7400, 0.127, 0.037, 0.19)
      if (s === 1 || b > 13) this.air(t + 0.75 * BEAT, 3100, 5300, 0.085, 0.022, -0.23)
    }
    if ([1, 3, 6, 9, 12, 14, 15, 17, 19, 21, 22].includes(b)) {
      const ans = degree(line[b] + (s === 2 ? 2 : -2))
      this.pluck(t + 0.5 * BEAT, ans, 0.73, 0.068, -0.42)
    }
    if (b === 0 && n > 0) {
      this.tone(t, deg(0), 3.32, 0.073, 0.5)
      this.tone(t, deg(1), 3.1, 0.05, -0.5)
      this.air(t, 6100, 420, 1.34, 0.067)
    }
    function deg(i) {
      return hz(chord[i] + 24)
    }
  }
  miss(thorn) {
    if (!this.ac || this.muted || this.ac.state === 'suspended') return
    let t = this.ac.currentTime
    if (thorn) {
      this.tone(t, 253, 0.35, 0.15, 0, 'triangle', 51)
      this.tone(t, 475, 0.24, 0.121, 0, 'triangle', 94)
      this.air(t, 7200, 310, 0.265, 0.192)
    }
    this.tone(t, 422, thorn ? 0.55 : 0.26, 0.137, 0, 'sine', 71)
  }
  splash() {
    if (!this.ac || this.muted || this.ac.state === 'suspended') return
    let t = this.ac.currentTime
    this.air(t, 1120, 412, 0.67, 0.25)
    this.air(t + 0.065, 4560, 1170, 0.52, 0.146)
    this.tone(t, 103, 0.52, 0.25, 0, 'sine', 33)
    for (let i = 0; i < 9; i++) {
      let f = this.rng() * 588 + 184
      this.tone(t + this.rng() * 0.343, f, 0.132, 0.074, this.rng() - 0.5, 'sine', f * 2, 0.008)
    }
  }
}
