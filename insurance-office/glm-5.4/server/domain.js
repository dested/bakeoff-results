// The rules of Harbor & Pine, enforced here for every caller.
import { STATUSES, coverageOf } from './db.js';

export class HttpError extends Error {
  constructor(status, error, extra) { super(error); this.status = status; this.error = error; this.extra = extra; }
}
export const money = c => (c < 0 ? '-' : '') + '$' + Math.abs(c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const isInt = n => Number.isInteger(n);

export function getPerson(db, login) {
  return db.prepare('SELECT login, name, role, team, pay_limit_cents AS payLimitCents, started, left FROM people WHERE login = ?').get(login);
}
export function owns(user, claim) {
  if (user.role === 'SUPERVISOR') return claim.office === user.team;
  if (user.role === 'ADJUSTER') return claim.adjuster_id === user.login;
  return false;
}
const canPayRole = user => user.role === 'ADJUSTER' || user.role === 'SUPERVISOR';
const noMoney = user => new HttpError(403, user.role === 'INTAKE' ? 'Intake does not handle payments.' : 'Auditors read everything and change nothing.');

export function getClaimRow(db, id) {
  return db.prepare('SELECT * FROM claims WHERE id = ?').get(id);
}
export function getPolicy(db, id) {
  const p = db.prepare('SELECT * FROM policies WHERE id = ?').get(id);
  return p ? { ...p, covers: p.covers.split(' ') } : null;
}
export const paidNet = (db, id) => db.prepare("SELECT COALESCE(SUM(amount_cents),0) s FROM payments WHERE claim_id = ? AND status = 'paid'").get(id).s;
export const waitingSum = (db, id) => db.prepare("SELECT COALESCE(SUM(amount_cents),0) s FROM payments WHERE claim_id = ? AND status = 'waiting'").get(id).s;
export const waitingList = (db, id) => db.prepare("SELECT * FROM payments WHERE claim_id = ? AND status = 'waiting' ORDER BY date, id").all(id);

export function record(db, claimId, at, userId, field, from, to) {
  db.prepare('INSERT INTO history (claim_id, at, user_id, field, from_value, to_value) VALUES (?,?,?,?,?,?)')
    .run(claimId, at, userId || null, field, from === undefined ? null : JSON.stringify(from), to === undefined ? null : JSON.stringify(to));
}

// The documented shape of a claim.
export function claimShape(db, c, user) {
  return {
    id: c.id, status: c.status, policyId: c.policy_id, lossDate: c.loss_date, adjusterId: c.adjuster_id || null,
    reserveCents: c.reserve_cents, paidCents: user.role === 'INTAKE' ? null : paidNet(db, c.id),
    covered: !!c.covered, version: c.version,
  };
}

export function nextClaimId(db) {
  const yy = db.TODAY.slice(2, 4);
  const year = db.prepare("SELECT id FROM claims WHERE id LIKE ? ORDER BY CAST(substr(id, 4) AS INTEGER) DESC LIMIT 1").get(yy + '-%');
  const n = year ? Number(year.id.slice(3)) + 1 : 1;
  return yy + '-' + String(n).padStart(4, '0');
}
export function nextPaymentId(db) {
  const row = db.prepare("SELECT id FROM payments WHERE id LIKE 'P%' ORDER BY CAST(substr(id, 2) AS INTEGER) DESC LIMIT 1").get();
  return 'P' + (row ? Number(row.id.slice(1)) + 1 : 1);
}

// ---------- changing a claim ----------
export function validAdjuster(db, claim, login) {
  if (login === null || login === undefined) return null;
  const person = getPerson(db, login);
  if (!person) throw new HttpError(422, 'There is nobody with that login.');
  if (person.left) throw new HttpError(422, `${person.name} has left. Give the claim to somebody who is still here.`);
  if (person.role !== 'ADJUSTER' && person.role !== 'SUPERVISOR') throw new HttpError(422, `${person.name} works in ${person.role === 'INTAKE' ? 'intake' : 'audit'} and does not adjust claims.`);
  if (person.team !== claim.office) throw new HttpError(422, `${person.name} works in ${person.team}. Claims stay with their own office, ${claim.office}.`);
  return person;
}

export function patchClaim(db, user, id, body) {
  const c = getClaimRow(db, id);
  if (!c) throw new HttpError(404, 'There is no claim with that number.');
  if (user.role === 'AUDITOR') throw new HttpError(403, 'Auditors read everything and change nothing.');
  const wants = k => Object.prototype.hasOwnProperty.call(body, k);
  const moneyField = wants('reserveCents') || wants('estimateCents') || wants('status');
  if (user.role === 'INTAKE' && moneyField) throw new HttpError(403, 'Intake opens claims and hands them on. Reserves and status belong to adjusters.');
  if (!owns(user, c)) {
    if (user.role === 'INTAKE') {
      if (!wants('adjusterId')) throw new HttpError(403, 'Intake opens claims and hands them on.');
      if (c.adjuster_id) throw new HttpError(403, `This claim is already with ${c.adjuster_id}. A supervisor moves claims between adjusters.`);
    } else throw new HttpError(403, user.role === 'ADJUSTER' ? 'That claim is not yours.' : 'That claim belongs to another office.');
  }
  if (!isInt(body.version)) throw new HttpError(422, 'Send the claim\'s version, so that nobody overwrites somebody else\'s work.');
  if (body.version !== c.version) throw new HttpError(409, 'Somebody else changed this claim since you looked at it. Look again, then retry.');
  const changes = {};
  if (wants('reserveCents')) {
    if (!isInt(body.reserveCents) || body.reserveCents < 0) throw new HttpError(422, 'A reserve is a number of cents, and cannot be less than zero.');
    if (body.reserveCents !== c.reserve_cents) changes.reserveCents = body.reserveCents;
  }
  if (wants('estimateCents')) {
    if (body.estimateCents !== null && (!isInt(body.estimateCents) || body.estimateCents < 0)) throw new HttpError(422, 'An estimate is a number of cents, and cannot be less than zero.');
    if (body.estimateCents !== c.estimate_cents) changes.estimateCents = body.estimateCents;
  }
  if (wants('status')) {
    if (!STATUSES.includes(body.status)) throw new HttpError(422, 'A claim is new, open, decided or closed.');
    if (body.status !== c.status) changes.status = body.status;
  }
  if (wants('adjusterId') && (body.adjusterId || null) !== (c.adjuster_id || null)) {
    validAdjuster(db, c, body.adjusterId);
    changes.adjusterId = body.adjusterId || null;
  }
  if (changes.status === 'closed' && waitingList(db, id).length) {
    const w = waitingList(db, id);
    throw new HttpError(422, `A claim cannot close with a payment still waiting for a second signature (${w.map(p => p.id).join(', ')}).`);
  }
  if (!Object.keys(changes).length) return claimShape(db, c, user);
  const at = db.now();
  const next = { reserve_cents: changes.reserveCents ?? c.reserve_cents, estimate_cents: changes.estimateCents !== undefined ? changes.estimateCents : c.estimate_cents,
    status: changes.status ?? c.status, adjuster_id: changes.adjusterId !== undefined ? changes.adjusterId : c.adjuster_id,
    closed: changes.status === 'closed' ? db.TODAY : changes.status ? null : c.closed };
  const flags = new Set(JSON.parse(c.flags));
  if (changes.status && changes.status !== 'closed') flags.delete('closed-with-reserve');
  db.prepare('UPDATE claims SET reserve_cents=?, estimate_cents=?, status=?, adjuster_id=?, closed=?, version=version+1, rev=rev+1, flags=?, last_activity=MAX(last_activity, ?) WHERE id=?')
    .run(next.reserve_cents, next.estimate_cents, next.status, next.adjuster_id, next.closed, JSON.stringify([...flags]), db.TODAY, id);
  const before = { reserveCents: c.reserve_cents, estimateCents: c.estimate_cents, status: c.status, adjusterId: c.adjuster_id || null };
  for (const k of Object.keys(changes)) record(db, id, at, user.login, k, before[k], changes[k]);
  return claimShape(db, getClaimRow(db, id), user);
}

// ---------- money ----------
function checkPayable(db, c, policy, amountCents) {
  const cov = coverageOf(c, policy);
  if (!cov.covered) throw new HttpError(422, `Nothing can be paid on this claim. ${cov.reason}`);
  const paid = paidNet(db, c.id);
  if (paid + amountCents > policy.limit_cents) {
    throw new HttpError(422, `That would take this claim to ${money(paid + amountCents)}, past the policy's limit of ${money(policy.limit_cents)}. ${money(Math.max(0, policy.limit_cents - paid))} is still available.`);
  }
}
const describe = p => `${p.id}: ${money(Math.abs(p.amount_cents))} ${p.amount_cents < 0 ? 'from' : 'to'} ${p.payee}`;

export function createPayment(db, user, claimId, body, kind = 'payment') {
  const c = getClaimRow(db, claimId);
  if (!c) throw new HttpError(404, 'There is no claim with that number.');
  if (!canPayRole(user)) throw noMoney(user);
  if (!owns(user, c)) throw new HttpError(403, user.role === 'ADJUSTER' ? 'That claim is not yours.' : 'That claim belongs to another office.');
  const { amountCents, payee, key } = body || {};
  if (typeof key !== 'string' || !key.trim()) throw new HttpError(422, 'A payment needs a key, so that sending it twice pays it once.');
  const again = db.prepare('SELECT id, status FROM payments WHERE claim_id = ? AND key = ?').get(claimId, key);
  if (again) return { status: 200, body: { id: again.id, status: again.status } };
  if (!isInt(amountCents) || amountCents <= 0) throw new HttpError(422, 'A payment is a whole number of cents, and more than zero.');
  if (typeof payee !== 'string' || !payee.trim()) throw new HttpError(422, 'Say who the payment is for.');
  const policy = getPolicy(db, c.policy_id);
  if (kind === 'recovery') {
    const p = addPayment(db, c, user, -amountCents, payee.trim(), 'paid', key, body);
    return { status: 200, body: { id: p.id, status: 'paid' } };
  }
  checkPayable(db, c, policy, amountCents);
  if (body.grossCents !== undefined && body.grossCents !== null) {
    if (!isInt(body.grossCents) || body.grossCents <= 0) throw new HttpError(422, 'The amount before the deductible is a whole number of cents, and more than zero.');
    const ded = policy.deductible_cents;
    if (!c.deductible_taken && ded > 0) {
      if (body.grossCents - ded <= 0) throw new HttpError(422, `The deductible (${money(ded)}) is more than the amount, so nothing goes out.`);
      if (amountCents !== body.grossCents - ded) throw new HttpError(422, `The deductible of ${money(ded)} comes off this payment: ${money(body.grossCents - ded)} goes out, not ${money(amountCents)}.`);
    } else if (amountCents !== body.grossCents) {
      throw new HttpError(422, `The deductible was already taken off an earlier payment on this claim, so the whole amount goes out.`);
    }
  }
  const over = user.payLimitCents != null && amountCents > user.payLimitCents;
  const p = addPayment(db, c, user, amountCents, payee.trim(), over ? 'waiting' : 'paid', key, body);
  if (!c.deductible_taken) db.prepare('UPDATE claims SET deductible_taken = 1 WHERE id = ?').run(c.id);
  return { status: 200, body: { id: p.id, status: p.status } };
}

function addPayment(db, c, user, amountCents, payee, status, key, body) {
  const id = nextPaymentId(db), at = db.now();
  const signed = status === 'waiting' ? ', waiting for a second signature' : amountCents < 0 ? ', came back to us' : ', went out';
  db.prepare('INSERT INTO payments (id, claim_id, date, payee, amount_cents, status, entered_by, signed_by, key, at, source_unit) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
    .run(id, c.id, db.TODAY, payee, amountCents, status, user.login, null, key, at, null);
  record(db, c.id, at, user.login, 'payment', null, `${id}: ${money(Math.abs(amountCents))} ${amountCents < 0 ? 'from' : 'to'} ${payee}${signed}`);
  return { id, status };
}

export function approvePayment(db, user, id) {
  const p = db.prepare('SELECT * FROM payments WHERE id = ?').get(id);
  if (!p) throw new HttpError(404, 'There is no payment with that number.');
  if (user.role !== 'SUPERVISOR') throw new HttpError(403, user.role === 'AUDITOR' ? 'Auditors read everything and change nothing.' : 'Only a supervisor gives a second signature.');
  const c = p.claim_id ? getClaimRow(db, p.claim_id) : null;
  if (p.entered_by === user.login) throw new HttpError(422, 'Nobody signs for their own payment. Another supervisor has to sign this one.');
  if (!c) throw new HttpError(422, 'This payment is on a claim that is not in the system, so it cannot be signed.');
  // A supervisor's own over-limit payment can't be signed in their own office (nobody signs for their own), so another supervisor may.
  if (c.office !== user.team && getPerson(db, p.entered_by)?.role !== 'SUPERVISOR') throw new HttpError(403, 'That payment belongs to another office.');
  if (p.status === 'paid') throw new HttpError(422, 'That payment has already gone out.');
  if (p.status !== 'waiting') throw new HttpError(422, 'That payment was stopped before it went out. Enter it again if it still has to be paid.');
  checkPayable(db, c, getPolicy(db, c.policy_id), p.amount_cents);
  const at = db.now();
  db.prepare("UPDATE payments SET status = 'paid', signed_by = ?, date = ? WHERE id = ?").run(user.login, db.TODAY, id);
  record(db, c.id, at, user.login, 'signature', null, `${p.id}: second signature for ${money(p.amount_cents)} to ${p.payee}`);
  db.prepare('UPDATE claims SET rev = rev + 1, last_activity = MAX(last_activity, ?) WHERE id = ?').run(db.TODAY, c.id);
  return { id, status: 'paid' };
}

export function voidPayment(db, user, id) {
  const p = db.prepare('SELECT * FROM payments WHERE id = ?').get(id);
  if (!p) throw new HttpError(404, 'There is no payment with that number.');
  if (!canPayRole(user)) throw noMoney(user);
  const c = p.claim_id ? getClaimRow(db, p.claim_id) : null;
  if (p.entered_by !== user.login && !(user.role === 'SUPERVISOR' && c && c.office === user.team)) throw new HttpError(403, 'Only the person who entered a payment, or that office\'s supervisor, can stop it.');
  if (p.status !== 'waiting') throw new HttpError(422, p.status === 'paid' ? 'That payment has already gone out. If it was wrong, enter the money that came back.' : 'That payment was already stopped.');
  const at = db.now();
  db.prepare("UPDATE payments SET status = 'void' WHERE id = ?").run(id);
  record(db, c.id, at, user.login, 'payment', describe(p) + ', waiting for a second signature', `${p.id}: stopped before it went out`);
  db.prepare('UPDATE claims SET rev = rev + 1 WHERE id = ?').run(c.id);
  return { id, status: 'void' };
}

export function addNote(db, user, id, text) {
  const c = getClaimRow(db, id);
  if (!c) throw new HttpError(404, 'There is no claim with that number.');
  if (user.role === 'AUDITOR') throw new HttpError(403, 'Auditors read everything and change nothing.');
  if (user.role === 'ADJUSTER' && !owns(user, c)) throw new HttpError(403, 'That claim is not yours.');
  if (user.role === 'SUPERVISOR' && !owns(user, c)) throw new HttpError(403, 'That claim belongs to another office.');
  if (typeof text !== 'string' || !text.trim()) throw new HttpError(422, 'There is nothing in the note.');
  const at = db.now();
  const r = db.prepare('INSERT INTO notes (claim_id, written, by, note) VALUES (?,?,?,?)').run(id, at.replace('T', ' '), user.login, text.trim());
  db.prepare('UPDATE claims SET rev = rev + 1 WHERE id = ?').run(id);
  return { id: Number(r.lastInsertRowid), written: at, by: user.login, note: text.trim() };
}

export function createClaim(db, user, body) {
  if (user.role === 'AUDITOR') throw new HttpError(403, 'Auditors read everything and change nothing.');
  const policy = body.policyId ? getPolicy(db, body.policyId) : null;
  if (!policy) throw new HttpError(422, 'Find the customer\'s policy first. A claim needs the policy it happened under.');
  const codes = db.meta.losses;
  if (!codes[body.loss]) throw new HttpError(422, 'Say what kind of loss it was.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(body.lossDate || '') || Number.isNaN(Date.parse(body.lossDate)) || body.lossDate > db.TODAY) throw new HttpError(422, 'When did the loss happen? It cannot be in the future.');
  if (typeof body.whatHappened !== 'string' || !body.whatHappened.trim()) throw new HttpError(422, 'Write down what happened, in the customer\'s own words.');
  const id = nextClaimId(db);
  const office = policy.office;
  let adjuster = null;
  if (body.adjusterId) { adjuster = validAdjuster(db, { office }, body.adjusterId); }
  const cov = coverageOf({ loss: body.loss, loss_date: body.lossDate }, policy);
  const flags = cov.covered ? [] : ['not-covered'];
  const cust = db.prepare('SELECT * FROM customers WHERE id = ?').get(policy.customer_id);
  const place = (typeof body.place === 'string' && body.place.trim()) || `${cust.address}, ${cust.town}`;
  const search = [id, policy.id, policy.last4, cust.name, cust.id, cust.phone, cust.town, place, body.whatHappened].join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const at = db.now();
  db.prepare(`INSERT INTO claims (id, policy_id, office, status, adjuster_id, loss, loss_date, reported, closed, place, what_happened, estimate_cents, reserve_cents,
    version, rev, covered, cover_reason, deductible_taken, last_activity, flags, source_unit, search) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(id, policy.id, office, 'new', adjuster ? adjuster.login : null, body.loss, body.lossDate, db.TODAY, null, place, body.whatHappened.trim(), null, 0, 1, 1,
      cov.covered ? 1 : 0, cov.reason, 0, db.TODAY, JSON.stringify(flags), null, search);
  record(db, id, at, user.login, 'status', null, 'new');
  if (adjuster) record(db, id, at, user.login, 'adjusterId', null, adjuster.login);
  if (typeof body.note === 'string' && body.note.trim()) addNote(db, user, id, body.note);
  return { id };
}

// ---------- reading ----------
const LIST_SQL = `SELECT c.id, c.status, c.policy_id AS policyId, p.last4, p.product, p.insured, p.limit_cents AS limitCents, c.office, c.loss, c.loss_date AS lossDate,
  c.reported, c.closed, c.adjuster_id AS adjusterId, pe.name AS adjusterName, pe.left AS adjusterLeft, cu.id AS customerId, cu.name AS customerName, cu.town,
  c.reserve_cents AS reserveCents, c.estimate_cents AS estimateCents, c.covered, c.cover_reason AS coverReason, c.version, c.rev, c.flags, c.last_activity AS lastActivity,
  (SELECT COALESCE(SUM(amount_cents),0) FROM payments x WHERE x.claim_id = c.id AND x.status = 'paid') AS paidCents,
  (SELECT COALESCE(SUM(amount_cents),0) FROM payments x WHERE x.claim_id = c.id AND x.status = 'waiting') AS waitingCents,
  (SELECT COUNT(*) FROM notes n WHERE n.claim_id = c.id) AS noteCount,
  (SELECT COUNT(*) FROM payments x WHERE x.claim_id = c.id AND x.status = 'waiting') AS waitingCount
  FROM claims c JOIN policies p ON p.id = c.policy_id JOIN customers cu ON cu.id = p.customer_id LEFT JOIN people pe ON pe.login = c.adjuster_id`;

export function scopeSql(user) {
  if (user.role === 'AUDITOR') return { where: '1=1', params: [], all: true };
  if (user.role === 'SUPERVISOR') return { where: 'c.office = ?', params: [user.team], all: false, team: user.team };
  if (user.role === 'ADJUSTER') return { where: 'c.adjuster_id = ?', params: [user.login], all: false, mine: true };
  return null;
}

export function listClaims(db, user, where = '1=1', params = []) {
  const rows = db.prepare(`${LIST_SQL} WHERE ${where}`).all(...params);
  const hide = user.role === 'INTAKE';
  return rows.map(r => {
    r.covered = !!r.covered; r.flags = JSON.parse(r.flags); r.adjusterId = r.adjusterId || null;
    if (hide) { delete r.paidCents; delete r.waitingCents; delete r.waitingCount; delete r.limitCents; delete r.estimateCents; }
    return r;
  });
}

export function report(db, user) {
  const s = scopeSql(user);
  if (!s) throw new HttpError(403, 'Intake does not work with money.');
  const cutoff = db.cutoff30;
  const open = db.prepare(`SELECT COUNT(*) n, COALESCE(SUM(c.reserve_cents),0) r FROM claims c WHERE ${s.where} AND c.status != 'closed'`).get(...s.params);
  const overdue = db.prepare(`SELECT COUNT(*) n FROM claims c WHERE ${s.where} AND c.status != 'closed' AND c.last_activity < ?`).get(...s.params, cutoff).n;
  const paid = s.all
    ? db.prepare("SELECT COALESCE(SUM(amount_cents),0) s FROM payments WHERE status = 'paid'").get().s
    : db.prepare(`SELECT COALESCE(SUM(x.amount_cents),0) s FROM payments x JOIN claims c ON c.id = x.claim_id WHERE ${s.where} AND x.status = 'paid'`).get(...s.params).s;
  return { openClaims: open.n, openReserveCents: open.r, paidCents: paid, overdueClaims: overdue };
}

export function history(db, user, id) {
  const c = getClaimRow(db, id);
  if (!c) throw new HttpError(404, 'There is no claim with that number.');
  const hideMoney = user.role === 'INTAKE';
  return db.prepare('SELECT at, user_id AS userId, field, from_value, to_value FROM history WHERE claim_id = ? ORDER BY seq').all(id)
    .filter(h => !hideMoney || (h.field !== 'payment' && h.field !== 'signature'))
    .map(h => ({ at: h.at, userId: h.userId, field: h.field, from: h.from_value == null ? null : JSON.parse(h.from_value), to: h.to_value == null ? null : JSON.parse(h.to_value) }));
}

export function detail(db, user, id) {
  const c = getClaimRow(db, id);
  if (!c) throw new HttpError(404, 'There is no claim with that number.');
  const policy = getPolicy(db, c.policy_id);
  const customer = db.prepare('SELECT * FROM customers WHERE id = ?').get(policy.customer_id);
  const hide = user.role === 'INTAKE';
  const payments = hide ? [] : db.prepare('SELECT p.*, pe.name AS enteredName, ps.name AS signedName FROM payments p LEFT JOIN people pe ON pe.login = p.entered_by LEFT JOIN people ps ON ps.login = p.signed_by WHERE p.claim_id = ? ORDER BY p.date, p.id').all(id);
  const notes = db.prepare('SELECT n.*, pe.name AS byName FROM notes n LEFT JOIN people pe ON pe.login = n.by WHERE n.claim_id = ? ORDER BY n.written, n.id').all(id);
  const otherClaims = listClaims(db, user, 'c.policy_id IN (SELECT id FROM policies WHERE customer_id = ?) AND c.id != ?', [customer.id, id]);
  const otherPolicies = db.prepare('SELECT id, product, insured, last4, start, end FROM policies WHERE customer_id = ? ORDER BY start').all(customer.id);
  const adjuster = c.adjuster_id ? getPerson(db, c.adjuster_id) : null;
  const can = {
    reserve: !hide && owns(user, c) && c.status !== 'closed',
    estimate: !hide && owns(user, c) && c.status !== 'closed',
    status: owns(user, c),
    assign: user.role === 'SUPERVISOR' ? owns(user, c) : user.role === 'INTAKE' ? !c.adjuster_id : owns(user, c),
    pay: canPayRole(user) && owns(user, c),
    note: user.role !== 'AUDITOR' && (user.role === 'INTAKE' || owns(user, c)),
    approve: user.role === 'SUPERVISOR' && c.office === user.team,
  };
  return {
    claim: { ...c, flags: JSON.parse(c.flags), covered: !!c.covered, adjusterId: c.adjuster_id || null },
    policy, customer, adjuster, payments, notes, history: history(db, user, id), otherClaims, otherPolicies, can,
    money: hide ? null : { paidCents: paidNet(db, id), waitingCents: waitingSum(db, id), limitCents: policy.limit_cents, availableCents: Math.max(0, policy.limit_cents - paidNet(db, id)), deductibleCents: policy.deductible_cents },
    next: nextSteps(db, c, policy, user, hide ? null : { paidCents: paidNet(db, id), waitingCents: waitingSum(db, id) }),
  };
}

function nextSteps(db, c, policy, user, m) {
  const steps = [];
  const open = c.status !== 'closed';
  if (!c.covered) {
    steps.push({ key: 'coverage', state: 'todo', who: 'adjuster', text: `Not covered: ${c.cover_reason} Tell the customer why, and close it with nothing paid.` });
    if (m && m.paidCents !== 0) steps.push({ key: 'paid-uncovered', state: 'warn', text: `${money(m.paidCents)} was paid on a claim that is not covered. A supervisor should look at this.` });
  } else steps.push({ key: 'coverage', state: 'done', text: `Covered: the loss happened on ${fmtDate(c.loss_date)}, while policy ${policy.id} counted, and it pays for ${(db.meta.losses || {})[c.loss] || c.loss}.` });
  if (m && m.paidCents > policy.limit_cents) steps.push({ key: 'over-limit', state: 'warn', text: `More has been paid (${money(m.paidCents)}) than the policy's limit (${money(policy.limit_cents)}). No more can be paid on this claim.` });
  if (!c.adjuster_id && open) steps.push({ key: 'assign', state: 'todo', who: 'intake', text: 'Nobody has it yet. Hand it to an adjuster.' });
  if (c.adjuster_id) {
    const person = getPerson(db, c.adjuster_id);
    if (person && person.left) steps.push({ key: 'adjuster-left', state: 'warn', who: 'supervisor', text: `${person.name} left on ${person.left} and still had this claim. Give it to somebody else.` });
  }
  if (open && c.status === 'new') steps.push({ key: 'start', state: 'todo', who: 'adjuster', text: 'Read the file, call the customer if needed, and set a reserve.' });
  if (open && c.covered && c.reserve_cents === 0 && c.status !== 'decided') steps.push({ key: 'reserve', state: 'todo', who: 'adjuster', text: 'Nothing is set aside yet. Decide what it will cost and set a reserve.' });
  if (open && c.covered && c.estimate_cents == null && c.status === 'open') steps.push({ key: 'estimate', state: 'todo', who: 'adjuster', text: 'There is no estimate of what it costs to put right.' });
  if (m && m.waitingCents > 0) steps.push({ key: 'waiting', state: 'todo', who: 'supervisor', text: `A payment of ${money(m.waitingCents)} is waiting for a second signature.` });
  if (open && m && m.waitingCents === 0 && c.status === 'decided') steps.push({ key: 'close', state: 'todo', who: 'adjuster', text: 'Decided and nothing waiting. Pay what is owed, if anything, and close the claim.' });
  if (!open && c.reserve_cents > 0) steps.push({ key: 'closed-reserve', state: 'warn', text: `The claim is closed but ${money(c.reserve_cents)} is still set aside. Set the reserve to nothing.` });
  if (open && c.last_activity < db.cutoff30) steps.push({ key: 'idle', state: 'warn', text: `Nothing has happened on this claim since ${fmtDate(c.last_activity)}.` });
  return steps;
}
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function fmtDate(iso) { if (!iso) return ''; const [y, m, d] = iso.split('-'); return `${MONTHS[Number(m) - 1]} ${Number(d)}, ${y}`; }
