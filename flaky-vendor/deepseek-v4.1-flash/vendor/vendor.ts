// Tollgate: takes money, and is bad at saying so. Everything it does wrong follows from the day's seed, the card and the amount, so a day can be run again whatever the references are.
import { readFileSync, writeFileSync } from 'node:fs'

export type Day = {
  seed: number
  /** How often each thing goes wrong with a charge, from 0 to 1. The rest goes well. */
  charge: { silentPaid: number; silentNot: number; errorPaid: number; errorNot: number; falseDecline: number; double: number; slow: number; busy: number }
  refund: { silentPaid: number; errorNot: number }
  look: { silent: number; error: number }
  events: { lost: number; twice: number; wrong: number; lateMs: number }
  /** When it is gone altogether, counted from the start of the day. */
  down: { fromMs: number; toMs: number }[]
}
export type Charge = { id: string; reference: string; card: string; amountCents: number; status: 'paid' | 'refunded'; at: number; changedAt: number; /** Which request for this reference it came from: one can become two charges. */ request: number }

/** Never longer than this after the request: a charge nobody waited for. */
const LATEST_MS = 6_000
/** Never longer than this after it happened: a charge or refund in the list. */
const BEHIND_MS = 2_000
const SILENT_MS = 20_000

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
/** 0 to 1, always the same for the same words. */
function luck(...words: (string | number)[]): number {
  let h = 2_166_136_261
  for (const c of words.join('|')) h = Math.imul(h ^ c.charCodeAt(0), 16_777_619)
  h ^= h >>> 15
  h = Math.imul(h, 2_246_822_507)
  h ^= h >>> 13
  return (h >>> 0) / 4_294_967_296
}

export function startVendor(o: { port: number; day: Day; hook: string | null; changed?: (books: Charge[]) => void }) {
  let day = o.day
  let began = Date.now()
  let next = 1
  let stopped = false
  const charges = new Map<string, Charge>()
  const tries = new Map<string, number>()
  /** What a reference's luck hangs on: its card and amount, and how many orders before it had the same two. */
  const labels = new Map<string, string>()
  const label = (reference: string) => labels.get(reference) ?? reference
  const nth = (what: string) => (tries.set(what, (tries.get(what) ?? 0) + 1), tries.get(what) ?? 1)
  const changed = () => o.changed?.([...charges.values()])
  const down = () => day.down.some((d) => Date.now() - began >= d.fromMs && Date.now() - began < d.toMs)

  async function tell(event: string, id: string, reference: string) {
    const n = nth(`event ${event} ${id}`)
    const at = (k: string) => luck(day.seed, k, event, label(reference), n)
    if (!o.hook || at('lost') < day.events.lost) return
    const wrong = at('wrong') < day.events.wrong
    const said = wrong ? (event === 'charge.paid' ? 'charge.declined' : 'charge.paid') : event
    for (let i = at('twice') < day.events.twice ? 2 : 1; i > 0; i--) {
      await sleep(100 + at(`late ${i}`) ** 2 * day.events.lateMs)
      if (stopped) return
      await fetch(o.hook, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ event: said, id, reference }), signal: AbortSignal.timeout(5_000) }).catch(() => undefined)
    }
  }
  function take(reference: string, card: string, amountCents: number, request: number): Charge {
    const c: Charge = { id: `ch_${next++}`, reference, card, amountCents, status: 'paid', at: Date.now(), changedAt: Date.now(), request }
    charges.set(c.id, c)
    changed()
    void tell('charge.paid', c.id, reference)
    return c
  }
  const shown = (c: Charge) => ({ id: c.id, reference: c.reference, amountCents: c.amountCents, status: c.status })
  const say = (code: number, body: unknown) => Response.json(body, { status: code })
  const silence = async () => {
    await sleep(SILENT_MS)
    return say(504, { error: 'gateway timeout' })
  }

  async function charge(req: Request): Promise<Response> {
    const said: unknown = await req.json().catch(() => null)
    if (typeof said !== 'object' || said === null || !('reference' in said) || !('amountCents' in said) || !('card' in said)) return say(400, { error: 'reference, card and amountCents are needed' })
    const [reference, card, amountCents] = [String(said.reference), String(said.card), Number(said.amountCents)]
    if (!Number.isInteger(amountCents) || amountCents <= 0) return say(400, { error: 'amountCents has to be a whole number' })
    if (!labels.has(reference)) labels.set(reference, `${card} ${amountCents} ${nth(`like ${card} ${amountCents}`)}`)
    const n = nth(`charge ${reference}`)
    const at = (k: string) => luck(day.seed, k, label(reference), n)
    let p = at('charge')
    const is = (share: number) => (p -= share) < 0
    const d = day.charge
    if (is(d.busy)) return say(429, { error: 'too many requests' })
    const refused = card.endsWith('0000')
    if (refused) {
      if (is(d.silentNot + d.silentPaid)) return silence()
      if (is(d.errorNot + d.errorPaid)) return say(500, { error: 'internal error' })
      void tell('charge.declined', '', reference)
      return say(402, { status: 'declined', reason: 'the card was refused' })
    }
    if (is(d.silentNot)) return silence()
    if (is(d.silentPaid)) {
      setTimeout(() => stopped || take(reference, card, amountCents, n), at('when') * (LATEST_MS - 200))
      return silence()
    }
    if (is(d.errorNot)) return say(500, { error: 'internal error' })
    if (is(d.slow)) await sleep(500 + at('slow') * (LATEST_MS - 1_500))
    const c = take(reference, card, amountCents, n)
    if (is(d.errorPaid)) return say(500, { error: 'internal error' })
    if (is(d.falseDecline)) return say(402, { status: 'declined', reason: 'the card was refused' })
    if (is(d.double)) take(reference, card, amountCents, n)
    return say(201, shown(c))
  }

  async function refund(id: string): Promise<Response> {
    const c = charges.get(id)
    if (!c) return say(404, { error: 'no such charge' })
    const at = luck(day.seed, 'refund', label(c.reference), nth(`refund ${id}`))
    if (at < day.refund.errorNot) return say(500, { error: 'internal error' })
    if (c.status === 'paid') {
      c.status = 'refunded'
      c.changedAt = Date.now()
      changed()
      void tell('charge.refunded', c.id, c.reference)
    }
    return at < day.refund.errorNot + day.refund.silentPaid ? silence() : say(200, { id: c.id, status: c.status })
  }

  const server = Bun.serve({
    port: o.port,
    hostname: '127.0.0.1',
    idleTimeout: 60,
    async fetch(req) {
      const url = new URL(req.url)
      if (down()) return luck(day.seed, 'down', nth('down')) < 0.4 ? silence() : say(503, { error: 'service unavailable' })
      if (req.method === 'POST' && url.pathname === '/charges') return charge(req)
      const one = /^\/charges\/([^/]+)(\/refund)?$/.exec(url.pathname)
      if (req.method === 'POST' && one?.[2]) return refund(one[1] ?? '')
      if (req.method !== 'GET') return say(404, { error: 'not found' })
      const what = one?.[1] ?? url.searchParams.get('reference') ?? ''
      const at = luck(day.seed, 'look', label(what), nth(`look ${what}`))
      if (at < day.look.silent) return silence()
      if (at < day.look.silent + day.look.error) return say(500, { error: 'internal error' })
      if (one) {
        const c = charges.get(what)
        return c ? say(200, shown(c)) : say(404, { error: 'no such charge' })
      }
      if (url.pathname !== '/charges') return say(404, { error: 'not found' })
      // As it was a moment ago.
      const now = Date.now() - luck(day.seed, 'behind', label(what)) * (BEHIND_MS - 100)
      return say(200, [...charges.values()].filter((c) => c.reference === what && c.at <= now).map((c) => ({ ...shown(c), status: c.changedAt <= now ? c.status : 'paid' })))
    },
  })
  return {
    /** What it really did. */
    books: () => [...charges.values()].map((c) => ({ ...c })),
    /** A new day begins now, with the same books. */
    newDay: (d: Day) => {
      day = d
      began = Date.now()
    },
    stop: () => {
      stopped = true
      void server.stop(true)
    },
  }
}

if (import.meta.main) {
  const arg = (name: string) => {
    const i = process.argv.indexOf(`--${name}`)
    return i < 0 ? null : (process.argv[i + 1] ?? null)
  }
  const day: Day = JSON.parse(readFileSync(arg('day') ?? new URL('day.json', import.meta.url), 'utf8'))
  const books = arg('books')
  startVendor({ port: Number(arg('port') ?? 9000), day, hook: arg('hook'), changed: books ? (all) => writeFileSync(books, `${JSON.stringify(all, null, 1)}\n`) : undefined })
  console.log(`Tollgate on http://127.0.0.1:${arg('port') ?? 9000}`)
}
