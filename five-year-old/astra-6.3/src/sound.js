// A small sample kitchen. All the waveforms, including the voices, are made here.
import { randGen, sin, cos, pi, tau, mix, clamp } from './art.js'
import { bed, worlds } from './worlds.js'
const hz = 32000
const down = Math.exp
const note = (n) => 261.625565 * 2 ** (n / 12)
function envelope(t, length, attack = 0.012, release = 0.061) {
  return clamp(t / attack) * clamp((length - t) / release)
}
function sample(seconds, fn) {
  let data = new Float32Array(Math.ceil(hz * seconds))
  for (let i = 0; i < data.length; i++) data[i] = fn(i / hz, i, seconds)
  return data
}
function pitched(f, dur, decay, partials, attack = 0.005) {
  return sample(dur, (t, i, d) => {
    let y = 0
    for (let [a, w, u, det] of partials)
      y += w * down(-t * decay * u) * sin(t * tau * f * a + (det || 0) * sin(16 * t))
    return y * envelope(t, d, attack, 0.166)
  })
}
// Rubber lip buzz. The pulses bunch together, break and splutter.
function raspberry(seed) {
  let r = randGen(seed + 1127)
  let d = [0.57, 0.642, 0.348, 0.825, 0.443, 0.75][seed],
    base = [94, 78, 157, 73, 113, 77][seed]
  let jitter = 0,
    phase = 0,
    bump = r(),
    thud = 0,
    hiss = 0,
    f0 = 0,
    f1 = 0,
    jump = 0.18 + r() * 0.207
  return sample(d, (t) => {
    let x = t / d
    let f = base * (1.31 - 0.653 * x + 0.134 * sin(28 * x) + 0.092 * sin(57 * x) + 0.352 * bump)
    if (seed === 1) f *= 0.761 + x * 0.68
    if (seed === 2) f *= 1.14 - 0.342 * x
    if (seed === 3) f *= x > 0.63 ? 1.518 : 0.909
    if (seed === 4) f *= 1 + 0.437 * sin(x * 4)
    if (seed === 5) f *= x < 0.72 ? 0.82 : 1.754
    phase += f / hz
    jitter += 0.034 * (r() * 2 - 1 - jitter)
    if (phase > 1) {
      phase -= 1
      bump = r() - 0.5
    }
    let noise = 2 * r() - 1
    thud += 0.038 * (noise - thud)
    hiss += 0.301 * (noise - hiss)
    let puff = down(-7 * phase)
    let burr =
      0.54 * sin(phase * tau) +
      0.29 * sin(phase * tau * 2) +
      0.278 * sin(phase * tau * 3.01) +
      0.15 * sin(phase * tau * 5)
    let air = 0.816 * thud + 1.72 * (hiss - thud) * puff + 0.7 * jitter
    let j = seed === 3 || seed === 0 || seed === 5 ? 1 - 0.987 * down(-((x - jump) ** 2) * 1242) : 1
    let amount = (0.716 + 0.234 * cos(31 * x) + 0.13 * sin(13 * x)) * j
    let y = (burr + air) * amount
    // Resonant low pass for the toy speaker.
    f0 += 0.147 * f1
    f1 += 0.147 * (y - f0 - f1 * 0.898)
    const lips = sin(phase * tau * 6.56 + 0.45 * sin(t * 52) + jitter * 0.848) * down(-phase * 3.624)
    const pop = sin(t * tau * mix(452, 281, x)) * 0.19 * puff
    const pulse = seed % 2 ? 0.76 + 0.226 * sin(t * 41.6) : 1
    const rip =
      0.607 * sin(phase * tau * 4 + 0.381 * sin(28 * t)) + 0.635 * lips + 1.41 * (hiss - thud) * puff
    return Math.tanh(1.064 * f0 + 0.779 * amount * rip + pop * j) * envelope(t, d, 0.009, 0.061) * pulse
  })
}
function pop(high, low, d, slip = 0) {
  let p = 0
  return sample(d, (t) => {
    let x = t / d
    p += (tau * mix(low, high, (1 - x) ** 2)) / hz
    return (0.832 * sin(p) + 0.159 * sin(2 * p + slip)) * envelope(t, d, 0.003, 0.037) * down(-3.163 * x)
  })
}
// Add up a glottal oscillator's harmonics, emphasizing the moving formants.
function voice(id) {
  let giggle = id === 1 || id === 5
  let dur = [0.342, 0.552, 0.315, 0.573, 0.154, 0.442][id],
    phase = 0
  const f = [384, 505, 369, 169, 291, 531][id]
  return sample(dur, (t) => {
    let x = t / dur,
      u = giggle ? (x * 3) % 1 : x
    let fr = f * (0.862 + sin(u * pi) * 0.347 + 0.042 * sin(t * 62))
    if (id === 1) fr += x * 49
    if (id === 2) fr *= 1.264 - 0.694 * x
    if (id === 3) fr *= 1.36 - 0.783 * x + 0.031 * sin(t * 122)
    if (id === 4) fr *= 1.496 - 0.424 * x + 0.192 * sin(7.21 * x)
    if (id === 5) fr *= 1.238 - x * 0.39
    phase += (tau * fr) / hz
    let smile = sin(u * pi)
    let one = 620 + 221 * smile,
      two = id === 2 ? 1108 : 1573 + 364 * smile
    if (id === 4) {
      one = 858
      two = 1184
    }
    let y = 0
    for (let j = 1; j <= 10; j++) {
      let z = j * fr
      let a =
        0.523 / (j * j) +
        0.467 * down(-(((z - one) / 235) ** 2)) +
        0.217 * down(-(((z - two) / 302) ** 2))
      y += sin(phase * j + 0.03 * j) * a
    }
    return y * envelope(u, 1, 0.128, 0.396) * envelope(t, dur, 0.014, 0.053) * 0.74
  })
}
function percussion(id) {
  let r = randGen(789),
    a = 0,
    h = 0
  return sample(0.199, (t, i, d) => {
    let n = r() * 2 - 1
    h += 0.472 * (n - h)
    a += (tau * (68 + 142 * down(-36 * t))) / hz
    if (id === 0) return sin(a) * down(-22 * t) * envelope(t, d, 0.002, 0.02)
    if (id === 1)
      return (n - h + 0.137 * sin(t * tau * 1268)) * down(-43 * t) * envelope(t, d, 0.007, 0.02)
    return (h * 0.36 + 0.418 * sin(a * 4.49)) * down(-37 * t) * envelope(t, d, 0.002, 0.02)
  })
}
function synth(id) {
  switch (id) {
    case 'uke':
      return pitched(note(0), 1.13, 5.57, [
        [1, 0.45, 1],
        [2, 0.28, 1.53],
        [3, 0.154, 2.55],
        [4, 0.086, 3],
        [6.01, 0.193, 4],
        [1.006, 0.35, 0.93, 0.063],
      ])
    case 'bass':
      return pitched(note(-19), 1.47, 4.56, [
        [1, 0.53, 1],
        [2, 0.372, 1.04],
        [3, 0.211, 1.574],
        [4, 0.156, 3.47],
        [5, 0.092, 4],
      ])
    case 'keys':
      return pitched(note(12), 1.105, 4.79, [
        [1, 0.75, 1],
        [2, 0.236, 1.83],
        [3.97, 0.16, 4.1],
        [1.003, 0.15, 1.2],
      ])
    case 'bell':
      return pitched(note(16), 2.123, 2.328, [
        [1, 0.65, 1],
        [2.01, 0.179, 1.61],
        [3, 0.075, 2.91],
        [4.147, 0.094, 2.54],
        [5.39, 0.031, 3],
        [1.003, 0.236, 1],
      ])
    case 'soft':
      return pitched(
        note(0),
        3.75,
        1.44,
        [
          [1, 0.471, 1, 0.037],
          [1.998, 0.217, 1.9],
          [3.007, 0.052, 2.127],
          [1.007, 0.335, 1],
        ],
        0.122
      )
    case 'pop':
      return pop(299, 1103, 0.139)
    case 'squeak':
      return pop(686, 317, 0.16)
    case 'gulp':
      return pop(396, 77, 0.157)
    case 'chirp':
      return pop(684, 1641, 0.172)
  }
  if (id[0] === 't') return raspberry(+id[1])
  if (id[0] === 'v') return voice(+id[1])
  return percussion(+id[1])
}
// Each little phrase leaves room for a child to play the reply.
const harmony = [
  [0, 4, 7, 9],
  [-5, 0, 2, 7],
  [-3, 0, 4, 7],
  [-7, -3, 0, 4],
  [-5, 0, 4, 7],
  [-3, 0, 4, 9],
  [-7, -3, 0, 2],
  [-5, -1, 2, 7],
  [0, 4, 7, 12],
  [-1, 2, 7, 9],
  [-3, 0, 4, 7],
  [-7, -3, 0, 4],
  [-7, -3, 0, 5],
  [-5, 0, 2, 7],
  [0, 4, 7, 9],
  [0, 4, 7, 12],
]
const phrases = [
  [
    [0, 12],
    [3, 16],
    [4, 19],
    [6, 21],
  ],
  [
    [0, 19],
    [4, 14],
    [5, 16],
  ],
  [
    [0, 12],
    [2, 9],
    [5, 7],
  ],
  [],
  [
    [0, 7],
    [1, 9],
    [4, 14],
  ],
  [
    [0, 16],
    [4, 12],
    [5, 9],
  ],
  [
    [2, 12],
    [4, 9],
    [6, 7],
  ],
  [],
  [
    [0, 19],
    [2, 21],
    [4, 24],
    [7, 21],
  ],
  [
    [0, 19],
    [2, 16],
    [5, 14],
  ],
  [
    [0, 12],
    [2, 9],
    [4, 12],
    [6, 16],
  ],
  [],
  [
    [0, 12],
    [2, 9],
    [4, 12],
    [5, 9],
  ],
  [
    [0, 7],
    [3, 12],
    [4, 14],
    [6, 16],
  ],
  [[0, 12]],
  [],
]
const pent = [0, 2, 4, 7, 9, 12, 14, 16, 19]
export function audio() {
  let ctx,
    master,
    room,
    beat = 0,
    next = 0,
    world = 0,
    playing = 0,
    fxCount = 0,
    frame = 0
  let r = randGen(761),
    buffers = {},
    last = {},
    repeat = 0
  function open() {
    if (!ctx) {
      const Audio = window.AudioContext || window.webkitAudioContext
      if (!Audio) return
      ctx = new Audio({ latencyHint: 'interactive' })
      master = ctx.createGain()
      master.gain.value = 0.799
      let comp = ctx.createDynamicsCompressor()
      comp.threshold.value = -15
      comp.knee.value = 14
      comp.attack.value = 0.003
      comp.release.value = 0.164
      comp.ratio.value = 5
      master.connect(comp)
      comp.connect(ctx.destination)
      room = ctx.createDelay(1)
      room.delayTime.value = 0.254
      let level = ctx.createGain()
      level.gain.value = 0.143
      let filter = ctx.createBiquadFilter()
      filter.frequency.value = 2400
      room.connect(filter)
      filter.connect(level)
      level.connect(master)
      level.connect(room)
    }
    if (ctx.state === 'suspended' || ctx.state === 'interrupted') ctx.resume().catch(() => {})
  }
  function put(id, volume, rate = 1, delay = 0, space = false) {
    if (!ctx || ctx.state !== 'running' || !Number.isFinite(rate) || playing > 85) return
    let b = buffers[id]
    if (!b) {
      let wave = synth(id)
      b = ctx.createBuffer(1, wave.length, hz)
      b.getChannelData(0).set(wave)
      buffers[id] = b
    }
    const a = ctx.createBufferSource(),
      g = ctx.createGain()
    a.buffer = b
    g.gain.value = volume
    a.playbackRate.value = rate
    a.connect(g)
    g.connect(master)
    if (space) g.connect(room)
    playing++
    a.onended = () => {
      a.disconnect()
      g.disconnect()
      playing--
    }
    a.start(ctx.currentTime + Math.max(0.002, delay))
  }
  function key(id, p, v, d = 0, reverb = true) {
    let offset = { keys: 12, bell: 16, bass: -19 }[id] || 0
    put(id, v, 2 ** ((p - offset) / 12), d, reverb)
  }
  function chord(notes, delay = 0.076, strength = 0.16, k = 'bell') {
    notes.forEach((n, i) => key(k, n, strength * (1 - i * 0.083), delay * i))
  }
  function sound(id, rate = 1, which = 0, w = world) {
    if (!ctx || ctx.state !== 'running') return
    let t = ctx.currentTime
    const gap =
      { pop: 0.052, harp: 0.072, toot: 0.147, sing: 0.115, squeak: 0.088, pet: 0.163, rest: 0.174 }[id] ||
      0.079
    if (t - last[id] < gap) return
    if (t - frame > 0.093) {
      fxCount = 0
      frame = t
    }
    if (fxCount++ > 6) return
    last[id] = t
    let n = worlds[w].tune
    switch (id) {
      case 'toot': {
        const k = (which + repeat++ * 2 + Math.floor(r() * 3)) % 6
        put(
          't' + k,
          0.595,
          clamp((1.223 - 0.221 * rate) * (1.04 - which * 0.039) + r() * 0.076, 0.761, 1.24)
        )
        if (r() > 0.5) put('v1', 0.194, 0.824 + r() * 0.231, 0.644)
        break
      }
      case 'burp':
        put('v3', 0.416, 0.96 + r() * 0.42)
        put('t2', 0.27, 0.67, 0.154)
        break
      case 'eat':
        put('gulp', 0.391, 1.378)
        put('gulp', 0.352, 1.05, 0.134)
        put('gulp', 0.387, 0.793, 0.29)
        break
      case 'pop':
        put('pop', 0.25, rate * (0.793 + r() * 0.4))
        break
      case 'harp':
        key('bell', n + pent[clamp(Math.floor((rate - 0.52) * 7), 0, 8)] + 12, 0.144)
        put('pop', 0.16, rate)
        break
      case 'pet': {
        let k = ['duck', 'fish', 'chick', 'chicklet'].includes(which)
          ? 4
          : ['kitty', 'bear', 'penguin', 'pig'].includes(which)
            ? 2
            : 5
        put('v' + k, 0.219, rate * (0.932 + r() * 0.156))
        if (k === 4 && r() > 0.78) put('v4', 0.135, 1.219, 0.193)
        break
      }
      case 'croak':
        put('v3', 0.313, 1.098)
        put('v3', 0.25, 1.434, 0.421)
        break
      case 'hoof':
        put('d2', 0.252, 0.8)
        put('d2', 0.228, 1.137, 0.101)
        break
      case 'squeak':
        put('squeak', 0.241, rate * (1.04 + r() * 0.274))
        break
      case 'sing':
        put('v0', 0.279, [0.828, 1.047, 1.224][which] * rate)
        key('keys', n + [7, 12, 16][which], 0.128)
        break
      case 'choir':
        put(which === 1 ? 'v2' : 'v0', 0.178, [0.828, 1.122, 1.224][which] * rate)
        key('keys', n + [7, 12, 16][which], 0.183)
        break
      case 'hat':
        chord([12, 16, 19, 24].map((v) => v + n))
        put('v1', 0.257, 1, 0.41)
        break
      case 'travel':
        chord([12, 16, 19, 24, 28, 31], 0.085, 0.223)
        put('chirp', 0.171, 0.631, 0.27)
        break
      case 'wake':
        chord([0, 7, 12, 16, 19], 0.13)
        break
      case 'sleep':
        chord([19, 16, 12, 7, 0], 0.479, 0.143, 'soft')
        break
      case 'rest':
        key('bell', pent[which] + (rate > 1 ? 12 : 0), 0.117)
        break
      case 'cloud':
        put('v5', 0.245, 0.851)
        chord([12, 16, 19], 0.057, 0.133)
        break
    }
  }
  function playBeat(s, d) {
    const bar = (beat >> 3) % 16,
      j = beat % 8,
      k = worlds[s.world].tune
    let sleepy = s.played > 986 || s.world === bed
    let theme = harmony[bar]
    let fade = clamp((13 - s.time + s.lastTouch) / 9, 0.186, 1)
    if (sleepy) {
      if (j === 0) key('soft', theme[0], 0.127 * fade, d)
      if (!(j % 2) && s.world !== bed) key('bell', theme[(j / 2) % 4] + 12, 0.102 * fade, d)
      return
    }
    let walk = (beat >> 7) % 4
    if (j === 0 || j === 4) {
      let p = theme[j === 0 ? 0 : 2] - 12
      key('bass', k + p, 0.186 * fade, d, false)
      put('d0', 0.116 * fade, 0.832, d)
    }
    if ((j === 2 || j === 6) && fade > 0.3) put('d2', 0.079 * fade, 1, d)
    if (j % 2 === 1 && fade > 0.3) put('d1', (j === 3 ? 0.047 : 0.071) * fade, 1.217, d)
    if (j === 0 || j === 3 || j === 6) {
      for (let l = 0; l < 3; l++) key('uke', theme[l + 1] + k, 0.093 * fade, d + 0.017 * l)
    }
    if (walk === 2 && j % 2 === 0) key('soft', k + theme[j / 2] + 12, 0.088 * fade, d)
    if (walk !== 2)
      for (let [index, n] of phrases[bar]) {
        if (index === j) key(walk === 1 ? 'bell' : 'keys', k + n, 0.126 * fade, d)
      }
  }
  function step(s) {
    if (!ctx || ctx.state !== 'running') return
    world = s.world
    master.gain.value = 0.799 - 0.304 * clamp((s.played - 984) / 29)
    let now = ctx.currentTime
    if (next < now - 0.107) next = now
    while (next < now + 0.143) {
      playBeat(s, next - now)
      let tempo = [0.244, 0.263, 0.217, 0.275, 0.239, 0.247, 0.293, 0.259, 0.512][world]
      if (s.played > 986) tempo = mix(tempo, 0.545, clamp((s.played - 986) / 31))
      next += tempo * (beat % 2 ? 0.909 : 1.091)
      beat++
    }
  }
  function hide() {
    if (ctx && ctx.state === 'running') ctx.suspend()
  }
  return { open, sound, step, hide }
}
