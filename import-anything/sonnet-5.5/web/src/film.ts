// ?film=1 — sixty seconds in which somebody brings in a bad file and takes it back.
// Everything on screen is the real page. This only moves a hand, clicks, types and drops a file.

import { play, playTune, wake } from './sound'

const FILE = 'Halfmoon Yoga - Sheet1.csv'
const LENGTH = 60

let start = 0
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
/** wait until this many seconds into the film */
const at = (seconds: number) => sleep(Math.max(0, start + seconds * 1000 - performance.now()))
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

function tween(ms: number, step: (k: number) => void) {
  return new Promise<void>((done) => {
    const t0 = performance.now()
    const frame = () => {
      const k = Math.min(1, (performance.now() - t0) / ms)
      step(ease(k))
      if (k < 1) requestAnimationFrame(frame)
      else done()
    }
    requestAnimationFrame(frame)
  })
}

// ---------------------------------------------------------------- the hand

const hand = document.createElement('div')
hand.className = 'hand'
hand.innerHTML =
  '<svg viewBox="0 0 24 24" width="34" height="34"><path d="M5 2.5v17l4.6-4.3 2.9 6.6 3.4-1.5-2.9-6.5h6.3z" fill="#231a29" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>'
let x = 1560
let y = 900
let carried: HTMLElement | null = null
let hovered: Element | null = null

function place() {
  hand.style.transform = `translate(${x}px, ${y}px)`
  if (carried) carried.style.transform = `translate(${x + 14}px, ${y + 16}px) rotate(-3deg)`
}

async function glide(tx: number, ty: number, ms = 600) {
  const sx = x
  const sy = y
  const bend = (tx - sx) * 0.08
  await tween(ms, (k) => {
    x = sx + (tx - sx) * k
    y = sy + (ty - sy) * k - Math.sin(k * Math.PI) * bend
    place()
  })
}

async function find(selector: string, timeout = 4000): Promise<HTMLElement | null> {
  const until = performance.now() + timeout
  for (;;) {
    const el = document.querySelector<HTMLElement>(selector)
    if (el) return el
    if (performance.now() > until) return null
    await sleep(40)
  }
}
const mark = (name: string) => `[data-film="${name}"]`

async function moveTo(el: Element, ms = 600, dx = 0.5, dy = 0.5) {
  const r = el.getBoundingClientRect()
  await glide(r.left + r.width * dx, r.top + r.height * dy, ms)
  hovered?.classList.remove('hover')
  hovered = el
  el.classList.add('hover')
}

function ripple() {
  const r = document.createElement('div')
  r.className = 'ripple'
  r.style.left = `${x + 7}px`
  r.style.top = `${y + 5}px`
  document.body.append(r)
  setTimeout(() => r.remove(), 600)
}

async function press(name: string, ms = 600) {
  const el = await find(mark(name))
  if (!el) return
  await moveTo(el, ms)
  await sleep(120)
  ripple()
  play('click')
  el.classList.add('pressed')
  await sleep(90)
  el.classList.remove('pressed')
  el.click()
}

async function type(el: HTMLInputElement, text: string, perKey = 55) {
  el.focus({ preventScroll: true })
  for (let i = 1; i <= text.length; i++) {
    el.value = text.slice(0, i)
    el.dispatchEvent(new InputEvent('input', { bubbles: true }))
    play('type')
    await sleep(perKey * (0.6 + ((i * 7) % 5) / 6))
  }
}

const enter = (el: HTMLElement) => {
  play('fix')
  el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
}

/** scroll so that the element sits `top` pixels below the top of the window */
async function scroll(target: string | number, top = 90, ms = 900) {
  const from = window.scrollY
  let to: number
  if (typeof target === 'number') to = target
  else {
    const el = await find(mark(target))
    if (!el) return
    to = from + el.getBoundingClientRect().top - top
  }
  to = Math.max(0, Math.min(to, document.documentElement.scrollHeight - innerHeight))
  await tween(ms, (k) => window.scrollTo(0, from + (to - from) * k))
}

// ---------------------------------------------------------------- the minute

export async function run() {
  document.body.append(hand)
  place()
  const bytes = await (await fetch('/demo/halfmoon.csv')).arrayBuffer()
  await document.fonts.ready
  wake()
  start = performance.now()
  playTune(LENGTH)

  // the file is carried in from the corner of the desk
  carried = document.createElement('div')
  carried.className = 'carried'
  carried.innerHTML = `<i>CSV</i>${FILE}`
  carried.style.opacity = '0'
  document.body.append(carried)
  place()
  await at(0.7)
  carried.style.opacity = '1'
  play('pick')
  await at(1.3)

  const data = new DataTransfer()
  data.items.add(new File([bytes], FILE, { type: 'text/csv' }))
  const drag = (kind: string) => window.dispatchEvent(new DragEvent(kind, { dataTransfer: data, bubbles: true, cancelable: true }))
  const zone = await find(mark('drop'))
  if (zone) {
    const r = zone.getBoundingClientRect()
    // low and to the right, so the carried file doesn't hide what the drop zone says
    const travel = glide(r.left + r.width * 0.66, r.top + r.height * 0.74, 1500)
    await sleep(1050)
    drag('dragenter')
    await travel
  }
  await at(3.3)
  ripple()
  drag('drop')
  carried.style.opacity = '0'
  setTimeout(() => {
    carried?.remove()
    carried = null
  }, 300)

  // ---- there they are
  await find(mark('bar'))
  await at(4.6)
  const cards = [...document.querySelectorAll('.card')]
  const accented = cards.find((c) => /[^\x00-\x7f]/.test(c.querySelector('h3')!.textContent ?? '')) ?? cards[0]
  if (cards[0]) await moveTo(cards[0], 700, 0.7, 0.3)
  await at(6.0)
  if (accented) await moveTo(accented, 800, 0.8, 0.3)
  await at(7.6)
  const notes = document.querySelector('.noticed')
  if (notes) await moveTo(notes, 800, 0.6, 0.8)

  // ---- the columns, with real values, one press to change
  await at(9.3)
  await scroll('columns', 96, 1200)
  const joined = [...document.querySelectorAll('.column')].find((c) => c.textContent?.includes('Joined'))
  if (joined) await moveTo(joined.querySelector('.samples li') ?? joined, 700, 0.75, 0.7)
  await at(11.3)
  const careful = [...document.querySelectorAll<HTMLElement>('.column')].find((c) => c.textContent?.includes('Careful with'))
  const pill = careful?.querySelector<HTMLElement>('.pill')
  if (pill?.dataset.film) {
    await press(pill.dataset.film, 600)
    await sleep(450)
    const keep = document.querySelector('.menu button[aria-selected="true"]')
    if (keep) await moveTo(keep, 450, 0.5)
    await sleep(350)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
  }

  // ---- the good rows don't wait
  await at(14.2)
  await press('commit', 700)

  // ---- the ones that do
  await at(16.9)
  await press('to-jobs', 800)
  await at(18.8)
  const phone = await find(mark('fix-9-phone'))
  if (phone) {
    await moveTo(phone, 600, 0.2)
    ripple()
    await type(phone as HTMLInputElement, '555 549 8812')
    await sleep(250)
    enter(phone)
  }
  await at(22.0)
  await press('drop-phone-spreadsheet', 700)
  await at(23.8)
  await scroll('job-sheet-error', 110, 800)
  await press('drop-sheet-error', 600)
  await at(26.2)
  await scroll('job-email-cut', 140, 900)
  await press('suggest-5', 650)
  await at(28.7)
  await press('suggest-555', 700)
  await at(30.4)
  const claire = await find(mark('fix-309-email'))
  if (claire) {
    await moveTo(claire, 600, 0.15)
    ripple()
    await type(claire as HTMLInputElement, 'claire.buchholz30@post.example', 48)
    await sleep(200)
    enter(claire)
  }
  await at(33.6)
  await press('commit', 750)

  // ---- it adds up, line by line
  await at(35.2)
  await scroll(0, 0, 1000)
  const adds = document.querySelector('.adds')
  if (adds) await moveTo(adds, 800)
  await at(38.2)
  await scroll('lines', 130, 1200)
  play('read')
  const squares = document.querySelectorAll<HTMLElement>('.linemap i')
  for (const i of [95, 172, 301, 388]) {
    const s = squares[i]
    if (!s) continue
    await moveTo(s, 330)
    const r = s.getBoundingClientRect()
    s.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: r.right, clientY: r.bottom }))
    await sleep(380)
  }
  document.querySelector('.linemap')?.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }))
  document.querySelector('.linemap')?.dispatchEvent(new MouseEvent('mouseleave'))

  // ---- the book
  await at(42.6)
  await press('nav-book', 700)
  const search = await find('.sheet .search')
  if (search) {
    await sleep(500)
    await moveTo(search, 500, 0.12)
    ripple()
    await type(search as HTMLInputElement, 'núñ', 190)
    await sleep(500)
    const row = document.querySelector('tr.clickable')
    if (row) {
      await moveTo(row, 500, 0.2)
      ripple()
      play('click')
      ;(row as HTMLElement).click()
    }
  }

  // ---- and back out again
  await at(48.3)
  await press('nav-history', 700)
  await at(49.7)
  await press('history-undo-1', 700)
  await at(51.2)
  const change = await find('.change div:last-child b')
  if (change) await moveTo(change, 700, 0.8, 0.9)
  await at(53.2)
  await press('confirm-undo', 700)
  await at(55.0)
  const count = await find(mark('book-count'))
  if (count) await moveTo(count, 700, 0.9, 0.9)
  await at(56.3)
  await press('nav-start', 750)
  await at(57.6)
  await glide(innerWidth * 0.72, innerHeight * 0.8, 1100)
}
