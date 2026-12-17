// The film: a windy morning that goes wrong and comes right again, played by the real service.
// Opening /?film=1 starts a fresh shop in memory with its own Tollgate (the one in vendor/, in this process,
// on the day in film/day.json). Orders arrive through the same POST /api/orders as anyone's, on a fixed script.
// Nothing it does is kept, and every opening starts from the same morning.
import { readFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { join, resolve } from 'node:path'
import { startVendor, type Day } from '../vendor/vendor.ts'
import { handleApi, json } from './api'
import { CATALOG } from './catalog'
import { createWorld, stopWorld, type World } from './world'

const ROOT = resolve(import.meta.dir, '..')

type Film = { id: string; world: World; vendor: ReturnType<typeof startVendor>; timers: ReturnType<typeof setTimeout>[]; startedAt: number }
const films = new Map<string, Film>()

const FIRST = ['Maya', 'Tom', 'Priya', 'Lucas', 'Aiko', 'Noor', 'Sam', 'Ines', 'Jonas', 'Mei', 'Omar', 'Hana', 'Ben', 'Zoe', 'Ravi', 'Lena', 'Diego', 'Freya', 'Ivan', 'Tess', 'Kofi', 'Alma', 'Theo', 'Yuki', 'Nina', 'Marco', 'Isla', 'Dev', 'Rosa', 'Finn']
const LAST = ['Okafor', 'Lindqvist', 'Patel', 'Moreau', 'Tanaka', 'Haddad', 'Brooks', 'Ferrari', 'Novak', 'Chen', 'Silva', 'Kowalski', 'Reyes', 'Murphy', 'Sato', 'Larsen', 'Ibrahim', 'Costa', 'Walsh', 'Varga']

/** A small, fixed pseudo-random stream: the same morning every time. */
function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
}

export type Planned = { at: number; customer: string; item: string; card: string; amountCents: number; key: string }
export function script(): Planned[] {
  const r = rng(2024)
  const out: Planned[] = []
  const phases: [number, number, number][] = [
    [0, 6000, 1150],
    [6000, 14000, 470],
    [14000, 27000, 340],
    [27000, 37000, 420],
    [37000, 45000, 1100],
  ]
  let n = 0
  for (const [from, to, every] of phases) {
    for (let t = from; t < to; t += every * (0.7 + r() * 0.6)) {
      const kite = CATALOG[Math.floor(r() * r() * CATALOG.length)]!
      const body = Array.from({ length: 11 }, () => Math.floor(r() * 10)).join('')
      const tail = r() < 0.07 ? '0000' : String(1000 + Math.floor(r() * 8999))
      out.push({
        at: Math.round(t),
        customer: `${FIRST[Math.floor(r() * FIRST.length)]} ${LAST[Math.floor(r() * LAST.length)]}`,
        item: kite.name,
        card: `4${body}${tail}`,
        amountCents: kite.cents,
        key: `film-${++n}`,
      })
    }
  }
  return out
}

const freePort = () =>
  new Promise<number>((res, rej) => {
    const s = createServer()
    s.once('error', rej)
    s.listen(0, '127.0.0.1', () => {
      const p = (s.address() as { port: number }).port
      s.close(() => res(p))
    })
  })

export function stopFilms() {
  for (const f of films.values()) {
    for (const t of f.timers) clearTimeout(t)
    f.vendor.stop()
    stopWorld(f.world)
  }
  films.clear()
}

function stopFilm(f: Film) {
  for (const t of f.timers) clearTimeout(t)
  f.vendor.stop()
  stopWorld(f.world)
  films.delete(f.id)
}

async function startFilm(mainPort: number): Promise<Film> {
  // A few openings can overlap (a reload, a second window); only the oldest ones are put away.
  while (films.size >= 3) stopFilm(films.values().next().value as Film)
  const id = crypto.randomUUID().slice(0, 8)
  const day: Day = JSON.parse(readFileSync(join(ROOT, 'film', 'day.json'), 'utf8'))
  const vp = await freePort()
  const vendor = startVendor({ port: vp, day, hook: `http://127.0.0.1:${mainPort}/film/${id}/vendor/events` })
  const world = createWorld({ dbPath: ':memory:', vendorUrl: `http://127.0.0.1:${vp}` })
  const film: Film = { id, world, vendor, timers: [], startedAt: Date.now() }
  films.set(id, film)
  film.timers.push(setTimeout(() => films.has(id) && stopFilm(film), 15 * 60_000))
  for (const p of script()) {
    film.timers.push(
      setTimeout(() => {
        fetch(`http://127.0.0.1:${mainPort}/film/${id}/api/orders`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: p.key, customer: p.customer, item: p.item, card: p.card, amountCents: p.amountCents }) }).catch(() => undefined)
      }, 400 + p.at),
    )
  }
  return film
}

export async function handleFilm(path: string, req: Request, url: URL, o: { port: number }): Promise<Response | null> {
  if (path === '/film/start' && req.method === 'POST') {
    const f = await startFilm(o.port)
    return json({ id: f.id, base: `/film/${f.id}`, startedAt: f.startedAt })
  }
  const m = /^\/film\/([a-z0-9-]+)(\/.*)$/.exec(path)
  if (!m) return null
  const f = films.get(m[1]!)
  if (!f) return json({ error: 'this film has ended; open it again to start the morning over' }, 410)
  return handleApi(f.world, m[2]!, req, url)
}
