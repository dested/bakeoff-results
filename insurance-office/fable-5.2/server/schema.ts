export const SCHEMA = `
PRAGMA foreign_keys = ON;
CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT;
CREATE TABLE people (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL CHECK (role IN ('INTAKE','ADJUSTER','SUPERVISOR','AUDITOR')),
  team TEXT, limit_cents INTEGER, started TEXT NOT NULL, left_on TEXT
) STRICT;
CREATE TABLE customers (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, born INTEGER NOT NULL, phone TEXT NOT NULL, email TEXT NOT NULL,
  address TEXT NOT NULL, town TEXT NOT NULL, since TEXT NOT NULL,
  same_as TEXT REFERENCES customers(id)
) STRICT;
CREATE TABLE policies (
  id TEXT PRIMARY KEY, customer_id TEXT NOT NULL REFERENCES customers(id), office TEXT NOT NULL, product TEXT NOT NULL,
  insured TEXT NOT NULL, covers TEXT NOT NULL, limit_cents INTEGER NOT NULL CHECK (limit_cents > 0),
  deductible_cents INTEGER NOT NULL CHECK (deductible_cents >= 0), premium_cents INTEGER NOT NULL,
  start_on TEXT NOT NULL, end_on TEXT, ended_because TEXT NOT NULL
) STRICT;
CREATE TABLE claims (
  id TEXT PRIMARY KEY, policy_id TEXT NOT NULL REFERENCES policies(id), office TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('new','open','decided','closed')),
  adjuster_id TEXT REFERENCES people(id), loss TEXT NOT NULL, loss_date TEXT NOT NULL, reported TEXT NOT NULL, closed TEXT,
  place TEXT NOT NULL, what TEXT NOT NULL, estimate_cents INTEGER CHECK (estimate_cents >= 0),
  reserve_cents INTEGER NOT NULL CHECK (reserve_cents >= 0),
  other_name TEXT, other_phone TEXT, -- who was harmed, when it wasn't our customer
  assigned_on TEXT, assigned_by TEXT REFERENCES people(id),
  follow_up TEXT, follow_up_why TEXT, follow_up_read INTEGER NOT NULL DEFAULT 0, -- 1: read out of an old note, nobody set it
  version INTEGER NOT NULL DEFAULT 1, opened_key TEXT UNIQUE
) STRICT;
CREATE TABLE payments (
  id TEXT PRIMARY KEY, claim_id TEXT REFERENCES claims(id), claim_ref TEXT NOT NULL, date TEXT NOT NULL, payee TEXT NOT NULL,
  amount_cents INTEGER NOT NULL CHECK (amount_cents <> 0), status TEXT NOT NULL CHECK (status IN ('paid','waiting','void')),
  entered_by TEXT NOT NULL REFERENCES people(id), signed_by TEXT REFERENCES people(id),
  key TEXT, memo TEXT NOT NULL DEFAULT '', draws INTEGER NOT NULL DEFAULT 0,
  stopped_by TEXT REFERENCES people(id), stopped_on TEXT, stopped_why TEXT,
  CHECK (signed_by IS NULL OR signed_by <> entered_by)
) STRICT;
CREATE UNIQUE INDEX payments_once ON payments (key) WHERE key IS NOT NULL;
CREATE INDEX payments_claim ON payments (claim_id);
CREATE TABLE notes (
  id INTEGER PRIMARY KEY, claim_id TEXT NOT NULL REFERENCES claims(id), at TEXT NOT NULL, by TEXT NOT NULL REFERENCES people(id),
  text TEXT NOT NULL, old INTEGER NOT NULL DEFAULT 0, key TEXT,
  call TEXT CHECK (call IN ('reached', 'tried')), -- what came of a call, said by whoever made it
  many INTEGER NOT NULL DEFAULT 0, -- written on many claims at once, so no sign that anybody worked on this one
  version INTEGER -- the change of the claim it was written with; taken back with it
) STRICT;
CREATE INDEX notes_claim ON notes (claim_id, at);
CREATE TABLE history (
  n INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, user_id TEXT NOT NULL, claim_id TEXT, about TEXT, field TEXT NOT NULL,
  from_json TEXT NOT NULL, to_json TEXT NOT NULL, detail TEXT, version INTEGER, prev TEXT NOT NULL, hash TEXT NOT NULL
) STRICT;
CREATE INDEX history_claim ON history (claim_id, n);
CREATE TABLE notes_back (note_id INTEGER PRIMARY KEY REFERENCES notes(id)) STRICT; -- notes that were undone together with their change
CREATE TABLE files (
  id INTEGER PRIMARY KEY, claim_id TEXT NOT NULL REFERENCES claims(id), name TEXT NOT NULL, type TEXT NOT NULL, size INTEGER NOT NULL, sha256 TEXT NOT NULL,
  by TEXT NOT NULL REFERENCES people(id), at TEXT NOT NULL, data BLOB, removed_by TEXT REFERENCES people(id), removed_at TEXT
) STRICT;
CREATE INDEX files_claim ON files (claim_id);
CREATE TABLE findings (
  id INTEGER PRIMARY KEY, kind TEXT NOT NULL, office TEXT, claim_id TEXT, customer_id TEXT, payment_id TEXT, text TEXT NOT NULL,
  action TEXT NOT NULL, settled_by TEXT, settled_at TEXT, settled_text TEXT
) STRICT;
CREATE TABLE old_records (kind TEXT NOT NULL, id TEXT NOT NULL, json TEXT NOT NULL, PRIMARY KEY (kind, id)) STRICT, WITHOUT ROWID;
CREATE TABLE views (id INTEGER PRIMARY KEY, user_id TEXT NOT NULL, list TEXT NOT NULL, name TEXT NOT NULL, query TEXT NOT NULL) STRICT;
CREATE TABLE sessions (token TEXT PRIMARY KEY, user_id TEXT NOT NULL, at TEXT NOT NULL) STRICT;

-- Nobody edits the past. Not the pages, not the server, not a careless script.
CREATE TRIGGER history_no_update BEFORE UPDATE ON history BEGIN SELECT RAISE(ABORT, 'History cannot be changed'); END;
CREATE TRIGGER history_no_delete BEFORE DELETE ON history BEGIN SELECT RAISE(ABORT, 'History cannot be deleted'); END;
-- REPLACE INTO deletes the old row without asking the triggers above, so a row number is only ever used once.
CREATE TRIGGER history_no_replace BEFORE INSERT ON history WHEN EXISTS (SELECT 1 FROM history WHERE n = NEW.n) BEGIN SELECT RAISE(ABORT, 'History cannot be changed'); END;
CREATE TRIGGER notes_no_replace BEFORE INSERT ON notes WHEN EXISTS (SELECT 1 FROM notes WHERE id = NEW.id) BEGIN SELECT RAISE(ABORT, 'Notes cannot be changed'); END;
CREATE TRIGGER payments_no_replace BEFORE INSERT ON payments WHEN EXISTS (SELECT 1 FROM payments WHERE id = NEW.id OR (NEW.key IS NOT NULL AND key = NEW.key)) BEGIN SELECT RAISE(ABORT, 'A payment cannot be rewritten'); END;
CREATE TRIGGER old_no_replace BEFORE INSERT ON old_records WHEN EXISTS (SELECT 1 FROM old_records WHERE kind = NEW.kind AND id = NEW.id) BEGIN SELECT RAISE(ABORT, 'The old records stay as they came'); END;
CREATE TRIGGER notes_no_update BEFORE UPDATE ON notes BEGIN SELECT RAISE(ABORT, 'Notes cannot be changed'); END;
CREATE TRIGGER notes_no_delete BEFORE DELETE ON notes BEGIN SELECT RAISE(ABORT, 'Notes cannot be deleted'); END;
CREATE TRIGGER files_fixed BEFORE UPDATE ON files WHEN NEW.data IS NOT NULL OR NEW.id <> OLD.id OR NEW.name <> OLD.name OR NEW.sha256 <> OLD.sha256 OR NEW.by <> OLD.by OR NEW.claim_id <> OLD.claim_id OR NEW.removed_by IS NULL
  BEGIN SELECT RAISE(ABORT, 'A file can be taken out, not changed'); END;
CREATE TRIGGER files_no_delete BEFORE DELETE ON files BEGIN SELECT RAISE(ABORT, 'A file can be taken out, not deleted'); END;
CREATE TRIGGER files_no_replace BEFORE INSERT ON files WHEN EXISTS (SELECT 1 FROM files WHERE id = NEW.id) BEGIN SELECT RAISE(ABORT, 'A file can be taken out, not changed'); END;
CREATE TRIGGER payments_no_delete BEFORE DELETE ON payments BEGIN SELECT RAISE(ABORT, 'Payments cannot be deleted'); END;
CREATE TRIGGER payments_fixed BEFORE UPDATE OF id, key, draws, amount_cents, payee, claim_id, claim_ref, entered_by, date ON payments
  BEGIN SELECT RAISE(ABORT, 'A payment cannot be rewritten'); END;
CREATE TRIGGER old_no_update BEFORE UPDATE ON old_records BEGIN SELECT RAISE(ABORT, 'The old records stay as they came'); END;
CREATE TRIGGER old_no_delete BEFORE DELETE ON old_records BEGIN SELECT RAISE(ABORT, 'The old records stay as they came'); END;
`;
