// The film: the page works itself. A hand moves over the real page, drops a real file in, and presses what
// anybody would press. It has a book of its own on the server, which is thrown away.
import { setBase } from './api.ts'
import { sound, tune, wake } from './sound.ts'

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const $ = <T extends HTMLElement>(q: string) => document.querySelector<T>(q)
const FILE = 'Halfmoon Yoga - Sheet1.csv'

let hand: HTMLDivElement
let x = 420, y = 1010
let t0 = 0

const place = () => { hand.style.transform = `translate(${x}px, ${y}px)` }

async function until<T extends HTMLElement>(q: string, ms = 8000): Promise<T | null> {
  const end = performance.now() + ms
  for (;;) {
    const el = $<T>(q)
    if (el) return el
    if (performance.now() > end) return null
    await wait(40)
  }
}

/** Move the hand in a slight curve, the way an arm does. */
async function go(tx: number, ty: number, ms?: number) {
  const sx = x, sy = y, dist = Math.hypot(tx - sx, ty - sy)
  const time = ms ?? Math.min(1100, 260 + dist * 0.75)
  const bend = Math.min(60, dist * 0.09) * (tx > sx ? -1 : 1)
  const start = performance.now()
  let over: Element | null = null
  for (;;) {
    const t = Math.min(1, (performance.now() - start) / time)
    const e = ease(t)
    x = sx + (tx - sx) * e
    y = sy + (ty - sy) * e + Math.sin(Math.PI * e) * bend
    place()
    dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y }))
    const under = document.elementFromPoint(x, y)?.closest('button, .row, input') ?? null
    if (under !== over) { over?.classList.remove('hand-over'); under?.classList.add('hand-over'); over = under }
    if (t >= 1) break
    await new Promise(requestAnimationFrame)
  }
}
const inside = (el: Element, fx = 0.5, fy = 0.5) => { const r = el.getBoundingClientRect(); return [r.left + r.width * fx, r.top + r.height * fy] as const }
async function to(el: Element | null, fx = 0.5, fy = 0.55, ms?: number) { if (el) { const [a, b] = inside(el, fx, fy); await go(a, b, ms) } }

async function press(el: HTMLElement | null, fx = 0.5, fy = 0.55) {
  if (!el) return
  await to(el, fx, fy)
  await wait(110)
  hand.classList.add('down')
  el.classList.add('pressed')
  sound.press()
  await wait(120)
  hand.classList.remove('down')
  el.classList.remove('pressed')
  el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
  if (el instanceof HTMLInputElement) el.focus({ preventScroll: true })
  else el.click()
}
async function type(input: HTMLInputElement | null, text: string, speed = 62, clear = true) {
  if (!input) return
  input.focus({ preventScroll: true })
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  const put = (v: string) => { set.call(input, v); input.dispatchEvent(new Event('input', { bubbles: true })) }
  if (clear && input.value) { input.select(); await wait(260) }
  let v = clear ? '' : input.value
  for (const c of text) {
    v += c
    put(v)
    sound.key()
    await wait(speed * (0.65 + Math.random() * 0.7))
  }
}
const enter = async (input: HTMLInputElement | null) => { await wait(180); sound.key(); input?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })) }

async function scroll(el: Element | null, by: number, ms = 900) {
  const box = (el ?? document.scrollingElement)!
  const from = box.scrollTop, start = performance.now()
  for (;;) {
    const t = Math.min(1, (performance.now() - start) / ms)
    box.scrollTop = from + by * ease(t)
    if (t >= 1) return
    await new Promise(requestAnimationFrame)
  }
}
/** Bring something to a height of the window that suits looking at it. */
async function show(el: Element | null, at = 0.4, ms = 800) { if (el) { const r = el.getBoundingClientRect(); const by = r.top + r.height / 2 - innerHeight * at; if (Math.abs(by) > 30) await scroll(null, by, ms) } }

/** Wait for a moment of the film, so the sound and the picture keep their places whatever the machine does. */
const at = async (s: number) => { const left = t0 + s * 1000 - performance.now(); if (left > 0) await wait(left) }

async function act() {
  const res = await fetch(`/film/${encodeURIComponent(FILE)}`)
  const file = new File([await res.blob()], FILE, { type: 'text/csv' })
  await document.fonts.ready
  t0 = performance.now()
  wake()
  tune(59)
  hand.hidden = false
  place()

  // 1. The file, carried in and dropped.
  await at(0.9)
  hand.classList.add('holding', 'down')
  sound.lift()
  const mouth = await until('[data-film=mouth]')
  const dt = new DataTransfer()
  dt.items.add(file)
  const drag = (name: string, target: Element) => target.dispatchEvent(new DragEvent(name, { bubbles: true, cancelable: true, dataTransfer: dt, clientX: x, clientY: y }))
  const [mx, my] = inside(mouth!, 0.5, 0.5)
  await go(mx - 420, my + 130, 900)
  drag('dragenter', document.body)
  await go(mx - 6, my + 6, 950)
  await at(3.7)
  drag('dragover', mouth!)
  hand.classList.remove('holding', 'down')
  hand.classList.add('let-go')
  drag('drop', mouth!)

  // 2. People, read correctly.
  await until('main.file')
  hand.classList.remove('let-go')
  await at(8.2)
  await to($('.row .n'), 4.6, 0.6, 900)
  const since = $('[data-film=head-since]')
  await to(since, 0.5, 0.9, 600)
  await at(10.4)
  const box = $('.tablebox .scroll')
  await go(innerWidth * 0.4, 640, 500)
  await scroll(box, 1280, 1500)
  await wait(250)

  // 3. Somebody they know.
  const find = $<HTMLInputElement>('[data-film=find]')
  await press(find, 0.35)
  await type(find, 'zoë', 130)
  await wait(1100)
  await type(find, '', 10)
  if (find) { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!; set.call(find, ''); find.dispatchEvent(new Event('input', { bubbles: true })); find.blur() }
  await wait(150)

  // 4. What a column is, and one move to change it.
  await press($('[data-film=head-phone]'), 0.4, 0.4)
  await wait(900)
  await to($('[data-film=role-phone]'), 0.5, 0.5, 400)
  await wait(350)
  await press($('[data-film=role-phone]'))
  await at(20.4)

  // 5. The good ones go in.
  await to($('.paper .bee') ?? $('.paper'), 0.75, 0.5, 600)
  await wait(500)
  await press($('[data-film=commit]'))
  await at(25.6)

  // 6. The rows that wait: emails by typing one, and the same fix for the next.
  let job = $('[data-film="job-email:email"]')
  const fix = (line: number) => $<HTMLInputElement>(`[data-line="${line}"] input`)
  await press(fix(5), 0.62)
  await type(fix(5), 'example', 70, false)
  await enter(fix(5))
  await wait(1000)
  await press($('[data-line="555"] [data-film=suggest]'), 0.4)
  await wait(900)
  await press(fix(309), 0.5)
  await type(fix(309), '@lakemail.example', 48, false)
  await enter(fix(309))
  await wait(950)

  // 7. Nine ruined phone numbers: one is in the drawer, the rest are one press.
  job = $('[data-film="job-phone:phone-ruined"]')
  await show(job, 0.5, 700)
  await press(fix(9), 0.3)
  await type(fix(9), '555 499 0142', 62)
  await enter(fix(9))
  await wait(950)
  await press($('[data-film="job-phone:phone-ruined"] [data-film=clear-all]'))
  await wait(1250)

  // 8. Three streets.
  job = $('[data-film="job-street:sheet-error"]')
  await show(job, 0.48, 500)
  for (const [line, street] of [[187, '31 Mill St'], [249, '8 Osprey Ct'], [494, '274 Shore Rd']] as const) {
    if (!fix(line)) continue
    await press(fix(line), 0.3)
    await type(fix(line), street, 44)
    await enter(fix(line))
    await wait(720)
  }
  await scroll(null, -document.scrollingElement!.scrollTop, 500)
  await press(await until('[data-film=commit]', 3000))
  await at(50.4)

  // 9. And all of it back out again, until the book is as empty as it was.
  await press($('[data-film=undo]'))
  await at(54.2)
  await press($('[data-film=book]'), 0.6)
  await at(56.6)
  await press(await until('[data-film=start]', 1500))
  await go(innerWidth * 0.5, 900, 900)
}

export const film = {
  async prepare() {
    const r = await fetch('/showing', { method: 'POST' })
    setBase((await r.json()).base)
    document.documentElement.classList.add('filming')
    hand = document.createElement('div')
    hand.className = 'hand'
    hand.hidden = true
    hand.innerHTML = `<svg class="arrow" viewBox="0 0 28 34" width="34" height="41"><path d="M3 2.500v24.300l6.300-5.700 4.200 9.700 5-2.200-4.200-9.500h8.700z" fill="#fff" stroke="#0c2a20" stroke-width="2.200" stroke-linejoin="round"/></svg><div class="carried"><i></i><span>${FILE}</span></div>`
    document.body.append(hand)
  },
  roll() { act().catch((e) => console.error(e)) },
}
