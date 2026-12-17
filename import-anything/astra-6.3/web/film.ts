import { sampleFile } from './data'
import { soundtrack } from './score'

// A timed pointer operating the ordinary drop target, forms and book.
// Absolute cues leave room for slower file reads without cumulative drift.
export async function play() {
  const start = performance.now()
  const sound = soundtrack()
  const at = (sec: number) =>
    new Promise<void>((resolve) =>
      setTimeout(resolve, Math.max(0, start + sec * 1000 - performance.now())),
    )
  const delay = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
  const cursor = document.createElement('div')
  cursor.id = 'pointer'
  cursor.innerHTML =
    '<svg width="32" height="39" viewBox="0 0 32 39"><path fill="#18382f" stroke="white" stroke-width="2.5" stroke-linejoin="round" d="M2 2L28 21L17 22L23 34L16 37L10 25L2 32Z"/></svg>'
  document.body.append(cursor)
  const file = await sampleFile()
  const dt = new DataTransfer()
  dt.items.add(file)
  const fileDrag = document.createElement('span')
  fileDrag.innerHTML =
    '<svg width="24" height="24" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none"><path d="M5 2H14L20 8V22H5Z M14 2V8H20 M8 12H17 M8 16H17 M12 10V19"/></svg>' +
    file.name
  cursor.append(fileDrag)
  let x = innerWidth + 20,
    y = innerHeight * 0.54
  const paint = () => (cursor.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)')
  paint()
  const locate = async (id: string) => {
    const sel = id.startsWith('.') ? id : '[data-film="' + id + '"]'
    for (let i = 0; i < 160; i++) {
      const el = document.querySelector<HTMLElement>(sel)
      if (el && el.getBoundingClientRect().height && !(el instanceof HTMLButtonElement && el.disabled))
        return el
      await delay(35)
    }
    throw Error('Control unavailable: ' + id)
  }
  async function glide(tx: number, ty: number, ms: number) {
    let t = performance.now(),
      sx = x,
      sy = y
    await new Promise<void>((done) => {
      function frame() {
        const v = Math.min(1, (performance.now() - t) / ms),
          p = v * v * (3 - 2 * v)
        x = sx + (tx - sx) * p
        y = sy + (ty - sy) * p - Math.sin(p * Math.PI) * Math.min(42, Math.abs(tx - sx) / 9)
        paint()
        if (v < 1) requestAnimationFrame(frame)
        else done()
      }
      frame()
    })
  }
  async function move(id: string, ms = 600, ax = 0.54) {
    const el = await locate(id)
    let r = el.getBoundingClientRect()
    if (r.bottom > innerHeight - 16 || r.top < 0) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      await delay(600)
      r = el.getBoundingClientRect()
    }
    await glide(r.left + r.width * ax, r.top + r.height * 0.55, ms)
    return el
  }
  async function click(id: string, sec: number, ms = 575, ax = 0.54) {
    await at(sec - ms / 1000)
    const el = await move(id, ms, ax)
    await delay(70)
    cursor.classList.add('tap')
    sound('tap')
    if (el instanceof HTMLInputElement) el.focus({ preventScroll: true })
    el.click()
    cursor.classList.remove('tap')
    cursor.animate([{ scale: 1 }, { scale: 0.82 }, { scale: 1 }], { duration: 230 })
    if (id === 'confirm') {
      await delay(380)
      sound(sec > 50 ? 'undo' : 'success')
    }
  }
  const change = (input: HTMLInputElement, value: string) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
    sound('type')
  }
  async function type(id: string, value: string) {
    const input = (await locate(id)) as HTMLInputElement
    input.focus()
    for (let i = 1; i <= value.length; i++) {
      change(input, value.slice(0, i))
      await delay(106 + (i % 3) * 23)
    }
  }
  await at(1.2)
  const drop = await locate('drop')
  const bounds = drop.getBoundingClientRect()
  await glide(bounds.right - 100, bounds.top + bounds.height * 0.39, 820)
  drop.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }))
  await glide(bounds.left + bounds.width * 0.44, bounds.top + bounds.height * 0.67, 1060)
  await at(3.55)
  sound('paper')
  fileDrag.remove()
  drop.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }))
  await at(4.8)
  await move('row-3', 920, 0.32)
  await click('tab-columns', 7.4)
  await at(8.2)
  await move('.mapping .lastName', 820)
  window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' })
  await at(10.7)
  window.scrollTo({ top: 0, behavior: 'smooth' })
  await at(11.45)
  await click('tab-matches', 12.1)
  await click('row-322', 13.85, 640, 0.26)
  await click('close', 16.75, 820)
  await click('import', 18.1, 635)
  await click('confirm', 20.6, 790)
  await click('fix-remaining', 23.8, 700)
  await click('fix-399', 25.5, 600, 0.32)
  const email = (await locate('fix-399')) as HTMLInputElement
  const pos = email.value.indexOf('@@')
  email.setSelectionRange(pos, pos + 1)
  await delay(500)
  change(email, email.value.replace('@@', '@'))
  email.setSelectionRange(pos, pos)
  await click('save-399', 27.35)
  await click('bulk-writtenAt', 29.65)
  await click('apply', 32.2, 810)
  await click('bulk-emailEnd', 33.8)
  await click('bulk-value', 35.05)
  await type('bulk-value', 'example')
  await click('apply', 37.4)
  await click('import', 39.75)
  await click('confirm', 41.65)
  await click('view-book', 44.7)
  await click('.search input', 46.1)
  await type('.search input', 'Carmen L')
  await click('.customer', 48.6, 755, 0.21)
  await click('close', 51.15, 820)
  await click('history', 52.4)
  await click('history-undo', 54)
  await click('confirm', 56.5)
  await glide(innerWidth * 0.78, innerHeight * 0.75, 920)
  cursor.remove()
}
