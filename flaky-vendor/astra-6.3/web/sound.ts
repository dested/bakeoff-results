import type { Desk } from "../src/model"

// Small plucked-string score. The arpeggio and surf follow the same live
// health signal as the weather. There is no recorded media or second clock.
class Seaside {
  ctx?: AudioContext
  master?: GainNode
  delay?: DelayNode
  sea?: GainNode
  weather?: GainNode
  noise?: AudioBuffer
  enabled = false
  storm = false
  initialized = false
  lastSeq = 0
  private next = 0
  private beat = 0
  enable(value: boolean) {
    this.enabled = value
    if (value && !this.ctx) this.start()
    if (this.ctx) {
      if (value) void this.ctx.resume()
      this.master?.gain.setTargetAtTime(value ? 0.62 : 0, this.ctx.currentTime, 0.1)
    }
  }
  start() {
    const ctx = (this.ctx = new AudioContext())
    document.addEventListener("pointerdown", () => {
      if (this.enabled) void ctx.resume()
    })
    document.addEventListener("keydown", () => {
      if (this.enabled) void ctx.resume()
    })
    const master = (this.master = ctx.createGain())
    master.gain.value = 0
    const compressor = ctx.createDynamicsCompressor()
    master.connect(compressor).connect(ctx.destination)
    const delay = (this.delay = ctx.createDelay())
    delay.delayTime.value = 0.375
    const send = ctx.createGain()
    send.gain.value = 0.19
    delay.connect(send)
    send.connect(master)
    send.connect(delay)
    const buffer = (this.noise = ctx.createBuffer(1, ctx.sampleRate * 8, ctx.sampleRate))
    const channel = buffer.getChannelData(0)
    for (let i = 0; i < channel.length; i++) channel[i] = Math.random() * 2 - 1
    const surf = (freq: number, rate: number, volume: number) => {
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.loop = true
      const filter = ctx.createBiquadFilter()
      filter.type = "lowpass"
      filter.frequency.value = freq
      filter.Q.value = 0.15
      const level = ctx.createGain()
      level.gain.value = volume
      const lfo = ctx.createOscillator(),
        scale = ctx.createGain()
      lfo.frequency.value = rate
      scale.gain.value = freq * 0.48
      lfo.connect(scale).connect(filter.frequency)
      lfo.start()
      source.connect(filter).connect(level).connect(master)
      source.start(0, freq % 7)
      return level
    }
    this.sea = surf(640, 0.12, 0.12)
    this.weather = surf(5600, 0.21, 0)
    this.next = ctx.currentTime + 0.04
    window.setInterval(() => this.schedule(), 95)
    this.schedule()
  }
  note(midi: number, volume: number, length: number, t = this.ctx!.currentTime, pan = 0) {
    const c = this.ctx!
    const p = c.createStereoPanner()
    p.pan.value = pan
    p.connect(this.master!)
    p.connect(this.delay!)
    for (const [multiple, v, d] of [
      [1, 1, 1],
      [2, 0.22, 0.55],
      [3, 0.085, 0.35],
      [4.01, 0.055, 0.2],
    ]) {
      const osc = c.createOscillator(),
        g = c.createGain()
      osc.frequency.value = 440 * Math.pow(2, (midi - 69) / 12) * multiple
      g.gain.setValueAtTime(0.00001, t)
      g.gain.exponentialRampToValueAtTime(v * volume, t + 0.012)
      g.gain.exponentialRampToValueAtTime(0.00001, t + length * d + 0.02)
      osc.connect(g).connect(p)
      osc.start(t)
      osc.stop(t + length * d + 0.05)
    }
  }
  schedule() {
    const c = this.ctx!
    if (!this.enabled || c.state !== "running") return
    if (this.next < c.currentTime - 0.1) this.next = c.currentTime + 0.03
    const chords = this.storm
      ? [
          [47, 54, 59, 62, 66, 69],
          [43, 50, 55, 59, 62, 66],
          [40, 47, 52, 55, 59, 62],
          [42, 49, 54, 57, 61, 66],
        ]
      : [
          [38, 45, 54, 57, 62, 64],
          [43, 50, 55, 59, 62, 66],
          [47, 54, 57, 62, 66, 69],
          [45, 52, 57, 61, 64, 71],
        ]
    while (this.next < c.currentTime + 0.45) {
      const t = this.next,
        index = this.beat % 16,
        bar = Math.floor(this.beat / 16)
      const c = chords[bar % 4]
      if (index === 0 || index === 8) this.note(c[0] + (index ? 12 : 0), 0.14, 3.5, t, -0.16)
      const pick = [2, -1, 3, 1, 4, -1, 2, -1, 3, 5, -1, 4, 1, -1, 3, -1][index]
      if (pick !== -1 && (!this.storm || index % 2 === 0))
        this.note(
          c[pick],
          this.storm ? 0.058 : 0.082,
          1.76,
          t + (index % 2) * 0.038,
          index % 3 ? 0.24 : -0.23,
        )
      if (!this.storm && [0, 3, 6, 10, 14].includes(index)) {
        const line = [
          [4, 5, 3, 2, 3],
          [5, 4, 3, 4, -1],
          [3, 4, 5, 3, 4],
          [5, 4, 3, -1, 2],
        ][bar % 4][[0, 3, 6, 10, 14].indexOf(index)]
        if (line >= 0) this.note(c[line] + 12, 0.048, 2.2, t + 0.015, 0.08)
      }
      this.next += 0.25
      this.beat++
    }
  }
  update(d: Desk) {
    if (!this.ctx || !this.enabled) return
    const t = this.ctx.currentTime
    const down = d.health === "offline"
    if (down !== this.storm) {
      this.storm = down
      this.sea!.gain.setTargetAtTime(down ? 0.38 : 0.12, t, 0.8)
      this.weather!.gain.setTargetAtTime(down ? 0.074 : 0, t, 0.54)
      if (down) [33, 34, 38].forEach((n, i) => this.note(n, 0.24, 6, t + 0.13 * i))
      else [62, 66, 69, 74, 81].forEach((n, i) => this.note(n, 0.085, 3, t + 0.135 * i))
    }
    const fresh = d.feed.filter((e) => e.seq > this.lastSeq)
    this.lastSeq = d.feed[0]?.seq || this.lastSeq
    if (fresh.some((e) => e.kind === "refund")) {
      this.note(81, 0.047, 1.1, t, -0.15)
      this.note(86, 0.04, 1, t + 0.14, 0.18)
    } else if (fresh.some((e) => e.kind === "new")) this.note(down ? 66 : 74, 0.043, 0.68, t, 0.34)
  }
  click() {
    if (this.enabled && this.ctx) this.note(83, 0.035, 0.15)
  }
}
export const sound = new Seaside()

// The demo drives real controls. Any input hands the page back to its visitor.
export function playFilm() {
  const pointer = document.createElement("div")
  pointer.className = "pointer"
  pointer.innerHTML =
    '<svg viewBox="0 0 32 34"><path d="M3 3L25 18 15 20 10 29Z" fill="#192f3e" stroke="white" stroke-width="2.2" stroke-linejoin="round"/></svg>'
  document.body.append(pointer)
  const handles: number[] = []
  const at = (ms: number, f: () => void) => handles.push(window.setTimeout(f, ms))
  function stop() {
    handles.forEach(clearTimeout)
    pointer.remove()
    window.removeEventListener("pointerdown", stop)
    window.removeEventListener("keydown", stop)
    window.removeEventListener("wheel", stop)
  }
  window.addEventListener("pointerdown", stop)
  window.addEventListener("keydown", stop)
  window.addEventListener("wheel", stop)
  const by = (key: string) => document.querySelector<HTMLElement>('[data-step="' + key + '"]')
  function visit(t: number, key: string, click = true) {
    at(t - 750, () => {
      const target = by(key)
      if (!target) return
      const box = target.getBoundingClientRect()
      const parent = target.closest("dialog") || document.body
      if (parent !== pointer.parentElement) parent.append(pointer)
      // Absolute coordinates for the dialog's top layer.
      const pos = parent === document.body ? { x: 0, y: 0 } : parent.getBoundingClientRect()
      pointer.style.opacity = "1"
      pointer.style.transform = `translate(${box.x - pos.x + box.width * 0.56}px,${box.y - pos.y + box.height * 0.56}px)`
    })
    at(t, () => {
      const el = by(key)
      if (!el) return
      pointer.classList.add("press")
      sound.click()
      if (click) el.click()
      else el.focus()
    })
    at(t + 180, () => pointer.classList.remove("press"))
    at(t + 425, () => (pointer.style.opacity = "0"))
  }
  visit(4400, "nav1")
  visit(7500, "buy3")
  visit(8780, "name", false)
  const customer = "Lena Brooks"
  for (let n = 1; n <= customer.length; n++)
    at(8910 + n * 89, () => {
      const input = by("name") as HTMLInputElement
      if (!input) return
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(
        input,
        customer.slice(0, n),
      )
      input.dispatchEvent(new Event("input", { bubbles: true }))
    })
  visit(10800, "card", false)
  at(10850, () => {
    const input = by("card") as HTMLSelectElement
    if (!input) return
    input.value = "5555555555554444"
    input.dispatchEvent(new Event("change", { bubbles: true }))
  })
  visit(12650, "submit")
  visit(16400, "nav0")
  visit(20100, "In doubt")
  const toLedger = () => document.querySelector(".panels")?.scrollIntoView({ behavior: "smooth" })
  const top = () => window.scrollTo({ top: 0, behavior: "smooth" })
  at(21300, toLedger)
  visit(23900, "lena")
  visit(28800, "close")
  at(29200, top)
  visit(31100, "Waiting")
  visit(38900, "Refunded")
  at(39900, toLedger)
  visit(42300, "lena")
  at(45800, () => {
    const el = document.querySelector(".detail-scroll")
    el?.scrollTo({ top: el.scrollHeight, behavior: "smooth" })
  })
  visit(49300, "close")
  at(49700, top)
  visit(51200, "nav2")
  visit(52450, "receipt")
  visit(56200, "nav0")
  at(57000, stop)
}
