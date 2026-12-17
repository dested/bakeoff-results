// Quiet sounds for the desk, made on the spot with WebAudio: wind that follows the orders,
// a soft note for every paid order, a low tone when Tollgate goes down, a lift when it's back,
// and two bright notes when money is given back. Off unless somebody turns it on (or the film).
import type { Summary } from './desk'

const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21]
const hz = (semi: number, base = 392) => base * Math.pow(2, semi / 12)

class Sound {
  ctx: AudioContext | null = null
  master: GainNode | null = null
  wind: { gain: GainNode; filter: BiquadFilterNode } | null = null
  last: Summary | null = null
  on = false
  noteIx = 0
  windLevel = 0.02
  played = 0

  wanted() {
    try {
      return localStorage.getItem('pw-sound') === '1'
    } catch {
      return false
    }
  }
  want(v: boolean) {
    try {
      localStorage.setItem('pw-sound', v ? '1' : '0')
    } catch {
      /* fine */
    }
    if (v) this.start()
    else this.stop()
  }

  start() {
    this.on = true
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext()
      } catch {
        return
      }
      const ctx = this.ctx
      this.master = ctx.createGain()
      this.master.gain.value = 0.9
      const comp = ctx.createDynamicsCompressor()
      this.master.connect(comp).connect(ctx.destination)
      // Wind: pink-ish noise through a moving band-pass.
      const len = ctx.sampleRate * 4
      const buf = ctx.createBuffer(2, len, ctx.sampleRate)
      for (let ch = 0; ch < 2; ch++) {
        const d = buf.getChannelData(ch)
        let b0 = 0,
          b1 = 0,
          b2 = 0
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1
          b0 = 0.997 * b0 + w * 0.029591
          b1 = 0.985 * b1 + w * 0.032534
          b2 = 0.95 * b2 + w * 0.048056
          d[i] = (b0 + b1 + b2 + w * 0.05) * 0.5
        }
      }
      const src = ctx.createBufferSource()
      src.buffer = buf
      src.loop = true
      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.frequency.value = 500
      filter.Q.value = 0.8
      const gain = ctx.createGain()
      gain.gain.value = 0
      src.connect(filter).connect(gain).connect(this.master)
      src.start()
      this.wind = { gain, filter }
      const gust = () => {
        if (!this.ctx || !this.wind) return
        const t = this.ctx.currentTime
        const g = this.on ? this.windLevel * (0.6 + Math.random() * 0.8) : 0
        this.wind.gain.gain.linearRampToValueAtTime(g, t + 1.6)
        this.wind.filter.frequency.linearRampToValueAtTime(300 + Math.random() * 700 + this.windLevel * 4000, t + 1.6)
        setTimeout(gust, 1500)
      }
      gust()
      const wake = () => void this.ctx?.resume()
      addEventListener('pointerdown', wake)
      addEventListener('keydown', wake)
      const retry = setInterval(() => {
        if (!this.ctx || this.ctx.state === 'running') return clearInterval(retry)
        void this.ctx.resume()
      }, 500)
    }
    void this.ctx.resume()
  }
  stop() {
    this.on = false
    this.wind?.gain.gain.setTargetAtTime(0, this.ctx?.currentTime ?? 0, 0.3)
  }

  private tone(freq: number, at: number, dur: number, vol: number, type: OscillatorType = 'sine', attack = 0.005) {
    const ctx = this.ctx
    if (!ctx || !this.master) return
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = type
    o.frequency.value = freq
    g.gain.setValueAtTime(0, at)
    g.gain.linearRampToValueAtTime(vol, at + attack)
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
    o.connect(g).connect(this.master)
    o.start(at)
    o.stop(at + dur + 0.05)
  }
  /** A soft mallet note. */
  pluck(semi: number, at: number, vol = 0.09) {
    this.played++
    const f = hz(semi)
    this.tone(f, at, 0.9, vol)
    this.tone(f * 2, at, 0.35, vol * 0.35)
    this.tone(f * 4.01, at, 0.12, vol * 0.12)
  }
  paid(n: number) {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    for (let i = 0; i < Math.min(n, 5); i++) {
      this.noteIx = (this.noteIx + 1 + Math.floor(Math.random() * 3)) % PENTA.length
      this.pluck(PENTA[this.noteIx]!, t + i * 0.13 + Math.random() * 0.04)
    }
  }
  refunded() {
    if (!this.ctx) return
    const t = this.ctx.currentTime + 0.05
    this.pluck(24, t, 0.06)
    this.pluck(28, t + 0.09, 0.06)
    this.pluck(31, t + 0.18, 0.05)
  }
  declined() {
    if (!this.ctx) return
    this.tone(hz(-12), this.ctx.currentTime, 0.4, 0.05, 'triangle')
  }
  down() {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.tone(hz(-10), t, 2.2, 0.12, 'triangle', 0.08)
    this.tone(hz(-15), t + 0.45, 2.6, 0.12, 'triangle', 0.08)
    this.tone(hz(-22), t + 0.45, 2.6, 0.06, 'sine', 0.1)
  }
  /** While down: a slow, low pulse so the room knows without looking. */
  pulse() {
    if (!this.ctx) return
    this.tone(hz(-22), this.ctx.currentTime, 0.9, 0.07, 'sine', 0.05)
  }
  up() {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    ;[0, 4, 7, 12, 16].forEach((s, i) => this.pluck(s, t + i * 0.11, 0.08))
  }

  private lastPulse = 0
  desk(s: Summary, enabled: boolean) {
    if (enabled && !this.on) this.start()
    if (!enabled && this.on) this.stop()
    const prev = this.last
    this.last = s
    if (!enabled || !this.ctx || !prev) return
    // Wind follows how many orders are coming in.
    const placed = s.counts.total - prev.counts.total
    this.windLevel = Math.min(0.09, 0.02 + placed * 0.012)
    const paid = s.counts.paid - prev.counts.paid
    if (paid > 0) this.paid(paid)
    if (s.counts.failed > prev.counts.failed) this.declined()
    if (s.money.refundedCents > prev.money.refundedCents) this.refunded()
    if (s.health.state === 'down' && prev.health.state !== 'down') this.down()
    else if (s.health.state === 'down' && Date.now() - this.lastPulse > 2400) {
      this.lastPulse = Date.now()
      this.pulse()
    }
    if (s.health.state !== 'down' && prev.health.state === 'down') this.up()
  }
}

export const sound = new Sound()
;(globalThis as { pinwheelSound?: Sound }).pinwheelSound = sound
