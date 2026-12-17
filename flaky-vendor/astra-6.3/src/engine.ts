import { Database } from "bun:sqlite"
import type { Input, Order, Internal, Entry, Sample, Desk } from "./model"
import { money } from "./model"

// Neither silence nor an explicit error is proof of absence. Only a
// successful list *started* past this boundary can release a reference.
const HORIZON = 6000 + 2000 + 250
const now = Date.now
const json = JSON.stringify
const publicOrder = ({ card, ...order }: Internal): Order => order
const row = (r: any): Internal => JSON.parse(r.payload)
const receipt = (o: Order) => ({ id: o.id, key: o.key, status: o.status, message: o.message })

function message(o: Order) {
  if (o.status === "failed")
    return "Your card was declined and no money was taken. You can place a new order with another card."
  if (o.extras.length)
    return "We found an extra payment and are returning it automatically. Your order is safe, no action needed."
  if (o.status === "paid")
    return o.returned.length
      ? "Your kite is paid for. We refunded the extra payment, and your bank may take a few days to show it."
      : "Your payment is confirmed. We’ll get your kite ready, and you don’t need to do anything else."
  if (o.keeper)
    return "We found your payment and are checking for extra charges before confirming. There’s nothing you need to do."
  if (o.stage === "queued")
    return o.tries
      ? "We found no payment. We’ll try again automatically when we can. You don’t need to order again."
      : "Your order is saved. We haven’t requested payment yet and will do so automatically. No need to order again."
  return "Your order is saved. We don’t know yet if payment went through, so we’ll check automatically. Please don’t order again."
}

export class Engine {
  db: Database
  vendor: string
  samples: Sample[] = []
  private outage = 0
  private lastOutage = 0
  private lastGood = 0
  private since = now()
  private active = 0
  private probeAt = 0
  private probing = false
  private timer: any
  private pending: (() => void)[] = []
  private dispatchAfterCommit: (() => void)[] = []
  private nextBatch = 0
  private closed = false
  private generation = 0

  constructor(path: string, vendor: string) {
    this.vendor = vendor
    const db = (this.db = new Database(path, { create: true, strict: true }))
    db.exec(`
      PRAGMA journal_mode=WAL;
      PRAGMA synchronous=FULL;
      PRAGMA busy_timeout=2000;
      CREATE TABLE IF NOT EXISTS monitor(id INTEGER PRIMARY KEY, outage INTEGER, lastOutage INTEGER);
      CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY, token TEXT UNIQUE, due INTEGER, payload TEXT);
      CREATE INDEX IF NOT EXISTS work ON orders(due);
      CREATE TABLE IF NOT EXISTS history(seq INTEGER PRIMARY KEY, id TEXT, time INTEGER, kind TEXT, title TEXT, detail TEXT, raw TEXT, visible INTEGER);
      CREATE INDEX IF NOT EXISTS timeline ON history(id,seq);
      CREATE INDEX IF NOT EXISTS activity ON history(visible,seq);
    `)
    const state = db.query("SELECT * FROM monitor WHERE id=1").get() as any
    if (state) {
      this.outage = state.outage
      this.lastOutage = state.lastOutage
    }
    db.transaction(() => {
      for (const r of db.query("SELECT payload FROM orders WHERE due IS NULL").all()) {
        const o = row(r)
        if (!o.flight) continue
        const op = o.flight
        if (op === "charge") {
          o.interrupted = true
          o.safe = now() + HORIZON
          o.lastReply = "Interrupted request"
        }
        o.flight = null
        o.next = now()
        this.log(
          o,
          "warning",
          "Resumed after restart",
          `No recorded answer to the ${op === "look" ? "ledger check" : op}. ${op === "charge" ? "Wait a fresh safety window before trusting an empty list." : "Resume the same step safely."}`,
        )
        this.save(o)
      }
    })()
  }

  start() {
    this.timer = setInterval(() => this.tick(), 15)
    this.tick()
  }
  stop() {
    this.closed = true
    clearInterval(this.timer)
    this.db.close()
  }
  private log(o: Internal, kind: string, title: string, detail: string, raw?: any, visible = true) {
    this.db
      .query("INSERT INTO history(id,time,kind,title,detail,raw,visible) VALUES(?,?,?,?,?,?,?)")
      .run(o.id, now(), kind, title, detail, raw == null ? null : json(raw), Number(visible))
  }
  private save(o: Internal) {
    o.updated = now()
    o.message = message(o)
    this.db
      .query("UPDATE orders SET payload=?,due=? WHERE id=?")
      .run(json(o), o.flight || o.stage === "done" ? null : o.next, o.id)
  }
  private load(id: string) {
    const r = this.db.query("SELECT payload FROM orders WHERE id=?").get(id)
    return r ? row(r) : null
  }
  // Group commit intake, answers, webhooks and new intents. SQLite keeps
  // FULL sync even under a surge. No caller or network side effect is
  // released until the outer COMMIT has returned.
  private write<T>(fn: () => T): Promise<T> {
    return new Promise((resolve) =>
      this.pending.push(() => {
        const result = fn()
        this.dispatchAfterCommit.push(() => resolve(result))
      }),
    )
  }
  accept(input: Input) {
    return this.write(() => this.insert(input))
  }
  private insert(input: Input) {
    return this.db.transaction(() => {
      const existing = this.db.query("SELECT payload FROM orders WHERE token=?").get(input.key)
      if (existing) {
        const o = row(existing)
        this.log(
          o,
          "info",
          "Same order requested again",
          "The saved order was returned. No new payment was scheduled.",
          undefined,
          false,
        )
        return receipt(o)
      }
      const t = now()
      let id: string
      do id = "PW-" + crypto.randomUUID().slice(0, 8).toUpperCase()
      while (this.load(id))
      const o: Internal = {
        ...input,
        id,
        created: t,
        updated: t,
        settled: 0,
        last4: input.card.slice(-4),
        status: "working",
        stage: "queued",
        message: "",
        tries: 0,
        reads: 0,
        misses: 0,
        refunds: 0,
        next: t,
        started: 0,
        safe: 0,
        code: null,
        decline: false,
        interrupted: false,
        keeper: "",
        extras: [],
        returned: [],
        issue: "",
        flight: null,
        lastReply: "",
        fixed: "",
      }
      this.db.query("INSERT INTO orders(id,token) VALUES(?,?)").run(id, input.key)
      this.log(
        o,
        "new",
        "Order received",
        `${o.item} · ${money(o.amountCents)} · card ending ${o.last4}. ${this.outage ? "Tollgate is unavailable. Queued safely." : "Saved before requesting payment."}`,
      )
      this.save(o)
      return receipt(o)
    })()
  }
  event(e: any) {
    return this.write(() => this.hint(e))
  }
  private hint(e: any) {
    if (this.closed || typeof e?.reference !== "string" || typeof e.event !== "string") return
    this.db.transaction(() => {
      const o = this.load(e.reference)
      if (!o) return
      const hint = !o.flight && o.stage === "verify" && o.reads < 2 && o.next > now() + 500 && o.code !== 201
      this.log(
        o,
        "event",
        "Event · " + e.event,
        hint
          ? "Unverified. Brought the ledger check forward."
          : "Recorded only. Events can be wrong or repeated.",
        { event: e.event, reference: o.id, id: e.id },
        false,
      )
      if (hint) {
        o.next = now() + 350
        this.save(o)
      }
    })()
  }
  private all() {
    return this.db.query("SELECT payload FROM orders ORDER BY rowid DESC").all().map(row)
  }
  list() {
    return this.all().map(receipt)
  }
  one(id: string) {
    const o = this.load(id)
    return o && receipt(o)
  }
  detail(id: string) {
    const o = this.load(id)
    return (
      o && {
        order: publicOrder(o),
        timeline: this.db
          .query("SELECT seq,id,time,kind,title,detail,raw FROM history WHERE id=? ORDER BY seq")
          .all(id),
      }
    )
  }
  desk(): Desk {
    const t = now()
    const recent = this.samples.filter((s) => s.time > t - 6500)
    const errors = recent.filter((s) => s.code === 0 || s.code >= 429 || s.ms > 1000)
    const health = this.outage
      ? "offline"
      : !this.lastGood
        ? "checking"
        : this.lastOutage && t - this.lastOutage < 5500
          ? "recovering"
          : errors.length >= 2 && errors.length >= recent.length * 0.12
            ? "unsteady"
            : "online"
    return {
      now: t,
      orders: this.all().map(publicOrder),
      health,
      since: this.since,
      outage: this.outage,
      lastOutage: this.lastOutage,
      samples: this.samples,
      feed: this.db
        .query(
          "SELECT seq,id,time,kind,title,detail FROM history WHERE visible=1 ORDER BY seq DESC LIMIT 100",
        )
        .all() as Entry[],
    }
  }

  private recordOutage(start: number, end: number, reason: string) {
    // Capture the pause and the restart even if no call was in flight.
    void this.write(() => {
      this.db.query("INSERT OR REPLACE INTO monitor VALUES(1,?,?)").run(start, end)
      for (const r of this.db
        .query(
          "SELECT payload FROM orders WHERE due IS NOT NULL OR json_extract(payload,'$.flight') IS NOT NULL",
        )
        .all()) {
        const o = row(r)
        if (start)
          this.log(
            o,
            "warning",
            "Tollgate offline",
            reason + ". New requests paused. Keep checking the connection.",
            undefined,
            false,
          )
        else
          this.log(
            o,
            "info",
            "Tollgate back online",
            "The health check succeeded. Resume automatic processing.",
            undefined,
            false,
          )
      }
    })
  }
  private tick() {
    const t = now()
    if (!this.probing && t >= this.probeAt) {
      this.probing = true
      this.probeAt = t + 1000
      void this.request("", "probe", "/charges?reference=_pinwheel_probe", undefined, 1400).finally(
        () => (this.probing = false),
      )
    }
    const run = t >= this.nextBatch && !this.outage && this.active < 72
    if (!this.pending.length && !run) return
    this.db.transaction(() => {
      for (const change of this.pending) change()
      this.pending = []
      if (run) {
        this.nextBatch = t + 45
        const due = this.db
          .query("SELECT id FROM orders WHERE due<=? ORDER BY due,rowid LIMIT ?")
          .all(t, Math.min(18, 72 - this.active)) as { id: string }[]
        for (const { id } of due) this.dispatch(id)
      }
    })()
    const after = this.dispatchAfterCommit
    this.dispatchAfterCommit = []
    for (const fn of after) fn()
  }
  private dispatch(id: string) {
    const o = this.load(id)!
    let path = "/charges",
      body: any,
      timeout = 1450
    const op = o.stage === "queued" ? "charge" : o.stage === "return" ? "refund" : "look"
    this.db.transaction(() => {
      o.flight = op
      if (op === "charge") {
        o.stage = "verify"
        o.tries++
        o.reads = 0
        o.misses = 0
        o.started = now()
        o.safe = o.started + HORIZON
        o.code = null
        o.decline = false
        o.lastReply = ""
        body = { reference: id, amountCents: o.amountCents, card: o.card }
        timeout = 2150
        this.log(
          o,
          "send",
          `Charge requested · attempt ${o.tries}`,
          `POST /charges · ${money(o.amountCents)}. Treat as potentially taken until checked.`,
          { ...body, card: "•••• " + o.last4 },
          false,
        )
      } else if (op === "refund") {
        path += "/" + encodeURIComponent(o.extras[0]) + "/refund"
        body = {}
        o.refunds++
        this.log(
          o,
          "send",
          "Refund requested",
          `POST ${path} · return ${money(o.amountCents)}. Keep ${o.keeper}.`,
          undefined,
          false,
        )
      } else {
        path += "?reference=" + id
        o.reads++
        this.log(o, "send", "Ledger check " + o.reads, "GET " + path, undefined, false)
      }
      this.save(o)
    })()
    // The in-flight marker is durable *before* any non-idempotent I/O.
    this.active++
    this.dispatchAfterCommit.push(
      () => void this.request(id, op, path, body, timeout).finally(() => this.active--),
    )
  }
  private async request(id: string, op: string, path: string, body: any, timeout: number) {
    const generation = this.generation
    const opts: RequestInit = {
      method: body ? "POST" : "GET",
      headers: { "content-type": "application/json" },
      body: body ? json(body) : undefined,
      signal: AbortSignal.timeout(timeout),
      redirect: "error",
      keepalive: false,
    }
    let code = 0,
      result: any,
      why = ""
    const start = now()
    try {
      const response = await fetch(this.vendor + path, opts)
      result = await response.json()
      code = response.status
    } catch {
      why = opts.signal?.aborted ? "Timed out" : "Connection lost"
    }
    if (this.closed) return
    const time = now()
    const ms = time - start
    this.samples.push({ time, start, id, op, code, ms })
    if (this.samples[0].time < time - 63000) this.samples = this.samples.filter((s) => s.time >= time - 63000)
    const good = code === 200 || code === 201 || code === 402
    if (good) {
      this.lastGood = time
      if (this.outage && generation === this.generation && op === "probe") {
        this.lastOutage = time
        this.outage = 0
        this.recordOutage(0, time, "")
        this.generation++
      }
    } else if (
      !this.outage &&
      generation === this.generation &&
      (code === 503 ||
        (!code && !why.startsWith("Timed")) ||
        (op === "probe" && time - (this.lastGood || this.since) > 3000))
    ) {
      this.outage = time
      this.recordOutage(time, this.lastOutage, code ? "HTTP " + code : why)
      this.generation++
    }
    if (!id) return
    await this.write(() => {
      const o = this.load(id)!
      o.flight = null
      const reply = code ? "HTTP " + code : why
      const label = (op === "look" ? "Ledger" : op === "charge" ? "Charge" : "Refund") + " · " + reply
      const note = (msg: string, alert = false) =>
        this.log(o, alert ? "warning" : "reply", label, `${ms} ms · ${msg}`, result, alert)
      if (op === "charge") {
        o.safe = start + HORIZON
        o.started = start
        o.code = code
        o.decline = code === 402 && result?.status === "declined"
        o.lastReply = reply
        o.next = time + (code === 201 ? 2050 : code ? 1150 : 100)
        note(
          code === 201
            ? "Reported paid. Check the ledger for extra charges."
            : o.decline
              ? "Reported declined. Check for a hidden payment before deciding."
              : "Payment uncertain. Check the ledger before any retry.",
          code !== 201,
        )
      } else if (op === "refund") {
        const target = o.extras[0]
        if (code === 200 && result?.id === target && result.status === "refunded") {
          note("Return confirmed by Tollgate.")
          this.returned(o, target)
          this.settle(o)
        } else {
          note("No confirmation. Retry safely using the same charge ID.", true)
          // If a refund reply was lost, also allow a ledger observation
          // to finish the return (even if every refund reply gets lost).
          o.stage = o.status === "paid" ? "audit" : "verify"
          o.next = time + Math.min(2400, 400 * o.refunds)
        }
      } else if (
        code === 200 &&
        Array.isArray(result) &&
        result.every(
          (c) =>
            c &&
            c.reference === id &&
            c.amountCents === o.amountCents &&
            typeof c.id === "string" &&
            c.id &&
            ["paid", "refunded"].includes(c.status),
        )
      ) {
        o.misses = 0
        note(
          result.length
            ? `${result.length} charge${result.length === 1 ? "" : "s"} found for ${id}.`
            : "No charges visible.",
        )
        this.observe(o, result, start)
      } else {
        note("Couldn’t verify the ledger. Keep the order and check again.", true)
        o.next = time + Math.min(2300, 250 * 2 ** Math.min(++o.misses, 4))
        if (o.extras.length) o.stage = "return"
      }
      this.save(o)
    })
  }
  private returned(o: Internal, id: string) {
    if (o.returned.includes(id)) return
    o.returned.push(id)
    o.extras = o.extras.filter((x) => x !== id)
    this.log(o, "refund", "Extra charge refunded", money(o.amountCents) + " returned on " + id + ".")
  }
  private observe(o: Internal, charges: any[], start: number) {
    const definitive = start >= o.safe
    for (const c of charges) if (c.status === "refunded") this.returned(o, c.id)
    const paid = charges.filter((c) => c.status === "paid" && !o.returned.includes(c.id))
    if (paid.length) {
      if (!o.keeper) {
        o.keeper = paid[0].id
        if (o.decline) o.fixed = "False decline"
        else if (o.interrupted || o.code !== 201) o.fixed = "Payment recovered"
        else if (o.tries > 1) o.fixed = "Safe retry"
        this.log(
          o,
          o.fixed ? "fix" : "check",
          o.fixed || "Payment located",
          `Keep ${o.keeper} · ${money(o.amountCents)}. No further charges permitted.`,
          undefined,
          Boolean(o.fixed),
        )
      }
      for (const c of paid)
        if (c.id !== o.keeper && !o.extras.includes(c.id)) {
          o.extras.push(c.id)
          this.log(o, "warning", "Duplicate charge found", `Return ${c.id} automatically. Keep ${o.keeper}.`)
        }
      if (paid.some((c) => c.id === o.keeper)) {
        o.issue = ""
        // A lone early entry proves money moved, but does not exclude
        // another charge still settling. The supplied simulator normally
        // creates both together. Do not depend on that coincidence.
        if (!definitive && !o.returned.length && !o.extras.length) {
          o.next = Math.min(o.safe, now() + 3100)
          this.log(
            o,
            "info",
            "Checking for a late duplicate",
            "Payment found. Verify the final count after the safety window.",
            undefined,
            false,
          )
        } else this.settle(o, definitive)
        return
      }
    }
    if (o.keeper || charges.length || o.returned.length || (definitive && o.code === 201)) {
      o.issue = "Ledger contradicts an earlier payment. Ask Tollgate to trace the charge."
      this.log(o, "warning", "Inconsistent ledger", "Payment attempts blocked. Will keep checking.")
      o.next = now() + 5000
    } else if (!definitive) {
      o.next = Math.min(o.safe, now() + (o.reads === 1 ? 1550 : 2900))
      this.log(
        o,
        "info",
        "Too early to decide",
        "A late charge could still appear. Check again without charging.",
        undefined,
        false,
      )
    } else if (o.decline) {
      o.status = "failed"
      o.stage = "done"
      o.settled = now()
      o.card = ""
      this.log(
        o,
        "decline",
        "Card declined",
        "Refusal confirmed by an empty ledger after the full safety window. Nothing taken.",
      )
    } else {
      this.log(
        o,
        "retry",
        "Safe to retry",
        "The full safety window has passed and the ledger is empty. Schedule one new attempt.",
      )
      o.stage = "queued"
      o.next = now()
    }
  }
  private settle(o: Internal, definitive = false) {
    if (o.extras.length) {
      o.stage = "return"
      o.next = now()
      return
    }
    if (o.status === "working") {
      o.status = "paid"
      o.settled = now()
      o.card = ""
      this.log(
        o,
        "paid",
        "Payment confirmed",
        `${money(o.amountCents)} confirmed on ${o.keeper}. Ready to fulfil.`,
      )
    }
    o.stage = definitive ? "done" : "audit"
    o.next = Math.max(o.safe, now())
    if (definitive)
      this.log(
        o,
        "check",
        "Final check complete",
        "One payment retained. No more work needed.",
        undefined,
        false,
      )
  }
}
