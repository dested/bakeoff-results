// @bun
// src/server.ts
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "fs";
import { join, resolve } from "path";

// src/engine.ts
import { Database } from "bun:sqlite";
import { randomUUID } from "crypto";
var ABSENT_CONFIRM_MS = 8500;
var CHARGE_TIMEOUT_MS = 6300;
var LOOK_TIMEOUT_MS = 1600;
var REFUND_TIMEOUT_MS = 4000;
var PROBE_TIMEOUT_MS = 1000;
var NEEDS_PERSON_MS = 60000;
var HEALTHY_STUCK_MS = 30000;
var MAX_TOTAL = 48;
var MAX_CHARGE = 24;
var MAX_LOOK = 24;
var MAX_REFUND = 12;
function money(cents) {
  const neg = cents < 0;
  const v = Math.abs(Math.round(cents));
  const s = (v / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${neg ? "-" : ""}$${s}`;
}
function maskCard(card) {
  const clean = String(card || "").replace(/\s+/g, "");
  const last = clean.slice(-4);
  return `\u2022\u2022\u2022\u2022 ${last || "????"}`;
}
function fmtWait(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s < 60)
    return `${s}s`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}m ${r}s`;
}
function parseJsonSafe(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

class World {
  db;
  vendorUrl;
  label;
  deterministicIds;
  idCounter = 0;
  stopped = false;
  tickTimer = null;
  probeTimer = null;
  chargeInFlight = new Set;
  lookInFlight = new Set;
  refundInFlight = new Set;
  activeCharge = 0;
  activeLook = 0;
  activeRefund = 0;
  activeTotal = 0;
  health;
  constructor(opts) {
    this.vendorUrl = opts.vendorUrl.replace(/\/+$/, "");
    this.label = opts.label ?? "main";
    this.deterministicIds = !!opts.deterministicIds;
    this.db = new Database(opts.dbPath);
    if (opts.dbPath !== ":memory:") {
      this.db.exec("PRAGMA journal_mode = WAL;");
      this.db.exec("PRAGMA synchronous = EXTRA;");
    }
    this.db.exec("PRAGMA busy_timeout = 5000;");
    this.createSchema();
    const now = Date.now();
    this.health = {
      state: "unknown",
      since: now,
      lastProbeAt: 0,
      lastOkAt: 0,
      latencyMs: null,
      consecutiveFails: 0,
      lastCode: null,
      recent: []
    };
    if (opts.dbPath !== ":memory:")
      this.recoverOnStartup();
    this.tickTimer = setInterval(() => {
      try {
        this.tick();
      } catch (e) {
        console.error(`[${this.label}] tick error`, e);
      }
    }, 100);
    this.probeLoop();
  }
  createSchema() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS orders (
        id TEXT PRIMARY KEY,
        key TEXT UNIQUE NOT NULL,
        customer TEXT NOT NULL,
        item TEXT NOT NULL,
        card TEXT NOT NULL,
        amountCents INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'working',
        phase TEXT NOT NULL DEFAULT 'charge',
        waitUntil INTEGER NOT NULL DEFAULT 0,
        attempts INTEGER NOT NULL DEFAULT 0,
        lastAttemptAt INTEGER,
        lastOutcome TEXT,
        createdAt INTEGER NOT NULL,
        updatedAt INTEGER NOT NULL,
        paidAt INTEGER,
        resolvedAt INTEGER,
        settledAt INTEGER,
        lookFails INTEGER NOT NULL DEFAULT 0,
        lastLookAt INTEGER,
        hadDuplicate INTEGER NOT NULL DEFAULT 0,
        falseDeclineRecovered INTEGER NOT NULL DEFAULT 0,
        timeoutRecovered INTEGER NOT NULL DEFAULT 0,
        had402 INTEGER NOT NULL DEFAULT 0,
        hadAmbiguous INTEGER NOT NULL DEFAULT 0,
        refundedCents INTEGER NOT NULL DEFAULT 0,
        refundDoneAt INTEGER
      );
      CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
      CREATE INDEX IF NOT EXISTS idx_orders_phase ON orders(phase);
      CREATE INDEX IF NOT EXISTS idx_orders_key ON orders(key);
      CREATE INDEX IF NOT EXISTS idx_orders_due ON orders(status, phase, waitUntil);

      CREATE TABLE IF NOT EXISTS charges (
        id TEXT PRIMARY KEY,
        orderId TEXT NOT NULL,
        amountCents INTEGER NOT NULL,
        keeper INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'paid',
        discoveredAt INTEGER NOT NULL,
        updatedAt INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_charges_order ON charges(orderId);

      CREATE TABLE IF NOT EXISTS refunds (
        chargeId TEXT PRIMARY KEY,
        orderId TEXT NOT NULL,
        amountCents INTEGER NOT NULL,
        state TEXT NOT NULL DEFAULT 'pending',
        createdAt INTEGER NOT NULL,
        lastAttemptAt INTEGER,
        attempts INTEGER NOT NULL DEFAULT 0,
        nextAttemptAt INTEGER NOT NULL DEFAULT 0,
        doneAt INTEGER,
        confirmedByLook INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS idx_refunds_state ON refunds(state, nextAttemptAt);
      CREATE INDEX IF NOT EXISTS idx_refunds_order ON refunds(orderId);

      CREATE TABLE IF NOT EXISTS timeline (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        orderId TEXT NOT NULL,
        at INTEGER NOT NULL,
        kind TEXT NOT NULL,
        text TEXT NOT NULL,
        data TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_timeline_order ON timeline(orderId, id);

      CREATE TABLE IF NOT EXISTS meta (
        k TEXT PRIMARY KEY,
        v TEXT
      );
    `);
  }
  tx(fn) {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const r = fn();
      this.db.exec("COMMIT");
      return r;
    } catch (e) {
      try {
        this.db.exec("ROLLBACK");
      } catch {}
      throw e;
    }
  }
  q(sql, ...params) {
    return this.db.query(sql).all(...params);
  }
  one(sql, ...params) {
    const r = this.db.query(sql).get(...params);
    return r ?? null;
  }
  run(sql, ...params) {
    return this.db.query(sql).run(...params);
  }
  tl(orderId, kind, text, data) {
    this.run("INSERT INTO timeline (orderId, at, kind, text, data) VALUES (?, ?, ?, ?, ?)", orderId, Date.now(), kind, text, data === undefined ? null : JSON.stringify(data));
  }
  stop() {
    if (this.stopped)
      return;
    this.stopped = true;
    if (this.tickTimer)
      clearInterval(this.tickTimer);
    if (this.probeTimer)
      clearTimeout(this.probeTimer);
    try {
      this.db.close();
    } catch {}
  }
  isStopped() {
    return this.stopped;
  }
  getOrderRow(id) {
    return this.one(`SELECT o.*,
        (SELECT COUNT(*) FROM refunds r WHERE r.orderId = o.id AND r.state = 'pending') AS pendingRefunds,
        (SELECT COALESCE(SUM(r.amountCents), 0) FROM refunds r WHERE r.orderId = o.id AND r.state = 'pending') AS pendingRefundCents,
        (SELECT MIN(r.createdAt) FROM refunds r WHERE r.orderId = o.id AND r.state = 'pending') AS oldestPendingRefundAt,
        (SELECT COUNT(*) FROM refunds r WHERE r.orderId = o.id AND r.state = 'done') AS doneRefunds
       FROM orders o WHERE o.id = ?`, id);
  }
  allOrdersWithPending() {
    return this.q(`SELECT o.*,
        (SELECT COUNT(*) FROM refunds r WHERE r.orderId = o.id AND r.state = 'pending') AS pendingRefunds,
        (SELECT COALESCE(SUM(r.amountCents), 0) FROM refunds r WHERE r.orderId = o.id AND r.state = 'pending') AS pendingRefundCents,
        (SELECT MIN(r.createdAt) FROM refunds r WHERE r.orderId = o.id AND r.state = 'pending') AS oldestPendingRefundAt,
        (SELECT COUNT(*) FROM refunds r WHERE r.orderId = o.id AND r.state = 'done') AS doneRefunds
       FROM orders o ORDER BY o.createdAt ASC, o.id ASC`);
  }
  messageFor(row) {
    if (row.status === "failed") {
      return "Payment refused \u2014 nothing was taken and your card was not charged.";
    }
    if (row.status === "paid") {
      const pending = row.pendingRefunds ?? 0;
      if (pending > 0) {
        return "Paid \u2014 Tollgate has your payment once. A duplicate charge is on its way back to your card.";
      }
      if (row.settledAt) {
        const refunded = row.doneRefunds ?? 0;
        if (refunded > 0) {
          return "Paid \u2014 Tollgate has your payment exactly once; the duplicate charge was returned to your card.";
        }
        return "Paid \u2014 Tollgate has your payment exactly once. Your kite is on its way.";
      }
      if (row.hadDuplicate) {
        return "Paid \u2014 Tollgate has your payment. We are checking its books and returning the extra charge.";
      }
      return "Paid \u2014 Tollgate has your payment. We are double-checking its books to make sure it happened only once.";
    }
    if (row.phase === "refused") {
      return "Tollgate said the card was refused, but we are checking its books before calling it failed. There is nothing you need to do, and pressing the button again is safe.";
    }
    if (row.phase === "charge") {
      if (row.lastOutcome === "busy" || row.lastOutcome === "down" || row.lastOutcome === "confirmed-absent") {
        return "Tollgate has not taken the payment. Your order is saved and we will try again automatically \u2014 there is nothing you need to do, and pressing the button again is safe.";
      }
      return "Your order is saved. We are sending the payment to Tollgate now \u2014 there is nothing you need to do, and pressing the button again is safe.";
    }
    if (row.phase === "inflight") {
      return "Your payment is with Tollgate now. If it is slow to answer, we will check Tollgate's books automatically \u2014 there is nothing you need to do, and pressing the button again is safe.";
    }
    return "We don't know yet whether Tollgate took the payment. We are checking its books automatically and will update this page \u2014 there is nothing you need to do, and pressing the button again is safe.";
  }
  stepFor(row, now, healthState = this.health.state) {
    if (row.status === "paid") {
      if (row.settledAt)
        return "Settled \u2014 one charge kept";
      if ((row.pendingRefunds ?? 0) > 0)
        return `Returning ${row.pendingRefunds} duplicate charge${row.pendingRefunds === 1 ? "" : "s"}`;
      if (row.waitUntil > now)
        return "Verifying books & refunds";
      return "Checking for duplicates";
    }
    if (row.status === "failed") {
      return "Refused \u2014 nothing taken";
    }
    switch (row.phase) {
      case "inflight":
        return "Waiting for Tollgate to answer";
      case "verify":
        if (healthState === "down") {
          return row.waitUntil > now ? "Waiting out the 8.5s safety window" : "Saved \u2014 books check waits for Tollgate";
        }
        return row.waitUntil > now ? "Waiting out the 8.5s safety window" : "Checking Tollgate's books";
      case "refused":
        if (healthState === "down")
          return "Saved \u2014 refusal check waits for Tollgate";
        return row.waitUntil > now ? "Waiting out the 8.5s safety window before checking the refusal" : "Confirming the refusal in the books";
      case "charge":
        if (healthState === "down")
          return "Saved \u2014 waiting for Tollgate to come back";
        return row.waitUntil > now ? "Waiting to try Tollgate again" : "Ready to send to Tollgate";
      default:
        return "Working";
    }
  }
  needsReasonFor(row, now, healthState) {
    if (row.status === "working") {
      const age = now - row.createdAt;
      if (age >= NEEDS_PERSON_MS)
        return `Waiting ${fmtWait(age)} on Tollgate`;
      if (healthState === "healthy" && age >= HEALTHY_STUCK_MS)
        return `Unresolved ${fmtWait(age)} while Tollgate is answering`;
    }
    if (row.status === "paid") {
      if ((row.pendingRefunds ?? 0) > 0 && row.oldestPendingRefundAt) {
        const age = now - row.oldestPendingRefundAt;
        if (age >= NEEDS_PERSON_MS)
          return `Duplicate refund pending ${fmtWait(age)}`;
      }
      if (!row.settledAt && row.paidAt && healthState === "healthy" && now - row.paidAt >= NEEDS_PERSON_MS) {
        return `Final books check unfinished for ${fmtWait(now - row.paidAt)}`;
      }
    }
    return null;
  }
  brief(row, now, healthState) {
    const needsReason = this.needsReasonFor(row, now, healthState);
    return {
      id: row.id,
      key: row.key,
      customer: row.customer,
      item: row.item,
      amountCents: row.amountCents,
      cardMasked: maskCard(row.card),
      status: row.status,
      message: this.messageFor(row),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      paidAt: row.paidAt,
      resolvedAt: row.resolvedAt,
      settledAt: row.settledAt,
      waitingMs: row.status === "working" ? Math.max(0, now - row.createdAt) : 0,
      amountInDoubtCents: row.status === "working" ? row.amountCents : 0,
      pendingRefunds: row.pendingRefunds ?? 0,
      pendingRefundCents: row.pendingRefundCents ?? 0,
      doneRefunds: row.doneRefunds ?? 0,
      hadDuplicate: !!row.hadDuplicate,
      falseDeclineRecovered: !!row.falseDeclineRecovered,
      timeoutRecovered: !!row.timeoutRecovered,
      needsPerson: !!needsReason,
      needsReason,
      phase: row.phase,
      step: this.stepFor(row, now, healthState)
    };
  }
  createOrder(input) {
    const existing = this.one("SELECT * FROM orders WHERE key = ?", input.key);
    if (existing) {
      return { id: existing.id, status: existing.status };
    }
    const now = Date.now();
    let id;
    if (this.deterministicIds) {
      this.idCounter += 1;
      id = `ord_film_${String(this.idCounter).padStart(4, "0")}`;
    } else {
      id = `ord_${randomUUID().replace(/-/g, "").slice(0, 16)}`;
    }
    try {
      this.tx(() => {
        this.run(`INSERT INTO orders (id, key, customer, item, card, amountCents, status, phase, waitUntil, createdAt, updatedAt)
           VALUES (?, ?, ?, ?, ?, ?, 'working', 'charge', 0, ?, ?)`, id, input.key, input.customer, input.item, input.card, input.amountCents, now, now);
        this.tl(id, "order.created", `Order taken \u2014 ${input.item} for ${input.customer}, ${money(input.amountCents)}, card ${maskCard(input.card)}. Saved safely before talking to Tollgate.`, { key: input.key, amountCents: input.amountCents });
      });
    } catch (e) {
      const again = this.one("SELECT * FROM orders WHERE key = ?", input.key);
      if (again)
        return { id: again.id, status: again.status };
      throw e;
    }
    return { id, status: "working" };
  }
  getOrderBasicByKey(key) {
    const found = this.one("SELECT * FROM orders WHERE key = ?", key);
    if (!found)
      return null;
    const row = this.getOrderRow(found.id);
    if (!row)
      return null;
    return { id: row.id, key: row.key, status: row.status, message: this.messageFor(row) };
  }
  getOrderBasic(id) {
    const row = this.getOrderRow(id);
    if (!row)
      return null;
    return { id: row.id, key: row.key, status: row.status, message: this.messageFor(row) };
  }
  getAllOrdersBasic() {
    return this.allOrdersWithPending().map((row) => ({
      id: row.id,
      key: row.key,
      status: row.status,
      message: this.messageFor(row)
    }));
  }
  getOrderDetail(id) {
    const row = this.getOrderRow(id);
    if (!row)
      return null;
    const now = Date.now();
    const tl = this.q("SELECT id, at, kind, text, data FROM timeline WHERE orderId = ? ORDER BY id ASC", id).map((t) => ({
      ...t,
      data: t.data ? parseJsonSafe(t.data) : null
    }));
    const charges = this.q("SELECT id, amountCents, keeper, status, discoveredAt, updatedAt FROM charges WHERE orderId = ? ORDER BY discoveredAt ASC, id ASC", id);
    const refunds = this.q("SELECT chargeId, amountCents, state, attempts, createdAt, lastAttemptAt, doneAt, confirmedByLook FROM refunds WHERE orderId = ? ORDER BY createdAt ASC, chargeId ASC", id);
    const healthState = this.health.state;
    return {
      order: this.brief(row, now, healthState),
      timeline: tl,
      charges,
      refunds
    };
  }
  getShop() {
    const now = Date.now();
    const rows = this.allOrdersWithPending();
    const healthState = this.health.state;
    let workingCents = 0;
    let workingOldestMs = 0;
    let paidCents = 0;
    const working = [];
    const recent = [];
    const needs = [];
    for (const row of rows) {
      if (row.status === "working") {
        workingCents += row.amountCents;
        workingOldestMs = Math.max(workingOldestMs, now - row.createdAt);
        working.push(this.brief(row, now, healthState));
      } else if (row.status === "paid") {
        paidCents += row.amountCents;
      }
      const reason = this.needsReasonFor(row, now, healthState);
      if (reason)
        needs.push(this.brief(row, now, healthState));
    }
    working.sort((a, b) => a.createdAt - b.createdAt);
    const resolved = rows.filter((r) => r.status !== "working").sort((a, b) => (b.resolvedAt ?? b.updatedAt) - (a.resolvedAt ?? a.updatedAt)).slice(0, 12).map((r) => this.brief(r, now, healthState));
    const refundDone = this.one("SELECT COUNT(*) AS cnt, COALESCE(SUM(amountCents), 0) AS cents FROM refunds WHERE state = 'done'") ?? {
      cnt: 0,
      cents: 0
    };
    const refundPending = this.one("SELECT COUNT(*) AS cnt, COALESCE(SUM(amountCents), 0) AS cents FROM refunds WHERE state = 'pending'") ?? {
      cnt: 0,
      cents: 0
    };
    let falseDeclines = 0;
    let falseDeclineCents = 0;
    let timeouts = 0;
    let duplicatesDetected = 0;
    for (const row of rows) {
      if (row.falseDeclineRecovered) {
        falseDeclines++;
        falseDeclineCents += row.amountCents;
      }
      if (row.timeoutRecovered)
        timeouts++;
      if (row.hadDuplicate)
        duplicatesDetected++;
    }
    const correctionRows = rows.filter((r) => r.hadDuplicate || r.falseDeclineRecovered || r.timeoutRecovered).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 20).map((r) => this.brief(r, now, healthState));
    return {
      now,
      vendor: this.publicHealth(),
      corrections: correctionRows,
      counts: {
        working: working.length,
        paid: rows.filter((r) => r.status === "paid").length,
        failed: rows.filter((r) => r.status === "failed").length,
        total: rows.length
      },
      money: {
        inDoubtCents: workingCents,
        paidCents,
        refundedCents: Number(refundDone.cents ?? 0),
        refundPendingCents: Number(refundPending.cents ?? 0)
      },
      working: {
        count: working.length,
        amountCents: workingCents,
        oldestMs: workingOldestMs,
        orders: working.slice(0, 100)
      },
      putRight: {
        duplicatesReturned: Number(refundDone.cnt ?? 0),
        duplicatesReturnedCents: Number(refundDone.cents ?? 0),
        duplicatesPending: Number(refundPending.cnt ?? 0),
        duplicatesPendingCents: Number(refundPending.cents ?? 0),
        duplicatesDetected,
        falseDeclinesRecovered: falseDeclines,
        falseDeclinesRecoveredCents: falseDeclineCents,
        timeoutsRecovered: timeouts
      },
      needsPerson: {
        count: needs.length,
        orders: needs.slice(0, 50)
      },
      recent: resolved
    };
  }
  getShopOrders(view) {
    const now = Date.now();
    const healthState = this.health.state;
    const rows = this.allOrdersWithPending();
    let filtered;
    switch (view) {
      case "working":
      case "in-doubt":
        filtered = rows.filter((r) => r.status === "working");
        break;
      case "paid":
        filtered = rows.filter((r) => r.status === "paid");
        break;
      case "failed":
        filtered = rows.filter((r) => r.status === "failed");
        break;
      case "needs-person":
        filtered = rows.filter((r) => !!this.needsReasonFor(r, now, healthState));
        break;
      case "duplicates":
        filtered = rows.filter((r) => !!r.hadDuplicate);
        break;
      case "refunds-pending":
        filtered = rows.filter((r) => (r.pendingRefunds ?? 0) > 0);
        break;
      case "refunded":
        filtered = rows.filter((r) => (r.doneRefunds ?? 0) > 0);
        break;
      case "false-declines":
        filtered = rows.filter((r) => !!r.falseDeclineRecovered);
        break;
      case "timeouts":
        filtered = rows.filter((r) => !!r.timeoutRecovered);
        break;
      case "settled":
        filtered = rows.filter((r) => r.status === "paid" && !!r.settledAt);
        break;
      case "fixed":
        filtered = rows.filter((r) => r.hadDuplicate || r.falseDeclineRecovered || r.timeoutRecovered);
        break;
      default:
        filtered = rows;
    }
    const mapped = filtered.map((r) => this.brief(r, now, healthState));
    if (view === "working" || view === "in-doubt" || view === "needs-person") {
      mapped.sort((a, b) => a.createdAt - b.createdAt);
    } else if (view === "all") {
      mapped.sort((a, b) => a.createdAt - b.createdAt);
    } else {
      mapped.sort((a, b) => (b.resolvedAt ?? b.updatedAt) - (a.resolvedAt ?? a.updatedAt));
    }
    return mapped;
  }
  handleVendorEvent(body) {
    if (this.stopped)
      return;
    if (!body || typeof body !== "object")
      return;
    const ref = typeof body.reference === "string" ? body.reference : "";
    const event = typeof body.event === "string" ? body.event : "unknown";
    const chargeId = typeof body.id === "string" ? body.id : "";
    if (!ref)
      return;
    const row = this.one("SELECT * FROM orders WHERE id = ?", ref);
    if (!row)
      return;
    const now = Date.now();
    try {
      this.tx(() => {
        this.tl(ref, "vendor.event", `Tollgate event received: ${event}${chargeId ? ` for ${chargeId}` : ""} (a hint only \u2014 we verify in its books and never trust events).`, { event, id: chargeId });
        if (row.status === "working" && (row.phase === "verify" || row.phase === "refused")) {
          const pointlessDeclineHint = row.phase === "refused" && event === "charge.declined";
          if (!pointlessDeclineHint && now >= (row.lastAttemptAt ?? 0) + 500 && !this.lookInFlight.has(ref)) {
            this.run("UPDATE orders SET waitUntil = ?, updatedAt = ? WHERE id = ?", now, now, ref);
          }
        } else if (row.status === "paid" && row.phase === "settling" && !row.settledAt) {
          if (now >= (row.lastLookAt ?? 0) + 700 && !this.lookInFlight.has(ref)) {
            this.run("UPDATE orders SET waitUntil = ?, updatedAt = ? WHERE id = ?", now, now, ref);
          }
        }
      });
    } catch (e) {
      console.error(`[${this.label}] event log error`, e);
    }
  }
  async probeLoop() {
    if (this.stopped)
      return;
    const started = Date.now();
    let ok = false;
    let code = null;
    let ms = null;
    try {
      const res = await fetch(`${this.vendorUrl}/charges`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
        signal: AbortSignal.timeout(PROBE_TIMEOUT_MS)
      });
      await res.text().catch(() => "");
      code = String(res.status);
      ms = Date.now() - started;
      ok = res.status >= 200 && res.status < 300 ? true : res.status >= 400 && res.status < 500 && res.status !== 429;
    } catch (e) {
      const elapsed = Date.now() - started;
      code = elapsed >= PROBE_TIMEOUT_MS - 80 ? "timeout" : "network";
    }
    if (this.stopped)
      return;
    this.applyProbe(ok, code, ms);
    this.probeTimer = setTimeout(() => {
      this.probeLoop();
    }, 550);
  }
  applyProbe(ok, code, ms) {
    const now = Date.now();
    const h = this.health;
    h.lastProbeAt = now;
    let nextState;
    if (ok) {
      h.consecutiveFails = 0;
      h.lastOkAt = now;
      h.latencyMs = ms;
      h.lastCode = code;
      nextState = "healthy";
    } else {
      h.consecutiveFails += 1;
      h.latencyMs = null;
      h.lastCode = code;
      if (code === "503")
        nextState = "down";
      else if (code === "timeout" && h.consecutiveFails >= 2)
        nextState = "down";
      else if (h.consecutiveFails >= 4)
        nextState = "down";
      else
        nextState = "flaky";
    }
    if (h.state !== nextState) {
      h.state = nextState;
      h.since = now;
    }
    h.recent.push({ t: now, ok, ms: ok ? ms : null, code, state: nextState });
    if (h.recent.length > 100)
      h.recent.shift();
  }
  publicHealth() {
    const h = this.health;
    const cutoff = Date.now() - 65000;
    return {
      state: h.state,
      since: h.since,
      lastProbeAt: h.lastProbeAt,
      lastOkAt: h.lastOkAt,
      latencyMs: h.latencyMs,
      consecutiveFails: h.consecutiveFails,
      lastCode: h.lastCode,
      recent: h.recent.filter((r) => r.t >= cutoff)
    };
  }
  retryBackoff(attempts, base = 150, cap = 1000) {
    return Math.min(cap, base * 2 ** Math.min(Math.max(0, attempts - 1), 4));
  }
  lookBackoff(fails) {
    return Math.min(1000, 200 * 2 ** Math.min(Math.max(0, fails - 1), 4));
  }
  tick() {
    if (this.stopped)
      return;
    if (this.health.state === "down")
      return;
    const now = Date.now();
    if (this.activeTotal < MAX_TOTAL && this.activeRefund < MAX_REFUND) {
      const refunds = this.q(`SELECT r.*, o.status AS orderStatus, o.phase AS orderPhase
         FROM refunds r JOIN orders o ON o.id = r.orderId
         WHERE r.state = 'pending' AND r.nextAttemptAt <= ?
         ORDER BY r.createdAt ASC LIMIT 32`, now);
      for (const r of refunds) {
        if (this.activeTotal >= MAX_TOTAL || this.activeRefund >= MAX_REFUND)
          break;
        if (this.refundInFlight.has(r.chargeId))
          continue;
        this.launchRefund(r);
      }
    }
    if (this.activeTotal < MAX_TOTAL) {
      const due = this.q(`SELECT * FROM orders
         WHERE status = 'working' AND phase IN ('charge','verify','refused') AND waitUntil <= ?
         ORDER BY createdAt ASC LIMIT 64`, now);
      for (const o of due) {
        if (this.activeTotal >= MAX_TOTAL)
          break;
        if (o.phase === "charge") {
          if (this.activeCharge >= MAX_CHARGE)
            continue;
          if (this.chargeInFlight.has(o.id) || this.lookInFlight.has(o.id))
            continue;
          this.launchCharge(o);
        } else {
          if (this.activeLook >= MAX_LOOK)
            continue;
          if (this.lookInFlight.has(o.id) || this.chargeInFlight.has(o.id))
            continue;
          this.launchLook(o.id, o.phase);
        }
      }
    }
    if (this.activeTotal < MAX_TOTAL && this.activeLook < MAX_LOOK) {
      const settling = this.q(`SELECT * FROM orders
         WHERE status = 'paid' AND phase = 'settling' AND settledAt IS NULL AND waitUntil <= ?
         ORDER BY paidAt ASC LIMIT 32`, now);
      for (const o of settling) {
        if (this.activeTotal >= MAX_TOTAL || this.activeLook >= MAX_LOOK)
          break;
        if (this.lookInFlight.has(o.id))
          continue;
        this.launchLook(o.id, "settling");
      }
    }
  }
  launchCharge(order) {
    if (this.chargeInFlight.has(order.id))
      return;
    const startedAt = Date.now();
    let attemptNo = 0;
    let ok = false;
    try {
      this.tx(() => {
        const cur = this.one("SELECT * FROM orders WHERE id = ?", order.id);
        if (!cur || cur.status !== "working" || cur.phase !== "charge")
          return;
        attemptNo = cur.attempts + 1;
        this.run(`UPDATE orders SET attempts = ?, phase = 'inflight', lastAttemptAt = ?, lastOutcome = 'pending', waitUntil = 0, lookFails = 0, updatedAt = ? WHERE id = ?`, attemptNo, startedAt, startedAt, order.id);
        this.tl(order.id, "charge.sent", `\u2192 Tollgate: POST /charges (attempt #${attemptNo}) \u2014 reference ${order.id}, ${money(order.amountCents)}, card ${maskCard(order.card)}.`, { attempt: attemptNo, amountCents: order.amountCents });
        ok = true;
      });
    } catch (e) {
      console.error(`[${this.label}] launchCharge persist error`, e);
    }
    if (!ok)
      return;
    this.chargeInFlight.add(order.id);
    this.activeCharge++;
    this.activeTotal++;
    (async () => {
      let result = { elapsed: 0 };
      const t0 = Date.now();
      try {
        const res = await fetch(`${this.vendorUrl}/charges`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ reference: order.id, card: order.card, amountCents: order.amountCents }),
          signal: AbortSignal.timeout(CHARGE_TIMEOUT_MS)
        });
        const text = await res.text().catch(() => "");
        result = { status: res.status, body: parseJsonSafe(text), elapsed: Date.now() - t0 };
      } catch (e) {
        const elapsed = Date.now() - t0;
        const timedOut = e?.name === "TimeoutError" || e?.name === "AbortError" || elapsed >= CHARGE_TIMEOUT_MS - 100;
        result = { error: timedOut ? "timeout" : "network", elapsed };
      }
      try {
        if (!this.stopped)
          this.handleChargeResult(order.id, startedAt, attemptNo, result);
      } catch (e) {
        console.error(`[${this.label}] handleChargeResult error`, e);
      } finally {
        this.chargeInFlight.delete(order.id);
        this.activeCharge--;
        this.activeTotal--;
      }
    })();
  }
  handleChargeResult(orderId, startedAt, attemptNo, result) {
    if (this.stopped)
      return;
    const now = Date.now();
    this.tx(() => {
      const row = this.one("SELECT * FROM orders WHERE id = ?", orderId);
      if (!row)
        return;
      if (row.status !== "working" || row.phase !== "inflight" || row.attempts !== attemptNo) {
        this.tl(orderId, "internal.note", `A late answer for attempt #${attemptNo} arrived after the order had moved on; ignored.`);
        return;
      }
      if (result.error) {
        this.run(`UPDATE orders SET phase = 'verify', lastOutcome = 'ambiguous', hadAmbiguous = 1, waitUntil = ?, updatedAt = ? WHERE id = ?`, startedAt + ABSENT_CONFIRM_MS, now, orderId);
        if (result.error === "timeout") {
          this.tl(orderId, "charge.timeout", `\u2715 No answer from Tollgate within ${CHARGE_TIMEOUT_MS / 1000}s (attempt #${attemptNo}). It may still take the money for up to 6 seconds after we sent it, so nothing else will be sent until we check its books.`, { attempt: attemptNo });
        } else {
          this.tl(orderId, "charge.error", `\u2715 Request to Tollgate failed before an answer (attempt #${attemptNo}). Whether it arrived is unknown; we will check its books before trying again.`, { attempt: attemptNo });
        }
        return;
      }
      const status = result.status ?? 0;
      const body = result.body;
      if (status === 201) {
        const chargeId = body && typeof body.id === "string" ? body.id : `unknown_${randomUUID().slice(0, 8)}`;
        const amount = body && Number.isFinite(Number(body.amountCents)) ? Number(body.amountCents) : row.amountCents;
        const existing = this.one("SELECT * FROM charges WHERE id = ?", chargeId);
        if (!existing) {
          const anyKeeper = this.one("SELECT id FROM charges WHERE orderId = ? AND keeper = 1", orderId);
          this.run("INSERT INTO charges (id, orderId, amountCents, keeper, status, discoveredAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?)", chargeId, orderId, amount, anyKeeper ? 0 : 1, "paid", now, now);
        }
        this.run(`UPDATE orders SET status = 'paid', paidAt = ?, phase = 'settling', waitUntil = ?, lastOutcome = 'success', lookFails = 0, updatedAt = ? WHERE id = ?`, now, now, now, orderId);
        this.tl(orderId, "charge.response", `\u2190 Tollgate answered 201: charge ${chargeId} is paid (${money(amount)}).`, {
          attempt: attemptNo,
          status: 201,
          chargeId
        });
        this.tl(orderId, "decision", `Decision: PAID \u2014 Tollgate confirmed charge ${chargeId}. It can create a duplicate silently, so we will check its books and return any extra charge.`, { decision: "paid", reason: "201-response", chargeId });
      } else if (status === 402) {
        const reason = body && body.reason ? String(body.reason) : "card refused";
        this.run(`UPDATE orders SET phase = 'refused', lastOutcome = 'declined', had402 = 1, waitUntil = ?, updatedAt = ? WHERE id = ?`, startedAt + ABSENT_CONFIRM_MS, now, orderId);
        this.tl(orderId, "charge.response", `\u2190 Tollgate answered 402: declined (${reason}).`, { attempt: attemptNo, status: 402 });
        this.tl(orderId, "note", "Not calling it failed yet \u2014 Tollgate has been wrong about a 402 before, so we will check its books after the 8.5s safety window.");
      } else if (status === 429) {
        const wait = this.retryBackoff(attemptNo, 150, 1000);
        this.run(`UPDATE orders SET phase = 'charge', lastOutcome = 'busy', waitUntil = ?, updatedAt = ? WHERE id = ?`, now + wait, now, orderId);
        this.tl(orderId, "charge.response", `\u2190 Tollgate answered 429: busy \u2014 nothing was charged. Will try again in ${wait}ms.`, {
          attempt: attemptNo,
          status: 429
        });
      } else if (status === 503) {
        const wait = this.retryBackoff(attemptNo, 150, 1000);
        this.run(`UPDATE orders SET phase = 'charge', lastOutcome = 'down', waitUntil = ?, updatedAt = ? WHERE id = ?`, now + wait, now, orderId);
        this.tl(orderId, "charge.response", `\u2190 Tollgate answered 503: down \u2014 nothing was charged. Will try again in ${wait}ms.`, {
          attempt: attemptNo,
          status: 503
        });
      } else {
        this.run(`UPDATE orders SET phase = 'verify', lastOutcome = 'ambiguous', hadAmbiguous = 1, waitUntil = ?, updatedAt = ? WHERE id = ?`, startedAt + ABSENT_CONFIRM_MS, now, orderId);
        this.tl(orderId, "charge.response", `\u2190 Tollgate answered ${status}${status === 500 ? " (internal error)" : ""}: outcome unknown \u2014 a 500 can happen after taking the money. Nothing will be retried until we check its books after the safety window.`, { attempt: attemptNo, status });
      }
    });
  }
  launchLook(orderId, purpose) {
    if (this.lookInFlight.has(orderId))
      return;
    const startedAt = Date.now();
    this.lookInFlight.add(orderId);
    this.activeLook++;
    this.activeTotal++;
    try {
      this.tl(orderId, "look.sent", `\u2192 Tollgate: GET /charges?reference=${orderId} \u2014 reading the books (${purpose === "settling" ? "checking for duplicates & refunds" : purpose === "refused" ? "confirming the refusal" : "checking what happened"}).`, { purpose });
    } catch {}
    (async () => {
      let result = { elapsed: 0 };
      const t0 = Date.now();
      try {
        const res = await fetch(`${this.vendorUrl}/charges?reference=${encodeURIComponent(orderId)}`, {
          method: "GET",
          headers: { accept: "application/json" },
          signal: AbortSignal.timeout(LOOK_TIMEOUT_MS)
        });
        const text = await res.text().catch(() => "");
        result = { status: res.status, body: parseJsonSafe(text), elapsed: Date.now() - t0 };
      } catch (e) {
        const elapsed = Date.now() - t0;
        const timedOut = e?.name === "TimeoutError" || e?.name === "AbortError" || elapsed >= LOOK_TIMEOUT_MS - 100;
        result = { error: timedOut ? "timeout" : "network", elapsed };
      }
      try {
        if (!this.stopped)
          this.handleLookResult(orderId, purpose, startedAt, result);
      } catch (e) {
        console.error(`[${this.label}] handleLookResult error`, e);
      } finally {
        this.lookInFlight.delete(orderId);
        this.activeLook--;
        this.activeTotal--;
      }
    })();
  }
  handleLookResult(orderId, purpose, startedAt, result) {
    if (this.stopped)
      return;
    const now = Date.now();
    const failed = !!result.error || result.status !== 200 || !Array.isArray(result.body);
    if (failed) {
      this.tx(() => {
        const row = this.one("SELECT * FROM orders WHERE id = ?", orderId);
        if (!row)
          return;
        if (row.status === "failed" || row.status === "paid" && row.settledAt)
          return;
        const fails = (row.lookFails ?? 0) + 1;
        const wait = this.lookBackoff(fails);
        this.run("UPDATE orders SET lookFails = ?, waitUntil = ?, updatedAt = ? WHERE id = ?", fails, now + wait, now, orderId);
        let why;
        if (result.error === "timeout") {
          why = `\u2715 No answer from Tollgate's books within ${LOOK_TIMEOUT_MS / 1000}s. Nothing learned; will look again in ${wait}ms.`;
        } else if (result.error) {
          why = `\u2715 Books check could not reach Tollgate. Nothing learned; will look again in ${wait}ms.`;
        } else if (result.status === 500) {
          why = `\u2190 Tollgate answered 500 to the books check; nothing learned. Will look again in ${wait}ms.`;
        } else if (result.status === 503) {
          why = `\u2190 Tollgate answered 503 (down) to the books check; nothing learned. Will look again in ${wait}ms.`;
        } else {
          why = `\u2190 Tollgate answered ${result.status} to the books check; nothing learned. Will look again in ${wait}ms.`;
        }
        this.tl(orderId, "look.failed", why, { purpose, error: result.error ?? null, status: result.status ?? null });
      });
      return;
    }
    const list = result.body;
    this.tx(() => {
      const row = this.one("SELECT * FROM orders WHERE id = ?", orderId);
      if (!row)
        return;
      if (row.status === "failed" || row.status === "paid" && row.settledAt)
        return;
      const lastAttemptAt = row.lastAttemptAt ?? 0;
      const safe = lastAttemptAt > 0 && startedAt >= lastAttemptAt + ABSENT_CONFIRM_MS;
      const elapsedSinceAttempt = lastAttemptAt ? Math.max(0, startedAt - lastAttemptAt) : 0;
      if (list.length === 0) {
        this.tl(orderId, "look.result", `\u2190 Tollgate's books show 0 charges for ${orderId} (${Math.round(elapsedSinceAttempt)}ms after our last attempt${safe ? "; past the 8.5s safety window, so this is conclusive" : " \u2014 too early to rule out a late charge"}).`, { count: 0, safe, purpose });
      } else {
        const parts = list.map((c) => {
          const id = String(c?.id ?? "?");
          const st = c?.status === "refunded" ? "refunded" : "paid";
          const amt = Number(c?.amountCents);
          return `${id}: ${st}${Number.isFinite(amt) ? ` (${money(amt)})` : ""}`;
        });
        this.tl(orderId, "look.result", `\u2190 Tollgate's books show ${list.length} charge${list.length === 1 ? "" : "s"}: ${parts.join(", ")} (${Math.round(elapsedSinceAttempt)}ms after our last attempt${safe ? "; past the safety window, so complete" : ""}).`, { count: list.length, safe, purpose });
      }
      for (const c of list) {
        if (!c || typeof c.id !== "string" || !c.id)
          continue;
        const st = c.status === "refunded" ? "refunded" : "paid";
        const amt = Number.isFinite(Number(c.amountCents)) ? Number(c.amountCents) : row.amountCents;
        const existing = this.one("SELECT * FROM charges WHERE id = ?", c.id);
        if (!existing) {
          this.run("INSERT INTO charges (id, orderId, amountCents, keeper, status, discoveredAt, updatedAt) VALUES (?, ?, ?, 0, ?, ?, ?)", c.id, orderId, amt, st, now, now);
        } else {
          if (existing.status !== st || existing.amountCents !== amt) {
            this.run("UPDATE charges SET status = ?, amountCents = ?, updatedAt = ? WHERE id = ?", st, amt, now, c.id);
          }
        }
      }
      const charges = this.q("SELECT * FROM charges WHERE orderId = ? ORDER BY discoveredAt ASC, id ASC", orderId);
      if (charges.length > 0) {
        let keeperId = null;
        for (const c of charges) {
          if (c.keeper === 1) {
            keeperId = c.id;
            break;
          }
        }
        if (!keeperId) {
          keeperId = charges[0].id;
          this.run("UPDATE charges SET keeper = CASE WHEN id = ? THEN 1 ELSE 0 END, updatedAt = ? WHERE orderId = ?", keeperId, now, orderId);
        }
        for (const c of charges) {
          c.keeper = c.id === keeperId ? 1 : 0;
          if (c.keeper === 1)
            continue;
          const refund = this.one("SELECT * FROM refunds WHERE chargeId = ?", c.id);
          if (!refund) {
            this.run("UPDATE orders SET hadDuplicate = 1, updatedAt = ? WHERE id = ?", now, orderId);
            this.run(`INSERT INTO refunds (chargeId, orderId, amountCents, state, createdAt, attempts, nextAttemptAt)
               VALUES (?, ?, ?, 'pending', ?, 0, ?)`, c.id, orderId, c.amountCents, now, now);
            this.tl(orderId, "decision", `Decision: keep charge ${keeperId}; duplicate charge ${c.id} (${money(c.amountCents)}) will be refunded automatically.`, { decision: "refund-duplicate", keeper: keeperId, refundCharge: c.id });
          } else if (c.status === "refunded") {
            if (refund.state !== "done") {
              this.run("UPDATE refunds SET state = ?, doneAt = ?, confirmedByLook = 1 WHERE chargeId = ?", "done", now, c.id);
              this.tl(orderId, "refund.result", `\u2190 Books confirm duplicate charge ${c.id} is refunded.`, { chargeId: c.id, via: "look" });
            } else if (!refund.confirmedByLook) {
              this.run("UPDATE refunds SET confirmedByLook = 1 WHERE chargeId = ?", c.id);
              this.tl(orderId, "refund.result", `\u2190 Books confirm duplicate charge ${c.id} is refunded.`, { chargeId: c.id, via: "look" });
            }
          } else {
            if (refund.state === "done") {
              if (startedAt >= (refund.doneAt ?? 0) + 2500) {
                this.run("UPDATE refunds SET state = ?, confirmedByLook = 0, nextAttemptAt = ?, doneAt = NULL WHERE chargeId = ?", "pending", now, c.id);
                this.tl(orderId, "note", `Books still show ${c.id} as paid after a refund confirmation; re-opening the refund.`, { chargeId: c.id });
              }
            }
          }
        }
      }
      const pendingRefundRow = this.one("SELECT COUNT(*) AS cnt, COALESCE(SUM(amountCents), 0) AS cents FROM refunds WHERE orderId = ? AND state = 'pending'", orderId);
      const pendingCount = Number(pendingRefundRow?.cnt ?? 0);
      const doneUnconfirmed = this.one("SELECT COUNT(*) AS cnt FROM refunds WHERE orderId = ? AND state = 'done' AND confirmedByLook = 0", orderId);
      const unconfirmedCount = Number(doneUnconfirmed?.cnt ?? 0);
      if (charges.length > 0) {
        if (row.status === "working") {
          const wasRefused = row.phase === "refused";
          const wasAmbiguous = row.phase === "verify" || row.lastOutcome === "ambiguous";
          const keeper = charges.find((c) => c.keeper === 1) ?? charges[0];
          this.run(`UPDATE orders SET status = 'paid', paidAt = ?, phase = 'settling', waitUntil = ?,
               falseDeclineRecovered = CASE WHEN ? THEN 1 ELSE falseDeclineRecovered END,
               timeoutRecovered = CASE WHEN ? THEN 1 ELSE timeoutRecovered END,
               lookFails = 0, lastLookAt = ?, updatedAt = ? WHERE id = ?`, now, now, wasRefused ? 1 : 0, wasAmbiguous && !wasRefused ? 1 : 0, startedAt, now, orderId);
          const why = wasRefused ? "Tollgate had said the card was refused, but its books show the charge \u2014 false decline caught." : wasAmbiguous ? "The earlier request timed out or errored, yet the books show the charge \u2014 found without retrying blindly." : "Confirmed in the books.";
          this.tl(orderId, "decision", `Decision: PAID \u2014 Tollgate's books show charge ${keeper.id}. ${why}`, { decision: "paid", reason: wasRefused ? "false-decline-recovered" : wasAmbiguous ? "ambiguous-recovered" : "books", chargeId: keeper.id });
        }
        const fresh = this.one("SELECT * FROM orders WHERE id = ?", orderId);
        if (fresh.status === "paid") {
          const refunds = this.q("SELECT * FROM refunds WHERE orderId = ?", orderId);
          const allConfirmed = refunds.every((r) => r.state === "done" && r.confirmedByLook === 1);
          const keeperPaid = charges.some((c) => c.keeper === 1 && c.status === "paid");
          if (safe && pendingCount === 0 && unconfirmedCount === 0 && allConfirmed && keeperPaid) {
            const nExtra = refunds.length;
            this.run(`UPDATE orders SET phase = 'settled', settledAt = ?, waitUntil = 0, refundDoneAt = ?, lookFails = 0, lastLookAt = ?, updatedAt = ? WHERE id = ?`, now, now, startedAt, now, orderId);
            const keeper = charges.find((c) => c.keeper === 1);
            this.tl(orderId, "decision", nExtra > 0 ? `Decision: SETTLED \u2014 one charge kept (${keeper?.id ?? "?"}), ${nExtra} duplicate charge${nExtra === 1 ? "" : "s"} returned. The books are clean.` : `Decision: SETTLED \u2014 Tollgate's books confirm exactly one charge (${keeper?.id ?? "?"}). The books are clean.`, { decision: "settled", keeper: keeper?.id ?? null, refunded: nExtra });
          } else {
            let waitUntil;
            if (!safe) {
              waitUntil = lastAttemptAt + ABSENT_CONFIRM_MS;
            } else if (pendingCount > 0) {
              waitUntil = now + 1500;
            } else if (unconfirmedCount > 0) {
              const oldestUnconfirmed = this.one("SELECT MIN(doneAt) AS d FROM refunds WHERE orderId = ? AND state = 'done' AND confirmedByLook = 0", orderId);
              waitUntil = Math.max(now + 300, (oldestUnconfirmed?.d ?? now) + 2300);
            } else {
              waitUntil = now + 1000;
            }
            this.run("UPDATE orders SET phase = ?, waitUntil = ?, lookFails = 0, lastLookAt = ?, updatedAt = ? WHERE id = ?", fresh.phase === "settling" ? "settling" : "settling", waitUntil, startedAt, now, orderId);
          }
        }
        return;
      }
      if (row.status === "working") {
        if (row.phase === "refused") {
          if (safe) {
            this.run(`UPDATE orders SET status = 'failed', phase = 'done', resolvedAt = ?, waitUntil = 0, lookFails = 0, lastLookAt = ?, updatedAt = ? WHERE id = ?`, now, startedAt, now, orderId);
            this.tl(orderId, "decision", "Decision: FAILED \u2014 the card was refused and Tollgate's books show no charge after the safety window. Nothing was taken; the customer was not charged.", { decision: "failed", reason: "declined-and-no-charge" });
          } else {
            this.run("UPDATE orders SET waitUntil = ?, lookFails = 0, lastLookAt = ?, updatedAt = ? WHERE id = ?", lastAttemptAt + ABSENT_CONFIRM_MS, startedAt, now, orderId);
          }
        } else {
          if (safe) {
            this.run(`UPDATE orders SET phase = 'charge', lastOutcome = 'confirmed-absent', waitUntil = ?, lookFails = 0, lastLookAt = ?, updatedAt = ? WHERE id = ?`, now, startedAt, now, orderId);
            this.tl(orderId, "decision", "Decision: no charge exists for the last request, so nothing was taken. It is safe to try the card again.", { decision: "retry-safe" });
          } else {
            this.run("UPDATE orders SET waitUntil = ?, lookFails = 0, lastLookAt = ?, updatedAt = ? WHERE id = ?", lastAttemptAt + ABSENT_CONFIRM_MS, startedAt, now, orderId);
          }
        }
        return;
      }
      if (row.status === "paid") {
        const waitUntil = safe ? now + 1000 : lastAttemptAt + ABSENT_CONFIRM_MS;
        this.run("UPDATE orders SET waitUntil = ?, lookFails = 0, lastLookAt = ?, updatedAt = ? WHERE id = ?", waitUntil, startedAt, now, orderId);
      }
    });
  }
  launchRefund(r) {
    if (this.refundInFlight.has(r.chargeId))
      return;
    const startedAt = Date.now();
    this.refundInFlight.add(r.chargeId);
    this.activeRefund++;
    this.activeTotal++;
    try {
      this.tx(() => {
        const cur = this.one("SELECT * FROM refunds WHERE chargeId = ?", r.chargeId);
        if (!cur || cur.state !== "pending")
          return;
        this.run("UPDATE refunds SET attempts = attempts + 1, lastAttemptAt = ? WHERE chargeId = ?", startedAt, r.chargeId);
        this.tl(r.orderId, "refund.sent", `\u2192 Tollgate: POST /charges/${r.chargeId}/refund (duplicate ${money(cur.amountCents)}, attempt #${cur.attempts + 1}).`, { chargeId: r.chargeId, attempt: cur.attempts + 1 });
      });
    } catch {}
    (async () => {
      let result = { elapsed: 0 };
      const t0 = Date.now();
      try {
        const res = await fetch(`${this.vendorUrl}/charges/${encodeURIComponent(r.chargeId)}/refund`, {
          method: "POST",
          headers: { accept: "application/json" },
          signal: AbortSignal.timeout(REFUND_TIMEOUT_MS)
        });
        const text = await res.text().catch(() => "");
        result = { status: res.status, body: parseJsonSafe(text), elapsed: Date.now() - t0 };
      } catch (e) {
        const elapsed = Date.now() - t0;
        const timedOut = e?.name === "TimeoutError" || e?.name === "AbortError" || elapsed >= REFUND_TIMEOUT_MS - 100;
        result = { error: timedOut ? "timeout" : "network", elapsed };
      }
      try {
        if (!this.stopped)
          this.handleRefundResult(r.chargeId, r.orderId, startedAt, result);
      } catch (e) {
        console.error(`[${this.label}] handleRefundResult error`, e);
      } finally {
        this.refundInFlight.delete(r.chargeId);
        this.activeRefund--;
        this.activeTotal--;
      }
    })();
  }
  handleRefundResult(chargeId, orderId, startedAt, result) {
    if (this.stopped)
      return;
    const now = Date.now();
    this.tx(() => {
      const refund = this.one("SELECT * FROM refunds WHERE chargeId = ?", chargeId);
      if (!refund)
        return;
      const row = this.one("SELECT * FROM orders WHERE id = ?", orderId);
      if (!row || row.status === "failed")
        return;
      if (result.status === 200) {
        this.run("UPDATE refunds SET state = 'done', doneAt = COALESCE(doneAt, ?), confirmedByLook = CASE WHEN state = 'done' THEN confirmedByLook ELSE 0 END WHERE chargeId = ?", now, chargeId);
        this.tl(orderId, "refund.result", `\u2190 Tollgate answered 200: duplicate charge ${chargeId} is refunded.`, {
          chargeId,
          status: 200
        });
        if (row.status === "paid" && row.phase === "settling") {
          this.run("UPDATE orders SET refundDoneAt = CASE WHEN refundDoneAt IS NULL OR refundDoneAt < ? THEN ? ELSE refundDoneAt END, updatedAt = ? WHERE id = ?", now, now, now, orderId);
          const pending = this.one("SELECT COUNT(*) AS cnt FROM refunds WHERE orderId = ? AND state = 'pending'", orderId);
          if (Number(pending?.cnt ?? 0) === 0) {
            const cur = this.one("SELECT * FROM orders WHERE id = ?", orderId);
            const target = Math.max(now + 2300, cur.settledAt ? 0 : now + 2300);
            const existingWait = cur.waitUntil ?? 0;
            const waitUntil = Math.max(existingWait, target);
            this.run("UPDATE orders SET phase = ?, waitUntil = ?, updatedAt = ? WHERE id = ?", "settling", waitUntil, now, orderId);
          }
        }
        return;
      }
      if (refund.state === "done" && refund.confirmedByLook === 1) {
        return;
      }
      const attempts = refund.attempts ?? 1;
      const wait = this.retryBackoff(attempts, 200, 1000);
      this.run("UPDATE refunds SET nextAttemptAt = ? WHERE chargeId = ?", now + wait, chargeId);
      if (result.error === "timeout") {
        this.tl(orderId, "refund.result", `\u2715 No answer to the refund request for ${chargeId} within ${REFUND_TIMEOUT_MS / 1000}s. It may already be refunded; retrying is safe and will check the books.`, { chargeId, error: "timeout" });
      } else if (result.status === 500) {
        this.tl(orderId, "refund.result", `\u2190 Tollgate answered 500 to the refund for ${chargeId}; it did not go through. Will retry in ${wait}ms.`, {
          chargeId,
          status: 500
        });
      } else if (result.status === 503) {
        this.tl(orderId, "refund.result", `\u2190 Tollgate answered 503 (down) to the refund for ${chargeId}. Will retry in ${wait}ms.`, {
          chargeId,
          status: 503
        });
      } else {
        this.tl(orderId, "refund.result", `\u2190 Refund for ${chargeId} got ${result.error ?? result.status}; will retry in ${wait}ms.`, { chargeId, status: result.status ?? null, error: result.error ?? null });
      }
    });
  }
  recoverOnStartup() {
    const now = Date.now();
    const open = this.q(`SELECT * FROM orders WHERE status = 'working' OR (status = 'paid' AND settledAt IS NULL)`);
    if (open.length === 0)
      return;
    this.tx(() => {
      for (const row of open) {
        this.tl(row.id, "service.restarted", "Service restarted \u2014 resuming this order from what was saved on disk. Nothing already sent is repeated blindly.");
        if (row.status === "working" && row.phase === "inflight") {
          const safeAt = (row.lastAttemptAt ?? now) + ABSENT_CONFIRM_MS;
          this.run(`UPDATE orders SET phase = 'verify', lastOutcome = 'ambiguous', hadAmbiguous = 1, waitUntil = ?, updatedAt = ? WHERE id = ?`, Math.max(now, safeAt), now, row.id);
        } else if (row.status === "working" && (row.phase === "verify" || row.phase === "refused")) {
          const safeAt = (row.lastAttemptAt ?? 0) + ABSENT_CONFIRM_MS;
          if (safeAt > now)
            this.run("UPDATE orders SET waitUntil = ? WHERE id = ?", safeAt, row.id);
        } else if (row.status === "paid" && !row.settledAt) {
          if (!row.waitUntil || row.waitUntil < now)
            this.run("UPDATE orders SET waitUntil = ? WHERE id = ?", now, row.id);
        }
      }
    });
  }
}

// src/film.ts
var FILM_DAY = {
  seed: 7717,
  charge: {
    silentPaid: 0.09,
    silentNot: 0.06,
    errorPaid: 0.07,
    errorNot: 0.05,
    falseDecline: 0.1,
    double: 0.16,
    slow: 0.14,
    busy: 0.04
  },
  refund: { silentPaid: 0.14, errorNot: 0.1 },
  look: { silent: 0.02, error: 0.03 },
  events: { lost: 0.2, twice: 0.2, wrong: 0.1, lateMs: 5000 },
  down: [{ fromMs: 16000, toMs: 32000 }]
};

// src/server.ts
var ROOT = process.env.PINWHEEL_ROOT || (existsSync(resolve(import.meta.dir, "../vendor/VENDOR.md")) ? resolve(import.meta.dir, "..") : process.cwd());
var PUBLIC = join(ROOT, "public");
var DATA = join(ROOT, "data");
mkdirSync(DATA, { recursive: true });
function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  if (i < 0)
    return null;
  return process.argv[i + 1] ?? null;
}
var PORT = Number(arg("port") ?? 3000);
if (!Number.isFinite(PORT) || PORT <= 0) {
  console.error("usage: ./run --port <n> [--vendor <url>]");
  process.exit(2);
}
var VENDOR_ARG = arg("vendor");
function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "access-control-allow-origin": "*"
    }
  });
}
async function freePort() {
  const s = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch() {
      return new Response("");
    }
  });
  const p = s.port;
  await s.stop(true);
  return p;
}
function spawnVendor(vendorPort, dayPath, hookUrl) {
  return Bun.spawn(["bun", join(ROOT, "vendor", "vendor.ts"), "--port", String(vendorPort), "--day", dayPath, "--hook", hookUrl], {
    stdin: "ignore",
    stdout: "ignore",
    stderr: "inherit"
  });
}
async function waitForVendor(vendorPort, timeoutMs = 4000) {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    try {
      const res = await fetch(`http://127.0.0.1:${vendorPort}/charges`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
        signal: AbortSignal.timeout(400)
      });
      await res.text().catch(() => "");
      return true;
    } catch {
      await Bun.sleep(30);
    }
  }
  return false;
}
var mainVendorProc = null;
var PID_FILE = join(DATA, `vendor-${PORT}.pid`);
function cleanupOldVendor() {
  try {
    const oldPid = Number(readFileSync(PID_FILE, "utf8").trim());
    if (oldPid > 0) {
      try {
        const cmd = readFileSync(`/proc/${oldPid}/cmdline`, "utf8");
        if (cmd.includes("vendor/vendor.ts")) {
          try {
            process.kill(oldPid, "SIGTERM");
          } catch {}
        }
      } catch {}
    }
  } catch {}
  try {
    unlinkSync(PID_FILE);
  } catch {}
}
var mainVendorUrl = "";
if (VENDOR_ARG) {
  mainVendorUrl = VENDOR_ARG.replace(/\/+$/, "");
} else {
  cleanupOldVendor();
  const vp = await freePort();
  mainVendorUrl = `http://127.0.0.1:${vp}`;
  mainVendorProc = spawnVendor(vp, join(ROOT, "vendor", "day.json"), `http://127.0.0.1:${PORT}/vendor/events`);
  try {
    writeFileSync(PID_FILE, String(mainVendorProc.pid));
  } catch {}
  await waitForVendor(vp);
}
var mainWorld = new World({
  dbPath: join(DATA, "pinwheel.sqlite"),
  vendorUrl: mainVendorUrl,
  label: "main"
});
var filmState = { world: null, proc: null, port: 0 };
var filmStartChain = Promise.resolve();
function stopFilm() {
  if (filmState.world) {
    try {
      filmState.world.stop();
    } catch {}
  }
  if (filmState.proc) {
    try {
      filmState.proc.kill("SIGTERM");
    } catch {}
    try {
      filmState.proc.exited?.then(() => {}).catch(() => {});
    } catch {}
  }
  filmState = { world: null, proc: null, port: 0 };
}
async function doStartFilm() {
  stopFilm();
  const fport = await freePort();
  const dayPath = `/tmp/pinwheel-film-day-${process.pid}.json`;
  writeFileSync(dayPath, JSON.stringify(FILM_DAY));
  const proc = spawnVendor(fport, dayPath, `http://127.0.0.1:${PORT}/vendor/events/film`);
  await waitForVendor(fport, 5000);
  const world = new World({
    dbPath: ":memory:",
    vendorUrl: `http://127.0.0.1:${fport}`,
    deterministicIds: true,
    label: "film"
  });
  filmState = { world, proc, port: fport };
  return { ok: true, startedAt: Date.now(), vendorPort: fport };
}
function startFilm() {
  const run = filmStartChain.then(() => doStartFilm());
  filmStartChain = run.catch(() => {});
  return run;
}
function validateOrderInput(body) {
  if (!body || typeof body !== "object")
    return { ok: false, error: "JSON body is required" };
  if (typeof body.key !== "string" || body.key.length === 0 || body.key.length > 500) {
    return { ok: false, error: "key must be a non-empty string" };
  }
  if (typeof body.customer !== "string" || body.customer.trim().length === 0 || body.customer.length > 500) {
    return { ok: false, error: "customer must be a non-empty string" };
  }
  if (typeof body.item !== "string" || body.item.trim().length === 0 || body.item.length > 500) {
    return { ok: false, error: "item must be a non-empty string" };
  }
  if (typeof body.card !== "string" || body.card.trim().length === 0 || body.card.length > 100) {
    return { ok: false, error: "card must be a non-empty string" };
  }
  const amount = body.amountCents;
  if (typeof amount !== "number" || !Number.isInteger(amount) || amount <= 0 || amount > 1e9) {
    return { ok: false, error: "amountCents must be a positive whole number" };
  }
  return {
    ok: true,
    value: {
      key: body.key,
      customer: body.customer,
      item: body.item,
      card: body.card,
      amountCents: amount
    }
  };
}
async function handleWorldApi(world, sub, req, url) {
  const method = req.method.toUpperCase();
  if (method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "access-control-allow-origin": "*",
        "access-control-allow-methods": "GET,POST,OPTIONS",
        "access-control-allow-headers": "content-type"
      }
    });
  }
  if (method === "POST" && sub === "/orders") {
    let body = null;
    try {
      body = await req.json();
    } catch {
      return json({ error: "invalid JSON" }, 400);
    }
    if (body && typeof body === "object" && typeof body.key === "string" && body.key.length > 0) {
      const existing = world.getOrderBasicByKey?.(body.key);
      if (existing)
        return json({ id: existing.id, status: existing.status });
    }
    const v = validateOrderInput(body);
    if (!v.ok)
      return json({ error: v.error }, 400);
    const res = world.createOrder(v.value);
    return json({ id: res.id, status: res.status });
  }
  if (method === "GET" && sub === "/orders") {
    return json(world.getAllOrdersBasic());
  }
  if (method === "GET" && sub === "/shop") {
    return json(world.getShop());
  }
  if (method === "GET" && sub === "/shop/orders") {
    const view = url.searchParams.get("view") || "all";
    return json(world.getShopOrders(view));
  }
  if (method === "GET" && sub === "/health") {
    return json(world.publicHealth());
  }
  const detailMatch = /^\/orders\/([^/]+)\/timeline$/.exec(sub);
  if (method === "GET" && detailMatch) {
    let id = "";
    try {
      id = decodeURIComponent(detailMatch[1] ?? "");
    } catch {
      id = detailMatch[1] ?? "";
    }
    const d = world.getOrderDetail(id);
    if (!d)
      return json({ error: "no such order" }, 404);
    return json(d);
  }
  const oneMatch = /^\/orders\/([^/]+)$/.exec(sub);
  if (method === "GET" && oneMatch) {
    let id = "";
    try {
      id = decodeURIComponent(oneMatch[1] ?? "");
    } catch {
      id = oneMatch[1] ?? "";
    }
    const o = world.getOrderBasic(id);
    if (!o)
      return json({ error: "no such order" }, 404);
    return json(o);
  }
  return json({ error: "not found" }, 404);
}
async function handleApi(req, url) {
  const p = url.pathname;
  if ((p === "/api/film/start" || p === "/api/film/reset") && req.method.toUpperCase() === "POST") {
    try {
      const r = await startFilm();
      return json(r);
    } catch (e) {
      console.error("film start failed", e);
      return json({ error: "could not start film" }, 500);
    }
  }
  if (p.startsWith("/api/film/")) {
    const sub = p.slice("/api/film".length);
    if (!filmState.world)
      return json({ error: "film not started" }, 409);
    return handleWorldApi(filmState.world, sub, req, url);
  }
  if (p.startsWith("/api/")) {
    return handleWorldApi(mainWorld, p.slice("/api".length), req, url);
  }
  return json({ error: "not found" }, 404);
}
var ASSETS = {
  "/app.js": { file: "app.js", type: "application/javascript; charset=utf-8" },
  "/styles.css": { file: "styles.css", type: "text/css; charset=utf-8" },
  "/favicon.svg": { file: "favicon.svg", type: "image/svg+xml" }
};
async function handleStatic(req, url) {
  if (req.method !== "GET" && req.method !== "HEAD")
    return new Response("method not allowed", { status: 405 });
  const p = url.pathname;
  if (p === "/" || p === "/shop" || p === "/status" || p.startsWith("/order/")) {
    const f = Bun.file(join(PUBLIC, "index.html"));
    if (!await f.exists())
      return new Response("index missing", { status: 500 });
    return new Response(f, {
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache" }
    });
  }
  const asset = ASSETS[p];
  if (asset) {
    const f = Bun.file(join(PUBLIC, asset.file));
    if (!await f.exists())
      return new Response("missing", { status: 404 });
    return new Response(f, {
      headers: { "content-type": asset.type, "cache-control": "no-cache" }
    });
  }
  return new Response("not found", { status: 404 });
}
var server = Bun.serve({
  hostname: "127.0.0.1",
  port: PORT,
  idleTimeout: 60,
  async fetch(req) {
    const url = new URL(req.url);
    const p = url.pathname;
    try {
      if (p === "/vendor/events" || p === "/vendor/events/film") {
        let body = null;
        try {
          body = await req.json();
        } catch {
          body = null;
        }
        if (p === "/vendor/events/film") {
          if (filmState.world && !filmState.world.isStopped())
            filmState.world.handleVendorEvent(body);
        } else {
          if (!mainWorld.isStopped())
            mainWorld.handleVendorEvent(body);
        }
        return json({ ok: true });
      }
      if (p.startsWith("/api/"))
        return await handleApi(req, url);
      return await handleStatic(req, url);
    } catch (e) {
      console.error("request error", p, e);
      return json({ error: "internal error" }, 500);
    }
  }
});
console.log(`Pinwheel on http://127.0.0.1:${PORT} (Tollgate at ${mainVendorUrl})`);
var shuttingDown = false;
function shutdown(code = 0) {
  if (shuttingDown)
    return;
  shuttingDown = true;
  try {
    server.stop(true);
  } catch {}
  try {
    stopFilm();
  } catch {}
  try {
    mainWorld.stop();
  } catch {}
  if (mainVendorProc) {
    try {
      mainVendorProc.kill("SIGTERM");
    } catch {}
    try {
      if (Number(readFileSync(PID_FILE, "utf8").trim()) === mainVendorProc.pid)
        unlinkSync(PID_FILE);
    } catch {}
  }
  process.exit(code);
}
process.on("SIGTERM", () => shutdown(0));
process.on("SIGINT", () => shutdown(0));
process.on("exit", () => {
  try {
    if (mainVendorProc)
      mainVendorProc.kill("SIGTERM");
  } catch {}
});
