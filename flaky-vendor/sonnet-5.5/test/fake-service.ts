// A deliberately WRONG order service, used only to prove that test/chaos.ts really flags violations.
//   bun test/fake-service.ts --port N --vendor URL --bug <mode>
// modes (each one must be caught by chaos.ts, see test/README-less notes in the report):
//   naive      charges, trusts 201/402, retries every other outcome at once      -> multi-request / failed-but-charged / failed-good-card
//   amnesia    naive without any persistence                                       -> missing-in-list / order-404 after kill -9
//   slowpost   POST waits for the first Tollgate answer                            -> post-slow
//   flip       like careful, but 'paid' orders become 'failed' 4 s later (30 %)    -> paid-and-failed / failed-but-charged
//   early      says 'paid' as soon as the order is created                         -> paid-without-paid-charge
//   badstatus  says 'pending' while working                                        -> bad-status
//   norefund   careful, but never gives duplicate charges back                     -> final-final-paid-count
//   stuck      careful, but an order that met an outage never finishes             -> not-terminal / late-terminal
//   careful    careful (looks at the books after 9.5 s, refunds duplicates, state in memory only): the "mostly right" control
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

const arg = (n: string) => {
  const i = process.argv.indexOf(`--${n}`)
  return i < 0 ? null : (process.argv[i + 1] ?? null)
}
const port = Number(arg('port'))
const vendor = (arg('vendor') ?? '').replace(/\/+$/, '')
const bug = arg('bug') ?? 'naive'
const file = `/tmp/fake-service-${port}.json`
type O = { id: string; key: string; card: string; amountCents: number; status: string; keep?: string; stuck?: boolean }
const orders = new Map<string, O>()
const byKey = new Map<string, O>()
const persist = bug !== 'amnesia' && bug !== 'careful'
const save = () => persist && writeFileSync(file, JSON.stringify([...orders.values()]))
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
if (persist && existsSync(file)) for (const o of JSON.parse(readFileSync(file, 'utf8')) as O[]) (orders.set(o.id, o), byKey.set(o.key, o))
const view = (o: O) => ({ id: o.id, key: o.key, status: bug === 'early' && o.status === 'working' ? 'paid' : bug === 'badstatus' && o.status === 'working' ? 'pending' : o.status, message: `order is ${o.status}` })

async function charge(o: O) {
  try {
    const r = await fetch(`${vendor}/charges`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ reference: o.id, card: o.card, amountCents: o.amountCents }), signal: AbortSignal.timeout(bug === 'naive' || bug === 'amnesia' || bug === 'slowpost' || bug === 'flip' || bug === 'early' || bug === 'badstatus' ? 3000 : 7000) })
    const j: any = await r.json().catch(() => null)
    return { code: r.status, id: j?.id as string | undefined }
  } catch (e: any) {
    return { code: /onnect|refused/i.test(String(e?.message)) ? -1 : 0, id: undefined }
  }
}
async function look(ref: string): Promise<any[] | null> {
  try {
    const r = await fetch(`${vendor}/charges?reference=${ref}`, { signal: AbortSignal.timeout(4000) })
    return r.status === 200 ? ((await r.json()) as any[]) : null
  } catch {
    return null
  }
}
async function refund(id: string) {
  await fetch(`${vendor}/charges/${id}/refund`, { method: 'POST', signal: AbortSignal.timeout(6000) }).catch(() => null)
}
const finish = (o: O, status: string) => {
  o.status = status
  save()
  if (bug === 'flip' && status === 'paid' && Math.random() < 0.3)
    setTimeout(() => {
      o.status = 'failed'
      save()
    }, 4000)
}

let firstAttempt: Map<string, Promise<void>> = new Map()
async function run(o: O) {
  if (o.status !== 'working') return
  const naive = ['naive', 'amnesia', 'slowpost', 'early', 'badstatus'].includes(bug)
  for (;;) {
    if (o.stuck) return sleep(1e9)
    const a = await charge(o)
    if (naive) {
      if (a.code === 201) return finish(o, 'paid')
      if (a.code === 402) return finish(o, 'failed')
      await sleep(200)
      continue
    }
    // careful family
    if (a.code === 201) {
      o.keep = a.id
      finish(o, 'paid')
      break
    }
    if (a.code === 429 || a.code === 503 || a.code === -1) {
      if (bug === 'stuck' && (a.code === 503 || a.code === -1)) o.stuck = true
      await sleep(1000)
      continue
    }
    await sleep(9500)
    const list = await look(o.id)
    if (!list) continue
    if (list.length > 0) {
      o.keep = list.map((c) => c.id).sort()[0]
      finish(o, 'paid')
      break
    }
    if (a.code === 402 && o.card.endsWith('0000')) return finish(o, 'failed')
  }
  for (let i = 0; i < 40; i++) {
    await sleep(2500)
    const list = await look(o.id)
    if (!list) continue
    const extra = list.filter((c) => c.status === 'paid' && c.id !== o.keep)
    if (!extra.length || bug === 'norefund') return
    for (const c of extra) await refund(c.id)
  }
}
const start = (o: O) => {
  const p = run(o)
  firstAttempt.set(o.id, p)
  return p
}
for (const o of orders.values()) void start(o)

Bun.serve({
  port,
  hostname: '127.0.0.1',
  async fetch(req) {
    const url = new URL(req.url)
    const J = (b: unknown, s = 200) => Response.json(b, { status: s })
    if (url.pathname === '/vendor/events') return J({ ok: true })
    if (url.pathname === '/api/orders' && req.method === 'POST') {
      const b: any = await req.json().catch(() => null)
      if (!b?.key) return J({ error: 'key' }, 400)
      let o = byKey.get(b.key)
      if (!o) {
        o = { id: 'ord_' + crypto.randomUUID().slice(0, 8), key: b.key, card: String(b.card), amountCents: Number(b.amountCents), status: 'working' }
        orders.set(o.id, o)
        byKey.set(o.key, o)
        save()
        const p = start(o)
        if (bug === 'slowpost') await Promise.race([p, sleep(15000)])
      }
      return J(view(o))
    }
    if (url.pathname === '/api/orders' && req.method === 'GET') return J([...orders.values()].map(view))
    const m = /^\/api\/orders\/([^/]+)$/.exec(url.pathname)
    if (m && req.method === 'GET') {
      const o = orders.get(m[1]!)
      return o ? J(view(o)) : J({ error: 'no such order' }, 404)
    }
    return J({ error: 'not found' }, 404)
  },
})
console.log(`fake service (${bug}) on ${port}`)
