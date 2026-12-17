// Everything in this mix starts as an oscillator or noise.
const vowels = {
  a: [770, 1220, 2620],
  e: [560, 1820, 2510],
  i: [320, 2180, 2910],
  o: [533, 794, 2670],
  u: [335, 680, 2150],
  A: [640, 1740, 2380],
  I: [425, 1745, 2530],
  E: [480, 1320, 1650],
  U: [601, 1120, 2240],
  n: [265, 1460, 2210],
  m: [241, 990, 2220],
  l: [384, 1090, 2460],
  r: [445, 1100, 1470],
  w: [360, 690, 2170],
  f: [940, 3240, 4500],
  s: [3740, 5400, 6100],
  h: [682, 1360, 2200],
  t: [1980, 4300, 6700],
  k: [1610, 2560, 4800],
  p: [700, 1300, 3280],
  b: [155, 800, 1680],
  d: [155, 1440, 2420],
}
// A tiny formant synth for the PA. Symbol, duration in centiseconds, pitch.
const calls = {
  fire: 'a12 n7 _2 f14 a18 I8 E11 r7',
  dunk: 's11 l8 A19 m12 _6 t6 a16 I7 m12',
  block: 's9 t4 a22 p6 _5 k5 o15 u5 l6 d5',
  deep: 'f8 r6 U6 m6 _5 d6 i29 p8',
  steal: 's10 t5 o18 u6 l5 E5 n9',
  tip: 'l6 e10 t3 s10 _6 d3 o25 u8',
  lob: 'U12 p3 _10 t4 a21 _2 p4',
  power: 'p6 a21 U6 E9 r8',
  win: 'f7 I7 n5 I7 s10 t4',
  net: 'p5 u11 r5 _5 s9 I7 l7 k5',
}
function talk(ctx, phrase) {
  const phones = calls[phrase].split(' ').map((piece) => [piece[0], parseInt(piece.slice(1)) * 220])
  const count = phones.reduce((a, v) => a + v[1], 0)
  const buffer = ctx.createBuffer(1, count, 22000),
    wave = buffer.getChannelData(0)
  let phase = 0,
    j = 0
  const state = [
    [0, 0],
    [0, 0],
    [0, 0],
  ]
  let last = null
  for (let [letter, len] of phones) {
    const form = vowels[letter]
    if (!form) {
      j += len
      continue
    }
    const hiss = 'sfhtkp'.includes(letter)
    for (let i = 0; i < len; i++, j++) {
      const t = j / count
      const pitch = 111 + 32 * Math.sin(t * 4.46) + 19 * Math.sin(t * 12.56) + 2 * Math.sin(j * 0.01)
      phase = (phase + pitch / 22000) % 1
      const src = hiss ? (Math.random() * 2 - 1) * 0.26 : phase < pitch / 22000 ? 1 : 0
      let total = 0
      for (let k = 0; k < 3; k++) {
        const v = last && !hiss ? Math.min(1, i / 492) : 1
        const f = form[k] * v + (last?.[k] || 0) * (1 - v)
        const [a, b] = state[k],
          r = hiss ? 0.921 : 0.987 - k * 0.006
        const n = 2 * r * Math.cos((6.283 * f) / 22000) * a - r * r * b + src
        state[k][1] = a
        state[k][0] = n
        total += n * (hiss ? 0.48 : [0.14, 0.245, 0.188][k])
      }
      wave[j] =
        Math.tanh(
          total *
            (hiss
              ? 'ph'.includes(letter)
                ? 0.23
                : 'kf'.includes(letter)
                  ? 0.43
                  : 0.59
              : 'nml'.includes(letter)
                ? 0.29
                : 1.13),
        ) * Math.min(i / 95, 1, (len - i) / 85)
    }
    last = hiss ? null : form
  }
  return buffer
}
export function sound() {
  const ctx = new AudioContext({ latencyHint: 'interactive' })
  const main = ctx.createGain(),
    comp = ctx.createDynamicsCompressor()
  const space = ctx.createDelay(),
    wet = ctx.createGain()
  main.gain.value = 0.74
  main.connect(comp)
  comp.connect(ctx.destination)
  space.delayTime.value = 0.162
  space.connect(wet)
  wet.gain.value = 0.21
  wet.connect(main)
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const a = noise.getChannelData(0)
  for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1
  function note(hz, end, dur, vol, type = 'sine', start = ctx.currentTime, send = false, attack = 0.005) {
    let src = ctx.createOscillator(),
      gain = ctx.createGain()
    src.type = type
    src.frequency.setValueAtTime(hz, start)
    src.frequency.exponentialRampToValueAtTime(end, start + dur)
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.linearRampToValueAtTime(vol, start + attack)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur)
    src.connect(gain)
    gain.connect(main)
    if (send) gain.connect(space)
    src.start(start)
    src.stop(start + dur + 0.01)
  }
  function hiss(hz, len, vol, t = ctx.currentTime, Q = 0.95, rise = 0.002) {
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain()
    source.buffer = noise
    source.loop = true
    filter.type = 'bandpass'
    filter.frequency.value = hz
    filter.Q.value = Q
    source.connect(filter)
    filter.connect(gain)
    gain.connect(main)
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(vol, t + rise)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + len)
    source.start(t, Math.random())
    source.stop(t + len)
  }
  const voices = {}
  let last = -1
  function voice(line) {
    const t = ctx.currentTime
    if (t - last < 1.48 || !line) return
    last = t
    const b = ctx.createBufferSource(),
      gain = ctx.createGain()
    b.buffer = voices[line] ??= talk(ctx, line)
    gain.gain.value = 0.54
    b.playbackRate.value = 0.94
    b.connect(gain)
    gain.connect(main)
    gain.connect(space)
    b.start(t + 0.07)
  }
  const freq = (n) => 440 * 2 ** ((n - 69) / 12)
  let tick = 0,
    next = 0,
    live = false
  function rhythm() {
    if (ctx.state !== 'running') return
    const now = ctx.currentTime,
      pace = 60 / 111 / 4
    if (next < now - 0.05) next = now
    while (next < now + 0.142) {
      const k = tick % 16,
        bar = Math.floor(tick / 16) % 16,
        t = next + (k % 2 ? 0.014 : 0)
      const base = [38, 38, 41, 36, 38, 38, 34, 36][bar % 8]
      if ([0, 6, 10].includes(k) || (k === 15 && bar % 2)) {
        note(178, 42, 0.245, live ? 0.274 : 0.37, 'sine', t)
        note(99, 40, 0.088, 0.134, 'triangle', t)
      }
      if ([4, 12].includes(k) || (bar % 4 === 3 && k === 14)) {
        hiss(1950, 0.187, 0.151, t)
        hiss(3700, 0.144, 0.092, t + 0.022)
        note(216, 127, 0.178, 0.13, 'triangle', t)
      }
      if (k % 2 === 0 || k === 7 || k === 13)
        hiss(8950, k === 10 ? 0.181 : 0.058, k % 4 === 2 ? 0.075 : 0.045, t, 1.55)
      const n = [0, -1, -1, 12, -1, -1, 0, -1, 7, -1, 10, -1, -1, 12, 10, -1][k]
      if (n >= 0) {
        const f = freq(base + n)
        note(f, f * 0.99, k === 0 ? 0.46 : 0.286, 0.162, 'triangle', t)
        note(f * 0.5, f * 0.5, 0.27, 0.093, 'sine', t)
      }
      if ([2, 7, 11].includes(k) && (!live || bar % 4 < 2)) {
        for (let n of [12, 19, 22, base === 38 ? 27 : 28]) {
          const f = freq(base + n)
          note(f, f * 1.005, 0.21, live ? 0.022 : 0.036, 'sawtooth', t, true)
        }
      }
      if (!live || bar % 8 > 5) {
        const lead = [74, 77, 81, 84, 81, 79, 77, 72, 74, 72, 69, 65, 69, 72, 77, 79]
        if ([0, 3, 6, 10].includes(k)) {
          const f = freq(lead[(bar % 4) * 4 + [0, 3, 6, 10].indexOf(k)])
          note(f * 0.93, f, k === 10 ? 0.72 : 0.28, 0.074, 'triangle', t, true, 0.027)
        }
      }
      tick++
      next += pace
    }
  }
  setInterval(rhythm, 42)
  const bounce = () => {
    note(167, 61, 0.159, 0.275)
    note(350, 139, 0.078, 0.085, 'triangle')
    hiss(442, 0.11, 0.077)
  }
  function cheer(big) {
    const t = ctx.currentTime
    hiss(833, 2.36, big ? 0.29 : 0.154, t, 0.8, 0.16)
    hiss(2320, 1.82, 0.093, t, 0.73, 0.12)
    for (let i = 0; i < (big ? 14 : 6); i++) {
      const f = 370 + Math.random() * 441
      note(f, f * (i % 2 ? 1.33 : 0.73), 0.49 + Math.random(), 0.018, 'sine', t + 0.31 * Math.random(), true, 0.155)
    }
  }
  function event(e) {
    const t = ctx.currentTime
    switch (e.type) {
      case 'menu':
        note(511, 906, 0.083, 0.071, 'square')
        break
      case 'play':
        note(330, 660, 0.34, 0.12, 'square', t, true)
        voice('tip')
        break
      case 'pass':
      case 'swipe':
        hiss(1170, 0.22, 0.169, t, 1.6, 0.041)
        break
      case 'shot':
        hiss(1760, 0.36, 0.131, t, 0.8, 0.066)
        if (e.perfect) note(955, 1450, 0.192, 0.08, 'sine', t, true)
        break
      case 'bounce':
        bounce()
        break
      case 'count':
        note(836, 836, 0.178, 0.11, 'square')
        break
      case 'step':
        note(1320, 710, 0.074, 0.03, 'sine')
        break
      case 'steal':
        voice('steal')
        note(670, 145, 0.182, 0.09, 'square')
        break
      case 'lob':
        voice('lob')
        break
      case 'shove':
      case 'block':
        note(235, 48, 0.24, 0.236, 'triangle')
        hiss(630, 0.26, 0.51)
        if (e.type === 'block') {
          cheer(false)
          voice('block')
        }
        break
      case 'launch':
        hiss(550, 0.73, 0.32, t, 1, 0.31)
        note(85, 512, 0.72, 0.17, 'triangle', t, true, 0.32)
        break
      case 'jump':
        note(981, 1666, 0.157, 0.049, 'sine', t, false, 0.034)
        break
      case 'miss':
        note(380, 346, 0.34, 0.101, 'triangle', t, true)
        note(146, 76, 0.23, 0.333)
        hiss(1800, 0.147, 0.1)
        break
      case 'score': {
        const dunk = e.what === 'dunk'
        cheer(dunk || e.hot)
        hiss(4080, 0.47, 0.23, t, 0.97, 0.071)
        if (dunk) {
          note(162, 33, 0.619, 0.63)
          hiss(420, 0.53, 0.51)
          for (let i = 0; i < 5; i++) note(301 + 63 * i, 306 + 59 * i, 0.34, 0.069, 'square', t + i * 0.019, true)
        } else
          for (let i = 0; i < 3; i++)
            note(freq(69 + i * 3), freq(69 + i * 3), 0.318, 0.085, 'triangle', t + 0.068 * i, true)
        voice(
          e.hot
            ? 'fire'
            : dunk
              ? Math.random() > 0.5
                ? 'dunk'
                : 'power'
              : e.points === 3
                ? 'deep'
                : Math.random() > 0.65
                  ? 'net'
                  : '',
        )
        break
      }
      case 'replay':
        hiss(1188, 0.74, 0.36, t, 1.4, 0.19)
        note(750, 128, 0.42, 0.095, 'triangle', t, true)
        break
      case 'horn':
      case 'violation':
        for (let f of [118, 121, 177]) note(f, f, 1.33, 0.136, 'sawtooth', t, true, 0.064)
        if (e.msg === 'FINAL') voice('win')
        break
    }
  }
  const wake = () => {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  }
  wake()
  return {
    wake,
    event,
    mute: (m) => main.gain.setTargetAtTime(m ? 0 : 0.74, ctx.currentTime, 0.015),
    game: (on) => {
      live = on
    },
  }
}
