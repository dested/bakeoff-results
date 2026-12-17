// All sound is made locally, including the pan, bass, muted strings and percussion.
let ctx,
  master,
  music,
  fx,
  noise,
  step = 0,
  nextBeat,
  quiet = false,
  musicOff = false
const last = {}
function gain(node, v, t) {
  node.gain.setValueAtTime(Math.max(0.00001, v), t)
}
export function unlock() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    return
  }
  if (!window.AudioContext) return
  ctx = new AudioContext()
  let limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -14
  limiter.ratio.value = 5
  limiter.knee.value = 7
  limiter.attack.value = 0.002
  limiter.release.value = 0.19
  limiter.connect(ctx.destination)
  master = ctx.createGain()
  master.gain.value = quiet ? 0 : 0.82
  master.connect(limiter)
  fx = ctx.createGain()
  fx.gain.value = 0.76
  fx.connect(master)
  music = ctx.createGain()
  music.gain.value = musicOff ? 0 : 0.54
  music.connect(master)
  noise = ctx.createBuffer(1, 2 * ctx.sampleRate, ctx.sampleRate)
  let data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  nextBeat = ctx.currentTime + 0.06
  ctx.resume().catch(() => {})
  setInterval(schedule, 45)
}
export function mute(silent, score) {
  quiet = silent
  if (score != null) musicOff = score
  if (!ctx) return
  master.gain.setTargetAtTime(quiet ? 0 : 0.82, ctx.currentTime, 0.024)
  music.gain.setTargetAtTime(musicOff ? 0 : 0.54, ctx.currentTime, 0.04)
}
function patch(src, bus, v, t, d, pan = 0, attack = 0.006) {
  const env = ctx.createGain()
  gain(env, 0.00001, t)
  env.gain.linearRampToValueAtTime(v, t + attack)
  env.gain.exponentialRampToValueAtTime(0.00001, t + d + attack)
  src.connect(env)
  if (!pan) {
    env.connect(bus)
    return
  }
  const panner = ctx.createStereoPanner()
  panner.pan.value = pan
  env.connect(panner).connect(bus)
}
function tone(f, stop, v, t, d, bus = music, shape = 'sine', pan = 0, attack = 0.005) {
  const o = ctx.createOscillator()
  o.type = shape
  o.frequency.setValueAtTime(f, t)
  if (stop) o.frequency.exponentialRampToValueAtTime(stop, t + d * 0.66)
  patch(o, bus, v, t, d, pan, attack)
  o.start(t)
  o.stop(t + d + attack + 0.02)
}
function hiss(f, width, v, t, d, bus = music, pan = 0, attack = 0.003) {
  let src = ctx.createBufferSource()
  src.buffer = noise
  let filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = f
  filter.Q.value = width
  src.connect(filter)
  patch(filter, bus, v, t, d, pan, attack)
  src.start(t, Math.random() * 0.6)
  src.stop(t + d + attack + 0.01)
}
const hz = (n) => 440 * Math.pow(2, (n - 69) / 12)
function panNote(n, t, v, d, bus = music, pan = 0.16) {
  let f = hz(n)
  tone(f * 1.009, f * 0.997, v, t, d, bus, 'sine', pan)
  tone(f * 2.018, f * 2, v * 0.45, t, d * 0.48, bus, 'sine', pan)
  tone(f * 3.973, null, v * 0.16, t, d * 0.24, bus, 'sine', pan)
  tone(f * 0.997, null, v * 0.24, t + 0.012, d * 1.25, bus, 'sine', pan)
  tone(f, null, v * 0.115, t + 0.213, d * 0.98, bus, 'sine', -pan)
}
const chords = [
  [38, 57, 60, 65],
  [43, 59, 62, 65],
  [36, 55, 60, 64],
  [45, 57, 60, 64],
  [41, 57, 60, 65],
  [40, 56, 59, 62],
  [45, 55, 60, 64],
  [45, 57, 60, 64],
  [41, 57, 60, 65],
  [43, 59, 62, 65],
  [40, 55, 59, 62],
  [45, 57, 60, 64],
  [38, 57, 60, 65],
  [43, 59, 62, 65],
  [36, 55, 60, 64],
  [40, 56, 59, 62],
]
// Pairs of sixteenth offset and note for the two eight-bar phrases.
const tune = [
  [0, 74, 3, 77, 6, 81, 10, 77, 14, 74],
  [2, 71, 6, 74, 9, 77, 12, 74],
  [0, 76, 4, 79, 7, 76, 10, 72],
  [2, 69, 5, 72, 11, 76, 14, 74],
  [0, 72, 3, 69, 6, 72, 9, 77, 12, 76],
  [0, 74, 4, 68, 10, 71, 12, 74],
  [0, 72, 3, 76, 6, 81, 11, 79, 14, 76],
  [2, 72, 6, 69, 12, 69],
  [0, 77, 3, 76, 6, 72, 11, 69, 14, 72],
  [0, 71, 3, 74, 6, 79, 10, 77, 13, 74],
  [2, 71, 5, 74, 8, 76, 11, 79],
  [0, 81, 4, 76, 7, 72, 10, 69, 14, 72],
  [0, 74, 5, 77, 8, 74, 11, 69],
  [0, 71, 3, 74, 6, 77, 9, 79, 12, 83],
  [0, 84, 3, 79, 7, 76, 10, 72, 14, 71],
  [2, 68, 6, 71, 10, 76, 13, 74],
]
const interval = 60 / 114 / 4
function schedule() {
  if (ctx.state !== 'running') return
  if (nextBeat < ctx.currentTime) nextBeat = ctx.currentTime + 0.015
  while (nextBeat < ctx.currentTime + 0.23) {
    if (!musicOff && !quiet) beat(step, nextBeat + (step % 2 ? 0.008 : 0))
    step++
    nextBeat += interval
  }
}
function beat(k, t) {
  let i = k % 16,
    bar = Math.floor(k / 16) % 16,
    round = Math.floor(k / 256) % 4
  let [root, ...chord] = chords[bar]
  if ([0, 6, 8, 11, 14].includes(i)) {
    let n = root + { 0: 0, 6: 7, 8: 12, 11: 7, 14: 12 }[i]
    if (n > 53) n -= 12
    let f = hz(n)
    tone(f * 1.018, f * 0.995, 0.29, t, i === 0 ? 0.83 : 0.54)
    tone(f * 2, f * 1.97, 0.068, t, 0.25, music, 'triangle')
  }
  if ([2, 5, 10, 13].includes(i) && !(round === 2 && bar < 4)) {
    chord.forEach((n, j) => {
      tone(hz(n), null, i === 2 || i === 10 ? 0.077 : 0.045, t + j * 0.01, 0.27, music, 'triangle', -0.28)
      tone(hz(n + 12), null, 0.019, t + j * 0.01, 0.13, music, 'sine', -0.28)
    })
  }
  let phrase = tune[bar]
  if (!((round === 2 && bar < 8) || (round === 3 && bar >= 12)))
    for (let j = 0; j < phrase.length; j += 2) {
      if (i !== phrase[j]) continue
      let note = phrase[j + 1] - (round === 1 && bar < 8 ? 12 : 0)
      panNote(note, t, 0.129, i === 0 ? 0.85 : 0.63)
      if (round === 1 && bar >= 8) panNote(note - 12, t + 0.02, 0.064, 0.6, music, -0.23)
    }
  if ([0, 6, 10].includes(i)) {
    tone(148, 42, 0.34, t, 0.37)
    hiss(800, 0.45, 0.068, t, 0.077)
  }
  if (i % 2 === 0) hiss(7800, 1.45, i % 4 ? 0.084 : 0.043, t, 0.112, music, 0.3)
  if (i === 4 || i === 12) {
    hiss(2050, 0.62, 0.122, t, 0.205, music, -0.19)
    tone(242, 164, 0.15, t, 0.17, music, 'triangle', -0.16)
  }
  if ((bar % 2 ? [4, 8] : [0, 6, 12]).includes(i)) {
    tone(903, 721, 0.066, t, 0.095, music, 'sine', -0.47)
    tone(1402, null, 0.035, t, 0.083, music, 'sine', -0.47)
  }
  if ([3, 7, 13, 15].includes(i) && round !== 2) {
    tone(i === 3 ? 302 : 231, 135, 0.107, t, 0.27, music, 'sine', 0.38)
    hiss(1538, 0.9, 0.037, t, 0.149, music, 0.38)
  }
}
const cooldown = {
  bolt: 0.094,
  boom: 0.164,
  arc: 0.14,
  dart: 0.18,
  snow: 0.19,
  heal: 0.26,
  pulse: 0.45,
  pop: 0.075,
  leak: 0.18,
}
export function sound(id, x = 640) {
  if (!ctx || quiet || ctx.state !== 'running') return
  const t = ctx.currentTime + 0.003
  if ((last[id] || -2) + (cooldown[id] || 0) > t) return
  last[id] = t
  const pan = (x / 640 - 1) * 0.54
  const bend = (a, b, v, d, kind = 'sine', delay = 0) => tone(a, b, v, t + delay, d, fx, kind, pan)
  const air = (f, v, d, q = 0.64) => hiss(f, q, v, t, d, fx, pan)
  const notes = (a, v = 0.13, s = 0.081, d = 0.33) =>
    a.forEach((n, i) => panNote(n, t + i * s, v, d, fx, pan))
  switch (id) {
    case 'boom':
      bend(132, 32, 0.34, 0.51)
      air(310, 0.4, 0.51)
      air(1630, 0.081, 0.22)
      break
    case 'bolt':
      bend(744, 179, 0.058, 0.096, 'triangle')
      air(2422, 0.07, 0.085)
      break
    case 'pop':
      bend(400 + (Math.floor(t * 8) % 4) * 100, 1050, 0.056, 0.129)
      break
    case 'pulse':
      bend(706, 748, 0.036, 0.39)
      bend(706, 748, 0.023, 0.44, 'sine', 0.13)
      break
    case 'snow':
      air(6100, 0.066, 0.48)
      bend(1568, 1525, 0.036, 0.36)
      bend(2093, 2010, 0.023, 0.31, 'sine', 0.047)
      break
    case 'arc':
      air(3350, 0.079, 0.19)
      bend(230, 931, 0.039, 0.19, 'sawtooth')
      bend(780, 310, 0.036, 0.151, 'triangle')
      break
    case 'dart':
      bend(851, 209, 0.053, 0.28)
      air(1535, 0.036, 0.13)
      break
    case 'heal':
      notes([76, 81], 0.035)
      break
    case 'boss':
      bend(146, 110, 0.17, 1.2, 'triangle')
      bend(219, 165, 0.12, 1.08, 'triangle', 0.13)
      bend(110, 82, 0.19, 1.29, 'triangle', 0.35)
      break
    case 'send':
      notes([62, 69, 74], 0.165, 0.098, 0.55)
      break
    case 'leak':
      bend(442, 180, 0.19, 0.6, 'triangle')
      bend(371, 154, 0.11, 0.46, 'triangle', 0.11)
      break
    case 'win':
      notes([60, 64, 67, 72, 76, 79, 84], 0.23, 0.138, 1.26)
      break
    case 'lose':
      notes([57, 55, 53, 50, 45], 0.19, 0.212, 1.24)
      break
    case 'build':
      air(516, 0.21, 0.26)
      notes([64, 69], 0.16)
      break
    case 'clear':
      notes([67, 72, 76, 79], 0.147, 0.091, 0.73)
      break
    case 'upgrade':
      notes([67, 72, 76], 0.15)
      break
    case 'undo':
    case 'sell':
      notes([76, 69], 0.12)
      break
    case 'error':
      bend(240, 122, 0.14, 0.32, 'triangle')
      break
    case 'button':
      bend(675, 496, 0.096, 0.15)
      break
  }
}
