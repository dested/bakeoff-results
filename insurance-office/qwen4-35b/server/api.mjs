// Every rule the portal enforces lives here, on the server. The pages are a view
// on top of this; nothing here depends on what the browser sent.

import { parseDate } from './seed.mjs';

export const STATUSES = ['new', 'open', 'decided', 'closed'];
export const OPEN = ['new', 'open', 'decided'];
export const PAYEE_MAX = 120;

export function todayISO(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function nowStamp(now = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${todayISO(now)}T${p(now.getHours())}:${p(now.getMinutes())}:${p(now.getSeconds())}`;
}

export function daysBetween(a, b) {
  if (!a || !b) return null;
  return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
}

export function money(cents) {
  if (cents == null) return '';
  const abs = Math.abs(cents);
  const s = `${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
  return (cents < 0 ? '-' : '') + s.replace(/\B(?=(\d{3})+(?!\d))/g, '');
}

class ApiError extends Error {
  constructor(status, message, extra) {
    super(message);
    this.status = status;
    this.body = { error: message, ...(extra || {}) };
  }
}
const bad = (m, extra) => new ApiError(422, m, extra);
const denied = (m) => new ApiError(403, m);
const missing = (m) => new ApiError(404, m);

// ---------------------------------------------------------------- helpers

function all(db, sql, params = []) {
  return db.prepare(sql).all(...params);
}
function one(db, sql, params = []) {
  return db.prepare(sql).get(...params) || null;
}

function personRow(db, id) {
  if (!id) return null;
  const p = one(db, 'SELECT * FROM people WHERE id = ?', [id]);
  if (!p) return null;
  return {
    id: p.id, name: p.name, role: p.role, team: p.team,
    paysUpToCents: p.pays_up_to_cents, started: p.started, leftOn: p.left_on,
  };
}

function policyRow(db, id) {
  const p = one(db, 'SELECT * FROM policies WHERE id = ?', [id]);
  if (!p) return null;
  return {
    id: p.id, customerId: p.customer_id, office: p.office, product: p.product, insured: p.insured,
    covers: p.covers.split(' ').filter(Boolean), limitCents: p.limit_cents,
    deductibleCents: p.deductible_cents, premiumCents: p.premium_cents,
    start: p.start, end: p.end, endedBecause: p.ended_because,
  };
}

function customerRow(db, id) {
  const c = one(db, 'SELECT * FROM customers WHERE id = ?', [id]);
  if (!c) return null;
  return {
    id: c.id, name: c.name, born: c.born, phone: c.phone, email: c.email || null,
    address: c.address, town: c.town, since: c.since, hasEmail: !!c.has_email,
  };
}

export function claimMoney(db, claimId) {
  const rows = all(db, 'SELECT status, amount_cents, kind FROM payments WHERE claim_id = ?', [claimId]);
  let gross = 0, recovered = 0, waiting = 0, paidCount = 0;
  for (const r of rows) {
    if (r.status === 'paid') {
      if (r.amount_cents < 0) recovered += -r.amount_cents; else gross += r.amount_cents;
      paidCount++;
    } else if (r.status === 'waiting') waiting += r.amount_cents;
  }
  return { grossCents: gross, recoveredCents: recovered, netCents: gross - recovered, waitingCents: waiting, count: rows.length, paidCount };
}

function claimFlags(row) {
  try { return JSON.parse(row.flags || '[]'); } catch { return []; }
}

export function priorityScore(claim, money, today) {
  if (claim.status === 'closed') return -1;
  const flags = claimFlags(claim);
  let s = 0;
  const idle = daysBetween(claim.last_activity, today);
  if (idle != null) {
    if (idle > 30) s += 45 + Math.min(idle - 30, 90);
    else if (idle > 14) s += 18;
    else if (idle > 7) s += 8;
    s += Math.min(idle / 6, 20);
  }
  if (claim.status === 'new') s += 26;
  if (claim.status === 'decided') s += 12;
  if (money.waitingCents > 0) s += 40;
  if (!claim.covered) s += 22;
  if (flags.includes('over-limit')) s += 22;
  if (!claim.adjuster_id) s += 16;
  if (!(claim.reserve_cents > 0)) s -= 6;
  s += Math.min((claim.reserve_cents || 0) / 100000, 22);
  s += Math.min((claim.estimate_cents || 0) / 200000, 12);
  return Math.round(s);
}

function claimSummary(db, row, today, opts = {}) {
  const m = claimMoney(db, row.id);
  const policy = policyRow(db, row.policy_id);
  const customer = policy ? customerRow(db, policy.customerId) : null;
  const adjuster = personRow(db, row.adjuster_id);
  const flags = claimFlags(row);
  const idle = daysBetween(row.last_activity, today);
  return {
    id: row.id,
    status: row.status,
    policyId: row.policy_id,
    lossDate: row.loss_date,
    adjusterId: row.adjuster_id,
    reserveCents: row.reserve_cents,
    paidCents: opts.hideMoney ? null : m.netCents,
    covered: !!row.covered,
    version: row.version,
    office: row.office,
    loss: row.loss,
    reported: row.reported,
    closed: row.closed,
    place: row.place,
    whatHappened: row.what_happened,
    estimateCents: row.estimate_cents,
    lastActivity: row.last_activity,
    daysIdle: idle,
    overdue: idle != null && idle > 30 && row.status !== 'closed',
    flags,
    coverageNote: row.coverage_note,
    priority: priorityScore(row, m, today),
    customer: customer ? { id: customer.id, name: customer.name, town: customer.town, phone: customer.phone, email: customer.email } : null,
    policy: policy ? {
      id: policy.id, customerId: policy.customerId, product: policy.product, insured: policy.insured, office: policy.office,
      limitCents: policy.limitCents, deductibleCents: policy.deductibleCents, premiumCents: policy.premiumCents,
      start: policy.start, end: policy.end, covers: policy.covers, endedBecause: policy.endedBecause,
    } : null,
    adjuster: adjuster ? { id: adjuster.id, name: adjuster.name, role: adjuster.role, team: adjuster.team, paysUpToCents: adjuster.paysUpToCents, leftOn: adjuster.leftOn } : null,
    money: opts.hideMoney ? null : {
      grossCents: m.grossCents, recoveredCents: m.recoveredCents, netCents: m.netCents,
      waitingCents: m.waitingCents, count: m.count, paidCount: m.paidCount,
    },
    noteCount: one(db, 'SELECT COUNT(*) AS n FROM notes WHERE claim_id = ?', [row.id]).n,
    updatedAt: row.updated_at,
  };
}

export function claimDetail(db, row, person, today) {
  const hideMoney = person.role === 'INTAKE';
  const base = claimSummary(db, row, today, { hideMoney });
  if (hideMoney) {
    base.paidCents = null;
    base.money = null;
    base.estimateCents = null;
    delete base.reserveCents;
    base.reserveCents = null;
  }
  const payments = hideMoney ? [] : all(db, `SELECT p.*, e.name AS entered_name, s.name AS signed_name
    FROM payments p LEFT JOIN people e ON e.id = p.entered_by LEFT JOIN people s ON s.id = p.signed_by
    WHERE p.claim_id = ? ORDER BY p.date, p.id`, [row.id]);
  const notes = all(db, `SELECT n.id, n.written, n.by, n.note, p.name AS by_name, p.role AS by_role
    FROM notes n LEFT JOIN people p ON p.id = n.by WHERE n.claim_id = ? ORDER BY n.written, n.id`, [row.id]);
  const policy = base.policy;
  const limit = policy ? policy.limitCents : null;
  const net = base.money ? base.money.netCents : null;
  base.payments = payments.map((p) => ({
    id: p.id, date: p.date, payee: p.payee, amountCents: p.amount_cents, status: p.status,
    kind: p.kind, enteredBy: p.entered_by, enteredByName: p.entered_name, signedBy: p.signed_by, signedByName: p.signed_name,
    source: p.source,
  }));
  base.notes = notes;
  base.roomUnderLimitCents = limit != null && net != null ? limit - net : null;
  base.canPay = canPay(db, person, row);
  base.canEdit = canEdit(db, person, row);
  base.canApprove = person.role === 'SUPERVISOR' || person.role === 'ADJUSTER';
  base.nextSteps = nextSteps(base, person);
  return base;
}

function nextSteps(c, person) {
  const steps = [];
  if (c.status === 'new') steps.push({ key: 'start', label: 'Start working it', why: 'It has been reported and nobody has begun.' });
  if (!c.covered) steps.push({ key: 'coverage', label: 'Settle coverage', why: c.coverageNote });
  if (c.money && c.money.waitingCents > 0) steps.push({ key: 'approve', label: 'Get a second signature', why: 'A payment is waiting on somebody with the authority to sign it.' });
  if (!(c.reserveCents > 0) && c.status !== 'closed') steps.push({ key: 'reserve', label: 'Set a reserve', why: 'Nothing is set aside for this file yet.' });
  if (c.status === 'decided') steps.push({ key: 'close', label: 'Close it', why: 'It is decided; closing releases the reserve.' });
  if (c.status === 'open' && !(c.money && c.money.waitingCents > 0)) steps.push({ key: 'decide', label: 'Decide it', why: 'The work is done; it needs a decision.' });
  if (c.overdue) steps.push({ key: 'touch', label: 'Nothing has happened for ' + c.daysIdle + ' days', why: 'It is overdue by the old program\'s rule.' });
  return steps;
}

// ---------------------------------------------------------------- authority

export function scopeOf(person) {
  if (person.role === 'AUDITOR') return { kind: 'all', office: null, adjuster: null };
  if (person.role === 'INTAKE') return { kind: 'all', office: null, adjuster: null };
  if (person.role === 'SUPERVISOR') return { kind: 'team', office: person.team, adjuster: null };
  return { kind: 'own', office: null, adjuster: person.id };
}

export function canSee(person, row) {
  const s = scopeOf(person);
  if (s.kind === 'all') return true;
  if (s.kind === 'team') return row.office === s.office;
  return row.adjuster_id === s.adjuster || (!row.adjuster_id && row.office === person.team);
}

export function canEdit(db, person, row) {
  if (person.role === 'AUDITOR') return false;
  if (person.role === 'INTAKE') return true; // intake opens and hands on, money fields are refused
  if (person.role === 'SUPERVISOR') return row.office === person.team;
  return row.adjuster_id === person.id || (!row.adjuster_id && row.office === person.team);
}

export function canPay(db, person, row) {
  if (person.role === 'INTAKE' || person.role === 'AUDITOR') return false;
  if (person.role === 'SUPERVISOR') return row.office === person.team;
  return row.adjuster_id === person.id || (!row.adjuster_id && row.office === person.team);
}

export function canApprovePayment(db, person, payment) {
  if (person.role === 'INTAKE' || person.role === 'AUDITOR') return { ok: false, why: 'Your role does not sign payments.' };
  if (!payment.entered_by) return { ok: false, why: 'Nobody entered this payment.' };
  if (payment.entered_by === person.id) return { ok: false, why: 'You entered this payment, so you cannot sign it.' };
  if (person.role === 'SUPERVISOR') return { ok: true };
  if (person.pays_up_to_cents == null) return { ok: false, why: 'You have no payment authority.' };
  if (person.pays_up_to_cents < payment.amount_cents) {
    return { ok: false, why: `You may pay up to $${money(person.pays_up_to_cents)} and this is $${money(payment.amount_cents)}.` };
  }
  return { ok: true };
}

function mustSee(person, row) {
  if (!canSee(person, row)) throw denied('That claim belongs to another office.');
}

// ---------------------------------------------------------------- list query

const SEARCH_COLS = ['c.id', 'cu.name', 'c.policy_id', 'cu.id', 'cu.town', 'cu.address', 'cu.phone', 'cu.email', 'c.place', 'c.what_happened', 'c.loss', 'pe.name'];

const LIST_COLUMNS = `c.id, c.status, c.policy_id, c.adjuster_id, c.office, c.loss, c.loss_date, c.reported,
  c.closed, c.reserve_cents, c.estimate_cents, c.covered, c.version, c.last_activity, c.flags, c.updated_at,
  p.product, p.limit_cents, p.deductible_cents, p.premium_cents, p.start AS policy_start, p.end AS policy_end,
  cu.id AS customer_id, cu.name AS customer_name, cu.town AS customer_town, cu.phone AS customer_phone,
  pe.name AS adjuster_name, pe.role AS adjuster_role, pe.pays_up_to_cents AS adjuster_limit, pe.left_on AS adjuster_left`;

export function buildList(db, opts) {
  const where = [];
  const params = [];
  const s = scopeOf(opts.person);
  if (s.kind === 'team') { where.push('c.office = ?'); params.push(s.office); }
  if (opts.pool) {
    where.push('c.adjuster_id IS NULL');
    if (opts.person.team) { where.push('c.office = ?'); params.push(opts.person.team); }
  } else if (s.kind === 'own') {
    where.push('c.adjuster_id = ?');
    params.push(s.adjuster);
  }
  if (opts.mine && s.kind !== 'all') { where.push('c.adjuster_id = ?'); params.push(opts.person.id); }

  if (opts.status && opts.status.length) {
    where.push(`c.status IN (${opts.status.map(() => '?').join(',')})`);
    params.push(...opts.status);
  }
  if (opts.open) where.push("c.status <> 'closed'");
  if (opts.adjuster !== undefined && opts.adjuster !== '') {
    if (opts.adjuster === 'none') where.push('c.adjuster_id IS NULL');
    else { where.push('c.adjuster_id = ?'); params.push(opts.adjuster); }
  }
  if (opts.office) { where.push('c.office = ?'); params.push(opts.office); }
  if (opts.product) { where.push('p.product = ?'); params.push(opts.product); }
  if (opts.loss) { where.push('c.loss = ?'); params.push(opts.loss); }
  if (opts.covered === 'yes') where.push('c.covered = 1');
  if (opts.covered === 'no') where.push('c.covered = 0');
  if (opts.flag) { where.push('c.flags LIKE ?'); params.push(`%"${opts.flag}"%`); }
  if (opts.waiting) {
    where.push('EXISTS (SELECT 1 FROM payments w WHERE w.claim_id = c.id AND w.status = \'waiting\')');
  }
  if (opts.unassigned) where.push('c.adjuster_id IS NULL');
  if (opts.overdue) {
    where.push("c.status <> 'closed' AND c.last_activity IS NOT NULL AND julianday(?) - julianday(c.last_activity) > 30");
    params.push(opts.today);
  }
  if (opts.from) { where.push('c.reported >= ?'); params.push(opts.from); }
  if (opts.to) { where.push('c.reported <= ?'); params.push(opts.to); }

  if (opts.q) {
    const raw = String(opts.q).trim();
    const like = `%${raw}%`;
    const clauses = raw.split(/\s+/).filter(Boolean).map(() => {
      for (let i = 0; i < SEARCH_COLS.length; i++) params.push(like);
      return '(' + SEARCH_COLS.map((c) => `${c} LIKE ?`).join(' OR ') + ')';
    });
    if (/^\d{4}$/.test(raw)) { params.push(`%${raw}`); clauses.push('(c.policy_id LIKE ?)'); }
    where.push('(' + clauses.join(' OR ') + ')');
  }

  const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';
  let order = 'c.id';
  const dir = opts.dir === 'asc' ? 'ASC' : 'DESC';
  switch (opts.sort) {
    case 'reported': order = 'c.reported'; break;
    case 'lossDate': order = 'c.loss_date'; break;
    case 'reserve': order = 'c.reserve_cents'; break;
    case 'paid': order = '(SELECT COALESCE(SUM(amount_cents),0) FROM payments pm WHERE pm.claim_id = c.id AND pm.status = \'paid\')'; break;
    case 'idle': order = 'c.last_activity'; break;
    case 'status': order = 'c.status'; break;
    case 'customer': order = 'cu.name'; break;
    case 'priority':
    default:
      order = '(CASE WHEN c.status = \'closed\' THEN 1 ELSE 0 END), c.last_activity';
      break;
  }
  const dirSql = opts.sort === 'priority' ? (opts.dir === 'desc' ? 'ASC' : 'DESC') : dir;

  const total = one(db, `SELECT COUNT(*) AS n FROM claims c JOIN policies p ON p.id = c.policy_id
    JOIN customers cu ON cu.id = p.customer_id LEFT JOIN people pe ON pe.id = c.adjuster_id ${whereSql}`, params).n;

  const size = Math.min(Math.max(parseInt(opts.size, 10) || 50, 1), 500);
  const page = Math.max(parseInt(opts.page, 10) || 1, 1);
  const rows = all(db, `SELECT ${LIST_COLUMNS} FROM claims c JOIN policies p ON p.id = c.policy_id
    JOIN customers cu ON cu.id = p.customer_id LEFT JOIN people pe ON pe.id = c.adjuster_id
    ${whereSql} ORDER BY ${order} ${dirSql}, c.id LIMIT ? OFFSET ?`, [...params, size, (page - 1) * size]);

  const today = opts.today;
  const enriched = rows.map((r) => {
    const m = claimMoney(db, r.id);
    const idle = daysBetween(r.last_activity, today);
    const flags = claimFlags(r);
    return {
      id: r.id, status: r.status, policyId: r.policy_id, adjusterId: r.adjuster_id, office: r.office,
      loss: r.loss, lossDate: r.loss_date, reported: r.reported, closed: r.closed,
      reserveCents: r.reserve_cents, estimateCents: r.estimate_cents, covered: !!r.covered, version: r.version,
      lastActivity: r.last_activity, daysIdle: idle, overdue: idle != null && idle > 30 && r.status !== 'closed',
      flags, priority: priorityScore(r, m, today),
      product: r.product, limitCents: r.limit_cents,
      customerId: r.customer_id, customerName: r.customer_name, customerTown: r.customer_town,
      adjusterName: r.adjuster_name, adjusterLeft: r.adjuster_left,
      paidCents: opts.person.role === 'INTAKE' ? null : m.netCents,
      waitingCents: m.waitingCents,
      underLimit: r.limit_cents != null ? r.limit_cents - m.netCents : null,
    };
  });

  return { total, page, size, pages: Math.ceil(total / size) || 1, rows: enriched };
}

// ---------------------------------------------------------------- claims

function getClaimRow(db, id) {
  const row = one(db, 'SELECT * FROM claims WHERE id = ?', [id]);
  if (!row) throw missing(`There is no claim ${id}.`);
  return row;
}

function logHistory(db, claimId, person, field, from, to, at) {
  db.prepare('INSERT INTO history (claim_id, at, user_id, field, from_value, to_value) VALUES (?,?,?,?,?,?)')
    .run(claimId, at || nowStamp(), person ? person.id : null, field,
      JSON.stringify(from === undefined ? null : from), JSON.stringify(to === undefined ? null : to));
}

function touch(db, claimId, today) {
  db.prepare('UPDATE claims SET last_activity = ?, updated_at = ? WHERE id = ?')
    .run(today, nowStamp(), claimId);
}

export function getClaim(ctx, id) {
  const { db, person } = ctx;
  const row = getClaimRow(db, id);
  mustSee(person, row);
  return claimDetail(db, row, person, ctx.today);
}

export function patchClaim(ctx, id, body) {
  const { db, person, today } = ctx;
  const row = getClaimRow(db, id);
  mustSee(person, row);
  if (!canEdit(db, person, row)) throw denied('You do not work this claim.');

  const version = body.version;
  if (version === undefined || version === null || !Number.isInteger(version)) {
    throw bad('Say which version of the claim you are changing. Every claim carries a version number.');
  }
  if (version !== row.version) {
    throw new ApiError(409, `${row.id} has moved on: it is version ${row.version} and you are changing version ${version}. Reload it and see what changed before you save again.`, {
      currentVersion: row.version,
    });
  }

  const changes = [];
  const set = [];
  const params = [];

  if (body.reserveCents !== undefined) {
    if (person.role === 'INTAKE') throw denied('Intake does not touch money. Ask an adjuster to set the reserve.');
    const v = body.reserveCents;
    if (!Number.isInteger(v) || v < 0) throw bad('The reserve has to be a whole number of cents, and not less than nothing.');
    if (v !== row.reserve_cents) {
      changes.push({ field: 'reserveCents', from: row.reserve_cents, to: v });
      set.push('reserve_cents = ?'); params.push(v);
    }
  }

  if (body.adjusterId !== undefined) {
    const target = body.adjusterId;
    if (target === null || target === '') {
      if (row.adjuster_id) {
        changes.push({ field: 'adjusterId', from: row.adjuster_id, to: null });
        set.push('adjuster_id = NULL');
      }
    } else {
      const p = personRow(db, target);
      if (!p) throw bad(`There is nobody called ${target} here.`);
      if (p.role === 'INTAKE' || p.role === 'AUDITOR') throw bad(`${p.name} does not carry claims.`);
      if (p.leftOn) throw bad(`${p.name} left on ${p.leftOn}. Hand these to somebody who is still here.`);
      if (p.team && p.team !== row.office) throw bad(`${p.name} works ${p.team} and this claim is ${row.office}.`);
      if (person.role === 'ADJUSTER' && p.id !== person.id && row.adjuster_id && row.adjuster_id !== person.id) {
        throw denied('Only a supervisor moves a claim that somebody else is working.');
      }
      if (person.role === 'ADJUSTER' && row.adjuster_id && row.adjuster_id !== person.id) {
        throw denied(`${row.adjuster_id} is working this claim. Ask a supervisor to move it.`);
      }
      if (target !== row.adjuster_id) {
        changes.push({ field: 'adjusterId', from: row.adjuster_id, to: target });
        set.push('adjuster_id = ?'); params.push(target);
      }
    }
  }

  if (body.status !== undefined) {
    const to = String(body.status).toLowerCase();
    if (!STATUSES.includes(to)) throw bad(`A claim is ${STATUSES.join(', ')}, not ${body.status}.`);
    if (to === row.status) {
      // nothing to change
    } else if (row.status === 'closed') {
      throw bad('A closed claim stays closed. If it has come back, open a new one and say why in a note.');
    } else if (to === 'closed') {
      const waiting = all(db, "SELECT id, amount_cents, entered_by FROM payments WHERE claim_id = ? AND status = 'waiting'", [row.id]);
      if (waiting.length) {
        const w = waiting[0];
        throw bad(`This claim cannot be closed while ${w.id} ($${money(w.amount_cents)}) is waiting for a second signature. Get it signed or stopped first.`);
      }
      changes.push({ field: 'status', from: row.status, to });
      set.push('status = ?'); params.push(to);
      set.push('closed = ?'); params.push(today);
      if ((row.reserve_cents || 0) > 0) {
        changes.push({ field: 'reserveCents', from: row.reserve_cents, to: 0 });
        set.push('reserve_cents = 0');
      }
    } else {
      if (to !== 'closed' && row.closed) { set.push('closed = NULL'); }
      changes.push({ field: 'status', from: row.status, to });
      set.push('status = ?'); params.push(to);
    }
  }

  if (!changes.length) {
    const out = claimDetail(db, row, person, today);
    return { status: 200, body: out, unchanged: true };
  }

  const nextVersion = row.version + 1;
  set.push('version = ?'); params.push(nextVersion);
  set.push('updated_at = ?'); params.push(nowStamp());
  if (body.status !== undefined && String(body.status).toLowerCase() !== 'closed') {
    // keep last activity fresh on any change
  }
  params.push(row.id);
  db.prepare(`UPDATE claims SET ${set.join(', ')} WHERE id = ?`).run(...params);
  touch(db, row.id, today);
  for (const ch of changes) logHistory(db, row.id, person, ch.field, ch.from, ch.to);

  const fresh = getClaimRow(db, row.id);
  return { status: 200, body: claimDetail(db, fresh, person, today) };
}

export function createClaim(ctx, body) {
  const { db, person, today } = ctx;
  if (person.role === 'AUDITOR') throw denied('Auditors read and change nothing.');
  const policyId = String(body.policyId || body.policy || '').trim();
  if (!policyId) throw bad('Say which policy the loss is on.');
  const policy = policyRow(db, policyId);
  if (!policy) throw bad(`There is no policy ${policyId}. Search by the number on the card, or by the last four digits.`);
  const loss = String(body.loss || '').trim().toUpperCase();
  if (!loss) throw bad('Say what kind of loss it is.');
  const lossDate = parseDate(body.lossDate || body.loss_date);
  if (!lossDate) throw bad('The date of the loss has to be a day, like 2026-11-04.');
  const reported = parseDate(body.reported) || today;
  if (reported < lossDate) throw bad('It cannot be reported before it happened.');

  const id = nextClaimId(db, reported);
  const estimate = body.estimateCents == null ? null : Math.round(Number(body.estimateCents));
  if (estimate != null && (!Number.isInteger(estimate) || estimate < 0)) throw bad('The estimate has to be a whole number of cents.');
  const cov = coverageForLoss(policy, loss, lossDate);
  const adjusterId = body.adjusterId ? String(body.adjusterId) : null;
  if (adjusterId) {
    const p = personRow(db, adjusterId);
    if (!p) throw bad(`There is nobody called ${adjusterId} here.`);
    if (p.leftOn) throw bad(`${p.name} left on ${p.leftOn}.`);
    if (p.team && p.team !== policy.office) throw bad(`${p.name} works ${p.team} and this policy is ${policy.office}.`);
  }
  const flags = ['opened-today'];
  if (!cov.covered) flags.push('not-covered'); else flags.push('covered');
  db.prepare(`INSERT INTO claims (id,policy_id,office,status,adjuster_id,loss,loss_date,reported,closed,place,what_happened,
    estimate_cents,reserve_cents,covered,coverage_note,flags,last_activity,version,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
    id, policy.id, policy.office, 'new', adjusterId, loss, lossDate, reported,
    null, String(body.place || '').trim(), String(body.whatHappened || body.what_happened || '').trim(),
    estimate, 0, cov.covered ? 1 : 0, cov.note, JSON.stringify(flags), reported, 1, nowStamp(), nowStamp());
  logHistory(db, id, person, 'status', null, 'new', `${reported}T09:00:00`);
  if (adjusterId) logHistory(db, id, person, 'adjusterId', null, adjusterId);
  const noteText = String(body.note || '').trim();
  if (noteText) {
    db.prepare('INSERT INTO notes (claim_id,written,by,note,source) VALUES (?,?,?,?,?)').run(id, `${today}T09:00`, person.id, noteText, 'portal');
    touch(db, id, today);
  }
  const row = getClaimRow(db, id);
  return { status: 201, body: claimDetail(db, row, person, today) };
}

function coverageForLoss(policy, loss, lossDate) {
  const problems = [];
  if (policy.start && lossDate < policy.start) problems.push(`the loss on ${lossDate} was before the policy started on ${policy.start}`);
  if (policy.end && lossDate > policy.end) problems.push(`the loss on ${lossDate} was after the policy ended on ${policy.end}`);
  const covers = String(policy.covers || '').split(' ').filter(Boolean);
  if (!covers.includes(loss)) problems.push(`this policy does not cover ${loss}; it covers ${covers.join(', ')}`);
  if (!problems.length) return { covered: true, note: 'Covered: the loss fell while the policy was active and the policy covers this kind of loss.' };
  return { covered: false, note: 'Not covered because ' + problems.join(', and ') + '.' };
}

function nextClaimId(db, reported) {
  const year = String(reported).slice(2, 4);
  const prefix = `${year}-`;
  const last = one(db, "SELECT id FROM claims WHERE id LIKE ? ORDER BY id DESC LIMIT 1", [`${prefix}%`]);
  let n = 1;
  if (last) n = Number(last.id.slice(prefix.length)) + 1;
  let id = `${prefix}${String(n).padStart(4, '0')}`;
  while (one(db, 'SELECT 1 AS x FROM claims WHERE id = ?', [id])) {
    n++; id = `${prefix}${String(n).padStart(4, '0')}`;
  }
  return id;
}

// ---------------------------------------------------------------- payments

export function listPayments(ctx, claimId) {
  const { db, person } = ctx;
  const row = getClaimRow(db, claimId);
  mustSee(person, row);
  if (person.role === 'INTAKE') return { payments: [], note: 'Intake does not see payments.' };
  return {
    payments: all(db, `SELECT p.id, p.date, p.payee, p.amount_cents AS amountCents, p.status, p.kind,
      p.entered_by AS enteredBy, e.name AS enteredByName, p.signed_by AS signedBy, s.name AS signedByName, p.source
      FROM payments p LEFT JOIN people e ON e.id = p.entered_by LEFT JOIN people s ON s.id = p.signed_by
      WHERE p.claim_id = ? ORDER BY p.date, p.id`, [claimId]),
  };
}

function findIdempotent(db, claimId, key) {
  return one(db, 'SELECT * FROM payments WHERE claim_id = ? AND idem_key = ?', [claimId, key]);
}

export function createPayment(ctx, claimId, body) {
  const { db, person, today } = ctx;
  const row = getClaimRow(db, claimId);
  mustSee(person, row);
  if (!canPay(db, person, row)) throw denied(person.role === 'INTAKE' ? 'Intake does not pay. Hand the claim to an adjuster.' : 'You do not pay on this claim.');
  if (row.status === 'closed') throw bad(`${row.id} is closed. Money does not go out on a closed claim.`);
  if (!row.covered) throw bad(row.coverage_note || 'This claim is not covered, so nothing can be paid on it.');

  const amount = body.amountCents;
  if (!Number.isInteger(amount)) throw bad('The amount has to be a whole number of cents.');
  if (amount <= 0) throw bad('A payment has to be more than nothing. Money coming back to us is entered as a recovery.');
  if (amount > 100000000) throw bad('That is more than any claim here. Check the amount.');
  const payee = String(body.payee || '').trim();
  if (!payee) throw bad('Say who is being paid.');
  if (payee.length > PAYEE_MAX) throw bad(`A payee name of more than ${PAYEE_MAX} characters will not fit.`);

  const key = body.key ? String(body.key).trim() : `auto:${person.id}:${claimId}:${amount}:${payee}:${today}`;
  if (!key) throw bad('Every payment needs a key so that a double send is paid once.');

  const existing = findIdempotent(db, claimId, key);
  if (existing) {
    if (existing.amount_cents === amount && existing.payee === payee) {
      return { status: 200, body: { id: existing.id, status: existing.status }, repeat: true };
    }
    throw bad(`That key was already used on ${claimId} for ${existing.id}, $${money(existing.amount_cents)} to ${existing.payee}. Use a new key for a new payment.`);
  }

  const policy = policyRow(db, row.policy_id);
  const m = claimMoney(db, claimId);
  if (policy && m.netCents + amount > policy.limitCents) {
    throw bad(`Paying $${money(amount)} would take ${claimId} to $${money(m.netCents + amount)}, past the $${money(policy.limitCents)} policy limit on this claim.`);
  }

  const limit = person.pays_up_to_cents;
  const status = limit != null && amount <= limit ? 'paid' : 'waiting';
  const id = db.__nextPaymentId();
  db.prepare(`INSERT INTO payments (id,claim_id,date,payee,amount_cents,status,entered_by,signed_by,idem_key,kind,source)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(id, claimId, today, payee, amount, status, person.id, null, key, 'payment', 'portal');
  logHistory(db, claimId, person, 'payment', null, `${id} $${money(amount)} to ${payee} (${status})`);
  touch(db, claimId, today);
  return { status: 201, body: { id, status }, created: true };
}

export function createRecovery(ctx, claimId, body) {
  const { db, person, today } = ctx;
  const row = getClaimRow(db, claimId);
  mustSee(person, row);
  if (!canPay(db, person, row)) throw denied('You do not record money on this claim.');
  const amount = body.amountCents;
  if (!Number.isInteger(amount) || amount <= 0) throw bad('Say how much came back, in whole cents, more than nothing.');
  const payee = String(body.payee || '').trim() || 'Recovered';
  const key = body.key ? String(body.key).trim() : `auto-rec:${person.id}:${claimId}:${amount}:${today}`;
  const existing = findIdempotent(db, claimId, key);
  if (existing) return { status: 200, body: { id: existing.id, status: existing.status }, repeat: true };
  const id = db.__nextPaymentId();
  db.prepare(`INSERT INTO payments (id,claim_id,date,payee,amount_cents,status,entered_by,signed_by,idem_key,kind,source)
    VALUES (?,?,?,?,?,?,?,NULL,?,'recovery','portal')`).run(id, claimId, today, payee, -amount, 'paid', person.id, key);
  logHistory(db, claimId, person, 'recovery', null, `${id} $${money(amount)} back from ${payee}`);
  touch(db, claimId, today);
  return { status: 201, body: { id, status: 'paid' }, created: true };
}

function getPaymentRow(db, id) {
  const p = one(db, 'SELECT * FROM payments WHERE id = ?', [id]);
  if (!p) throw missing(`There is no payment ${id}.`);
  return p;
}

export function approvePayment(ctx, id) {
  const { db, person, today } = ctx;
  const p = getPaymentRow(db, id);
  const row = getClaimRow(db, p.claim_id);
  mustSee(person, row);
  if (p.status !== 'waiting') throw bad(`${p.id} is not waiting for a signature; it is ${p.status}.`);
  const verdict = canApprovePayment(db, person, p);
  if (!verdict.ok) throw denied(verdict.why);
  const policy = policyRow(db, row.policy_id);
  const m = claimMoney(db, p.claim_id);
  if (policy && m.netCents + p.amount_cents > policy.limitCents) {
    throw bad(`Signing ${p.id} would take ${p.claim_id} to $${money(m.netCents + p.amount_cents)}, past the $${money(policy.limitCents)} policy limit.`);
  }
  db.prepare("UPDATE payments SET status = 'paid', signed_by = ? WHERE id = ?").run(person.id, id);
  logHistory(db, p.claim_id, person, 'payment', `waiting`, `paid`, `${today}T${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}:${String(new Date().getSeconds()).padStart(2, '0')}`);
  logHistory(db, p.claim_id, person, 'signedBy', null, person.id);
  touch(db, p.claim_id, today);
  return { status: 200, body: { id, status: 'paid' } };
}

export function voidPayment(ctx, id, body) {
  const { db, person, today } = ctx;
  const p = getPaymentRow(db, id);
  const row = getClaimRow(db, p.claim_id);
  mustSee(person, row);
  if (person.role === 'ADJUSTER' && p.entered_by !== person.id) throw denied('Only a supervisor, or the person who entered it, can stop a payment.');
  if (p.status === 'void') throw bad(`${p.id} was already stopped.`);
  if (p.status === 'paid' && person.role !== 'SUPERVISOR') throw denied('Only a supervisor can reverse money that went out.');
  db.prepare("UPDATE payments SET status = 'void' WHERE id = ?").run(id);
  logHistory(db, p.claim_id, person, 'payment', p.status, 'void', nowStamp());
  touch(db, p.claim_id, today);
  return { status: 200, body: { id, status: 'void' }, reason: (body && body.reason) || '' };
}

// ---------------------------------------------------------------- history

export function getHistory(ctx, claimId) {
  const { db } = ctx;
  const row = getClaimRow(db, claimId);
  mustSee(ctx.person, row);
  return all(db, 'SELECT at, user_id, field, from_value, to_value FROM history WHERE claim_id = ? ORDER BY id', [claimId])
    .map((h) => {
      let from = null, to = null;
      try { from = JSON.parse(h.from_value); } catch { from = h.from_value; }
      try { to = JSON.parse(h.to_value); } catch { to = h.to_value; }
      return { at: h.at, userId: h.user_id, field: h.field, from, to };
    });
}

// ---------------------------------------------------------------- notes

export function addNote(ctx, claimId, body) {
  const { db, person, today } = ctx;
  const row = getClaimRow(db, claimId);
  mustSee(person, row);
  if (person.role === 'AUDITOR') throw denied('Auditors read and change nothing.');
  const text = String(body.note || '').trim();
  if (!text) throw bad('Write something before you save the note.');
  if (text.length > 4000) throw bad('That note is too long. Split it over two notes.');
  const written = `${today}T${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}`;
  const r = db.prepare('INSERT INTO notes (claim_id,written,by,note,source) VALUES (?,?,?,?,?)').run(claimId, written, person.id, text, 'portal');
  logHistory(db, claimId, person, 'note', null, `note #${r.lastInsertRowid}`, nowStamp());
  touch(db, claimId, today);
  return { status: 201, body: { id: Number(r.lastInsertRowid), written, by: person.id, note: text } };
}

export function listNotes(ctx, claimId) {
  const { db, person } = ctx;
  const row = getClaimRow(db, claimId);
  mustSee(person, row);
  return all(db, `SELECT n.id, n.written, n.by, n.note, p.name AS by_name, p.role AS by_role
    FROM notes n LEFT JOIN people p ON p.id = n.by WHERE n.claim_id = ? ORDER BY n.written, n.id`, [claimId]);
}

// ---------------------------------------------------------------- report

export function report(ctx) {
  const { db, person, today } = ctx;
  const s = scopeOf(person);
  const where = [];
  const params = [];
  if (s.kind === 'team') { where.push('office = ?'); params.push(s.office); }
  if (s.kind === 'own') { where.push('adjuster_id = ?'); params.push(s.adjuster); }
  const w = where.length ? 'WHERE ' + where.join(' AND ') : '';

  const openSql = `SELECT COUNT(*) AS n, COALESCE(SUM(reserve_cents),0) AS r FROM claims ${w ? w + " AND status <> 'closed'" : "WHERE status <> 'closed'"}`;
  const openRow = one(db, openSql, params);
  const paidSql = `SELECT COALESCE(SUM(CASE WHEN amount_cents < 0 THEN 0 ELSE amount_cents END),0) AS out,
      COALESCE(SUM(CASE WHEN amount_cents < 0 THEN -amount_cents ELSE 0 END),0) AS back
    FROM payments WHERE claim_id IN (SELECT id FROM claims ${w ? w : ''}) AND status = 'paid'`;
  const paidRow = one(db, paidSql, params);
  const overdueRow = one(db, `SELECT COUNT(*) AS n FROM claims ${w ? w + " AND" : 'WHERE'} status <> 'closed' AND last_activity IS NOT NULL AND julianday(?) - julianday(last_activity) > 30`, [...params, today]);
  const waitingRow = one(db, `SELECT COUNT(*) AS n, COALESCE(SUM(amount_cents),0) AS c FROM payments WHERE status = 'waiting' AND claim_id IN (SELECT id FROM claims ${w ? w : ''})`, params);
  const unassignedRow = one(db, `SELECT COUNT(*) AS n FROM claims ${w ? w + " AND" : 'WHERE'} status <> 'closed' AND adjuster_id IS NULL`, params);
  const byStatus = all(db, `SELECT status, COUNT(*) AS n, COALESCE(SUM(reserve_cents),0) AS r FROM claims ${w} GROUP BY status`, params);
  const byAdjuster = all(db, `SELECT COALESCE(adjuster_id,'') AS adjuster_id, COUNT(*) AS n, COALESCE(SUM(reserve_cents),0) AS reserve_cents,
      SUM(CASE WHEN last_activity IS NOT NULL AND julianday(?) - julianday(last_activity) > 30 THEN 1 ELSE 0 END) AS overdue
      FROM claims ${w ? w + " AND" : 'WHERE'} status <> 'closed' GROUP BY adjuster_id ORDER BY n DESC`, [today, ...params]);

  return {
    scope: s.kind,
    office: s.office,
    asOf: today,
    openClaims: openRow.n,
    openReserveCents: openRow.r,
    paidCents: paidRow.out - paidRow.back,
    paidOutCents: paidRow.out,
    recoveredCents: paidRow.back,
    overdueClaims: overdueRow.n,
    waitingPayments: waitingRow.n,
    waitingCents: waitingRow.c,
    unassignedClaims: unassignedRow.n,
    byStatus: byStatus.map((r) => ({ status: r.status, count: r.n, reserveCents: r.r })),
    byAdjuster: byAdjuster.map((r) => ({
      adjusterId: r.adjuster_id || null,
      name: r.adjuster_id ? (personRow(db, r.adjuster_id) || {}).name : 'Unassigned',
      openClaims: r.n, reserveCents: r.reserve_cents, overdueClaims: r.overdue || 0,
    })),
  };
}

// ---------------------------------------------------------------- morning

export function morning(ctx) {
  const { db, person, today } = ctx;
  const rep = report(ctx);
  const out = { person: publicPerson(person), asOf: today, report: rep, lists: {} };

  if (person.role === 'ADJUSTER') {
    const mine = buildList(db, { person, today, size: 400, sort: 'priority', dir: 'desc' });
    const open = mine.rows.filter((r) => r.status !== 'closed');
    out.lists.yours = open.slice(0, 60);
    out.lists.pool = buildList(db, { person, today, size: 100, sort: 'priority', dir: 'desc', pool: true }).rows.filter((r) => r.status !== 'closed');
    out.cantWait = open.slice().sort((a, b) => b.priority - a.priority).slice(0, 3);
    out.newToday = open.filter((r) => r.status === 'new');
    out.waiting = all(db, `SELECT p.id, p.claim_id AS claimId, p.payee, p.amount_cents AS amountCents, p.date, e.name AS enteredByName
      FROM payments p JOIN people e ON e.id = p.entered_by WHERE p.status = 'waiting' AND p.entered_by = ? ORDER BY p.date`, [person.id]);
    out.yourLimitCents = person.pays_up_to_cents;
  } else if (person.role === 'SUPERVISOR') {
    const team = buildList(db, { person, today, size: 400, sort: 'priority', dir: 'desc' });
    out.lists.team = team.rows.filter((r) => r.status !== 'closed').slice(0, 80);
    out.cantWait = team.rows.filter((r) => r.status !== 'closed').sort((a, b) => b.priority - a.priority).slice(0, 5);
    out.waitingForSignature = all(db, `SELECT p.id, p.claim_id AS claimId, p.payee, p.amount_cents AS amountCents, p.date,
        p.entered_by AS enteredBy, e.name AS enteredByName, c.status AS claimStatus
      FROM payments p JOIN people e ON e.id = p.entered_by JOIN claims c ON c.id = p.claim_id
      WHERE p.status = 'waiting' AND c.office = ? ORDER BY p.date`, [person.team]);
    out.unassigned = team.rows.filter((r) => !r.adjusterId && r.status !== 'closed');
    out.drowning = rep.byAdjuster.filter((a) => a.overdueClaims >= 3 || a.openClaims >= 40);
    out.departed = all(db, `SELECT c.id, c.adjuster_id AS adjusterId, p.name, p.left_on AS leftOn, c.status
      FROM claims c JOIN people p ON p.id = c.adjuster_id WHERE p.left_on IS NOT NULL AND c.status <> 'closed' ORDER BY c.id`);
  } else if (person.role === 'INTAKE') {
    const fresh = buildList(db, { person, today, size: 200, sort: 'reported', dir: 'desc' });
    out.lists.recent = fresh.rows.slice(0, 40);
    out.unassigned = fresh.rows.filter((r) => !r.adjusterId && r.status !== 'closed');
    out.newThisWeek = fresh.rows.filter((r) => r.status === 'new');
  } else {
    out.lists.all = buildList(db, { person, today, size: 60, sort: 'priority', dir: 'desc' }).rows;
    out.problems = db.__meta.findings.filter((f) => f.severity !== 'noted').slice(0, 8);
  }
  return out;
}

export function publicPerson(p) {
  return {
    id: p.id, name: p.name, role: p.role, team: p.team,
    paysUpToCents: p.pays_up_to_cents, started: p.started, leftOn: p.left_on ?? p.leftOn ?? null,
  };
}

// ---------------------------------------------------------------- search

export function searchPeople(ctx, q) {
  const { db } = ctx;
  const term = String(q || '').trim();
  if (!term) return all(db, 'SELECT id, name, role, team, pays_up_to_cents AS paysUpToCents, left_on AS leftOn FROM people ORDER BY role, name');
  const like = `%${term}%`;
  return all(db, `SELECT id, name, role, team, pays_up_to_cents AS paysUpToCents, left_on AS leftOn FROM people
    WHERE name LIKE ? COLLATE NOCASE OR id LIKE ? COLLATE NOCASE ORDER BY name`, [like, like]);
}

export function searchCustomers(ctx, q) {
  const { db, person } = ctx;
  const term = String(q || '').trim();
  if (!term) return [];
  const like = `%${term}%`;
  const rows = all(db, `SELECT c.id, c.name, c.town, c.phone, c.email, c.since,
      (SELECT COUNT(*) FROM policies p WHERE p.customer_id = c.id) AS policies,
      (SELECT COUNT(*) FROM claims cl JOIN policies p2 ON p2.id = cl.policy_id WHERE p2.customer_id = c.id AND cl.status <> 'closed') AS open_claims
    FROM customers c WHERE c.name LIKE ? COLLATE NOCASE OR c.id LIKE ? COLLATE NOCASE OR c.town LIKE ? COLLATE NOCASE
      OR c.phone LIKE ? OR c.email LIKE ? OR c.address LIKE ? COLLATE NOCASE
    ORDER BY c.name LIMIT 40`, [like, like, like, like, like, like]);
  void person;
  return rows;
}

export function searchPolicies(ctx, q) {
  const { db } = ctx;
  const term = String(q || '').trim();
  if (!term) return [];
  const like = `%${term}%`;
  return all(db, `SELECT p.id, p.product, p.insured, p.office, p.covers, p.limit_cents AS limitCents,
      p.deductible_cents AS deductibleCents, p.premium_cents AS premiumCents, p.start, p.end,
      c.id AS customerId, c.name AS customerName, c.town AS customerTown, c.phone AS customerPhone
    FROM policies p JOIN customers c ON c.id = p.customer_id
    WHERE p.id LIKE ? OR c.name LIKE ? COLLATE NOCASE OR c.id LIKE ? COLLATE NOCASE OR c.town LIKE ? COLLATE NOCASE
    ORDER BY c.name, p.id LIMIT 40`, [like, like, like, like]);
}

export function customerDetail(ctx, id) {
  const { db } = ctx;
  const c = customerRow(db, id);
  if (!c) throw missing(`There is no customer ${id}.`);
  const policies = all(db, 'SELECT * FROM policies WHERE customer_id = ? ORDER BY id', [id]).map((p) => policyRow(db, p.id));
  const claims = all(db, `SELECT c.* FROM claims c JOIN policies p ON p.id = c.policy_id WHERE p.customer_id = ? ORDER BY c.reported DESC`, [id]);
  return {
    customer: c,
    policies,
    claims: claims.map((r) => claimSummary(db, r, ctx.today, { hideMoney: ctx.person.role === 'INTAKE' })),
  };
}

export function policyDetail(ctx, id) {
  const { db } = ctx;
  const p = policyRow(db, id);
  if (!p) throw missing(`There is no policy ${id}.`);
  const claims = all(db, 'SELECT * FROM claims WHERE policy_id = ? ORDER BY reported DESC', [id]);
  return {
    policy: p,
    customer: customerRow(db, p.customerId),
    claims: claims.map((r) => claimSummary(db, r, ctx.today, { hideMoney: ctx.person.role === 'INTAKE' })),
  };
}

// ---------------------------------------------------------------- bulk

export function bulk(ctx, body) {
  const { db, person, today } = ctx;
  if (person.role === 'AUDITOR') throw denied('Auditors read and change nothing.');
  const ids = Array.isArray(body.ids) ? body.ids.slice(0, 500) : [];
  if (!ids.length) throw bad('Pick some claims first.');
  const action = String(body.action || '');
  const results = { updated: [], refused: [] };
  const tx = () => {};
  void tx;
  for (const id of ids) {
    try {
      const row = getClaimRow(db, id);
      mustSee(person, row);
      if (!canEdit(db, person, row)) throw denied('You do not work this claim.');
      if (action === 'assign') {
        const target = body.value ? String(body.value) : null;
        if (!target) throw bad('Say who to hand them to.');
        const p = personRow(db, target);
        if (!p) throw bad(`There is nobody called ${target} here.`);
        if (p.leftOn) throw bad(`${p.name} left on ${p.leftOn}.`);
        if (p.role === 'INTAKE' || p.role === 'AUDITOR') throw bad(`${p.name} does not carry claims.`);
        if (p.team && p.team !== row.office) throw bad(`${p.name} works ${p.team}, not ${row.office}.`);
        if (person.role === 'ADJUSTER' && p.id !== person.id) throw denied('Only a supervisor moves work between people.');
        if (target === row.adjuster_id) { results.refused.push({ id, error: 'Already on it.' }); continue; }
        const from = row.adjuster_id;
        db.prepare('UPDATE claims SET adjuster_id = ?, version = version + 1, updated_at = ? WHERE id = ?').run(target, nowStamp(), id);
        logHistory(db, id, person, 'adjusterId', from, target);
        touch(db, id, today);
        results.updated.push(id);
      } else if (action === 'status') {
        const to = String(body.value || '').toLowerCase();
        if (!STATUSES.includes(to)) throw bad(`A claim is ${STATUSES.join(', ')}, not ${body.value}.`);
        if (row.status === 'closed') throw bad('A closed claim stays closed.');
        if (to === 'closed') {
          const waiting = all(db, "SELECT id FROM payments WHERE claim_id = ? AND status = 'waiting'", [id]);
          if (waiting.length) throw bad(`It cannot close while ${waiting[0].id} is waiting for a signature.`);
        }
        if (to === row.status) { results.refused.push({ id, error: `Already ${row.status}.` }); continue; }
        const from = row.status;
        const sets = ['status = ?', 'version = version + 1', 'updated_at = ?'];
        const ps = [to, nowStamp()];
        if (to === 'closed') { sets.push('closed = ?'); ps.push(today); sets.push('reserve_cents = 0'); }
        else if (row.closed) sets.push('closed = NULL');
        db.prepare(`UPDATE claims SET ${sets.join(', ')} WHERE id = ?`).run(...ps, id);
        logHistory(db, id, person, 'status', from, to);
        if (to === 'closed' && (row.reserve_cents || 0) > 0) logHistory(db, id, person, 'reserveCents', row.reserve_cents, 0);
        touch(db, id, today);
        results.updated.push(id);
      } else if (action === 'reserve') {
        if (person.role === 'INTAKE') throw denied('Intake does not touch money.');
        const v = Math.round(Number(body.value));
        if (!Number.isInteger(v) || v < 0) throw bad('The reserve has to be a whole number of cents.');
        if (v === row.reserve_cents) { results.refused.push({ id, error: 'Already that reserve.' }); continue; }
        const from = row.reserve_cents;
        db.prepare('UPDATE claims SET reserve_cents = ?, version = version + 1, updated_at = ? WHERE id = ?').run(v, nowStamp(), id);
        logHistory(db, id, person, 'reserveCents', from, v);
        touch(db, id, today);
        results.updated.push(id);
      } else if (action === 'note') {
        const text = String(body.value || '').trim();
        if (!text) throw bad('Write the note first.');
        db.prepare('INSERT INTO notes (claim_id,written,by,note,source) VALUES (?,?,?,?,?)').run(id, `${today}T${new Date().getHours()}:${String(new Date().getMinutes()).padStart(2, '0')}`, person.id, text, 'portal');
        logHistory(db, id, person, 'note', null, text.slice(0, 80));
        touch(db, id, today);
        results.updated.push(id);
      } else {
        throw bad(`Nothing to do with "${action}".`);
      }
    } catch (e) {
      results.refused.push({ id, error: e.body ? e.body.error : e.message });
    }
  }
  return { status: 200, body: results };
}

// ---------------------------------------------------------------- analytics

export function analytics(ctx) {
  const { db, person, today } = ctx;
  const s = scopeOf(person);
  const where = [];
  const params = [];
  if (s.kind === 'team') { where.push('c.office = ?'); params.push(s.office); }
  if (s.kind === 'own') { where.push('c.adjuster_id = ?'); params.push(s.adjuster); }
  const w = where.length ? 'WHERE ' + where.join(' AND ') : '';

  const buckets = [
    { key: '0-7', label: 'Under a week', min: 0, max: 7 },
    { key: '8-14', label: 'A week to a fortnight', min: 8, max: 14 },
    { key: '15-30', label: 'A fortnight to a month', min: 15, max: 30 },
    { key: '31-60', label: 'One to two months', min: 31, max: 60 },
    { key: '61-90', label: 'Two to three months', min: 61, max: 90 },
    { key: '90+', label: 'Over three months', min: 91, max: 100000 },
  ];
  const open = all(db, `SELECT c.id, c.status, c.reserve_cents, c.last_activity, c.adjuster_id, p.product
    FROM claims c JOIN policies p ON p.id = c.policy_id ${w ? w + ' AND' : 'WHERE'} c.status <> 'closed'`, params);
  const openByAge = buckets.map((b) => {
    const rows = open.filter((r) => {
      const d = daysBetween(r.last_activity, today);
      return d != null && d >= b.min && d <= b.max;
    });
    return {
      bucket: b.key, label: b.label, count: rows.length,
      reserveCents: rows.reduce((s2, r) => s2 + (r.reserve_cents || 0), 0),
      filter: { overdue: b.key === '31-60' || b.key === '61-90' || b.key === '90+' ? true : undefined, ageFrom: b.min, ageTo: b.max },
    };
  });

  const products = ['HOME', 'CAR', 'BOAT'];
  const byProduct = products.map((prod) => {
    const prem = one(db, 'SELECT COALESCE(SUM(premium_cents),0) AS s, COUNT(*) AS n FROM policies WHERE product = ?', [prod]);
    const cl = all(db, `SELECT c.id FROM claims c JOIN policies p ON p.id = c.policy_id WHERE p.product = ? ${w ? 'AND ' + where.join(' AND ') : ''}`, params);
    const ids = cl.map((r) => r.id);
    const paid = ids.length ? one(db, `SELECT COALESCE(SUM(CASE WHEN amount_cents<0 THEN 0 ELSE amount_cents END),0) AS out,
        COALESCE(SUM(CASE WHEN amount_cents<0 THEN -amount_cents ELSE 0 END),0) AS back
      FROM payments WHERE status='paid' AND claim_id IN (${ids.map(() => '?').join(',')})`, ids) : { out: 0, back: 0 };
    const reserve = ids.length ? one(db, `SELECT COALESCE(SUM(reserve_cents),0) AS s FROM claims WHERE status <> 'closed' AND id IN (${ids.map(() => '?').join(',')})`, ids).s : 0;
    const net = paid.out - paid.back;
    return {
      product: prod,
      policies: prem.n,
      premiumCents: prem.s,
      claims: ids.length,
      openClaims: open.filter((r) => r.product === prod).length,
      paidCents: net,
      reserveCents: reserve,
      incurredCents: net + reserve,
      lossRatio: prem.s > 0 ? Math.round((net / prem.s) * 1000) / 1000 : null,
      filter: { product: prod },
    };
  });

  const byAdjuster = all(db, `SELECT COALESCE(c.adjuster_id,'') AS a, COUNT(*) AS n, COALESCE(SUM(c.reserve_cents),0) AS r,
      SUM(CASE WHEN c.last_activity IS NOT NULL AND julianday(?) - julianday(c.last_activity) > 30 THEN 1 ELSE 0 END) AS od
      FROM claims c ${w ? w + ' AND' : 'WHERE'} c.status <> 'closed' GROUP BY c.adjuster_id ORDER BY n DESC`, [today, ...params])
    .map((r) => ({
      adjusterId: r.a || null,
      name: r.a ? (personRow(db, r.a) || {}).name : 'Unassigned',
      leftOn: r.a ? (personRow(db, r.a) || {}).leftOn : null,
      openClaims: r.n, reserveCents: r.r, overdueClaims: r.od || 0,
      filter: r.a ? { adjuster: r.a } : { unassigned: true },
    }));

  const waiting = all(db, `SELECT p.id, p.claim_id AS claimId, p.amount_cents AS amountCents, p.payee, p.date,
      p.entered_by AS enteredBy, e.name AS enteredByName, c.status AS claimStatus, c.office
    FROM payments p JOIN people e ON e.id = p.entered_by JOIN claims c ON c.id = p.claim_id
    WHERE p.status = 'waiting' ${s.kind === 'team' ? 'AND c.office = ?' : s.kind === 'own' ? 'AND c.adjuster_id = ?' : ''}
    ORDER BY p.amount_cents DESC`, s.kind === 'team' ? [s.office] : s.kind === 'own' ? [s.adjuster] : []);

  const losses = all(db, `SELECT c.loss AS loss, COUNT(*) AS n,
      COALESCE(SUM((SELECT COALESCE(SUM(amount_cents),0) FROM payments pm WHERE pm.claim_id = c.id AND pm.status='paid')),0) AS paid
      FROM claims c ${w ? w + ' AND' : 'WHERE'} c.status <> 'closed' GROUP BY c.loss ORDER BY n DESC`, params);

  return {
    asOf: today,
    scope: s.kind,
    openByAge,
    byProduct,
    byAdjuster,
    waitingForSignature: waiting,
    openByLoss: losses.map((l) => ({ loss: l.loss, count: l.n, paidCents: l.paid, filter: { loss: l.loss, open: true } })),
    totals: {
      openClaims: open.length,
      openReserveCents: open.reduce((s2, r) => s2 + (r.reserve_cents || 0), 0),
    },
  };
}

// ---------------------------------------------------------------- export

export function exportCsv(ctx, opts) {
  const list = buildList(db2(ctx), opts);
  const cols = [
    ['claim', (r) => r.id], ['status', (r) => r.status], ['office', (r) => r.office],
    ['adjuster', (r) => r.adjusterName || ''], ['adjusterId', (r) => r.adjusterId || ''],
    ['customer', (r) => r.customerName || ''], ['customerId', (r) => r.customerId || ''],
    ['policy', (r) => r.policyId], ['product', (r) => r.product || ''],
    ['loss', (r) => r.loss], ['lossDate', (r) => r.lossDate || ''], ['reported', (r) => r.reported || ''],
    ['reserveCents', (r) => r.reserveCents == null ? '' : r.reserveCents],
    ['estimateCents', (r) => r.estimateCents == null ? '' : r.estimateCents],
    ['paidCents', (r) => r.paidCents == null ? '' : r.paidCents],
    ['waitingCents', (r) => r.waitingCents || 0],
    ['covered', (r) => r.covered ? 'yes' : 'no'],
    ['overdue', (r) => r.overdue ? 'yes' : 'no'],
    ['daysIdle', (r) => r.daysIdle == null ? '' : r.daysIdle],
    ['lastActivity', (r) => r.lastActivity || ''],
    ['version', (r) => r.version],
    ['flags', (r) => (r.flags || []).join(' ')],
  ];
  const esc = (v) => {
    const s = String(v == null ? '' : v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [cols.map((c) => c[0]).join(',')];
  for (const r of list.rows) lines.push(cols.map((c) => esc(c[1](r))).join(','));
  return { csv: lines.join('\n') + '\n', count: list.rows.length, total: list.total };
}

function db2(ctx) { return ctx.db; }

export { ApiError, bad, denied, missing };
