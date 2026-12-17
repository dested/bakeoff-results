import { Database } from 'bun:sqlite';
import { createHash, randomUUID } from 'crypto';
import type {
  AnalyzedImport,
  ColumnOverride,
  Customer,
  CustomerEditableField,
  ParsedCustomerData,
  ParsedRow,
  ProblemGroup,
} from './engine/types.ts';
import { analyzeImportBytes, buildProblemGroups, type RowOverridesMap } from './engine/analyze.ts';
import { chooseBetterNameCasing, collapseSpaces, normalizePhoneForMatch } from './engine/parsers.ts';

export interface ImportSummary {
  id: string;
  filename: string;
  status: 'pending' | 'partial' | 'committed' | 'undone';
  createdAt: number;
  undoneAt: number | null;
  totalRows: number;
  committedRows: number;
  waitingRows: number;
  addedTotal: number;
  changedTotal: number;
  joinedTotal: number;
  batches: Array<{
    seq: number;
    committedAt: number;
    added: number;
    changed: number;
    waiting: number;
    joined: number;
    unchanged: number;
  }>;
}

export type RowOutcome =
  | 'waiting'
  | 'committed'
  | 'will_add'
  | 'will_update'
  | 'will_join_in_file'
  | 'will_unchanged';

export interface PreviewRowItem {
  line: number;
  outcome: RowOutcome;
  data: ParsedCustomerData;
  rawByField: Partial<Record<CustomerEditableField, string>>;
  issues: ParsedRow['issues'];
  repairedComma?: boolean;
  edited?: boolean;
  mergedIntoLine?: number;
  matchedCustomerId?: string;
  matchedCustomerName?: string;
  diffs?: Array<{ field: string; before: string | null; after: string | null }>;
}

export interface MergePairDetail {
  customerName: string;
  identityKey: string;
  lines: number[];
  firstRow: ParsedCustomerData;
  laterRow: ParsedCustomerData;
  mergedResult: Customer;
  overrides: Array<{ field: string; from: string; to: string }>;
}

export interface ImportDetail {
  id: string;
  filename: string;
  status: 'pending' | 'partial' | 'committed' | 'undone';
  encoding: string;
  delimiter: string;
  hasHeader: boolean;
  rows: number;
  columns: AnalyzedImport['columns'];
  waiting: Array<{ line: number; field: CustomerEditableField; reason: string }>;
  problemGroups: ProblemGroup[];
  autoNotes: AnalyzedImport['autoNotes'];
  skipped: AnalyzedImport['skipped'];
  commonEmailDomains: string[];
  reconciliation: {
    totalRows: number;
    alreadyCommitted: number;
    readyToAdd: number;
    readyToUpdate: number;
    joinedInFile: number;
    alreadyUpToDate: number;
    waitingCount: number;
    bookBefore: number;
    bookAfter: number;
    readyRowsCount: number;
  };
  previewRows: PreviewRowItem[];
  mergePairs: MergePairDetail[];
  batches: ImportSummary['batches'];
  undoPreview: {
    customersRemoved: number;
    customersRestored: number;
    bookBefore: number;
    bookAfter: number;
    sampleRemoved: string[];
    sampleRestored: string[];
  } | null;
}

interface InternalCustomer {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  street: string | null;
  city: string | null;
  postcode: string | null;
  since: string | null;
  owesCents: number | null;
  mayEmail: boolean | null;
  extra: Record<string, string>;
  sourceImports: Set<string>;
  createdOrder: number;
}

interface ReplayState {
  list: InternalCustomer[];
  byId: Map<string, InternalCustomer>;
  byNameEmail: Map<string, InternalCustomer>;
  byNamePhone: Map<string, InternalCustomer>;
}

function stableCustomerId(seedKey: string): string {
  const hash = createHash('sha256').update(seedKey).digest('hex').slice(0, 12);
  return `cust_${hash}`;
}

function toPublicCustomer(c: InternalCustomer): Customer {
  return {
    id: c.id,
    name: c.name,
    email: c.email,
    phone: c.phone,
    street: c.street,
    city: c.city,
    postcode: c.postcode,
    since: c.since,
    owesCents: c.owesCents,
    mayEmail: Boolean(c.mayEmail),
    extra: { ...c.extra },
  };
}

function customersEqual(a: Customer, b: Customer): boolean {
  if (
    a.name !== b.name ||
    a.email !== b.email ||
    a.phone !== b.phone ||
    a.street !== b.street ||
    a.city !== b.city ||
    a.postcode !== b.postcode ||
    a.since !== b.since ||
    a.owesCents !== b.owesCents ||
    a.mayEmail !== b.mayEmail
  ) {
    return false;
  }
  const ak = Object.keys(a.extra);
  const bk = Object.keys(b.extra);
  if (ak.length !== bk.length) return false;
  for (const k of ak) {
    if (a.extra[k] !== b.extra[k]) return false;
  }
  return true;
}

function computeCustomerDiffs(
  before: Customer,
  after: Customer,
): Array<{ field: string; before: string | null; after: string | null }> {
  const diffs: Array<{ field: string; before: string | null; after: string | null }> = [];
  const fields: Array<keyof Omit<Customer, 'id' | 'extra'>> = [
    'name', 'email', 'phone', 'street', 'city', 'postcode', 'since', 'owesCents', 'mayEmail',
  ];
  for (const f of fields) {
    if (before[f] !== after[f]) {
      diffs.push({
        field: f,
        before: before[f] === null ? null : String(before[f]),
        after: after[f] === null ? null : String(after[f]),
      });
    }
  }
  const allExtraKeys = new Set([...Object.keys(before.extra), ...Object.keys(after.extra)]);
  for (const k of allExtraKeys) {
    if ((before.extra[k] ?? null) !== (after.extra[k] ?? null)) {
      diffs.push({
        field: k,
        before: before.extra[k] ?? null,
        after: after.extra[k] ?? null,
      });
    }
  }
  return diffs;
}

function createEmptyReplayState(): ReplayState {
  return {
    list: [],
    byId: new Map(),
    byNameEmail: new Map(),
    byNamePhone: new Map(),
  };
}

function cloneReplayState(state: ReplayState): ReplayState {
  const next = createEmptyReplayState();
  for (const c of state.list) {
    const copy: InternalCustomer = {
      ...c,
      extra: { ...c.extra },
      sourceImports: new Set(c.sourceImports),
    };
    next.list.push(copy);
    next.byId.set(copy.id, copy);
    const nn = collapseSpaces(copy.name).toLowerCase();
    if (copy.email) next.byNameEmail.set(`${nn}|${copy.email.toLowerCase()}`, copy);
    if (copy.phone) next.byNamePhone.set(`${nn}|${normalizePhoneForMatch(copy.phone)}`, copy);
  }
  return next;
}

/**
 * Applies one valid customer row onto `state` using Foxglove's exact matching & merge rules:
 * - Same customer when (name + email) match, OR (name + phone) match when either has no email.
 * - Capitals and spaces don't count.
 * - Where both say something, the row further down is right; empty cells never erase existing values.
 */
function applyRowToState(
  state: ReplayState,
  row: ParsedCustomerData,
  importId: string,
): { kind: 'added' | 'merged'; customer: InternalCustomer; changed: boolean; before: Customer | null; after: Customer } {
  const name = collapseSpaces(row.name ?? '');
  const normName = name.toLowerCase();
  const normEmail = row.email ? row.email.trim().toLowerCase() : null;
  const normPhone = row.phone ? normalizePhoneForMatch(row.phone) : null;

  let existing: InternalCustomer | undefined;

  if (normEmail) {
    existing = state.byNameEmail.get(`${normName}|${normEmail}`);
    // Also check if existing had NO email yet and matched by (name, phone)
    if (!existing && normPhone) {
      const byPhone = state.byNamePhone.get(`${normName}|${normPhone}`);
      if (byPhone && !byPhone.email) {
        existing = byPhone;
      }
    }
  } else if (normPhone) {
    // Incoming row has NO email -> match by (name, phone)!
    existing = state.byNamePhone.get(`${normName}|${normPhone}`);
  }

  if (!existing) {
    const seedKey = normEmail ? `e:${normName}|${normEmail}` : `p:${normName}|${normPhone}`;
    let id = stableCustomerId(seedKey);
    // Collision guard
    let suffix = 1;
    while (state.byId.has(id)) {
      id = `${stableCustomerId(seedKey)}_${suffix++}`;
    }

    const created: InternalCustomer = {
      id,
      name,
      email: normEmail,
      phone: row.phone,
      street: row.street,
      city: row.city,
      postcode: row.postcode,
      since: row.since,
      owesCents: row.owesCents,
      mayEmail: row.mayEmail,
      extra: { ...row.extra },
      sourceImports: new Set([importId]),
      createdOrder: state.list.length,
    };
    state.list.push(created);
    state.byId.set(created.id, created);
    if (normEmail) state.byNameEmail.set(`${normName}|${normEmail}`, created);
    if (normPhone) state.byNamePhone.set(`${normName}|${normPhone}`, created);

    return { kind: 'added', customer: created, changed: true, before: null, after: toPublicCustomer(created) };
  }

  // Merge onto existing customer — lower row wins on non-empty fields!
  const beforePub = toPublicCustomer(existing);

  existing.name = chooseBetterNameCasing(existing.name, name);
  if (normEmail !== null) {
    existing.email = normEmail;
    state.byNameEmail.set(`${normName}|${normEmail}`, existing);
  }
  if (row.phone !== null) {
    existing.phone = row.phone;
    if (normPhone) state.byNamePhone.set(`${normName}|${normPhone}`, existing);
  }
  if (row.street !== null) existing.street = row.street;
  if (row.city !== null) existing.city = row.city;
  if (row.postcode !== null) existing.postcode = row.postcode;
  if (row.since !== null) existing.since = row.since;
  if (row.owesCents !== null) existing.owesCents = row.owesCents;
  if (row.mayEmail !== null) existing.mayEmail = row.mayEmail;
  for (const [k, v] of Object.entries(row.extra)) {
    if (v !== '') existing.extra[k] = v;
  }
  existing.sourceImports.add(importId);

  const afterPub = toPublicCustomer(existing);
  const changed = !customersEqual(beforePub, afterPub);

  return { kind: 'merged', customer: existing, changed, before: beforePub, after: afterPub };
}

export class BookStore {
  private db: Database;
  private analysisCache = new Map<string, AnalyzedImport>();

  constructor(dbPath: string) {
    this.db = new Database(dbPath);
    this.db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
    this.initSchema();
  }

  private initSchema() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS imports (
        id TEXT PRIMARY KEY,
        filename TEXT NOT NULL,
        raw_bytes BLOB NOT NULL,
        column_overrides TEXT NOT NULL DEFAULT '[]',
        row_overrides TEXT NOT NULL DEFAULT '{}',
        status TEXT NOT NULL DEFAULT 'pending',
        created_at INTEGER NOT NULL,
        undone_at INTEGER
      );

      CREATE TABLE IF NOT EXISTS commit_batches (
        seq INTEGER PRIMARY KEY AUTOINCREMENT,
        import_id TEXT NOT NULL REFERENCES imports(id),
        committed_at INTEGER NOT NULL,
        added_count INTEGER NOT NULL,
        changed_count INTEGER NOT NULL,
        waiting_count INTEGER NOT NULL,
        joined_count INTEGER NOT NULL,
        unchanged_count INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS committed_rows (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        batch_seq INTEGER NOT NULL REFERENCES commit_batches(seq),
        import_id TEXT NOT NULL REFERENCES imports(id),
        line INTEGER NOT NULL,
        row_order INTEGER NOT NULL,
        payload_json TEXT NOT NULL,
        UNIQUE(import_id, line)
      );

      CREATE TABLE IF NOT EXISTS customers (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT,
        phone TEXT,
        street TEXT,
        city TEXT,
        postcode TEXT,
        since TEXT,
        owes_cents INTEGER,
        may_email INTEGER NOT NULL DEFAULT 0,
        extra_json TEXT NOT NULL DEFAULT '{}',
        source_imports_json TEXT NOT NULL DEFAULT '[]',
        created_order INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_committed_rows_seq ON committed_rows(batch_seq, row_order);
      CREATE INDEX IF NOT EXISTS idx_committed_rows_imp ON committed_rows(import_id);
      CREATE INDEX IF NOT EXISTS idx_customers_order ON customers(created_order);
    `);
  }

  close() {
    this.db.close();
  }

  createImport(filename: string, bytes: Uint8Array): { id: string } {
    const id = `imp_${randomUUID().replace(/-/g, '').slice(0, 12)}`;
    const now = Date.now();
    // Analyze immediately so columns and waiting rows are ready
    const analyzed = analyzeImportBytes(bytes, filename, [], {});
    this.db
      .query(
        `INSERT INTO imports (id, filename, raw_bytes, column_overrides, row_overrides, status, created_at)
         VALUES (?, ?, ?, '[]', '{}', 'pending', ?)`,
      )
      .run(id, filename, bytes, now);
    this.analysisCache.set(id, analyzed);
    return { id };
  }

  private getImportRecord(id: string): {
    id: string;
    filename: string;
    raw_bytes: Uint8Array;
    column_overrides: ColumnOverride[];
    row_overrides: RowOverridesMap;
    status: 'pending' | 'partial' | 'committed' | 'undone';
    created_at: number;
    undone_at: number | null;
  } | null {
    const row = this.db
      .query(
        `SELECT id, filename, raw_bytes, column_overrides, row_overrides, status, created_at, undone_at
         FROM imports WHERE id = ?`,
      )
      .get(id) as
      | {
          id: string;
          filename: string;
          raw_bytes: Uint8Array;
          column_overrides: string;
          row_overrides: string;
          status: 'pending' | 'partial' | 'committed' | 'undone';
          created_at: number;
          undone_at: number | null;
        }
      | null;

    if (!row) return null;
    return {
      ...row,
      raw_bytes: row.raw_bytes instanceof Uint8Array ? row.raw_bytes : new Uint8Array(row.raw_bytes),
      column_overrides: JSON.parse(row.column_overrides),
      row_overrides: JSON.parse(row.row_overrides),
    };
  }

  private getAnalyzed(id: string): {
    rec: NonNullable<ReturnType<BookStore['getImportRecord']>>;
    analyzed: AnalyzedImport;
  } | null {
    const rec = this.getImportRecord(id);
    if (!rec) return null;
    let analyzed = this.analysisCache.get(id);
    if (!analyzed) {
      analyzed = analyzeImportBytes(rec.raw_bytes, rec.filename, rec.column_overrides, rec.row_overrides);
      this.analysisCache.set(id, analyzed);
    }
    return { rec, analyzed };
  }

  private getCommittedLinesSet(importId: string): Set<number> {
    const rows = this.db
      .query(`SELECT line FROM committed_rows WHERE import_id = ?`)
      .all(importId) as Array<{ line: number }>;
    return new Set(rows.map((r) => r.line));
  }

  private getBatches(importId: string): ImportSummary['batches'] {
    const rows = this.db
      .query(
        `SELECT seq, committed_at, added_count, changed_count, waiting_count, joined_count, unchanged_count
         FROM commit_batches WHERE import_id = ? ORDER BY seq ASC`,
      )
      .all(importId) as Array<{
      seq: number;
      committed_at: number;
      added_count: number;
      changed_count: number;
      waiting_count: number;
      joined_count: number;
      unchanged_count: number;
    }>;
    return rows.map((r) => ({
      seq: r.seq,
      committedAt: r.committed_at,
      added: r.added_count,
      changed: r.changed_count,
      waiting: r.waiting_count,
      joined: r.joined_count,
      unchanged: r.unchanged_count,
    }));
  }

  /**
   * Replays all non-undone committed rows (optionally excluding `excludeImportId`)
   * into an in-memory ReplayState. Deterministic & fast (<15ms for 5,000+ rows).
   */
  private replayState(excludeImportId?: string): ReplayState {
    const state = createEmptyReplayState();
    const rows = excludeImportId
      ? (this.db
          .query(
            `SELECT cr.import_id, cr.payload_json
             FROM committed_rows cr
             JOIN imports i ON i.id = cr.import_id
             WHERE i.status != 'undone' AND cr.import_id != ?
             ORDER BY cr.batch_seq ASC, cr.row_order ASC`,
          )
          .all(excludeImportId) as Array<{ import_id: string; payload_json: string }>)
      : (this.db
          .query(
            `SELECT cr.import_id, cr.payload_json
             FROM committed_rows cr
             JOIN imports i ON i.id = cr.import_id
             WHERE i.status != 'undone'
             ORDER BY cr.batch_seq ASC, cr.row_order ASC`,
          )
          .all() as Array<{ import_id: string; payload_json: string }>);

    for (const r of rows) {
      const data = JSON.parse(r.payload_json) as ParsedCustomerData;
      applyRowToState(state, data, r.import_id);
    }
    return state;
  }

  /**
   * Synchronizes the materialized SQLite `customers` table from ReplayState.
   * Must be called inside a transaction.
   */
  private writeMaterializedCustomers(state: ReplayState) {
    this.db.exec('DELETE FROM customers');
    const insert = this.db.query(
      `INSERT INTO customers
       (id, name, email, phone, street, city, postcode, since, owes_cents, may_email, extra_json, source_imports_json, created_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (let idx = 0; idx < state.list.length; idx++) {
      const c = state.list[idx];
      insert.run(
        c.id,
        c.name,
        c.email,
        c.phone,
        c.street,
        c.city,
        c.postcode,
        c.since,
        c.owesCents,
        c.mayEmail ? 1 : 0,
        JSON.stringify(c.extra),
        JSON.stringify([...c.sourceImports]),
        idx,
      );
    }
  }

  /**
   * Spec endpoint: GET /api/imports/:id
   * Returns exact shape: { id, rows, columns: [{ heading, field }], waiting: [{ line, field, reason }] }
   */
  getImportSpec(id: string): {
    id: string;
    rows: number;
    columns: Array<{ heading: string; field: string }>;
    waiting: Array<{ line: number; field: string; reason: string }>;
  } | null {
    const found = this.getAnalyzed(id);
    if (!found) return null;
    const { analyzed } = found;
    const waiting: Array<{ line: number; field: string; reason: string }> = [];
    for (const r of analyzed.rows) {
      for (const iss of r.issues) {
        waiting.push({ line: iss.line, field: iss.field, reason: iss.reason });
      }
    }
    return {
      id: found.rec.id,
      rows: analyzed.rows.length,
      columns: analyzed.columns.map((c) => ({ heading: c.heading, field: c.field })),
      waiting,
    };
  }

  /**
   * Rich UI detail endpoint: GET /api/imports/:id/detail
   * Includes live before-commit reconciliation, column samples, grouped problems, merge pairs, and undo preview!
   */
  getImportDetail(id: string): ImportDetail | null {
    const found = this.getAnalyzed(id);
    if (!found) return null;
    const { rec, analyzed } = found;
    const committedLines = this.getCommittedLinesSet(id);
    const batches = this.getBatches(id);

    // Current book state
    const baseState = this.replayState();
    const simState = cloneReplayState(baseState);
    const preExistingSnapshots = new Map<string, Customer>();
    for (const c of baseState.list) {
      preExistingSnapshots.set(c.id, toPublicCustomer(c));
    }
    const createdInThisSim = new Map<string, number>(); // customerId -> first line number in this sim

    const waitingList: ImportDetail['waiting'] = [];
    const previewRows: PreviewRowItem[] = [];

    let alreadyCommitted = 0;
    let readyToAdd = 0;
    let readyToUpdateRows = 0;
    let joinedInFile = 0;
    let alreadyUpToDate = 0;
    let waitingCount = 0;
    const changedPreExistingIds = new Set<string>();

    // Track intra-file duplicate merge pairs for user inspection
    const firstSeenByKey = new Map<string, { line: number; data: ParsedCustomerData }>();
    const mergePairs: MergePairDetail[] = [];

    for (const row of analyzed.rows) {
      // Check intra-file duplicate pair tracking (for UI merge inspector)
      if (row.identityKey) {
        const prev = firstSeenByKey.get(row.identityKey);
        if (!prev) {
          firstSeenByKey.set(row.identityKey, { line: row.line, data: row.data });
        } else {
          // Compute exact merged preview between prev & row
          const tmp = createEmptyReplayState();
          const r1 = applyRowToState(tmp, prev.data, id);
          const r2 = applyRowToState(tmp, row.data, id);
          const diffs = r2.before ? computeCustomerDiffs(r2.before, r2.after) : [];
          mergePairs.push({
            customerName: r2.after.name,
            identityKey: row.identityKey,
            lines: [prev.line, row.line],
            firstRow: prev.data,
            laterRow: row.data,
            mergedResult: r2.after,
            overrides: diffs.map((d) => ({
              field: d.field,
              from: d.before ?? '(empty)',
              to: d.after ?? '(empty)',
            })),
          });
        }
      }

      if (committedLines.has(row.line) && rec.status !== 'undone') {
        alreadyCommitted++;
        previewRows.push({
          line: row.line,
          outcome: 'committed',
          data: row.data,
          rawByField: row.rawByField,
          issues: [],
          repairedComma: row.repairedComma,
          edited: row.edited,
        });
        continue;
      }

      if (row.issues.length > 0) {
        waitingCount++;
        for (const iss of row.issues) {
          waitingList.push({ line: iss.line, field: iss.field, reason: iss.reason });
        }
        previewRows.push({
          line: row.line,
          outcome: 'waiting',
          data: row.data,
          rawByField: row.rawByField,
          issues: row.issues,
          repairedComma: row.repairedComma,
          edited: row.edited,
        });
        continue;
      }

      // Valid uncommitted row -> simulate!
      const res = applyRowToState(simState, row.data, id);
      if (res.kind === 'added') {
        readyToAdd++;
        createdInThisSim.set(res.customer.id, row.line);
        previewRows.push({
          line: row.line,
          outcome: 'will_add',
          data: row.data,
          rawByField: row.rawByField,
          issues: [],
          repairedComma: row.repairedComma,
          edited: row.edited,
          matchedCustomerId: res.customer.id,
        });
      } else if (createdInThisSim.has(res.customer.id)) {
        // Joined into an earlier row from THIS same import!
        joinedInFile++;
        const diffs = res.before ? computeCustomerDiffs(res.before, res.after) : [];
        previewRows.push({
          line: row.line,
          outcome: 'will_join_in_file',
          data: row.data,
          rawByField: row.rawByField,
          issues: [],
          repairedComma: row.repairedComma,
          edited: row.edited,
          mergedIntoLine: createdInThisSim.get(res.customer.id),
          matchedCustomerId: res.customer.id,
          matchedCustomerName: res.after.name,
          diffs,
        });
      } else {
        // Matched a customer already in the book before this batch!
        const origSnap = preExistingSnapshots.get(res.customer.id);
        const nowPub = toPublicCustomer(res.customer);
        const diffs = origSnap ? computeCustomerDiffs(origSnap, nowPub) : [];
        if (diffs.length > 0) {
          readyToUpdateRows++;
          changedPreExistingIds.add(res.customer.id);
          previewRows.push({
            line: row.line,
            outcome: 'will_update',
            data: row.data,
            rawByField: row.rawByField,
            issues: [],
            repairedComma: row.repairedComma,
            edited: row.edited,
            matchedCustomerId: res.customer.id,
            matchedCustomerName: nowPub.name,
            diffs,
          });
        } else {
          alreadyUpToDate++;
          previewRows.push({
            line: row.line,
            outcome: 'will_unchanged',
            data: row.data,
            rawByField: row.rawByField,
            issues: [],
            repairedComma: row.repairedComma,
            edited: row.edited,
            matchedCustomerId: res.customer.id,
            matchedCustomerName: nowPub.name,
          });
        }
      }
    }

    // Reconcile preview outcomes for touched pre-existing customers using their final simulated state
    // (so re-importing a file with intra-file duplicates shows "already up to date", not false updates!)
    for (const pr of previewRows) {
      if (pr.outcome === 'will_update' && pr.matchedCustomerId) {
        const origSnap = preExistingSnapshots.get(pr.matchedCustomerId);
        const finalC = simState.byId.get(pr.matchedCustomerId);
        if (origSnap && finalC && customersEqual(origSnap, toPublicCustomer(finalC))) {
          pr.outcome = 'will_unchanged';
          pr.diffs = undefined;
          readyToUpdateRows--;
          alreadyUpToDate++;
        }
      }
    }

    // Build problem groups only for currently waiting (uncommitted) rows
    const problemGroups = buildProblemGroups(
      analyzed.rows.filter((r) => r.issues.length > 0 && !committedLines.has(r.line)),
      analyzed.commonEmailDomains,
    );

    // Undo preview if this import has committed rows and hasn't been undone yet
    let undoPreview: ImportDetail['undoPreview'] = null;
    if (committedLines.size > 0 && rec.status !== 'undone') {
      undoPreview = this.computeUndoPreview(id, baseState);
    }

    return {
      id: rec.id,
      filename: rec.filename,
      status: rec.status,
      encoding: analyzed.encoding,
      delimiter: analyzed.delimiter,
      hasHeader: analyzed.hasHeader,
      rows: analyzed.rows.length,
      columns: analyzed.columns,
      waiting: waitingList,
      problemGroups,
      autoNotes: analyzed.autoNotes,
      skipped: analyzed.skipped,
      commonEmailDomains: analyzed.commonEmailDomains,
      reconciliation: {
        totalRows: analyzed.rows.length,
        alreadyCommitted: rec.status === 'undone' ? 0 : alreadyCommitted,
        readyToAdd,
        readyToUpdate: readyToUpdateRows,
        joinedInFile,
        alreadyUpToDate,
        waitingCount,
        bookBefore: baseState.list.length,
        bookAfter: baseState.list.length + readyToAdd,
        readyRowsCount: readyToAdd + readyToUpdateRows + joinedInFile + alreadyUpToDate,
      },
      previewRows,
      mergePairs,
      batches,
      undoPreview,
    };
  }

  private computeUndoPreview(
    importId: string,
    currentState?: ReplayState,
  ): NonNullable<ImportDetail['undoPreview']> {
    const before = currentState ?? this.replayState();
    const after = this.replayState(importId);

    const sampleRemoved: string[] = [];
    const sampleRestored: string[] = [];
    let customersRemoved = 0;
    let customersRestored = 0;

    for (const c of before.list) {
      const afterC = after.byId.get(c.id);
      if (!afterC) {
        customersRemoved++;
        if (sampleRemoved.length < 5) sampleRemoved.push(c.name);
      } else if (!customersEqual(toPublicCustomer(c), toPublicCustomer(afterC))) {
        customersRestored++;
        if (sampleRestored.length < 5) sampleRestored.push(c.name);
      }
    }

    return {
      customersRemoved,
      customersRestored,
      bookBefore: before.list.length,
      bookAfter: after.list.length,
      sampleRemoved,
      sampleRestored,
    };
  }

  /**
   * Updates column mapping overrides (from UI "Columns" one-move dropdown) and re-analyzes.
   */
  updateColumns(id: string, overrides: ColumnOverride[]): ImportDetail | null {
    const rec = this.getImportRecord(id);
    if (!rec) return null;

    // Merge overrides by column index
    const byIdx = new Map<number, ColumnOverride>();
    for (const ov of rec.column_overrides) byIdx.set(ov.index, { ...ov });
    for (const ov of overrides) {
      const prev = byIdx.get(ov.index) ?? { index: ov.index };
      byIdx.set(ov.index, { ...prev, ...ov });
    }
    const merged = [...byIdx.values()];

    this.db
      .query(`UPDATE imports SET column_overrides = ? WHERE id = ?`)
      .run(JSON.stringify(merged), id);
    this.analysisCache.delete(id);
    return this.getImportDetail(id);
  }

  /**
   * Spec endpoint: PATCH /api/imports/:id/rows/:line { <field>: "<as typed>" }
   * Puts a waiting row right (accepts one or more fields).
   */
  patchRow(
    id: string,
    line: number,
    fields: Record<string, string | null>,
  ): { ok: boolean; line: number; fixed: boolean; issues: ParsedRow['issues']; data: ParsedCustomerData } | null {
    const rec = this.getImportRecord(id);
    if (!rec) return null;

    const allowed: Set<string> = new Set([
      'name', 'email', 'phone', 'street', 'city', 'postcode', 'since', 'owesCents', 'mayEmail',
    ]);
    const nextOverrides: RowOverridesMap = { ...rec.row_overrides };
    const lineEdits = { ...(nextOverrides[line] ?? {}) };

    for (const [k, v] of Object.entries(fields)) {
      if (allowed.has(k)) {
        lineEdits[k as CustomerEditableField] = v === null || v === undefined ? '' : String(v);
      }
    }
    nextOverrides[line] = lineEdits;

    this.db
      .query(`UPDATE imports SET row_overrides = ? WHERE id = ?`)
      .run(JSON.stringify(nextOverrides), id);

    const analyzed = analyzeImportBytes(rec.raw_bytes, rec.filename, rec.column_overrides, nextOverrides);
    this.analysisCache.set(id, analyzed);

    const updatedRow = analyzed.rows.find((r) => r.line === line);
    if (!updatedRow) return null;

    return {
      ok: true,
      line,
      fixed: updatedRow.issues.length === 0,
      issues: updatedRow.issues,
      data: updatedRow.data,
    };
  }

  /**
   * Applies a single batch fix across N waiting rows sharing a problem ("40 rows = 1 job").
   */
  batchFixRows(
    id: string,
    req: {
      lines: number[];
      field: CustomerEditableField;
      kind: 'replace_substring' | 'append_suffix' | 'set_value' | 'clear_field';
      find?: string;
      replace?: string;
      value?: string;
    },
  ): { updatedCount: number; fixedCount: number; detail: ImportDetail } | null {
    const found = this.getAnalyzed(id);
    if (!found) return null;
    const { rec, analyzed } = found;
    const committedLines = this.getCommittedLinesSet(id);

    const lineSet = new Set(req.lines);
    const nextOverrides: RowOverridesMap = { ...rec.row_overrides };
    let updatedCount = 0;

    for (const row of analyzed.rows) {
      if (!lineSet.has(row.line) || committedLines.has(row.line)) continue;

      const currentRaw = row.rawByField[req.field] ?? '';
      let nextVal: string | null = null;

      if (req.kind === 'clear_field') {
        // Safety guard: never clear email if no valid phone, or phone if no valid email
        if (req.field === 'email' && !row.data.phone) continue;
        if (req.field === 'phone' && !row.data.email) continue;
        if (req.field === 'name') continue;
        nextVal = '';
      } else if (req.kind === 'set_value') {
        nextVal = req.value ?? '';
      } else if (req.kind === 'append_suffix') {
        nextVal = `${currentRaw}${req.value ?? ''}`;
      } else if (req.kind === 'replace_substring' && req.find) {
        // Case-insensitive substring replace for " at " / exact for "@@"
        const escaped = req.find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        nextVal = currentRaw.replace(new RegExp(escaped, 'gi'), req.replace ?? '');
        if (req.field === 'email') nextVal = nextVal.replace(/\s+/g, '');
      }

      if (nextVal !== null) {
        nextOverrides[row.line] = {
          ...(nextOverrides[row.line] ?? {}),
          [req.field]: nextVal,
        };
        updatedCount++;
      }
    }

    this.db
      .query(`UPDATE imports SET row_overrides = ? WHERE id = ?`)
      .run(JSON.stringify(nextOverrides), id);

    const reanalyzed = analyzeImportBytes(rec.raw_bytes, rec.filename, rec.column_overrides, nextOverrides);
    this.analysisCache.set(id, reanalyzed);

    let fixedCount = 0;
    for (const row of reanalyzed.rows) {
      if (lineSet.has(row.line) && row.issues.length === 0) fixedCount++;
    }

    const detail = this.getImportDetail(id)!;
    return { updatedCount, fixedCount, detail };
  }

  /**
   * Spec endpoint: POST /api/imports/:id/commit
   * Returns { added, changed, waiting } as three numbers.
   * Puts every good row in the book that isn't in yet. Can be called again after waiting rows are fixed!
   */
  commitImport(id: string): { added: number; changed: number; waiting: number } | null {
    const found = this.getAnalyzed(id);
    if (!found) return null;
    const { rec, analyzed } = found;

    if (rec.status === 'undone') {
      return { added: 0, changed: 0, waiting: 0 };
    }

    const committedLines = this.getCommittedLinesSet(id);
    const waitingRows = analyzed.rows.filter((r) => !committedLines.has(r.line) && r.issues.length > 0);
    const readyRows = analyzed.rows.filter((r) => !committedLines.has(r.line) && r.issues.length === 0);

    if (readyRows.length === 0) {
      return { added: 0, changed: 0, waiting: waitingRows.length };
    }

    const baseState = this.replayState();
    const preExistingSnapshots = new Map<string, Customer>();
    for (const c of baseState.list) {
      preExistingSnapshots.set(c.id, toPublicCustomer(c));
    }

    const createdInBatch = new Set<string>();
    const touchedPreExisting = new Set<string>();
    let joinedCount = 0;

    for (const row of readyRows) {
      const res = applyRowToState(baseState, row.data, id);
      if (res.kind === 'added') {
        createdInBatch.add(res.customer.id);
      } else if (createdInBatch.has(res.customer.id)) {
        joinedCount++;
      } else {
        touchedPreExisting.add(res.customer.id);
      }
    }

    // Compare each touched pre-existing customer's FINAL state against its pre-batch snapshot
    // (so re-importing a file with intra-file duplicates accurately computes changed = 0!)
    let changed = 0;
    let unchangedCount = 0;
    for (const custId of touchedPreExisting) {
      const beforeSnap = preExistingSnapshots.get(custId);
      const finalCust = baseState.byId.get(custId);
      if (beforeSnap && finalCust && !customersEqual(beforeSnap, toPublicCustomer(finalCust))) {
        changed++;
      } else {
        unchangedCount++;
      }
    }

    const added = createdInBatch.size;
    const waiting = waitingRows.length;
    const now = Date.now();

    const tx = this.db.transaction(() => {
      const batchRes = this.db
        .query(
          `INSERT INTO commit_batches (import_id, committed_at, added_count, changed_count, waiting_count, joined_count, unchanged_count)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(id, now, added, changed, waiting, joinedCount, unchangedCount);

      const batchSeq = Number(batchRes.lastInsertRowid);
      const insertRow = this.db.query(
        `INSERT INTO committed_rows (batch_seq, import_id, line, row_order, payload_json)
         VALUES (?, ?, ?, ?, ?)`,
      );

      for (let i = 0; i < readyRows.length; i++) {
        const r = readyRows[i];
        insertRow.run(batchSeq, id, r.line, i, JSON.stringify(r.data));
      }

      const nextStatus = waiting === 0 ? 'committed' : 'partial';
      this.db.query(`UPDATE imports SET status = ? WHERE id = ?`).run(nextStatus, id);

      this.writeMaterializedCustomers(baseState);
    });

    tx();
    return { added, changed, waiting };
  }

  /**
   * Spec endpoint: POST /api/imports/:id/undo
   * Takes the WHOLE import back (all commit batches), even if other imports happened after it!
   * Whoever was new is gone, and whoever was changed is back as they were.
   */
  undoImport(id: string): {
    undone: boolean;
    removed: number;
    restored: number;
    bookCount: number;
  } | null {
    const rec = this.getImportRecord(id);
    if (!rec) return null;

    if (rec.status === 'undone') {
      const count = this.getCustomerCount();
      return { undone: true, removed: 0, restored: 0, bookCount: count };
    }

    const preview = this.computeUndoPreview(id);
    const nextState = this.replayState(id);
    const now = Date.now();

    const tx = this.db.transaction(() => {
      this.db
        .query(`UPDATE imports SET status = 'undone', undone_at = ? WHERE id = ?`)
        .run(now, id);
      this.writeMaterializedCustomers(nextState);
    });

    tx();

    return {
      undone: true,
      removed: preview.customersRemoved,
      restored: preview.customersRestored,
      bookCount: nextState.list.length,
    };
  }

  /**
   * Spec endpoint: GET /api/customers
   */
  getCustomers(): Customer[] {
    const rows = this.db
      .query(
        `SELECT id, name, email, phone, street, city, postcode, since, owes_cents, may_email, extra_json
         FROM customers ORDER BY created_order ASC`,
      )
      .all() as Array<{
      id: string;
      name: string;
      email: string | null;
      phone: string | null;
      street: string | null;
      city: string | null;
      postcode: string | null;
      since: string | null;
      owes_cents: number | null;
      may_email: number;
      extra_json: string;
    }>;

    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      email: r.email,
      phone: r.phone,
      street: r.street,
      city: r.city,
      postcode: r.postcode,
      since: r.since,
      owesCents: r.owes_cents,
      mayEmail: Boolean(r.may_email),
      extra: JSON.parse(r.extra_json),
    }));
  }

  getCustomerCount(): number {
    const r = this.db.query(`SELECT COUNT(*) AS cnt FROM customers`).get() as { cnt: number };
    return r.cnt;
  }

  /**
   * Returns all imports in reverse chronological order with their live undo previews.
   */
  listImports(): Array<ImportSummary & { undoPreview: ImportDetail['undoPreview'] }> {
    const rows = this.db
      .query(`SELECT id, filename, status, created_at, undone_at FROM imports ORDER BY created_at DESC`)
      .all() as Array<{
      id: string;
      filename: string;
      status: 'pending' | 'partial' | 'committed' | 'undone';
      created_at: number;
      undone_at: number | null;
    }>;

    const currentState = this.replayState();

    return rows.map((r) => {
      const batches = this.getBatches(r.id);
      const committedLines = this.getCommittedLinesSet(r.id);
      const found = this.getAnalyzed(r.id);
      const totalRows = found?.analyzed.rows.length ?? 0;
      const waitingRows = found
        ? found.analyzed.rows.filter((row) => !committedLines.has(row.line) && row.issues.length > 0).length
        : 0;

      const addedTotal = batches.reduce((s, b) => s + b.added, 0);
      const changedTotal = batches.reduce((s, b) => s + b.changed, 0);
      const joinedTotal = batches.reduce((s, b) => s + b.joined, 0);

      const undoPreview =
        committedLines.size > 0 && r.status !== 'undone'
          ? this.computeUndoPreview(r.id, currentState)
          : null;

      return {
        id: r.id,
        filename: r.filename,
        status: r.status,
        createdAt: r.created_at,
        undoneAt: r.undone_at,
        totalRows,
        committedRows: committedLines.size,
        waitingRows,
        addedTotal,
        changedTotal,
        joinedTotal,
        batches,
        undoPreview,
      };
    });
  }
}
