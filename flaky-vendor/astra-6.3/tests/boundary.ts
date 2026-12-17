import { Engine } from "../src/engine"
import assert from "node:assert/strict"

// Adversarial test double for the documented bounds. A second charge
// can be late independently of the first, unlike the supplied simulator.
type Attempt = { card: string; start: number; amountCents: number; refunded: boolean }
const attempts = new Map<string, Attempt[]>()
const late = 5920,
  lag = 1950
const vendor = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  async fetch(r) {
    const url = new URL(r.url)
    if (r.method === "POST" && url.pathname === "/charges") {
      const { card, reference, amountCents } = (await r.json()) as any
      const history = attempts.get(reference) || []
      history.push({ card, start: Date.now(), amountCents, refunded: false })
      attempts.set(reference, history)
      if (card === "retry" && history.length === 1)
        return Response.json({ error: "server error" }, { status: 500 })
      if (card === "decline" || card === "false")
        return Response.json({ status: "declined" }, { status: 402 })
      return Response.json({ id: "first", status: "paid", reference, amountCents }, { status: 201 })
    }
    if (r.method === "POST") {
      assert.equal(url.pathname, "/charges/extra/refund")
      const target = [...attempts.values()].find((a) => a[0].card === "twice")![0]
      target.refunded = true
      return Response.json({ error: "lost refund answer" }, { status: 500 })
    }
    const reference = url.searchParams.get("reference")!
    const history = attempts.get(reference)
    if (!history) return Response.json([])
    const { card, start, amountCents, refunded } = history.at(-1)!
    const visible = Date.now() - start - lag
    const first = { reference, id: "first", status: "paid", amountCents }
    if (
      card === "decline" ||
      visible < 0 ||
      (card === "retry" && history.length === 1) ||
      (card === "false" && visible < late)
    )
      return Response.json([])
    if (card === "twice" && visible >= late)
      return Response.json([first, { ...first, id: "extra", status: refunded ? "refunded" : "paid" }])
    return Response.json([first])
  },
})
const service = new Engine(":memory:", vendor.url.origin)
service.start()
try {
  for (const card of ["decline", "false", "retry", "twice"]) {
    const { id } = await service.accept({
      customer: "Check",
      key: card,
      item: "Kite",
      card,
      amountCents: 4800,
    })
    await service.event({ event: "charge.paid", reference: id, id: "fake" })
    await service.event({ event: "charge.declined", reference: id, id: "" })
  }
  const t = Date.now()
  while (Date.now() - t < 24000) {
    await Bun.sleep(40)
    for (const o of service.list()) {
      const history = attempts.get(o.id)
      if (!history) continue
      assert(history.length <= (o.key === "retry" ? 2 : 1))
      if (history.length === 2) assert(history[1].start - history[0].start >= 8000)
      if (o.status === "working") continue
      assert(Date.now() - history[0].start >= 8000)
      assert.equal(o.status, o.key === "decline" ? "failed" : "paid")
      if (o.key === "twice") assert(history[0].refunded)
    }
    if (service.list().every((o) => o.status !== "working")) break
  }
  assert(service.list().every((o) => o.status !== "working"))
  console.log(
    "Verified a real refusal, a late false decline, a safe retry and a delayed duplicate with a lost refund response.",
  )
} finally {
  service.stop()
  vendor.stop(true)
}
