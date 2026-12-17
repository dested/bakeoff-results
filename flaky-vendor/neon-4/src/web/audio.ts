import type { LiveCue } from './api'

const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5] // C5 D5 E5 G5 A5 C6

export class CoastalAudio {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private windFilter: BiquadFilterNode | null = null
  private windGain: GainNode | null = null
  private outageOsc: OscillatorNode | null = null
  private outageGain: GainNode | null = null
  private resumeTimer: ReturnType<typeof setInterval> | null = null
  private enabled = false
  private noteIndex = 0
  private lastNoteAt = 0

  isEnabled(): boolean {
    return this.enabled
  }

  enable() {
    if (this.enabled) return
    this.enabled = true
    this.ensureContext()
  }

  disable() {
    this.enabled = false
    if (this.resumeTimer) {
      clearInterval(this.resumeTimer)
      this.resumeTimer = null
    }
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08)
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined)
      this.ctx = null
      this.master = null
      this.windFilter = null
      this.windGain = null
      this.outageOsc = null
      this.outageGain = null
    }
  }

  private ensureContext() {
    if (!this.enabled) return
    if (typeof window === 'undefined') return
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return

    if (!this.ctx) {
      const ctx = new AudioCtx()
      this.ctx = ctx

      const master = ctx.createGain()
      master.gain.setValueAtTime(0.001, ctx.currentTime)
      master.gain.exponentialRampToValueAtTime(0.75, ctx.currentTime + 0.6)
      master.connect(ctx.destination)
      this.master = master

      this.startCoastalBreeze(ctx, master)

      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => undefined)
        this.resumeTimer = setInterval(() => {
          if (!this.ctx || !this.enabled) return
          if (this.ctx.state === 'suspended') {
            void this.ctx.resume().catch(() => undefined)
          } else if (this.resumeTimer) {
            clearInterval(this.resumeTimer)
            this.resumeTimer = null
          }
        }, 400)
      }
    } else if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined)
    }
  }

  private startCoastalBreeze(ctx: AudioContext, master: GainNode) {
    // 4-second looping pink-ish coastal wind noise buffer
    const sampleRate = ctx.sampleRate
    const length = sampleRate * 4
    const buffer = ctx.createBuffer(1, length, sampleRate)
    const data = buffer.getChannelData(0)
    let b0 = 0
    let b1 = 0
    let b2 = 0
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1
      b0 = 0.997 * b0 + white * 0.029
      b1 = 0.985 * b1 + white * 0.032
      b2 = 0.95 * b2 + white * 0.048
      data[i] = (b0 + b1 + b2 + white * 0.015) * 0.55
    }

    const noise = ctx.createBufferSource()
    noise.buffer = buffer
    noise.loop = true

    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = 340
    filter.Q.value = 1.6

    // Slow wind gust LFO
    const lfo = ctx.createOscillator()
    lfo.type = 'sine'
    lfo.frequency.value = 0.14
    const lfoGain = ctx.createGain()
    lfoGain.gain.value = 140
    lfo.connect(lfoGain)
    lfoGain.connect(filter.frequency)

    const windGain = ctx.createGain()
    windGain.gain.value = 0.06

    noise.connect(filter)
    filter.connect(windGain)
    windGain.connect(master)

    noise.start()
    lfo.start()

    this.windFilter = filter
    this.windGain = windGain

    // Subtle warm outage tension pulse (inaudible until outage starts)
    const osc = ctx.createOscillator()
    osc.type = 'triangle'
    osc.frequency.value = 110 // A2
    const oscFilter = ctx.createBiquadFilter()
    oscFilter.type = 'lowpass'
    oscFilter.frequency.value = 260
    const oscGain = ctx.createGain()
    oscGain.gain.value = 0.0001

    osc.connect(oscFilter)
    oscFilter.connect(oscGain)
    oscGain.connect(master)
    osc.start()

    this.outageOsc = osc
    this.outageGain = oscGain
  }

  setOutageMood(inOutage: boolean) {
    if (!this.enabled || !this.ctx || !this.windFilter || !this.windGain || !this.outageGain) return
    const t = this.ctx.currentTime
    if (inOutage) {
      this.windFilter.frequency.setTargetAtTime(220, t, 0.5)
      this.windGain.gain.setTargetAtTime(0.085, t, 0.5)
      this.outageGain.gain.setTargetAtTime(0.05, t, 0.4)
    } else {
      this.windFilter.frequency.setTargetAtTime(380, t, 0.6)
      this.windGain.gain.setTargetAtTime(0.055, t, 0.6)
      this.outageGain.gain.setTargetAtTime(0.0001, t, 0.35)
    }
  }

  playCue(cue: LiveCue) {
    if (!this.enabled) return
    this.ensureContext()
    if (!this.ctx || !this.master || this.ctx.state !== 'running') return

    const nowMs = performance.now()
    // Gentle rate-limit for rapid bursts so chords stay spacious and pleasant
    const isMajor =
      cue.type === 'tollgate.outage' ||
      cue.type === 'tollgate.recovered' ||
      cue.type.startsWith('put_right.')
    if (!isMajor && nowMs - this.lastNoteAt < 90) return
    this.lastNoteAt = nowMs

    switch (cue.type) {
      case 'order.created':
        this.pluck(440, 0.08, 0.14, 'triangle')
        break
      case 'order.replay':
        this.pluck(392, 0.06, 0.09, 'sine', 0)
        this.pluck(392, 0.05, 0.09, 'sine', 0.09)
        break
      case 'order.paid': {
        const freq = PENTATONIC[this.noteIndex % PENTATONIC.length]!
        this.noteIndex += 1
        this.pluck(freq, 0.12, 0.38, 'sine', 0)
        this.pluck(freq * 1.5, 0.04, 0.25, 'triangle', 0.025)
        break
      }
      case 'order.failed':
        this.pluck(329.63, 0.09, 0.2, 'triangle', 0)
        this.pluck(261.63, 0.09, 0.28, 'triangle', 0.11)
        break
      case 'order.uncertain':
        this.pluck(349.23, 0.075, 0.28, 'sine', 0)
        break
      case 'put_right.duplicate_refund':
      case 'put_right.false_decline':
      case 'put_right.uncertain_recovery':
        // Bright four-note silver chime arpeggio: G4 B4 D5 G5
        this.pluck(392.0, 0.1, 0.42, 'sine', 0)
        this.pluck(493.88, 0.1, 0.42, 'sine', 0.06)
        this.pluck(587.33, 0.11, 0.48, 'sine', 0.12)
        this.pluck(783.99, 0.12, 0.65, 'triangle', 0.18)
        break
      case 'tollgate.outage':
        this.setOutageMood(true)
        this.pluck(196.0, 0.18, 0.65, 'triangle', 0)
        this.pluck(130.81, 0.2, 0.9, 'triangle', 0.18)
        break
      case 'tollgate.recovered':
        this.setOutageMood(false)
        this.pluck(261.63, 0.12, 0.55, 'sine', 0)
        this.pluck(329.63, 0.12, 0.55, 'sine', 0.09)
        this.pluck(392.0, 0.13, 0.65, 'sine', 0.18)
        this.pluck(523.25, 0.15, 0.95, 'triangle', 0.28)
        break
    }
  }

  playSettleChord() {
    if (!this.enabled || !this.ctx || !this.master || this.ctx.state !== 'running') return
    // Warm C major 9 settling chord
    const notes = [261.63, 329.63, 392.0, 493.88, 587.33]
    notes.forEach((f, i) => {
      this.pluck(f, 0.075, 1.4, 'sine', i * 0.08)
    })
  }

  private pluck(
    freq: number,
    peakGain: number,
    decaySec: number,
    type: OscillatorType,
    delaySec = 0,
  ) {
    if (!this.ctx || !this.master) return
    const t0 = this.ctx.currentTime + delaySec
    const osc = this.ctx.createOscillator()
    const gain = this.ctx.createGain()

    osc.type = type
    osc.frequency.setValueAtTime(freq, t0)

    gain.gain.setValueAtTime(0.0001, t0)
    gain.gain.linearRampToValueAtTime(peakGain, t0 + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + decaySec)

    osc.connect(gain)
    gain.connect(this.master)

    osc.start(t0)
    osc.stop(t0 + decaySec + 0.05)
  }
}
