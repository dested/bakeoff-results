import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(here, '..');
export const SEED_DIR = path.join(ROOT, 'seed');
export const DATA_DIR = process.env.HP_DATA_DIR ? path.resolve(process.env.HP_DATA_DIR) : path.join(ROOT, 'data');
export const DB_FILE = path.join(DATA_DIR, 'harbor-pine.db');
export const FILM_DB_FILE = path.join(DATA_DIR, 'film.db');

export const SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT
);

CREATE TABLE IF NOT EXISTS people (
  id TEXT PRIMARY KEY,          -- login
  name TEXT NOT NULL,
  role TEXT NOT NULL,           -- INTAKE | ADJUSTER | SUPERVISOR | AUDITOR
  team TEXT,
  pays_up_to_cents INTEGER,
  started TEXT,
  left_on TEXT
);

CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  name_lc TEXT NOT NULL,
  born INTEGER,
  phone TEXT,
  email TEXT,
  address TEXT,
  town TEXT,
  since TEXT
);
CREATE INDEX IF NOT EXISTS idx_customers_name ON customers(name_lc);

CREATE TABLE IF NOT EXISTS policies (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(id),
  office TEXT,
  product TEXT,
  insured TEXT,
  covers TEXT,                  -- space separated loss codes
  limit_cents INTEGER,
  deductible_cents INTEGER,
  premium_cents INTEGER,
  start TEXT,
  end TEXT,
  ended_because TEXT
);
CREATE INDEX IF NOT EXISTS idx_policies_customer ON policies(customer_id);

CREATE TABLE IF NOT EXISTS claims (
  id TEXT PRIMARY KEY,
  policy_id TEXT NOT NULL REFERENCES policies(id),
  office TEXT,
  status TEXT NOT NULL,         -- new | open | decided | closed
  adjuster_id TEXT REFERENCES people(id),
  loss TEXT,
  loss_date TEXT,
  reported TEXT,
  closed TEXT,
  place TEXT,
  what_happened TEXT,
  estimate_cents INTEGER,
  reserve_cents INTEGER NOT NULL DEFAULT 0,
  covered INTEGER NOT NULL DEFAULT 0,
  coverage_note TEXT,
  deductible_applied INTEGER NOT NULL DEFAULT 0,
  last_activity TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT,
  updated_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_claims_status ON claims(status);
CREATE INDEX IF NOT EXISTS idx_claims_adjuster ON claims(adjuster_id);
CREATE INDEX IF NOT EXISTS idx_claims_policy ON claims(policy_id);
CREATE INDEX IF NOT EXISTS idx_claims_office ON claims(office);
CREATE INDEX IF NOT EXISTS idx_claims_activity ON claims(last_activity);

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  claim_id TEXT NOT NULL,
  date TEXT,
  payee TEXT,
  amount_cents INTEGER NOT NULL,   -- negative = money recovered
  status TEXT NOT NULL,            -- paid | waiting | void
  entered_by TEXT,
  signed_by TEXT,
  idem_key TEXT,
  kind TEXT NOT NULL DEFAULT 'payment',  -- payment | recovery
  note TEXT,
  created_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_payments_claim ON payments(claim_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_key ON payments(idem_key) WHERE idem_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  claim_id TEXT NOT NULL REFERENCES claims(id),
  written_at TEXT NOT NULL,
  by_id TEXT,
  body TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_notes_claim ON notes(claim_id);

CREATE TABLE IF NOT EXISTS history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  claim_id TEXT NOT NULL,
  at TEXT NOT NULL,               -- YYYY-MM-DD
  at_ts TEXT NOT NULL,            -- full ISO timestamp
  user_id TEXT,
  field TEXT NOT NULL,
  from_v TEXT,
  to_v TEXT,
  kind TEXT
);
CREATE INDEX IF NOT EXISTS idx_history_claim ON history(claim_id, id);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES people(id),
  created_at TEXT
);

CREATE TABLE IF NOT EXISTS saved_views (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  query TEXT NOT NULL,
  scope TEXT,
  created_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_views_user ON saved_views(user_id);

CREATE TABLE IF NOT EXISTS flags (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  claim_id TEXT,
  payment_id TEXT,
  kind TEXT NOT NULL,
  severity TEXT NOT NULL,
  message TEXT NOT NULL,
  resolved INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_flags_claim ON flags(claim_id);

CREATE TRIGGER IF NOT EXISTS history_is_append_only_update
BEFORE UPDATE ON history BEGIN
  SELECT RAISE(ABORT, 'the history cannot be changed');
END;
CREATE TRIGGER IF NOT EXISTS history_is_append_only_delete
BEFORE DELETE ON history BEGIN
  SELECT RAISE(ABORT, 'the history cannot be changed');
END;
`;

export function openDb(file, { create = false } = {}) {
  if (create) fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(SCHEMA);
  return db;
}

export function getMeta(db, key) {
  const row = db.prepare('SELECT value FROM meta WHERE key = ?').get(key);
  return row ? row.value : null;
}

export function setMeta(db, key, value) {
  db.prepare('INSERT INTO meta(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, String(value));
}
