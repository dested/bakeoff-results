import { join } from 'node:path'
import { VendorProcess, resolveVendorScript } from './vendor'
import type { OrderService } from './service'
import * as db from './db'

type Beat = { atMs: number; key: string; customer: string; item: string; card: string; amountCents: number }

// A scripted windy Saturday. Cards and amounts are chosen so the crafted day produces a
// readable story: clean pays early, one double charge to refund, one false decline to correct,
// one card that is genuinely refused, an outage that piles orders up, then a clear-up.
const SCRIPT: Beat[] = [
  { atMs: 1500, key: 'film-maya', customer: 'Maya R.', item: 'Streak 3m', card: '4100000000791', amountCents: 1250 },
  { atMs: 3200, key: 'film-otto', customer: 'Otto B.', item: 'Flex 2m', card: '4100000001583', amountCents: 1500 },
  { atMs: 5200, key: 'film-lena', customer: 'Lena K.', item: 'Zephyr 4m', card: '4100000007127', amountCents: 3250 },
  { atMs: 7400, key: 'film-sam', customer: 'Sam D.', item: 'Bolt 2.5m', card: '4100000023757', amountCents: 8500 },
  { atMs: 9600, key: 'film-ivy', customer: 'Ivy T.', item: 'Cloud9 3.5m', card: '4100000007919', amountCents: 3500 },
  { atMs: 11800, key: 'film-noa', customer: 'Noa F.', item: 'Streak 3m', card: '4000000000000000', amountCents: 1250 },
  { atMs: 21000, key: 'film-rui', customer: 'Rui P.', item: 'Dart 1.8m', card: '4100000036427', amountCents: 2500 },
  { atMs: 23000, key: 'film-kai', customer: 'Kai L.', item: 'Flex 2m', card: '4100000003167', amountCents: 2000 },
  { atMs: 25200, key: 'film-vera', customer: 'Vera M.', item: 'Zephyr 4m', card: '4100000016629', amountCents: 1750 },
  { atMs: 36000, key: 'film-zed', customer: 'Zed A.', item: 'Cloud9 3.5m', card: '4100000027716', amountCents: 2250 },
  { atMs: 40000, key: 'film-bo', customer: 'Bo N.', item: 'Streak 3m', card: '4100000006335', amountCents: 1400 },
]

export const FILM_DURATION_MS = 52_000

let filmVendor: VendorProcess | null = null
let timers: ReturnType<typeof setTimeout>[] = []
let active = false
let startedAt = 0

export function filmRunning() {
  return active
}

export function filmMeta() {
  return { running: active, startedAt, durationMs: FILM_DURATION_MS }
}

export async function startFilm(_mainService: OrderService, filmService: OrderService, ROOT: string, port: number) {
  stopFilm(filmService)
  db.clearFilmData(filmService.db)
  const script = resolveVendorScript(ROOT)
  if (!script) throw new Error('vendor script missing')
  filmVendor = new VendorProcess(script, join(ROOT, 'film', 'day.json'), `http://127.0.0.1:${port}/vendor/events`, () => undefined)
  const vport = await filmVendor.start()
  filmService.setVendorUrl(`http://127.0.0.1:${vport}`)
  filmService.start()
  active = true
  startedAt = Date.now()
  runScript(filmService)
}

function runScript(filmService: OrderService) {
  for (const beat of SCRIPT) {
    timers.push(
      setTimeout(() => {
        try {
          filmService.createOrder({ key: beat.key, customer: beat.customer, item: beat.item, card: beat.card, amountCents: beat.amountCents })
          filmService.wake()
        } catch (e) {
          console.error('film beat failed', beat.key, e)
        }
      }, beat.atMs)
    )
  }
  timers.push(setTimeout(() => stopFilm(filmService), FILM_DURATION_MS + 6000))
}

export function stopFilm(_filmService: OrderService) {
  for (const t of timers) clearTimeout(t)
  timers = []
  filmVendor?.stop()
  filmVendor = null
  active = false
}