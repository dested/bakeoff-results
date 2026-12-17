// Eight long breaths in F sharp minor. The envelopes overlap across the
// phrase boundary. The brush plays the same instrument as the high notes.
const chords = [
  [30, 49, 57, 61, 68],
  [26, 45, 54, 61, 64],
  [33, 52, 56, 61, 71],
  [28, 47, 54, 61, 68],
  [35, 54, 57, 62, 69],
  [26, 49, 57, 61, 66],
  [30, 45, 56, 61, 69],
  [28, 47, 54, 59, 64]
]
const motifs = [
  [73, 68, 69, 76],
  [69, 73, 76, 78],
  [83, 80, 76, 73],
  [78, 76, 71, 68],
  [73, 74, 78, 81],
  [80, 78, 76, 73],
  [68, 73, 69, 64],
  [71, 68, 66, 61]
]
const hz = (m) => 440 * 2 ** ((m - 69) / 12)
const beat = 0.9375

function voiceBank(c) {
  const out = c.createGain()
  const compressor = c.createDynamicsCompressor()
  compressor.threshold.value = -13
  compressor.knee.value = 10
  compressor.ratio.value = 4
  compressor.attack.value = 0.018
  compressor.release.value = 0.3
  out.connect(compressor).connect(c.destination)

  const bus = c.createGain(),
    wet = c.createGain()
  const delay = c.createDelay(1)
  const feedback = c.createGain()
  const filter = c.createBiquadFilter()
  filter.frequency.value = 2400
  delay.delayTime.value = beat * 0.75
  feedback.gain.value = 0.27
  delay.connect(filter).connect(feedback)
  feedback.connect(out)
  feedback.connect(delay)
  bus.connect(delay)
  bus.connect(out)

  // A diffuse stereo room with different reflection times on each side.
  const reverb = c.createConvolver()
  const duration = 4.9
  const impulse = c.createBuffer(2, Math.floor(duration * c.sampleRate), c.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch)
    let prev = 0
    for (let i = 0; i < data.length; i++) {
      prev = 0.72 * prev + 0.28 * (Math.random() * 2 - 1)
      const t = i / data.length
      data[i] = prev * Math.min(1, t * 180) * (1 - t) ** 4
    }
  }
  reverb.buffer = impulse
  wet.gain.value = 0.7
  bus.connect(reverb).connect(wet).connect(out)
  const strings = c.createPeriodicWave(
    new Float32Array(8),
    new Float32Array([0, 1, 0.4, 0.21, 0.08, 0.05, 0.022, 0.014])
  )
  function tone(freq, t, attack, length, vol, pan, shape, shift = 1) {
    const osc = c.createOscillator(),
      env = c.createGain(),
      p = c.createStereoPanner()
    if (shape) osc.setPeriodicWave(strings)
    osc.frequency.setValueAtTime(freq * shift, t)
    if (shift !== 1) osc.frequency.exponentialRampToValueAtTime(freq, t + Math.min(attack + 0.18, length))
    p.pan.value = pan
    osc.connect(env).connect(p).connect(bus)
    const g = env.gain
    g.setValueAtTime(0, t)
    g.linearRampToValueAtTime(vol, t + attack)
    g.exponentialRampToValueAtTime(vol * 0.002, t + length)
    g.linearRampToValueAtTime(0, t + length + 0.02)
    osc.start(t)
    osc.stop(t + length + 0.04)
  }
  function water(note, t, vol, pan, stretch = 1) {
    const f = hz(note)
    tone(f, t, 0.019, 3.8 * stretch, vol, pan, false, 1.016)
    tone(f * 2.007, t, 0.008, 1.35 * stretch, 0.35 * vol, pan, false, 1.032)
    tone(f * 3.99, t, 0.005, 0.46 * stretch, 0.093 * vol, pan)
    tone(f * 0.5, t, 0.045, 2.85 * stretch, 0.4 * vol, pan)
  }
  function score(i, t) {
    const bar = Math.floor(i / 8) % 8
    const chord = chords[bar],
      pos = i % 8
    if (!pos) {
      for (let j = 0; j < chord.length; j++) {
        const f = hz(chord[j])
        const vol = [0.143, 0.07, 0.056, 0.049, 0.028][j]
        const start = t + j * 0.13
        const swell = i === 0 ? 0.68 : 2.22
        tone(f, start, swell, 15.6, vol, j % 2 ? 0.5 : -0.31, true, 0.996)
        tone(f * 1.003, start, swell + 0.85, 16, vol * 0.68, j % 2 ? -0.63 : 0.44, false, 1.005)
      }
    }
    if (pos === 0 || pos === 4 || (bar >= 2 && bar < 7 && pos === 6)) {
      tone(hz(chord[0]), t, 0.085, 1.78, 0.121, 0, false, 1.31)
      tone(hz(chord[0] + 12), t + 0.29, 0.09, 0.95, 0.043, 0, false, 1.15)
    }
    if (pos % 2 === 0) {
      const j = pos / 2
      const note = motifs[bar][j]
      water(
        note,
        t + [0.03, 0.43, 0.03, -0.18][j],
        0.056 + 0.024 * Math.sin(i * 3.8),
        0.58 * Math.sin(i * 2.8),
        1.35
      )
      if (bar > 1 && bar < 7) {
        water(chord[1 + j] + 12, t + beat * 0.75, 0.038, -0.46 * Math.cos(i))
        if (j === 2 || j === 1) water(note + 12, t + beat * 1.49, 0.021, 0.38)
      }
    }
  }
  return { score, water, tone, out }
}

export function music() {
  let c,
    bank,
    epoch,
    timer,
    index = 0,
    enabled = false
  function schedule() {
    if (!enabled || c.state !== 'running') return
    while (epoch + index * beat < c.currentTime + 0.82) {
      if (epoch + index * beat >= c.currentTime - 0.1) bank.score(index, epoch + index * beat)
      index++
    }
  }
  function resume() {
    if (c && enabled && c.state !== 'running') c.resume().then(schedule).catch(() => {})
  }
  function toggle() {
    if (!window.AudioContext) return
    enabled = !enabled
    if (!c) {
      c = new AudioContext()
      bank = voiceBank(c)
      bank.out.gain.value = 0
      epoch = c.currentTime + 0.08
      c.onstatechange = schedule
    }
    clearInterval(timer)
    resume()
    bank.out.gain.setTargetAtTime(enabled ? 0.97 : 0, c.currentTime, 0.065)
    if (enabled) {
      schedule()
      timer = setInterval(schedule, 180)
    } else
      setTimeout(() => {
        if (!enabled) c.suspend()
      }, 650)
  }
  function touch(mode, point, species, first) {
    if (!enabled || c.state !== 'running') return
    const [x, y] = point
    const t = c.currentTime + 0.01
    const bar = Math.max(0, Math.floor((t - epoch) / (8 * beat))) % 8
    const base = chords[bar][1 + Math.min(3, Math.floor(y * 4))]
    const pan = 0.82 * (2 * x - 1)
    if (mode === 2) {
      bank.tone(hz(base), t, 0.025, 1.7, first ? 0.13 : 0.043, pan, true, 1.45)
    } else {
      const note = base + (mode === 1 ? 0 : [12, 0, 12][species])
      bank.water(note, t, first ? 0.11 : 0.041, pan, mode === 1 ? 1.4 : 0.78)
      if (mode === 3 && first) bank.water(note + 12, t + 0.16, 0.054, pan)
    }
  }
  return {
    toggle,
    resume,
    touch,
    get enabled() {
      return enabled
    }
  }
}
