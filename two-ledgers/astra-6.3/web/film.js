// A soft, plucked sound with a short wooden attack and a diffuse room tail.
// Score length = 16 measures in 4/4, at 64 beats per minute.
function score(ctx) {
  const bus = ctx.createGain(),
    space = ctx.createConvolver(),
    wet = ctx.createGain(),
    compressor = ctx.createDynamicsCompressor()
  bus.gain.value = 0.76
  wet.gain.value = 0.21
  const impulse = ctx.createBuffer(2, 2 * ctx.sampleRate, ctx.sampleRate)
  let seed = 66
  function random() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  for (let ch = 0; ch < 2; ch++) {
    let data = impulse.getChannelData(ch)
    for (let i = 0; i < data.length; i++) data[i] = (random() * 2 - 1) * (1 - i / data.length) ** 4
  }
  space.buffer = impulse
  bus.connect(space).connect(wet).connect(compressor)
  bus.connect(compressor).connect(ctx.destination)
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
  for (let i = 0; i < noise.length; i++) noise.getChannelData(0)[i] = random() * 2 - 1
  function rustle(start, time, volume, freq) {
    let n = ctx.createBufferSource(),
      f = ctx.createBiquadFilter(),
      gain = ctx.createGain()
    n.buffer = noise
    f.type = 'bandpass'
    f.frequency.value = freq
    f.Q.value = 0.65
    gain.gain.setValueAtTime(0, start)
    gain.gain.linearRampToValueAtTime(volume, start + 0.005)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + time)
    n.connect(f).connect(gain).connect(bus)
    n.start(start)
    n.stop(start + time + 0.01)
  }
  function pluck(midi, t, v, len = 2.8) {
    let freq = 440 * 2 ** ((midi - 69) / 12),
      pan = ctx.createStereoPanner()
    pan.pan.value = (midi - 59) * 0.013
    pan.connect(bus)
    let ratios = [1, 2.001, 3.004, 4.009, 5.015, 1.0025]
    for (let j = 0; j < ratios.length; j++) {
      const osc = ctx.createOscillator(),
        gain = ctx.createGain(),
        life = len * [1, 0.52, 0.34, 0.24, 0.18, 0.88][j]
      const vol = v * [0.74, 0.27, 0.095, 0.04, 0.03, 0.27][j]
      osc.frequency.value = freq * ratios[j]
      gain.gain.setValueAtTime(0, t)
      gain.gain.linearRampToValueAtTime(vol, t + 0.009)
      gain.gain.exponentialRampToValueAtTime(vol * 0.35, t + life * 0.21)
      gain.gain.exponentialRampToValueAtTime(0.00001, t + life)
      osc.connect(gain).connect(pan)
      osc.start(t)
      osc.stop(t + life)
    }
    rustle(t, 0.07, v * 0.11, 1250)
  }
  const bars = [
    [38, 57, 64, 66, 69, 64, 62, 57],
    [43, 59, 62, 66, 71, 69, 62, 59],
    [40, 55, 59, 64, 67, 66, 64, 59],
    [45, 52, 59, 62, 64, 61, 57, 52],
    [38, 57, 62, 66, 73, 69, 66, 62],
    [47, 54, 61, 62, 66, 62, 61, 57],
    [43, 50, 59, 62, 69, 67, 62, 59],
    [45, 52, 57, 61, 64, 69, 64, 61],
    [42, 57, 62, 66, 69, 74, 73, 69],
    [43, 55, 62, 67, 71, 67, 64, 59],
    [40, 55, 59, 64, 66, 62, 59, 55],
    [45, 57, 62, 64, 69, 64, 61, 57],
    [47, 54, 61, null, 62, 57, 54, null],
    [43, 50, 57, null, 59, 62, 57, null],
    [45, 52, 57, 62, 64, null, 61, null],
    [38, 50, 57, 62, 66, 64, 62, null],
  ]
  const start = ctx.currentTime + 0.08
  bars.forEach((bar, i) => {
    bar.forEach((m, j) => {
      if (!m) return
      const t = start + i * 3.75 + j * 0.46875 + (j % 2 ? 0.029 : 0)
      pluck(m, t, j === 0 ? 0.17 : j === 4 ? 0.125 : 0.078 + random() * 0.024, j === 0 ? 4.4 : 2.9)
      if (j === 0 && i < 12) pluck(bar[3] + 12, t + 0.011, 0.054, 3.8)
    })
  })
  bus.gain.setValueAtTime(0.76, start + 57)
  bus.gain.linearRampToValueAtTime(0, start + 59.8)
  return (type) => {
    let t = ctx.currentTime
    if (type === 'type') {
      rustle(t, 0.042, 0.055, 1300 + random() * 1500)
      return
    }
    rustle(t, 0.086, 0.18, 820)
    if (type === 'page') rustle(t + 0.02, 0.45, 0.058, 3400)
    if (type === 'done') {
      pluck(78, t, 0.09, 1.1)
      pluck(81, t + 0.115, 0.07, 1.24)
    }
  }
}
const $ = (s) => document.querySelector(s)
const lastDialog = () => [...document.querySelectorAll('dialog[open]')].at(-1)
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

export async function play() {
  const start = performance.now()
  let sound = () => {}
  try {
    const ctx = new AudioContext()
    // Do not queue hundreds of sources against a suspended context.
    const resume = () => ctx.resume().catch(() => {})
    document.addEventListener('pointerdown', resume, { once: true })
    document.addEventListener('keydown', resume, { once: true })
    ctx
      .resume()
      .then(() => {
        sound = score(ctx)
      })
      .catch(() => {})
  } catch (e) {
    console.warn(e)
  }
  await document.fonts.ready
  const pointer = document.createElement('div')
  pointer.className = 'pointer'
  pointer.innerHTML =
    '<svg viewBox="0 0 28 33" width="28" height="33"><path d="M3 3L24 18 15 19 20 29 15 31 10 21 3 28Z" fill="#321c29" stroke="white" stroke-width="1.9" stroke-linejoin="round"/></svg>'
  let x = innerWidth * 0.72,
    y = innerHeight * 0.82
  function attach() {
    const target = lastDialog() || document.body
    if (pointer.parentElement !== target) target.appendChild(pointer)
  }
  function move(nx, ny) {
    x = nx
    y = ny
    pointer.style.transform = 'translate3d(' + (x - 3) + 'px,' + (y - 3) + 'px,0)'
  }
  async function at(t) {
    await wait(Math.max(0, start + t * 1000 - performance.now()))
  }
  async function go(t, selector, action = 'click', duration = 630) {
    await at(t - duration / 1000)
    const el = typeof selector === 'string' ? $(selector) : selector()
    if (!el) return
    attach()
    let rect = el.getBoundingClientRect(),
      tx = rect.left + rect.width * 0.55,
      ty = rect.top + rect.height * 0.54
    let fx = x,
      fy = y
    let d = performance.now()
    await new Promise((end) => {
      function glide(now) {
        let u = Math.min(1, Math.max(0, (now - d) / duration)),
          a = u * u * (3 - 2 * u)
        move(fx + (tx - fx) * a, fy + (ty - fy) * a - 22 * Math.sin(Math.PI * a))
        if (u < 1) requestAnimationFrame(glide)
        else end()
      }
      requestAnimationFrame(glide)
    })
    el.classList.add('demonstrate')
    setTimeout(() => el.classList.remove('demonstrate'), 450)
    if (action === 'hover') return
    pointer.firstChild.animate(
      [{ transform: 'scale(1)' }, { transform: 'scale(.74)' }, { transform: 'scale(1)' }],
      { duration: 240 },
    )
    sound(action)
    if (typeof action === 'function') action(el)
    else el.click()
    await wait(230)
    attach()
  }
  move(x, y)
  attach()
  await go(2.5, '[data-nav="1"]', 'page')
  await go(4.6, '.matched tbody tr:nth-child(5)', 'page')
  await go(7, 'dialog .dlg-title button')
  await go(8.1, '[data-nav="0"]', 'page')
  await go(9.4, '.books .entry .money', 'hover')
  await go(10.9, '.detail footer .text-btn')
  await at(11.35)
  let field = $('textarea')
  if (field) {
    const update = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set
    for (const char of 'Check the $15 fee on the remittance.') {
      update.call(field, field.value + char)
      field.dispatchEvent(new Event('input', { bubbles: true }))
      sound('type')
      await wait(char === ' ' ? 95 : 58)
    }
  }
  await go(14.5, 'dialog footer .primary')
  await go(16, '[data-confirm]', 'done')
  await go(18.4, '.books .entry:last-child', 'hover')
  await go(20, '.detail footer button', 'page')
  await go(21.75, '.editor .books .picked:last-child')
  await go(23.9, '.editor .books .picks .pick')
  await go(25.8, '.editor footer .primary', 'done')
  await go(27.4, '.queue .select', (el) => {
    let menu = el.querySelector('select')
    menu.value = 'Biggest gap'
    menu.dispatchEvent(new Event('change', { bubbles: true }))
  })
  await go(28.45, '.queue-row')
  await go(30.15, '.variance .money', 'hover')
  await go(32.1, '[data-confirm]', 'done')
  await go(33.6, '.queue .tabs button:nth-child(2)', 'page')
  await go(35.55, '.related .source', 'hover')
  await go(37.25, '[data-nav="2"]', 'page')
  await go(39.7, '.bridge button:nth-child(2)', 'page')
  await go(40.95, 'dialog .source')
  await go(42.7, () => lastDialog()?.querySelector('.dlg-title button'))
  await go(43.3, () => lastDialog()?.querySelector('.dlg-title button'), 'click', 250)
  await go(44.2, '[data-nav="3"]', 'page')
  await go(46.65, '[data-nav="4"]', 'page')
  await go(48.8, '.evidence td:nth-child(3)', 'hover')
  await go(50.7, '[data-evidence="1"]')
  await go(53.5, '[data-evidence="2"]')
  await go(56.4, '[data-evidence="0"]')
  await go(58.45, '.exposure', 'hover')
  pointer.style.opacity = '0'
}
