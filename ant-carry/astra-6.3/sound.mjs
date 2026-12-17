// Small procedural score and contact sounds. No audio decisions feed back
// into the colony. Timings are in audio seconds, even at high playback rates.
import { width } from './physics.mjs'
const chords = [
  [38, 45, 53, 57, 60, 64, 69, 72, 76],
  [43, 50, 55, 59, 62, 64, 69, 71, 74],
  [41, 48, 53, 57, 60, 64, 67, 72, 76],
  [36, 43, 52, 55, 60, 62, 67, 69, 74],
  [34, 41, 53, 57, 60, 65, 69, 72, 77],
  [38, 45, 53, 57, 62, 65, 69, 72, 76],
  [43, 50, 55, 59, 62, 64, 67, 69, 74],
  [33, 45, 52, 57, 62, 64, 67, 69, 76],
]
const motif = [
  [3, -1, 5, 4, -1, 2, 3, -1, 6, -1, 4, -1, 3, 4, -1, -1],
  [2, 4, -1, 5, 6, -1, 4, -1, 3, -1, 2, -1, 5, -1, 4, 2],
  [-1, 2, 4, -1, 6, -1, 7, 6, -1, 5, -1, 4, -1, 3, -1, -1],
  [4, -1, -1, 3, -1, -1, 4, 2, 5, -1, 6, 4, -1, -1, 2, -1],
]
export class Soundscape {
  constructor() {
    const ctx = (this.ctx = new AudioContext())
    this.enabled = true
    const master = (this.master = ctx.createGain())
    master.gain.value = 0.0001
    const compressor = ctx.createDynamicsCompressor()
    compressor.threshold.value = -16
    compressor.ratio.value = 3
    compressor.attack.value = 0.006
    master.connect(compressor).connect(ctx.destination)
    const room = ctx.createConvolver()
    room.buffer = this.noise(1.85, 2, (t) => Math.pow(1 - t, 4) * 0.8)
    const wet = ctx.createGain()
    wet.gain.value = 0.43
    room.connect(wet).connect(master)
    this.room = room
    const foley = (this.foley = ctx.createStereoPanner())
    foley.connect(master)
    foley.connect(room)
    // Footfall clusters and the low scrape of a moving load.
    this.feet = this.loop(
      this.noise(3.1, 1, (t) => {
        const phase = t * 3.1
        const pulse = Math.sin(phase * 71) + Math.sin(phase * 163) + Math.sin(phase * 287)
        return 0.012 + Math.max(0, pulse - 1.55) ** 3
      }),
      3600,
      1.15,
    )
    this.grit = this.loop(
      this.noise(4.4, 1, (t) => 0.6 + 0.16 * Math.sin(t * 64) + 0.24 * Math.sin(t * 222)),
      570,
      0.9,
    )
    this.air = this.loop(
      this.noise(4.6, 1, (t) => 0.55 + 0.45 * Math.sin(t * 29)),
      2450,
      0.35,
    )
    this.next = 0
    this.tick = 0
    this.lastHit = -1
  }
  noise(duration, channels, env) {
    const ctx = this.ctx
    const buf = ctx.createBuffer(channels, (ctx.sampleRate * duration) | 0, ctx.sampleRate)
    for (let i = 0; i < channels; i++) {
      const data = buf.getChannelData(i)
      for (let j = 0; j < data.length; j++) data[j] = (Math.random() * 2 - 1) * env(j / data.length)
    }
    return buf
  }
  loop(buffer, f, q) {
    const ctx = this.ctx,
      source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain()
    source.buffer = buffer
    source.loop = true
    filter.type = 'bandpass'
    filter.frequency.value = f
    filter.Q.value = q
    gain.gain.value = 0
    source.connect(filter).connect(gain).connect(this.foley)
    source.start()
    return { source, filter, gain: gain.gain }
  }
  volume(on) {
    const ctx = this.ctx
    this.enabled = on
    if (on && ctx.state !== 'running') ctx.resume().catch(() => {})
    this.master.gain.setTargetAtTime(on ? 1.65 : 0, ctx.currentTime, 0.075)
  }
  tone(out, t, f, vol, attack, length, sweep = 0) {
    const ctx = this.ctx,
      osc = ctx.createOscillator(),
      gain = ctx.createGain()
    osc.frequency.setValueAtTime(f + sweep, t)
    if (sweep) osc.frequency.exponentialRampToValueAtTime(f, t + attack + 0.024)
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(vol, t + attack)
    gain.gain.exponentialRampToValueAtTime(0.00001, t + attack + length)
    osc.connect(gain).connect(out)
    osc.start(t)
    osc.stop(t + attack + length + 0.01)
  }
  note(pitch, t, level, duration = 1.8, pan = 0, pad = false) {
    const f = 440 * 2 ** ((pitch - 69) / 12)
    const stereo = this.ctx.createStereoPanner()
    stereo.pan.value = pan
    stereo.connect(this.room)
    stereo.connect(this.master)
    if (pad) {
      this.tone(stereo, t, f, level, 0.57, 6.5)
      this.tone(stereo, t, f * 1.0029, level * 0.6, 0.8, 6)
      return
    }
    // Warm short pluck with an inharmonic attack and a long, quiet tail.
    for (const [ratio, amp, decay] of [
      [1, 1, 1],
      [2.002, 0.31, 0.55],
      [3.008, 0.14, 0.3],
      [4.37, 0.062, 0.117],
    ]) {
      this.tone(stereo, t, f * ratio, level * amp, 0.005, duration * decay, ratio * 4)
    }
  }
  playTick(i, t, movement) {
    const bar = Math.floor(i / 16) % chords.length,
      beat = i % 16
    const chord = chords[bar]
    if (beat === 0) {
      this.note(chord[0], t, 0.127, 3.55, -0.08)
      this.note(chord[2], t, 0.035, 5, -0.46, true)
      this.note(chord[4], t + 0.06, 0.024, 5, 0.49, true)
    }
    if (beat === 6 || beat === 10) this.note(chord[1], t, 0.048, 1.6, 0.13)
    const m = motif[bar % 4][beat]
    if (m >= 0) {
      this.note(
        chord[m],
        t,
        (beat % 2 ? 0.041 : 0.06) + 0.011 * movement,
        1.85 + 0.3 * movement,
        (m - 4) * 0.14,
      )
    } else if (movement > 0.53 && beat % 2 && beat !== 15) {
      this.note(chord[6 + ((beat + bar) % 3)], t + 0.042, 0.019, 1.05, 0.46)
    }
  }
  update(colony, paused, impact, cleared, zoom) {
    const ctx = this.ctx,
      now = ctx.currentTime
    if (!this.enabled || ctx.state !== 'running') return
    const B = colony.body
    const v = Math.min(1, Math.hypot(B.vx, B.vy, B.w * 76) / 105)
    const pan = (B.x / width - 0.5) * 1.2
    const active = !(paused || colony.done)
    this.foley.pan.setTargetAtTime(pan, now, 0.18)
    this.grit.source.playbackRate.setTargetAtTime(0.55 + 0.85 * v, now, 0.055)
    this.grit.gain.setTargetAtTime(active ? 0.137 * v : 0, now, 0.064)
    this.air.gain.setTargetAtTime(active ? 0.014 * v : 0, now, 0.09)
    this.feet.gain.setTargetAtTime(
      active ? 0.045 * Math.sqrt(colony.ants.length / 72) * zoom ** 0.5 : 0,
      now,
      0.15,
    )
    if (cleared) {
      const notes = colony.done ? [50, 57, 62, 65, 69, 76, 81] : [62, 69, 74]
      notes.forEach((p, i) => this.note(p, now + 0.107 * i, 0.094 - 0.007 * i, 3.8, pan))
    }
    if (!active) return
    if (impact > 9 && now - this.lastHit > 0.14) {
      this.lastHit = now
      const vol = Math.min(0.21, impact * 0.004)
      this.tone(this.foley, now, 140, vol, 0.001, 0.34, 60)
      this.tone(this.foley, now, 310, vol * 0.38, 0.001, 0.19, 75)
      this.tone(this.foley, now, 842, vol * 0.18, 0.001, 0.075)
      this.tone(this.foley, now, 1638, vol * 0.09, 0.001, 0.06)
    }
    if (this.next < now - 0.02) this.next = now + 0.01
    while (this.next < now + 0.11) {
      this.playTick(this.tick++, this.next, v)
      this.next += 0.305
    }
  }
}
