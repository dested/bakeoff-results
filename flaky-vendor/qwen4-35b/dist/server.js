// @bun
// server/index.ts
import { readFileSync, existsSync as existsSync2 } from "fs";
import { join as join2 } from "path";

// server/db.ts
import { Database } from "bun:sqlite";
import { mkdirSync } from "fs";
import { dirname } from "path";
function openDb(path) {
  mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path);
  db.exec("PRAGMA journal_mode = WAL");
  db.exec("PRAGMA synchronous = FULL");
  db.exec("PRAGMA busy_timeout = 8000");
  db.exec(`
    CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      seq INTEGER NOT NULL,
      key TEXT NOT NULL UNIQUE,
      customer TEXT NOT NULL DEFAULT '',
      item TEXT NOT NULL DEFAULT '',
      card TEXT NOT NULL DEFAULT '',
      amount_cents INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'working',
      message TEXT NOT NULL DEFAULT '',
      phase TEXT NOT NULL DEFAULT 'idle',
      last_sent_at INTEGER,
      last_outcome TEXT,
      attempts INTEGER NOT NULL DEFAULT 0,
      next_action_at INTEGER,
  keep_charge_id TEXT,
  refunds TEXT NOT NULL DEFAULT '{}',
  last_charges TEXT NOT NULL DEFAULT '[]',
  duplicate_refunded INTEGER NOT NULL DEFAULT 0,
      false_decline_corrected INTEGER NOT NULL DEFAULT 0,
      resolved_at INTEGER,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status, next_action_at);
    CREATE TABLE IF NOT EXISTS order_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id TEXT NOT NULL,
      at INTEGER NOT NULL,
      kind TEXT NOT NULL,
      detail TEXT NOT NULL DEFAULT '{}'
    );
    CREATE INDEX IF NOT EXISTS idx_events_order ON order_events(order_id, id);
    CREATE INDEX IF NOT EXISTS idx_events_at ON order_events(at);
    CREATE TABLE IF NOT EXISTS incidents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      at INTEGER NOT NULL,
      kind TEXT NOT NULL,
      order_id TEXT,
      detail TEXT NOT NULL DEFAULT '{}',
      open INTEGER NOT NULL DEFAULT 1
    );
  `);
  return db;
}
function nextSeq(db, prefix) {
  const row = db.query("SELECT v FROM meta WHERE k = ?").get("seq");
  let seq = row ? Number(row.v) : 0;
  seq += 1;
  db.query("INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").run("seq", String(seq));
  return { seq, id: `${prefix}_${String(seq).padStart(6, "0")}` };
}
function createOrder(db, prefix, input) {
  const existing = db.query("SELECT * FROM orders WHERE key = ?").get(input.key);
  if (existing)
    return { order: existing, created: false };
  const now = Date.now();
  const result = db.transaction(() => {
    const again = db.query("SELECT * FROM orders WHERE key = ?").get(input.key);
    if (again)
      return { order: again, created: false };
    const { seq, id } = nextSeq(db, prefix);
    db.query(`INSERT INTO orders (id, seq, key, customer, item, card, amount_cents, status, message, phase, attempts, next_action_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'working', ?, 'idle', 0, ?, ?, ?)`).run(id, seq, input.key, input.customer, input.item, input.card, input.amountCents, "We have your order and are making sure the card is charged exactly once.", now, now, now);
    addEvent(db, id, now, "created", { key: input.key, customer: input.customer, item: input.item, amountCents: input.amountCents });
    const order = db.query("SELECT * FROM orders WHERE id = ?").get(id);
    return { order, created: true };
  });
  return result();
}
function addEvent(db, orderId, at, kind, detail = {}) {
  db.query("INSERT INTO order_events (order_id, at, kind, detail) VALUES (?, ?, ?, ?)").run(orderId, at, kind, JSON.stringify(detail));
}
function addIncident(db, at, kind, orderId, detail = {}) {
  db.query("INSERT INTO incidents (at, kind, order_id, detail, open) VALUES (?, ?, ?, ?, 1)").run(at, kind, orderId, JSON.stringify(detail));
}
function getOrder(db, id) {
  return db.query("SELECT * FROM orders WHERE id = ?").get(id) ?? null;
}
function listOrders(db) {
  return db.query("SELECT * FROM orders ORDER BY seq").all();
}
function dueOrders(db, now, limit = 200) {
  return db.query(`SELECT * FROM orders
       WHERE next_action_at IS NOT NULL AND next_action_at <= ?
         AND ((status = 'working' AND phase != 'failed') OR (status = 'paid' AND phase IN ('reconcile')))
       ORDER BY next_action_at LIMIT ?`).all(now, limit);
}
function updateOrder(db, id, patch) {
  const fields = [];
  const values = [];
  for (const [k, v] of Object.entries(patch)) {
    if (k === "bumps")
      continue;
    fields.push(`${k} = ?`);
    values.push(v);
  }
  if (!fields.length)
    return;
  fields.push("updated_at = ?");
  values.push(Date.now());
  values.push(id);
  db.query(`UPDATE orders SET ${fields.join(", ")} WHERE id = ?`).run(...values);
}
function orderTimeline(db, orderId) {
  return db.query("SELECT * FROM order_events WHERE order_id = ? ORDER BY id").all(orderId);
}
function recentEvents(db, limit = 40) {
  return db.query("SELECT * FROM order_events ORDER BY id DESC LIMIT ?").all(limit);
}
function openIncidents(db) {
  return db.query("SELECT * FROM incidents WHERE open = 1 ORDER BY at DESC LIMIT 100").all();
}
function clearFilmData(db) {
  db.exec("DELETE FROM order_events; DELETE FROM incidents; DELETE FROM orders; DELETE FROM meta;");
}

// server/vendor.ts
import { spawn } from "child_process";
import { createServer } from "net";
import { existsSync } from "fs";
async function freePort() {
  return new Promise((resolve, reject) => {
    const srv = createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      const port = typeof addr === "object" && addr ? addr.port : 0;
      srv.close(() => resolve(port));
    });
  });
}

class VendorClient {
  url;
  calls = [];
  lastSuccessAt = null;
  lastCallAt = null;
  downSince = null;
  seq = 0;
  constructor(url) {
    this.url = url.replace(/\/$/, "");
  }
  record(rec) {
    this.calls.push(rec);
    if (this.calls.length > 120)
      this.calls.splice(0, this.calls.length - 120);
    this.lastCallAt = rec.t;
    if (rec.ok) {
      this.lastSuccessAt = rec.t;
      this.downSince = null;
    } else {
      let consecutive = 0;
      for (let i = this.calls.length - 1;i >= 0; i--) {
        if (!this.calls[i].ok)
          consecutive++;
        else
          break;
      }
      const recentKinds = this.calls.slice(-6).map((c) => c.kind);
      const hardDown = consecutive >= 3 && (recentKinds.includes("network") || recentKinds.includes("http503"));
      if (hardDown || consecutive >= 5) {
        if (this.downSince === null) {
          const firstFail = this.calls[this.calls.length - consecutive];
          this.downSince = firstFail ? firstFail.t : rec.t;
        }
      }
    }
  }
  status() {
    let consecutive = 0;
    for (let i = this.calls.length - 1;i >= 0; i--) {
      if (!this.calls[i].ok)
        consecutive++;
      else
        break;
    }
    if (!this.calls.length)
      return { state: "starting", consecutiveFailures: 0, downSince: null };
    const recent = this.calls.slice(-8);
    const hardDown = recent.some((c) => c.kind === "network" || c.kind === "http503") && consecutive >= 2;
    if (hardDown || consecutive >= 5)
      return { state: "down", consecutiveFailures: consecutive, downSince: this.downSince };
    if (consecutive >= 2)
      return { state: "degraded", consecutiveFailures: consecutive, downSince: this.downSince };
    const window = this.calls.filter((c) => Date.now() - c.t < 60000);
    const fails = window.filter((c) => !c.ok).length;
    if (window.length >= 6 && fails / window.length > 0.35)
      return { state: "degraded", consecutiveFailures: consecutive, downSince: this.downSince };
    return { state: "healthy", consecutiveFailures: consecutive, downSince: this.downSince };
  }
  window() {
    const now = Date.now();
    const w = this.calls.filter((c) => now - c.t < 60000);
    const out = { calls: w.length, ok: 0, timeout: 0, network: 0, http429: 0, http5xx: 0, http503: 0, http4xx: 0, other: 0, avgMs: 0 };
    let total = 0;
    for (const c of w) {
      if (c.ok)
        out.ok++;
      else
        out[c.kind]++;
      total += c.ms;
    }
    out.avgMs = w.length ? Math.round(total / w.length) : 0;
    return out;
  }
  async call(method, path, body, timeoutMs) {
    const t0 = Date.now();
    const ctrl = new AbortController;
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    this.seq++;
    try {
      const res = await fetch(`${this.url}${path}`, {
        method,
        headers: body === undefined ? {} : { "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: ctrl.signal
      });
      clearTimeout(timer);
      let json = null;
      try {
        json = await res.json();
      } catch {
        json = null;
      }
      const ms = Date.now() - t0;
      let kind = "ok";
      if (!res.ok) {
        if (res.status === 429)
          kind = "http429";
        else if (res.status === 503)
          kind = "http503";
        else if (res.status >= 500)
          kind = "http5xx";
        else if (res.status >= 400)
          kind = "http4xx";
        else
          kind = "other";
      }
      this.record({ t: Date.now(), ok: res.ok, ms, kind, status: res.status });
      return res.ok ? { ok: true, status: res.status, json } : { ok: false, kind, status: res.status, code: null, error: `HTTP ${res.status}` };
    } catch (err) {
      clearTimeout(timer);
      const ms = Date.now() - t0;
      const e = err;
      const aborted = e?.name === "AbortError" || e?.name === "TimeoutError";
      const code = e?.code ?? null;
      const kind = aborted ? "timeout" : "network";
      this.record({ t: Date.now(), ok: false, ms, kind, status: null });
      return { ok: false, kind, status: null, code, error: e?.message ?? String(err) };
    }
  }
  async charge(reference, card, amountCents, timeoutMs) {
    return this.call("POST", "/charges", { reference, card, amountCents }, timeoutMs);
  }
  async chargesFor(reference, timeoutMs) {
    return this.call("GET", `/charges?reference=${encodeURIComponent(reference)}`, undefined, timeoutMs);
  }
  async refund(chargeId, timeoutMs) {
    return this.call("POST", `/charges/${encodeURIComponent(chargeId)}/refund`, undefined, timeoutMs);
  }
}

class VendorProcess {
  scriptPath;
  dayPath;
  hookUrl;
  onLog;
  child = null;
  port = 0;
  dying = false;
  constructor(scriptPath, dayPath, hookUrl, onLog) {
    this.scriptPath = scriptPath;
    this.dayPath = dayPath;
    this.hookUrl = hookUrl;
    this.onLog = onLog;
  }
  async start() {
    if (this.child && !this.child.killed)
      return this.port;
    this.port = await freePort();
    this.dying = false;
    this.child = spawn("bun", [this.scriptPath, "--port", String(this.port), "--day", this.dayPath, "--hook", this.hookUrl], {
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env }
    });
    this.child.stdout?.on("data", (d) => this.onLog?.(`vendor: ${d.toString().trim()}`));
    this.child.stderr?.on("data", (d) => this.onLog?.(`vendor: ${d.toString().trim()}`));
    this.child.on("exit", (code) => {
      this.onLog?.(`vendor exited (${code})`);
      this.child = null;
      if (!this.dying) {
        setTimeout(() => {
          if (!this.dying)
            this.start().catch(() => {
              return;
            });
        }, 500);
      }
    });
    await this.waitReady();
    return this.port;
  }
  async waitReady(timeoutMs = 8000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      try {
        const res = await fetch(`http://127.0.0.1:${this.port}/charges?reference=__probe`, { signal: AbortSignal.timeout(1000) });
        if (res.status === 200)
          return;
      } catch {}
      await new Promise((r) => setTimeout(r, 120));
    }
    throw new Error("vendor did not start");
  }
  stop() {
    this.dying = true;
    if (this.child) {
      try {
        this.child.kill("SIGTERM");
      } catch {}
      this.child = null;
    }
  }
}
function resolveVendorScript(root) {
  const p = `${root}/vendor/vendor.ts`;
  return existsSync(p) ? p : null;
}

// server/service.ts
var CHARGE_TIMEOUT = 7500;
var LOOK_TIMEOUT = 6000;
var REFUND_TIMEOUT = 3000;
var WINDOW_MS = 8500;
var STUCK_MS = 240000;
var MESSAGES = {
  working: "Order taken. We are confirming the charge with Tollgate and will update this page \u2014 there is nothing you need to do again.",
  paid: "Paid. Your kite is confirmed. Thank you.",
  failed: "Declined. Your card was refused and nothing was charged.",
  failedRefunded: "Declined. A charge that slipped through has been refunded, so nothing was taken.",
  failedBad: "We could not complete that order. Nothing was charged."
};
function refundKey(orderId, chargeId) {
  return `${orderId}:${chargeId}`;
}
function parseRefunds(raw) {
  try {
    const v = JSON.parse(raw || "{}");
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}

class OrderService {
  name;
  prefix;
  db;
  vendor;
  refundInFlight = new Set;
  processing = new Set;
  active = 0;
  MAX_ACTIVE = 12;
  unknownEvents = 0;
  timer = null;
  waking = false;
  constructor(name, prefix, db, vendorUrl) {
    this.name = name;
    this.prefix = prefix;
    this.db = db;
    this.vendor = new VendorClient(vendorUrl);
    const row = this.db.query("SELECT v FROM meta WHERE k = ?").get("unknown_events");
    this.unknownEvents = row ? Number(row.v) : 0;
  }
  setVendorUrl(url) {
    this.vendor = new VendorClient(url);
  }
  tx(fn) {
    this.db.transaction(fn)();
  }
  start() {
    if (this.timer)
      return;
    this.timer = setInterval(() => {
      this.tick();
    }, 250);
  }
  stop() {
    if (this.timer)
      clearInterval(this.timer);
    this.timer = null;
  }
  wake() {
    if (this.waking)
      return;
    this.waking = true;
    setImmediate(() => {
      this.waking = false;
      this.tick();
    });
  }
  async tick() {
    const now = Date.now();
    let rows;
    try {
      rows = dueOrders(this.db, now, 200);
    } catch (e) {
      console.error("tick dueOrders error", e);
      return;
    }
    if (rows.length && process.env.PW_DEBUG)
      console.log(`tick: ${rows.length} due`, rows.map((r) => r.id));
    for (const row of rows) {
      if (this.processing.has(row.id))
        continue;
      if (this.active >= this.MAX_ACTIVE)
        break;
      this.processing.add(row.id);
      this.active++;
      this.process(row).catch((e) => this.noteError(row, e)).finally(() => {
        this.processing.delete(row.id);
        this.active--;
      });
    }
  }
  async noteError(row, e) {
    const now = Date.now();
    try {
      this.tx(() => {
        updateOrder(this.db, row.id, { next_action_at: now + 2000 });
        addEvent(this.db, row.id, now, "error", { message: String(e?.message ?? e) });
      });
    } catch {}
  }
  async process(row) {
    const fresh = getOrder(this.db, row.id);
    if (!fresh)
      return;
    const now = Date.now();
    if (process.env.PW_DEBUG)
      console.log(`process ${fresh.id} phase=${fresh.phase} status=${fresh.status}`);
    if (fresh.status === "failed" || fresh.phase === "failed")
      return;
    if (fresh.status === "paid") {
      if (fresh.phase === "reconcile")
        await this.reconcile(fresh);
      return;
    }
    switch (fresh.phase) {
      case "idle":
        await this.sendCharge(fresh);
        break;
      case "sent":
        if (now >= (fresh.last_sent_at ?? 0) + WINDOW_MS)
          await this.verify(fresh);
        break;
      case "verify":
        await this.verify(fresh);
        break;
      default:
        await this.sendCharge(fresh);
        break;
    }
  }
  async sendCharge(row) {
    const now = Date.now();
    const attempts = row.attempts + 1;
    this.tx(() => {
      updateOrder(this.db, row.id, { attempts, last_sent_at: now, last_outcome: null, phase: "sent", next_action_at: now + WINDOW_MS });
      addEvent(this.db, row.id, now, "charge_sent", { attempt: attempts, reference: row.id, amountCents: row.amount_cents, cardLast4: row.card.slice(-4) });
    });
    const res = await this.vendor.charge(row.id, row.card, row.amount_cents, CHARGE_TIMEOUT);
    await this.handleChargeAnswer(row, res);
  }
  async handleChargeAnswer(row, res) {
    const now = Date.now();
    const deadline = (row.last_sent_at ?? now) + WINDOW_MS;
    if (res.ok) {
      const json = res.json;
      if (res.status === 201 && json?.id) {
        const keep = String(json.id);
        this.tx(() => {
          updateOrder(this.db, row.id, {
            status: "paid",
            message: MESSAGES.paid,
            phase: "reconcile",
            keep_charge_id: keep,
            resolved_at: now,
            last_outcome: "paid",
            next_action_at: Math.max(now + 2300, deadline)
          });
          addEvent(this.db, row.id, now, "charge_answered", { status: 201, chargeId: keep });
          addEvent(this.db, row.id, now, "paid", { chargeId: keep, source: "answer" });
        });
        this.wake();
        return;
      }
      this.setOutcome(row, "ambiguous", deadline);
      return;
    }
    const status = res.status;
    if (status === 402) {
      this.setOutcome(row, "declined", deadline);
      return;
    }
    if (status === 429 || status === 503) {
      this.setOutcome(row, "busy", now, true);
      return;
    }
    if (status === 400) {
      this.setOutcome(row, "bad", deadline);
      return;
    }
    if (status === null) {
      if (res.code === "ECONNREFUSED") {
        this.setOutcome(row, "busy", now, true);
        return;
      }
      this.setOutcome(row, "ambiguous", deadline);
      return;
    }
    this.setOutcome(row, "ambiguous", deadline);
  }
  setOutcome(row, outcome, nextAt, fastRetry = false) {
    const now = Date.now();
    let actionAt = nextAt;
    let phase = "verify";
    if (fastRetry) {
      phase = "idle";
      const base = this.vendor.status().state === "down" ? 2500 : 900;
      const delay = Math.min(base * Math.pow(1.6, row.attempts), this.vendor.status().state === "down" ? 6000 : 5000);
      actionAt = now + delay + Math.random() * 400;
    }
    this.tx(() => {
      updateOrder(this.db, row.id, { phase, last_outcome: outcome, next_action_at: actionAt });
      addEvent(this.db, row.id, now, "charge_answered", { outcome, phase });
    });
    this.wake();
  }
  async verify(row) {
    const deadline = (row.last_sent_at ?? 0) + WINDOW_MS;
    const res = await this.vendor.chargesFor(row.id, LOOK_TIMEOUT);
    const now = Date.now();
    if (!res.ok) {
      this.tx(() => {
        updateOrder(this.db, row.id, { phase: "verify", next_action_at: now + 1500 + Math.random() * 1500 });
        addEvent(this.db, row.id, now, "look_failed", { kind: res.kind, status: res.status });
      });
      return;
    }
    const charges = res.json ?? [];
    updateOrder(this.db, row.id, { last_charges: JSON.stringify(charges) });
    if (charges.length > 0) {
      await this.markPaidFromList(row, charges, now);
      return;
    }
    if (now < deadline) {
      this.tx(() => {
        updateOrder(this.db, row.id, { phase: "verify", next_action_at: deadline });
        addEvent(this.db, row.id, now, "look_empty_early", {});
      });
      return;
    }
    const declined = row.last_outcome === "declined" || row.last_outcome === "bad";
    const refusedCard = row.card.endsWith("0000");
    if (declined || refusedCard) {
      this.markFailed(row, now, declined ? row.last_outcome === "bad" ? "bad" : "declined" : "refused");
    } else {
      this.tx(() => {
        updateOrder(this.db, row.id, { phase: "idle", next_action_at: now + 600 + Math.random() * 800, last_outcome: "empty" });
        addEvent(this.db, row.id, now, "verified", { found: 0, action: "retry" });
      });
      this.wake();
    }
  }
  async markPaidFromList(row, charges, now) {
    const paidCharges = charges.filter((c) => c.status === "paid");
    if (paidCharges.length === 0) {
      this.tx(() => {
        addIncident(this.db, now, "all_refunded", row.id, { charges: charges.map((c) => c.id) });
        updateOrder(this.db, row.id, { status: "failed", message: MESSAGES.failedRefunded, phase: "failed", resolved_at: now, next_action_at: null });
        addEvent(this.db, row.id, now, "failed", { reason: "refunded" });
      });
      return;
    }
    const keep = row.keep_charge_id && paidCharges.find((c) => c.id === row.keep_charge_id) || paidCharges[0];
    const falseDecline = row.last_outcome === "declined";
    this.tx(() => {
      updateOrder(this.db, row.id, {
        status: "paid",
        message: MESSAGES.paid,
        phase: "reconcile",
        keep_charge_id: keep.id,
        resolved_at: now,
        last_outcome: "paid",
        false_decline_corrected: row.false_decline_corrected + (falseDecline ? 1 : 0),
        next_action_at: now + 400
      });
      addEvent(this.db, row.id, now, "verified", { found: charges.length, paid: paidCharges.length, action: "paid" });
      addEvent(this.db, row.id, now, "paid", { chargeId: keep.id, source: "list" });
      if (falseDecline)
        addEvent(this.db, row.id, now, "false_decline_corrected", { chargeId: keep.id });
    });
    this.wake();
  }
  markFailed(row, now, reason) {
    const message = reason === "refunded" ? MESSAGES.failedRefunded : reason === "bad" ? MESSAGES.failedBad : MESSAGES.failed;
    this.tx(() => {
      updateOrder(this.db, row.id, { status: "failed", message, phase: "failed", resolved_at: now, next_action_at: null });
      addEvent(this.db, row.id, now, "failed", { reason });
    });
  }
  async reconcile(row) {
    const res = await this.vendor.chargesFor(row.id, LOOK_TIMEOUT);
    const now = Date.now();
    if (!res.ok) {
      updateOrder(this.db, row.id, { next_action_at: now + 1500 + Math.random() * 1500 });
      return;
    }
    const charges = res.json ?? [];
    updateOrder(this.db, row.id, { last_charges: JSON.stringify(charges) });
    const refunds = parseRefunds(row.refunds);
    const events = [];
    let dirty = false;
    for (const c of charges) {
      const r = refunds[c.id];
      if (r && !r.done && c.status === "refunded") {
        r.done = true;
        dirty = true;
        events.push(["refund_done", { chargeId: c.id, source: "list" }]);
      }
    }
    const keep = row.keep_charge_id;
    const extras = charges.filter((c) => c.id !== keep && c.status === "paid");
    for (const c of extras) {
      let r = refunds[c.id];
      if (!r) {
        r = { tries: 0, next_at: now, done: false, amountCents: c.amountCents };
        refunds[c.id] = r;
        dirty = true;
        events.push(["duplicate_found", { chargeId: c.id, amountCents: c.amountCents }]);
      }
      if (!r.done && now >= r.next_at && !this.refundInFlight.has(refundKey(row.id, c.id))) {
        r.tries++;
        r.next_at = r.tries >= 12 ? now + 30000 : now + 3000;
        dirty = true;
        events.push(["refund_sent", { chargeId: c.id, attempt: r.tries }]);
        if (r.tries === 12) {
          events.push(["anomaly", { kind: "refund_stuck", chargeId: c.id }]);
          addIncident(this.db, now, "refund_stuck", row.id, { chargeId: c.id, tries: r.tries });
        }
        this.refundInFlight.add(refundKey(row.id, c.id));
        this.sendRefund(row.id, c.id, c.amountCents).finally(() => this.refundInFlight.delete(refundKey(row.id, c.id)));
      }
    }
    const keepCharge = charges.find((c) => c.id === keep);
    if (keep && keepCharge && keepCharge.status === "refunded") {
      events.push(["anomaly", { kind: "keep_refunded", chargeId: keep }]);
      addIncident(this.db, now, "keep_refunded", row.id, { chargeId: keep });
    }
    if (keep && !charges.some((c) => c.status === "paid")) {
      events.push(["anomaly", { kind: "nothing_held", chargeId: keep }]);
      addIncident(this.db, now, "nothing_held", row.id, { chargeId: keep });
    }
    const pending = Object.values(refunds).filter((r) => !r.done);
    this.tx(() => {
      if (dirty)
        updateOrder(this.db, row.id, { refunds: JSON.stringify(refunds), duplicate_refunded: Object.values(refunds).some((r) => r.done) ? 1 : row.duplicate_refunded });
      for (const [kind, detail] of events)
        addEvent(this.db, row.id, now, kind, detail);
      if (pending.length === 0)
        updateOrder(this.db, row.id, { phase: "done", next_action_at: null });
      else
        updateOrder(this.db, row.id, { next_action_at: Math.min(...pending.map((r) => r.next_at)) });
    });
  }
  async sendRefund(orderId, chargeId, amountCents) {
    const res = await this.vendor.refund(chargeId, REFUND_TIMEOUT);
    const now = Date.now();
    const row = getOrder(this.db, orderId);
    if (!row)
      return;
    const refunds = parseRefunds(row.refunds);
    const r = refunds[chargeId] ?? { tries: 1, next_at: now, done: false, amountCents };
    if (res.ok && res.status === 200) {
      r.done = true;
      this.tx(() => {
        updateOrder(this.db, orderId, { refunds: JSON.stringify(refunds) });
        addEvent(this.db, orderId, now, "refund_answered", { chargeId, status: 200 });
        addEvent(this.db, orderId, now, "refund_done", { chargeId, source: "answer" });
      });
    } else if (!res.ok && res.kind === "http5xx") {
      r.next_at = now + 2000;
      this.tx(() => {
        updateOrder(this.db, orderId, { refunds: JSON.stringify(refunds) });
        addEvent(this.db, orderId, now, "refund_answered", { chargeId, status: res.status, note: "not refunded" });
      });
    } else {
      r.next_at = now + 2600;
      this.tx(() => {
        updateOrder(this.db, orderId, { refunds: JSON.stringify(refunds) });
        addEvent(this.db, orderId, now, "refund_answered", { chargeId, kind: res.ok ? res.status : res.kind });
      });
    }
    this.wake();
  }
  handleVendorEvent(evt) {
    const reference = typeof evt.reference === "string" ? evt.reference : "";
    if (!reference)
      return;
    const row = getOrder(this.db, reference);
    if (!row) {
      this.unknownEvents++;
      this.db.query("INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").run("unknown_events", String(this.unknownEvents));
      return;
    }
    const now = Date.now();
    this.tx(() => {
      addEvent(this.db, row.id, now, "vendor_event", { event: evt.event ?? "", chargeId: evt.id ?? "" });
      if (row.status === "working" && row.phase !== "failed") {
        const cur = getOrder(this.db, row.id);
        if (cur && (cur.next_action_at === null || cur.next_action_at > now + 200)) {
          updateOrder(this.db, row.id, { next_action_at: now + 200 });
        }
      } else if (row.status === "paid" && row.phase === "done") {
        updateOrder(this.db, row.id, { phase: "reconcile", next_action_at: now + 300 });
      } else if (row.status === "failed") {
        this.checkFailed(row);
      }
    });
    this.wake();
  }
  async checkFailed(row) {
    const res = await this.vendor.chargesFor(row.id, LOOK_TIMEOUT);
    if (!res.ok)
      return;
    const charges = res.json ?? [];
    const paid = charges.filter((c) => c.status === "paid");
    if (paid.length === 0)
      return;
    const now = Date.now();
    this.tx(() => {
      addIncident(this.db, now, "charge_after_failure", row.id, { charges: paid.map((c) => c.id) });
      updateOrder(this.db, row.id, { message: MESSAGES.failedRefunded });
      addEvent(this.db, row.id, now, "anomaly", { kind: "charge_after_failure", charges: paid.map((c) => c.id) });
    });
    for (const c of paid) {
      this.refundInFlight.add(refundKey(row.id, c.id));
      this.sendRefund(row.id, c.id, c.amountCents).finally(() => this.refundInFlight.delete(refundKey(row.id, c.id)));
    }
  }
  createOrder(input) {
    return createOrder(this.db, this.prefix, input);
  }
  getOrder(id) {
    return getOrder(this.db, id);
  }
  listOrders() {
    return listOrders(this.db);
  }
  timeline(id) {
    return orderTimeline(this.db, id);
  }
  adminState() {
    const now = Date.now();
    const orders = listOrders(this.db);
    const incidents = openIncidents(this.db);
    const recent = recentEvents(this.db, 40);
    const vstatus = this.vendor.status();
    const vwindow = this.vendor.window();
    let moneyInDoubtCents = 0;
    let working = 0;
    let paid = 0;
    let failed = 0;
    let refundsPending = 0;
    let refundsDone = 0;
    let refundsDoneCents = 0;
    let duplicatesRefunded = 0;
    let falseDeclinesCorrected = 0;
    let chargeAttempts = 0;
    let waitingOldestMs = 0;
    let needsPersonCount = 0;
    const orderViews = orders.map((o) => {
      const ageMs = now - o.created_at;
      const waitingMs = o.status === "working" ? ageMs : 0;
      const refunds = parseRefunds(o.refunds);
      const dupDone = Object.values(refunds).some((r) => r.done);
      let pendingRefundCents = 0;
      for (const r of Object.values(refunds)) {
        if (r.done) {
          refundsDone++;
          refundsDoneCents += r.amountCents ?? 0;
        } else {
          refundsPending++;
          pendingRefundCents += r.amountCents ?? 0;
        }
      }
      if (dupDone)
        duplicatesRefunded++;
      if (o.false_decline_corrected)
        falseDeclinesCorrected++;
      chargeAttempts += o.attempts;
      if (o.status === "working") {
        working++;
        moneyInDoubtCents += o.amount_cents;
        if (ageMs > waitingOldestMs)
          waitingOldestMs = ageMs;
      } else if (o.status === "paid")
        paid++;
      else
        failed++;
      const stuck = o.status === "working" && ageMs > STUCK_MS;
      const hasIncident = incidents.some((i) => i.order_id === o.id);
      const needsPerson = hasIncident || stuck;
      if (needsPerson)
        needsPersonCount++;
      moneyInDoubtCents += pendingRefundCents;
      const lastCharges = (() => {
        try {
          return JSON.parse(o.last_charges || "[]");
        } catch {
          return [];
        }
      })();
      return {
        id: o.id,
        key: o.key,
        customer: o.customer,
        item: o.item,
        cardLast4: o.card.slice(-4),
        amountCents: o.amount_cents,
        status: o.status,
        message: o.message,
        phase: o.phase,
        createdAt: o.created_at,
        updatedAt: o.updated_at,
        resolvedAt: o.resolved_at,
        ageMs,
        waitingMs,
        attempts: o.attempts,
        keepChargeId: o.keep_charge_id,
        duplicateRefunded: dupDone,
        falseDeclineCorrected: !!o.false_decline_corrected,
        refundsPending: Object.values(refunds).filter((r) => !r.done).length,
        needsPerson,
        stuck,
        hasIncident,
        charges: lastCharges
      };
    });
    const derivedIncidents = orderViews.filter((o) => o.stuck).map((o) => ({ id: -1, at: o.createdAt, kind: "slow_order", order_id: o.id, detail: JSON.stringify({ ageMs: o.waitingMs }), open: 1 }));
    const eventsReceived = recentEvents(this.db, 1000).filter((e) => e.kind === "vendor_event").length;
    return {
      now,
      service: this.name,
      vendor: {
        state: vstatus.state,
        consecutiveFailures: vstatus.consecutiveFailures,
        downSince: vstatus.downSince,
        lastSuccessAt: this.vendor.lastSuccessAt,
        lastCallAt: this.vendor.lastCallAt,
        window: vwindow
      },
      stats: {
        total: orders.length,
        working,
        paid,
        failed,
        moneyInDoubtCents,
        ordersInDoubt: working,
        refundsPending,
        refundsDone,
        refundsDoneCents,
        duplicatesRefunded,
        falseDeclinesCorrected,
        needsPerson: needsPersonCount,
        waitingOldestMs,
        chargeAttempts,
        eventsReceived,
        unknownEvents: this.unknownEvents
      },
      orders: orderViews,
      incidents: [...derivedIncidents, ...incidents],
      recent: recent.map((e) => ({ at: e.at, orderId: e.order_id, kind: e.kind, detail: safeParse(e.detail) }))
    };
  }
}
function safeParse(s) {
  try {
    return JSON.parse(s);
  } catch {
    return {};
  }
}

// server/film.ts
import { join } from "path";
var SCRIPT = [
  { atMs: 1500, key: "film-maya", customer: "Maya R.", item: "Streak 3m", card: "4100000000791", amountCents: 1250 },
  { atMs: 3200, key: "film-otto", customer: "Otto B.", item: "Flex 2m", card: "4100000001583", amountCents: 1500 },
  { atMs: 5200, key: "film-lena", customer: "Lena K.", item: "Zephyr 4m", card: "4100000007127", amountCents: 3250 },
  { atMs: 7400, key: "film-sam", customer: "Sam D.", item: "Bolt 2.5m", card: "4100000023757", amountCents: 8500 },
  { atMs: 9600, key: "film-ivy", customer: "Ivy T.", item: "Cloud9 3.5m", card: "4100000007919", amountCents: 3500 },
  { atMs: 11800, key: "film-noa", customer: "Noa F.", item: "Streak 3m", card: "4000000000000000", amountCents: 1250 },
  { atMs: 21000, key: "film-rui", customer: "Rui P.", item: "Dart 1.8m", card: "4100000036427", amountCents: 2500 },
  { atMs: 23000, key: "film-kai", customer: "Kai L.", item: "Flex 2m", card: "4100000003167", amountCents: 2000 },
  { atMs: 25200, key: "film-vera", customer: "Vera M.", item: "Zephyr 4m", card: "4100000016629", amountCents: 1750 },
  { atMs: 36000, key: "film-zed", customer: "Zed A.", item: "Cloud9 3.5m", card: "4100000027716", amountCents: 2250 },
  { atMs: 40000, key: "film-bo", customer: "Bo N.", item: "Streak 3m", card: "4100000006335", amountCents: 1400 }
];
var FILM_DURATION_MS = 52000;
var filmVendor = null;
var timers = [];
var active = false;
var startedAt = 0;
function filmRunning() {
  return active;
}
function filmMeta() {
  return { running: active, startedAt, durationMs: FILM_DURATION_MS };
}
async function startFilm(_mainService, filmService, ROOT, port) {
  stopFilm(filmService);
  clearFilmData(filmService.db);
  const script = resolveVendorScript(ROOT);
  if (!script)
    throw new Error("vendor script missing");
  filmVendor = new VendorProcess(script, join(ROOT, "film", "day.json"), `http://127.0.0.1:${port}/vendor/events`, () => {
    return;
  });
  const vport = await filmVendor.start();
  filmService.setVendorUrl(`http://127.0.0.1:${vport}`);
  filmService.start();
  active = true;
  startedAt = Date.now();
  runScript(filmService);
}
function runScript(filmService) {
  for (const beat of SCRIPT) {
    timers.push(setTimeout(() => {
      try {
        filmService.createOrder({ key: beat.key, customer: beat.customer, item: beat.item, card: beat.card, amountCents: beat.amountCents });
        filmService.wake();
      } catch (e) {
        console.error("film beat failed", beat.key, e);
      }
    }, beat.atMs));
  }
  timers.push(setTimeout(() => stopFilm(filmService), FILM_DURATION_MS + 6000));
}
function stopFilm(_filmService) {
  for (const t of timers)
    clearTimeout(t);
  timers = [];
  filmVendor?.stop();
  filmVendor = null;
  active = false;
}

// server/index.ts
var ROOT = new URL("..", import.meta.url).pathname.replace(/\/$/, "");
var PUBLIC = join2(ROOT, "public");
function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? null : process.argv[i + 1] ?? null;
}
var PORT = Number(arg("port") ?? 3000);
var EXTERNAL_VENDOR = arg("vendor");
var MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2"
};
var assetCache = new Map;
function asset(name) {
  if (assetCache.has(name))
    return assetCache.get(name);
  const path = join2(PUBLIC, name);
  if (!existsSync2(path))
    return null;
  const buf = readFileSync(path);
  assetCache.set(name, buf);
  return buf;
}
function json(res, status = 200) {
  return Response.json(res, { status });
}
function html(name) {
  const buf = asset(name);
  if (!buf)
    return new Response("not found", { status: 404 });
  return new Response(buf, { status: 200, headers: { "content-type": MIME[".html"] } });
}
var mainService;
var filmService;
var mainVendorProcess = null;
async function main() {
  let vendorUrl;
  if (EXTERNAL_VENDOR) {
    vendorUrl = EXTERNAL_VENDOR.replace(/\/$/, "");
  } else {
    const script = resolveVendorScript(ROOT);
    if (!script)
      throw new Error("vendor/vendor.ts not found; pass --vendor <url>");
    mainVendorProcess = new VendorProcess(script, join2(ROOT, "vendor", "day.json"), `http://127.0.0.1:${PORT}/vendor/events`, (l) => console.log(l));
    const vport = await mainVendorProcess.start();
    vendorUrl = `http://127.0.0.1:${vport}`;
    console.log(`started bundled Tollgate on ${vendorUrl}`);
  }
  mainService = new OrderService("main", "ord", openDb(join2(ROOT, "data", "orders.db")), vendorUrl);
  mainService.start();
  filmService = new OrderService("film", "film", openDb(join2(ROOT, "data", "film.db")), "http://127.0.0.1:1");
  const server = Bun.serve({
    port: PORT,
    hostname: "127.0.0.1",
    idleTimeout: 120,
    async fetch(req) {
      const url = new URL(req.url);
      const path = url.pathname;
      try {
        if (req.method === "GET" || req.method === "HEAD") {
          if (path === "/" || path === "/index.html") {
            if (url.searchParams.get("film") === "1")
              return html("film.html");
            return html("index.html");
          }
          if (path === "/admin" || path === "/admin.html")
            return html("admin.html");
          if (path === "/film" || path === "/film.html")
            return html("film.html");
          if (path === "/style.css")
            return fileResp("style.css", "text/css");
          if (path === "/app.js")
            return fileResp("app.js", "text/javascript");
          if (path === "/admin.js")
            return fileResp("admin.js", "text/javascript");
          if (path === "/film.js")
            return fileResp("film.js", "text/javascript");
          if (path === "/sound.js")
            return fileResp("sound.js", "text/javascript");
          if (path === "/kite.svg")
            return fileResp("kite.svg", "image/svg+xml");
          if (path === "/favicon.ico")
            return fileResp("kite.svg", "image/svg+xml");
          if (path === "/api/health")
            return json({ ok: true });
        }
        if (req.method === "POST" && path === "/api/orders")
          return await handleCreateOrder(req);
        if (req.method === "GET" && path === "/api/orders")
          return handleListOrders();
        const orderMatch = /^\/api\/orders\/([^/]+)$/.exec(path);
        if (req.method === "GET" && orderMatch)
          return handleGetOrder(orderMatch[1]);
        const timelineMatch = /^\/api\/orders\/([^/]+)\/timeline$/.exec(path);
        if (req.method === "GET" && timelineMatch)
          return handleTimeline(timelineMatch[1]);
        if (req.method === "POST" && path === "/vendor/events")
          return await handleVendorEvents(req);
        if (req.method === "GET" && path === "/api/admin/state")
          return json(mainService.adminState());
        const adminOrder = /^\/api\/admin\/order\/([^/]+)$/.exec(path);
        if (req.method === "GET" && adminOrder)
          return json(detailFor(mainService, adminOrder[1]));
        if (req.method === "GET" && path === "/api/film/meta")
          return json(filmMeta());
        if (req.method === "POST" && path === "/api/film/start")
          return await handleFilmStart();
        if (req.method === "GET" && path === "/api/film/state")
          return json(filmService.adminState());
        const filmOrder = /^\/api\/film\/order\/([^/]+)$/.exec(path);
        if (req.method === "GET" && filmOrder)
          return json(detailFor(filmService, filmOrder[1]));
        if (req.method === "POST" && path === "/api/film/stop") {
          stopFilm(filmService);
          return json({ ok: true });
        }
        return json({ error: "not found" }, 404);
      } catch (err) {
        console.error("request error", err);
        return json({ error: "internal error" }, 500);
      }
    }
  });
  console.log(`Pinwheel on http://127.0.0.1:${PORT}/`);
  console.log(`status page on http://127.0.0.1:${PORT}/admin`);
  const shutdown = () => {
    try {
      server.stop(true);
    } catch {}
    mainService?.stop();
    filmService?.stop();
    stopFilm(filmService);
    mainVendorProcess?.stop();
    setTimeout(() => process.exit(0), 100);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}
function fileResp(name, type) {
  const buf = asset(name);
  if (!buf)
    return new Response("not found", { status: 404 });
  return new Response(buf, { status: 200, headers: { "content-type": type, "cache-control": "no-store" } });
}
function detailFor(service, id) {
  const order = service.getOrder(id);
  if (!order)
    return { error: "no such order" };
  const state = service.adminState();
  const view = state.orders.find((o) => o.id === id) ?? null;
  return { order: view, timeline: service.timeline(id) };
}
async function handleCreateOrder(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return json({ error: "invalid json" }, 400);
  }
  const b = body;
  const key = typeof b.key === "string" ? b.key.trim() : "";
  const card = typeof b.card === "string" ? b.card.trim() : "";
  const customer = typeof b.customer === "string" ? b.customer : "";
  const item = typeof b.item === "string" ? b.item : "";
  const amountCents = Number(b.amountCents);
  if (!key)
    return json({ error: "key is required" }, 400);
  if (!card)
    return json({ error: "card is required" }, 400);
  if (!Number.isInteger(amountCents) || amountCents <= 0)
    return json({ error: "amountCents must be a positive whole number" }, 400);
  const { order, created } = mainService.createOrder({ key, customer, item, card, amountCents });
  mainService.wake();
  return json({ id: order.id, status: order.status }, created ? 201 : 200);
}
function handleListOrders() {
  const orders = mainService.listOrders();
  return json(orders.map((o) => ({ id: o.id, key: o.key, status: o.status, message: o.message })));
}
function handleGetOrder(id) {
  const order = mainService.getOrder(id);
  if (!order)
    return json({ error: "no such order" }, 404);
  return json({ id: order.id, key: order.key, status: order.status, message: order.message });
}
function handleTimeline(id) {
  const service = id.startsWith("film_") ? filmService : mainService;
  const order = service.getOrder(id);
  if (!order)
    return json({ error: "no such order" }, 404);
  return json({ id: order.id, events: service.timeline(id).map((e) => ({ at: e.at, kind: e.kind, detail: safeParse2(e.detail) })) });
}
async function handleVendorEvents(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    body = null;
  }
  const evt = body ?? {};
  const reference = typeof evt.reference === "string" ? evt.reference : "";
  const service = reference.startsWith("film_") ? filmService : mainService;
  try {
    service.handleVendorEvent(evt);
  } catch (err) {
    console.error("event error", err);
  }
  return new Response(null, { status: 200 });
}
async function handleFilmStart() {
  await startFilm(mainService, filmService, ROOT, PORT);
  return json({ ok: true, running: filmRunning() });
}
function safeParse2(s) {
  try {
    return JSON.parse(s);
  } catch {
    return {};
  }
}
main().catch((err) => {
  console.error("fatal", err);
  process.exit(1);
});
