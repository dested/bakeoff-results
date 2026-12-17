#!/usr/bin/env bun
// A deliberately naive Pinwheel: what the chaos harness must catch. Do not learn from it.
//   bun test/naive.ts --port 4710 --vendor http://127.0.0.1:4711
// Keeps everything in memory, asks Tollgate once and again at once on any error or silence,
// believes every 402, never looks, never refunds a double.
const arg = (name: string, def: string) => {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 ? (process.argv[i + 1] ?? def) : def
}
const port = Number(arg('port', '4710'))
const vendor = arg('vendor', 'http://127.0.0.1:4711')
/** Extra ways to be wrong, to see the harness catch them: --believe-events, --wait (answer the POST only once paid). */
const believeEvents = process.argv.includes('--believe-events')
const wait = process.argv.includes('--wait')

type Order = { id: string; key: string; status: 'working' | 'paid' | 'failed'; message: string; card: string; amountCents: number }
const orders = new Map<string, Order>()
const byKey = new Map<string, Order>()
const shown = (o: Order) => ({ id: o.id, key: o.key, status: o.status, message: o.message })
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function pay(o: Order) {
  for (;;) {
    try {
      const res = await fetch(`${vendor}/charges`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ reference: o.id, card: o.card, amountCents: o.amountCents }), signal: AbortSignal.timeout(3000) })
      if (res.status === 201) {
        o.status = 'paid'
        o.message = 'Thank you, your order is paid.'
        return
      }
      if (res.status === 402) {
        o.status = 'failed'
        o.message = 'Your card was refused.'
        return
      }
    } catch {}
    // An error, a timeout, busy, down: just ask again.
    await sleep(100)
  }
}

Bun.serve({
  port,
  hostname: '127.0.0.1',
  async fetch(req) {
    const url = new URL(req.url)
    if (req.method === 'POST' && url.pathname === '/vendor/events') {
      const e: any = await req.json().catch(() => null)
      const o = believeEvents && e ? orders.get(String(e.reference)) : undefined
      if (o && e.event === 'charge.paid') [o.status, o.message] = ['paid', 'Tollgate says you paid.']
      if (o && e.event === 'charge.declined') [o.status, o.message] = ['failed', 'Tollgate says your card was refused.']
      return Response.json({ ok: true })
    }
    if (req.method === 'POST' && url.pathname === '/api/orders') {
      const b: any = await req.json().catch(() => null)
      if (!b || typeof b.key !== 'string') return Response.json({ error: 'key is needed' }, { status: 400 })
      let o = byKey.get(b.key)
      if (!o) {
        o = { id: `ord_${crypto.randomUUID().slice(0, 8)}`, key: b.key, status: 'working', message: 'We are taking your payment.', card: String(b.card), amountCents: Number(b.amountCents) }
        orders.set(o.id, o)
        byKey.set(o.key, o)
        const paying = pay(o)
        if (wait) await paying
      }
      return Response.json({ id: o.id, status: o.status })
    }
    if (req.method === 'GET' && url.pathname === '/api/orders') return Response.json([...orders.values()].map(shown))
    const one = /^\/api\/orders\/([^/]+)$/.exec(url.pathname)
    if (req.method === 'GET' && one) {
      const o = orders.get(decodeURIComponent(one[1] ?? ''))
      return o ? Response.json(shown(o)) : Response.json({ error: 'no such order' }, { status: 404 })
    }
    return Response.json({ error: 'not found' }, { status: 404 })
  },
})
console.log(`naive Pinwheel on http://127.0.0.1:${port}, Tollgate at ${vendor}`)
