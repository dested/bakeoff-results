import { Database } from 'bun:sqlite';
import {
  evaluateCoverage,
  formatMoney,
  mapPaymentStatusToApi,
  portalNowIso,
  portalNowMinute,
} from './domain';
import {
  getClaimApiObject,
  getLossLabel,
  getPersonById,
  Person,
} from './queries';
import { PORTAL_TODAY } from './schema';

export class HttpError extends Error {
  public readonly status: number;
  public readonly extra?: Record<string, unknown>;
  constructor(status: number, message: string, extra?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

const VALID_STATUSES = new Set(['new', 'open', 'decided', 'closed']);

function recordHistory(
  db: Database,
  claimId: string,
  userId: string,
  field: string,
  fromVal: unknown,
  toVal: unknown,
  isPaymentEvent = false
) {
  db.run(
    `INSERT INTO claim_history (claim_id, at, user_id, field, from_json, to_json, is_payment_event)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      claimId,
      portalNowIso(PORTAL_TODAY),
      userId,
      field,
      JSON.stringify(fromVal),
      JSON.stringify(toVal),
      isPaymentEvent ? 1 : 0,
    ]
  );
}

function nextPaymentId(db: Database): string {
  const row = db
    .query(`SELECT MAX(CAST(SUBSTR(id, 2) AS INTEGER)) AS maxNum FROM payments WHERE id LIKE 'P%'`)
    .get() as { maxNum: number | null };
  const orphanRow = db
    .query(`SELECT MAX(CAST(SUBSTR(id, 2) AS INTEGER)) AS maxNum FROM orphan_payments WHERE id LIKE 'P%'`)
    .get() as { maxNum: number | null };
  const next = Math.max(row?.maxNum ?? 31350, orphanRow?.maxNum ?? 31350) + 1;
  return `P${next}`;
}

function nextClaimId(db: Database): string {
  const prefix = PORTAL_TODAY.slice(2, 4); // "26"
  const row = db
    .query(
      `SELECT MAX(CAST(SUBSTR(id, 4) AS INTEGER)) AS maxNum FROM claims WHERE id LIKE ?`
    )
    .get(`${prefix}-%`) as { maxNum: number | null };
  const next = (row?.maxNum ?? 623) + 1;
  return `${prefix}-${String(next).padStart(4, '0')}`;
}

export function patchClaim(
  db: Database,
  claimId: string,
  body: Record<string, any>,
  user: Person
) {
  const claim = db.query('SELECT * FROM claims WHERE id = ?').get(claimId) as any;
  if (!claim) throw new HttpError(404, `Claim ${claimId} was not found.`);

  // 1. Authorization checks FIRST (so forbidden callers always receive 403, even with stale version)
  if (user.role === 'AUDITOR') {
    throw new HttpError(403, 'Auditors have read-only access and cannot edit claims.');
  }

  const wantsReserve = body.reserveCents !== undefined;
  const wantsStatus = body.status !== undefined;
  const wantsAdjuster = body.adjusterId !== undefined;
  const wantsEstimate = body.estimateCents !== undefined;
  const wantsFacts = body.place !== undefined || body.whatHappened !== undefined;

  if (user.role === 'INTAKE') {
    if (wantsReserve || wantsStatus || wantsEstimate) {
      throw new HttpError(403, 'Intake staff cannot modify claim status, estimates, or reserves.');
    }
    if (claim.status !== 'new') {
      throw new HttpError(403, 'Intake staff can only update or hand off new claims.');
    }
  } else if (user.role === 'ADJUSTER') {
    if (claim.adjuster_id !== user.id) {
      throw new HttpError(403, 'Adjusters can only edit claims assigned to themselves.');
    }
    if (wantsAdjuster && (body.adjusterId ?? null) !== (claim.adjuster_id ?? null)) {
      throw new HttpError(403, 'Only supervisors can reassign claims to another adjuster.');
    }
  } else if (user.role === 'SUPERVISOR') {
    if (claim.office !== user.team) {
      throw new HttpError(
        403,
        `You manage ${user.team} and cannot modify claims belonging to ${claim.office}.`
      );
    }
  }

  // 2. Optimistic concurrency check
  if (typeof body.version !== 'number' || !Number.isInteger(body.version)) {
    throw new HttpError(422, 'Current claim version number is required to save changes.');
  }
  if (body.version !== claim.version) {
    throw new HttpError(
      409,
      `Claim ${claimId} was modified by someone else (now at version ${claim.version}). Reload to see the latest changes before saving.`,
      {
        currentVersion: claim.version,
        claim: getClaimApiObject(db, claimId, user),
      }
    );
  }

  // 3. Validate proposed field values & business rules (422)
  let nextStatus: string = claim.status;
  if (wantsStatus) {
    if (typeof body.status !== 'string' || !VALID_STATUSES.has(body.status)) {
      throw new HttpError(
        422,
        `Invalid claim status "${String(body.status)}". Status must be new, open, decided, or closed.`
      );
    }
    nextStatus = body.status;
  }

  let nextReserve: number = claim.reserve_cents;
  if (wantsReserve) {
    if (typeof body.reserveCents !== 'number' || !Number.isInteger(body.reserveCents) || body.reserveCents < 0) {
      throw new HttpError(422, 'Reserve must be a non-negative whole number of cents.');
    }
    nextReserve = body.reserveCents;
  }

  let nextEstimate: number | null = claim.estimate_cents;
  if (wantsEstimate) {
    if (
      body.estimateCents !== null &&
      (typeof body.estimateCents !== 'number' || !Number.isInteger(body.estimateCents) || body.estimateCents < 0)
    ) {
      throw new HttpError(422, 'Estimate must be null or a non-negative whole number of cents.');
    }
    nextEstimate = body.estimateCents;
  }

  let nextAdjuster: string | null = claim.adjuster_id ?? null;
  if (wantsAdjuster) {
    if (body.adjusterId === null || body.adjusterId === '') {
      nextAdjuster = null;
    } else if (typeof body.adjusterId !== 'string') {
      throw new HttpError(422, 'Adjuster ID must be a string or null.');
    } else {
      const target = getPersonById(db, body.adjusterId);
      if (!target) {
        throw new HttpError(422, `Adjuster "${body.adjusterId}" does not exist.`);
      }
      if (target.role !== 'ADJUSTER') {
        throw new HttpError(422, `${target.name} is a ${target.role.toLowerCase()}, not an adjuster.`);
      }
      if (target.left_date) {
        throw new HttpError(
          422,
          `Cannot assign claim to ${target.name}, who left Harbor & Pine on ${target.left_date}.`
        );
      }
      if (target.team !== claim.office) {
        throw new HttpError(
          422,
          `${target.name} belongs to ${target.team}, but claim ${claimId} is handled by ${claim.office}.`
        );
      }
      nextAdjuster = target.id;
    }
  }

  let nextPlace: string = claim.place;
  let nextWhatHappened: string = claim.what_happened;
  if (wantsFacts) {
    if (body.place !== undefined) {
      if (typeof body.place !== 'string' || !body.place.trim()) {
        throw new HttpError(422, 'Location / place cannot be empty.');
      }
      nextPlace = body.place.trim();
    }
    if (body.whatHappened !== undefined) {
      if (typeof body.whatHappened !== 'string' || !body.whatHappened.trim()) {
        throw new HttpError(422, 'Incident description cannot be empty.');
      }
      nextWhatHappened = body.whatHappened.trim();
    }
  }

  // Rule: A claim cannot close while a payment is still waiting for a second signature
  if (nextStatus === 'closed') {
    const waitingPay = db
      .query(`SELECT id, amount_cents, payee FROM payments WHERE claim_id = ? AND status = 'HELD' LIMIT 1`)
      .get(claimId) as { id: string; amount_cents: number; payee: string } | null;
    if (waitingPay) {
      throw new HttpError(
        422,
        `Cannot close claim ${claimId} while payment ${waitingPay.id} (${formatMoney(waitingPay.amount_cents)} to ${waitingPay.payee}) is still waiting for a second signature.`
      );
    }
  }

  let nextClosedDate: string | null = claim.closed_date;
  if (nextStatus === 'closed' && claim.status !== 'closed') {
    nextClosedDate = PORTAL_TODAY;
  } else if (nextStatus !== 'closed' && claim.status === 'closed') {
    nextClosedDate = null;
  }

  // 4. Atomic version-guarded update + immutable audit log inside transaction
  const tx = db.transaction(() => {
    const res = db.run(
      `UPDATE claims
       SET status = ?, reserve_cents = ?, estimate_cents = ?, adjuster_id = ?,
           closed_date = ?, place = ?, what_happened = ?, version = version + 1
       WHERE id = ? AND version = ?`,
      [
        nextStatus,
        nextReserve,
        nextEstimate,
        nextAdjuster,
        nextClosedDate,
        nextPlace,
        nextWhatHappened,
        claimId,
        body.version,
      ]
    );

    if (res.changes !== 1) {
      const latest = db.query('SELECT version FROM claims WHERE id = ?').get(claimId) as any;
      throw new HttpError(
        409,
        `Claim ${claimId} was updated concurrently (now at version ${latest?.version ?? '?'}). Reload before saving.`,
        {
          currentVersion: latest?.version,
          claim: getClaimApiObject(db, claimId, user),
        }
      );
    }

    if (nextStatus !== claim.status) {
      recordHistory(db, claimId, user.id, 'status', claim.status, nextStatus);
    }
    if (nextReserve !== claim.reserve_cents) {
      recordHistory(db, claimId, user.id, 'reserveCents', claim.reserve_cents, nextReserve);
    }
    if (nextEstimate !== claim.estimate_cents) {
      recordHistory(db, claimId, user.id, 'estimateCents', claim.estimate_cents, nextEstimate);
    }
    if ((nextAdjuster ?? null) !== (claim.adjuster_id ?? null)) {
      recordHistory(db, claimId, user.id, 'adjusterId', claim.adjuster_id ?? null, nextAdjuster ?? null);
    }
    if (nextPlace !== claim.place) {
      recordHistory(db, claimId, user.id, 'place', claim.place, nextPlace);
    }
    if (nextWhatHappened !== claim.what_happened) {
      recordHistory(db, claimId, user.id, 'whatHappened', claim.what_happened, nextWhatHappened);
    }
  });

  tx();
  return getClaimApiObject(db, claimId, user)!;
}

export function createPayment(
  db: Database,
  claimId: string,
  body: Record<string, any>,
  user: Person
) {
  const claim = db.query('SELECT * FROM claims WHERE id = ?').get(claimId) as any;
  if (!claim) throw new HttpError(404, `Claim ${claimId} was not found.`);

  // 1. Authorization
  if (user.role === 'INTAKE') {
    throw new HttpError(403, 'Intake staff cannot view or issue payments.');
  }
  if (user.role === 'AUDITOR') {
    throw new HttpError(403, 'Auditors have read-only access and cannot issue payments.');
  }
  if (user.role === 'ADJUSTER' && claim.adjuster_id !== user.id) {
    throw new HttpError(403, 'Adjusters can only issue payments on claims assigned to themselves.');
  }
  if (user.role === 'SUPERVISOR' && claim.office !== user.team) {
    throw new HttpError(
      403,
      `You manage ${user.team} and cannot issue payments on claims belonging to ${claim.office}.`
    );
  }

  const key = typeof body.key === 'string' && body.key.trim() ? body.key.trim() : null;

  const tx = db.transaction(() => {
    // 2. Idempotency FIRST (before rule/limit checks so retries after maxing out limit still succeed idempotently!)
    if (key) {
      const existing = db
        .query(`SELECT id, status FROM payments WHERE claim_id = ? AND idempotency_key = ?`)
        .get(claimId, key) as { id: string; status: string } | null;
      if (existing) {
        return {
          id: existing.id,
          status: mapPaymentStatusToApi(existing.status),
          idempotentReplay: true,
        };
      }
    }

    // 3. Input validation
    const amountCents = body.amountCents;
    if (typeof amountCents !== 'number' || !Number.isInteger(amountCents) || amountCents <= 0) {
      throw new HttpError(422, 'Payment amount must be a positive whole number of cents.');
    }
    const payee = typeof body.payee === 'string' ? body.payee.trim() : '';
    if (!payee) {
      throw new HttpError(422, 'Payee name is required.');
    }

    // 4. Claim state & coverage rules
    if (claim.status === 'closed') {
      throw new HttpError(422, `Claim ${claimId} is closed. Reopen it before issuing a payment.`);
    }

    const policy = db.query('SELECT * FROM policies WHERE id = ?').get(claim.policy_id) as any;
    const lossLabel = getLossLabel(db, claim.loss_code);
    const cov = evaluateCoverage({
      lossDate: claim.loss_date,
      lossCode: claim.loss_code,
      lossLabel,
      policyId: policy.id,
      startDate: policy.start_date,
      endDate: policy.end_date,
      endedBecause: policy.ended_because,
      covers: policy.covers,
    });
    if (!cov.covered) {
      throw new HttpError(422, `Cannot issue payment — claim is not covered. ${cov.reasons.join(' ')}`);
    }

    // 5. Policy limit check: net paid (less recoveries) + waiting payments + new payment <= policy limit
    const totals = db
      .query(
        `SELECT
          COALESCE(SUM(CASE WHEN status = 'ISSUED' THEN amount_cents ELSE 0 END), 0) AS netPaid,
          COALESCE(SUM(CASE WHEN status = 'HELD' THEN amount_cents ELSE 0 END), 0) AS waiting
         FROM payments WHERE claim_id = ?`
      )
      .get(claimId) as { netPaid: number; waiting: number };

    const projected = totals.netPaid + totals.waiting + amountCents;
    if (projected > policy.limit_cents) {
      const remaining = Math.max(0, policy.limit_cents - totals.netPaid - totals.waiting);
      throw new HttpError(
        422,
        `Payment of ${formatMoney(amountCents)} exceeds policy limit of ${formatMoney(policy.limit_cents)} (net paid ${formatMoney(totals.netPaid)}${totals.waiting > 0 ? ` + ${formatMoney(totals.waiting)} waiting` : ''}; only ${formatMoney(remaining)} remaining).`
      );
    }

    // 6. Authority limit check: <= limit pays immediately, > limit waits for second signature
    const limitCents = user.pays_up_to_cents ?? 0;
    const dbStatus = amountCents <= limitCents ? 'ISSUED' : 'HELD';
    const apiStatus = mapPaymentStatusToApi(dbStatus);
    const payId = nextPaymentId(db);

    db.run(
      `INSERT INTO payments (id, claim_id, payment_date, payee, amount_cents, status, entered_by, signed_by, idempotency_key, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`,
      [
        payId,
        claimId,
        PORTAL_TODAY,
        payee,
        amountCents,
        dbStatus,
        user.id,
        key,
        portalNowIso(PORTAL_TODAY),
      ]
    );

    // Update claim last_activity_date
    db.run(
      `UPDATE claims SET last_activity_date = CASE WHEN ? > last_activity_date THEN ? ELSE last_activity_date END WHERE id = ?`,
      [PORTAL_TODAY, PORTAL_TODAY, claimId]
    );

    recordHistory(
      db,
      claimId,
      user.id,
      'payment',
      null,
      { id: payId, amountCents, payee, status: apiStatus },
      true
    );

    return { id: payId, status: apiStatus };
  });

  const result = tx();
  return { id: result.id, status: result.status };
}

export function approvePayment(db: Database, paymentId: string, user: Person) {
  const payment = db.query('SELECT * FROM payments WHERE id = ?').get(paymentId) as any;
  if (!payment) throw new HttpError(404, `Payment ${paymentId} was not found.`);

  if (user.role !== 'SUPERVISOR') {
    throw new HttpError(403, 'Only supervisors can provide a second signature for payments.');
  }

  // Nobody signs for their own payment!
  if (payment.entered_by === user.id) {
    throw new HttpError(403, 'You cannot sign for a payment that you entered yourself.');
  }

  const claim = db.query('SELECT * FROM claims WHERE id = ?').get(payment.claim_id) as any;
  const enteredBy = getPersonById(db, payment.entered_by);

  // Team scoping: a supervisor approves their own team's adjusters; another supervisor can countersign a supervisor's over-limit payment
  if (enteredBy?.role !== 'SUPERVISOR' && claim.office !== user.team) {
    throw new HttpError(
      403,
      `You manage ${user.team} and cannot approve payments for ${claim.office}.`
    );
  }

  // Approver's own authority limit check
  if ((user.pays_up_to_cents ?? 0) < payment.amount_cents) {
    throw new HttpError(
      403,
      `Payment ${paymentId} (${formatMoney(payment.amount_cents)}) exceeds your approval authority of ${formatMoney(user.pays_up_to_cents ?? 0)}.`
    );
  }

  const tx = db.transaction(() => {
    const fresh = db.query('SELECT * FROM payments WHERE id = ?').get(paymentId) as any;
    if (fresh.status !== 'HELD') {
      throw new HttpError(
        422,
        `Payment ${paymentId} is currently ${mapPaymentStatusToApi(fresh.status)} and does not need approval.`
      );
    }

    if (claim.status === 'closed') {
      throw new HttpError(422, `Claim ${claim.id} is closed and cannot issue payments.`);
    }

    const policy = db.query('SELECT * FROM policies WHERE id = ?').get(claim.policy_id) as any;
    const cov = evaluateCoverage({
      lossDate: claim.loss_date,
      lossCode: claim.loss_code,
      lossLabel: getLossLabel(db, claim.loss_code),
      policyId: policy.id,
      startDate: policy.start_date,
      endDate: policy.end_date,
      endedBecause: policy.ended_because,
      covers: policy.covers,
    });
    if (!cov.covered) {
      throw new HttpError(422, `Cannot approve payment — claim is not covered. ${cov.reasons.join(' ')}`);
    }

    const paidRow = db
      .query(`SELECT COALESCE(SUM(amount_cents), 0) AS netPaid FROM payments WHERE claim_id = ? AND status = 'ISSUED'`)
      .get(claim.id) as { netPaid: number };
    if (paidRow.netPaid + fresh.amount_cents > policy.limit_cents) {
      throw new HttpError(
        422,
        `Approving ${formatMoney(fresh.amount_cents)} would exceed policy limit of ${formatMoney(policy.limit_cents)}.`
      );
    }

    db.run(
      `UPDATE payments SET status = 'ISSUED', signed_by = ? WHERE id = ? AND status = 'HELD'`,
      [user.id, paymentId]
    );
    db.run(
      `UPDATE claims SET last_activity_date = CASE WHEN ? > last_activity_date THEN ? ELSE last_activity_date END WHERE id = ?`,
      [PORTAL_TODAY, PORTAL_TODAY, claim.id]
    );

    recordHistory(
      db,
      claim.id,
      user.id,
      'paymentApproved',
      { id: paymentId, status: 'waiting' },
      { id: paymentId, status: 'paid', amountCents: fresh.amount_cents, payee: fresh.payee },
      true
    );

    return { id: paymentId, status: 'paid' as const };
  });

  return tx();
}

export function voidPayment(db: Database, paymentId: string, user: Person) {
  const payment = db.query('SELECT * FROM payments WHERE id = ?').get(paymentId) as any;
  if (!payment) throw new HttpError(404, `Payment ${paymentId} was not found.`);

  if (user.role === 'INTAKE' || user.role === 'AUDITOR') {
    throw new HttpError(403, 'You do not have permission to void payments.');
  }
  const claim = db.query('SELECT * FROM claims WHERE id = ?').get(payment.claim_id) as any;
  if (user.role === 'ADJUSTER' && claim.adjuster_id !== user.id) {
    throw new HttpError(403, 'Adjusters can only void waiting payments on their own claims.');
  }
  if (user.role === 'SUPERVISOR' && claim.office !== user.team) {
    throw new HttpError(403, 'Supervisors can only void payments in their own office.');
  }
  if (payment.status !== 'HELD') {
    throw new HttpError(422, `Only waiting payments can be voided (payment ${paymentId} is ${mapPaymentStatusToApi(payment.status)}).`);
  }

  db.transaction(() => {
    db.run(`UPDATE payments SET status = 'VOID' WHERE id = ? AND status = 'HELD'`, [paymentId]);
    recordHistory(
      db,
      claim.id,
      user.id,
      'paymentVoided',
      { id: paymentId, status: 'waiting' },
      { id: paymentId, status: 'void', amountCents: payment.amount_cents, payee: payment.payee },
      true
    );
  })();

  return { id: paymentId, status: 'void' as const };
}

export function createRecovery(
  db: Database,
  claimId: string,
  body: Record<string, any>,
  user: Person
) {
  const claim = db.query('SELECT * FROM claims WHERE id = ?').get(claimId) as any;
  if (!claim) throw new HttpError(404, `Claim ${claimId} was not found.`);

  if (user.role === 'INTAKE' || user.role === 'AUDITOR') {
    throw new HttpError(403, 'You do not have permission to record recoveries.');
  }
  if (user.role === 'ADJUSTER' && claim.adjuster_id !== user.id) {
    throw new HttpError(403, 'Adjusters can only record recoveries on their own claims.');
  }
  if (user.role === 'SUPERVISOR' && claim.office !== user.team) {
    throw new HttpError(403, 'Supervisors can only record recoveries for their own office.');
  }

  const amountCents = body.amountCents;
  if (typeof amountCents !== 'number' || !Number.isInteger(amountCents) || amountCents <= 0) {
    throw new HttpError(422, 'Recovery amount must be a positive whole number of cents.');
  }
  const source = typeof body.source === 'string' ? body.source.trim() : '';
  if (!source) {
    throw new HttpError(422, 'Recovery source (insurer, court, or salvage yard) is required.');
  }

  return db.transaction(() => {
    const payId = nextPaymentId(db);
    const negAmount = -amountCents;
    db.run(
      `INSERT INTO payments (id, claim_id, payment_date, payee, amount_cents, status, entered_by, signed_by, idempotency_key, created_at)
       VALUES (?, ?, ?, ?, ?, 'ISSUED', ?, NULL, NULL, ?)`,
      [payId, claimId, PORTAL_TODAY, source, negAmount, user.id, portalNowIso(PORTAL_TODAY)]
    );
    db.run(
      `UPDATE claims SET last_activity_date = CASE WHEN ? > last_activity_date THEN ? ELSE last_activity_date END WHERE id = ?`,
      [PORTAL_TODAY, PORTAL_TODAY, claimId]
    );
    recordHistory(
      db,
      claimId,
      user.id,
      'recovery',
      null,
      { id: payId, amountCents: negAmount, source },
      true
    );
    return { id: payId, amountCents: negAmount, status: 'paid' as const };
  })();
}

export function addNote(db: Database, claimId: string, body: Record<string, any>, user: Person) {
  const claim = db.query('SELECT * FROM claims WHERE id = ?').get(claimId) as any;
  if (!claim) throw new HttpError(404, `Claim ${claimId} was not found.`);

  if (user.role === 'AUDITOR') {
    throw new HttpError(403, 'Auditors have read-only access and cannot add notes.');
  }
  if (user.role === 'ADJUSTER' && claim.adjuster_id !== user.id) {
    throw new HttpError(403, 'Adjusters can only add notes to claims assigned to themselves.');
  }
  if (user.role === 'SUPERVISOR' && claim.office !== user.team) {
    throw new HttpError(403, 'Supervisors can only add notes to claims in their own office.');
  }

  const text = typeof body.body === 'string' ? body.body.trim() : '';
  if (!text) throw new HttpError(422, 'Note text cannot be empty.');

  return db.transaction(() => {
    const writtenAt = portalNowMinute(PORTAL_TODAY);
    const res = db.run(
      `INSERT INTO notes (claim_id, written_at, author_id, body) VALUES (?, ?, ?, ?)`,
      [claimId, writtenAt, user.id, text]
    );
    db.run(
      `UPDATE claims SET last_activity_date = CASE WHEN ? > last_activity_date THEN ? ELSE last_activity_date END WHERE id = ?`,
      [PORTAL_TODAY, PORTAL_TODAY, claimId]
    );
    return {
      id: Number(res.lastInsertRowid),
      claimId,
      writtenAt,
      authorId: user.id,
      authorName: user.name,
      authorRole: user.role,
      body: text,
    };
  })();
}

export function createClaim(db: Database, body: Record<string, any>, user: Person) {
  if (user.role !== 'INTAKE' && user.role !== 'SUPERVISOR') {
    throw new HttpError(403, 'Only intake staff and supervisors can open new claims.');
  }

  const policyId = typeof body.policyId === 'string' ? body.policyId.trim() : '';
  const policy = db.query('SELECT * FROM policies WHERE id = ?').get(policyId) as any;
  if (!policy) throw new HttpError(422, `Policy "${policyId}" was not found.`);

  if (user.role === 'SUPERVISOR' && policy.office !== user.team) {
    throw new HttpError(403, `Supervisors can only open claims for policies in ${user.team}.`);
  }

  const lossCode = typeof body.lossCode === 'string' ? body.lossCode.trim().toUpperCase() : '';
  const validLoss = db
    .query(`SELECT 1 FROM codes WHERE category = 'losses' AND code = ?`)
    .get(lossCode);
  if (!validLoss) throw new HttpError(422, `Invalid loss type code "${lossCode}".`);

  const lossDate = typeof body.lossDate === 'string' ? body.lossDate.trim() : '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(lossDate)) {
    throw new HttpError(422, 'Loss date must be in YYYY-MM-DD format.');
  }
  if (lossDate > PORTAL_TODAY) {
    throw new HttpError(422, `Loss date (${lossDate}) cannot be in the future.`);
  }

  const place = typeof body.place === 'string' ? body.place.trim() : '';
  const whatHappened = typeof body.whatHappened === 'string' ? body.whatHappened.trim() : '';
  if (!place) throw new HttpError(422, 'Location / place of loss is required.');
  if (!whatHappened) throw new HttpError(422, 'Description of what happened is required.');

  let adjusterId: string | null = null;
  if (body.adjusterId && typeof body.adjusterId === 'string' && body.adjusterId.trim()) {
    const adj = getPersonById(db, body.adjusterId.trim());
    if (!adj || adj.role !== 'ADJUSTER' || adj.left_date || adj.team !== policy.office) {
      throw new HttpError(422, `Selected adjuster must be an active adjuster in ${policy.office}.`);
    }
    adjusterId = adj.id;
  }

  let initialReserveCents = 0;
  if (body.reserveCents !== undefined && user.role === 'SUPERVISOR') {
    if (!Number.isInteger(body.reserveCents) || body.reserveCents < 0) {
      throw new HttpError(422, 'Reserve must be a non-negative integer in cents.');
    }
    initialReserveCents = body.reserveCents;
  }

  const initialNote = typeof body.intakeNote === 'string' ? body.intakeNote.trim() : '';

  const claimId = db.transaction(() => {
    const id = nextClaimId(db);
    db.run(
      `INSERT INTO claims (id, policy_id, office, status, adjuster_id, loss_code, loss_date, reported_date, closed_date, place, what_happened, estimate_cents, reserve_cents, version, last_activity_date, legacy_unit, legacy_date_format, created_at)
       VALUES (?, ?, ?, 'new', ?, ?, ?, ?, NULL, ?, ?, NULL, ?, 1, ?, 'CENTS', 0, ?)`,
      [
        id,
        policy.id,
        policy.office,
        adjusterId,
        lossCode,
        lossDate,
        PORTAL_TODAY,
        place,
        whatHappened,
        initialReserveCents,
        PORTAL_TODAY,
        portalNowIso(PORTAL_TODAY),
      ]
    );
    recordHistory(db, id, user.id, 'status', null, 'new');
    if (adjusterId) {
      recordHistory(db, id, user.id, 'adjusterId', null, adjusterId);
    }
    if (initialNote) {
      db.run(
        `INSERT INTO notes (claim_id, written_at, author_id, body) VALUES (?, ?, ?, ?)`,
        [id, portalNowMinute(PORTAL_TODAY), user.id, initialNote]
      );
    }
    return id;
  })();

  return getClaimApiObject(db, claimId, user)!;
}

export function bulkActionClaims(db: Database, body: Record<string, any>, user: Person) {
  if (user.role === 'AUDITOR') {
    throw new HttpError(403, 'Auditors have read-only access.');
  }
  const claimIds = Array.isArray(body.claimIds)
    ? body.claimIds.filter((x: any) => typeof x === 'string')
    : [];
  if (claimIds.length === 0) {
    throw new HttpError(422, 'Select at least one claim for bulk action.');
  }
  const action = body.action;
  const succeeded: string[] = [];
  const failed: Array<{ id: string; error: string }> = [];

  for (const cid of claimIds) {
    try {
      const row = db.query('SELECT version FROM claims WHERE id = ?').get(cid) as { version: number } | null;
      if (!row) {
        failed.push({ id: cid, error: 'Claim not found.' });
        continue;
      }
      if (action === 'assign') {
        patchClaim(db, cid, { version: row.version, adjusterId: body.adjusterId ?? null }, user);
      } else if (action === 'status') {
        const payload: Record<string, any> = { version: row.version, status: body.status };
        if (body.status === 'closed' && body.releaseReserve === true) {
          payload.reserveCents = 0;
        }
        patchClaim(db, cid, payload, user);
      } else if (action === 'note') {
        addNote(db, cid, { body: body.note }, user);
      } else {
        throw new HttpError(422, `Unknown bulk action "${String(action)}".`);
      }
      succeeded.push(cid);
    } catch (e: any) {
      failed.push({ id: cid, error: e?.message ?? 'Failed' });
    }
  }

  return { succeeded, failed };
}
