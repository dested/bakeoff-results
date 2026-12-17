// Sound for the film, made out of what is really happening to the shop: wind that rises with the orders,
// a soft pluck for each order that arrives, a bell for each one that is paid, a low drone when Tollgate goes quiet,
// and a warm chord when it comes back. All synthesised here; nothing is loaded.
const SCALE = [0, 2, 4, 7, 9] // major pentatonic: whatever order the bells arrive in, it sounds like a tune
const noteHz = (i, base = 523.25) => base * Math.pow(2, (SCALE[i % 5] + 12 * Math.floor(i / 5)) / 12)

export class Sonic {
  constructor() {
    this.ctx = null
    this.prev = null
    this.paidIdx = 0
    this.rate = 0
    this.lastState = 'unknown'
    this.windTarget = 0.05
    const start = () => this.start()
    for (const e of ['pointerdown', 'keydown', 'click', 'touchstart', 'mousemove']) addEventListener(e, start, { passive: true })
    this.start()
    setInterval(start, 700)
  }

  get live() { return this.ctx && this.ctx.state === 'running' }

  start() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext
        if (!AC) return
        this.ctx = new AC({ latencyHint: 'interactive' })
        this.build()
      }
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {})
    } catch {}
  }

  build() {
    const c = this.ctx
    this.master = c.createGain()
    this.master.gain.value = 2.2
    const comp = c.createDynamicsCompressor()
    comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = 0.01; comp.release.value = 0.25
    this.master.connect(comp); comp.connect(c.destination)

    // a little room for the bells
    const len = Math.floor(c.sampleRate * 2.2)
    const ir = c.createBuffer(2, len, c.sampleRate)
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6) }
    this.verb = c.createConvolver(); this.verb.buffer = ir
    this.verbGain = c.createGain(); this.verbGain.gain.value = 0.35
    this.verb.connect(this.verbGain); this.verbGain.connect(this.master)

    // wind: filtered noise, drifting
    const nl = c.sampleRate * 3
    const nb = c.createBuffer(1, nl, c.sampleRate)
    const d = nb.getChannelData(0)
    let b0 = 0, b1 = 0, b2 = 0
    for (let i = 0; i < nl; i++) { const w = Math.random() * 2 - 1; b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2 }
    const src = c.createBufferSource(); src.buffer = nb; src.loop = true
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 520; bp.Q.value = 0.7
    this.wind = c.createGain(); this.wind.gain.value = 0
    src.connect(bp); bp.connect(this.wind); this.wind.connect(this.master)
    const lfo = c.createOscillator(); lfo.frequency.value = 0.13
    const lfoGain = c.createGain(); lfoGain.gain.value = 260
    lfo.connect(lfoGain); lfoGain.connect(bp.frequency)
    const lfo2 = c.createOscillator(); lfo2.frequency.value = 0.31
    const lfo2g = c.createGain(); lfo2g.gain.value = 0.03
    lfo2.connect(lfo2g); lfo2g.connect(this.wind.gain)
    src.start(); lfo.start(); lfo2.start()
    this.wind.gain.setTargetAtTime(0.1, c.currentTime, 1.5)

    // drone for when Tollgate is gone
    this.drone = c.createGain(); this.drone.gain.value = 0
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 220
    for (const f of [55, 55.4, 82.4]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start() }
    lp.connect(this.drone); this.drone.connect(this.master)
  }

  env(node, t, peak, attack, decay) {
    node.gain.cancelScheduledValues(t)
    node.gain.setValueAtTime(0.0001, t)
    node.gain.exponentialRampToValueAtTime(peak, t + attack)
    node.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay)
  }

  tone(type, hz, vol, attack, decay, wet = 0.5, when = 0) {
    if (!this.live) return
    const c = this.ctx, t = c.currentTime + when
    const o = c.createOscillator(); o.type = type; o.frequency.value = hz
    const g = c.createGain(); this.env(g, t, vol, attack, decay)
    o.connect(g); g.connect(this.master)
    if (wet) { const w = c.createGain(); w.gain.value = wet; g.connect(w); w.connect(this.verb) }
    o.start(t); o.stop(t + attack + decay + 0.05)
  }

  pluck() { const hz = noteHz(Math.floor(Math.random() * 5), 261.63); this.tone('triangle', hz, 0.05, 0.004, 0.32, 0.25) }
  bell() {
    const hz = noteHz(this.paidIdx++ % 15, 523.25)
    this.tone('sine', hz, 0.07, 0.003, 1.1, 0.6)
    this.tone('sine', hz * 2.76, 0.018, 0.003, 0.5, 0.6)
    this.tone('sine', hz * 5.4, 0.006, 0.003, 0.25, 0.6)
  }
  back() { this.tone('sine', 659.25, 0.06, 0.01, 0.5, 0.6); this.tone('sine', 987.77, 0.06, 0.01, 0.9, 0.6, 0.16) }
  thud() { this.tone('sine', 110, 0.12, 0.004, 0.35, 0.1); this.tone('sine', 82, 0.08, 0.004, 0.5, 0.1, 0.05) }
  unsure() { this.tone('triangle', 311.13, 0.035, 0.01, 0.5, 0.5); this.tone('triangle', 440, 0.03, 0.01, 0.6, 0.5, 0.12) }

  outage() {
    if (!this.live) return
    const c = this.ctx, t = c.currentTime
    const o = c.createOscillator(); o.type = 'sawtooth'
    o.frequency.setValueAtTime(392, t); o.frequency.exponentialRampToValueAtTime(98, t + 1.6)
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(1800, t); lp.frequency.exponentialRampToValueAtTime(260, t + 1.6)
    const g = c.createGain(); this.env(g, t, 0.07, 0.05, 1.7)
    o.connect(lp); lp.connect(g); g.connect(this.master); o.start(t); o.stop(t + 1.9)
    this.drone.gain.cancelScheduledValues(t); this.drone.gain.setTargetAtTime(0.085, t, 1.2)
    this.wind.gain.setTargetAtTime(0.04, t, 1.5)
  }

  recover() {
    if (!this.live) return
    const c = this.ctx, t = c.currentTime
    this.drone.gain.cancelScheduledValues(t); this.drone.gain.setTargetAtTime(0, t, 0.5)
    ;[261.63, 329.63, 392, 493.88, 659.25].forEach((hz, i) => {
      const o = c.createOscillator(); o.type = i % 2 ? 'triangle' : 'sine'; o.frequency.value = hz
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t + i * 0.07)
      g.gain.exponentialRampToValueAtTime(0.06, t + 0.7 + i * 0.07)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 4.2)
      o.connect(g); g.connect(this.master); const w = c.createGain(); w.gain.value = 0.7; g.connect(w); w.connect(this.verb)
      o.start(t + i * 0.07); o.stop(t + 4.4)
    })
  }

  /** Called with each status snapshot. */
  feed(s) {
    const p = this.prev
    this.prev = { all: s.counts.all, paid: s.counts.paid, failed: s.counts.failed, back: s.puttingRight.duplicateBackCents, state: s.tollgate.state, doubt: s.counts.doubt, at: Date.now() }
    if (!p || !this.live) return
    const spread = (n, max, fn, window = 600) => { for (let i = 0; i < Math.min(n, max); i++) setTimeout(fn, (i / Math.max(1, Math.min(n, max))) * window + Math.random() * 60) }
    const dAll = this.prev.all - p.all
    spread(dAll, 4, () => this.pluck())
    spread(this.prev.paid - p.paid, 12, () => this.bell(), 650)
    spread(this.prev.failed - p.failed, 2, () => this.thud())
    if (this.prev.back > p.back) setTimeout(() => this.back(), 120)
    if (this.prev.doubt > p.doubt + 1 && this.prev.state !== 'down') this.unsure()
    if (this.prev.state === 'down' && p.state !== 'down') this.outage()
    else if (p.state === 'down' && this.prev.state !== 'down') this.recover()
    const dt = Math.max(0.3, (this.prev.at - p.at) / 1000)
    this.rate = this.rate * 0.7 + (dAll / dt) * 0.3
    const target = this.prev.state === 'down' ? 0.04 : 0.09 + Math.min(0.14, this.rate * 0.03)
    this.wind.gain.setTargetAtTime(target, this.ctx.currentTime, 1.2)
  }
}
