// Drive the actual overview, file forms, ledger and reports in an isolated session.
const wait = (ms) => new Promise((r) => setTimeout(r, Math.max(0, ms)))
const frame = () => new Promise(requestAnimationFrame)

function sound() {
  const ac = new AudioContext()
  ac.resume().catch(() => {})
  const out = ac.createGain()
  out.gain.value = 0.27
  out.connect(ac.destination)
  const delay = ac.createDelay(),
    feedback = ac.createGain()
  delay.delayTime.value = 0.36
  feedback.gain.value = 0.18
  out.connect(delay)
  delay.connect(feedback)
  feedback.connect(delay)
  feedback.connect(ac.destination)
  function bell(note, t, volume, span = 1.9) {
    for (const [harmonic, level] of [
      [1, 1],
      [2, 0.12],
      [3, 0.055],
      [4.02, 0.022],
    ]) {
      const osc = ac.createOscillator(),
        gain = ac.createGain()
      osc.frequency.value = 440 * Math.pow(2, (note - 69) / 12) * harmonic
      gain.gain.setValueAtTime(0.00001, t)
      gain.gain.exponentialRampToValueAtTime(level * volume, t + 0.012)
      gain.gain.exponentialRampToValueAtTime(0.00001, t + span / (0.66 + harmonic * 0.21))
      osc.connect(gain)
      gain.connect(out)
      osc.start(t)
      osc.stop(t + span * 1.2)
    }
  }
  const chords = [
    [38, 57, 61, 66, 69, 76],
    [33, 52, 61, 64, 71, 73],
    [35, 54, 57, 62, 66, 73],
    [31, 50, 59, 62, 69, 71],
    [38, 54, 61, 64, 69, 73],
    [33, 52, 59, 61, 64, 69],
    [31, 50, 57, 59, 66, 69],
    [38, 57, 62, 66, 69, 74],
  ]
  const at = ac.currentTime + 0.04
  for (let j = 0; j < 16; j++) {
    const t = at + 3.57 * j,
      c = chords[j % 8]
    bell(c[0], t, 0.29, 4.7)
    bell(c[1], t + 0.06, 0.14, 3.6)
    const pattern = j === 15 ? [2, 3, 4, 5] : j % 2 ? [3, 4, 2, 3, 5, 4] : [2, 4, 3, 5, 4, 3, 2]
    pattern.forEach((k, i) =>
      bell(c[k], t + 0.45 * i + 0.09, [0.17, 0.106, 0.12, 0.16, 0.1, 0.14, 0.09][i], j === 15 ? 3.3 : 2.25),
    )
    if (j % 4 === 2) bell(c[3] + 12, t + 2.64, 0.07, 2)
  }
  const buffer = ac.createBuffer(1, Math.floor(0.09 * ac.sampleRate), ac.sampleRate)
  let seed = 48
  const samples = buffer.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = (seed = (seed * 16807) % 2147483647) / 1073741824 - 1
  return (type = 'click') => {
    const t = ac.currentTime
    if (type === 'done') {
      bell(76, t, 0.18, 0.68)
      bell(81, t + 0.095, 0.13, 0.9)
      return
    }
    const source = ac.createBufferSource(),
      filter = ac.createBiquadFilter(),
      gain = ac.createGain()
    filter.type = 'bandpass'
    filter.frequency.value = type === 'click' ? 2200 : 1180 + (t % 1) * 500
    source.buffer = buffer
    source.connect(filter)
    filter.connect(gain)
    gain.connect(out)
    gain.gain.setValueAtTime(type === 'click' ? 0.65 : 0.28, t)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.056)
    source.start(t)
  }
}

export async function play() {
  let tick = () => {}
  try {
    tick = sound()
  } catch {}
  const start = performance.now()
  const until = (seconds) => wait(start + seconds * 1000 - performance.now())
  const cursor = document.createElement('div')
  cursor.className = 'pointer'
  cursor.innerHTML =
    '<svg width="25" height="30" viewBox="0 0 25 30"><path d="M2 2L21 17.3L12 18L7.7 26Z" fill="#102a36" stroke="#fff" stroke-linejoin="round" stroke-width="2.1"/></svg><i></i>'
  let x = innerWidth * 0.58,
    y = innerHeight * 0.36
  function place() {
    const top = document.querySelector('dialog[open]') || document.body
    if (cursor.parentNode !== top) top.appendChild(cursor)
    cursor.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)'
  }
  place()
  async function target(selector) {
    let node
    for (let i = 0; i < 180; i++) {
      node = document.querySelector(selector)
      if (node && !node.disabled && node.getBoundingClientRect().width) return node
      await frame()
    }
    throw Error('Control not ready ' + selector)
  }
  async function move(time, selector, fx = 0.5, fy = 0.53, ms = 550) {
    await until(time - ms / 1000)
    const el = await target(selector)
    const box = el.getBoundingClientRect()
    if (box.bottom > innerHeight || box.top < 0) {
      el.scrollIntoView({ block: 'center', behavior: 'smooth' })
      await wait(500)
    }
    const r = el.getBoundingClientRect()
    const dx = r.left + fx * r.width - x,
      dy = r.top + fy * r.height - y,
      ox = x,
      oy = y,
      t = performance.now()
    for (;;) {
      let f = Math.min(1, (performance.now() - t) / ms)
      f = f * f * (3 - 2 * f)
      x = ox + f * dx
      y = oy + f * dy + Math.sin(Math.PI * f) * Math.min(36, 0.12 * Math.abs(dx))
      place()
      if (f >= 1) break
      await frame()
    }
    return el
  }
  async function click(time, selector, fx = 0.52) {
    const el = await move(time, selector, fx)
    el.classList.add('aim')
    await wait(125)
    tick()
    cursor.querySelector('i').animate(
      [
        { transform: 'scale(.3)', opacity: 0.8 },
        { transform: 'scale(1.6)', opacity: 0 },
      ],
      { duration: 490, easing: 'ease-out' },
    )
    cursor
      .querySelector('svg')
      .animate([{ transform: 'scale(1)' }, { transform: 'scale(.8)' }, { transform: 'scale(1)' }], {
        duration: 240,
      })
    if (el.matches('input,textarea')) el.focus({ preventScroll: true })
    el.click()
    await wait(130)
    place()
    el.classList.remove('aim')
  }
  async function write(time, selector, str, duration) {
    await click(time, selector, 0.21)
    const el = await target(selector)
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set
    const base = performance.now()
    let i = 0
    for (const c of str) {
      await wait(base + (duration * ++i) / str.length - performance.now())
      setter.call(el, el.value + c)
      el.dispatchEvent(new Event('input', { bubbles: true }))
      if (c !== ' ') tick('key')
    }
  }
  async function commit(time) {
    await click(time, 'dialog button[type=submit]')
    await target('.toast')
    tick('done')
  }
  // Naomi Jarvis · countersign the roofing settlement.
  await click(3.35, '[data-claim="26-0236"]', 0.17)
  await move(5.2, '.cover', 0.67)
  await click(7.35, '[data-act=approve]')
  await click(10.45, '[data-act=close-after]')
  await commit(12.2)
  await click(14.15, '[data-act=history]')
  await click(16.6, '[data-act=back]')
  // Rachel Palmquist · review an overdue liability claim and schedule contact.
  await click(18.1, '[data-tab=overdue]')
  await click(19.8, '[data-claim="26-0049"]', 0.16)
  await click(22.4, '[data-act=follow]')
  await write(23.45, 'dialog textarea', 'Call Rachel about the injury estimate.', 2560)
  const date = await move(26.8, 'dialog input[type=date]', 0.27)
  date.focus()
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(date, '2026-12-02')
  date.dispatchEvent(new Event('input', { bubbles: true }))
  tick()
  await commit(28.3)
  await write(29.7, '.entry textarea', 'Both statements agree. Grace to call tomorrow.', 2950)
  await click(33.45, '[data-act=post]')
  tick('done')
  await click(35.5, '[data-act=back]')
  // Edwin Novak · finish a split payment without charging another deductible.
  await click(36.9, '[data-nav=claims]')
  await write(38, '[data-list-search]', 'Novak', 740)
  await click(40.25, '[data-item="26-0100"]', 0.18)
  await move(42.25, '.finances .facts', 0.77)
  await click(43.75, '[data-act=pay]')
  await click(45.8, '[data-act=balance]')
  await click(47.65, '[data-act=close-after]')
  await click(49.1, 'dialog button[type=submit]')
  await commit(51.6)
  await click(54.7, '[data-nav=reports]')
  await until(56.8)
  document.querySelector('.byproduct').scrollIntoView({ behavior: 'smooth', block: 'end' })
  await move(58.6, '.byproduct tr:last-child .ratio')
}
