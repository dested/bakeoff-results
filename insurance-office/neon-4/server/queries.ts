import { Database } from 'bun:sqlite';
import {
  csvEscape,
  daysBetweenIso,
  evaluateCoverage,
  formatMoney,
  isClaimOverdue,
  mapPaymentStatusToApi,
} from './domain';
import { PORTAL_TODAY, SEED_EXPORT_DATE } from './schema';

export interface Person {
  id: string;
  name: string;
  role: 'INTAKE' | 'ADJUSTER' | 'SUPERVISOR' | 'AUDITOR';
  team: string | null;
  pays_up_to_cents: number | null;
  started_date: string;
  left_date: string | null;
}

export interface ApiClaim {
  id: string;
  status: 'new' | 'open' | 'decided' | 'closed';
  policyId: string;
  lossDate: string;
  adjusterId: string | null;
  reserveCents: number;
  paidCents: number | null;
  covered: boolean;
  version: number;
}

export function getPersonById(db: Database, id: string): Person | null {
  return (db.query('SELECT * FROM people WHERE id = ?').get(id) as Person | null) ?? null;
}

export function getSessionUser(db: Database, token: string | undefined): Person | null {
  if (!token) return null;
  const row = db
    .query(
      `SELECT p.* FROM sessions s JOIN people p ON p.id = s.user_id WHERE s.token = ?`
    )
    .get(token) as Person | null;
  if (!row || row.left_date) return null;
  return row;
}

export function getCodesMap(db: Database): Record<string, Record<string, string>> {
  const rows = db.query('SELECT category, code, label FROM codes').all() as Array<{
    category: string;
    code: string;
    label: string;
  }>;
  const out: Record<string, Record<string, string>> = {};
  for (const r of rows) {
    if (!out[r.category]) out[r.category] = {};
    out[r.category][r.code] = r.label;
  }
  return out;
}

export function getLossLabel(db: Database, code: string): string {
  const row = db
    .query(`SELECT label FROM codes WHERE category = 'losses' AND code = ?`)
    .get(code) as { label: string } | null;
  return row?.label ?? code;
}

export function getClaimNetPaidCents(db: Database, claimId: string): number {
  const row = db
    .query(`SELECT COALESCE(SUM(amount_cents), 0) AS total FROM payments WHERE claim_id = ? AND status = 'ISSUED'`)
    .get(claimId) as { total: number };
  return row.total;
}

export function getClaimApiObject(db: Database, claimId: string, user: Person): ApiClaim | null {
  const row = db
    .query(
      `SELECT c.id, c.status, c.policy_id, c.loss_date, c.loss_code, c.adjuster_id,
              c.reserve_cents, c.version,
              p.start_date, p.end_date, p.ended_because, p.covers
       FROM claims c
       JOIN policies p ON p.id = c.policy_id
       WHERE c.id = ?`
    )
    .get(claimId) as any;

  if (!row) return null;

  const cov = evaluateCoverage({
    lossDate: row.loss_date,
    lossCode: row.loss_code,
    policyId: row.policy_id,
    startDate: row.start_date,
    endDate: row.end_date,
    endedBecause: row.ended_because,
    covers: row.covers,
  });

  const paidCents = user.role === 'INTAKE' ? null : getClaimNetPaidCents(db, claimId);

  return {
    id: row.id,
    status: row.status,
    policyId: row.policy_id,
    lossDate: row.loss_date,
    adjusterId: row.adjuster_id ?? null,
    reserveCents: row.reserve_cents,
    paidCents,
    covered: cov.covered,
    version: row.version,
  };
}

export function getClaimHistory(db: Database, claimId: string, user: Person) {
  const exists = db.query('SELECT 1 FROM claims WHERE id = ?').get(claimId);
  if (!exists) return null;

  const sql =
    user.role === 'INTAKE'
      ? `SELECT at, user_id, field, from_json, to_json FROM claim_history WHERE claim_id = ? AND is_payment_event = 0 ORDER BY id ASC`
      : `SELECT at, user_id, field, from_json, to_json FROM claim_history WHERE claim_id = ? ORDER BY id ASC`;

  const rows = db.query(sql).all(claimId) as Array<{
    at: string;
    user_id: string;
    field: string;
    from_json: string;
    to_json: string;
  }>;

  return rows.map((r) => ({
    at: r.at,
    userId: r.user_id,
    field: r.field,
    from: JSON.parse(r.from_json),
    to: JSON.parse(r.to_json),
  }));
}

export function computeReport(db: Database, user: Person) {
  let whereSql = '1=1';
  const params: any[] = [];
  if (user.role === 'ADJUSTER') {
    whereSql = 'c.adjuster_id = ?';
    params.push(user.id);
  } else if (user.role === 'SUPERVISOR') {
    whereSql = 'c.office = ?';
    params.push(user.team);
  }

  const claimStats = db
    .query(
      `SELECT
        COALESCE(SUM(CASE WHEN c.status != 'closed' THEN 1 ELSE 0 END), 0) AS openClaims,
        COALESCE(SUM(CASE WHEN c.status != 'closed' THEN c.reserve_cents ELSE 0 END), 0) AS openReserveCents,
        COALESCE(SUM(CASE WHEN c.status != 'closed' AND (julianday(?) - julianday(c.last_activity_date)) > 30 THEN 1 ELSE 0 END), 0) AS overdueClaims
       FROM claims c
       WHERE ${whereSql}`
    )
    .get(SEED_EXPORT_DATE, ...params) as {
    openClaims: number;
    openReserveCents: number;
    overdueClaims: number;
  };

  const payStats = db
    .query(
      `SELECT COALESCE(SUM(pay.amount_cents), 0) AS paidCents
       FROM payments pay
       JOIN claims c ON c.id = pay.claim_id
       WHERE pay.status = 'ISSUED' AND ${whereSql}`
    )
    .get(...params) as { paidCents: number };

  return {
    openClaims: claimStats.openClaims,
    openReserveCents: claimStats.openReserveCents,
    paidCents: payStats.paidCents,
    overdueClaims: claimStats.overdueClaims,
  };
}

export interface ClaimsListParams {
  q?: string;
  scope?: string; // mine | team | all | unassigned | departed
  status?: string; // comma-separated: new,open,decided,closed
  office?: string;
  adjusterId?: string;
  product?: string;
  loss?: string;
  covered?: string; // true | false
  overdue?: string; // true | false
  hasWaitingPayment?: string; // true
  ageBucket?: string; // 0-7 | 8-30 | 31-60 | 61-90 | 91+
  anomaly?: string; // over_limit | stale_reserve | duplicate_storm | uncovered_open | uncovered_paid
  sort?: string;
  dir?: string;
  limit?: number;
  offset?: number;
}

export function queryClaimsList(db: Database, params: ClaimsListParams, user: Person) {
  const isIntake = user.role === 'INTAKE';
  const where: string[] = [];
  const binds: any[] = [];

  // Scope
  if (params.scope === 'mine') {
    where.push('c.adjuster_id = ?');
    binds.push(user.id);
  } else if (params.scope === 'team' && user.team) {
    where.push('c.office = ?');
    binds.push(user.team);
  } else if (params.scope === 'unassigned') {
    where.push('c.adjuster_id IS NULL');
  } else if (params.scope === 'departed') {
    where.push('adj.left_date IS NOT NULL');
  }

  // Status filter
  if (params.status && params.status !== 'all') {
    const list = params.status
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter((s) => ['new', 'open', 'decided', 'closed'].includes(s));
    if (list.length > 0) {
      where.push(`c.status IN (${list.map(() => '?').join(',')})`);
      binds.push(...list);
    }
  }

  if (params.office) {
    where.push('c.office = ?');
    binds.push(params.office);
  }
  if (params.adjusterId) {
    if (params.adjusterId === '__unassigned__') {
      where.push('c.adjuster_id IS NULL');
    } else {
      where.push('c.adjuster_id = ?');
      binds.push(params.adjusterId);
    }
  }
  if (params.product) {
    where.push('p.product = ?');
    binds.push(params.product.toUpperCase());
  }
  if (params.loss) {
    where.push('c.loss_code = ?');
    binds.push(params.loss.toUpperCase());
  }

  // Coverage filter computed directly in SQL
  const coveredSql = `(c.loss_date >= p.start_date AND (p.end_date IS NULL OR c.loss_date <= p.end_date) AND (' ' || p.covers || ' ') LIKE ('% ' || c.loss_code || ' %'))`;
  if (params.covered === 'true') {
    where.push(coveredSql);
  } else if (params.covered === 'false') {
    where.push(`NOT ${coveredSql}`);
  }

  // Overdue filter
  const ageDaysSql = `CAST(julianday('${SEED_EXPORT_DATE}') - julianday(c.last_activity_date) AS INTEGER)`;
  if (params.overdue === 'true') {
    where.push(`c.status != 'closed' AND ${ageDaysSql} > 30`);
  } else if (params.overdue === 'false') {
    where.push(`(c.status = 'closed' OR ${ageDaysSql} <= 30)`);
  }

  // Age bucket (for open claims drill-down from report)
  if (params.ageBucket) {
    where.push(`c.status != 'closed'`);
    if (params.ageBucket === '0-7') where.push(`${ageDaysSql} <= 7`);
    else if (params.ageBucket === '8-30') where.push(`${ageDaysSql} BETWEEN 8 AND 30`);
    else if (params.ageBucket === '31-60') where.push(`${ageDaysSql} BETWEEN 31 AND 60`);
    else if (params.ageBucket === '61-90') where.push(`${ageDaysSql} BETWEEN 61 AND 90`);
    else if (params.ageBucket === '91+') where.push(`${ageDaysSql} >= 91`);
  }

  // Waiting payment filter (ignored for Intake)
  if (params.hasWaitingPayment === 'true' && !isIntake) {
    where.push(`EXISTS (SELECT 1 FROM payments py WHERE py.claim_id = c.id AND py.status = 'HELD')`);
  }

  // Anomaly drill-down filters
  if (params.anomaly === 'over_limit' && !isIntake) {
    where.push(`(SELECT COALESCE(SUM(py.amount_cents), 0) FROM payments py WHERE py.claim_id = c.id AND py.status = 'ISSUED') > p.limit_cents`);
  } else if (params.anomaly === 'stale_reserve') {
    where.push(`c.status = 'closed' AND c.reserve_cents > 0`);
  } else if (params.anomaly === 'uncovered_open') {
    where.push(`c.status != 'closed' AND NOT ${coveredSql}`);
  } else if (params.anomaly === 'uncovered_paid' && !isIntake) {
    where.push(`NOT ${coveredSql} AND (SELECT COALESCE(SUM(py.amount_cents), 0) FROM payments py WHERE py.claim_id = c.id AND py.status = 'ISSUED') > 0`);
  } else if (params.anomaly === 'duplicate_storm') {
    where.push(`EXISTS (SELECT 1 FROM claims c2 WHERE c2.policy_id = c.policy_id AND c2.loss_date = c.loss_date AND c2.id != c.id)`);
  }

  // Free-text search: finds customer by half a name (including linked duplicate aliases!), phone digits, last 4 of policy, claim ID, insured, town, place, what_happened, loss date
  if (params.q && params.q.trim()) {
    const rawQ = params.q.trim();
    const like = `%${rawQ.toLowerCase()}%`;
    const digits = rawQ.replace(/\D/g, '');
    const searchClauses = [
      `LOWER(c.id) LIKE ?`,
      `LOWER(p.id) LIKE ?`,
      `LOWER(cu.name) LIKE ?`,
      `LOWER(canon.name) LIKE ?`,
      `LOWER(cu.town) LIKE ?`,
      `LOWER(COALESCE(cu.email, '')) LIKE ?`,
      `LOWER(p.insured) LIKE ?`,
      `LOWER(c.place) LIKE ?`,
      `LOWER(c.what_happened) LIKE ?`,
      `c.loss_date LIKE ?`,
      `EXISTS (SELECT 1 FROM customers dup WHERE dup.canonical_id = cu.canonical_id AND LOWER(dup.name) LIKE ?)`,
    ];
    binds.push(like, like, like, like, like, like, like, like, like, `%${rawQ}%`, like);
    if (digits.length >= 3) {
      searchClauses.push(`cu.phone_digits LIKE ?`);
      searchClauses.push(`p.last4 LIKE ?`);
      binds.push(`%${digits}%`, `%${digits}%`);
    }
    where.push(`(${searchClauses.join(' OR ')})`);
  }

  const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

  const sortColMap: Record<string, string> = {
    id: 'c.id',
    reported: 'c.reported_date',
    lossDate: 'c.loss_date',
    age: 'daysInactive',
    status: `CASE c.status WHEN 'new' THEN 1 WHEN 'open' THEN 2 WHEN 'decided' THEN 3 ELSE 4 END`,
    reserve: 'c.reserve_cents',
    paid: isIntake ? 'c.reported_date' : 'paidCents',
    customer: 'cu.name',
    office: 'c.office',
    adjuster: 'COALESCE(adj.name, "zzzz")',
    priority: 'priorityScore',
  };
  const sortExpr = sortColMap[params.sort ?? 'priority'] ?? 'priorityScore';
  const sortDir = params.dir === 'asc' ? 'ASC' : 'DESC';

  const baseFrom = `
    FROM claims c
    JOIN policies p ON p.id = c.policy_id
    JOIN customers cu ON cu.id = p.customer_id
    JOIN customers canon ON canon.id = cu.canonical_id
    LEFT JOIN people adj ON adj.id = c.adjuster_id
    LEFT JOIN codes lc ON lc.category = 'losses' AND lc.code = c.loss_code
    LEFT JOIN (
      SELECT claim_id,
             SUM(CASE WHEN status = 'ISSUED' THEN amount_cents ELSE 0 END) AS paid_cents,
             SUM(CASE WHEN status = 'HELD' THEN amount_cents ELSE 0 END) AS waiting_cents,
             SUM(CASE WHEN status = 'HELD' THEN 1 ELSE 0 END) AS waiting_count
      FROM payments
      GROUP BY claim_id
    ) pay ON pay.claim_id = c.id
  `;

  // Priority score helps adjusters see what can't wait immediately
  const priorityExpr = `(
    CASE WHEN c.status = 'closed' THEN -100000
    ELSE
      (CASE WHEN COALESCE(pay.waiting_count, 0) > 0 THEN 600 ELSE 0 END)
      + (CASE WHEN NOT ${coveredSql} THEN 450 ELSE 0 END)
      + (CASE WHEN adj.left_date IS NOT NULL THEN 500 ELSE 0 END)
      + (CASE WHEN c.adjuster_id IS NULL THEN 300 ELSE 0 END)
      + (CASE WHEN ${ageDaysSql} > 30 THEN 200 + MIN(${ageDaysSql}, 180) ELSE 0 END)
      + (CASE WHEN c.status = 'decided' THEN 120 ELSE 0 END)
      + MIN(c.reserve_cents / 100000, 150)
    END
  )`;

  const totals = db
    .query(
      `SELECT
        COUNT(*) AS totalCount,
        COALESCE(SUM(CASE WHEN c.status != 'closed' THEN 1 ELSE 0 END), 0) AS openCount,
        COALESCE(SUM(CASE WHEN c.status != 'closed' THEN c.reserve_cents ELSE 0 END), 0) AS openReserveCents,
        COALESCE(SUM(COALESCE(pay.paid_cents, 0)), 0) AS paidCents,
        COALESCE(SUM(CASE WHEN c.status != 'closed' AND ${ageDaysSql} > 30 THEN 1 ELSE 0 END), 0) AS overdueCount
       ${baseFrom}
       ${whereClause}`
    )
    .get(...binds) as any;

  const limit = Math.min(Math.max(params.limit ?? 100, 1), 2000);
  const offset = Math.max(params.offset ?? 0, 0);

  const rows = db
    .query(
      `SELECT
        c.id, c.status, c.policy_id AS policyId, c.office, c.adjuster_id AS adjusterId,
        adj.name AS adjusterName, adj.left_date AS adjusterLeftDate,
        c.loss_code AS lossCode, COALESCE(lc.label, c.loss_code) AS lossLabel,
        c.loss_date AS lossDate, c.reported_date AS reportedDate, c.closed_date AS closedDate,
        c.last_activity_date AS lastActivityDate,
        ${ageDaysSql} AS daysInactive,
        c.place, c.what_happened AS whatHappened,
        c.estimate_cents AS estimateCents, c.reserve_cents AS reserveCents, c.version,
        p.product, p.insured, p.limit_cents AS limitCents, p.deductible_cents AS deductibleCents,
        p.start_date AS policyStart, p.end_date AS policyEnd,
        cu.id AS customerId, cu.name AS customerName, cu.town AS customerTown, cu.is_duplicate AS isDuplicateCustomer,
        canon.id AS canonicalCustomerId, canon.name AS canonicalCustomerName,
        ${coveredSql} AS coveredInt,
        COALESCE(pay.paid_cents, 0) AS paidCents,
        COALESCE(pay.waiting_cents, 0) AS waitingCents,
        COALESCE(pay.waiting_count, 0) AS waitingCount,
        (SELECT COUNT(*) FROM claims c2 WHERE c2.policy_id = c.policy_id AND c2.loss_date = c.loss_date AND c2.id != c.id) AS sisterCount,
        ${priorityExpr} AS priorityScore
       ${baseFrom}
       ${whereClause}
       ORDER BY ${sortExpr} ${sortDir}, c.id DESC
       LIMIT ? OFFSET ?`
    )
    .all(...binds, limit, offset) as any[];

  const mapped = rows.map((r) => {
    const covered = Boolean(r.coveredInt);
    const isOverdue = r.status !== 'closed' && r.daysInactive > 30;
    const flags: string[] = [];
    if (!covered) flags.push('not_covered');
    if (r.adjusterLeftDate && r.status !== 'closed') flags.push('departed_adjuster');
    if (!isIntake && r.waitingCount > 0) flags.push('waiting_signature');
    if (!isIntake && r.paidCents > r.limitCents) flags.push('over_limit');
    if (r.status === 'closed' && r.reserveCents > 0) flags.push('stale_reserve');
    if (r.sisterCount > 0) flags.push('sister_claim');
    if (isOverdue) flags.push('overdue');

    return {
      id: r.id,
      status: r.status,
      policyId: r.policyId,
      office: r.office,
      adjusterId: r.adjusterId,
      adjusterName: r.adjusterName,
      adjusterLeftDate: r.adjusterLeftDate,
      lossCode: r.lossCode,
      lossLabel: r.lossLabel,
      lossDate: r.lossDate,
      reportedDate: r.reportedDate,
      closedDate: r.closedDate,
      lastActivityDate: r.lastActivityDate,
      daysInactive: r.status === 'closed' ? 0 : Math.max(0, r.daysInactive),
      isOverdue,
      place: r.place,
      whatHappened: r.whatHappened,
      estimateCents: r.estimateCents,
      reserveCents: r.reserveCents,
      paidCents: isIntake ? null : r.paidCents,
      waitingCents: isIntake ? null : r.waitingCents,
      waitingCount: isIntake ? 0 : r.waitingCount,
      product: r.product,
      insured: r.insured,
      limitCents: r.limitCents,
      deductibleCents: r.deductibleCents,
      customerId: r.customerId,
      customerName: r.customerName,
      canonicalCustomerId: r.canonicalCustomerId,
      canonicalCustomerName: r.canonicalCustomerName,
      isDuplicateCustomer: Boolean(r.isDuplicateCustomer),
      customerTown: r.customerTown,
      covered,
      version: r.version,
      flags,
    };
  });

  return {
    rows: mapped,
    totalCount: totals.totalCount,
    openCount: totals.openCount,
    openReserveCents: totals.openReserveCents,
    paidCents: isIntake ? null : totals.paidCents,
    overdueCount: totals.overdueCount,
    limit,
    offset,
  };
}

export function exportClaimsCsv(db: Database, params: ClaimsListParams, user: Person): string {
  const isIntake = user.role === 'INTAKE';
  const data = queryClaimsList(db, { ...params, limit: 2000, offset: 0 }, user);

  const headers = isIntake
    ? [
        'Claim',
        'Status',
        'Office',
        'Adjuster',
        'Customer',
        'Policy',
        'Product',
        'Loss Code',
        'Loss Date',
        'Reported',
        'Covered',
        'Days Inactive',
        'Overdue',
        'Estimate (USD)',
        'Reserve (USD)',
        'Place',
        'What Happened',
      ]
    : [
        'Claim',
        'Status',
        'Office',
        'Adjuster',
        'Customer',
        'Policy',
        'Product',
        'Loss Code',
        'Loss Date',
        'Reported',
        'Covered',
        'Days Inactive',
        'Overdue',
        'Estimate (USD)',
        'Reserve (USD)',
        'Net Paid (USD)',
        'Waiting Approval (USD)',
        'Policy Limit (USD)',
        'Place',
        'What Happened',
      ];

  const lines = [headers.map(csvEscape).join(',')];
  const usd = (cents: number | null) => (cents === null ? '' : (cents / 100).toFixed(2));

  for (const r of data.rows) {
    const row = isIntake
      ? [
          r.id,
          r.status.toUpperCase(),
          r.office,
          r.adjusterName ?? 'Unassigned',
          r.customerName,
          r.policyId,
          r.product,
          r.lossCode,
          r.lossDate,
          r.reportedDate,
          r.covered ? 'Yes' : 'No',
          r.daysInactive,
          r.isOverdue ? 'Yes' : 'No',
          usd(r.estimateCents),
          usd(r.reserveCents),
          r.place,
          r.whatHappened,
        ]
      : [
          r.id,
          r.status.toUpperCase(),
          r.office,
          r.adjusterName ?? 'Unassigned',
          r.customerName,
          r.policyId,
          r.product,
          r.lossCode,
          r.lossDate,
          r.reportedDate,
          r.covered ? 'Yes' : 'No',
          r.daysInactive,
          r.isOverdue ? 'Yes' : 'No',
          usd(r.estimateCents),
          usd(r.reserveCents),
          usd(r.paidCents),
          usd(r.waitingCents),
          usd(r.limitCents),
          r.place,
          r.whatHappened,
        ];
    lines.push(row.map(csvEscape).join(','));
  }

  return lines.join('\r\n') + '\r\n';
}

export function getClaimDetail(db: Database, claimId: string, user: Person) {
  const isIntake = user.role === 'INTAKE';

  const claim = db
    .query(
      `SELECT c.*, adj.name AS adjuster_name, adj.role AS adjuster_role,
              adj.team AS adjuster_team, adj.pays_up_to_cents AS adjuster_limit_cents,
              adj.left_date AS adjuster_left_date
       FROM claims c
       LEFT JOIN people adj ON adj.id = c.adjuster_id
       WHERE c.id = ?`
    )
    .get(claimId) as any;
  if (!claim) return null;

  const policy = db.query('SELECT * FROM policies WHERE id = ?').get(claim.policy_id) as any;
  const customer = db.query('SELECT * FROM customers WHERE id = ?').get(policy.customer_id) as any;
  const linkedCustomers = db
    .query('SELECT * FROM customers WHERE canonical_id = ? ORDER BY since_date ASC, id ASC')
    .all(customer.canonical_id) as any[];
  const linkedCustomerIds = linkedCustomers.map((x) => x.id);

  // All policies across linked customer identities
  const customerPolicies = db
    .query(
      `SELECT * FROM policies WHERE customer_id IN (${linkedCustomerIds.map(() => '?').join(',')}) ORDER BY start_date DESC`
    )
    .all(...linkedCustomerIds) as any[];

  // Other claims for this household/customer
  const otherClaims = db
    .query(
      `SELECT c.id, c.policy_id, c.status, c.loss_code, c.loss_date, c.reported_date,
              c.adjuster_id, p.name AS adjuster_name, c.reserve_cents, c.what_happened
       FROM claims c
       JOIN policies pol ON pol.id = c.policy_id
       LEFT JOIN people p ON p.id = c.adjuster_id
       WHERE pol.customer_id IN (${linkedCustomerIds.map(() => '?').join(',')})
         AND c.id != ?
       ORDER BY c.loss_date DESC, c.id DESC`
    )
    .all(...linkedCustomerIds, claimId) as any[];

  const sisterSameDayClaims = otherClaims.filter(
    (oc) => oc.policy_id === claim.policy_id && oc.loss_date === claim.loss_date
  );

  const lossLabel = getLossLabel(db, claim.loss_code);
  const coverage = evaluateCoverage({
    lossDate: claim.loss_date,
    lossCode: claim.loss_code,
    lossLabel,
    policyId: policy.id,
    startDate: policy.start_date,
    endDate: policy.end_date,
    endedBecause: policy.ended_because,
    covers: policy.covers,
  });

  const notes = db
    .query(
      `SELECT n.id, n.written_at AS writtenAt, n.author_id AS authorId,
              p.name AS authorName, p.role AS authorRole, n.body
       FROM notes n
       JOIN people p ON p.id = n.author_id
       WHERE n.claim_id = ?
       ORDER BY n.written_at ASC, n.id ASC`
    )
    .all(claimId) as any[];

  const history = getClaimHistory(db, claimId, user) ?? [];

  let payments: any[] = [];
  let paidCents: number | null = null;
  let grossPaidCents: number | null = null;
  let recoveredCents: number | null = null;
  let waitingCents: number | null = null;
  let remainingLimitCents: number | null = null;
  let estimatedPayableCents: number | null = null;
  let remainingEstimatePayableCents: number | null = null;
  let deductibleApplied = false;

  if (!isIntake) {
    const rawPays = db
      .query(
        `SELECT py.*, e.name AS entered_by_name, e.pays_up_to_cents AS entered_by_limit,
                s.name AS signed_by_name
         FROM payments py
         JOIN people e ON e.id = py.entered_by
         LEFT JOIN people s ON s.id = py.signed_by
         WHERE py.claim_id = ?
         ORDER BY py.payment_date ASC, py.id ASC`
      )
      .all(claimId) as any[];

    let net = 0;
    let gross = 0;
    let rec = 0;
    let waiting = 0;

    payments = rawPays.map((p) => {
      if (p.status === 'ISSUED') {
        net += p.amount_cents;
        if (p.amount_cents > 0) gross += p.amount_cents;
        else rec += Math.abs(p.amount_cents);
      } else if (p.status === 'HELD') {
        waiting += p.amount_cents;
      }
      return {
        id: p.id,
        date: p.payment_date,
        payee: p.payee,
        amountCents: p.amount_cents,
        status: mapPaymentStatusToApi(p.status),
        rawStatus: p.status,
        isRecovery: p.amount_cents < 0,
        enteredBy: p.entered_by,
        enteredByName: p.entered_by_name,
        signedBy: p.signed_by,
        signedByName: p.signed_by_name,
        canApprove:
          p.status === 'HELD' &&
          user.role === 'SUPERVISOR' &&
          p.entered_by !== user.id &&
          (user.pays_up_to_cents ?? 0) >= p.amount_cents &&
          (claim.office === user.team ||
            getPersonById(db, p.entered_by)?.role === 'SUPERVISOR'),
      };
    });

    paidCents = net;
    grossPaidCents = gross;
    recoveredCents = rec;
    waitingCents = waiting;
    remainingLimitCents = Math.max(0, policy.limit_cents - net - waiting);
    deductibleApplied = gross > 0 || waiting > 0;
    if (claim.estimate_cents !== null) {
      estimatedPayableCents = Math.min(
        Math.max(0, claim.estimate_cents - policy.deductible_cents),
        policy.limit_cents
      );
      remainingEstimatePayableCents = Math.max(0, estimatedPayableCents - net - waiting);
    }
  }

  const daysInactive =
    claim.status === 'closed'
      ? 0
      : Math.max(0, daysBetweenIso(claim.last_activity_date, SEED_EXPORT_DATE));
  const isOverdue = isClaimOverdue(claim.status, claim.last_activity_date, SEED_EXPORT_DATE);

  // Build transparent anomaly banners
  const anomalies: Array<{ code: string; severity: 'critical' | 'warning' | 'info'; title: string; detail: string; relatedClaimId?: string }> = [];
  if (!coverage.covered) {
    anomalies.push({
      code: 'not_covered',
      severity: 'critical',
      title: 'Claim Not Covered',
      detail: coverage.reasons.join(' '),
    });
  }
  if (!isIntake && paidCents !== null && paidCents > policy.limit_cents) {
    anomalies.push({
      code: 'over_limit',
      severity: 'critical',
      title: 'Legacy Overpayment Above Policy Limit',
      detail: `Net paid (${formatMoney(paidCents)}) exceeds policy limit (${formatMoney(policy.limit_cents)}) by ${formatMoney(paidCents - policy.limit_cents)}. Further payouts are blocked.`,
    });
  }
  if (claim.adjuster_left_date && claim.status !== 'closed') {
    anomalies.push({
      code: 'departed_adjuster',
      severity: 'critical',
      title: `Assigned to Former Adjuster (${claim.adjuster_name})`,
      detail: `${claim.adjuster_name} left on ${claim.adjuster_left_date}. Reassign this claim to an active ${claim.office} adjuster.`,
    });
  }
  if (sisterSameDayClaims.length > 0) {
    for (const s of sisterSameDayClaims) {
      anomalies.push({
        code: 'sister_claim',
        severity: 'warning',
        title: `Possible Duplicate / Same-Day Claim (${s.id})`,
        detail: `Another ${s.loss_code} claim (${s.id}, ${s.status.toUpperCase()}, ${s.adjuster_name ?? 'Unassigned'}) exists on policy ${policy.id} for loss date ${claim.loss_date}: "${s.what_happened}"`,
        relatedClaimId: s.id,
      });
    }
  }
  if (claim.status === 'closed' && claim.reserve_cents > 0) {
    anomalies.push({
      code: 'stale_reserve',
      severity: 'warning',
      title: 'Stale Reserve on Closed Claim',
      detail: `Imported from the legacy system with ${formatMoney(claim.reserve_cents)} still in reserve despite being CLOSED. Excluded from open reserve totals.`,
    });
  }
  if (linkedCustomers.length > 1) {
    const others = linkedCustomers.filter((x) => x.id !== customer.id).map((x) => `${x.id} (${x.name})`).join(', ');
    anomalies.push({
      code: 'duplicate_customer',
      severity: 'info',
      title: 'Linked Duplicate Customer Record',
      detail: `Matched by phone and birth year with ${others}. All household policies and claims are shown together below.`,
    });
  }
  if (
    claim.status !== 'closed' &&
    coverage.covered &&
    claim.estimate_cents !== null &&
    claim.estimate_cents <= policy.deductible_cents
  ) {
    anomalies.push({
      code: 'below_deductible',
      severity: 'info',
      title: 'Estimate Below Policy Deductible',
      detail: `Estimate (${formatMoney(claim.estimate_cents)}) does not exceed the ${formatMoney(policy.deductible_cents)} deductible ($0 payable).`,
    });
  }

  // Contextual "What happens next" guidance
  const heldPay = !isIntake ? payments.find((p) => p.status === 'waiting') : null;
  let nextStep = '';
  if (claim.status === 'closed') {
    nextStep = `Closed on ${claim.closed_date ?? 'record'}. Review history or reopen if supplemental damage is reported.`;
  } else if (!coverage.covered) {
    nextStep =
      claim.reserve_cents > 0
        ? `Not covered — document denial notice, release ${formatMoney(claim.reserve_cents)} reserve to $0, and close claim.`
        : `Not covered — confirm denial notice with customer and close claim.`;
  } else if (claim.adjuster_left_date) {
    nextStep = `Reassign from former adjuster ${claim.adjuster_name} to an active ${claim.office} adjuster.`;
  } else if (!claim.adjuster_id) {
    nextStep = `Unassigned — hand off to an active ${claim.office} adjuster.`;
  } else if (heldPay) {
    nextStep =
      user.role === 'SUPERVISOR' && heldPay.canApprove
        ? `Payment ${heldPay.id} (${formatMoney(heldPay.amountCents)} to ${heldPay.payee}) is waiting for your second signature.`
        : `Waiting for ${claim.office} supervisor to sign payment ${heldPay.id} (${formatMoney(heldPay.amountCents)}). Claim cannot close until signed or voided.`;
  } else if (claim.status === 'new') {
    nextStep = `Contact ${customer.name} at ${customer.phone}, review facts and move claim to Open.`;
  } else if (claim.estimate_cents === null) {
    nextStep = `Obtain repair estimate, verify deductible (${formatMoney(policy.deductible_cents)}), and update reserve.`;
  } else if (claim.estimate_cents <= policy.deductible_cents) {
    nextStep = `Estimate (${formatMoney(claim.estimate_cents)}) is within the ${formatMoney(policy.deductible_cents)} deductible — notify customer and close.`;
  } else if (!isIntake && remainingEstimatePayableCents !== null && remainingEstimatePayableCents > 0) {
    nextStep =
      claim.status === 'decided'
        ? `Ready to pay remaining ${formatMoney(remainingEstimatePayableCents)} (deductible ${deductibleApplied ? 'already applied' : 'taken off once'}) and close.`
        : `Review estimate (${formatMoney(claim.estimate_cents)}), confirm decision, and issue payout (${formatMoney(remainingEstimatePayableCents)} remaining).`;
  } else {
    nextStep = `All expected payouts issued — confirm repairs complete, release any remaining reserve, and close claim.`;
  }

  // Suggest common payees from notes (vendors) + customer name for fast entry
  const vendorSuggestions = new Set<string>([customer.name]);
  const knownVendors = [
    'Two Ladders Roofing',
    'Purcell & Daughter Roofing',
    'Lantern Hill Roofing',
    'Northlake Roof & Gutter',
    'Quarry Road Construction',
    'Ostby Builders',
    'Sawmill Road Builders',
    'Plumb Line Carpentry',
    'Hank Doyle Carpentry',
    'Beaver Dam Plumbing',
    'Marl Bay Plumbing & Heat',
    'Lakeside Drying & Restoration',
    'DryRight Restoration',
    "Gilly's Collision",
    'Depot Street Body & Paint',
    'Harrow Landing Auto Body',
    'Sedge Road Auto Body',
    'Clearwater Glass',
    'Orrin Harbor Boatyard',
    'Perch Cove Marina',
    'Cattail Boat Works',
    'Gull Island Marine',
    'Birchmere Physical Therapy',
  ];
  const allNoteText = notes.map((n) => n.body).join('\n');
  for (const v of knownVendors) {
    if (allNoteText.toLowerCase().includes(v.toLowerCase())) {
      vendorSuggestions.add(v);
    }
  }
  for (const p of payments) {
    if (!p.isRecovery) vendorSuggestions.add(p.payee);
  }

  // Determine permissions for current user on this claim
  const canEditClaim =
    (user.role === 'ADJUSTER' && claim.adjuster_id === user.id) ||
    (user.role === 'SUPERVISOR' && claim.office === user.team);
  const canReassign =
    (user.role === 'SUPERVISOR' && claim.office === user.team) ||
    (user.role === 'INTAKE' && claim.status === 'new');
  const canPay =
    !isIntake &&
    user.role !== 'AUDITOR' &&
    canEditClaim;
  const canAddNote =
    user.role !== 'AUDITOR' &&
    (user.role === 'INTAKE' || canEditClaim);

  const officeAdjusters = db
    .query(
      `SELECT p.id, p.name, p.pays_up_to_cents AS limitCents,
              (SELECT COUNT(*) FROM claims c2 WHERE c2.adjuster_id = p.id AND c2.status != 'closed') AS openCount
       FROM people p
       WHERE p.role = 'ADJUSTER' AND p.team = ? AND p.left_date IS NULL
       ORDER BY openCount ASC, p.name ASC`
    )
    .all(claim.office) as any[];

  const codes = getCodesMap(db);

  return {
    claim: {
      id: claim.id,
      status: claim.status,
      policyId: claim.policy_id,
      office: claim.office,
      adjusterId: claim.adjuster_id,
      adjusterName: claim.adjuster_name,
      adjusterLeftDate: claim.adjuster_left_date,
      lossCode: claim.loss_code,
      lossLabel,
      lossDate: claim.loss_date,
      reportedDate: claim.reported_date,
      closedDate: claim.closed_date,
      lastActivityDate: claim.last_activity_date,
      daysInactive,
      isOverdue,
      place: claim.place,
      whatHappened: claim.what_happened,
      estimateCents: claim.estimate_cents,
      reserveCents: claim.reserve_cents,
      version: claim.version,
      legacyUnit: claim.legacy_unit,
      legacyDateFormat: Boolean(claim.legacy_date_format),
    },
    coverage,
    policy: {
      id: policy.id,
      customerId: policy.customer_id,
      office: policy.office,
      product: policy.product,
      productLabel: codes.products?.[policy.product] ?? policy.product,
      insured: policy.insured,
      covers: policy.covers.split(/\s+/).filter(Boolean).map((code: string) => ({
        code,
        label: codes.losses?.[code] ?? code,
      })),
      limitCents: policy.limit_cents,
      deductibleCents: policy.deductible_cents,
      premiumCents: policy.premium_cents,
      startDate: policy.start_date,
      endDate: policy.end_date,
      endedBecause: policy.ended_because,
      legacyDateFormat: Boolean(policy.legacy_date_format),
    },
    customer: {
      id: customer.id,
      name: customer.name,
      born: customer.born,
      phone: customer.phone,
      email: customer.email,
      address: customer.address,
      town: customer.town,
      sinceDate: customer.since_date,
      canonicalId: customer.canonical_id,
      isDuplicate: Boolean(customer.is_duplicate),
      linkedRecords: linkedCustomers.map((c) => ({
        id: c.id,
        name: c.name,
        rawName: c.raw_name,
        phone: c.phone,
        rawPhone: c.raw_phone,
        email: c.email,
        address: c.address,
        sinceDate: c.since_date,
        isDuplicate: Boolean(c.is_duplicate),
      })),
      policies: customerPolicies.map((p) => ({
        id: p.id,
        product: p.product,
        insured: p.insured,
        limitCents: p.limit_cents,
        deductibleCents: p.deductible_cents,
        startDate: p.start_date,
        endDate: p.end_date,
        active: !p.end_date,
      })),
      otherClaims: otherClaims.map((oc) => ({
        id: oc.id,
        policyId: oc.policy_id,
        status: oc.status,
        lossCode: oc.loss_code,
        lossDate: oc.loss_date,
        adjusterName: oc.adjuster_name,
        reserveCents: oc.reserve_cents,
        whatHappened: oc.what_happened,
        isSameDaySister: oc.policy_id === claim.policy_id && oc.loss_date === claim.loss_date,
      })),
    },
    financials: isIntake
      ? null
      : {
          estimateCents: claim.estimate_cents,
          deductibleCents: policy.deductible_cents,
          deductibleApplied,
          reserveCents: claim.reserve_cents,
          paidCents,
          grossPaidCents,
          recoveredCents,
          waitingCents,
          policyLimitCents: policy.limit_cents,
          remainingLimitCents,
          estimatedPayableCents,
          remainingEstimatePayableCents,
          userAuthorityLimitCents: user.pays_up_to_cents,
        },
    payments: isIntake ? null : payments,
    notes,
    history,
    anomalies,
    nextStep,
    suggestedPayees: [...vendorSuggestions],
    officeAdjusters,
    permissions: {
      canEditClaim,
      canReassign,
      canPay,
      canAddNote,
      canSeePayments: !isIntake,
    },
  };
}

export function computeMorning(db: Database, user: Person) {
  if (user.role === 'ADJUSTER') {
    const summary = computeReport(db, user);
    const allOpen = queryClaimsList(
      db,
      { scope: 'mine', status: 'new,open,decided', sort: 'priority', dir: 'desc', limit: 200 },
      user
    );

    // Pick top 5 "Can't Wait" claims with clear human urgency reasons
    const cantWait = allOpen.rows.slice(0, 6).map((c) => {
      const reasons: string[] = [];
      if (!c.covered) reasons.push('Not covered — reserve held');
      if (c.waitingCount > 0) reasons.push(`Waiting approval (${formatMoney(c.waitingCents ?? 0)})`);
      if (c.isOverdue) reasons.push(`Overdue ${c.daysInactive}d`);
      if (c.status === 'decided') reasons.push('Decided — ready to pay');
      if (c.flags.includes('over_limit')) reasons.push('Over policy limit');
      if (c.flags.includes('sister_claim')) reasons.push('Sister claim same day');
      if (c.status === 'new') reasons.push('New — no contact yet');
      if (reasons.length === 0) reasons.push(`Reserve ${formatMoney(c.reserveCents)}`);
      return { ...c, urgencyReasons: reasons };
    });

    const readyToPay = allOpen.rows
      .filter((c) => c.status === 'decided' && c.covered)
      .sort((a, b) => b.daysInactive - a.daysInactive)
      .slice(0, 8);

    const uncoveredOpen = allOpen.rows.filter((c) => !c.covered);
    const waitingPayments = db
      .query(
        `SELECT py.id, py.claim_id AS claimId, py.payment_date AS date, py.payee, py.amount_cents AS amountCents,
                cu.name AS customerName
         FROM payments py
         JOIN claims c ON c.id = py.claim_id
         JOIN policies p ON p.id = c.policy_id
         JOIN customers cu ON cu.id = p.customer_id
         WHERE py.status = 'HELD' AND c.adjuster_id = ?
         ORDER BY py.payment_date ASC`
      )
      .all(user.id);

    return {
      role: user.role,
      portalDate: PORTAL_TODAY,
      summary,
      cantWait,
      readyToPay,
      uncoveredOpen,
      waitingPayments,
      statusBreakdown: {
        new: allOpen.rows.filter((r) => r.status === 'new').length,
        open: allOpen.rows.filter((r) => r.status === 'open').length,
        decided: allOpen.rows.filter((r) => r.status === 'decided').length,
      },
    };
  }

  if (user.role === 'SUPERVISOR') {
    const summary = computeReport(db, user);
    const analytics = computeAnalytics(db, user);
    const pendingApprovals = getPendingApprovals(db, user);
    const unassigned = queryClaimsList(
      db,
      { scope: 'unassigned', office: user.team!, status: 'new,open,decided', sort: 'reported', dir: 'asc', limit: 50 },
      user
    ).rows;
    const departedClaims = queryClaimsList(
      db,
      { scope: 'departed', office: user.team!, status: 'new,open,decided', sort: 'reserve', dir: 'desc', limit: 50 },
      user
    ).rows;
    const overdueTop = queryClaimsList(
      db,
      { scope: 'team', overdue: 'true', status: 'new,open,decided', sort: 'age', dir: 'desc', limit: 10 },
      user
    ).rows;

    return {
      role: user.role,
      portalDate: PORTAL_TODAY,
      team: user.team,
      summary,
      teamLoad: analytics.byAdjuster,
      pendingApprovals,
      unassigned,
      departedClaims,
      overdueTop,
      byAge: analytics.byAge,
      byProduct: analytics.byProduct,
    };
  }

  if (user.role === 'INTAKE') {
    const unassigned = queryClaimsList(
      db,
      { scope: 'unassigned', status: 'new', sort: 'reported', dir: 'asc', limit: 50 },
      user
    ).rows;
    const recentNew = queryClaimsList(
      db,
      { status: 'new', sort: 'reported', dir: 'desc', limit: 15 },
      user
    ).rows;
    const adjusterLoads = db
      .query(
        `SELECT p.id, p.name, p.team,
                (SELECT COUNT(*) FROM claims c WHERE c.adjuster_id = p.id AND c.status != 'closed') AS openCount
         FROM people p
         WHERE p.role = 'ADJUSTER' AND p.left_date IS NULL
         ORDER BY p.team ASC, openCount ASC, p.name ASC`
      )
      .all();

    return {
      role: user.role,
      portalDate: PORTAL_TODAY,
      unassignedCount: unassigned.length,
      totalNewCount: db.query(`SELECT COUNT(*) c FROM claims WHERE status = 'new'`).get() as { c: number },
      unassigned,
      recentNew,
      adjusterLoads,
    };
  }

  // AUDITOR
  const summary = computeReport(db, user);
  const analytics = computeAnalytics(db, user);
  const pendingApprovals = getPendingApprovals(db, user);
  const dataQuality = computeDataQuality(db);
  const recentAudit = db
    .query(
      `SELECT h.id, h.claim_id AS claimId, h.at, h.user_id AS userId, p.name AS userName,
              h.field, h.from_json AS fromJson, h.to_json AS toJson
       FROM claim_history h
       JOIN people p ON p.id = h.user_id
       ORDER BY h.id DESC
       LIMIT 25`
    )
    .all()
    .map((r: any) => ({
      id: r.id,
      claimId: r.claimId,
      at: r.at,
      userId: r.userId,
      userName: r.userName,
      field: r.field,
      from: JSON.parse(r.fromJson),
      to: JSON.parse(r.toJson),
    }));

  return {
    role: user.role,
    portalDate: PORTAL_TODAY,
    summary,
    byOffice: analytics.byOffice,
    byAge: analytics.byAge,
    byProduct: analytics.byProduct,
    pendingApprovals,
    dataQualityCounts: dataQuality.summary,
    recentAudit,
  };
}

export function getPendingApprovals(db: Database, user: Person) {
  if (user.role === 'INTAKE') return [];
  let scopeClause = '1=1';
  const binds: any[] = [];
  if (user.role === 'SUPERVISOR') {
    // Show own team's waiting payments + any supervisor-entered payment needing cross-office second signature
    scopeClause = `(c.office = ? OR ent.role = 'SUPERVISOR')`;
    binds.push(user.team);
  } else if (user.role === 'ADJUSTER') {
    scopeClause = 'c.adjuster_id = ?';
    binds.push(user.id);
  }

  const rows = db
    .query(
      `SELECT py.id, py.claim_id AS claimId, py.payment_date AS date, py.payee, py.amount_cents AS amountCents,
              py.entered_by AS enteredBy, ent.name AS enteredByName, ent.role AS enteredByRole,
              ent.pays_up_to_cents AS enteredByLimitCents,
              c.office, c.status AS claimStatus, c.loss_code AS lossCode, c.loss_date AS lossDate,
              c.reserve_cents AS reserveCents, c.estimate_cents AS estimateCents,
              p.id AS policyId, p.product, p.limit_cents AS policyLimitCents, p.deductible_cents AS deductibleCents,
              p.start_date AS policyStart, p.end_date AS policyEnd, p.covers,
              cu.name AS customerName,
              (SELECT COALESCE(SUM(p2.amount_cents), 0) FROM payments p2 WHERE p2.claim_id = c.id AND p2.status = 'ISSUED') AS alreadyPaidCents
       FROM payments py
       JOIN claims c ON c.id = py.claim_id
       JOIN policies p ON p.id = c.policy_id
       JOIN customers cu ON cu.id = p.customer_id
       JOIN people ent ON ent.id = py.entered_by
       WHERE py.status = 'HELD' AND ${scopeClause}
       ORDER BY py.payment_date DESC, py.id DESC`
    )
    .all(...binds) as any[];

  return rows.map((r) => {
    const cov = evaluateCoverage({
      lossDate: r.lossDate,
      lossCode: r.lossCode,
      policyId: r.policyId,
      startDate: r.policyStart,
      endDate: r.policyEnd,
      endedBecause: null,
      covers: r.covers,
    });
    return {
      ...r,
      covered: cov.covered,
      canApprove:
        user.role === 'SUPERVISOR' &&
        r.enteredBy !== user.id &&
        (user.pays_up_to_cents ?? 0) >= r.amountCents &&
        (r.office === user.team || r.enteredByRole === 'SUPERVISOR'),
      isSelfEntered: r.enteredBy === user.id,
    };
  });
}

export function computeAnalytics(db: Database, user: Person) {
  const report = computeReport(db, user);
  let claimScope = '1=1';
  let policyScope = '1=1';
  const claimBinds: any[] = [];
  const policyBinds: any[] = [];

  if (user.role === 'ADJUSTER') {
    claimScope = 'c.adjuster_id = ?';
    claimBinds.push(user.id);
    policyScope = 'p.office = ?';
    policyBinds.push(user.team);
  } else if (user.role === 'SUPERVISOR') {
    claimScope = 'c.office = ?';
    claimBinds.push(user.team);
    policyScope = 'p.office = ?';
    policyBinds.push(user.team);
  }

  const ageSql = `CAST(julianday('${SEED_EXPORT_DATE}') - julianday(c.last_activity_date) AS INTEGER)`;

  // 1. Open claims by age bucket (sum == report.openClaims & report.openReserveCents!)
  const ageBucketsDef = [
    { key: '0-7', label: '0–7 days', cond: `${ageSql} <= 7`, overdue: false },
    { key: '8-30', label: '8–30 days', cond: `${ageSql} BETWEEN 8 AND 30`, overdue: false },
    { key: '31-60', label: '31–60 days (Overdue)', cond: `${ageSql} BETWEEN 31 AND 60`, overdue: true },
    { key: '61-90', label: '61–90 days (Overdue)', cond: `${ageSql} BETWEEN 61 AND 90`, overdue: true },
    { key: '91+', label: '91+ days (Critical)', cond: `${ageSql} >= 91`, overdue: true },
  ];

  const byAge = ageBucketsDef.map((b) => {
    const row = db
      .query(
        `SELECT COUNT(*) AS count, COALESCE(SUM(c.reserve_cents), 0) AS reserveCents
         FROM claims c
         WHERE c.status != 'closed' AND ${claimScope} AND ${b.cond}`
      )
      .get(...claimBinds) as { count: number; reserveCents: number };
    return {
      bucket: b.key,
      label: b.label,
      overdue: b.overdue,
      count: row.count,
      reserveCents: row.reserveCents,
    };
  });

  // 2. By adjuster (including Unassigned + Departed Walt Fenner so totals add up 100%!)
  const adjRows = db
    .query(
      `SELECT
        COALESCE(c.adjuster_id, '__unassigned__') AS adjusterId,
        COALESCE(pe.name, 'Unassigned Queue') AS adjusterName,
        pe.team AS team,
        pe.pays_up_to_cents AS limitCents,
        pe.left_date AS leftDate,
        COALESCE(SUM(CASE WHEN c.status != 'closed' THEN 1 ELSE 0 END), 0) AS openClaims,
        COALESCE(SUM(CASE WHEN c.status = 'new' THEN 1 ELSE 0 END), 0) AS newClaims,
        COALESCE(SUM(CASE WHEN c.status = 'open' THEN 1 ELSE 0 END), 0) AS activeOpenClaims,
        COALESCE(SUM(CASE WHEN c.status = 'decided' THEN 1 ELSE 0 END), 0) AS decidedClaims,
        COALESCE(SUM(CASE WHEN c.status != 'closed' THEN c.reserve_cents ELSE 0 END), 0) AS openReserveCents,
        COALESCE(SUM(CASE WHEN c.status != 'closed' AND ${ageSql} > 30 THEN 1 ELSE 0 END), 0) AS overdueClaims,
        COALESCE(SUM(COALESCE(py.paid_cents, 0)), 0) AS paidCents,
        COALESCE(SUM(COALESCE(py.waiting_count, 0)), 0) AS waitingCount
       FROM claims c
       LEFT JOIN people pe ON pe.id = c.adjuster_id
       LEFT JOIN (
         SELECT claim_id,
                SUM(CASE WHEN status = 'ISSUED' THEN amount_cents ELSE 0 END) AS paid_cents,
                SUM(CASE WHEN status = 'HELD' THEN 1 ELSE 0 END) AS waiting_count
         FROM payments GROUP BY claim_id
       ) py ON py.claim_id = c.id
       WHERE ${claimScope}
       GROUP BY COALESCE(c.adjuster_id, '__unassigned__')
       ORDER BY CASE WHEN c.adjuster_id IS NULL THEN 1 WHEN pe.left_date IS NOT NULL THEN 0 ELSE 2 END, openClaims DESC, adjusterName ASC`
    )
    .all(...claimBinds) as any[];

  // 3. Losses vs Premium by Product (HOME, CAR, BOAT)
  const productOrder = ['HOME', 'CAR', 'BOAT'];
  const codes = getCodesMap(db);
  const byProduct = productOrder.map((prod) => {
    const polStats = db
      .query(
        `SELECT COUNT(*) AS totalPolicies,
                SUM(CASE WHEN end_date IS NULL THEN 1 ELSE 0 END) AS activePolicies,
                COALESCE(SUM(CASE WHEN end_date IS NULL THEN premium_cents ELSE 0 END), 0) AS activePremiumCents,
                COALESCE(SUM(premium_cents), 0) AS allPremiumCents
         FROM policies p
         WHERE p.product = ? AND ${policyScope}`
      )
      .get(prod, ...policyBinds) as any;

    const clStats = db
      .query(
        `SELECT COUNT(*) AS totalClaims,
                COALESCE(SUM(CASE WHEN c.status != 'closed' THEN 1 ELSE 0 END), 0) AS openClaims,
                COALESCE(SUM(CASE WHEN c.status != 'closed' THEN c.reserve_cents ELSE 0 END), 0) AS openReserveCents,
                COALESCE(SUM(CASE WHEN c.status != 'closed' AND ${ageSql} > 30 THEN 1 ELSE 0 END), 0) AS overdueClaims
         FROM claims c
         JOIN policies p ON p.id = c.policy_id
         WHERE p.product = ? AND ${claimScope}`
      )
      .get(prod, ...claimBinds) as any;

    const payRow = db
      .query(
        `SELECT COALESCE(SUM(py.amount_cents), 0) AS paidCents
         FROM payments py
         JOIN claims c ON c.id = py.claim_id
         JOIN policies p ON p.id = c.policy_id
         WHERE py.status = 'ISSUED' AND p.product = ? AND ${claimScope}`
      )
      .get(prod, ...claimBinds) as { paidCents: number };

    const incurredCents = payRow.paidCents + clStats.openReserveCents;
    const activePrem = polStats.activePremiumCents || 0;
    const paidLossRatio = activePrem > 0 ? Number(((payRow.paidCents / activePrem) * 100).toFixed(1)) : 0;
    const incurredLossRatio = activePrem > 0 ? Number(((incurredCents / activePrem) * 100).toFixed(1)) : 0;

    return {
      product: prod,
      label: codes.products?.[prod] ?? prod,
      totalPolicies: polStats.totalPolicies,
      activePolicies: polStats.activePolicies,
      activePremiumCents: activePrem,
      allPremiumCents: polStats.allPremiumCents,
      totalClaims: clStats.totalClaims,
      openClaims: clStats.openClaims,
      overdueClaims: clStats.overdueClaims,
      openReserveCents: clStats.openReserveCents,
      paidCents: payRow.paidCents,
      incurredCents,
      paidLossRatio,
      incurredLossRatio,
    };
  });

  // 4. By Office (for Auditors, or own office for Supervisors)
  const offices = user.role === 'SUPERVISOR' && user.team ? [user.team] : ['North Shore', 'South Shore', 'Harbor'];
  const byOffice = offices.map((off) => {
    const cl = db
      .query(
        `SELECT COUNT(*) AS totalClaims,
                COALESCE(SUM(CASE WHEN c.status != 'closed' THEN 1 ELSE 0 END), 0) AS openClaims,
                COALESCE(SUM(CASE WHEN c.status != 'closed' THEN c.reserve_cents ELSE 0 END), 0) AS openReserveCents,
                COALESCE(SUM(CASE WHEN c.status != 'closed' AND ${ageSql} > 30 THEN 1 ELSE 0 END), 0) AS overdueClaims
         FROM claims c
         WHERE c.office = ?`
      )
      .get(off) as any;
    const py = db
      .query(
        `SELECT COALESCE(SUM(py.amount_cents), 0) AS paidCents,
                COALESCE(SUM(CASE WHEN py.status = 'HELD' THEN 1 ELSE 0 END), 0) AS waitingCount
         FROM payments py
         JOIN claims c ON c.id = py.claim_id
         WHERE (py.status = 'ISSUED' OR py.status = 'HELD') AND c.office = ?`
      )
      .get(off) as any;
    // Correct paidCents (only ISSUED)
    const pyIssued = db
      .query(
        `SELECT COALESCE(SUM(py.amount_cents), 0) AS paidCents
         FROM payments py JOIN claims c ON c.id = py.claim_id
         WHERE py.status = 'ISSUED' AND c.office = ?`
      )
      .get(off) as { paidCents: number };
    const sup = db
      .query(`SELECT id, name FROM people WHERE role = 'SUPERVISOR' AND team = ?`)
      .get(off) as { id: string; name: string } | null;
    return {
      office: off,
      supervisorName: sup?.name ?? '',
      totalClaims: cl.totalClaims,
      openClaims: cl.openClaims,
      openReserveCents: cl.openReserveCents,
      paidCents: pyIssued.paidCents,
      overdueClaims: cl.overdueClaims,
      waitingCount: py.waitingCount,
    };
  });

  // 5. By Peril / Loss type
  const byLoss = db
    .query(
      `SELECT c.loss_code AS code, COALESCE(lc.label, c.loss_code) AS label,
              COUNT(*) AS totalClaims,
              COALESCE(SUM(CASE WHEN c.status != 'closed' THEN 1 ELSE 0 END), 0) AS openClaims,
              COALESCE(SUM(CASE WHEN c.status != 'closed' THEN c.reserve_cents ELSE 0 END), 0) AS openReserveCents,
              COALESCE(SUM(COALESCE(py.paid_cents, 0)), 0) AS paidCents
       FROM claims c
       LEFT JOIN codes lc ON lc.category = 'losses' AND lc.code = c.loss_code
       LEFT JOIN (
         SELECT claim_id, SUM(CASE WHEN status = 'ISSUED' THEN amount_cents ELSE 0 END) AS paid_cents
         FROM payments GROUP BY claim_id
       ) py ON py.claim_id = c.id
       WHERE ${claimScope}
       GROUP BY c.loss_code
       ORDER BY (COALESCE(SUM(COALESCE(py.paid_cents, 0)), 0) + COALESCE(SUM(CASE WHEN c.status != 'closed' THEN c.reserve_cents ELSE 0 END), 0)) DESC`
    )
    .all(...claimBinds) as any[];

  const orphanPayments =
    user.role === 'AUDITOR'
      ? (db.query('SELECT * FROM orphan_payments').all() as any[])
      : [];

  return {
    report,
    byAge,
    byAdjuster: adjRows,
    byProduct,
    byOffice,
    byLoss,
    orphanPayments,
  };
}

export function computeDataQuality(db: Database) {
  const migrationRow = db.query(`SELECT value FROM meta WHERE key = 'migration_stats'`).get() as { value: string } | null;
  const migrationStats = migrationRow ? JSON.parse(migrationRow.value) : {};

  const orphanPayments = db
    .query(
      `SELECT o.*, p.name AS entered_by_name
       FROM orphan_payments o
       LEFT JOIN people p ON p.id = o.entered_by`
    )
    .all() as any[];

  const departedClaims = db
    .query(
      `SELECT c.id, c.office, c.status, c.adjuster_id AS adjusterId, pe.name AS adjusterName, pe.left_date AS leftDate,
              c.reserve_cents AS reserveCents, c.last_activity_date AS lastActivityDate, cu.name AS customerName
       FROM claims c
       JOIN people pe ON pe.id = c.adjuster_id
       JOIN policies pol ON pol.id = c.policy_id
       JOIN customers cu ON cu.id = pol.customer_id
       WHERE pe.left_date IS NOT NULL AND c.status != 'closed'
       ORDER BY c.reserve_cents DESC`
    )
    .all() as any[];

  const overLimitClaims = db
    .query(
      `SELECT c.id, c.office, c.status, c.policy_id AS policyId, pol.product, pol.limit_cents AS limitCents,
              cu.name AS customerName,
              SUM(py.amount_cents) AS paidCents
       FROM claims c
       JOIN policies pol ON pol.id = c.policy_id
       JOIN customers cu ON cu.id = pol.customer_id
       JOIN payments py ON py.claim_id = c.id AND py.status = 'ISSUED'
       GROUP BY c.id
       HAVING SUM(py.amount_cents) > pol.limit_cents
       ORDER BY c.status != 'closed' DESC, (SUM(py.amount_cents) - pol.limit_cents) DESC`
    )
    .all() as any[];

  const coveredSql = `(c.loss_date >= pol.start_date AND (pol.end_date IS NULL OR c.loss_date <= pol.end_date) AND (' ' || pol.covers || ' ') LIKE ('% ' || c.loss_code || ' %'))`;

  const uncoveredOpen = db
    .query(
      `SELECT c.id, c.office, c.status, c.adjuster_id AS adjusterId, pe.name AS adjusterName,
              c.loss_code AS lossCode, c.loss_date AS lossDate, c.reserve_cents AS reserveCents,
              pol.id AS policyId, pol.start_date AS policyStart, pol.end_date AS policyEnd, pol.covers,
              cu.name AS customerName
       FROM claims c
       JOIN policies pol ON pol.id = c.policy_id
       JOIN customers cu ON cu.id = pol.customer_id
       LEFT JOIN people pe ON pe.id = c.adjuster_id
       WHERE c.status != 'closed' AND NOT ${coveredSql}
       ORDER BY c.reserve_cents DESC`
    )
    .all() as any[];

  const uncoveredPaid = db
    .query(
      `SELECT c.id, c.office, c.status, c.loss_code AS lossCode, c.loss_date AS lossDate,
              pol.id AS policyId, pol.start_date AS policyStart, pol.end_date AS policyEnd,
              cu.name AS customerName,
              SUM(py.amount_cents) AS paidCents
       FROM claims c
       JOIN policies pol ON pol.id = c.policy_id
       JOIN customers cu ON cu.id = pol.customer_id
       JOIN payments py ON py.claim_id = c.id AND py.status = 'ISSUED'
       WHERE NOT ${coveredSql}
       GROUP BY c.id
       HAVING SUM(py.amount_cents) > 0`
    )
    .all() as any[];

  const staleClosedReserves = db
    .query(
      `SELECT c.id, c.office, c.closed_date AS closedDate, c.reserve_cents AS reserveCents,
              pe.name AS adjusterName, cu.name AS customerName
       FROM claims c
       JOIN policies pol ON pol.id = c.policy_id
       JOIN customers cu ON cu.id = pol.customer_id
       LEFT JOIN people pe ON pe.id = c.adjuster_id
       WHERE c.status = 'closed' AND c.reserve_cents > 0
       ORDER BY c.reserve_cents DESC`
    )
    .all() as any[];

  const duplicateCustomers = db
    .query(
      `SELECT dup.id AS duplicateId, dup.raw_name AS duplicateName, dup.raw_phone AS duplicatePhone,
              dup.address AS duplicateAddress, dup.since_date AS duplicateSince,
              canon.id AS primaryId, canon.name AS primaryName, canon.phone AS primaryPhone,
              canon.address AS primaryAddress, canon.town, canon.born, canon.since_date AS primarySince,
              (SELECT COUNT(*) FROM policies p WHERE p.customer_id = dup.id) AS duplicatePolicies,
              (SELECT COUNT(*) FROM policies p WHERE p.customer_id = canon.id) AS primaryPolicies
       FROM customers dup
       JOIN customers canon ON canon.id = dup.canonical_id
       WHERE dup.is_duplicate = 1
       ORDER BY canon.name ASC`
    )
    .all() as any[];

  const sameDayClaimPairs = db
    .query(
      `SELECT c1.id AS claimA, c1.status AS statusA, c1.adjuster_id AS adjA, p1.name AS adjNameA,
              c1.reserve_cents AS resA, c1.what_happened AS whA,
              c2.id AS claimB, c2.status AS statusB, c2.adjuster_id AS adjB, p2.name AS adjNameB,
              c2.reserve_cents AS resB, c2.what_happened AS whB,
              c1.policy_id AS policyId, c1.loss_date AS lossDate, c1.loss_code AS lossCode,
              cu.name AS customerName
       FROM claims c1
       JOIN claims c2 ON c1.policy_id = c2.policy_id AND c1.loss_date = c2.loss_date AND c1.id < c2.id
       JOIN policies pol ON pol.id = c1.policy_id
       JOIN customers cu ON cu.id = pol.customer_id
       LEFT JOIN people p1 ON p1.id = c1.adjuster_id
       LEFT JOIN people p2 ON p2.id = c2.adjuster_id
       ORDER BY c1.id ASC`
    )
    .all() as any[];

  return {
    migrationStats,
    summary: {
      orphanPayments: orphanPayments.length,
      departedOpenClaims: departedClaims.length,
      departedOpenReserveCents: departedClaims.reduce((s, r) => s + r.reserveCents, 0),
      overLimitClaims: overLimitClaims.length,
      overLimitOpenClaims: overLimitClaims.filter((r) => r.status !== 'closed').length,
      uncoveredOpenClaims: uncoveredOpen.length,
      uncoveredOpenReserveCents: uncoveredOpen.reduce((s, r) => s + r.reserveCents, 0),
      uncoveredPaidClaims: uncoveredPaid.length,
      staleClosedReserves: staleClosedReserves.length,
      staleClosedReserveCents: staleClosedReserves.reduce((s, r) => s + r.reserveCents, 0),
      duplicateCustomers: duplicateCustomers.length,
      sameDayClaimPairs: sameDayClaimPairs.length,
    },
    orphanPayments,
    departedClaims,
    overLimitClaims,
    uncoveredOpen,
    uncoveredPaid,
    staleClosedReserves,
    duplicateCustomers,
    sameDayClaimPairs,
  };
}

export function searchCustomersAndPolicies(db: Database, q: string, limit = 40) {
  const raw = q.trim();
  const digits = raw.replace(/\D/g, '');

  let customers: any[];
  if (!raw) {
    customers = db
      .query(
        `SELECT c.*,
                (SELECT COUNT(*) FROM customers d WHERE d.canonical_id = c.canonical_id) AS groupSize
         FROM customers c
         WHERE c.is_duplicate = 0
         ORDER BY c.since_date DESC
         LIMIT ?`
      )
      .all(limit) as any[];
  } else {
    const like = `%${raw.toLowerCase()}%`;
    const clauses = [
      `LOWER(c.id) LIKE ?`,
      `LOWER(c.name) LIKE ?`,
      `LOWER(c.address) LIKE ?`,
      `LOWER(c.town) LIKE ?`,
      `LOWER(COALESCE(c.email, '')) LIKE ?`,
      `EXISTS (SELECT 1 FROM customers alias WHERE alias.canonical_id = c.canonical_id AND (LOWER(alias.name) LIKE ? OR LOWER(alias.id) LIKE ?))`,
      `EXISTS (SELECT 1 FROM policies p WHERE p.customer_id IN (SELECT id FROM customers m WHERE m.canonical_id = c.canonical_id) AND (LOWER(p.id) LIKE ? OR LOWER(p.insured) LIKE ?))`,
    ];
    const binds: any[] = [like, like, like, like, like, like, like, like, like];
    if (digits.length >= 3) {
      clauses.push(`c.phone_digits LIKE ?`);
      clauses.push(
        `EXISTS (SELECT 1 FROM policies p WHERE p.customer_id IN (SELECT id FROM customers m WHERE m.canonical_id = c.canonical_id) AND p.last4 LIKE ?)`
      );
      binds.push(`%${digits}%`, `%${digits}%`);
    }
    customers = db
      .query(
        `SELECT c.*,
                (SELECT COUNT(*) FROM customers d WHERE d.canonical_id = c.canonical_id) AS groupSize
         FROM customers c
         WHERE c.is_duplicate = 0 AND (${clauses.join(' OR ')})
         ORDER BY
           CASE WHEN EXISTS (SELECT 1 FROM policies p WHERE p.customer_id IN (SELECT id FROM customers m WHERE m.canonical_id = c.canonical_id) AND p.last4 = ?) THEN 0 ELSE 1 END,
           c.name ASC
         LIMIT ?`
      )
      .all(...binds, digits, limit) as any[];
  }

  return customers.map((c) => {
    const members = db
      .query('SELECT id, name, raw_name AS rawName, phone, raw_phone AS rawPhone, email, address, since_date AS sinceDate, is_duplicate AS isDuplicate FROM customers WHERE canonical_id = ? ORDER BY since_date ASC')
      .all(c.canonical_id) as any[];
    const memberIds = members.map((m) => m.id);
    const policies = db
      .query(
        `SELECT p.*, (SELECT COUNT(*) FROM claims cl WHERE cl.policy_id = p.id) AS claimCount,
                (SELECT COUNT(*) FROM claims cl WHERE cl.policy_id = p.id AND cl.status != 'closed') AS openClaimCount
         FROM policies p
         WHERE p.customer_id IN (${memberIds.map(() => '?').join(',')})
         ORDER BY p.end_date IS NOT NULL ASC, p.start_date DESC`
      )
      .all(...memberIds) as any[];
    return {
      id: c.id,
      name: c.name,
      born: c.born,
      phone: c.phone,
      email: c.email,
      address: c.address,
      town: c.town,
      sinceDate: c.since_date,
      hasDuplicateRecords: members.length > 1,
      aliases: members,
      policies: policies.map((p) => ({
        id: p.id,
        customerId: p.customer_id,
        office: p.office,
        product: p.product,
        insured: p.insured,
        covers: p.covers.split(/\s+/).filter(Boolean),
        limitCents: p.limit_cents,
        deductibleCents: p.deductible_cents,
        premiumCents: p.premium_cents,
        startDate: p.start_date,
        endDate: p.end_date,
        endedBecause: p.ended_because,
        active: !p.end_date,
        claimCount: p.claimCount,
        openClaimCount: p.openClaimCount,
      })),
    };
  });
}

export function getCustomerDetail(db: Database, customerId: string, user: Person) {
  const row = db.query('SELECT * FROM customers WHERE id = ?').get(customerId) as any;
  if (!row) return null;
  const members = db
    .query('SELECT * FROM customers WHERE canonical_id = ? ORDER BY since_date ASC, id ASC')
    .all(row.canonical_id) as any[];
  const memberIds = members.map((m) => m.id);
  const policies = db
    .query(
      `SELECT * FROM policies WHERE customer_id IN (${memberIds.map(() => '?').join(',')}) ORDER BY end_date IS NOT NULL ASC, start_date DESC`
    )
    .all(...memberIds) as any[];
  const claims = db
    .query(
      `SELECT c.id, c.policy_id AS policyId, c.status, c.office, c.loss_code AS lossCode,
              c.loss_date AS lossDate, c.reported_date AS reportedDate, c.reserve_cents AS reserveCents,
              c.what_happened AS whatHappened, pe.name AS adjusterName,
              (SELECT COALESCE(SUM(py.amount_cents), 0) FROM payments py WHERE py.claim_id = c.id AND py.status = 'ISSUED') AS paidCents
       FROM claims c
       JOIN policies p ON p.id = c.policy_id
       LEFT JOIN people pe ON pe.id = c.adjuster_id
       WHERE p.customer_id IN (${memberIds.map(() => '?').join(',')})
       ORDER BY c.reported_date DESC, c.id DESC`
    )
    .all(...memberIds) as any[];

  return {
    primary: members[0],
    aliases: members,
    policies: policies.map((p) => ({
      id: p.id,
      customerId: p.customer_id,
      office: p.office,
      product: p.product,
      insured: p.insured,
      covers: p.covers.split(/\s+/).filter(Boolean),
      limitCents: p.limit_cents,
      deductibleCents: p.deductible_cents,
      premiumCents: p.premium_cents,
      startDate: p.start_date,
      endDate: p.end_date,
      endedBecause: p.ended_because,
      active: !p.end_date,
    })),
    claims: claims.map((cl) => ({
      ...cl,
      paidCents: user.role === 'INTAKE' ? null : cl.paidCents,
    })),
  };
}
