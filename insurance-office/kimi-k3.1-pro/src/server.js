'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { openDatabase, BUSINESS_DATE } = require('./db.js');

const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const DATABASE_PATH = path.join(ROOT, 'data', 'portal.sqlite');
const FILM_DIR = '/tmp/opencode';
const STATUS_VALUES = new Set(['NEW', 'OPEN', 'DECIDED', 'CLOSED']);
const INTAKE_EXCEPTIONS = new Set(['DEPARTED_ADJUSTER', 'LOSS_NOT_COVERED', 'POLICY_INACTIVE', 'CLOSED_WITH_RESERVE']);
const SOURCE_CODES = JSON.parse(fs.readFileSync(fs.existsSync(path.join(ROOT, 'seed', 'codes.json')) ? path.join(ROOT, 'seed', 'codes.json') : path.join(ROOT, 'codes.json'), 'utf8'));

class HttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

const fail = (status, message, extra) => { throw new HttpError(status, message, extra); };
const cleanText = (value, max = 4000) => String(value ?? '').trim().slice(0, max);
const isDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
const isCents = value => Number.isSafeInteger(value);
const normalizeSearch = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const daysBetween = (from, to = BUSINESS_DATE) => Math.floor((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${String(from).slice(0, 10)}T00:00:00Z`)) / 86400000);
const json = value => value === undefined ? null : JSON.stringify(value);
const fromJson = value => value === null || value === undefined ? null : JSON.parse(value);
const moneyText = cents => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);

function userObject(row) {
  if (!row) return null;
  return {
    id: row.user_id,
    name: row.name,
    role: row.role,
    team: row.team,
    payLimitCents: row.pay_limit_cents,
    started: row.started,
    left: row.left
  };
}

function paymentObject(row) {
  return {
    id: row.id,
    claimId: row.claim_id,
    originalClaimId: row.raw_claim_id,
    date: row.date,
    payee: row.payee,
    amountCents: row.amount_cents,
    status: row.status,
    enteredBy: row.entered_by,
    enteredByName: row.entered_by_name || row.entered_by,
    signedBy: row.signed_by,
    signedByName: row.signed_by_name || null,
    key: row.idempotency_key || null
  };
}

function exceptionObject(row) {
  return {
    id: row.id,
    type: row.type,
    entityType: row.entity_type,
    entityId: row.entity_id,
    claimId: row.claim_id,
    severity: row.severity,
    title: row.title,
    detail: row.detail
  };
}

const LAST_ACTIVITY_SQL = `MAX(
  c.reported_date,
  COALESCE((SELECT MAX(substr(n.at, 1, 10)) FROM notes n WHERE n.claim_id = c.id AND substr(n.at, 1, 10) <= '${BUSINESS_DATE}'), c.reported_date),
  COALESCE((SELECT MAX(pay.date) FROM payments pay WHERE pay.claim_id = c.id AND pay.date <= '${BUSINESS_DATE}'), c.reported_date)
)`;

function scopeClause(user, alias = 'c') {
  if (user.role === 'ADJUSTER') return { sql: ` WHERE ${alias}.adjuster_id = ?`, params: [user.id] };
  if (user.role === 'SUPERVISOR') return { sql: ` WHERE ${alias}.office = ?`, params: [user.team] };
  return { sql: '', params: [] };
}

function canAccessClaim(user, claim) {
  if (!claim) return false;
  if (user.role === 'ADJUSTER') return claim.adjuster_id === user.id;
  if (user.role === 'SUPERVISOR') return claim.office === user.team;
  return user.role === 'INTAKE' || user.role === 'AUDITOR';
}

function getClaimOrThrow(db, user, id) {
  const claim = db.prepare('SELECT * FROM claims WHERE id = ?').get(id);
  if (!claim) fail(404, `Claim ${id} was not found.`);
  if (!canAccessClaim(user, claim)) fail(403, 'Your role does not have access to this claim.');
  return claim;
}

function coverageFor(claim, policy) {
  const active = policy.start_date <= claim.loss_date && (!policy.end_date || claim.loss_date <= policy.end_date);
  const included = ` ${policy.covers} `.includes(` ${claim.loss_code} `);
  let reason;
  if (!active) {
    reason = claim.loss_date < policy.start_date
      ? `The policy starts ${policy.start_date}, after the ${claim.loss_date} loss. No payment can be issued until this legacy exception is reviewed.`
      : `The policy ended ${policy.end_date}, before the ${claim.loss_date} loss. No payment can be issued until this legacy exception is reviewed.`;
  } else if (!included) {
    reason = `${SOURCE_CODES.losses[claim.loss_code] || claim.loss_code} (${claim.loss_code}) is not one of this policy’s covered losses.`;
  } else {
    reason = `The policy was active on ${claim.loss_date} and includes ${SOURCE_CODES.losses[claim.loss_code] || claim.loss_code}.`;
  }
  return { covered: active && included, active, included, reason };
}

function decorateClaim(raw, exceptionTypes = []) {
  const coverage = coverageFor(raw, raw);
  const lastActivity = raw.last_activity || raw.reported_date;
  const daysIdle = Math.max(0, daysBetween(lastActivity));
  const daysOpen = Math.max(0, daysBetween(raw.reported_date));
  const open = raw.status !== 'CLOSED';
  const overdue = open && daysIdle > 30;
  const departed = exceptionTypes.includes('DEPARTED_ADJUSTER');
  let priorityReason = 'Routine review';
  if (!open) priorityReason = 'Closed — history retained';
  else if (raw.held_count > 0) priorityReason = `${raw.held_count} payment${raw.held_count === 1 ? '' : 's'} waiting for a second signature`;
  else if (departed) priorityReason = 'Assigned to a departed adjuster — reassign';
  else if (!raw.adjuster_id) priorityReason = 'Unassigned — ready for handoff';
  else if (!coverage.covered) priorityReason = coverage.active ? 'Loss type needs a coverage review' : 'Policy period exception needs review';
  else if (overdue) priorityReason = `${daysIdle} days without customer or payment activity`;
  else if (raw.status === 'NEW') priorityReason = 'First notice is ready for review';
  else if (raw.status === 'DECIDED') priorityReason = 'Decision made — settle and close';
  else if (daysIdle >= 14) priorityReason = `Follow up after ${daysIdle} days idle`;
  const priorityScore = open ? Math.min(100, Math.max(5, Math.round(
    daysIdle * 0.85 + Math.min(18, daysOpen * 0.08) +
    (raw.held_count > 0 ? 36 : 0) + (!raw.adjuster_id ? 35 : 0) +
    (departed ? 50 : 0) + (!coverage.covered ? 16 : 0) + (raw.status === 'NEW' ? 12 : 0)
  ))) : 0;
  return {
    id: raw.id,
    status: raw.status,
    policyId: raw.policy_id,
    lossDate: raw.loss_date,
    reportedDate: raw.reported_date,
    closedDate: raw.closed_date,
    adjusterId: raw.adjuster_id,
    adjusterName: raw.adjuster_name || null,
    reserveCents: raw.reserve_cents,
    estimateCents: raw.estimate_cents,
    paidCents: raw.paid_cents,
    customerId: raw.customer_id,
    customerName: raw.customer_name,
    office: raw.office,
    product: raw.product,
    lossCode: raw.loss_code,
    lossName: SOURCE_CODES.losses[raw.loss_code] || raw.loss_code,
    description: raw.description,
    whatHappened: raw.description,
    place: raw.place,
    lastActivity,
    daysIdle,
    daysOpen,
    overdue,
    covered: coverage.covered,
    coverageActive: coverage.active,
    coverageIncluded: coverage.included,
    coverageReason: coverage.reason,
    priorityScore,
    priorityReason,
    version: raw.version,
    heldCount: raw.held_count,
    issuedCount: raw.issued_count,
    exceptionTypes
  };
}

function claimRows(db, user) {
  const scope = scopeClause(user);
  const rows = db.prepare(`
    SELECT c.*, py.customer_id, py.product, py.covers, py.limit_cents, py.deductible_cents,
      py.premium_cents, py.start_date, py.end_date, py.ended_because,
      cu.name AS customer_name, u.name AS adjuster_name,
      ${LAST_ACTIVITY_SQL} AS last_activity,
      COALESCE((SELECT SUM(pay.amount_cents) FROM payments pay WHERE pay.claim_id = c.id AND pay.status = 'ISSUED' AND pay.date <= '${BUSINESS_DATE}'), 0) AS paid_cents,
      (SELECT COUNT(*) FROM payments pay WHERE pay.claim_id = c.id AND pay.status = 'HELD') AS held_count,
      (SELECT COUNT(*) FROM payments pay WHERE pay.claim_id = c.id AND pay.status = 'ISSUED' AND pay.date <= '${BUSINESS_DATE}') AS issued_count
    FROM claims c
    JOIN policies py ON py.policy_id = c.policy_id
    JOIN customers cu ON cu.customer_id = py.customer_id
    LEFT JOIN users u ON u.user_id = c.adjuster_id
    ${scope.sql}
  `).all(...scope.params);
  const exceptions = db.prepare('SELECT claim_id, type FROM exceptions WHERE claim_id IS NOT NULL').all();
  const exceptionMap = new Map();
  for (const item of exceptions) {
    if (!exceptionMap.has(item.claim_id)) exceptionMap.set(item.claim_id, []);
    exceptionMap.get(item.claim_id).push(item.type);
  }
  return rows.map(row => decorateClaim(row, exceptionMap.get(row.id) || []));
}

function simpleClaim(row, user) {
  return {
    id: row.id,
    status: row.status.toLowerCase(),
    policyId: row.policyId ?? row.policy_id,
    lossDate: row.lossDate ?? row.loss_date,
    adjusterId: row.adjusterId ?? row.adjuster_id ?? null,
    reserveCents: row.reserveCents ?? row.reserve_cents,
    paidCents: user.role === 'INTAKE' ? null : dbPaid(row),
    covered: row.covered,
    version: row.version
  };
}

function dbPaid(row) {
  // Decorated rows already carry the aggregate; raw rows are only used internally after a write.
  return Number(row.paidCents ?? row.paid_cents ?? 0);
}

function policyObject(raw) {
  return {
    id: raw.policy_id,
    customerId: raw.customer_id,
    office: raw.office,
    product: raw.product,
    insured: raw.insured,
    covers: raw.covers.split(/\s+/).filter(Boolean),
    limitCents: raw.limit_cents,
    deductibleCents: raw.deductible_cents,
    premiumCents: raw.premium_cents,
    startDate: raw.start_date,
    endDate: raw.end_date,
    endedBecause: raw.ended_because
  };
}

function paymentRows(db, claimId) {
  return db.prepare(`
    SELECT p.*, e.name AS entered_by_name, s.name AS signed_by_name
    FROM payments p
    JOIN users e ON e.user_id = p.entered_by
    LEFT JOIN users s ON s.user_id = p.signed_by
    WHERE p.claim_id = ? ORDER BY p.date, p.id
  `).all(claimId).map(paymentObject);
}

function historyRows(db, claimId, user) {
  const paymentFilter = user.role === 'INTAKE' ? ` AND h.field NOT IN ('payment', 'paymentApproval')` : '';
  return db.prepare(`
    SELECT h.*, u.name AS user_name FROM history h
    LEFT JOIN users u ON u.user_id = h.user_id
    WHERE h.claim_id = ?${paymentFilter} ORDER BY h.at, h.id
  `).all(claimId).map(row => ({
    at: row.at,
    userId: row.user_id,
    userName: row.user_name || null,
    field: row.field,
    from: fromJson(row.from_json),
    to: fromJson(row.to_json),
    paymentId: user.role === 'INTAKE' ? null : row.payment_id
  }));
}

function nextEventTime(db) {
  const row = db.prepare("SELECT value FROM metadata WHERE key = 'event_sequence'").get();
  const sequence = Number(row?.value || 0) + 1;
  db.prepare("INSERT INTO metadata(key, value) VALUES('event_sequence', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(String(sequence));
  const seconds = 14 * 3600 + sequence;
  const hh = String(Math.floor(seconds / 3600) % 24).padStart(2, '0');
  const mm = String(Math.floor(seconds / 60) % 60).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');
  return `${BUSINESS_DATE}T${hh}:${mm}:${ss}`;
}

function addHistory(db, claimId, at, userId, field, from, to, paymentId = null) {
  db.prepare('INSERT INTO history(claim_id, at, user_id, field, from_json, to_json, payment_id, source) VALUES(?,?,?,?,?,?,?,?)')
    .run(claimId, at, userId, field, json(from), json(to), paymentId, 'portal');
}

function fullClaim(db, user, id) {
  getClaimOrThrow(db, user, id);
  const row = claimRows(db, user).find(item => item.id === id);
  if (!row) fail(404, `Claim ${id} was not found in your scope.`);
  const raw = db.prepare(`
    SELECT c.*, py.customer_id, py.office AS policy_office, py.product, py.insured, py.covers,
      py.limit_cents, py.deductible_cents, py.premium_cents, py.start_date, py.end_date,
      py.ended_because, cu.name AS customer_name, u.name AS adjuster_name
    FROM claims c JOIN policies py ON py.policy_id = c.policy_id
    JOIN customers cu ON cu.customer_id = py.customer_id
    LEFT JOIN users u ON u.user_id = c.adjuster_id WHERE c.id = ?
  `).get(id);
  const customer = db.prepare('SELECT * FROM customers WHERE customer_id = ?').get(raw.customer_id);
  const notes = db.prepare(`
    SELECT n.*, u.name AS user_name FROM notes n JOIN users u ON u.user_id = n.user_id
    WHERE n.claim_id = ? ORDER BY n.at, n.id
  `).all(id).map(note => ({ id: note.id, at: note.at, userId: note.user_id, userName: note.user_name, body: note.body }));
  const exceptions = db.prepare('SELECT * FROM exceptions WHERE claim_id = ? ORDER BY id').all(id)
    .filter(item => user.role !== 'INTAKE' || INTAKE_EXCEPTIONS.has(item.type)).map(exceptionObject);
  const canPatch = user.role === 'ADJUSTER' || user.role === 'SUPERVISOR';
  const canAssign = canPatch || user.role === 'INTAKE';
  const nextActions = [];
  if (!row.adjusterId) nextActions.push('Hand off to an active adjuster in this office.');
  if (!row.covered) nextActions.push('Resolve the coverage exception before entering a payment.');
  if (row.heldCount) nextActions.push(`Obtain a second signature for ${row.heldCount} held payment${row.heldCount === 1 ? '' : 's'}.`);
  if (row.overdue) nextActions.push('Contact the customer and record a next step; this claim is overdue.');
  if (row.status === 'NEW') nextActions.push('Review the facts, coverage, and estimate, then open the claim.');
  if (row.status === 'DECIDED' && row.reserveCents > 0) nextActions.push('Settle remaining payments and reduce the reserve before closing.');
  if (!nextActions.length && row.status !== 'CLOSED') nextActions.push('Confirm the file is complete, then decide or close the claim.');
  if (row.status === 'CLOSED') nextActions.push('The claim is closed. Its complete record remains available for review.');
  return {
    claim: user.role === 'INTAKE' ? { ...row, paidCents: null } : row,
    customer: {
      id: customer.customer_id, name: customer.name, born: customer.born,
      phone: customer.phone, email: customer.email, address: customer.address,
      town: customer.town, since: customer.since
    },
    policy: policyObject({ ...raw, office: raw.policy_office }),
    payments: user.role === 'INTAKE' ? null : paymentRows(db, id),
    notes,
    history: historyRows(db, id, user),
    exceptions,
    permissions: {
      canPatch,
      canAssign,
      canPay: canPatch && row.status !== 'CLOSED',
      canNote: user.role !== 'AUDITOR',
      canApprove: user.role === 'SUPERVISOR'
    },
    nextActions
  };
}

function reportFromRows(db, user, rows) {
  if (user.role === 'INTAKE') fail(403, 'Financial reports are not available to intake.');
  const open = rows.filter(row => row.status !== 'CLOSED');
  let paidCents;
  if (user.role === 'ADJUSTER') {
    paidCents = db.prepare("SELECT COALESCE(SUM(p.amount_cents),0) AS total FROM payments p JOIN claims c ON c.id=p.claim_id WHERE p.status='ISSUED' AND p.date<=? AND c.adjuster_id=?").get(BUSINESS_DATE, user.id).total;
  } else if (user.role === 'SUPERVISOR') {
    paidCents = db.prepare("SELECT COALESCE(SUM(p.amount_cents),0) AS total FROM payments p JOIN claims c ON c.id=p.claim_id WHERE p.status='ISSUED' AND p.date<=? AND c.office=?").get(BUSINESS_DATE, user.team).total;
  } else {
    // The auditor's global cash report intentionally includes quarantined P30440.
    paidCents = db.prepare("SELECT COALESCE(SUM(amount_cents),0) AS total FROM payments WHERE status='ISSUED' AND date<=?").get(BUSINESS_DATE).total;
  }
  return {
    openClaims: open.length,
    openReserveCents: open.reduce((sum, row) => sum + row.reserveCents, 0),
    paidCents: Number(paidCents),
    overdueClaims: open.filter(row => row.overdue).length
  };
}

function approvals(db, user) {
  if (user.role === 'INTAKE') return [];
  const scope = scopeClause(user);
  return db.prepare(`
    SELECT p.*, e.name AS entered_by_name, s.name AS signed_by_name
    FROM payments p JOIN claims c ON c.id = p.claim_id
    JOIN users e ON e.user_id = p.entered_by LEFT JOIN users s ON s.user_id = p.signed_by
    ${scope.sql ? `${scope.sql} AND` : 'WHERE'} p.status = 'HELD'
    ORDER BY p.date DESC, p.id DESC
  `).all(...scope.params).map(paymentObject);
}

function scopedExceptions(db, user, rows) {
  const ids = new Set(rows.map(row => row.id));
  return db.prepare('SELECT * FROM exceptions ORDER BY severity = \'critical\' DESC, id').all().filter(item => {
    if (user.role === 'INTAKE' && !INTAKE_EXCEPTIONS.has(item.type)) return false;
    if (!item.claim_id) return user.role === 'AUDITOR';
    return ids.has(item.claim_id);
  }).map(exceptionObject);
}

function agingRows(rows) {
  const definitions = [
    ['0–7 days', 0, 7], ['8–30 days', 8, 30], ['31–60 days', 31, 60],
    ['61–90 days', 61, 90], ['91+ days', 91, Infinity]
  ];
  const open = rows.filter(row => row.status !== 'CLOSED');
  return definitions.map(([bucket, min, max]) => ({ bucket, count: open.filter(row => row.daysOpen >= min && row.daysOpen <= max).length }));
}

function analytics(db, user, rows) {
  if (user.role === 'INTAKE') fail(403, 'Analytics are not available to intake.');
  const report = reportFromRows(db, user, rows);
  const products = Object.keys(SOURCE_CODES.products).map(product => {
    const productRows = rows.filter(row => row.product === product);
    const open = productRows.filter(row => row.status !== 'CLOSED');
    const paidCents = productRows.reduce((sum, row) => sum + row.paidCents, 0);
    const reserveCents = open.reduce((sum, row) => sum + row.reserveCents, 0);
    const scope = user.role === 'SUPERVISOR' ? 'WHERE office = ? AND' : 'WHERE';
    const params = user.role === 'SUPERVISOR' ? [user.team, product, BUSINESS_DATE, BUSINESS_DATE] : [product, BUSINESS_DATE, BUSINESS_DATE];
    const premiumCents = db.prepare(`SELECT COALESCE(SUM(premium_cents),0) AS total FROM policies ${scope} product = ? AND start_date <= ? AND (end_date IS NULL OR end_date >= ?)`).get(...params).total;
    return {
      product,
      openClaims: open.length,
      reserveCents,
      paidCents,
      premiumCents: Number(premiumCents),
      lossRatio: premiumCents ? (paidCents + reserveCents) / premiumCents : 0
    };
  });
  const workloadMap = new Map();
  for (const row of rows) {
    if (!row.adjusterId) continue;
    if (!workloadMap.has(row.adjusterId)) workloadMap.set(row.adjusterId, { adjusterId: row.adjusterId, name: row.adjusterName || row.adjusterId, openClaims: 0, overdueClaims: 0, reserveCents: 0 });
    const item = workloadMap.get(row.adjusterId);
    if (row.status !== 'CLOSED') {
      item.openClaims += 1;
      item.reserveCents += row.reserveCents;
      if (row.overdue) item.overdueClaims += 1;
    }
  }
  if (user.role === 'SUPERVISOR') {
    const teamUsers = db.prepare("SELECT user_id, name FROM users WHERE role='ADJUSTER' AND team=? AND left IS NULL").all(user.team);
    for (const member of teamUsers) {
      if (!workloadMap.has(member.user_id)) workloadMap.set(member.user_id, { adjusterId: member.user_id, name: member.name, openClaims: 0, overdueClaims: 0, reserveCents: 0 });
    }
  }
  const unallocatedPaidCents = user.role === 'AUDITOR'
    ? Number(db.prepare("SELECT COALESCE(SUM(amount_cents),0) total FROM payments WHERE claim_id IS NULL AND status='ISSUED' AND date<=?").get(BUSINESS_DATE).total)
    : 0;
  return {
    report,
    aging: agingRows(rows),
    products,
    workload: [...workloadMap.values()].sort((a, b) => b.overdueClaims - a.overdueClaims || b.openClaims - a.openClaims || a.name.localeCompare(b.name)),
    approvals: approvals(db, user),
    exceptions: scopedExceptions(db, user, rows),
    unallocatedPaidCents
  };
}

function filterAndSortRows(rows, query, user) {
  let result = rows.slice();
  const get = key => cleanText(query.get(key), 300);
  const q = normalizeSearch(get('q'));
  if (q) {
    const terms = q.split(/\s+/).filter(Boolean);
    result = result.filter(row => {
      const haystack = normalizeSearch([row.id, row.customerName, row.policyId, row.lossName, row.lossCode, row.adjusterName, row.office, row.description].join(' '));
      return terms.every(term => haystack.includes(term));
    });
  }
  const status = get('status').toUpperCase();
  if (status) result = result.filter(row => row.status === status);
  for (const key of ['office', 'product', 'adjusterId']) {
    const value = get(key);
    if (value) result = result.filter(row => String(row[key]) === value);
  }
  const coverage = get('coverage').toLowerCase();
  if (coverage === 'valid') result = result.filter(row => row.covered);
  else if (coverage === 'exception') result = result.filter(row => !row.covered);
  else if (coverage === 'uncovered') result = result.filter(row => !row.coverageIncluded);
  else if (coverage === 'inactive') result = result.filter(row => !row.coverageActive);
  const age = get('age');
  if (age) {
    const ranges = { '0-7': [0, 7], '8-30': [8, 30], '31-60': [31, 60], '61-90': [61, 90], '90+': [91, Infinity] };
    const range = ranges[age];
    if (range) result = result.filter(row => row.daysOpen >= range[0] && row.daysOpen <= range[1]);
  }
  if (get('unassigned') === '1') result = result.filter(row => !row.adjusterId);
  if (get('overdue') === '1') result = result.filter(row => row.overdue);
  const metric = get('metric');
  if (metric === 'open' || metric === 'reserve' || metric === 'overdue') result = result.filter(row => row.status !== 'CLOSED');
  if (metric === 'reserve') result = result.filter(row => row.reserveCents !== 0);
  if (metric === 'overdue') result = result.filter(row => row.overdue);
  if (metric === 'paid') result = result.filter(row => row.issuedCount > 0);
  const ids = get('ids');
  if (ids) {
    const wanted = new Set(ids.split(',').map(value => value.trim()).filter(Boolean));
    result = result.filter(row => wanted.has(row.id));
  }
  const sort = get('sort') || 'lastActivity';
  const allowed = new Set(['id', 'customerName', 'lossDate', 'reportedDate', 'lastActivity', 'reserveCents', 'paidCents', 'priorityScore', 'status', 'adjusterName']);
  const field = allowed.has(sort) ? sort : 'lastActivity';
  const direction = get('dir').toLowerCase() === 'asc' ? 1 : -1;
  result.sort((a, b) => {
    const av = a[field] ?? '';
    const bv = b[field] ?? '';
    const comparison = typeof av === 'number' && typeof bv === 'number' ? av - bv : String(av).localeCompare(String(bv));
    return comparison * direction || a.id.localeCompare(b.id);
  });
  if (user.role === 'INTAKE') result = result.map(row => ({ ...row, paidCents: null }));
  return result;
}

function updateClaim(db, user, id, body, expectedVersionRequired = true) {
  if (user.role === 'AUDITOR') fail(403, 'Auditors have read-only access.');
  const claim = getClaimOrThrow(db, user, id);
  if (user.role === 'INTAKE' && (Object.hasOwn(body, 'reserveCents') || Object.hasOwn(body, 'status'))) {
    fail(403, Object.hasOwn(body, 'reserveCents') ? 'Intake cannot change financial reserves.' : 'Intake can hand off a claim but cannot decide or close it.');
  }
  if (user.role === 'ADJUSTER' && Object.hasOwn(body, 'adjusterId')) fail(403, 'Only intake or a supervisor can change claim assignment.');
  if (expectedVersionRequired && !Number.isInteger(body.version)) fail(422, 'Include the claim version you opened so changes cannot overwrite each other.');
  if (expectedVersionRequired && body.version !== claim.version) {
    fail(409, 'This claim changed after you opened it. Reload the latest version before applying your changes.', { version: claim.version });
  }
  const changes = [];
  if (Object.hasOwn(body, 'reserveCents')) {
    if (user.role === 'INTAKE') fail(403, 'Intake cannot change financial reserves.');
    if (!isCents(body.reserveCents) || body.reserveCents < 0) fail(422, 'Reserve must be a non-negative amount in whole cents.');
    if (body.reserveCents !== claim.reserve_cents) changes.push({ column: 'reserve_cents', field: 'reserveCents', from: claim.reserve_cents, to: body.reserveCents });
  }
  if (Object.hasOwn(body, 'adjusterId')) {
    if (user.role === 'ADJUSTER') fail(403, 'Only intake or a supervisor can change claim assignment.');
    const targetId = body.adjusterId === null || body.adjusterId === '' ? null : cleanText(body.adjusterId, 80);
    if (targetId) {
      const target = db.prepare('SELECT * FROM users WHERE user_id = ?').get(targetId);
      if (!target || target.role !== 'ADJUSTER') fail(422, 'Choose an adjuster for this claim.');
      if (target.left) fail(422, `${target.name} left on ${target.left}. Choose an active adjuster.`);
      if (target.team !== claim.office) fail(422, `${target.name} works for ${target.team}; this claim belongs to ${claim.office}.`);
    }
    if (targetId !== claim.adjuster_id) changes.push({ column: 'adjuster_id', field: 'adjusterId', from: claim.adjuster_id, to: targetId });
  }
  if (Object.hasOwn(body, 'status')) {
    if (user.role === 'INTAKE') fail(403, 'Intake can hand off a claim but cannot decide or close it.');
    const status = String(body.status || '').toUpperCase();
    if (!STATUS_VALUES.has(status)) fail(422, 'Claim status must be new, open, decided, or closed.');
    if (status === 'CLOSED') {
      const held = db.prepare("SELECT COUNT(*) AS count FROM payments WHERE claim_id=? AND status='HELD'").get(id).count;
      if (held) fail(422, `This claim cannot close while ${held} payment${held === 1 ? ' is' : 's are'} still waiting for a second signature.`);
    }
    if (status !== claim.status) changes.push({ column: 'status', field: 'status', from: claim.status.toLowerCase(), to: status.toLowerCase() });
  }
  if (!changes.length) {
    const row = claimRows(db, user).find(item => item.id === id);
    return simpleClaim(row, user);
  }
  db.exec('BEGIN IMMEDIATE');
  try {
    // Re-read after acquiring the write transaction; Node handles requests serially between awaits.
    const current = db.prepare('SELECT version FROM claims WHERE id=?').get(id);
    if (expectedVersionRequired && current.version !== body.version) fail(409, 'This claim changed after you opened it. Reload the latest version before applying your changes.', { version: current.version });
    const at = nextEventTime(db);
    const assignments = changes.map(change => `${change.column} = ?`);
    const values = changes.map(change => change.field === 'status' ? change.to.toUpperCase() : change.to);
    if (changes.some(change => change.field === 'status')) {
      const statusChange = changes.find(change => change.field === 'status');
      assignments.push('closed_date = ?');
      values.push(statusChange.to === 'closed' ? BUSINESS_DATE : null);
    }
    assignments.push('version = version + 1');
    db.prepare(`UPDATE claims SET ${assignments.join(', ')} WHERE id = ?`).run(...values, id);
    for (const change of changes) addHistory(db, id, at, user.id, change.field, change.from, change.to);
    const assignment = changes.find(change => change.field === 'adjusterId' && change.to);
    if (assignment) db.prepare("DELETE FROM exceptions WHERE claim_id=? AND type='DEPARTED_ADJUSTER'").run(id);
    const reserve = changes.find(change => change.field === 'reserveCents');
    if (reserve?.to === 0) db.prepare("DELETE FROM exceptions WHERE claim_id=? AND type='CLOSED_WITH_RESERVE'").run(id);
    const status = changes.find(change => change.field === 'status');
    if (status?.to === 'closed') {
      const reserveCents = reserve ? reserve.to : claim.reserve_cents;
      if (reserveCents > 0) {
        db.prepare("INSERT OR IGNORE INTO exceptions(type,entity_type,entity_id,claim_id,severity,title,detail) VALUES('CLOSED_WITH_RESERVE','claim',?,?,'warning','Closed claim retains a reserve',?)")
          .run(id, id, `Claim ${id} was closed with ${moneyText(reserveCents)} still reserved. The amount was not silently cleared.`);
      }
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
  const row = claimRows(db, user).find(item => item.id === id);
  return simpleClaim(row, user);
}

function createPayment(db, user, claimId, body) {
  if (!['ADJUSTER', 'SUPERVISOR'].includes(user.role)) fail(403, 'Your role cannot enter payments.');
  const claim = getClaimOrThrow(db, user, claimId);
  const amountCents = body.amountCents;
  const payee = cleanText(body.payee, 160);
  const key = cleanText(body.key, 200);
  if (!isCents(amountCents) || amountCents === 0 || Math.abs(amountCents) > 1_000_000_000_000) fail(422, 'Payment amount must be a non-zero amount in whole cents.');
  if (!payee) fail(422, 'Enter the person or business receiving this payment.');
  if (!key) fail(422, 'An idempotency key is required so a retried payment cannot be sent twice.');
  const requestHash = crypto.createHash('sha256').update(JSON.stringify([claimId, amountCents, payee])).digest('hex');
  db.exec('BEGIN IMMEDIATE');
  try {
    const existing = db.prepare('SELECT * FROM payments WHERE idempotency_key = ?').get(key);
    if (existing) {
      if (existing.request_hash !== requestHash) fail(409, 'This payment key was already used for a different payment. Use a new key.');
      if (existing.claim_id !== claimId || !canAccessClaim(user, claim)) fail(403, 'Your role cannot replay this payment.');
      db.exec('COMMIT');
      return { id: existing.id, status: existing.status === 'HELD' ? 'waiting' : 'paid' };
    }
    if (claim.status === 'CLOSED') fail(422, 'Reopen this closed claim before entering another payment or recovery.');
    const policy = db.prepare('SELECT * FROM policies WHERE policy_id=?').get(claim.policy_id);
    const coverage = coverageFor(claim, policy);
    if (amountCents > 0 && !coverage.active) fail(422, `This loss is outside the policy’s active period. ${coverage.reason}`);
    if (amountCents > 0 && !coverage.included) fail(422, `This policy does not cover ${SOURCE_CODES.losses[claim.loss_code] || claim.loss_code}. Review the coverage exception before paying.`);
    if (amountCents > 0) {
      const exposure = Number(db.prepare("SELECT COALESCE(SUM(amount_cents),0) total FROM payments WHERE claim_id=? AND status IN ('ISSUED','HELD')").get(claimId).total);
      if (exposure + amountCents > policy.limit_cents) {
        const remaining = Math.max(0, policy.limit_cents - exposure);
        fail(422, `This payment would exceed the policy limit of ${moneyText(policy.limit_cents)}. ${moneyText(remaining)} remains across issued and held payments, less recoveries.`);
      }
    }
    const authority = user.payLimitCents;
    const waiting = amountCents > 0 && (authority === null || amountCents > authority);
    const idRow = db.prepare("SELECT MAX(CAST(substr(id,2) AS INTEGER)) AS max_id FROM payments WHERE id GLOB 'P[0-9]*'").get();
    const paymentId = `P${String(Number(idRow.max_id || 31347) + 1).padStart(5, '0')}`;
    const status = waiting ? 'HELD' : 'ISSUED';
    db.prepare(`INSERT INTO payments(id,claim_id,raw_claim_id,date,payee,amount_cents,status,entered_by,signed_by,idempotency_key,request_hash)
      VALUES(?,?,?,?,?,?,?,?,NULL,?,?)`).run(paymentId, claimId, claimId, BUSINESS_DATE, payee, amountCents, status, user.id, key, requestHash);
    const at = nextEventTime(db);
    addHistory(db, claimId, at, user.id, 'payment', null, { id: paymentId, amountCents, payee, status: waiting ? 'waiting' : 'paid' }, paymentId);
    if (waiting) addHistory(db, claimId, at, user.id, 'paymentApproval', null, 'waiting', paymentId);
    db.exec('COMMIT');
    return { id: paymentId, status: waiting ? 'waiting' : 'paid' };
  } catch (error) {
    if (db.isTransaction) db.exec('ROLLBACK');
    throw error;
  }
}

function approvePayment(db, user, id) {
  if (user.role !== 'SUPERVISOR') {
    if (user.role === 'ADJUSTER') fail(403, 'An adjuster cannot sign for a payment. A supervisor must provide the second signature.');
    fail(403, 'Only a supervisor can approve a held payment.');
  }
  const payment = db.prepare('SELECT * FROM payments WHERE id=?').get(id);
  if (!payment) fail(404, `Payment ${id} was not found.`);
  if (!payment.claim_id) fail(403, 'This quarantined payment cannot be approved without its original claim.');
  const claim = getClaimOrThrow(db, user, payment.claim_id);
  if (payment.status === 'ISSUED' && payment.signed_by) return { id, status: 'paid' };
  if (payment.status !== 'HELD') fail(422, 'This payment is not waiting for approval.');
  if (payment.entered_by === user.id) fail(403, 'Nobody can sign for their own payment. Ask another authorized supervisor.');
  const originator = db.prepare('SELECT * FROM users WHERE user_id=?').get(payment.entered_by);
  if (originator.team !== user.team) fail(403, 'You can only approve payments entered by your own team.');
  if (user.payLimitCents === null || payment.amount_cents > user.payLimitCents) fail(403, `This payment exceeds your ${moneyText(user.payLimitCents || 0)} signing authority.`);
  if (claim.status === 'CLOSED') fail(422, 'Reopen the claim before approving this payment.');
  db.exec('BEGIN IMMEDIATE');
  try {
    const current = db.prepare('SELECT status FROM payments WHERE id=?').get(id);
    if (current.status !== 'HELD') {
      db.exec('COMMIT');
      return { id, status: 'paid' };
    }
    db.prepare("UPDATE payments SET status='ISSUED', signed_by=? WHERE id=? AND status='HELD'").run(user.id, id);
    const at = nextEventTime(db);
    addHistory(db, claim.id, at, user.id, 'paymentApproval', 'waiting', { paymentId: id, status: 'paid', signedBy: user.id }, id);
    db.exec('COMMIT');
    return { id, status: 'paid' };
  } catch (error) {
    if (db.isTransaction) db.exec('ROLLBACK');
    throw error;
  }
}

function createClaim(db, user, body) {
  if (user.role !== 'INTAKE') fail(403, 'Only intake can open a first notice of loss.');
  const policyId = cleanText(body.policyId, 40);
  const policy = db.prepare('SELECT * FROM policies WHERE policy_id=?').get(policyId);
  if (!policy) fail(422, 'Choose a valid policy from customer lookup.');
  const lossCode = cleanText(body.lossCode, 10).toUpperCase();
  if (!SOURCE_CODES.losses[lossCode]) fail(422, 'Choose a valid kind of loss.');
  if (!isDate(body.lossDate) || !isDate(body.reportedDate)) fail(422, 'Loss and reported dates must use YYYY-MM-DD.');
  if (body.lossDate > body.reportedDate) fail(422, 'The loss cannot happen after it was reported.');
  if (body.reportedDate > BUSINESS_DATE) fail(422, `Reported date cannot be after ${BUSINESS_DATE}.`);
  const place = cleanText(body.place, 300);
  const description = cleanText(body.description, 4000);
  if (!place || !description) fail(422, 'Record where the loss happened and what the customer told you.');
  const estimateCents = body.estimateCents === undefined || body.estimateCents === null ? null : body.estimateCents;
  const reserveCents = body.reserveCents === undefined || body.reserveCents === null ? 0 : body.reserveCents;
  if (estimateCents !== null && (!isCents(estimateCents) || estimateCents < 0)) fail(422, 'Estimate must be a non-negative amount in whole cents.');
  if (!isCents(reserveCents) || reserveCents < 0) fail(422, 'Reserve must be a non-negative amount in whole cents.');
  let adjusterId = body.adjusterId ? cleanText(body.adjusterId, 80) : null;
  if (adjusterId) {
    const adjuster = db.prepare('SELECT * FROM users WHERE user_id=?').get(adjusterId);
    if (!adjuster || adjuster.role !== 'ADJUSTER' || adjuster.left || adjuster.team !== policy.office) fail(422, `Choose an active adjuster in ${policy.office}.`);
  }
  const year = BUSINESS_DATE.slice(2, 4);
  const max = db.prepare("SELECT MAX(CAST(substr(id,4) AS INTEGER)) AS value FROM claims WHERE id LIKE ?").get(`${year}-%`).value;
  const id = `${year}-${String(Number(max || 0) + 1).padStart(4, '0')}`;
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(`INSERT INTO claims(id,policy_id,office,status,adjuster_id,loss_code,loss_date,reported_date,closed_date,place,description,estimate_cents,reserve_cents,version)
      VALUES(?,?,?,'NEW',?,?,?,?,NULL,?,?,?,?,1)`).run(id, policyId, policy.office, adjusterId, lossCode, body.lossDate, body.reportedDate, place, description, estimateCents, reserveCents);
    const at = nextEventTime(db);
    addHistory(db, id, at, user.id, 'status', null, 'new');
    if (adjusterId) addHistory(db, id, at, user.id, 'adjusterId', null, adjusterId);
    db.prepare("INSERT INTO notes(claim_id,at,user_id,body,source_row) VALUES(?,?,?,?,0)").run(id, at, user.id, 'First notice of loss recorded in the Harbor & Pine portal.');
    db.exec('COMMIT');
  } catch (error) {
    if (db.isTransaction) db.exec('ROLLBACK');
    throw error;
  }
  const row = claimRows(db, user).find(item => item.id === id);
  return simpleClaim(row, user);
}

function csvCell(value) {
  const text = String(value ?? '');
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function exportCsv(rows, user) {
  const columns = [
    ['Claim', row => row.id], ['Customer', row => row.customerName], ['Policy', row => row.policyId],
    ['Loss', row => row.lossName], ['Loss code', row => row.lossCode], ['Product', row => row.product],
    ['Status', row => row.status], ['Adjuster', row => row.adjusterName || 'Unassigned'], ['Office', row => row.office],
    ['Loss date', row => row.lossDate], ['Last activity', row => row.lastActivity], ['Days idle', row => row.daysIdle],
    ['Reserve (USD)', row => (row.reserveCents / 100).toFixed(2)]
  ];
  if (user.role !== 'INTAKE') {
    columns.push(['Net paid (USD)', row => (row.paidCents / 100).toFixed(2)]);
    columns.push(['Held payments', row => row.heldCount]);
  }
  columns.push(['Priority score', row => row.priorityScore], ['Priority reason', row => row.priorityReason]);
  return '\uFEFF' + [columns.map(([name]) => csvCell(name)).join(','), ...rows.map(row => columns.map(([, get]) => csvCell(get(row))).join(','))].join('\r\n') + '\r\n';
}

function createServer() {
  if (!fs.existsSync(DATABASE_PATH)) throw new Error('Database is missing. Run ./build first.');
  const mainDb = openDatabase(DATABASE_PATH);
  const sessions = new Map();

  function destroySession(sid) {
    const session = sessions.get(sid);
    if (!session) return;
    sessions.delete(sid);
    clearTimeout(session.cleanupTimer);
    if (session.db !== mainDb) {
      try { session.db.close(); } catch { /* Already closed. */ }
      for (const suffix of ['', '-wal', '-shm']) {
        try { fs.unlinkSync(session.dbPath + suffix); } catch { /* File may already be gone. */ }
      }
    }
  }

  function getContext(req) {
    const cookies = Object.fromEntries(String(req.headers.cookie || '').split(';').map(part => part.trim()).filter(Boolean).map(part => {
      const index = part.indexOf('=');
      return [decodeURIComponent(index < 0 ? part : part.slice(0, index)), decodeURIComponent(index < 0 ? '' : part.slice(index + 1))];
    }));
    const sid = cookies.hp_session;
    const session = sid && sessions.get(sid);
    if (!session) fail(401, 'Sign in to continue.');
    const row = session.db.prepare('SELECT * FROM users WHERE user_id=?').get(session.userId);
    if (!row || row.left) fail(403, 'This account is no longer active.');
    return { sid, session, db: session.db, user: userObject(row) };
  }

  function setSessionCookie(res, sid) {
    res.setHeader('Set-Cookie', `hp_session=${encodeURIComponent(sid)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=86400`);
  }

  function newSession(res, userId, db = mainDb, dbPath = DATABASE_PATH) {
    const sid = crypto.randomUUID();
    sessions.set(sid, { userId, db, dbPath, cleanupTimer: null });
    setSessionCookie(res, sid);
    return sid;
  }

  async function readBody(req) {
    const length = Number(req.headers['content-length'] || 0);
    if (length > 1_000_000) fail(413, 'Request is too large.');
    let text = '';
    for await (const chunk of req) {
      text += chunk;
      if (Buffer.byteLength(text) > 1_000_000) fail(413, 'Request is too large.');
    }
    if (!text.trim()) return {};
    try {
      const body = JSON.parse(text);
      if (!body || Array.isArray(body) || typeof body !== 'object') fail(400, 'Send a JSON object.');
      return body;
    } catch (error) {
      if (error instanceof HttpError) throw error;
      fail(400, 'The request body is not valid JSON.');
    }
  }

  async function api(req, res, url) {
    const pathname = url.pathname;
    const method = req.method;
    if (pathname === '/api/film/start' && method === 'POST') {
      const oldSid = String(req.headers.cookie || '').match(/(?:^|;\s*)hp_session=([^;]+)/)?.[1];
      if (oldSid) destroySession(decodeURIComponent(oldSid));
      fs.mkdirSync(FILM_DIR, { recursive: true });
      const dbPath = path.join(FILM_DIR, `harbor-pine-film-${crypto.randomUUID()}.sqlite`);
      mainDb.prepare('VACUUM INTO ?').run(dbPath);
      const filmDb = openDatabase(dbPath);
      const sid = newSession(res, 'praman', filmDb, dbPath);
      const session = sessions.get(sid);
      session.cleanupTimer = setTimeout(() => destroySession(sid), 10 * 60 * 1000);
      session.cleanupTimer.unref();
      sendJson(res, 200, { ok: true, user: userObject(filmDb.prepare("SELECT * FROM users WHERE user_id='praman'").get()) });
      return;
    }
    if (pathname === '/api/session' && method === 'POST') {
      const body = await readBody(req);
      const userId = cleanText(body.userId, 80);
      const cookieSid = String(req.headers.cookie || '').match(/(?:^|;\s*)hp_session=([^;]+)/)?.[1];
      const existing = cookieSid && sessions.get(decodeURIComponent(cookieSid));
      const db = existing?.db || mainDb;
      const row = db.prepare('SELECT * FROM users WHERE user_id=?').get(userId);
      if (!row) fail(404, 'That person was not found.');
      if (row.left) fail(403, `${row.name} left on ${row.left} and cannot sign in. Their historical work remains available.`);
      if (existing) {
        existing.userId = userId;
        setSessionCookie(res, decodeURIComponent(cookieSid));
      } else newSession(res, userId);
      sendJson(res, 200, { user: userObject(row) });
      return;
    }
    if (pathname === '/api/people' && method === 'GET') {
      sendJson(res, 200, mainDb.prepare('SELECT * FROM users ORDER BY role, name').all().map(userObject));
      return;
    }
    const context = getContext(req);
    const { db, user } = context;
    if (pathname === '/api/session' && method === 'GET') {
      sendJson(res, 200, { user });
      return;
    }
    if (pathname === '/api/bootstrap' && method === 'GET') {
      const users = db.prepare('SELECT * FROM users ORDER BY role, name').all().map(userObject);
      sendJson(res, 200, { user, users, codes: SOURCE_CODES, businessDate: BUSINESS_DATE });
      return;
    }
    if (pathname === '/api/report' && method === 'GET') {
      sendJson(res, 200, reportFromRows(db, user, claimRows(db, user)));
      return;
    }
    if (pathname === '/api/dashboard' && method === 'GET') {
      const rows = claimRows(db, user);
      const intakeQueue = user.role === 'INTAKE' ? rows.filter(row => row.status === 'NEW').sort((a, b) => b.priorityScore - a.priorityScore || b.lastActivity.localeCompare(a.lastActivity)) : [];
      const report = user.role === 'INTAKE' ? {
        openClaims: intakeQueue.length,
        openReserveCents: intakeQueue.reduce((sum, row) => sum + row.reserveCents, 0),
        paidCents: null,
        overdueClaims: intakeQueue.filter(row => row.overdue).length
      } : reportFromRows(db, user, rows);
      const priorities = rows.filter(row => row.status !== 'CLOSED').sort((a, b) => b.priorityScore - a.priorityScore || b.daysIdle - a.daysIdle || a.id.localeCompare(b.id));
      sendJson(res, 200, { report, priorities, aging: agingRows(user.role === 'INTAKE' ? intakeQueue : rows), approvals: approvals(db, user), exceptions: scopedExceptions(db, user, rows).slice(0, 12), intakeQueue });
      return;
    }
    if (pathname === '/api/analytics' && method === 'GET') {
      sendJson(res, 200, analytics(db, user, claimRows(db, user)));
      return;
    }
    if (pathname === '/api/approvals' && method === 'GET') {
      sendJson(res, 200, approvals(db, user));
      return;
    }
    if (pathname === '/api/exceptions' && method === 'GET') {
      sendJson(res, 200, scopedExceptions(db, user, claimRows(db, user)));
      return;
    }
    if (pathname === '/api/customers' && method === 'GET') {
      if (user.role !== 'INTAKE') fail(403, 'Customer lookup for opening a claim is available to intake.');
      const q = normalizeSearch(url.searchParams.get('q'));
      if (q.length < 2) fail(422, 'Enter at least two letters, digits, or a policy number.');
      const matches = db.prepare('SELECT * FROM customers ORDER BY name').all().filter(customer => {
        const policies = db.prepare('SELECT * FROM policies WHERE customer_id=?').all(customer.customer_id);
        return normalizeSearch([customer.name, customer.customer_id, customer.phone, customer.email, ...policies.map(policy => policy.policy_id)].join(' ')).includes(q);
      }).slice(0, 8);
      const result = matches.map(customer => ({
        id: customer.customer_id, name: customer.name, phone: customer.phone, email: customer.email,
        address: customer.address, town: customer.town,
        policies: db.prepare('SELECT * FROM policies WHERE customer_id=? ORDER BY start_date DESC').all(customer.customer_id).map(policyObject)
      }));
      sendJson(res, 200, result);
      return;
    }
    if (pathname === '/api/views' && method === 'GET') {
      const views = db.prepare('SELECT * FROM saved_views WHERE user_id=? ORDER BY name').all(user.id).map(view => ({ id: view.id, name: view.name, filters: fromJson(view.filters_json) }));
      sendJson(res, 200, views);
      return;
    }
    if (pathname === '/api/views' && method === 'POST') {
      const body = await readBody(req);
      const name = cleanText(body.name, 60);
      if (!name) fail(422, 'Give this saved view a name.');
      const filters = body.filters && typeof body.filters === 'object' && !Array.isArray(body.filters) ? body.filters : {};
      const result = db.prepare('INSERT INTO saved_views(user_id,name,filters_json,created_at) VALUES(?,?,?,?)').run(user.id, name, JSON.stringify(filters), `${BUSINESS_DATE} 12:00:00`);
      sendJson(res, 201, { id: Number(result.lastInsertRowid), name, filters });
      return;
    }
    const viewMatch = pathname.match(/^\/api\/views\/(\d+)$/);
    if (viewMatch && method === 'DELETE') {
      const result = db.prepare('DELETE FROM saved_views WHERE id=? AND user_id=?').run(Number(viewMatch[1]), user.id);
      if (!result.changes) fail(404, 'Saved view not found.');
      sendJson(res, 200, { ok: true });
      return;
    }
    if (pathname === '/api/export' && method === 'GET') {
      const rows = filterAndSortRows(claimRows(db, user), url.searchParams, user);
      const body = exportCsv(rows, user);
      res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="harbor-pine-claims-${BUSINESS_DATE}.csv"`, 'Cache-Control': 'no-store' });
      res.end(body);
      return;
    }
    if (pathname === '/api/claims/bulk' && method === 'POST') {
      const body = await readBody(req);
      if (!Array.isArray(body.ids) || !body.ids.length || body.ids.length > 200) fail(422, 'Select between 1 and 200 claims to update.');
      if (!Object.hasOwn(body, 'adjusterId') && !Object.hasOwn(body, 'status')) fail(422, 'Choose an assignment or status to update.');
      let updated = 0;
      const errors = [];
      for (const rawId of new Set(body.ids)) {
        const id = cleanText(rawId, 40);
        try {
          const claim = getClaimOrThrow(db, user, id);
          updateClaim(db, user, id, { ...body, version: claim.version });
          updated += 1;
        } catch (error) {
          if (!(error instanceof HttpError)) throw error;
          errors.push({ id, error: error.message });
        }
      }
      sendJson(res, 200, { updated, errors });
      return;
    }
    if (pathname === '/api/claims' && method === 'GET') {
      const filtered = filterAndSortRows(claimRows(db, user), url.searchParams, user);
      const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get('pageSize')) || 50));
      const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
      const page = Math.min(pages, Math.max(1, Number(url.searchParams.get('page')) || 1));
      const rows = filtered.slice((page - 1) * pageSize, page * pageSize);
      sendJson(res, 200, { rows, total: filtered.length, page, pageSize });
      return;
    }
    if (pathname === '/api/claims' && method === 'POST') {
      const claim = createClaim(db, user, await readBody(req));
      sendJson(res, 201, claim);
      return;
    }
    const fullMatch = pathname.match(/^\/api\/claims\/([^/]+)\/full$/);
    if (fullMatch && method === 'GET') {
      sendJson(res, 200, fullClaim(db, user, decodeURIComponent(fullMatch[1])));
      return;
    }
    const historyMatch = pathname.match(/^\/api\/claims\/([^/]+)\/history$/);
    if (historyMatch && method === 'GET') {
      const id = decodeURIComponent(historyMatch[1]);
      getClaimOrThrow(db, user, id);
      sendJson(res, 200, historyRows(db, id, user));
      return;
    }
    const notesMatch = pathname.match(/^\/api\/claims\/([^/]+)\/notes$/);
    if (notesMatch && method === 'POST') {
      const id = decodeURIComponent(notesMatch[1]);
      if (user.role === 'AUDITOR') fail(403, 'Auditors have read-only access.');
      getClaimOrThrow(db, user, id);
      const body = await readBody(req);
      const note = cleanText(body.body, 4000);
      if (!note) fail(422, 'Write a note before saving.');
      const at = nextEventTime(db);
      db.exec('BEGIN IMMEDIATE');
      try {
        const result = db.prepare('INSERT INTO notes(claim_id,at,user_id,body,source_row) VALUES(?,?,?,?,0)').run(id, at, user.id, note);
        addHistory(db, id, at, user.id, 'note', null, note);
        db.exec('COMMIT');
        sendJson(res, 201, { id: Number(result.lastInsertRowid), at, userId: user.id, userName: user.name, body: note });
      } catch (error) {
        if (db.isTransaction) db.exec('ROLLBACK');
        throw error;
      }
      return;
    }
    const paymentsMatch = pathname.match(/^\/api\/claims\/([^/]+)\/payments$/);
    if (paymentsMatch && method === 'POST') {
      const result = createPayment(db, user, decodeURIComponent(paymentsMatch[1]), await readBody(req));
      sendJson(res, 200, result);
      return;
    }
    const claimMatch = pathname.match(/^\/api\/claims\/([^/]+)$/);
    if (claimMatch && method === 'GET') {
      const id = decodeURIComponent(claimMatch[1]);
      getClaimOrThrow(db, user, id);
      const row = claimRows(db, user).find(item => item.id === id);
      sendJson(res, 200, simpleClaim(row, user));
      return;
    }
    if (claimMatch && method === 'PATCH') {
      const result = updateClaim(db, user, decodeURIComponent(claimMatch[1]), await readBody(req));
      sendJson(res, 200, result);
      return;
    }
    const approveMatch = pathname.match(/^\/api\/payments\/([^/]+)\/approve$/);
    if (approveMatch && method === 'POST') {
      sendJson(res, 200, approvePayment(db, user, decodeURIComponent(approveMatch[1])));
      return;
    }
    fail(404, 'API endpoint not found.');
  }

  function sendJson(res, status, value, extra = {}) {
    const body = JSON.stringify(value);
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(body), 'Cache-Control': 'no-store', ...extra });
    res.end(body);
  }

  function serveStatic(req, res, url) {
    if (!['GET', 'HEAD'].includes(req.method)) {
      sendJson(res, 405, { error: 'Method not allowed.' });
      return;
    }
    const requested = url.pathname === '/' ? '/index.html' : url.pathname;
    let decoded;
    try { decoded = decodeURIComponent(requested); } catch { fail(400, 'Invalid URL.'); }
    const filePath = path.resolve(PUBLIC_DIR, `.${decoded}`);
    if (!filePath.startsWith(`${PUBLIC_DIR}${path.sep}`)) fail(403, 'Invalid path.');
    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      const index = path.join(PUBLIC_DIR, 'index.html');
      const body = fs.readFileSync(index);
      res.writeHead(200, staticHeaders(index, body.length));
      res.end(req.method === 'HEAD' ? undefined : body);
      return;
    }
    const body = fs.readFileSync(filePath);
    res.writeHead(200, staticHeaders(filePath, body.length));
    res.end(req.method === 'HEAD' ? undefined : body);
  }

  function staticHeaders(filePath, length) {
    const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
    return {
      'Content-Type': types[path.extname(filePath)] || 'application/octet-stream',
      'Content-Length': length,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' blob:; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"
    };
  }

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://127.0.0.1');
      if (url.pathname.startsWith('/api/')) await api(req, res, url);
      else serveStatic(req, res, url);
    } catch (error) {
      if (res.headersSent) {
        res.end();
        return;
      }
      const status = error instanceof HttpError ? error.status : 500;
      const message = error instanceof HttpError ? error.message : 'The server could not complete this request. Please try again.';
      if (status === 500) console.error(error);
      sendJson(res, status, { error: message, ...(error.extra || {}) });
    }
  });

  server.on('close', () => {
    for (const sid of [...sessions.keys()]) destroySession(sid);
    try { mainDb.close(); } catch { /* Already closed. */ }
  });
  return server;
}

module.exports = { createServer, HttpError };

if (require.main === module) {
  const args = process.argv.slice(2);
  let port = 3000;
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === '--port') {
      port = Number(args[index + 1]);
      index += 1;
    } else {
      console.error(`Unknown argument: ${args[index]}`);
      process.exit(2);
    }
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    console.error('Port must be an integer between 1 and 65535.');
    process.exit(2);
  }
  const server = createServer();
  server.listen(port, '127.0.0.1', () => console.log(`Harbor & Pine claims is ready at http://127.0.0.1:${port}/`));
  const stop = () => server.close(() => process.exit(0));
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}
