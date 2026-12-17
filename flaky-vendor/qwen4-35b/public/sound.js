// Tiny WebAudio kit for the film: wind bed, a paid chime, a refund shimmer, a decline thud,
// and an outage alarm. Everything is synthesised, no assets. Needs a user gesture to start;
// call ensure() on load and again on the first click/keypress.
const FilmSound = (() => {
  let ctx = null
  let master = null
  let wind = null
  let alarmNodes = null
  let muted = true

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext
      if (!AC) return false
      ctx = new AC()
      master = ctx.createGain()
      master.gain.value = muted ? 0 : 0.9
      master.connect(ctx.destination)
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => undefined)
    return true
  }

  function now() {
    return ctx ? ctx.currentTime : 0
  }

  function env(g, t0, a, d, peak) {
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.exponentialRampToValueAtTime(peak, t0 + a)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d)
  }

  function blip(freq, t0, dur, type, peak) {
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = type || 'sine'
    o.frequency.value = freq
    o.connect(g)
    g.connect(master)
    env(g, t0, 0.01, dur, peak)
    o.start(t0)
    o.stop(t0 + dur + 0.05)
    return o
  }

  function paid() {
    if (!ctx || muted) return
    const t = now()
    blip(880, t, 0.16, 'triangle', 0.22)
    blip(1318.5, t + 0.09, 0.22, 'triangle', 0.2)
  }

  function refund() {
    if (!ctx || muted) return
    const t = now()
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = 'sine'
    o.frequency.setValueAtTime(520, t)
    o.frequency.exponentialRampToValueAtTime(1040, t + 0.25)
    o.connect(g)
    g.connect(master)
    env(g, t, 0.02, 0.3, 0.18)
    o.start(t)
    o.stop(t + 0.4)
  }

  function decline() {
    if (!ctx || muted) return
    const t = now()
    blip(196, t, 0.22, 'sine', 0.2)
    blip(147, t + 0.1, 0.26, 'sine', 0.18)
  }

  function alarm(on) {
    if (!ctx) return
    if (on && !alarmNodes && !muted) {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      const lfo = ctx.createOscillator()
      const lg = ctx.createGain()
      o.type = 'sawtooth'
      o.frequency.value = 440
      lfo.type = 'square'
      lfo.frequency.value = 2.2
      lg.gain.value = 60
      lfo.connect(lg)
      lg.connect(o.frequency)
      g.gain.value = 0.05
      o.connect(g)
      g.connect(master)
      o.start()
      lfo.start()
      alarmNodes = { o, g, lfo }
    } else if (!on && alarmNodes) {
      try {
        alarmNodes.o.stop()
        alarmNodes.lfo.stop()
      } catch { /* ignore */ }
      alarmNodes = null
    }
  }

  function setAmbient(on) {
    if (!ctx) return
    if (on && !wind && !muted) {
      const len = ctx.sampleRate * 2
      const buf = ctx.createBuffer(1, len, ctx.sampleRate)
      const data = buf.getChannelData(0)
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1
      const src = ctx.createBufferSource()
      src.buffer = buf
      src.loop = true
      const filt = ctx.createBiquadFilter()
      filt.type = 'lowpass'
      filt.frequency.value = 320
      const g = ctx.createGain()
      g.gain.value = 0.035
      src.connect(filt)
      filt.connect(g)
      g.connect(master)
      src.start()
      wind = { src, g }
    } else if (!on && wind) {
      try { wind.src.stop() } catch { /* ignore */ }
      wind = null
    }
  }

  function setMuted(m) {
    muted = m
    if (master) master.gain.value = m ? 0 : 0.9
    if (m) { alarm(false); setAmbient(false) }
  }

  function isMuted() { return muted }
  function isReady() { return !!ctx && ctx.state === 'running' }

  return { ensure, paid, refund, decline, alarm, setAmbient, setMuted, isMuted, isReady }
})()