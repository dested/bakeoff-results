// /?film=1 — a windy Saturday morning, from the start, every time. The server starts a fresh world
// (its own Tollgate and its own empty books, in memory); this page watches it on the real desk while a
// customer orders a kite on the real shop at the worst possible moment. Nobody touches it.
import { useEffect, useRef, useState } from 'preact/hooks'
import { Desk, type DeskCtl } from './desk'
import { OrderPage, Shop, type Pilot } from './shop'
import { clockShift } from './ui'
import { sound } from './sound'

type Phone = { page: 'shop' } | { page: 'order'; id: string; again: boolean }

export function Film() {
  const [world, setWorld] = useState<{ id: string; began: number } | null>(null)
  const [phone, setPhone] = useState<Phone>({ page: 'shop' })
  const [failed, setFailed] = useState(false)
  const pilot = useRef<Pilot>({}).current
  const desk = useRef<DeskCtl>({}).current
  const cursor = useRef<HTMLDivElement>(null)
  const featured = useRef<string | null>(null)

  useEffect(() => {
    try {
      sessionStorage.removeItem('pw-film-checkout')
    } catch {
      /* fine */
    }
    sound.start()
    let tries = 0
    const go = async () => {
      try {
        const r = await fetch('/api/film', { method: 'POST' })
        const w = (await r.json()) as { id: string; began: number }
        // The film's clock reads a Saturday morning in May.
        const morning = new Date(2026, 4, 16, 10, 41, 0).getTime()
        clockShift.ms = morning - w.began
        setWorld(w)
      } catch {
        if (++tries < 20) setTimeout(go, 500)
        else setFailed(true)
      }
    }
    void go()
  }, [])

  useEffect(() => {
    if (!world) return
    const base = `/film/${world.id}`
    const timers: ReturnType<typeof setTimeout>[] = []
    const at = (ms: number, fn: () => void) => timers.push(setTimeout(fn, Math.max(0, world.began + ms - Date.now())))
    const point = (sel: string, then?: () => void, wait = 650) => {
      const el = document.querySelector(sel) as HTMLElement | null
      const c = cursor.current
      if (el && c) {
        const r = el.getBoundingClientRect()
        c.style.transform = `translate(${r.left + Math.min(r.width / 2, 60)}px, ${r.top + r.height / 2}px)`
        c.classList.add('show')
        setTimeout(() => {
          c.classList.add('press')
          setTimeout(() => c.classList.remove('press'), 180)
          then?.()
        }, wait)
      } else then?.()
    }
    const type = (field: 'name' | 'card', text: string, start: number, every: number) => {
      for (let i = 1; i <= text.length; i++) at(start + i * every, () => pilot.set?.(field, text.slice(0, i)))
    }
    // The customer: picks a kite while things are fine, and presses Pay just as Tollgate falls over.
    at(2_600, () => point('.phone [data-kite="box-lantern"]', () => pilot.choose?.('box-lantern')))
    at(4_200, () => point('.phone .checkout-form label:nth-of-type(2) input'))
    type('name', 'Maya Lind', 4_900, 110)
    at(6_200, () => point('.phone .checkout-form label:nth-of-type(3) input'))
    type('card', '4929 1234 5678 4417', 6_800, 70)
    at(15_600, () => point('.phone .pay', () => pilot.pay?.(), 700))
    // Not sure it worked? Back, and press Pay again: the same order comes back.
    at(22_800, () => point('.phone .back-btn', () => setPhone({ page: 'shop' })))
    at(24_600, () => point('.phone .pay', () => pilot.pay?.(), 600))
    // The shop owner: which money is in doubt while Tollgate is down? Watch that list empty when it's back.
    at(26_400, () => point('.desk .tile:nth-child(3) .num.big', () => desk.filter?.('doubt')))
    // Then what was put right, then Maya's order, start to finish.
    at(40_500, () => point('.desk .tile:nth-child(4) .num.big', () => desk.filter?.('fixed')))
    // Maya rings the shop. Find her order by name, open it, read her the story.
    at(45_000, () => point('.desk .search'))
    for (const [i, ch] of [...'Maya'].entries()) at(45_800 + i * 140, () => desk.search?.('Maya'.slice(0, i + 1)))
    at(47_000, () => {
      const id = featured.current
      if (!id) return
      point(`.desk tr[data-id="${id}"]`, () => desk.open?.(id), 700)
    })
    at(52_500, () => desk.scrollDrawer?.(260))
    at(55_500, () => desk.scrollDrawer?.(620))
    at(56_600, () => point('.desk .drawer .close', () => {
      desk.open?.(null)
      desk.filter?.('all')
    }))
    at(58_600, () => cursor.current?.classList.remove('show'))
    return () => timers.forEach(clearTimeout)
  }, [world])

  if (failed) return <div class="desk-loading">The film could not start.</div>
  if (!world) return <div class="film-wrap" />
  const base = `/film/${world.id}`
  return (
    <div class="film-wrap">
      <div class="film-desk">
        <Desk base={base} ctl={desk} film />
      </div>
      <div class="film-side">
        <div class="phone">
          <div class="phone-notch" />
          <div class="phone-screen">
            {phone.page === 'shop' ? (
              <Shop
                base={base}
                embedded
                pilot={pilot}
                go={(p) => {
                  const m = /^\/order\/([^?]+)(\?again=1)?/.exec(p)
                  if (m) {
                    featured.current = m[1]!
                    setPhone({ page: 'order', id: m[1]!, again: !!m[2] })
                  } else setPhone({ page: 'shop' })
                }}
              />
            ) : (
              <div>
                <button class="back-btn" onClick={() => setPhone({ page: 'shop' })}>
                  ‹ Back
                </button>
                <OrderPage base={base} id={phone.id} embedded again={phone.again} go={() => setPhone({ page: 'shop' })} />
              </div>
            )}
          </div>
        </div>
      </div>
      <div class="cursor" ref={cursor} aria-hidden="true">
        <svg width="22" height="26" viewBox="0 0 22 26">
          <path d="M2 2 L2 21 L7 16.5 L10.5 24 L14 22.5 L10.5 15 L17.5 15 Z" fill="#191919" stroke="#fff" stroke-width="1.6" stroke-linejoin="round" />
        </svg>
      </div>
    </div>
  )
}
