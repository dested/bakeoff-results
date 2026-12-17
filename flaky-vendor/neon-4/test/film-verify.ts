import { FILM_DAY, FILM_ORDER_SCHEDULE, FilmManager } from '../src/server/film'
import type { Charge } from '../vendor/vendor'

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function verifyFilm() {
  // Lightweight dummy webhook server to forward film webhooks just like main.ts
  let fm!: FilmManager
  const server = Bun.serve({
    port: 0,
    hostname: '127.0.0.1',
    async fetch(req) {
      const url = new URL(req.url)
      const m = /^\/api\/film\/([^/]+)\/vendor\/events$/.exec(url.pathname)
      if (req.method === 'POST' && m) {
        const s = fm.get(m[1]!)
        if (s) {
          const payload = (await req.json().catch(() => ({}))) as {
            event?: string
            id?: string
            reference?: string
          }
          s.engine.handleWebhook(payload)
        }
        return Response.json({ ok: true })
      }
      return new Response('not found', { status: 404 })
    },
  })

  fm = new FilmManager(server.port!)
  const session = fm.startSession(FILM_DAY, FILM_ORDER_SCHEDULE)
  const t0 = Date.now()
  const elapsed = () => `${((Date.now() - t0) / 1000).toFixed(1)}s`

  // Simulate Maya Chen's Kite Shop order at t=1.6s + idempotent double-click at t=3.7s
  setTimeout(() => {
    const r1 = session.engine.createOrder({
      key: 'sat-01-maya',
      customer: 'Maya Chen',
      item: 'Spinnaker Delta',
      card: '4242-3109-4421-4242',
      amountCents: 6800,
    })
    console.log(`[${elapsed()}] Maya order #1 created:`, r1.response)
  }, 1600)

  setTimeout(() => {
    const r2 = session.engine.createOrder({
      key: 'sat-01-maya',
      customer: 'Maya Chen',
      item: 'Spinnaker Delta',
      card: '4242-3109-4421-4242',
      amountCents: 6800,
    })
    console.log(`[${elapsed()}] Maya replay (same key):`, r2.response, 'created:', r2.created)
  }, 3700)

  let settledAtSec: number | null = null
  const expectedTotal = FILM_ORDER_SCHEDULE.length + 1

  for (let sec = 1; sec <= 60; sec++) {
    await sleep(1000)
    const sum = session.engine.getOpsSummary()
    if (sec === 4 || sec === 15 || sec === 21 || sec === 28 || sec === 34 || sec === 42 || sec === 50 || sec === 55) {
      console.log(
        `[t=${sec}s] tollgate=${sum.tollgate.state} total=${sum.counts.total} waiting=${sum.counts.waiting} auditing=${sum.counts.auditing} refunding=${sum.counts.refunding} paid=${sum.counts.paid} failed=${sum.counts.failed} doubt=$${(sum.money.inDoubtCents / 100).toFixed(2)} putRight=${JSON.stringify(sum.putRight)} needsPerson=${sum.counts.needsAttention}`,
      )
    }
    if (
      settledAtSec === null &&
      sum.counts.total === expectedTotal &&
      sum.counts.waiting === 0 &&
      sum.counts.auditing === 0 &&
      sum.counts.refunding === 0
    ) {
      settledAtSec = sec
      console.log(`>>> ALL ${expectedTotal} FILM ORDERS SETTLED & AUDITED AT t=${sec}s! <<<`)
    }
  }

  const finalOrders = session.engine.listOpsOrders()
  const books = session.vendor.books()
  const byRef = new Map<string, Charge[]>()
  for (const c of books) {
    const arr = byRef.get(c.reference) ?? []
    arr.push(c)
    byRef.set(c.reference, arr)
  }

  console.log('\n--- Film Orders Breakdown ---')
  for (const o of finalOrders.reverse()) {
    const cs = byRef.get(o.id) ?? []
    const flags = [
      o.hadDuplicateRefunded ? 'DUP_REFUNDED' : '',
      o.hadFalseDecline ? 'FALSE_402' : '',
      o.hadUncertainRecovery ? 'UNCERTAIN_REC' : '',
    ]
      .filter(Boolean)
      .join(',')
    console.log(
      `  ${o.key.padEnd(12)} ${o.customer.padEnd(18)} ${o.status.padEnd(7)} ${o.phase.padEnd(16)} attempts=${o.attemptsCount} charges=${cs.map((c) => `${c.id}:${c.status}`).join('+')} ${flags}`,
    )
  }

  // Verify zero discrepancies against Tollgate books
  let errors = 0
  for (const o of finalOrders) {
    const cs = byRef.get(o.id) ?? []
    const paid = cs.filter((c) => c.status === 'paid')
    const reqs = new Set(cs.map((c) => c.request))
    if (reqs.size > 1) {
      console.error(`ERROR: ${o.id} has multiple request numbers!`)
      errors++
    }
    if (o.status === 'paid' && paid.length !== 1) {
      console.error(`ERROR: ${o.id} is paid but Tollgate has ${paid.length} paid charges!`)
      errors++
    }
    if (o.status === 'failed' && cs.length !== 0) {
      console.error(`ERROR: ${o.id} is failed but Tollgate has ${cs.length} charges!`)
      errors++
    }
  }

  const finalSum = session.engine.getOpsSummary()
  console.log('\nFinal summary:', {
    settledAtSec,
    tollgateState: finalSum.tollgate.state,
    counts: finalSum.counts,
    putRight: finalSum.putRight,
    errors,
  })

  fm.disposeAll()
  void server.stop(true)
  process.exit(errors > 0 ? 1 : 0)
}

await verifyFilm()
