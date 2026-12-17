// bun tests/blackout.ts after ./build. Uses a disposable port and a separate
// unmodified Tollgate. The test harness alone sees books().
import { startVendor, type Day } from "../vendor/vendor"
import assert from "node:assert/strict"
import { unlinkSync, existsSync } from "node:fs"
import base from "../vendor/day.json"
const port = 30000 + Math.floor(20000 * Math.random())
const url = "http://127.0.0.1:" + port
const db = ".data/remote-" + port + ".sqlite"
assert(!existsSync(db))
const rough: Day = {
  seed: 85,
  charge: { ...base.charge, double: 0.22, slow: 0.11, busy: 0.03, silentPaid: 0.15, falseDecline: 0.13 },
  look: { silent: 0.12, error: 0.19 },
  refund: { silentPaid: 0.52, errorNot: 0.38 },
  events: { lost: 0.1, lateMs: 6000, twice: 0.85, wrong: 0.68 },
  down: [{ fromMs: 3900, toMs: 11500 }],
}
const clean: Day = {
  ...rough,
  charge: Object.fromEntries(Object.keys(rough.charge).map((k) => [k, 0])) as any,
  refund: { errorNot: 0, silentPaid: 0 },
  down: [],
  look: { silent: 0, error: 0 },
}
const vendor = startVendor({ day: rough, port: port + 1, hook: url + "/vendor/events" })
const sleep = Bun.sleep
let proc: Bun.Subprocess
async function boot() {
  proc = Bun.spawn(["./run", "--port", String(port), "--vendor", "http://127.0.0.1:" + (port + 1)], {
    stdout: "ignore",
    stderr: "inherit",
  })
  for (let i = 0; i < 200; i++) {
    try {
      if ((await fetch(url + "/api/orders")).ok) return
    } catch {}
    await sleep(20)
  }
  throw Error("Did not start")
}
async function cut() {
  proc.kill(9)
  await proc.exited
}
const accepted = new Map<string, string>(),
  finals = new Map<string, string>()
let worst = 0
async function submit(i: number) {
  const key = String(i)
  const start = Date.now()
  const card = i % 7 === 0 ? "45550000" : "445" + (4000 + i)
  const order = { customer: "Test " + key, item: "Delta", key, card, amountCents: 4500 + i }
  const r: any = await (
    await fetch(url + "/api/orders", { method: "POST", body: JSON.stringify(order) })
  ).json()
  worst = Math.max(worst, Date.now() - start)
  assert(r.id)
  if (accepted.has(key)) assert.equal(r.id, accepted.get(key))
  accepted.set(key, r.id)
}
async function inspect() {
  const orders: any = await (await fetch(url + "/api/orders")).json()
  assert.equal(orders.length, accepted.size)
  const books = vendor.books()
  for (const o of orders) {
    assert.equal(o.id, accepted.get(o.key))
    if (finals.has(o.key)) assert.equal(o.status, finals.get(o.key))
    const charges = books.filter((c) => c.reference === o.id)
    assert(new Set(charges.map((c) => c.request)).size <= 1, "Two different requests charged")
    if (o.status === "working") continue
    finals.set(o.key, o.status)
    if (+o.key % 7 === 0) {
      assert.equal(o.status, "failed")
      assert.equal(charges.length, 0)
    } else {
      assert.equal(o.status, "paid")
      assert.equal(charges.filter((c) => c.status === "paid").length, 1)
    }
  }
}
try {
  await boot()
  for (let i = 0; i < 8; i++) {
    await Promise.all(Array.from({ length: 40 }, (_, n) => submit(i * 25 + (n % 25))))
    await inspect()
    await sleep(780)
    if ([0, 3, 6].includes(i)) {
      await cut()
      await boot()
      await inspect()
    }
  }
  console.log("After three crashes", finals.size, "settled of", accepted.size, "worst intake", worst, "ms")
  await Promise.all([...accepted.keys()].map((k) => submit(+k)))
  const start = Date.now()
  let sunny = false
  while (Date.now() - start < 65000) {
    await inspect()
    if (finals.size === accepted.size) break
    if (Date.now() - start > 9500 && !sunny) {
      vendor.newDay(clean)
      sunny = true
      console.log("Restored clean service", finals.size, "settled")
    }
    await sleep(140)
  }
  console.log(
    "Settled",
    finals.size,
    "refunds",
    vendor.books().filter((c) => c.status === "refunded").length,
    "elapsed",
    Date.now() - start,
  )
  assert.equal(finals.size, accepted.size)
  assert(worst < 1000)
} finally {
  await cut()
  vendor.stop()
  for (const f of [db, db + "-wal", db + "-shm", ".data/" + port + ".lock"]) if (existsSync(f)) unlinkSync(f)
}
process.exit()
