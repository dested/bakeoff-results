// Reads seed/ (the export of the old claims program) into a SQLite database.
// Everything is normalised here: dates to YYYY-MM-DD, money to whole cents,
// claim status to lower case, and coverage is worked out from the policy.
// Things that are wrong in the old data are recorded in the `flags` table so
// that the portal can show them instead of hiding them.

import fs from 'node:fs';
import path from 'node:path';
import { openDb, setMeta, SEED_DIR, DB_FILE } from './db.mjs';

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += c;
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ',') {
      row.push(field); field = '';
    } else if (c === '\n') {
      row.push(field); field = '';
      rows.push(row); row = [];
    } else if (c === '\r') {
      // ignore
    } else {
      field += c;
    }
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  if (!rows.length) return [];
  const head = rows[0].map((h) => h.trim());
  const out = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (r.length === 1 && r[0].trim() === '') continue;
    const o = {};
    head.forEach((h, j) => { o[h] = (r[j] ?? '').trim(); });
    out.push(o);
  }
  return out;
}

const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

// The old program wrote dates in two ways. Both mean the same day.
export function normaliseDate(raw) {
  const s = (raw ?? '').trim();
  if (!s) return null;
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s);
  if (m) return `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`;
  m = /^(\d{1,2})[-\s]([A-Za-z]{3})[A-Za-z]*[-\s](\d{4})$/.exec(s);
  if (m && MONTHS[m[2].toLowerCase()]) return `${m[3]}-${String(MONTHS[m[2].toLowerCase()]).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  m = /^(\d{4})-(\d{2})-(\d{2})[T ]/.exec(s);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  return null;
}

export function normaliseTimestamp(raw) {
  const s = (raw ?? '').trim();
  if (!s) return null;
  let m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(s);
  if (m) return `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00`;
  const d = normaliseDate(s);
  if (!d) return null;
  m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m && /[T ]\d{2}:\d{2}/.test(s)) {
    const t = /[T ](\d{2}):(\d{2})/.exec(s);
    return `${m[1]}-${m[2]}-${m[3]}T${t[1]}:${t[2]}:00`;
  }
  return `${d}T00:00:00`;
}

// Money in the old program is sometimes in dollars and sometimes in cents.
export function normaliseMoney(raw, unit) {
  const s = (raw ?? '').trim();
  if (!s) return null;
  const n = Number(s.replace(/[$,\s]/g, ''));
  if (!Number.isFinite(n)) return null;
  const cents = unit === 'USD' ? Math.round(n * 100) : Math.round(n);
  return cents;
}

const STATUS_MAP = { NEW: 'new', OPEN: 'open', DECIDED: 'decided', CLOSED: 'closed' };
const PAYMENT_STATUS_MAP = { ISSUED: 'paid', HELD: 'waiting', VOID: 'void' };

function dayNumber(iso) {
  if (!iso) return null;
  const [y, m, d] = iso.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

export function coverageFor(claim, policy) {
  if (!policy) return { covered: 0, note: 'The policy for this claim is missing from the file.' };
  const covers = (policy.covers || '').split(/\s+/).filter(Boolean);
  if (!covers.includes(claim.loss)) {
    return { covered: 0, note: `${lossName(claim.loss)} is not covered by this policy.` };
  }
  const ld = dayNumber(claim.loss_date);
  const ps = dayNumber(policy.start);
  const pe = dayNumber(policy.end);
  if (ld === null) return { covered: 0, note: 'The date of the loss is missing.' };
  if (ps !== null && ld < ps) {
    return { covered: 0, note: `The loss happened on ${claim.loss_date}, before the policy started on ${policy.start}.` };
  }
  if (pe !== null && ld > pe) {
    const why = policy.ended_because ? ` (${policy.ended_because})` : '';
    return { covered: 0, note: `The policy had ended on ${policy.end}${why}, before the loss on ${claim.loss_date}.` };
  }
  return { covered: 1, note: '' };
}

let LOSS_NAMES = {};
export function lossName(code) {
  return LOSS_NAMES[code] || code;
}

export function buildDatabase(targetFile = DB_FILE) {
  const codes = JSON.parse(fs.readFileSync(path.join(SEED_DIR, 'codes.json'), 'utf8'));
  LOSS_NAMES = codes.losses || {};
  const people = JSON.parse(fs.readFileSync(path.join(SEED_DIR, 'people.json'), 'utf8'));
  const customers = parseCsv(fs.readFileSync(path.join(SEED_DIR, 'customers.csv'), 'utf8'));
  const policies = parseCsv(fs.readFileSync(path.join(SEED_DIR, 'policies.csv'), 'utf8'));
  const claims = parseCsv(fs.readFileSync(path.join(SEED_DIR, 'claims.csv'), 'utf8'));
  const payments = parseCsv(fs.readFileSync(path.join(SEED_DIR, 'payments.csv'), 'utf8'));
  const notes = parseCsv(fs.readFileSync(path.join(SEED_DIR, 'notes.csv'), 'utf8'));

  if (fs.existsSync(targetFile)) fs.rmSync(targetFile);
  for (const suffix of ['-wal', '-shm']) {
    const p = targetFile + suffix;
    if (fs.existsSync(p)) fs.rmSync(p);
  }
  const db = openDb(targetFile, { create: true });
  db.exec('PRAGMA synchronous = OFF');
  db.exec('BEGIN');

  const insPerson = db.prepare('INSERT INTO people (id,name,role,team,pays_up_to_cents,started,left_on) VALUES (?,?,?,?,?,?,?)');
  for (const p of people) {
    insPerson.run(p.login, p.name, p.role, p.team ?? null,
      p.pays_up_to_usd == null ? null : Math.round(p.pays_up_to_usd * 100),
      normaliseDate(p.started), normaliseDate(p.left));
  }

  const insCust = db.prepare('INSERT INTO customers (id,name,name_lc,born,phone,email,address,town,since) VALUES (?,?,?,?,?,?,?,?,?)');
  for (const c of customers) {
    insCust.run(c.customer, c.name, (c.name || '').toLowerCase(), c.born ? Number(c.born) : null,
      c.phone || null, c.email || null, c.address || null, c.town || null, normaliseDate(c.since));
  }

  const insPol = db.prepare('INSERT INTO policies (id,customer_id,office,product,insured,covers,limit_cents,deductible_cents,premium_cents,start,end,ended_because) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)');
  const policyById = new Map();
  for (const p of policies) {
    const row = {
      id: p.policy, customer_id: p.customer, office: p.office, product: p.product, insured: p.insured,
      covers: p.covers || '', limit_cents: Math.round(Number(p.limit_usd || 0) * 100),
      deductible_cents: Math.round(Number(p.deductible_usd || 0) * 100),
      premium_cents: Math.round(Number(p.premium_usd || 0) * 100),
      start: normaliseDate(p.start), end: normaliseDate(p.end) || null, ended_because: p.ended_because || null,
    };
    policyById.set(row.id, row);
    insPol.run(row.id, row.customer_id, row.office, row.product, row.insured, row.covers,
      row.limit_cents, row.deductible_cents, row.premium_cents, row.start, row.end, row.ended_because);
  }

  const claimById = new Map();
  const insClaim = db.prepare(`INSERT INTO claims
    (id,policy_id,office,status,adjuster_id,loss,loss_date,reported,closed,place,what_happened,
     estimate_cents,reserve_cents,covered,coverage_note,deductible_applied,last_activity,version,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  for (const c of claims) {
    const lossDate = normaliseDate(c.loss_date);
    const reported = normaliseDate(c.reported);
    const policy = policyById.get(c.policy);
    const cov = coverageFor({ loss: c.loss, loss_date: lossDate }, policy);
    const row = {
      id: c.claim, policy_id: c.policy, office: c.office,
      status: STATUS_MAP[c.status] || 'new',
      adjuster_id: c.adjuster || null, loss: c.loss,
      loss_date: lossDate, reported, closed: normaliseDate(c.closed) || null,
      place: c.place || null, what_happened: c.what_happened || null,
      estimate_cents: normaliseMoney(c.estimate, c.unit),
      reserve_cents: normaliseMoney(c.reserve, c.unit) ?? 0,
      covered: cov.covered, coverage_note: cov.note,
      last_activity: reported,
    };
    claimById.set(row.id, row);
    insClaim.run(row.id, row.policy_id, row.office, row.status, row.adjuster_id, row.loss,
      row.loss_date, row.reported, row.closed, row.place, row.what_happened,
      row.estimate_cents, row.reserve_cents, row.covered, row.coverage_note || null, 0,
      row.last_activity, 1, reported ? `${reported}T00:00:00` : null, reported ? `${reported}T00:00:00` : null);
  }

  let maxPay = 0;
  for (const p of payments) {
    const n = Number(p.payment.replace(/\D+/g, ''));
    if (Number.isFinite(n) && n > maxPay) maxPay = n;
  }
  const insPay = db.prepare(`INSERT INTO payments
    (id,claim_id,date,payee,amount_cents,status,entered_by,signed_by,idem_key,kind,note,created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`);
  const paymentRows = [];
  for (const p of payments) {
    const amount = normaliseMoney(p.amount, p.unit);
    if (amount === null) continue;
    const claim = claimById.get(p.claim);
    const row = {
      id: p.payment, claim_id: p.claim, date: normaliseDate(p.date), payee: p.payee || null,
      amount_cents: amount, status: PAYMENT_STATUS_MAP[p.status] || 'paid',
      entered_by: p.entered_by || null, signed_by: p.signed_by || null,
      idem_key: null, kind: amount < 0 ? 'recovery' : 'payment', note: null,
      created_at: (normaliseDate(p.date) || '2026-12-01') + 'T00:00:00',
    };
    paymentRows.push(row);
    insPay.run(row.id, row.claim_id, row.date, row.payee, row.amount_cents, row.status,
      row.entered_by, row.signed_by, null, row.kind, null, row.created_at);
  }

  const insNote = db.prepare('INSERT INTO notes (claim_id, written_at, by_id, body) VALUES (?,?,?,?)');
  for (const n of notes) {
    const ts = normaliseTimestamp(n.written) || `${normaliseDate(n.written) || '2026-12-01'}T00:00:00`;
    insNote.run(n.claim, ts, n.by || null, n.note || '');
  }

  // ---- what the old data gets wrong, and what we do about it ----------------
  const insFlag = db.prepare('INSERT INTO flags (claim_id,payment_id,kind,severity,message) VALUES (?,?,?,?,?)');
  const flag = (claim_id, payment_id, kind, severity, message) => insFlag.run(claim_id, payment_id, kind, severity, message);
  const peopleById = new Map(people.map((p) => [p.login, p]));

  // last activity + deductible applied + money
  const activity = new Map();
  const bump = (cid, iso) => {
    if (!iso) return;
    const prev = activity.get(cid);
    if (!prev || dayNumber(iso) > dayNumber(prev)) activity.set(cid, iso);
  };
  for (const c of claimById.values()) bump(c.id, c.reported);
  for (const n of notes) {
    const ts = normaliseTimestamp(n.written);
    bump(n.claim, ts ? ts.slice(0, 10) : null);
  }
  for (const p of paymentRows) bump(p.claim_id, p.date);

  const paid = new Map();
  const held = new Map();
  for (const p of paymentRows) {
    if (p.status === 'paid') paid.set(p.claim_id, (paid.get(p.claim_id) || 0) + p.amount_cents);
    if (p.status === 'waiting') held.set(p.claim_id, (held.get(p.claim_id) || 0) + p.amount_cents);
  }
  const updActivity = db.prepare('UPDATE claims SET last_activity = ?, deductible_applied = ? WHERE id = ?');
  const paidClaims = new Set(paymentRows.filter((p) => p.status === 'paid').map((p) => p.claim_id));
  for (const c of claimById.values()) {
    const dedApplied = (paidClaims.has(c.id) || c.status === 'decided' || c.status === 'closed') ? 1 : 0;
    updActivity.run(activity.get(c.id) || c.reported, dedApplied, c.id);
  }

  // claim level checks
  const seenPay = new Map();
  for (const p of paymentRows) {
    const sig = [p.claim_id, p.payee, p.amount_cents, p.date].join('|');
    if (seenPay.has(sig)) {
      flag(p.claim_id, p.id, 'duplicate-payment', 'high',
        `Looks like the same payment as ${seenPay.get(sig)}: ${p.payee}, ${money(p.amount_cents)} on ${p.date}. Both are still in the ledger.`);
    } else seenPay.set(sig, p.id);
  }

  for (const c of claimById.values()) {
    const policy = policyById.get(c.policy_id);
    if (!policy) { flag(c.id, null, 'missing-policy', 'high', 'The policy for this claim is not in the file.'); continue; }
    if (!c.covered) {
      flag(c.id, null, 'not-covered', 'high', c.coverage_note || 'This loss is not covered by the policy.');
    }
    const net = paid.get(c.id) || 0;
    if (net > policy.limit_cents) {
      flag(c.id, null, 'over-limit', 'high',
        `Payments of ${money(net)} are more than the policy limit of ${money(policy.limit_cents)}. The old program let this through.`);
    }
    if (c.status === 'closed' && c.reserve_cents > 0) {
      flag(c.id, null, 'closed-with-reserve', 'medium', `Closed with ${money(c.reserve_cents)} still set aside.`);
    }
    if (c.status !== 'closed' && net > 0 && c.reserve_cents < net) {
      flag(c.id, null, 'reserve-below-paid', 'medium', `Already paid ${money(net)} but only ${money(c.reserve_cents)} is set aside.`);
    }
    if (c.status === 'new' && c.adjuster_id) {
      flag(c.id, null, 'assigned-not-started', 'low', `Marked as new but already sits with ${c.adjuster_id}.`);
    }
    if (!c.adjuster_id) {
      flag(c.id, null, 'unassigned', 'medium', 'Nobody has picked this claim up yet.');
    }
    if (c.adjuster_id && peopleById.get(c.adjuster_id)?.left) {
      flag(c.id, null, 'owner-left', 'medium', `${c.adjuster_id} left the company on ${peopleById.get(c.adjuster_id).left}. This claim needs a new adjuster.`);
    }
  }

  // payment level checks
  for (const p of paymentRows) {
    const c = claimById.get(p.claim_id);
    if (!c) {
      flag(null, p.id, 'orphan-payment', 'high',
        `A payment of ${money(p.amount_cents)} on ${p.date} for claim ${p.claim_id}, but that claim is not in the file. It is not counted in any claim or in the totals.`);
      continue;
    }
    const policy = policyById.get(c.policy_id);
    const payer = peopleById.get(p.entered_by);
    if (p.status === 'paid' && !p.signed_by && payer?.pays_up_to_usd && p.amount_cents > 0) {
      const limit = Math.round(payer.pays_up_to_usd * 100);
      if (p.amount_cents > limit) {
        flag(p.claim_id, p.id, 'over-approval-limit', 'high',
          `${payer.login} paid ${money(p.amount_cents)} without a second signature, over their limit of ${money(limit)}.`);
      }
    }
    if (p.status === 'paid' && !p.signed_by && payer?.pays_up_to_usd && p.amount_cents < 0) {
      const limit = Math.round(payer.pays_up_to_usd * 100);
      if (Math.abs(p.amount_cents) > limit) {
        flag(p.claim_id, p.id, 'big-recovery-alone', 'low',
          `${payer.login} took in ${money(Math.abs(p.amount_cents))} of money coming back on their own. The limit is about paying out, so nothing was broken.`);
      }
    }
    if (p.status === 'waiting') {
      flag(p.claim_id, p.id, 'waiting-signature', 'medium', `Waiting for a second signature since ${p.date}.`);
    }
    if (p.status === 'void') {
      flag(p.claim_id, p.id, 'void-payment', 'low', `A payment of ${money(p.amount_cents)} was stopped before it went out.`);
    }
    if (policy && c.status === 'closed' && p.status === 'waiting') {
      flag(p.claim_id, p.id, 'closed-with-waiting', 'high', 'This claim was closed while a payment was still waiting.');
    }
  }

  // ---- the history, put back together from what the old program left behind --
  // The old program kept no audit trail, so it is rebuilt from the records it
  // did keep: the claim opening, every note, every payment and every signature.
  const notesByClaim = new Map();
  for (const n of notes) {
    if (!notesByClaim.has(n.claim)) notesByClaim.set(n.claim, []);
    notesByClaim.get(n.claim).push(n);
  }
  const insHistory = db.prepare('INSERT INTO history (claim_id, at, at_ts, user_id, field, from_v, to_v, kind) VALUES (?,?,?,?,?,?,?,?)');
  for (const c of claimById.values()) {
    const events = [];
    const claimNotes = (notesByClaim.get(c.id) || []).slice().sort((a, b) => (a.written < b.written ? -1 : 1));
    const firstNote = claimNotes[0];
    const opener = firstNote?.by || c.adjuster_id || null;
    events.push({ at: c.reported, ts: c.reported ? `${c.reported}T09:00:00` : null, user: opener, field: 'claim opened', from: null, to: c.id, kind: 'change' });
    for (const n of claimNotes) {
      const ts = normaliseTimestamp(n.written);
      events.push({
        at: ts ? ts.slice(0, 10) : null, ts, user: n.by || null, field: 'note', from: null,
        to: (n.note || '').length > 120 ? `${n.note.slice(0, 117)}...` : (n.note || ''), kind: 'note',
      });
    }
    for (const p of paymentRows.filter((x) => x.claim_id === c.id)) {
      const when = p.date ? `${p.date}T12:00:00` : null;
      events.push({
        at: p.date, ts: when, user: p.entered_by, field: 'payment', from: null,
        to: `${p.id} ${money(p.amount_cents)}${p.status === 'waiting' ? ' waiting for a signature' : p.status === 'void' ? ' stopped' : ''}`,
        kind: 'payment',
      });
      if (p.status === 'paid' && p.signed_by) {
        events.push({ at: p.date, ts: when ? when.replace('12:00:00', '12:05:00') : null, user: p.signed_by, field: 'payment approved', from: 'waiting', to: 'paid', kind: 'payment' });
      }
    }
    if (c.closed) {
      events.push({ at: c.closed, ts: `${c.closed}T16:00:00`, user: c.adjuster_id, field: 'status', from: 'decided', to: 'closed', kind: 'change' });
    }
    events.sort((a, b) => {
      const ka = a.ts || `${a.at}T00:00:00`;
      const kb = b.ts || `${b.at}T00:00:00`;
      if (ka === kb) return 0;
      return ka < kb ? -1 : 1;
    });
    for (const e of events) {
      if (!e.at) continue;
      insHistory.run(c.id, e.at, e.ts || `${e.at}T00:00:00`, e.user, e.field, e.from, e.to, e.kind);
    }
  }

  db.exec('COMMIT');
  setMeta(db, 'snapshot', '2026-12-01');
  setMeta(db, 'business_date', '2026-12-01');
  setMeta(db, 'imported_at', new Date().toISOString());
  setMeta(db, 'next_payment_number', String(maxPay + 1));
  setMeta(db, 'seed_counts', JSON.stringify({
    people: people.length, customers: customers.length, policies: policies.length,
    claims: claims.length, payments: paymentRows.length, notes: notes.length,
  }));
  db.exec('PRAGMA synchronous = NORMAL');
  db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  db.close();
  return { maxPay };
}

function money(cents) {
  const sign = cents < 0 ? '-' : '';
  const v = Math.abs(cents);
  return `${sign}$${(v / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const target = process.argv[2] || DB_FILE;
  const t0 = Date.now();
  const { maxPay } = buildDatabase(target);
  console.log(`built ${target} in ${Date.now() - t0}ms (last payment number ${maxPay + 1})`);
}
