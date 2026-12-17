export class AudioEngine {
  constructor() {
    this.ctx = null
    this.ready = false
    this.enabled = true
    this.intensity = 0
  }

  start() {
    if (this.ctx) return
    try {
      const AC = window.AudioContext || window.webkitAudioContext
      if (!AC) return
      const ctx = new AC({ latencyHint: 'interactive' })
      this.ctx = ctx
      const master = ctx.createGain()
      master.gain.value = 0.0
      const comp = ctx.createDynamicsCompressor()
      comp.threshold.value = -18
      comp.ratio.value = 4
      master.connect(comp).connect(ctx.destination)
      this.master = master

      const conv = ctx.createConvolver()
      const ir = ctx.createBuffer(2, ctx.sampleRate * 2.4, ctx.sampleRate)
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch)
        for (let i = 0; i < d.length; i++) {
          const t = i / d.length
          d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 2.8) * 0.55
        }
      }
      conv.buffer = ir
      const wet = ctx.createGain()
      wet.gain.value = 0.32
      conv.connect(wet).connect(master)
      this.wet = conv

      const nb = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
      const nd = nb.getChannelData(0)
      let last = 0
      for (let i = 0; i < nd.length; i++) {
        const white = Math.random() * 2 - 1
        last = (last + 0.02 * white) / 1.02
        nd[i] = last * 3.2
      }
      const noise = ctx.createBufferSource()
      noise.buffer = nb
      noise.loop = true
      const bp = ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = 480
      bp.Q.value = 0.55
      const ng = ctx.createGain()
      ng.gain.value = 0.12
      noise.connect(bp).connect(ng)
      ng.connect(master)
      ng.connect(conv)
      noise.start()
      this.noiseGain = ng
      this.noiseFilter = bp

      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = 220
      const droneG = ctx.createGain()
      droneG.gain.value = 0.055
      lp.connect(droneG).connect(master)
      for (const f of [55, 82.4, 110.3]) {
        const o = ctx.createOscillator()
        o.type = 'sine'
        o.frequency.value = f
        const g = ctx.createGain()
        g.gain.value = f === 55 ? 0.6 : 0.22
        o.connect(g).connect(lp)
        o.start()
      }
      const lfo = ctx.createOscillator()
      lfo.frequency.value = 0.09
      const lg = ctx.createGain()
      lg.gain.value = 0.022
      lfo.connect(lg).connect(droneG.gain)
      lfo.start()
      this.droneGain = droneG

      this.ready = true
      this.resume()
      master.gain.setTargetAtTime(0.85, ctx.currentTime, 1.2)
      this.dropletTimer = setInterval(() => this.droplet(), 550)
    } catch (e) {
      console.warn('audio unavailable', e)
    }
  }

  resume() {
    if (!this.ctx) return
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {})
  }

  setIntensity(x) { this.intensity = Math.max(0, Math.min(1, x)) }

  tick() {
    if (!this.ready || !this.enabled) return
    const t = this.ctx.currentTime
    const i = this.intensity
    this.noiseGain.gain.setTargetAtTime(0.06 + i * 0.26, t, 0.4)
    this.noiseFilter.frequency.setTargetAtTime(340 + i * 900, t, 0.5)
    this.droneGain.gain.setTargetAtTime(0.04 + i * 0.035, t, 1.0)
  }

  tone(freq, dur, vol, type = 'sine', when = 0) {
    if (!this.ready) return
    const ctx = this.ctx
    const t = ctx.currentTime + when
    const o = ctx.createOscillator()
    o.type = type
    o.frequency.setValueAtTime(freq, t)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g)
    g.connect(this.master)
    g.connect(this.wet)
    o.start(t)
    o.stop(t + dur + 0.05)
  }

  droplet() {
    if (!this.ready || this.ctx.state !== 'running') return
    if (Math.random() > 0.35 + this.intensity * 0.5) return
    const f = 500 + Math.random() * 1400
    this.tone(f, 0.14 + Math.random() * 0.2, 0.012 + Math.random() * 0.02, 'sine')
    this.tone(f * 1.5, 0.09, 0.006, 'sine', 0.02)
  }

  splash() {
    if (!this.ready) return
    const ctx = this.ctx
    const t = ctx.currentTime
    const len = Math.floor(ctx.sampleRate * 0.7)
    const b = ctx.createBuffer(1, len, ctx.sampleRate)
    const d = b.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2)
    const s = ctx.createBufferSource()
    s.buffer = b
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.setValueAtTime(1800, t)
    bp.frequency.exponentialRampToValueAtTime(320, t + 0.6)
    bp.Q.value = 0.8
    const g = ctx.createGain()
    g.gain.value = 0.32
    s.connect(bp).connect(g)
    g.connect(this.master)
    g.connect(this.wet)
    s.start(t)
    this.tone(180, 0.5, 0.06, 'sine')
  }

  chime() {
    if (!this.ready) return
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5]
    notes.forEach((f, i) => {
      this.tone(f, 1.9 - i * 0.12, 0.075, 'sine', i * 0.11)
      this.tone(f * 2, 0.7, 0.012, 'triangle', i * 0.11)
    })
    this.splash()
  }

  click() { if (this.ready) this.tone(880, 0.06, 0.02, 'sine') }
}
