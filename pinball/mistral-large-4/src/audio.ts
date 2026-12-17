// All sounds are synthesized with WebAudio — no external files.
export class AudioEngine {
  ctx: AudioContext | null = null
  master: GainNode | null = null
  enabled = true
  private noiseBuf: AudioBuffer | null = null

  unlock() {
    if (!this.enabled) return
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext()
        const comp = this.ctx.createDynamicsCompressor()
        comp.threshold.value = -18
        comp.ratio.value = 8
        this.master = this.ctx.createGain()
        this.master.gain.value = 0.5
        this.master.connect(comp)
        comp.connect(this.ctx.destination)
        const len = this.ctx.sampleRate * 0.5
        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate)
        const d = this.noiseBuf.getChannelData(0)
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
      } catch {
        this.enabled = false
        return
      }
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume()
  }

  get running(): boolean {
    return !!this.ctx && this.ctx.state === 'running'
  }

  private tone(opts: { f0: number; f1?: number; dur: number; type?: OscillatorType; gain?: number; delay?: number }) {
    if (!this.ctx || !this.master) return
    const t0 = this.ctx.currentTime + (opts.delay ?? 0)
    const o = this.ctx.createOscillator()
    const g = this.ctx.createGain()
    o.type = opts.type ?? 'sine'
    o.frequency.setValueAtTime(opts.f0, t0)
    if (opts.f1 !== undefined) o.frequency.exponentialRampToValueAtTime(Math.max(1, opts.f1), t0 + opts.dur)
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.exponentialRampToValueAtTime(opts.gain ?? 0.3, t0 + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur)
    o.connect(g)
    g.connect(this.master)
    o.start(t0)
    o.stop(t0 + opts.dur + 0.05)
  }

  private noise(opts: { dur: number; gain?: number; freq?: number; q?: number; delay?: number }) {
    if (!this.ctx || !this.master || !this.noiseBuf) return
    const t0 = this.ctx.currentTime + (opts.delay ?? 0)
    const src = this.ctx.createBufferSource()
    src.buffer = this.noiseBuf
    const f = this.ctx.createBiquadFilter()
    f.type = 'bandpass'
    f.frequency.value = opts.freq ?? 1200
    f.Q.value = opts.q ?? 1
    const g = this.ctx.createGain()
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.exponentialRampToValueAtTime(opts.gain ?? 0.25, t0 + 0.006)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur)
    src.connect(f)
    f.connect(g)
    g.connect(this.master)
    src.start(t0)
    src.stop(t0 + opts.dur + 0.05)
  }

  flip() {
    this.tone({ f0: 190, f1: 80, dur: 0.07, type: 'square', gain: 0.16 })
    this.noise({ dur: 0.05, gain: 0.12, freq: 2500, q: 2 })
  }
  bumper() {
    this.tone({ f0: 240, f1: 520, dur: 0.14, type: 'sine', gain: 0.4 })
    this.tone({ f0: 480, f1: 900, dur: 0.1, type: 'triangle', gain: 0.2 })
    this.noise({ dur: 0.08, gain: 0.18, freq: 3200, q: 1.5 })
  }
  sling() {
    this.tone({ f0: 170, f1: 90, dur: 0.09, type: 'triangle', gain: 0.35 })
    this.noise({ dur: 0.06, gain: 0.15, freq: 1800, q: 2 })
  }
  target() {
    this.tone({ f0: 880, f1: 660, dur: 0.12, type: 'square', gain: 0.12 })
    this.tone({ f0: 1320, dur: 0.16, type: 'sine', gain: 0.2 })
  }
  sensor() {
    this.tone({ f0: 1180, f1: 1560, dur: 0.07, type: 'sine', gain: 0.14 })
  }
  wall(hard: number) {
    if (hard < 500) return
    this.noise({ dur: 0.04, gain: Math.min(0.2, hard / 6000), freq: 900, q: 1.2 })
  }
  launch(power: number) {
    this.noise({ dur: 0.35, gain: 0.3, freq: 500 + power * 900, q: 0.8 })
    this.tone({ f0: 70, f1: 190 + power * 160, dur: 0.4, type: 'sawtooth', gain: 0.12 })
  }
  drain() {
    this.tone({ f0: 320, f1: 50, dur: 0.55, type: 'sawtooth', gain: 0.25 })
    this.noise({ dur: 0.3, gain: 0.12, freq: 300, q: 1 })
  }
  gameOver() {
    const notes = [523, 659, 784, 1046]
    notes.forEach((f, i) => this.tone({ f0: f, dur: 0.22, type: 'triangle', gain: 0.2, delay: i * 0.13 }))
  }
  start() {
    const notes = [392, 523, 659]
    notes.forEach((f, i) => this.tone({ f0: f, dur: 0.16, type: 'square', gain: 0.12, delay: i * 0.09 }))
  }
}
