export const SCHEMA = `
CREATE TABLE meta (k TEXT PRIMARY KEY, v TEXT NOT NULL) WITHOUT ROWID;
CREATE TABLE people (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL CHECK (role IN ('intake','adjuster','supervisor','auditor')),
  team TEXT, limitCents INTEGER, started TEXT NOT NULL, "left" TEXT);
CREATE TABLE customers (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, fileName TEXT NOT NULL, born INTEGER NOT NULL, phone TEXT NOT NULL, email TEXT NOT NULL,
  address TEXT NOT NULL, town TEXT NOT NULL, since TEXT NOT NULL, mergedInto TEXT REFERENCES customers(id), version INTEGER NOT NULL DEFAULT 1);
CREATE TABLE policies (
  id TEXT PRIMARY KEY, customerId TEXT NOT NULL REFERENCES customers(id), office TEXT NOT NULL, product TEXT NOT NULL, insured TEXT NOT NULL,
  covers TEXT NOT NULL, limitCents INTEGER NOT NULL, deductibleCents INTEGER NOT NULL, premiumCents INTEGER NOT NULL,
  start TEXT NOT NULL, "end" TEXT, endedBecause TEXT NOT NULL);
CREATE TABLE claims (
  id TEXT PRIMARY KEY, policyId TEXT NOT NULL REFERENCES policies(id), office TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('new','open','decided','closed')), adjusterId TEXT REFERENCES people(id),
  loss TEXT NOT NULL, lossDate TEXT NOT NULL, reported TEXT NOT NULL, closed TEXT, place TEXT NOT NULL, what TEXT NOT NULL,
  estimateCents INTEGER CHECK (estimateCents >= 0), reserveCents INTEGER NOT NULL CHECK (reserveCents >= 0),
  decision TEXT CHECK (decision IN ('pay','deny')), decisionWhy TEXT NOT NULL DEFAULT '',
  followUp TEXT, followWhy TEXT NOT NULL DEFAULT '', followKind TEXT, version INTEGER NOT NULL DEFAULT 1, openKey TEXT, touched TEXT,
  asked TEXT, refused TEXT,
  CHECK ((status = 'closed') = (closed IS NOT NULL)));
-- claimId has no foreign key on purpose: one payment in the old file names a claim that is not in it, and money that went out is never dropped.
CREATE TABLE payments (
  id TEXT PRIMARY KEY, claimId TEXT NOT NULL, date TEXT NOT NULL, payee TEXT NOT NULL, amountCents INTEGER NOT NULL CHECK (amountCents <> 0),
  status TEXT NOT NULL CHECK (status IN ('paid','waiting','void')), enteredBy TEXT NOT NULL REFERENCES people(id),
  signedBy TEXT REFERENCES people(id), firstSignedBy TEXT REFERENCES people(id), fromReserve INTEGER NOT NULL DEFAULT 0, why TEXT NOT NULL DEFAULT '',
  key TEXT, paidOn TEXT, method TEXT NOT NULL DEFAULT '', memo TEXT NOT NULL DEFAULT '', CHECK (signedBy IS NULL OR signedBy <> enteredBy));
CREATE UNIQUE INDEX payment_key ON payments (claimId, key) WHERE key IS NOT NULL;
CREATE INDEX payment_claim ON payments (claimId);
CREATE TABLE notes (id INTEGER PRIMARY KEY, claimId TEXT NOT NULL REFERENCES claims(id), at TEXT NOT NULL, "by" TEXT NOT NULL REFERENCES people(id), text TEXT NOT NULL, hash TEXT NOT NULL DEFAULT '', reached INTEGER);
CREATE INDEX note_claim ON notes (claimId);
CREATE TABLE history (
  id INTEGER PRIMARY KEY, at TEXT NOT NULL, userId TEXT NOT NULL, entity TEXT NOT NULL, entityId TEXT NOT NULL,
  field TEXT NOT NULL, "from" TEXT, "to" TEXT, why TEXT NOT NULL DEFAULT '', hash TEXT NOT NULL);
CREATE INDEX history_entity ON history (entity, entityId);
CREATE TABLE issues (
  id INTEGER PRIMARY KEY, kind TEXT NOT NULL, claimId TEXT, customerId TEXT, policyId TEXT, paymentId TEXT,
  what TEXT NOT NULL, did TEXT NOT NULL, needs INTEGER NOT NULL, doneBy TEXT, doneAt TEXT, doneWhy TEXT NOT NULL DEFAULT '');
CREATE TABLE views (id INTEGER PRIMARY KEY, userId TEXT NOT NULL, list TEXT NOT NULL, name TEXT NOT NULL, query TEXT NOT NULL, UNIQUE (userId, list, name));
CREATE TABLE sessions (token TEXT PRIMARY KEY, userId TEXT NOT NULL, at TEXT NOT NULL) WITHOUT ROWID;

`;

/** Columns that came later, with how to make them. */
export const LATER_COLUMNS: [string, string, string][] = [['claims', 'openKey', 'TEXT'], ['claims', 'touched', 'TEXT'], ['claims', 'asked', 'TEXT'], ['claims', 'refused', 'TEXT'], ['notes', 'reached', 'INTEGER'], ['notes', 'hash', "TEXT NOT NULL DEFAULT ''"], ['payments', 'paidOn', 'TEXT'], ['payments', 'method', "TEXT NOT NULL DEFAULT ''"], ['payments', 'memo', "TEXT NOT NULL DEFAULT ''"]];
/** Came later than the rest, so it is made wherever it is not there yet: a portal in use keeps its data when a new build is put in. */
export const LATER = `
-- Photos and papers live in the same file as everything else: one file to back up, and nothing that can go missing beside it.
CREATE TABLE IF NOT EXISTS files (id INTEGER PRIMARY KEY, claimId TEXT NOT NULL REFERENCES claims(id), at TEXT NOT NULL, "by" TEXT NOT NULL REFERENCES people(id), name TEXT NOT NULL, type TEXT NOT NULL, size INTEGER NOT NULL, data BLOB NOT NULL);
CREATE INDEX IF NOT EXISTS file_claim ON files (claimId);
-- The cyclist, the other driver, their insurer, a lawyer: everybody on a claim who is not our customer.
CREATE TABLE IF NOT EXISTS parties (id INTEGER PRIMARY KEY, claimId TEXT NOT NULL REFERENCES claims(id), name TEXT NOT NULL, what TEXT NOT NULL, phone TEXT NOT NULL, email TEXT NOT NULL, note TEXT NOT NULL, gone INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS party_claim ON parties (claimId);
`;

const guard = (name: string, when: string, say: string) => `DROP TRIGGER IF EXISTS ${name}; CREATE TRIGGER ${name} BEFORE ${when} BEGIN SELECT RAISE(ABORT, '${say}'); END;\n`;
/** A payment can be taken back on the day it went out, and on no other. */
const TAKE_BACK = `OLD.status = 'paid' AND NEW.status <> 'paid' AND NEW.why LIKE 'Taken back by %' AND OLD.amountCents > 0 AND coalesce(OLD.paidOn, OLD.date) = (SELECT v FROM meta WHERE k = 'today')`;
/** What happened stays as it happened. These hold for anything that opens the file, not only for this program. They are put back whenever the portal starts. */
export const GUARDS = [
  // INSERT OR REPLACE takes the old row away without asking the others, so a number or a key that is there cannot be used again.
  guard('history_once', 'INSERT ON history WHEN EXISTS (SELECT 1 FROM history WHERE id = NEW.id)', 'History cannot be changed'),
  guard('history_fixed', 'UPDATE ON history', 'History cannot be changed'), guard('history_kept', 'DELETE ON history', 'History cannot be removed'),
  guard('notes_once', 'INSERT ON notes WHEN EXISTS (SELECT 1 FROM notes WHERE id = NEW.id)', 'Notes cannot be changed'),
  guard('notes_fixed', 'UPDATE ON notes', 'Notes cannot be changed'), guard('notes_kept', 'DELETE ON notes', 'Notes cannot be removed'),
  guard('payments_once', 'INSERT ON payments WHEN EXISTS (SELECT 1 FROM payments WHERE id = NEW.id OR (claimId = NEW.claimId AND key = NEW.key))', 'A payment cannot be rewritten'),
  guard('payments_fixed', 'UPDATE OF id, claimId, date, payee, amountCents, enteredBy, key, method, memo ON payments', 'A payment cannot be rewritten'), guard('payments_kept', 'DELETE ON payments', 'Payments cannot be removed'),
  guard('payments_settled', `UPDATE OF status ON payments WHEN OLD.status <> 'waiting' AND NOT (${TAKE_BACK})`, 'This payment is settled'),
  guard('reasons_stay', `UPDATE OF why ON payments WHEN OLD.status <> 'waiting' AND NOT (${TAKE_BACK})`, 'This payment is settled'),
  guard('signatures_stay', `UPDATE OF signedBy, firstSignedBy, paidOn ON payments WHEN OLD.status = 'paid' AND NOT (${TAKE_BACK})`, 'This payment is settled'),
  guard('files_fixed', 'UPDATE ON files', 'Files cannot be changed'), guard('files_kept', 'DELETE ON files', 'Files cannot be removed'),
].join('');
