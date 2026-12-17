import { Database } from 'bun:sqlite';

export const PORTAL_TODAY = '2026-12-02';
export const SEED_EXPORT_DATE = '2026-12-01';

export function initSchema(db: Database): void {
  db.run('PRAGMA foreign_keys = ON;');
  db.run('PRAGMA journal_mode = WAL;');

  db.run(`
    CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS people (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('INTAKE','ADJUSTER','SUPERVISOR','AUDITOR')),
      team TEXT,
      pays_up_to_cents INTEGER,
      started_date TEXT NOT NULL,
      left_date TEXT
    );

    CREATE TABLE IF NOT EXISTS codes (
      category TEXT NOT NULL,
      code TEXT NOT NULL,
      label TEXT NOT NULL,
      PRIMARY KEY (category, code)
    );

    CREATE TABLE IF NOT EXISTS customers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      born INTEGER NOT NULL,
      phone TEXT NOT NULL,
      phone_digits TEXT NOT NULL,
      email TEXT,
      address TEXT NOT NULL,
      town TEXT NOT NULL,
      since_date TEXT NOT NULL,
      canonical_id TEXT NOT NULL,
      is_duplicate INTEGER NOT NULL DEFAULT 0,
      raw_phone TEXT NOT NULL,
      raw_name TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS policies (
      id TEXT PRIMARY KEY,
      customer_id TEXT NOT NULL REFERENCES customers(id),
      office TEXT NOT NULL,
      product TEXT NOT NULL CHECK(product IN ('HOME','CAR','BOAT')),
      insured TEXT NOT NULL,
      covers TEXT NOT NULL,
      limit_cents INTEGER NOT NULL,
      deductible_cents INTEGER NOT NULL,
      premium_cents INTEGER NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT,
      ended_because TEXT,
      legacy_date_format INTEGER NOT NULL DEFAULT 0,
      last4 TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS claims (
      id TEXT PRIMARY KEY,
      policy_id TEXT NOT NULL REFERENCES policies(id),
      office TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('new','open','decided','closed')),
      adjuster_id TEXT REFERENCES people(id),
      loss_code TEXT NOT NULL,
      loss_date TEXT NOT NULL,
      reported_date TEXT NOT NULL,
      closed_date TEXT,
      place TEXT NOT NULL,
      what_happened TEXT NOT NULL,
      estimate_cents INTEGER,
      reserve_cents INTEGER NOT NULL DEFAULT 0,
      version INTEGER NOT NULL DEFAULT 1,
      last_activity_date TEXT NOT NULL,
      legacy_unit TEXT,
      legacy_date_format INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      claim_id TEXT NOT NULL REFERENCES claims(id),
      payment_date TEXT NOT NULL,
      payee TEXT NOT NULL,
      amount_cents INTEGER NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('ISSUED','HELD','VOID')),
      entered_by TEXT NOT NULL REFERENCES people(id),
      signed_by TEXT REFERENCES people(id),
      idempotency_key TEXT,
      legacy_unit TEXT,
      legacy_date_format INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      UNIQUE(claim_id, idempotency_key)
    );

    CREATE TABLE IF NOT EXISTS orphan_payments (
      id TEXT PRIMARY KEY,
      claim_ref TEXT NOT NULL,
      payment_date TEXT NOT NULL,
      payee TEXT NOT NULL,
      amount_cents INTEGER NOT NULL,
      status TEXT NOT NULL,
      entered_by TEXT NOT NULL,
      signed_by TEXT,
      legacy_unit TEXT,
      legacy_date_format INTEGER NOT NULL DEFAULT 0,
      reason TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      claim_id TEXT NOT NULL REFERENCES claims(id),
      written_at TEXT NOT NULL,
      author_id TEXT NOT NULL REFERENCES people(id),
      body TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS claim_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      claim_id TEXT NOT NULL REFERENCES claims(id),
      at TEXT NOT NULL,
      user_id TEXT NOT NULL REFERENCES people(id),
      field TEXT NOT NULL,
      from_json TEXT NOT NULL,
      to_json TEXT NOT NULL,
      is_payment_event INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS saved_filters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL REFERENCES people(id),
      name TEXT NOT NULL,
      filters_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES people(id),
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_customers_phone_digits ON customers(phone_digits);
    CREATE INDEX IF NOT EXISTS idx_customers_canonical ON customers(canonical_id);
    CREATE INDEX IF NOT EXISTS idx_customers_name ON customers(name);
    CREATE INDEX IF NOT EXISTS idx_policies_customer ON policies(customer_id);
    CREATE INDEX IF NOT EXISTS idx_policies_office ON policies(office);
    CREATE INDEX IF NOT EXISTS idx_policies_last4 ON policies(last4);
    CREATE INDEX IF NOT EXISTS idx_policies_product ON policies(product);
    CREATE INDEX IF NOT EXISTS idx_claims_policy ON claims(policy_id);
    CREATE INDEX IF NOT EXISTS idx_claims_office ON claims(office);
    CREATE INDEX IF NOT EXISTS idx_claims_status ON claims(status);
    CREATE INDEX IF NOT EXISTS idx_claims_adjuster ON claims(adjuster_id);
    CREATE INDEX IF NOT EXISTS idx_claims_last_activity ON claims(last_activity_date);
    CREATE INDEX IF NOT EXISTS idx_claims_loss_date ON claims(loss_date);
    CREATE INDEX IF NOT EXISTS idx_payments_claim ON payments(claim_id);
    CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);
    CREATE INDEX IF NOT EXISTS idx_notes_claim ON notes(claim_id, written_at, id);
    CREATE INDEX IF NOT EXISTS idx_history_claim ON claim_history(claim_id, id);
    CREATE INDEX IF NOT EXISTS idx_saved_filters_user ON saved_filters(user_id);

    CREATE TRIGGER IF NOT EXISTS prevent_history_update
    BEFORE UPDATE ON claim_history
    BEGIN
      SELECT RAISE(ABORT, 'Audit history is immutable and cannot be modified');
    END;

    CREATE TRIGGER IF NOT EXISTS prevent_history_delete
    BEFORE DELETE ON claim_history
    BEGIN
      SELECT RAISE(ABORT, 'Audit history is immutable and cannot be deleted');
    END;
  `);
}
