import { rmSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { type Charge, type Day, startVendor } from '../vendor/vendor'

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

function findFreePort(): number {
  const probe = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: () => new Response('') })
  const port = probe.port!
  void probe.stop(true)
  return port
}

async function waitForHealth(port: number, timeoutMs = 8000): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/healthz`, { signal: AbortSignal.timeout(500) })
      if (res.ok) return
    } catch {
      // retry
    }
    await sleep(100)
  }
  throw new Error(`Service on port ${port} failed to become healthy within ${timeoutMs}ms`)
}

interface OrderRecord {
  id: string
  key: string
  card: string
  amountCents: number
  expectedPaid: boolean
  seenFinalStatus: 'paid' | 'failed' | null
}

async function runChaosTest() {
  const appPort = findFreePort()
  const vendorPort = findFreePort()
  const dbPath = `/tmp/pinwheel-torture-${Date.now()}.db`

  // Brutal unseen day: EVERY Tollgate nightmare dialed way up + outage!
  const nightmareDay: Day = {
    seed: 907,
    charge: {
      silentPaid: 0.12,
      silentNot: 0.12,
      errorPaid: 0.10,
      errorNot: 0.12,
      falseDecline: 0.09,
      double: 0.12,
      slow: 0.15,
      busy: 0.10,
    },
    refund: {
      silentPaid: 0.25,
      errorNot: 0.25,
    },
    look: {
      silent: 0.08,
      error: 0.10,
    },
    events: {
      lost: 0.25,
      twice: 0.30,
      wrong: 0.20,
      lateMs: 6000,
    },
    down: [{ fromMs: 10_000, toMs: 20_000 }],
  }

  const vendor = startVendor({
    port: vendorPort,
    day: nightmareDay,
    hook: `http://127.0.0.1:${appPort}/vendor/events`,
  })

  let proc: ReturnType<typeof spawn> | null = null
  const startServer = async () => {
    proc = spawn('bun', ['src/server/main.ts', '--port', String(appPort), '--vendor', `http://127.0.0.1:${vendorPort}`, '--db', dbPath], {
      cwd: process.cwd(),
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    proc.stderr?.on('data', (chunk) => process.stderr.write(`[srv-err] ${chunk}`))
    await waitForHealth(appPort)
  }

  const killServer = async () => {
    if (!proc) return
    proc.kill('SIGKILL')
    await new Promise<void>((resolve) => proc!.once('exit', () => resolve()))
    proc = null
  }

  const violations: string[] = []
  const orders = new Map<string, OrderRecord>()
  let polling = true

  await startServer()
  console.log(`[torture] Started server on ${appPort} + nightmare vendor on ${vendorPort}`)

  // Continuous invariant checker: polls GET /api/orders every 400ms and checks against Tollgate's real books!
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

          for (const item of list) {
            if (!['working', 'paid', 'failed'].includes(item.status)) {
              violations.push(`Invalid status ${item.status} for ${item.id}`)
            }
            if (!item.message || typeof item.message !== 'string') {
              violations.push(`Missing message for ${item.id}`)
            }

            const rec = orders.get(item.id)
            if (!rec) continue

            // Irreversibility check
            if (rec.seenFinalStatus && item.status !== rec.seenFinalStatus) {
              violations.push(`STATUS FLIPPED for ${item.id}: was ${rec.seenFinalStatus}, became ${item.status}`)
            }
            if (item.status === 'paid' || item.status === 'failed') {
              rec.seenFinalStatus = item.status
            }

            // Live truth check against Tollgate books
            const charges = byRef.get(item.id) ?? []
            const paidCharges = charges.filter((c) => c.status === 'paid')

            if (item.status === 'paid' && paidCharges.length === 0) {
              violations.push(`Order ${item.id} reported PAID while Tollgate has 0 paid charges!`)
            }
            if (item.status === 'failed' && paidCharges.length > 0) {
              violations.push(`Order ${item.id} reported FAILED while Tollgate has ${paidCharges.length} paid charges!`)
            }

            // Check: NEVER asked for money twice when money was already taken!
            const distinctRequests = new Set(charges.map((c) => c.request))
            if (distinctRequests.size > 1) {
              violations.push(`Order ${item.id} has charges from MULTIPLE requests: ${[...distinctRequests].join(', ')}!`)
            }
          }
        }
      } catch {
        // Expected during SIGKILL restarts
      }
      await sleep(400)
    }
  })()

  // Submit 60 orders over 24 seconds (spanning before, during, and after outage) + duplicate keys + 2 SIGKILL crashes!
  const TOTAL_ORDERS = 60
  let maxPostLatency = 0

  for (let i = 0; i < TOTAL_ORDERS; i++) {
    // Trigger SIGKILL crashes mid-flight!
    if (i === 18) {
      console.log(`[torture] >>> SIGKILL #1 at order ${i} (mid-flight burst!) <<<`)
      await killServer()
      await sleep(800)
      await startServer()
      console.log(`[torture] >>> Restarted after SIGKILL #1 <<<`)
    }
    if (i === 38) {
      console.log(`[torture] >>> SIGKILL #2 at order ${i} (during/after outage!) <<<`)
      await killServer()
      await sleep(1200)
      await startServer()
      console.log(`[torture] >>> Restarted after SIGKILL #2 <<<`)
    }

    const isDeclined = i % 7 === 0
    const card = isDeclined ? `4242-0000-1111-0000` : `4242-5555-${String(1000 + i)}-${String(2000 + i)}`
    const key = `torture-key-${i}`
    const amountCents = 3400 + (i % 5) * 1500
    const payload = {
      key,
      customer: `Customer ${i}`,
      item: `Kite #${i}`,
      card,
      amountCents,
    }

    const t0 = Date.now()
    const res = await fetch(`http://127.0.0.1:${appPort}/api/orders`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const dt = Date.now() - t0
    if (dt > maxPostLatency) maxPostLatency = dt
    if (dt > 1000) {
      violations.push(`POST /api/orders took ${dt}ms (> 1000ms limit!) for key ${key}`)
    }
    const created = (await res.json()) as { id: string; status: string }
    orders.set(created.id, {
      id: created.id,
      key,
      card,
      amountCents,
      expectedPaid: !isDeclined,
      seenFinalStatus: created.status === 'paid' || created.status === 'failed' ? created.status : null,
    })

    // Every 5th order, fire 3 concurrent duplicate submits with the exact same key!
    if (i % 5 === 0) {
      const replays = await Promise.all(
        [1, 2, 3].map(() =>
          fetch(`http://127.0.0.1:${appPort}/api/orders`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(payload),
          }).then((r) => r.json() as Promise<{ id: string; status: string }>),
        ),
      )
      for (const rep of replays) {
        if (rep.id !== created.id) {
          violations.push(`Idempotency broken for ${key}: got ${rep.id} instead of ${created.id}`)
        }
      }
    }

    await sleep(360)
  }

  console.log(`[torture] All ${TOTAL_ORDERS} orders submitted (max POST latency: ${maxPostLatency}ms). Waiting for recovery & settle (up to 60s)...`)

  // Wait up to 60s for ALL orders to settle AND all audits/refunds to finish
  const settleDeadline = Date.now() + 60_000
  let settledAll = false
  let settleElapsedMs = 0
  const waitStart = Date.now()

  while (Date.now() < settleDeadline) {
    const res = await fetch(`http://127.0.0.1:${appPort}/api/ops/summary`)
    const summary = (await res.json()) as {
      counts: { total: number; waiting: number; auditing: number; refunding: number; paid: number; failed: number }
      putRight: { duplicatesRefundedCount: number; falseDeclinesCaughtCount: number; uncertainRecoveredCount: number }
    }
    if (
      summary.counts.total === TOTAL_ORDERS &&
      summary.counts.waiting === 0 &&
      summary.counts.auditing === 0 &&
      summary.counts.refunding === 0
    ) {
      settledAll = true
      settleElapsedMs = Date.now() - waitStart
      console.log(`[torture] ALL ${TOTAL_ORDERS} orders settled & audited in ${(settleElapsedMs / 1000).toFixed(1)}s!`)
      console.log(`[torture] Summary counts:`, summary.counts)
      console.log(`[torture] Put Right stats:`, summary.putRight)
      break
    }
    await sleep(500)
  }

  polling = false
  await poller

  // Final exhaustive reconciliation against Tollgate's REAL books()!
  const finalList = (await fetch(`http://127.0.0.1:${appPort}/api/orders`).then((r) => r.json())) as {
    id: string
    key: string
    status: string
    message: string
  }[]
  const finalBooks = vendor.books()
  const booksByRef = new Map<string, Charge[]>()
  for (const c of finalBooks) {
    const arr = booksByRef.get(c.reference) ?? []
    arr.push(c)
    booksByRef.set(c.reference, arr)
  }

  if (!settledAll) {
    violations.push('Not all orders settled & audited within 60 seconds!')
  }
  if (finalList.length !== TOTAL_ORDERS) {
    violations.push(`Expected ${TOTAL_ORDERS} orders in GET /api/orders, got ${finalList.length}`)
  }

  let totalDoubleChargesInBooks = 0
  let totalRefundedInBooks = 0

  for (const [id, rec] of orders) {
    const apiOrder = finalList.find((o) => o.id === id)
    if (!apiOrder) {
      violations.push(`Order ${id} MISSING from GET /api/orders!`)
      continue
    }
    const charges = booksByRef.get(id) ?? []
    const paid = charges.filter((c) => c.status === 'paid')
    const refunded = charges.filter((c) => c.status === 'refunded')
    if (charges.length > 1) totalDoubleChargesInBooks += 1
    totalRefundedInBooks += refunded.length

    const distinctRequests = new Set(charges.map((c) => c.request))
    if (distinctRequests.size > 1) {
      violations.push(`Order ${id} was charged across ${distinctRequests.size} different requests!`)
    }

    if (rec.expectedPaid) {
      if (apiOrder.status !== 'paid') {
        violations.push(`Order ${id} (valid card) ended as ${apiOrder.status}, expected paid`)
      }
      if (paid.length !== 1) {
        violations.push(`Order ${id} has ${paid.length} active paid charges in Tollgate books (expected 1)!`)
      }
    } else {
      if (apiOrder.status !== 'failed') {
        violations.push(`Order ${id} (0000 card) ended as ${apiOrder.status}, expected failed`)
      }
      if (paid.length !== 0 || charges.length !== 0) {
        violations.push(`Order ${id} (0000 card) has ${charges.length} charges in Tollgate books (expected 0)!`)
      }
    }
  }

  console.log(`[torture] Tollgate books audit: ${finalBooks.length} total charge rows, ${totalDoubleChargesInBooks} double-charged orders, ${totalRefundedInBooks} duplicates refunded.`)

  await killServer()
  vendor.stop()
  try {
    rmSync(dbPath, { force: true })
    rmSync(`${dbPath}-wal`, { force: true })
    rmSync(`${dbPath}-shm`, { force: true })
  } catch {
    // ignore
  }

  if (violations.length > 0) {
    console.error(`[torture] FAILED with ${violations.length} violations:`)
    for (const v of violations) console.error('  -', v)
    process.exit(1)
  } else {
    console.log(`[torture] PASSED 100%! ZERO violations across ${TOTAL_ORDERS} orders, 2 SIGKILL crashes, 10s outage, and brutal Tollgate chaos!`)
  }
}

await runChaosTest()
