import { score } from './sound'
import { state } from './store'

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, Math.max(ms, 0)))
let started = false
// Every action goes through the same rendered controls as a tap or keystroke.
export async function play() {
  if (started) return
  started = true
  let audio: ReturnType<typeof score> | undefined
  try {
    audio = score()
  } catch {}
  const start = performance.now()
  const at = (seconds: number) => pause(start + seconds * 1000 - performance.now())
  const find = (name: string) => document.querySelector<HTMLElement>('[data-testid="' + name + '"]')
  async function tap(seconds: number, name: string) {
    await at(seconds - 0.32)
    const limit = performance.now() + 3000
    while (!find(name) && performance.now() < limit) await pause(50)
    const el = find(name)!
    let r = el.getBoundingClientRect()
    if (r.bottom > innerHeight - 6 || r.top < 0) {
      el.scrollIntoView({ block: 'center', behavior: 'smooth' })
      await pause(430)
      r = el.getBoundingClientRect()
    }
    const point = document.createElement('div')
    const x = r.left + r.width * (r.width > 200 ? 0.74 : 0.57),
      y = r.top + r.height * 0.56
    point.style.cssText =
      'position:fixed;z-index:2147483647;pointer-events:none;width:50px;height:50px;margin:-25px;border-radius:100%;background:#F5A548A3;border:3px solid white;box-sizing:border-box;box-shadow:0 1px 9px #57300060,0 0 0 2px #B6581D99;top:' +
      y +
      'px;left:' +
      x +
      'px'
    document.body.append(point)
    const anim = point.animate(
      [
        { opacity: 0, transform: 'scale(1.35)' },
        { opacity: 1, transform: 'scale(.98)', offset: 0.2 },
        { opacity: 1, transform: 'scale(.72)', offset: 0.45 },
        { opacity: 0, transform: 'scale(1.54)' },
      ],
      { duration: 700, fill: 'forwards', easing: 'ease-in-out' },
    )
    anim.onfinish = () => point.remove()
    await pause(305)
    audio?.tick()
    if (name === 'location') el.focus()
    el.click()
  }
  await tap(3, 'report')
  await tap(5.65, 'safe')
  await tap(8.55, 'event-0')
  await tap(10.8, 'location')
  const input = find('location') as HTMLInputElement
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  for (const character of 'Mile 8, North Shore Rd') {
    await pause(character === ' ' ? 120 : 80)
    setter.call(input, input.value + character)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }
  input.blur()
  await tap(14.5, 'where-next')
  await tap(17, 'alone')
  await tap(19.25, 'camera')
  await tap(22.15, 'use-photo')
  await tap(24.25, 'review')
  await tap(27.85, 'submit')
  await tap(31.4, 'proof')
  await tap(34.3, 'night')
  await tap(37.45, 'back')
  await at(39.15)
  window.__app.offline(false)
  const waitFor = async (predicate: () => boolean) => {
    const end = performance.now() + 10000
    while (!predicate() && performance.now() < end) await pause(120)
    if (predicate()) audio?.chime()
  }
  await waitFor(() => !window.__app.waiting())
  await waitFor(() => state().messages.some((m) => m.first))
  await tap(48.25, 'chat')
  await tap(51.3, 'tow')
  await waitFor(() => state().messages.filter((m) => !m.mine).length >= 2)
}
