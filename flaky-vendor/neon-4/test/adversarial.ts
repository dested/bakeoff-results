import { spawn } from 'node:child_process'
import { rmSync } from 'node:fs'
import { type Charge, type Day, startVendor } from '../vendor/vendor'

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

function findFreePort(): number {
  const probe = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: () => new Response('') })
  const port = probe.port!
  void probe.stop(true)
  return port
}

async function waitForHealth(port: number, timeoutMs = 10_000): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/healthz`, { signal: AbortSignal.timeout(500) })
      if (r.ok) return
    } catch {}
    await sleep(80)
  }
  throw new Error(`Port ${port} failed health check`)
}

async function runScenario(opts: {
  name: string
  day: Day
  orderCount: number
  burstDelayMs: number
  declinedEvery: number
  killAtIndices: number[]
  recoverDayAfterMs?: number
  settleTimeoutMs?: number
}) {
  const appPort = findFreePort()
  const vendorPort = findFreePort()
  const dbPath = `/tmp/pinwheel-adv-${opts.name.replace(/\W+/g, '_')}-${Date.now()}.db`
  const vendor = startVendor({
    port: vendorPort,
    day: opts.day,
    hook: `http://127.0.0.1:${appPort}/vendor/events`,
  })

  let proc: ReturnType<typeof spawn> | null = null
  const startServer = async () => {
    proc = spawn(
      './run',
      ['--port', String(appPort), '--vendor', `http://127.0.0.1:${vendorPort}`, '--db', dbPath],
      { cwd: process.cwd(), stdio: ['ignore', 'pipe', 'pipe'] },
    )
    proc.stderr?.on('data', (c) => process.stderr.write(`[${opts.name}-err] ${c}`))
    await waitForHealth(appPort)
  }
  const killServer = async () => {
    if (!proc) return
    proc.kill('SIGKILL')
    await new Promise<void>((resolve) => proc!.once('exit', () => resolve()))
    proc = null
  }

  const violations: string[] = []
  const expected = new Map<string, { key: string; expectedPaid: boolean; finalSeen: 'paid' | 'failed' | null }>()
  let polling = true

  await startServer()
  console.log(`\n=== [${opts.name}] Started (${opts.orderCount} orders, ${opts.killAtIndices.length} SIGKILLs) ===`)

  // Continuous poller checking every order against Tollgate's books
  const poller = (async () => {
    while (polling) {
      try {
        const res = await fetch(`http://127.0.0.1:${appPort}/api/orders`, { signal: AbortSignal.timeout(1500) })
        if (res.ok) {
          const list = (await res.json()) as { id: string; key: string; status: string; message: string }[]
          const books = vendor.books()
          const byRef = new Map<string, Charge[]>()
          for (const c of books) {
            const arr = byRef.get(c.reference) ?? []
            arr.push(c)
            byRef.set(c.reference, arr)
          }
          for (const o of list) {
            const exp = expected.get(o.id)
            if (!exp) continue
            if (exp.finalSeen && o.status !== exp.finalSeen) {
              violations.push(`Status flip on ${o.id}: ${exp.finalSeen} -> ${o.status}`)
            }
            if (o.status === 'paid' || o.status === 'failed') exp.finalSeen = o.status
            const cs = byRef.get(o.id) ?? []
            const paid = cs.filter((c) => c.status === 'paid')
            if (o.status === 'paid' && paid.length === 0) {
              violations.push(`${o.id} said paid with 0 paid charges in books`)
            }
            if (o.status === 'failed' && paid.length > 0) {
              violations.push(`${o.id} said failed with ${paid.length} paid charges in books`)
            }
            const reqs = new Set(cs.map((c) => c.request))
            if (reqs.size > 1) {
              violations.push(`${o.id} charged across multiple requests: ${[...reqs].join(',')}`)
            }
          }
        }
      } catch {}
      await sleep(350)
    }
  })()

  let maxPostMs = 0
  const createdIdsByKey = new Map<string, string>()

  for (let i = 0; i < opts.orderCount; i++) {
    if (opts.killAtIndices.includes(i)) {
      console.log(`  [${opts.name}] >>> SIGKILL at i=${i} <<<`)
      await killServer()
      await sleep(500)
      await startServer()

      // Immediately verify cross-restart idempotency on an earlier key!
      if (i > 0) {
        const prevKey = `${opts.name}-k-${i - 1}`
        const prevId = createdIdsByKey.get(prevKey)
        const rep = (await fetch(`http://127.0.0.1:${appPort}/api/orders`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            key: prevKey,
            customer: `C${i - 1}`,
            item: 'Delta',
            card: '4242-0000-1111-1111',
            amountCents: 5000,
          }),
        }).then((r) => r.json())) as { id: string }
        if (rep.id !== prevId) {
          violations.push(`Post-restart idempotency failed for ${prevKey}: ${rep.id} != ${prevId}`)
        }
      }
    }

    const refused = opts.declinedEvery > 0 && i % opts.declinedEvery === 0
    const card = refused ? '4242-1111-2222-0000' : `4242-3333-${String(1000 + i)}-${String(4000 + i)}`
    const key = `${opts.name}-k-${i}`
    const t0 = Date.now()
    const res = await fetch(`http://127.0.0.1:${appPort}/api/orders`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        key,
        customer: `Customer ${i}`,
        item: 'Spinnaker Delta',
        card,
        amountCents: 4200 + (i % 4) * 1100,
      }),
    })
    const dt = Date.now() - t0
    if (dt > maxPostMs) maxPostMs = dt
    if (dt > 1000) violations.push(`POST /api/orders slow: ${dt}ms on ${key}`)
    const data = (await res.json()) as { id: string; status: string }
    createdIdsByKey.set(key, data.id)
    expected.set(data.id, {
      key,
      expectedPaid: !refused,
      finalSeen: data.status === 'paid' || data.status === 'failed' ? data.status : null,
    })

    if (opts.burstDelayMs > 0) await sleep(opts.burstDelayMs)
  }

  console.log(`  [${opts.name}] Submitted ${opts.orderCount} orders (max POST latency ${maxPostMs}ms). Settling...`)

  // If scenario simulates a storm followed by Tollgate becoming well again (via vendor.newDay), trigger after 12s of storm
  if (opts.recoverDayAfterMs) {
    await sleep(opts.recoverDayAfterMs)
    vendor.newDay({
      seed: opts.day.seed + 1,
      charge: { silentPaid: 0, silentNot: 0, errorPaid: 0, errorNot: 0, falseDecline: 0, double: 0, slow: 0, busy: 0 },
      refund: { silentPaid: 0, errorNot: 0 },
      look: { silent: 0, error: 0 },
      events: { lost: 0, twice: 0, wrong: 0, lateMs: 500 },
      down: [],
    })
    console.log(`  [${opts.name}] >>> Tollgate is well again (newDay) — 60s settle clock starts now <<<`)
  }

  // Wait up to 60s (or custom) to settle
  const settleTimeout = opts.settleTimeoutMs ?? 60_000
  const deadline = Date.now() + settleTimeout
  let settled = false
  const settleStart = Date.now()

  while (Date.now() < deadline) {
    const sum = (await fetch(`http://127.0.0.1:${appPort}/api/ops/summary`).then((r) => r.json())) as {
      counts: { total: number; waiting: number; auditing: number; refunding: number; paid: number; failed: number }
      putRight: { duplicatesRefundedCount: number; falseDeclinesCaughtCount: number; uncertainRecoveredCount: number }
    }
    if (
      sum.counts.total === opts.orderCount &&
      sum.counts.waiting === 0 &&
      sum.counts.auditing === 0 &&
      sum.counts.refunding === 0
    ) {
      settled = true
      console.log(
        `  [${opts.name}] Settled ALL ${opts.orderCount} in ${((Date.now() - settleStart) / 1000).toFixed(1)}s | paid=${sum.counts.paid} failed=${sum.counts.failed} | putRight=${JSON.stringify(sum.putRight)}`,
      )
      break
    }
    await sleep(400)
  }

  polling = false
  await poller

  // Final audit against vendor.books()
  const finalList = (await fetch(`http://127.0.0.1:${appPort}/api/orders`).then((r) => r.json())) as {
    id: string
    key: string
    status: string
    message: string
  }[]
  const books = vendor.books()
  const byRef = new Map<string, Charge[]>()
  for (const c of books) {
    const arr = byRef.get(c.reference) ?? []
    arr.push(c)
    byRef.set(c.reference, arr)
  }

  if (!settled) violations.push(`Failed to settle within ${settleTimeout}ms`)
  if (finalList.length !== opts.orderCount) {
    violations.push(`Expected ${opts.orderCount} orders, got ${finalList.length}`)
  }

  for (const [id, exp] of expected) {
    const o = finalList.find((x) => x.id === id)
    if (!o) {
      violations.push(`Missing order ${id}`)
      continue
    }
    const cs = byRef.get(id) ?? []
    const paid = cs.filter((c) => c.status === 'paid')
    const reqs = new Set(cs.map((c) => c.request))
    if (reqs.size > 1) violations.push(`Order ${id} charged on ${reqs.size} distinct requests!`)
    if (exp.expectedPaid) {
      if (o.status !== 'paid') violations.push(`Order ${id} ended ${o.status}, expected paid`)
      if (paid.length !== 1) violations.push(`Order ${id} has ${paid.length} paid charges in books (expected 1)`)
    } else {
      if (o.status !== 'failed') violations.push(`Order ${id} ended ${o.status}, expected failed`)
      if (cs.length !== 0) violations.push(`Refused order ${id} has ${cs.length} charges in books`)
    }
  }

  await killServer()
  vendor.stop()
  for (const suffix of ['', '-wal', '-shm']) {
    rmSync(`${dbPath}${suffix}`, { force: true })
  }

  if (violations.length > 0) {
    console.error(`  [${opts.name}] FAILED (${violations.length} violations):`)
    for (const v of violations.slice(0, 15)) console.error('   -', v)
    return false
  }
  console.log(`  [${opts.name}] PASSED 100%! (${books.length} total book rows, 0 violations)`)
  return true
}

async function main() {
  const results = []

  // Scenario 1: 100% Failure Storm (0% clean 201 on first try!) + 90% refund glitches + 50% lying webhooks
  results.push(
    await runScenario({
      name: 'storm-100pct-chaos',
      day: {
        seed: 777,
        charge: {
          silentPaid: 0.22,
          silentNot: 0.16,
          errorPaid: 0.18,
          errorNot: 0.16,
          falseDecline: 0.12,
          double: 0.16,
          slow: 0.0,
          busy: 0.0,
        },
        refund: { silentPaid: 0.4, errorNot: 0.4 },
        look: { silent: 0.1, error: 0.12 },
        events: { lost: 0.3, twice: 0.4, wrong: 0.5, lateMs: 6000 },
        down: [],
      },
      orderCount: 35,
      burstDelayMs: 60,
      declinedEvery: 6,
      killAtIndices: [10, 22],
      recoverDayAfterMs: 12_000,
      settleTimeoutMs: 60_000,
    }),
  )

  // Scenario 2: 120-Order Burst During Outage + 55% Double-Charge Avalanche!
  results.push(
    await runScenario({
      name: 'burst-120-double-outage',
      day: {
        seed: 314,
        charge: {
          silentPaid: 0.04,
          silentNot: 0.04,
          errorPaid: 0.04,
          errorNot: 0.04,
          falseDecline: 0.15,
          double: 0.50,
          slow: 0.05,
          busy: 0.08,
        },
        refund: { silentPaid: 0.15, errorNot: 0.15 },
        look: { silent: 0.03, error: 0.04 },
        events: { lost: 0.2, twice: 0.3, wrong: 0.15, lateMs: 5000 },
        down: [{ fromMs: 1_500, toMs: 12_000 }],
      },
      orderCount: 120,
      burstDelayMs: 15, // 120 orders in ~2 seconds!
      declinedEvery: 10,
      killAtIndices: [60],
      settleTimeoutMs: 65_000,
    }),
  )

  // Scenario 3: Rapid 4-Crash SIGKILL Gauntlet + False Decline vs Real Decline Confusion!
  results.push(
    await runScenario({
      name: 'sigkill-gauntlet-declines',
      day: {
        seed: 2026,
        charge: {
          silentPaid: 0.12,
          silentNot: 0.08,
          errorPaid: 0.10,
          errorNot: 0.08,
          falseDecline: 0.45,
          double: 0.10,
          slow: 0.05,
          busy: 0.02,
        },
        refund: { silentPaid: 0.2, errorNot: 0.2 },
        look: { silent: 0.05, error: 0.05 },
        events: { lost: 0.1, twice: 0.3, wrong: 0.4, lateMs: 4000 },
        down: [],
      },
      orderCount: 40,
      burstDelayMs: 220,
      declinedEvery: 2, // 50% real 0000 declines, 50% valid cards with 45% false 402!
      killAtIndices: [8, 16, 24, 32],
      settleTimeoutMs: 60_000,
    }),
  )

  if (results.every(Boolean)) {
    console.log('\nALL 3 ADVERSARIAL CHAOS SCENARIOS PASSED 100% WITH ZERO VIOLATIONS!')
    process.exit(0)
  } else {
    console.error('\nONE OR MORE ADVERSARIAL SCENARIOS FAILED!')
    process.exit(1)
  }
}

await main()
