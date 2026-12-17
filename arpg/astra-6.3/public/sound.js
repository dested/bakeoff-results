let ctx,
  out,
  noise,
  reverb,
  enabled = true,
  beat = 0,
  next = 0,
  region = 0
export function startAudio() {
  if (!ctx) {
    ctx = new AudioContext()
    const limiter = ctx.createDynamicsCompressor()
    out = ctx.createGain()
    out.gain.value = 0.48
    limiter.threshold.value = -13
    limiter.ratio.value = 5
    out.connect(limiter).connect(ctx.destination)
    const create = (length) => ctx.createBuffer(1, Math.floor(ctx.sampleRate * length), ctx.sampleRate)
    noise = create(2)
    const n = noise.getChannelData(0)
    for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1
    reverb = ctx.createConvolver()
    let room = create(2.6),
      a = room.getChannelData(0)
    for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / a.length) ** 4
    reverb.buffer = room
    const wet = ctx.createGain()
    wet.gain.value = 0.31
    reverb.connect(wet).connect(out)
    next = ctx.currentTime + 0.12
    setInterval(score, 110)
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {})
}
export function toggle() {
  if (!ctx || ctx.state !== 'running') {
    startAudio()
    enabled = true
  } else enabled = !enabled
  out.gain.setTargetAtTime(enabled ? 0.48 : 0, ctx.currentTime, 0.06)
  return enabled
}
export const regionSound = (k) => (region = k)
function note(f, type, d, v, at = 0, end = f, attack = 0.008) {
  if (!ctx || !enabled) return
  let t = ctx.currentTime + at,
    o,
    g = ctx.createGain(),
    freq
  if (type === 'noise') {
    o = ctx.createBufferSource()
    o.buffer = noise
    o.loop = true
    let filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = 0.69
    o.connect(filter).connect(g)
    freq = filter.frequency
  } else {
    o = ctx.createOscillator()
    o.type = type
    o.connect(g)
    freq = o.frequency
  }
  freq.setValueAtTime(f, t)
  freq.exponentialRampToValueAtTime(Math.max(8, end), t + d)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(v, t + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t + d + attack)
  g.connect(out)
  g.connect(reverb)
  o.start(t)
  o.stop(t + d + attack + 0.02)
}
function bell(f, v, at = 0) {
  for (let [n, a, d] of [
    [1, 1, 2.21],
    [2.007, 0.53, 1.5],
    [2.997, 0.21, 1.12],
    [4.14, 0.125, 0.256],
  ])
    note(f * n, 'sine', d, v * a, at)
}
function score() {
  if (ctx.state !== 'running') return
  if (next < ctx.currentTime) next = ctx.currentTime
  while (next < ctx.currentTime + 0.34) {
    const at = next - ctx.currentTime,
      p = beat % 16,
      i = (beat >> 4) % 8,
      r = [0, -4, -2, -5, 0, -4, -7, -2][i]
    const hz = (n) => 146.83 * 2 ** (n / 12)
    let speed = region === 4 ? 0.15 : 0.208
    if (!p) {
      for (let v of [r - 12, r, r + 7, r + 12 + (i % 2 ? 4 : 3)]) {
        note(hz(v), 'sine', speed * 23, 0.11, at, hz(v) * 1.004, 0.45)
        note(hz(v) * 0.998, 'triangle', speed * 19, 0.038, at, hz(v), 0.62)
      }
      note(280, 'noise', 4, 0.061, at, 1220, 0.54)
    }
    if (p % 4 === 0 || (region && p % 4 === 3)) {
      let j = [0, 7, 12, 15, 19, 12, 7, 12][(p >> 1) + (i % 2)] || 0
      note(hz(r + j), 'triangle', 1.08, p % 4 ? 0.038 : 0.086, at)
    }
    const tune = [12, 19, 22, 24, 27, 26, 22, 19, 17, 19, 22, 14, 12, 10, 7, 10]
    if (p === 0 || p === 6 || (p === 12 && i % 2))
      bell(hz(tune[(i * 2 + (p ? 1 : 0)) % 16] + (p === 12 ? 12 : 0)), 0.09, at)
    if (region) {
      if (p === 0 || p === 10 || (region >= 2 && p === 6) || (region === 4 && p % 4 === 0)) {
        note(130, 'sine', 0.62, 0.34, at, 32)
        note(280, 'noise', 0.46, 0.19, at, 66)
      }
      if (p % 4 === 2) note(3070, 'noise', 0.15, 0.05, at, 960)
      if (region > 1 && p % 4 === 0) note(hz(r - 12), 'triangle', 0.91, 0.145, at)
    }
    beat++
    next += speed
  }
}
export function sound(id, c = 0, i = 0, vol = 1) {
  if (!enabled || !ctx) return
  const n = (f, w, d, v, delay = 0, end = f) => note(f, w, d, v * vol, delay, end)
  if (id === 'click') {
    bell(587, 0.074)
    n(1840, 'noise', 0.092, 0.071)
  }
  if (id === 'enter' || id === 'arrival') {
    bell(146, 0.31)
    bell(440, 0.14, 0.41)
    n(80, 'noise', 2, 0.18, 0, 830)
  }
  if (id === 'loot' || id === 'level') {
    const a = id === 'loot' ? [880, 1319] : [294, 440, 587, 740, 880, 1175]
    a.forEach((f, j) => bell(f, 0.093, j * 0.094))
  }
  if (id === 'hit' || id === 'hurt') {
    n(id === 'hit' ? 188 : 124, 'triangle', 0.24, 0.26, 0, 41)
    n(1700, 'noise', 0.14, 0.176, 0, 150)
  }
  if (id === 'fall') n(571, 'noise', 0.53, 0.22, 0, 61)
  if (id === 'dash') n(2802, 'noise', 0.39, 0.219, 0, 319)
  if (id === 'strike' || id === 'roar') {
    n(118, 'sine', 0.81, 0.36, 0, 23)
    n(960, 'noise', 0.875, 0.21, 0, 57)
    if (id === 'roar') {
      bell(103, 0.41)
      n(110, 'sawtooth', 2, 0.077, 0.082, 43)
    }
  }
  if (id === 'flask' || id === 'recall') {
    n(382, 'sine', 0.594, 0.112, 0, 1210)
    bell(587, 0.093, 0.231)
  }
  if (id === 'cast' || id === 'pulse') {
    const f = [196, 294, 392][c] * [1, 1.5, 0.75, 2, 0.5][i]
    if (i === 3 || i === 4) bell(f, 0.146)
    if (!c) {
      n(3200, 'noise', i ? 0.56 : 0.3, 0.204, 0, 209)
      n(f * 4, 'sine', 0.26, 0.072, 0.06, f * 3)
      if (i) n(111, 'triangle', 0.633, 0.34, 0, 37)
    }
    if (c === 1) {
      n(f * 2, 'triangle', 0.223, 0.175, 0, f * 0.41)
      n(501, 'noise', 0.264, 0.127, 0, 3700)
      if (i) n(f * 1.499, 'triangle', 0.344, 0.156, 0.089, f * 0.58)
    }
    if (c === 2) {
      n(f * 0.77, 'sine', 0.471, 0.133, 0, f * 3)
      n(3241, 'noise', 0.473, 0.09, 0, 233)
      n(f, 'triangle', 0.574, 0.09, 0.081, f * 0.49)
      if (i) n(73, 'sine', 0.537, 0.25, 0, 31)
    }
  }
}
