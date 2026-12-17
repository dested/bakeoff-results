import { Database } from "bun:sqlite";

export const SCHEMA = `
CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT);

CREATE TABLE people (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL, team TEXT,
  limit_cents INTEGER, started TEXT, left_on TEXT
);

CREATE TABLE customers (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, name_raw TEXT NOT NULL, born INTEGER,
  phone TEXT, phone_digits TEXT, email TEXT, address TEXT, town TEXT, since TEXT,
  person_key TEXT NOT NULL, fold TEXT NOT NULL
);
CREATE INDEX customers_person ON customers(person_key);

CREATE TABLE policies (
  id TEXT PRIMARY KEY, customer_id TEXT NOT NULL REFERENCES customers(id), office TEXT NOT NULL,
  product TEXT NOT NULL, insured TEXT, covers TEXT NOT NULL, limit_cents INTEGER NOT NULL,
  deductible_cents INTEGER NOT NULL, premium_cents INTEGER NOT NULL, start TEXT NOT NULL,
  end TEXT, ended_because TEXT, last4 TEXT NOT NULL
);
CREATE INDEX policies_customer ON policies(customer_id);
CREATE INDEX policies_last4 ON policies(last4);

CREATE TABLE claims (
  id TEXT PRIMARY KEY, policy_id TEXT NOT NULL REFERENCES policies(id), office TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('new','open','decided','closed')),
  adjuster_id TEXT, loss TEXT NOT NULL, loss_date TEXT NOT NULL, reported TEXT NOT NULL, closed TEXT,
  place TEXT, story TEXT, estimate_cents INTEGER, reserve_cents INTEGER NOT NULL DEFAULT 0,
  version INTEGER NOT NULL DEFAULT 1, last_activity TEXT NOT NULL, closed_reason TEXT,
  follow_up TEXT, follow_up_note TEXT,
  decision TEXT CHECK (decision IN ('pay','deny')), decision_reason TEXT
);
CREATE INDEX claims_policy ON claims(policy_id);
CREATE INDEX claims_adjuster ON claims(adjuster_id);
CREATE INDEX claims_office ON claims(office);

CREATE TABLE payments (
  id TEXT PRIMARY KEY, claim_id TEXT NOT NULL, date TEXT NOT NULL, payee TEXT NOT NULL,
  amount_cents INTEGER NOT NULL, status TEXT NOT NULL CHECK (status IN ('issued','held','void')),
  entered_by TEXT NOT NULL, signed_by TEXT, signed_at TEXT, key TEXT UNIQUE,
  release_reserve INTEGER NOT NULL DEFAULT 0, stop_reason TEXT, veto INTEGER NOT NULL DEFAULT 0, created_at TEXT, legacy INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX payments_claim ON payments(claim_id);

CREATE TABLE notes (
  id INTEGER PRIMARY KEY, claim_id TEXT NOT NULL, at TEXT NOT NULL, by_id TEXT NOT NULL,
  text TEXT NOT NULL, money INTEGER NOT NULL DEFAULT 0, legacy INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX notes_claim ON notes(claim_id, at);

CREATE TABLE history (
  seq INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, user_id TEXT NOT NULL,
  claim_id TEXT, field TEXT NOT NULL, from_val TEXT, to_val TEXT, detail TEXT,
  prev_hash TEXT NOT NULL, hash TEXT NOT NULL
);
CREATE INDEX history_claim ON history(claim_id, seq);
CREATE TRIGGER history_no_update BEFORE UPDATE ON history
  BEGIN SELECT RAISE(ABORT, 'History cannot be changed'); END;
CREATE TRIGGER history_no_delete BEFORE DELETE ON history
  BEGIN SELECT RAISE(ABORT, 'History cannot be deleted'); END;

CREATE TABLE findings (
  id INTEGER PRIMARY KEY, kind TEXT NOT NULL, claim_id TEXT, customer_id TEXT, payment_id TEXT,
  message TEXT NOT NULL, amount_cents INTEGER, other TEXT
);
CREATE INDEX findings_customer ON findings(customer_id);

CREATE TABLE files (
  id INTEGER PRIMARY KEY, claim_id TEXT NOT NULL REFERENCES claims(id), name TEXT NOT NULL, type TEXT NOT NULL,
  size INTEGER NOT NULL, data BLOB NOT NULL, added_by TEXT NOT NULL, added_at TEXT NOT NULL, removed_at TEXT
);
CREATE INDEX files_claim ON files(claim_id);
CREATE TABLE sessions (token TEXT PRIMARY KEY, user_id TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE views (id INTEGER PRIMARY KEY, user_id TEXT NOT NULL, list TEXT NOT NULL, name TEXT NOT NULL, state TEXT NOT NULL);
`;

export function configure(db: Database) {
  db.run("PRAGMA foreign_keys = ON");
  db.run("PRAGMA recursive_triggers = ON");
  return db;
}

/** Changes whenever the tables do. */
export const SCHEMA_ID = String(Bun.hash(SCHEMA));

export function createSchema(db: Database) {
  db.exec(SCHEMA);
  db.query("INSERT INTO meta VALUES ('schema', ?)").run(SCHEMA_ID);
}
