import fs from 'node:fs';
import path from 'node:path';
import { Database } from 'bun:sqlite';
import { initSchema, PORTAL_TODAY, SEED_EXPORT_DATE } from './schema';
import { formatPhone } from './domain';

/**
 * Full RFC-4180 CSV parser supporting quoted fields, escaped quotes (""),
 * and embedded newlines inside quoted values (e.g. multi-line notes).
 */
export function parseCsv(content: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let i = 0;
  const len = content.length;

  // Strip optional UTF-8 BOM
  if (len > 0 && content.charCodeAt(0) === 0xfeff) i = 1;

  while (i < len) {
    const ch = content[i];
    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < len && content[i + 1] === '"') {
          field += '"';
          i += 2;
        } else {
          inQuotes = false;
          i++;
        }
      } else {
        field += ch;
        i++;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
        i++;
      } else if (ch === ',') {
        row.push(field);
        field = '';
        i++;
      } else if (ch === '\r') {
        row.push(field);
        field = '';
        rows.push(row);
        row = [];
        if (i + 1 < len && content[i + 1] === '\n') i += 2;
        else i++;
      } else if (ch === '\n') {
        row.push(field);
        field = '';
        rows.push(row);
        row = [];
        i++;
      } else {
        field += ch;
        i++;
      }
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  if (rows.length === 0) return [];
  const header = rows[0];
  const result: Record<string, string>[] = [];
  for (let r = 1; r < rows.length; r++) {
    const line = rows[r];
    if (line.length === 1 && line[0] === '') continue;
    const obj: Record<string, string> = {};
    for (let c = 0; c < header.length; c++) {
      obj[header[c]] = line[c] ?? '';
    }
    result.push(obj);
  }
  return result;
}

function normalizeDate(raw: string): { iso: string | null; wasSlash: boolean } {
  const s = raw.trim();
  if (!s) return { iso: null, wasSlash: false };
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return { iso: s, wasSlash: false };
  }
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
  if (m) {
    const [, mm, dd, yyyy] = m;
    return { iso: `${yyyy}-${mm}-${dd}`, wasSlash: true };
  }
  throw new Error(`Unrecognized date format: "${raw}"`);
}

function parseMoneyToCents(raw: string, unit: string): number | null {
  const s = raw.trim();
  if (!s) return null;
  if (unit === 'CENTS') {
    if (!/^-?\d+$/.test(s)) throw new Error(`Invalid CENTS value: "${raw}"`);
    return parseInt(s, 10);
  }
  if (unit === 'USD') {
    const m = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(s);
    if (!m) throw new Error(`Invalid USD value: "${raw}"`);
    const sign = m[1] === '-' ? -1 : 1;
    const dollars = parseInt(m[2], 10);
    const centsPart = m[3] ? parseInt(m[3].padEnd(2, '0'), 10) : 0;
    return sign * (dollars * 100 + centsPart);
  }
  throw new Error(`Unknown monetary unit: "${unit}"`);
}

function findSeedDir(): string {
  const candidates = [
    path.resolve(process.cwd(), 'seed'),
    path.resolve(import.meta.dir, '..', 'seed'),
    path.resolve(process.cwd()),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'claims.csv')) && fs.existsSync(path.join(dir, 'people.json'))) {
      return dir;
    }
  }
  throw new Error('Could not locate seed/ directory containing claims.csv and people.json');
}

export function importSeedIntoDb(outputPath: string): void {
  const seedDir = findSeedDir();
  if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
  for (const suffix of ['-wal', '-shm']) {
    if (fs.existsSync(outputPath + suffix)) fs.unlinkSync(outputPath + suffix);
  }
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });

  const db = new Database(outputPath);
  initSchema(db);

  const people = JSON.parse(fs.readFileSync(path.join(seedDir, 'people.json'), 'utf8')) as Array<{
    login: string;
    name: string;
    role: string;
    team: string | null;
    pays_up_to_usd: number | null;
    started: string;
    left: string | null;
  }>;
  const codes = JSON.parse(fs.readFileSync(path.join(seedDir, 'codes.json'), 'utf8')) as Record<
    string,
    Record<string, string>
  >;

  const customersCsv = parseCsv(fs.readFileSync(path.join(seedDir, 'customers.csv'), 'utf8'));
  const policiesCsv = parseCsv(fs.readFileSync(path.join(seedDir, 'policies.csv'), 'utf8'));
  const claimsCsv = parseCsv(fs.readFileSync(path.join(seedDir, 'claims.csv'), 'utf8'));
  const paymentsCsv = parseCsv(fs.readFileSync(path.join(seedDir, 'payments.csv'), 'utf8'));
  const notesCsv = parseCsv(fs.readFileSync(path.join(seedDir, 'notes.csv'), 'utf8'));

  // Detect duplicate customers (exact same phone digits + birth year)
  const phoneGroups = new Map<string, typeof customersCsv>();
  for (const c of customersCsv) {
    const digits = c.phone.replace(/\D/g, '');
    const key = `${digits}|${c.born.trim()}`;
    const arr = phoneGroups.get(key) ?? [];
    arr.push(c);
    phoneGroups.set(key, arr);
  }

  const canonicalByCustomer = new Map<string, string>();
  let duplicateCustomerCount = 0;
  let normalizedPhoneCount = 0;
  for (const group of phoneGroups.values()) {
    // Earliest since_date (then lowest customer ID) is the canonical original customer record
    group.sort((a, b) => a.since.localeCompare(b.since) || a.customer.localeCompare(b.customer));
    const primary = group[0];
    for (let i = 0; i < group.length; i++) {
      canonicalByCustomer.set(group[i].customer, primary.customer);
      if (i > 0) duplicateCustomerCount++;
    }
  }

  // Track last activity date per claim: max(reported, notes, payments)
  const claimIdSet = new Set(claimsCsv.map((c) => c.claim.trim()));
  const lastActivityByClaim = new Map<string, string>();
  const bumpActivity = (claimId: string, isoDate: string | null) => {
    if (!isoDate) return;
    const prev = lastActivityByClaim.get(claimId);
    if (!prev || isoDate > prev) lastActivityByClaim.set(claimId, isoDate);
  };

  // Pre-scan claims, notes, payments for last_activity_date
  for (const c of claimsCsv) {
    const rep = normalizeDate(c.reported).iso!;
    bumpActivity(c.claim.trim(), rep);
  }
  for (const n of notesCsv) {
    const dt = n.written.trim().slice(0, 10);
    if (claimIdSet.has(n.claim.trim())) {
      bumpActivity(n.claim.trim(), dt);
    }
  }
  for (const p of paymentsCsv) {
    const cid = p.claim.trim();
    if (claimIdSet.has(cid)) {
      const pd = normalizeDate(p.date).iso!;
      bumpActivity(cid, pd);
    }
  }

  let harborSlashPolicies = 0;
  let harborSlashClaims = 0;
  let harborSlashPayments = 0;
  let usdClaims = 0;
  let centsClaims = 0;
  let usdPayments = 0;
  let centsPayments = 0;
  let orphanPaymentsCount = 0;

  const tx = db.transaction(() => {
    const insertPerson = db.prepare(`
      INSERT INTO people (id, name, role, team, pays_up_to_cents, started_date, left_date)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    for (const p of people) {
      insertPerson.run(
        p.login,
        p.name,
        p.role,
        p.team,
        p.pays_up_to_usd !== null ? p.pays_up_to_usd * 100 : null,
        p.started,
        p.left
      );
    }

    const insertCode = db.prepare(`INSERT INTO codes (category, code, label) VALUES (?, ?, ?)`);
    for (const [category, map] of Object.entries(codes)) {
      for (const [code, label] of Object.entries(map)) {
        insertCode.run(category, code, label);
      }
    }

    const insertCustomer = db.prepare(`
      INSERT INTO customers (id, name, born, phone, phone_digits, email, address, town, since_date, canonical_id, is_duplicate, raw_phone, raw_name)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const c of customersCsv) {
      const digits = c.phone.replace(/\D/g, '');
      const formattedPhone = formatPhone(digits);
      if (formattedPhone !== c.phone.trim()) normalizedPhoneCount++;
      const canonicalId = canonicalByCustomer.get(c.customer) ?? c.customer;
      const isDup = canonicalId !== c.customer ? 1 : 0;
      insertCustomer.run(
        c.customer.trim(),
        c.name.trim(),
        parseInt(c.born.trim(), 10),
        formattedPhone,
        digits,
        c.email.trim() || null,
        c.address.trim(),
        c.town.trim(),
        normalizeDate(c.since).iso!,
        canonicalId,
        isDup,
        c.phone.trim(),
        c.name.trim()
      );
    }

    const insertPolicy = db.prepare(`
      INSERT INTO policies (id, customer_id, office, product, insured, covers, limit_cents, deductible_cents, premium_cents, start_date, end_date, ended_because, legacy_date_format, last4)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const p of policiesCsv) {
      const st = normalizeDate(p.start);
      const en = normalizeDate(p.end);
      const wasSlash = st.wasSlash || en.wasSlash;
      if (wasSlash) harborSlashPolicies++;
      const id = p.policy.trim();
      insertPolicy.run(
        id,
        p.customer.trim(),
        p.office.trim(),
        p.product.trim(),
        p.insured.trim(),
        p.covers.trim(),
        parseInt(p.limit_usd.trim(), 10) * 100,
        parseInt(p.deductible_usd.trim(), 10) * 100,
        parseInt(p.premium_usd.trim(), 10) * 100,
        st.iso!,
        en.iso,
        p.ended_because.trim() || null,
        wasSlash ? 1 : 0,
        id.slice(-4)
      );
    }

    const insertClaim = db.prepare(`
      INSERT INTO claims (id, policy_id, office, status, adjuster_id, loss_code, loss_date, reported_date, closed_date, place, what_happened, estimate_cents, reserve_cents, version, last_activity_date, legacy_unit, legacy_date_format, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)
    `);
    for (const c of claimsCsv) {
      const id = c.claim.trim();
      const unit = c.unit.trim();
      if (unit === 'USD') usdClaims++;
      else centsClaims++;
      const ld = normalizeDate(c.loss_date);
      const rep = normalizeDate(c.reported);
      const cls = normalizeDate(c.closed);
      const wasSlash = ld.wasSlash || rep.wasSlash || cls.wasSlash;
      if (wasSlash) harborSlashClaims++;
      const estCents = parseMoneyToCents(c.estimate, unit);
      const resCents = parseMoneyToCents(c.reserve, unit) ?? 0;
      insertClaim.run(
        id,
        c.policy.trim(),
        c.office.trim(),
        c.status.trim().toLowerCase(),
        c.adjuster.trim() || null,
        c.loss.trim(),
        ld.iso!,
        rep.iso!,
        cls.iso,
        c.place.trim(),
        c.what_happened.trim(),
        estCents,
        resCents,
        lastActivityByClaim.get(id) ?? rep.iso!,
        unit,
        wasSlash ? 1 : 0,
        `${rep.iso!}T09:00:00.000Z`
      );
    }

    const insertPayment = db.prepare(`
      INSERT INTO payments (id, claim_id, payment_date, payee, amount_cents, status, entered_by, signed_by, idempotency_key, legacy_unit, legacy_date_format, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?)
    `);
    const insertOrphanPayment = db.prepare(`
      INSERT INTO orphan_payments (id, claim_ref, payment_date, payee, amount_cents, status, entered_by, signed_by, legacy_unit, legacy_date_format, reason)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const p of paymentsCsv) {
      const id = p.payment.trim();
      const cid = p.claim.trim();
      const unit = p.unit.trim();
      if (unit === 'USD') usdPayments++;
      else centsPayments++;
      const dt = normalizeDate(p.date);
      if (dt.wasSlash) harborSlashPayments++;
      const amtCents = parseMoneyToCents(p.amount, unit)!;
      if (!claimIdSet.has(cid)) {
        orphanPaymentsCount++;
        insertOrphanPayment.run(
          id,
          cid,
          dt.iso!,
          p.payee.trim(),
          amtCents,
          p.status.trim(),
          p.entered_by.trim(),
          p.signed_by.trim() || null,
          unit,
          dt.wasSlash ? 1 : 0,
          `Referenced claim ${cid} does not exist in claims.csv (missing sequence number between 23-0061 and 23-0063). Quarantined to preserve financial ledger without breaking referential integrity.`
        );
      } else {
        insertPayment.run(
          id,
          cid,
          dt.iso!,
          p.payee.trim(),
          amtCents,
          p.status.trim(),
          p.entered_by.trim(),
          p.signed_by.trim() || null,
          unit,
          dt.wasSlash ? 1 : 0,
          `${dt.iso!}T12:00:00.000Z`
        );
      }
    }

    const insertNote = db.prepare(`
      INSERT INTO notes (claim_id, written_at, author_id, body)
      VALUES (?, ?, ?, ?)
    `);
    for (const n of notesCsv) {
      const cid = n.claim.trim();
      if (!claimIdSet.has(cid)) continue;
      insertNote.run(cid, n.written.trim(), n.by.trim(), n.note);
    }

    // Seed thoughtful default saved filters per role so people immediately see saved filters in action
    const insertFilter = db.prepare(`
      INSERT INTO saved_filters (user_id, name, filters_json, created_at)
      VALUES (?, ?, ?, ?)
    `);
    for (const p of people) {
      if (p.left) continue;
      if (p.role === 'ADJUSTER') {
        insertFilter.run(p.login, 'My Overdue (>30d)', JSON.stringify({ scope: 'mine', overdue: true, status: 'new,open,decided' }), `${PORTAL_TODAY}T08:00:00.000Z`);
        insertFilter.run(p.login, 'Ready to Pay (Decided)', JSON.stringify({ scope: 'mine', status: 'decided' }), `${PORTAL_TODAY}T08:00:00.000Z`);
        insertFilter.run(p.login, 'July 18 Storm Claims', JSON.stringify({ scope: 'mine', status: 'new,open,decided', q: '2026-07-18' }), `${PORTAL_TODAY}T08:00:00.000Z`);
      } else if (p.role === 'SUPERVISOR') {
        insertFilter.run(p.login, 'Team Overdue (>30d)', JSON.stringify({ scope: 'team', overdue: true, status: 'new,open,decided' }), `${PORTAL_TODAY}T08:00:00.000Z`);
        insertFilter.run(p.login, 'Waiting Second Signature', JSON.stringify({ scope: 'team', hasWaitingPayment: true }), `${PORTAL_TODAY}T08:00:00.000Z`);
        insertFilter.run(p.login, 'Unassigned New Claims', JSON.stringify({ scope: 'unassigned', office: p.team }), `${PORTAL_TODAY}T08:00:00.000Z`);
        if (p.team === 'North Shore') {
          insertFilter.run(p.login, "Walt Fenner's Open Claims", JSON.stringify({ scope: 'departed', status: 'new,open,decided' }), `${PORTAL_TODAY}T08:00:00.000Z`);
        }
      } else if (p.role === 'INTAKE') {
        insertFilter.run(p.login, 'Unassigned Queue', JSON.stringify({ scope: 'unassigned', status: 'new' }), `${PORTAL_TODAY}T08:00:00.000Z`);
        insertFilter.run(p.login, 'Coverage Warnings', JSON.stringify({ covered: 'false', status: 'new,open,decided' }), `${PORTAL_TODAY}T08:00:00.000Z`);
      } else if (p.role === 'AUDITOR') {
        insertFilter.run(p.login, 'Not Covered (All)', JSON.stringify({ covered: 'false' }), `${PORTAL_TODAY}T08:00:00.000Z`);
        insertFilter.run(p.login, 'Waiting Second Signature', JSON.stringify({ hasWaitingPayment: true }), `${PORTAL_TODAY}T08:00:00.000Z`);
        insertFilter.run(p.login, 'All Overdue (>30d)', JSON.stringify({ overdue: true, status: 'new,open,decided' }), `${PORTAL_TODAY}T08:00:00.000Z`);
      }
    }

    const insertMeta = db.prepare(`INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)`);
    insertMeta.run('portal_today', PORTAL_TODAY);
    insertMeta.run('seed_export_date', SEED_EXPORT_DATE);
    insertMeta.run(
      'migration_stats',
      JSON.stringify({
        customers: customersCsv.length,
        policies: policiesCsv.length,
        claims: claimsCsv.length,
        payments: paymentsCsv.length - orphanPaymentsCount,
        orphanPayments: orphanPaymentsCount,
        notes: notesCsv.length,
        duplicateCustomers: duplicateCustomerCount,
        normalizedPhones: normalizedPhoneCount,
        harborSlashPolicies,
        harborSlashClaims,
        harborSlashPayments,
        usdClaims,
        centsClaims,
        usdPayments,
        centsPayments,
      })
    );
  });

  tx();
  // Switch back to DELETE journal mode before closing template so copying/deserializing single file is atomic & self-contained
  db.run('PRAGMA wal_checkpoint(TRUNCATE);');
  db.run('PRAGMA journal_mode = DELETE;');
  db.close();

  console.log(
    `[import-seed] Imported into ${outputPath}: ${customersCsv.length} customers (${duplicateCustomerCount} linked duplicates), ${policiesCsv.length} policies (${harborSlashPolicies} slash dates normalized), ${claimsCsv.length} claims (${usdClaims} USD + ${centsClaims} CENTS), ${paymentsCsv.length - orphanPaymentsCount} payments + ${orphanPaymentsCount} quarantined orphan, ${notesCsv.length} notes.`
  );
}

if (import.meta.main) {
  let out = path.resolve(process.cwd(), 'data', 'harbor_pine.db');
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--output' && args[i + 1]) {
      out = path.resolve(process.cwd(), args[i + 1]);
      i++;
    }
  }
  importSeedIntoDb(out);
}
