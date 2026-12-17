// What the desk sounds like when it is left open all day: wind that rises with the orders,
// a soft bell for each one paid, a low hum while Tollgate is down, a small rise when it is back.
// All made here with WebAudio; nothing is loaded.
export function createSound() {
  let ctx = null, master = null, windGain = null, windFilter = null, droneGain = null
  let step = 0, lastOrders = null, lastAt = 0, level = 0
  const SCALE = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66, 880.0, 739.99]
  const api = { on: false, set, hear }

  function build() {
    // In the film this page sits in a frame. Sound that belongs to the outermost page may start
    // whenever that page is allowed to play, wherever in it somebody clicked (or nobody did).
    let host = window
    try { if (window.top && window.top !== window && window.top.AudioContext) host = window.top } catch {}
    const AC = host.AudioContext || host.webkitAudioContext
    if (!AC) return false
    ctx = new AC()
    if (host !== window) for (const ev of ['pointerdown', 'keydown']) host.addEventListener(ev, () => { if (api.on) wake() }, { passive: true })
    master = ctx.createGain()
    master.gain.value = 0
    // Only there to catch a pile of bells at once; it should not be heard working.
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -10
    comp.knee.value = 10
    comp.ratio.value = 4
    comp.attack.value = 0.004
    comp.release.value = 0.2
    master.connect(comp)
    comp.connect(ctx.destination)

    // Wind: airy noise (no rumble) through a band that wanders, kept well under the bells.
    const len = ctx.sampleRate * 4
    const buf = ctx.createBuffer(2, len, ctx.sampleRate)
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch)
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
    }
    const noise = ctx.createBufferSource()
    noise.buffer = buf
    noise.loop = true
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 320
    windFilter = ctx.createBiquadFilter()
    windFilter.type = 'bandpass'
    windFilter.frequency.value = 900
    windFilter.Q.value = 1.1
    const soft = ctx.createBiquadFilter()
    soft.type = 'lowpass'
    soft.frequency.value = 2600
    windGain = ctx.createGain()
    windGain.gain.value = 0.045
    const gust = ctx.createOscillator()
    gust.frequency.value = 0.11
    const gustAmt = ctx.createGain()
    gustAmt.gain.value = 300
    gust.connect(gustAmt)
    gustAmt.connect(windFilter.frequency)
    const swell = ctx.createOscillator()
    swell.frequency.value = 0.19
    const swellAmt = ctx.createGain()
    swellAmt.gain.value = 0.012
    swell.connect(swellAmt)
    swellAmt.connect(windGain.gain)
    noise.connect(hp)
    hp.connect(windFilter)
    windFilter.connect(soft)
    soft.connect(windGain)
    windGain.connect(master)
    noise.start(); gust.start(); swell.start()

    // The hum under an outage: a hollow fifth, barely there.
    droneGain = ctx.createGain()
    droneGain.gain.value = 0
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 700
    for (const [f, g] of [[146.83, 0.5], [147.6, 0.35], [220, 0.3], [293.2, 0.14]]) {
      const o = ctx.createOscillator()
      o.type = 'triangle'
      o.frequency.value = f
      const og = ctx.createGain()
      og.gain.value = g
      o.connect(og); og.connect(lp); o.start()
    }
    lp.connect(droneGain)
    droneGain.connect(master)
    api.ctx = ctx
    api.out = master
    return true
  }
  function wake() { if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {}) }
  function set(on) {
    api.on = on
    if (on && !ctx && !build()) return
    if (!ctx) return
    wake()
    master.gain.cancelScheduledValues(ctx.currentTime)
    master.gain.setTargetAtTime(on ? 0.9 : 0, ctx.currentTime, 0.25)
  }
  for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, () => { if (api.on) wake() }, { passive: true })
  setInterval(() => { if (api.on) wake() }, 700)

  function bell(freq, at, vol = 0.12, long = 1.4) {
    const t = ctx.currentTime + at
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null
    const out = ctx.createGain()
    out.gain.setValueAtTime(0.0001, t)
    out.gain.exponentialRampToValueAtTime(vol, t + 0.012)
    out.gain.exponentialRampToValueAtTime(0.0001, t + long)
    for (const [mult, g] of [[1, 1], [2.76, 0.28], [5.4, 0.1]]) {
      const o = ctx.createOscillator()
      o.type = 'sine'
      o.frequency.value = freq * mult
      const og = ctx.createGain()
      og.gain.value = g
      o.connect(og); og.connect(out)
      o.start(t); o.stop(t + long + 0.05)
    }
    if (pan) { pan.pan.value = Math.random() * 1.2 - 0.6; out.connect(pan); pan.connect(master) } else out.connect(master)
  }
  function tock(at, vol = 0.16, from = 330) {
    const t = ctx.currentTime + at
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = 'sine'
    o.frequency.setValueAtTime(from, t)
    o.frequency.exponentialRampToValueAtTime(from * 0.6, t + 0.1)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(vol, t + 0.006)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2)
    o.connect(g); g.connect(master)
    o.start(t); o.stop(t + 0.2)
  }

  /** Called with every new picture of the desk: turn what changed into sound. */
  function hear(prev, next) {
    if (!api.on || !ctx || !prev || !next) return
    const paid = Math.min(5, next.totals.paid - prev.totals.paid)
    for (let i = 0; i < paid; i++) bell(SCALE[step++ % SCALE.length], i * 0.085 + Math.random() * 0.03, 0.15)
    const doubt = Math.min(2, next.doubt.count - prev.doubt.count)
    for (let i = 0; i < doubt; i++) tock(i * 0.14)
    if (next.righted.twice.count > prev.righted.twice.count || next.righted.count > prev.righted.count) { bell(880, 0.05, 0.13, 0.9); bell(1318.5, 0.19, 0.13, 1.5) }
    if (next.tollgate.state === 'down' && prev.tollgate.state !== 'down') {
      bell(392, 0, 0.24, 2.2); bell(293.66, 0.28, 0.24, 2.6); bell(196, 0.6, 0.26, 3.4)
      droneGain.gain.setTargetAtTime(0.085, ctx.currentTime, 1.2)
      windFilter.frequency.setTargetAtTime(560, ctx.currentTime, 1.5)
    }
    if (next.tollgate.state !== 'down' && prev.tollgate.state === 'down') {
      droneGain.gain.setTargetAtTime(0, ctx.currentTime, 0.8)
      windFilter.frequency.setTargetAtTime(900, ctx.currentTime, 1.5)
      ;[587.33, 739.99, 880, 1174.66].forEach((f, i) => bell(f, 0.05 + i * 0.13, 0.2, 2.4))
    }
    // While Tollgate is down nothing is paid, so no bells: only a small tick for each order taken and kept.
    if (next.tollgate.state === 'down') {
      const kept = Math.min(3, next.totals.orders - prev.totals.orders)
      for (let i = 0; i < kept; i++) tock(i * 0.11 + Math.random() * 0.04, 0.05, 740)
    }
    if (next.person.count > prev.person.count) { bell(659.25, 0, 0.2, 0.5); bell(659.25, 0.3, 0.2, 0.5); bell(659.25, 0.6, 0.2, 0.9) }
    // Wind follows how busy the shop is.
    const t = performance.now()
    if (lastOrders != null && t > lastAt) {
      const rate = ((next.totals.orders - lastOrders) * 1000) / (t - lastAt)
      level += (Math.min(1, rate / 3.5) - level) * 0.25
      windGain.gain.setTargetAtTime(0.035 + level * 0.07, ctx.currentTime, 0.6)
    }
    lastOrders = next.totals.orders
    lastAt = t
  }
  return api
}
