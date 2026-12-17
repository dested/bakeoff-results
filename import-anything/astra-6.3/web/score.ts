// A short fingerpicked tune in D. Schedule in audio time so interactions and
// table rendering don't interrupt the pulse. Sounds are made from scratch.
export function soundtrack() {
  const started = performance.now()
  const ctx = new AudioContext()
  let playCue: (kind: string) => void = () => {}
  // Some browser profiles suspend audio until a real interaction. Keep the
  // film running, and start at the corresponding bar if audio becomes available.
  const resume = () => ctx.resume().catch(() => {})
  const begin = () => {
    if (ctx.state !== 'running') return
    window.removeEventListener('pointerdown', resume)
    window.removeEventListener('keydown', resume)
    ctx.removeEventListener('statechange', begin)
    const elapsed = (performance.now() - started) / 1000
    if (elapsed < 59) playCue = schedule(ctx, elapsed)
  }
  window.addEventListener('pointerdown', resume)
  window.addEventListener('keydown', resume)
  ctx.addEventListener('statechange', begin)
  if (ctx.state === 'running') begin()
  else resume()
  return (kind: string) => playCue(kind)
}
function schedule(ctx: AudioContext, elapsed: number) {
  const master = ctx.createGain(),
    limiter = ctx.createDynamicsCompressor()
  master.gain.value = 0.62
  limiter.threshold.value = -13
  limiter.knee.value = 7
  limiter.ratio.value = 5
  master.connect(limiter).connect(ctx.destination)
  const room = ctx.createConvolver(),
    wet = ctx.createGain()
  const impulse = ctx.createBuffer(2, Math.round(ctx.sampleRate * 1.2), ctx.sampleRate)
  for (let channel = 0; channel < 2; channel++) {
    let samples = impulse.getChannelData(channel)
    for (let i = 0; i < samples.length; i++)
      samples[i] = (Math.random() - 0.5) * Math.pow(1 - i / samples.length, 4)
  }
  room.buffer = impulse
  wet.gain.value = 0.18
  room.connect(wet).connect(master)
  function pan(x: number) {
    const node = ctx.createStereoPanner()
    node.pan.value = x
    node.connect(master)
    node.connect(room)
    return node
  }
  const guitar = pan(-0.24),
    lead = pan(0.19),
    keys = pan(0.37),
    bass = pan(0),
    foley = pan(-0.05)
  function note(
    out: AudioNode,
    n: number,
    t: number,
    v: number,
    len: number,
    parts: number[],
    attack = 0.007,
  ) {
    if (t < 0) return
    const env = ctx.createGain()
    env.gain.setValueAtTime(0, t)
    env.gain.linearRampToValueAtTime(v, t + attack)
    env.gain.exponentialRampToValueAtTime(0.0001, t + len)
    env.connect(out)
    for (let i = 0; i < parts.length; i++) {
      if (!parts[i]) continue
      const src = ctx.createOscillator(),
        amp = ctx.createGain()
      src.type = 'sine'
      src.frequency.value = 440 * Math.pow(2, (n - 69) / 12) * (1 + i) * (1 + 0.0009 * i * i)
      amp.gain.setValueAtTime(parts[i], t)
      if (i) amp.gain.exponentialRampToValueAtTime(0.001, t + len / (1 + i * 0.48))
      src.connect(amp).connect(env)
      src.start(t)
      src.stop(t + len + 0.02)
    }
  }
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  function brush(t: number, v: number, length = 0.095, freq = 3400) {
    if (t < 0) return
    const src = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      e = ctx.createGain()
    src.buffer = noise
    filter.type = 'bandpass'
    filter.frequency.value = freq
    filter.Q.value = 1.3
    e.gain.setValueAtTime(0, t)
    e.gain.linearRampToValueAtTime(v, t + length * 0.15)
    e.gain.exponentialRampToValueAtTime(0.00001, t + length)
    src.connect(filter).connect(e).connect(foley)
    src.start(t)
    src.stop(t + length)
  }
  const chords: Record<string, number[]> = {
    D: [38, 50, 57, 62, 66, 69],
    G: [43, 50, 55, 59, 62, 69],
    B: [35, 54, 57, 59, 62, 66],
    A: [33, 52, 57, 61, 64, 71],
    E: [40, 52, 55, 59, 62, 66],
    F: [42, 49, 54, 57, 61, 64],
  }
  const tune: [string, number[]][] = [
    ['D', [0, 0, 69, 74, 76, 0, 78]],
    ['G', [79, 0, 0, 78, 76, 0, 74]],
    ['D', [69, 0, 66, 69, 74, 0, 0, 71]],
    ['A', [69, 0, 0, 0, 0, 0, 64, 66]],
    ['B', [71, 0, 74, 76, 78, 0, 73]],
    ['G', [74, 0, 71, 0, 69]],
    ['E', [67, 0, 71, 74, 76, 0, 79]],
    ['A', [76, 0, 73, 0, 69, 0, 0, 73]],
    ['D', [74, 0, 0, 0, 69, 74, 78]],
    ['F', [76, 0, 73, 69, 66]],
    ['G', [67, 0, 71, 0, 74, 0, 78, 79]],
    ['D', [78, 0, 0, 76, 74, 0, 69]],
    ['B', [71, 0, 0, 73, 74, 0, 78]],
    ['E', [79, 0, 76, 71, 67, 0, 0, 69]],
    ['G', [71, 0, 74, 0, 79, 0, 78]],
    ['A', [76, 0, 73, 0, 69, 0, 64, 66]],
    ['D', [69, 0, 74, 76, 78, 0, 81]],
    ['G', [79, 0, 0, 78, 76, 0, 74]],
    ['D', [69, 0, 66, 69, 74, 0, 0, 71]],
    ['A', [69, 0, 0, 0, 0, 0, 64, 66]],
    ['E', [67, 0, 71, 74, 76, 0, 79]],
    ['G', [78, 0, 74, 0, 71, 0, 69]],
    ['A', [64, 0, 69, 0, 73, 0, 76]],
    ['D', [74]],
  ]
  const begin = ctx.currentTime + 0.12 - elapsed,
    beat = 0.625
  tune.forEach(([chord, melody], bar) => {
    const t = begin + bar * beat * 4,
      c = chords[chord]
    const ending = bar === tune.length - 1
    const pattern = ending
      ? [1, 2, 3, 4, 5]
      : bar % 2
        ? [1, 3, 4, 2, 3, 4, 2, 3]
        : [1, 2, 4, 3, 2, 3, 4, 2]
    pattern.forEach((str, i) => {
      let when = t + (ending ? i * 0.07 : (i * beat) / 2 + (i % 2 ? 0.034 : 0))
      note(guitar, c[str], when, i % 2 ? 0.078 : 0.11, ending ? 2.1 : 1.16, [1, 0.39, 0.18, 0.06])
    })
    note(bass, c[0], t, 0.2, ending ? 2.2 : 1.55, [1, 0.35, 0.13], 0.024)
    if (!ending) {
      note(bass, c[0] + (bar % 2 ? 7 : 12), t + 2 * beat, 0.13, 1.18, [1, 0.29, 0.1], 0.018)
      for (let i = 0; i < 4; i++) {
        brush(t + i * beat + 0.011, i % 2 ? 0.043 : 0.018, 0.14, 4700)
        if (i % 2) note(foley, 48, t + i * beat, 0.08, 0.1, [1, 0.7, 0.5])
        if (bar > 3) brush(t + (i + 0.5) * beat + 0.035, 0.023, 0.1, 6300)
      }
    }
    melody.forEach((n, i) => {
      if (!n) return
      const when = t + (i * beat) / 2 + (i % 2 ? 0.035 : 0.01)
      note(lead, n, when, 0.108, ending ? 2.3 : 1.29, [1, 0.22, 0.04, 0.09], 0.014)
      if (n > 72 && !(i % 4)) note(keys, n + 12, when + 0.019, 0.027, 1.45, [1, 0.09, 0.05])
    })
  })
  master.gain.setValueAtTime(0.62, Math.max(ctx.currentTime, begin + 58.5))
  master.gain.linearRampToValueAtTime(0.00001, begin + 59.84)
  return (kind: string) => {
    const now = ctx.currentTime
    if (kind === 'paper') brush(now, 0.24, 0.46, 1080)
    else if (kind === 'success' || kind === 'undo') {
      const chord = chords[tune[Math.min(23, Math.max(0, Math.floor((now - begin) / 2.5)))][0]]
      const chime = chord.slice(2, 5)
      if (kind === 'undo') chime.reverse()
      chime.forEach((n, i) => note(keys, n + 12, now + i * 0.105, 0.11, 1.04, [1, 0.15, 0.01, 0.07]))
    } else {
      note(
        foley,
        kind === 'type' ? 54 : 62,
        now,
        kind === 'type' ? 0.09 : 0.14,
        0.088,
        [1, 0.75, 0.38, 0.18],
      )
      brush(now, 0.085, 0.06, 1650)
    }
  }
}
