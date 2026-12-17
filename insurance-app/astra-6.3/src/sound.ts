// An original small score. Rain on the lake gives way to a quiet piano cadence.
// This module is only started by the hands-free web walkthrough.
export function score() {
  const ctx = new AudioContext()
  void ctx.resume()
  const output = ctx.createGain()
  const reverb = ctx.createConvolver()
  const tail = ctx.createGain()
  output.gain.value = 0.72
  tail.gain.value = 0.23
  output.connect(ctx.destination)
  reverb.connect(tail).connect(output)
  const noise = (seconds: number, decay = 0) => {
    const b = ctx.createBuffer(2, ctx.sampleRate * seconds, ctx.sampleRate)
    for (let ch = 0; ch < 2; ch++) {
      const v = b.getChannelData(ch)
      for (let i = 0; i < v.length; i++)
        v[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / v.length, decay)
    }
    return b
  }
  reverb.buffer = noise(2.1, 3)
  const zero = ctx.currentTime + 0.04
  const rain = ctx.createBufferSource()
  rain.buffer = noise(4)
  rain.loop = true
  const wind = ctx.createBiquadFilter()
  wind.type = 'lowpass'
  wind.frequency.value = 1650
  wind.Q.value = 0.28
  const level = ctx.createGain()
  level.gain.setValueAtTime(0.001, zero)
  for (const [t, g] of [
    [1, 0.29],
    [9, 0.19],
    [20, 0.14],
    [21, 0.26],
    [24, 0.12],
    [34, 0.07],
    [42, 0.095],
    [48, 0.04],
    [59, 0.001],
  ])
    level.gain.linearRampToValueAtTime(g, zero + t)
  rain.connect(wind).connect(level).connect(output)
  rain.start(zero)
  rain.stop(zero + 60)
  function note(hz: number, start: number, duration: number, volume: number, soft = false) {
    const t = Math.max(ctx.currentTime, start)
    const env = ctx.createGain()
    env.gain.setValueAtTime(0, t)
    env.gain.linearRampToValueAtTime(volume, t + Math.min(duration / 5, soft ? 0.48 : 0.009))
    env.gain.exponentialRampToValueAtTime(0.00008, t + duration)
    env.connect(output)
    if (duration > 1) env.connect(reverb)
    for (const [overtone, amount] of duration < 1
      ? [[1, 1]]
      : soft
        ? [
            [1, 1],
            [0.997, 0.36],
          ]
        : [
            [1, 1],
            [2.002, 0.26],
            [3.004, 0.09],
            [4.01, 0.042],
          ]) {
      const osc = ctx.createOscillator()
      osc.frequency.value = hz * overtone
      const gain = ctx.createGain()
      gain.gain.value = amount
      osc.connect(gain).connect(env)
      osc.start(t)
      osc.stop(t + duration + 0.01)
    }
  }
  const freq = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12)
  const chords = [
    [38, 57, 64, 66],
    [35, 54, 62, 69],
    [31, 55, 59, 66],
    [38, 57, 62, 64],
    [35, 54, 62, 69],
    [33, 52, 61, 64],
    [31, 55, 59, 66],
    [33, 52, 59, 64],
    [38, 54, 61, 69],
    [31, 50, 59, 66],
    [35, 54, 62, 69],
    [33, 52, 61, 71],
    [31, 55, 62, 71],
    [33, 57, 61, 69],
    [38, 54, 64, 69],
  ]
  chords.forEach(([bass, a, b, c], i) => {
    const t = zero + 4 * i + 0.1
    note(freq(bass), t, 6, 0.092, true)
    note(freq(a), t + 0.15, 5, 0.067, true)
    note(freq(b), t + 0.04, 4, 0.074)
    note(freq(c), t + 0.97, 4, 0.063)
    if (i % 3 !== 1) note(freq(a + 12), t + 2.49, 2.6, 0.042)
    if (i % 3 === 1) note(freq(b), t + 2.98, 3, 0.042)
  })
  output.gain.setValueAtTime(0.72, zero + 56)
  output.gain.linearRampToValueAtTime(0, zero + 59.6)
  const tick = () => {
    note(310, ctx.currentTime, 0.09, 0.13)
    note(740, ctx.currentTime, 0.048, 0.06)
  }
  const chime = () => {
    note(freq(74), ctx.currentTime, 1.1, 0.13)
    note(freq(81), ctx.currentTime + 0.14, 1.6, 0.082)
  }
  setTimeout(() => ctx.close(), 60500)
  return { tick, chime }
}
