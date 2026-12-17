'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const BUSINESS_DATE = '2026-12-01';
const PROJECT_ROOT = path.resolve(__dirname, '..');
const SOURCE_FILES = [
  'customers.csv',
  'policies.csv',
  'claims.csv',
  'payments.csv',
  'notes.csv',
  'people.json',
  'codes.json',
];
const EXPECTED_SOURCE_COUNTS = Object.freeze({
  users: 24,
  customers: 2400,
  policies: 3950,
  claims: 1150,
  payments: 1233,
  notes: 9592,
});
const EXPECTED_EXCEPTION_COUNTS = Object.freeze({
  ORPHAN_PAYMENT: 1,
  DEPARTED_ADJUSTER: 9,
  POLICY_LIMIT_EXCEEDED: 6,
  LOSS_NOT_COVERED: 26,
  POLICY_INACTIVE: 28,
  CLOSED_WITH_RESERVE: 23,
  NEGATIVE_NET_PAID: 5,
});

const SCHEMA = `
CREATE TABLE users (
  user_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  team TEXT,
  pay_limit_cents INTEGER,
  started TEXT NOT NULL,
  left TEXT
);

CREATE TABLE customers (
  customer_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  born TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL,
  address TEXT NOT NULL,
  town TEXT NOT NULL,
  since TEXT NOT NULL
);

CREATE TABLE policies (
  policy_id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(customer_id),
  office TEXT NOT NULL,
  product TEXT NOT NULL,
  insured TEXT NOT NULL,
  covers TEXT NOT NULL,
  limit_cents INTEGER NOT NULL,
  deductible_cents INTEGER NOT NULL,
  premium_cents INTEGER NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT,
  ended_because TEXT
);

CREATE TABLE claims (
  id TEXT PRIMARY KEY,
  policy_id TEXT NOT NULL REFERENCES policies(policy_id),
  office TEXT NOT NULL,
  status TEXT NOT NULL,
  adjuster_id TEXT REFERENCES users(user_id),
  loss_code TEXT NOT NULL,
  loss_date TEXT NOT NULL,
  reported_date TEXT NOT NULL,
  closed_date TEXT,
  place TEXT NOT NULL,
  description TEXT NOT NULL,
  estimate_cents INTEGER,
  reserve_cents INTEGER NOT NULL,
  version INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE payments (
  id TEXT PRIMARY KEY,
  claim_id TEXT REFERENCES claims(id),
  raw_claim_id TEXT NOT NULL,
  date TEXT NOT NULL,
  payee TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  status TEXT NOT NULL,
  entered_by TEXT NOT NULL REFERENCES users(user_id),
  signed_by TEXT REFERENCES users(user_id),
  idempotency_key TEXT,
  request_hash TEXT
);

CREATE TABLE notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  claim_id TEXT NOT NULL REFERENCES claims(id),
  at TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(user_id),
  body TEXT NOT NULL,
  source_row INTEGER NOT NULL
);

CREATE TABLE history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  claim_id TEXT REFERENCES claims(id),
  at TEXT NOT NULL,
  user_id TEXT REFERENCES users(user_id),
  field TEXT NOT NULL,
  from_json TEXT,
  to_json TEXT,
  payment_id TEXT REFERENCES payments(id),
  source TEXT NOT NULL DEFAULT 'portal'
);

CREATE TABLE saved_views (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(user_id),
  name TEXT NOT NULL,
  filters_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE exceptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  claim_id TEXT REFERENCES claims(id),
  severity TEXT NOT NULL,
  title TEXT NOT NULL,
  detail TEXT NOT NULL
);

CREATE TABLE metadata (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TRIGGER history_reject_update
BEFORE UPDATE ON history
BEGIN
  SELECT RAISE(ABORT, 'history is immutable: UPDATE is not allowed');
END;

CREATE TRIGGER history_reject_delete
BEFORE DELETE ON history
BEGIN
  SELECT RAISE(ABORT, 'history is immutable: DELETE is not allowed');
END;

CREATE INDEX policies_customer ON policies(customer_id, policy_id);
CREATE INDEX claims_policy ON claims(policy_id, id);
CREATE INDEX claims_office_status_reported ON claims(office, status, reported_date, id);
CREATE INDEX claims_adjuster_status_reported ON claims(adjuster_id, status, reported_date, id);
CREATE INDEX claims_loss_date ON claims(loss_date, id);
CREATE INDEX claims_closed_date ON claims(closed_date, id);
CREATE INDEX payments_claim_date ON payments(claim_id, date, id);
CREATE INDEX payments_status_date ON payments(status, date, id);
CREATE INDEX payments_date ON payments(date, id);
CREATE UNIQUE INDEX payments_idempotency_key
  ON payments(idempotency_key)
  WHERE idempotency_key IS NOT NULL;
CREATE INDEX notes_claim_at ON notes(claim_id, at, id);
CREATE INDEX history_claim_id ON history(claim_id, id);
CREATE UNIQUE INDEX exceptions_claim_type
  ON exceptions(claim_id, type)
  WHERE claim_id IS NOT NULL;
`;

function openDatabase(databasePath) {
  const db = new DatabaseSync(databasePath);
  try {
    db.exec('PRAGMA foreign_keys = ON;');
    db.exec('PRAGMA journal_mode = WAL;');
    db.exec('PRAGMA busy_timeout = 5000;');
    db.exec('PRAGMA synchronous = NORMAL;');
    return db;
  } catch (error) {
    try {
      db.close();
    } catch {
      // Preserve the error that prevented the database from being opened.
    }
    throw error;
  }
}

function decodeUtf8(filePath) {
  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(filePath));
  } catch (error) {
    throw new Error(`Unable to read ${filePath} as UTF-8: ${error.message}`, { cause: error });
  }
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

function parseCsv(filePath) {
  const text = decodeUtf8(filePath);
  const records = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  let afterQuote = false;
  let touched = false;
  let line = 1;
  let rowLine = 1;

  function finishField() {
    row.push(field);
    field = '';
    afterQuote = false;
  }

  function finishRow() {
    finishField();
    records.push({ values: row, line: rowLine });
    row = [];
    touched = false;
  }

  for (let i = 0; i < text.length; i += 1) {
    const character = text[i];

    if (inQuotes) {
      if (character === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
          afterQuote = true;
        }
      } else if (character === '\r' && text[i + 1] === '\n') {
        field += '\r\n';
        i += 1;
        line += 1;
      } else {
        field += character;
        if (character === '\n' || character === '\r') line += 1;
      }
      touched = true;
      continue;
    }

    if (afterQuote) {
      if (character === ',') {
        finishField();
        touched = true;
        continue;
      }
      if (character === '\n' || character === '\r') {
        if (character === '\r' && text[i + 1] === '\n') i += 1;
        finishRow();
        line += 1;
        rowLine = line;
        continue;
      }
      throw new Error(`${filePath}:${line}: unexpected character after a closing quote`);
    }

    if (character === ',') {
      finishField();
      touched = true;
    } else if (character === '\n' || character === '\r') {
      if (character === '\r' && text[i + 1] === '\n') i += 1;
      finishRow();
      line += 1;
      rowLine = line;
    } else if (character === '"') {
      if (field.length !== 0) {
        throw new Error(`${filePath}:${line}: quote in an unquoted CSV field`);
      }
      inQuotes = true;
      touched = true;
    } else {
      field += character;
      touched = true;
    }
  }

  if (inQuotes) {
    throw new Error(`${filePath}:${rowLine}: unterminated quoted CSV field`);
  }
  if (touched || field.length !== 0 || row.length !== 0 || afterQuote) finishRow();
  return records;
}

function readCsv(filePath, requiredColumns) {
  const records = parseCsv(filePath);
  if (records.length === 0) throw new Error(`${filePath}: CSV file is empty`);

  const headers = records[0].values;
  const headerIndexes = new Map();
  headers.forEach((header, index) => {
    if (header.length === 0) throw new Error(`${filePath}:1: empty CSV column name`);
    if (headerIndexes.has(header)) {
      throw new Error(`${filePath}:1: duplicate CSV column ${JSON.stringify(header)}`);
    }
    headerIndexes.set(header, index);
  });
  for (const column of requiredColumns) {
    if (!headerIndexes.has(column)) {
      throw new Error(`${filePath}:1: missing required CSV column ${JSON.stringify(column)}`);
    }
  }

  return records.slice(1).map((record, recordIndex) => {
    if (record.values.length !== headers.length) {
      throw new Error(
        `${filePath}:${record.line}: expected ${headers.length} columns, found ${record.values.length}`,
      );
    }
    const row = { _line: record.line };
    headers.forEach((header, index) => {
      row[header] = record.values[index];
    });
    Object.defineProperty(row, '_record', { value: recordIndex + 2, enumerable: false });
    return row;
  });
}

function readJson(filePath) {
  try {
    return JSON.parse(decodeUtf8(filePath));
  } catch (error) {
    throw new Error(`Unable to parse JSON in ${filePath}: ${error.message}`, { cause: error });
  }
}

function where(filePath, row) {
  return row && row._line ? `${filePath}:${row._line}` : filePath;
}

function requiredText(value, description) {
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(`${description}: expected a non-empty string`);
  }
  return value;
}

function nullableText(value, description) {
  if (value === null || value === '') return null;
  return requiredText(value, description);
}

function isLeapYear(year) {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

function parseDate(value, description, allowNull = false) {
  if (allowNull && (value === null || value === '')) return null;
  if (typeof value !== 'string') throw new Error(`${description}: expected an exact date`);

  const match = /^(?:(\d{4})-(\d{2})-(\d{2})|(\d{2})\/(\d{2})\/(\d{4}))$/.exec(value);
  if (!match) {
    throw new Error(`${description}: malformed date ${JSON.stringify(value)}; expected YYYY-MM-DD or MM/DD/YYYY`);
  }

  const year = Number(match[1] || match[6]);
  const month = Number(match[2] || match[4]);
  const day = Number(match[3] || match[5]);
  const monthLengths = [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > monthLengths[month - 1]) {
    throw new Error(`${description}: invalid calendar date ${JSON.stringify(value)}`);
  }

  if (match[1]) return value;
  return `${match[6]}-${match[4]}-${match[5]}`;
}

function parseNoteTimestamp(value, description) {
  if (typeof value !== 'string') throw new Error(`${description}: expected an exact timestamp`);
  const match = /^((?:\d{4}-\d{2}-\d{2})|(?:\d{2}\/\d{2}\/\d{4})) (\d{2}):(\d{2})$/.exec(value);
  if (!match) {
    throw new Error(
      `${description}: malformed timestamp ${JSON.stringify(value)}; expected YYYY-MM-DD HH:MM or MM/DD/YYYY HH:MM`,
    );
  }
  const hour = Number(match[2]);
  const minute = Number(match[3]);
  if (hour > 23 || minute > 59) {
    throw new Error(`${description}: invalid time in timestamp ${JSON.stringify(value)}`);
  }
  const date = parseDate(match[1], description);
  return `${date}T${match[2]}:${match[3]}:00`;
}

function seedTimestamp(date, time) {
  return `${date}T${time}:00`;
}

function parseMoney(value, unit, description) {
  if ((typeof value !== 'string' && typeof value !== 'number') || value === '') {
    throw new Error(`${description}: expected a monetary amount in ${unit}`);
  }
  const text = String(value);
  let cents;

  if (unit === 'CENTS') {
    if (!/^[+-]?\d+$/.test(text)) {
      throw new Error(`${description}: malformed CENTS amount ${JSON.stringify(text)}; expected an integer`);
    }
    cents = BigInt(text);
  } else if (unit === 'USD') {
    const match = /^([+-]?)(\d+)(?:\.(\d{1,2}))?$/.exec(text);
    if (!match) {
      throw new Error(
        `${description}: malformed USD amount ${JSON.stringify(text)}; expected dollars with at most two decimals`,
      );
    }
    const wholeAndFraction = `${match[2]}${(match[3] || '').padEnd(2, '0')}`;
    cents = BigInt(wholeAndFraction);
    if (match[1] === '-') cents = -cents;
  } else {
    throw new Error(`${description}: unsupported money unit ${JSON.stringify(unit)}; expected USD or CENTS`);
  }

  if (cents > BigInt(Number.MAX_SAFE_INTEGER) || cents < BigInt(Number.MIN_SAFE_INTEGER)) {
    throw new Error(`${description}: monetary amount exceeds SQLite's safe integer range`);
  }
  return Number(cents);
}

function formatMoney(amountCents) {
  let cents = BigInt(amountCents);
  const negative = cents < 0n;
  if (negative) cents = -cents;
  const dollars = cents / 100n;
  const fraction = String(cents % 100n).padStart(2, '0');
  return `${negative ? '-' : ''}$${dollars}.${fraction}`;
}

function assertNewId(seen, id, description) {
  if (seen.has(id)) throw new Error(`${description}: duplicate ID ${JSON.stringify(id)}`);
  seen.add(id);
}

function selectSourceDirectory(rootDir) {
  const seedDir = path.join(rootDir, 'seed');
  if (SOURCE_FILES.every((file) => fs.existsSync(path.join(seedDir, file)))) return seedDir;
  if (SOURCE_FILES.every((file) => fs.existsSync(path.join(rootDir, file)))) return rootDir;

  const missing = SOURCE_FILES.filter((file) => !fs.existsSync(path.join(rootDir, file)));
  throw new Error(
    `Seed sources are incomplete. A complete ${seedDir} is preferred; flat source ${rootDir} is missing: ${missing.join(', ')}`,
  );
}

function loadSeed(sourceDir) {
  const peoplePath = path.join(sourceDir, 'people.json');
  const codesPath = path.join(sourceDir, 'codes.json');
  const customersPath = path.join(sourceDir, 'customers.csv');
  const policiesPath = path.join(sourceDir, 'policies.csv');
  const claimsPath = path.join(sourceDir, 'claims.csv');
  const paymentsPath = path.join(sourceDir, 'payments.csv');
  const notesPath = path.join(sourceDir, 'notes.csv');

  const codes = readJson(codesPath);
  if (!codes || typeof codes !== 'object' || Array.isArray(codes)) {
    throw new Error(`${codesPath}: expected a JSON object`);
  }
  for (const section of ['products', 'losses', 'claim_status', 'payment_status']) {
    if (!codes[section] || typeof codes[section] !== 'object' || Array.isArray(codes[section])) {
      throw new Error(`${codesPath}: missing or invalid ${JSON.stringify(section)} code table`);
    }
  }

  const people = readJson(peoplePath);
  if (!Array.isArray(people)) throw new Error(`${peoplePath}: expected a JSON array`);
  const users = [];
  const userIds = new Set();
  for (let index = 0; index < people.length; index += 1) {
    const person = people[index];
    const location = `${peoplePath}: array item ${index + 1}`;
    if (!person || typeof person !== 'object' || Array.isArray(person)) {
      throw new Error(`${location}: expected an object`);
    }
    const userId = requiredText(person.login, `${location} login`);
    assertNewId(userIds, userId, location);
    if (!['INTAKE', 'ADJUSTER', 'SUPERVISOR', 'AUDITOR'].includes(person.role)) {
      throw new Error(`${location}: invalid role ${JSON.stringify(person.role)}`);
    }
    const team = person.team === null ? null : requiredText(person.team, `${location} team`);
    users.push({
      user_id: userId,
      name: requiredText(person.name, `${location} name`),
      role: person.role,
      team,
      pay_limit_cents:
        person.pays_up_to_usd === null
          ? null
          : parseMoney(person.pays_up_to_usd, 'USD', `${location} pays_up_to_usd`),
      started: parseDate(person.started, `${location} started`),
      left: parseDate(person.left, `${location} left`, true),
    });
  }

  const customers = [];
  const customerIds = new Set();
  const customerRows = readCsv(customersPath, [
    'customer', 'name', 'born', 'phone', 'email', 'address', 'town', 'since',
  ]);
  for (const row of customerRows) {
    const location = where(customersPath, row);
    const customerId = requiredText(row.customer, `${location} customer`);
    assertNewId(customerIds, customerId, location);
    customers.push({
      customer_id: customerId,
      name: requiredText(row.name, `${location} name`),
      born: requiredText(row.born, `${location} born`),
      phone: row.phone,
      email: row.email,
      address: row.address,
      town: row.town,
      since: parseDate(row.since, `${location} since`),
    });
  }

  const policies = [];
  const policyIds = new Set();
  const policyRows = readCsv(policiesPath, [
    'policy', 'customer', 'office', 'product', 'insured', 'covers', 'limit_usd',
    'deductible_usd', 'premium_usd', 'start', 'end', 'ended_because',
  ]);
  for (const row of policyRows) {
    const location = where(policiesPath, row);
    const policyId = requiredText(row.policy, `${location} policy`);
    assertNewId(policyIds, policyId, location);
    const customerId = requiredText(row.customer, `${location} customer`);
    if (!customerIds.has(customerId)) throw new Error(`${location}: unknown customer ${JSON.stringify(customerId)}`);
    if (!Object.hasOwn(codes.products, row.product)) {
      throw new Error(`${location}: unknown product code ${JSON.stringify(row.product)}`);
    }
    policies.push({
      policy_id: policyId,
      customer_id: customerId,
      office: requiredText(row.office, `${location} office`),
      product: row.product,
      insured: row.insured,
      covers: requiredText(row.covers, `${location} covers`),
      limit_cents: parseMoney(row.limit_usd, 'USD', `${location} limit_usd`),
      deductible_cents: parseMoney(row.deductible_usd, 'USD', `${location} deductible_usd`),
      premium_cents: parseMoney(row.premium_usd, 'USD', `${location} premium_usd`),
      start_date: parseDate(row.start, `${location} start`),
      end_date: parseDate(row.end, `${location} end`, true),
      ended_because: nullableText(row.ended_because, `${location} ended_because`),
    });
  }
  const policyById = new Map(policies.map((policy) => [policy.policy_id, policy]));

  const claims = [];
  const claimIds = new Set();
  const claimRows = readCsv(claimsPath, [
    'claim', 'policy', 'office', 'status', 'adjuster', 'loss', 'loss_date', 'reported',
    'closed', 'place', 'what_happened', 'estimate', 'reserve', 'unit',
  ]);
  for (const row of claimRows) {
    const location = where(claimsPath, row);
    const claimId = requiredText(row.claim, `${location} claim`);
    assertNewId(claimIds, claimId, location);
    const policyId = requiredText(row.policy, `${location} policy`);
    if (!policyIds.has(policyId)) throw new Error(`${location}: unknown policy ${JSON.stringify(policyId)}`);
    const adjusterId = nullableText(row.adjuster, `${location} adjuster`);
    if (adjusterId !== null && !userIds.has(adjusterId)) {
      throw new Error(`${location}: unknown adjuster ${JSON.stringify(adjusterId)}`);
    }
    if (!Object.hasOwn(codes.claim_status, row.status)) {
      throw new Error(`${location}: unknown claim status ${JSON.stringify(row.status)}`);
    }
    if (!Object.hasOwn(codes.losses, row.loss)) {
      throw new Error(`${location}: unknown loss code ${JSON.stringify(row.loss)}`);
    }
    claims.push({
      id: claimId,
      policy_id: policyId,
      office: requiredText(row.office, `${location} office`),
      status: row.status,
      adjuster_id: adjusterId,
      loss_code: row.loss,
      loss_date: parseDate(row.loss_date, `${location} loss_date`),
      reported_date: parseDate(row.reported, `${location} reported`),
      closed_date: parseDate(row.closed, `${location} closed`, true),
      place: row.place,
      description: row.what_happened,
      estimate_cents:
        row.estimate === '' ? null : parseMoney(row.estimate, row.unit, `${location} estimate`),
      reserve_cents: parseMoney(row.reserve, row.unit, `${location} reserve`),
    });
  }

  const payments = [];
  const paymentIds = new Set();
  const paymentRows = readCsv(paymentsPath, [
    'payment', 'claim', 'date', 'payee', 'amount', 'unit', 'status', 'entered_by', 'signed_by',
  ]);
  for (const row of paymentRows) {
    const location = where(paymentsPath, row);
    const paymentId = requiredText(row.payment, `${location} payment`);
    assertNewId(paymentIds, paymentId, location);
    const rawClaimId = requiredText(row.claim, `${location} claim`);
    if (!Object.hasOwn(codes.payment_status, row.status)) {
      throw new Error(`${location}: unknown payment status ${JSON.stringify(row.status)}`);
    }
    if (!userIds.has(row.entered_by)) {
      throw new Error(`${location}: unknown entered_by user ${JSON.stringify(row.entered_by)}`);
    }
    const signedBy = nullableText(row.signed_by, `${location} signed_by`);
    if (signedBy !== null && !userIds.has(signedBy)) {
      throw new Error(`${location}: unknown signed_by user ${JSON.stringify(signedBy)}`);
    }
    payments.push({
      id: paymentId,
      claim_id: claimIds.has(rawClaimId) ? rawClaimId : null,
      raw_claim_id: rawClaimId,
      date: parseDate(row.date, `${location} date`),
      payee: requiredText(row.payee, `${location} payee`),
      amount_cents: parseMoney(row.amount, row.unit, `${location} amount`),
      status: row.status,
      entered_by: row.entered_by,
      signed_by: signedBy,
      idempotency_key: null,
      request_hash: null,
    });
  }

  const notes = [];
  const noteRows = readCsv(notesPath, ['claim', 'written', 'by', 'note']);
  for (const row of noteRows) {
    const location = where(notesPath, row);
    const claimId = requiredText(row.claim, `${location} claim`);
    if (!claimIds.has(claimId)) throw new Error(`${location}: unknown claim ${JSON.stringify(claimId)}`);
    if (!userIds.has(row.by)) throw new Error(`${location}: unknown note author ${JSON.stringify(row.by)}`);
    notes.push({
      claim_id: claimId,
      at: parseNoteTimestamp(row.written, `${location} written`),
      user_id: row.by,
      body: row.note,
      source_row: row._line,
    });
  }

  const seed = { codes, users, customers, policies, policyById, claims, payments, notes };
  const counts = sourceCounts(seed);
  validateExpectedCounts(counts, EXPECTED_SOURCE_COUNTS, 'source row count');
  return seed;
}

function sourceCounts(seed) {
  return {
    users: seed.users.length,
    customers: seed.customers.length,
    policies: seed.policies.length,
    claims: seed.claims.length,
    payments: seed.payments.length,
    notes: seed.notes.length,
  };
}

function validateExpectedCounts(actual, expected, description) {
  for (const [key, expectedCount] of Object.entries(expected)) {
    if (actual[key] !== expectedCount) {
      throw new Error(
        `${description} mismatch for ${key}: expected ${expectedCount}, found ${actual[key] ?? 0}`,
      );
    }
  }
}

function insertSeed(db, seed) {
  const insertUser = db.prepare(
    'INSERT INTO users (user_id, name, role, team, pay_limit_cents, started, left) VALUES (?, ?, ?, ?, ?, ?, ?)',
  );
  for (const row of seed.users) {
    insertUser.run(
      row.user_id, row.name, row.role, row.team, row.pay_limit_cents, row.started, row.left,
    );
  }

  const insertCustomer = db.prepare(
    'INSERT INTO customers (customer_id, name, born, phone, email, address, town, since) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  );
  for (const row of seed.customers) {
    insertCustomer.run(
      row.customer_id, row.name, row.born, row.phone, row.email, row.address, row.town, row.since,
    );
  }

  const insertPolicy = db.prepare(
    `INSERT INTO policies
      (policy_id, customer_id, office, product, insured, covers, limit_cents, deductible_cents,
       premium_cents, start_date, end_date, ended_because)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const row of seed.policies) {
    insertPolicy.run(
      row.policy_id, row.customer_id, row.office, row.product, row.insured, row.covers,
      row.limit_cents, row.deductible_cents, row.premium_cents, row.start_date, row.end_date,
      row.ended_because,
    );
  }

  const insertClaim = db.prepare(
    `INSERT INTO claims
      (id, policy_id, office, status, adjuster_id, loss_code, loss_date, reported_date,
       closed_date, place, description, estimate_cents, reserve_cents)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const row of seed.claims) {
    insertClaim.run(
      row.id, row.policy_id, row.office, row.status, row.adjuster_id, row.loss_code,
      row.loss_date, row.reported_date, row.closed_date, row.place, row.description,
      row.estimate_cents, row.reserve_cents,
    );
  }

  const insertPayment = db.prepare(
    `INSERT INTO payments
      (id, claim_id, raw_claim_id, date, payee, amount_cents, status, entered_by, signed_by,
       idempotency_key, request_hash)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const row of seed.payments) {
    insertPayment.run(
      row.id, row.claim_id, row.raw_claim_id, row.date, row.payee, row.amount_cents, row.status,
      row.entered_by, row.signed_by, row.idempotency_key, row.request_hash,
    );
  }

  const insertNote = db.prepare(
    'INSERT INTO notes (claim_id, at, user_id, body, source_row) VALUES (?, ?, ?, ?, ?)',
  );
  for (const row of seed.notes) {
    insertNote.run(row.claim_id, row.at, row.user_id, row.body, row.source_row);
  }

  const insertHistory = db.prepare(
    `INSERT INTO history (claim_id, at, user_id, field, from_json, to_json, payment_id, source)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'seed')`,
  );
  for (const claim of seed.claims) {
    insertHistory.run(
      claim.id,
      seedTimestamp(claim.reported_date, '09:00'),
      null,
      'status',
      null,
      JSON.stringify('new'),
      null,
    );
  }
  for (const payment of seed.payments) {
    if (payment.claim_id !== null) {
      insertHistory.run(
        payment.claim_id,
        seedTimestamp(payment.date, '12:00'),
        payment.entered_by,
        'payment',
        null,
        JSON.stringify(payment.id),
        payment.id,
      );
    }
    if (payment.signed_by !== null) {
      insertHistory.run(
        payment.claim_id,
        seedTimestamp(payment.date, '12:00'),
        payment.signed_by,
        'paymentApproval',
        null,
        JSON.stringify(payment.signed_by),
        payment.id,
      );
    }
  }
}

function generateExceptions(db, seed) {
  const exceptions = [];
  const seen = new Set();
  const userById = new Map(seed.users.map((user) => [user.user_id, user]));
  const netPaidByClaim = new Map();
  const netRows = db.prepare(
    `SELECT claim_id, SUM(amount_cents) AS net_cents
     FROM payments
     WHERE status = 'ISSUED' AND claim_id IS NOT NULL
     GROUP BY claim_id`,
  ).all();
  for (const row of netRows) netPaidByClaim.set(row.claim_id, row.net_cents);

  function add(type, entityType, entityId, claimId, severity, title, detail) {
    const key = `${type}\u0000${claimId === null ? `${entityType}:${entityId}` : claimId}`;
    if (seen.has(key)) throw new Error(`Duplicate generated exception ${type} for ${entityId}`);
    seen.add(key);
    exceptions.push({ type, entityType, entityId, claimId, severity, title, detail });
  }

  for (const payment of seed.payments) {
    if (payment.claim_id === null) {
      add(
        'ORPHAN_PAYMENT',
        'payment',
        payment.id,
        null,
        'critical',
        'Payment references a missing claim',
        `Payment ${payment.id} references original missing claim ${payment.raw_claim_id}; ` +
          `amount ${formatMoney(payment.amount_cents)}, status ${payment.status}, date ${payment.date}. ` +
          'No claim was fabricated and the payment remains in global paid totals.',
      );
    }
  }

  for (const claim of seed.claims) {
    if (claim.status !== 'CLOSED' && claim.adjuster_id !== null) {
      const adjuster = userById.get(claim.adjuster_id);
      if (adjuster.left !== null && adjuster.left < BUSINESS_DATE) {
        add(
          'DEPARTED_ADJUSTER',
          'claim',
          claim.id,
          claim.id,
          'warning',
          'Nonclosed claim has a departed adjuster',
          `Claim ${claim.id} is ${claim.status} and remains assigned to ${claim.adjuster_id}, ` +
            `whose last day was ${adjuster.left}. It was not auto-reassigned.`,
        );
      }
    }
  }

  for (const claim of seed.claims) {
    const policy = seed.policyById.get(claim.policy_id);
    const netPaid = netPaidByClaim.get(claim.id) || 0;
    if (netPaid > policy.limit_cents) {
      add(
        'POLICY_LIMIT_EXCEEDED',
        'claim',
        claim.id,
        claim.id,
        'critical',
        'Net issued payments exceed the policy limit',
        `Claim ${claim.id} has net ISSUED payments of ${formatMoney(netPaid)}, exceeding policy ` +
          `${policy.policy_id} limit ${formatMoney(policy.limit_cents)} by ` +
          `${formatMoney(netPaid - policy.limit_cents)}.`,
      );
    }
  }

  for (const claim of seed.claims) {
    const policy = seed.policyById.get(claim.policy_id);
    const coveredLosses = new Set(policy.covers.split(/\s+/).filter(Boolean));
    if (!coveredLosses.has(claim.loss_code)) {
      add(
        'LOSS_NOT_COVERED',
        'claim',
        claim.id,
        claim.id,
        'warning',
        'Loss is not in the policy covers',
        `Claim ${claim.id} has loss ${claim.loss_code} on ${claim.loss_date}, but policy ` +
          `${policy.policy_id} covers ${JSON.stringify(policy.covers)}.`,
      );
    }
  }

  for (const claim of seed.claims) {
    const policy = seed.policyById.get(claim.policy_id);
    if (claim.loss_date < policy.start_date ||
        (policy.end_date !== null && claim.loss_date > policy.end_date)) {
      const activeDates = policy.end_date === null
        ? `${policy.start_date} with no end date`
        : `${policy.start_date} through ${policy.end_date}, inclusive`;
      add(
        'POLICY_INACTIVE',
        'claim',
        claim.id,
        claim.id,
        'warning',
        'Loss is outside the active policy dates',
        `Claim ${claim.id} has loss date ${claim.loss_date}, outside policy ${policy.policy_id} ` +
          `inclusive active dates ${activeDates}.`,
      );
    }
  }

  for (const claim of seed.claims) {
    if (claim.status === 'CLOSED' && claim.reserve_cents !== 0) {
      add(
        'CLOSED_WITH_RESERVE',
        'claim',
        claim.id,
        claim.id,
        'warning',
        'Closed claim has a nonzero reserve',
        `Claim ${claim.id} closed on ${claim.closed_date} with reserve ` +
          `${formatMoney(claim.reserve_cents)}; the legacy reserve was preserved.`,
      );
    }
  }

  for (const claim of seed.claims) {
    const netPaid = netPaidByClaim.get(claim.id) || 0;
    if (netPaid < 0) {
      add(
        'NEGATIVE_NET_PAID',
        'claim',
        claim.id,
        claim.id,
        'warning',
        'Claim has negative net paid',
        `Claim ${claim.id} has net ISSUED payments of ${formatMoney(netPaid)}; ` +
          'negative recoveries were preserved without clamping.',
      );
    }
  }

  const insertException = db.prepare(
    `INSERT INTO exceptions (type, entity_type, entity_id, claim_id, severity, title, detail)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  );
  const counts = Object.fromEntries(Object.keys(EXPECTED_EXCEPTION_COUNTS).map((type) => [type, 0]));
  for (const exception of exceptions) {
    insertException.run(
      exception.type,
      exception.entityType,
      exception.entityId,
      exception.claimId,
      exception.severity,
      exception.title,
      exception.detail,
    );
    if (!Object.hasOwn(counts, exception.type)) {
      throw new Error(`Unexpected generated exception type ${exception.type}`);
    }
    counts[exception.type] += 1;
  }
  return counts;
}

function scalar(db, sql, ...parameters) {
  const row = db.prepare(sql).get(...parameters);
  if (!row) return undefined;
  return row[Object.keys(row)[0]];
}

function validateDatabase(db, seed, exceptionCounts) {
  const counts = sourceCounts(seed);
  for (const table of ['users', 'customers', 'policies', 'claims', 'payments', 'notes']) {
    const databaseCount = scalar(db, `SELECT COUNT(*) FROM ${table}`);
    if (databaseCount !== counts[table]) {
      throw new Error(
        `Database count mismatch for ${table}: expected ${counts[table]}, found ${databaseCount}`,
      );
    }
  }

  validateExpectedCounts(exceptionCounts, EXPECTED_EXCEPTION_COUNTS, 'exception count');
  const duplicateExceptions = db.prepare(
    `SELECT type, claim_id, COUNT(*) AS count
     FROM exceptions
     WHERE claim_id IS NOT NULL
     GROUP BY type, claim_id
     HAVING COUNT(*) > 1`,
  ).all();
  if (duplicateExceptions.length !== 0) {
    throw new Error(`Duplicate claim exceptions found: ${JSON.stringify(duplicateExceptions[0])}`);
  }

  const orphans = db.prepare(
    'SELECT id, claim_id, raw_claim_id, amount_cents FROM payments WHERE claim_id IS NULL ORDER BY id',
  ).all();
  if (orphans.length !== 1 || orphans[0].id !== 'P30440' || orphans[0].raw_claim_id !== '23-0062') {
    throw new Error(`Orphan payment validation failed: ${JSON.stringify(orphans)}`);
  }
  if (scalar(db, "SELECT COUNT(*) FROM claims WHERE id = '23-0062'") !== 0) {
    throw new Error('The missing claim 23-0062 must not be fabricated');
  }

  const foreignKeyErrors = db.prepare('PRAGMA foreign_key_check').all();
  if (foreignKeyErrors.length !== 0) {
    throw new Error(`Foreign key validation failed: ${JSON.stringify(foreignKeyErrors[0])}`);
  }
  const integrity = scalar(db, 'PRAGMA integrity_check');
  if (integrity !== 'ok') throw new Error(`SQLite integrity check failed: ${integrity}`);

  const claimHistory = scalar(
    db,
    "SELECT COUNT(*) FROM history WHERE field = 'status' AND source = 'seed'",
  );
  if (claimHistory !== counts.claims) {
    throw new Error(`Expected ${counts.claims} seed claim history events, found ${claimHistory}`);
  }
  const malformedClaimHistory = scalar(db, `
    SELECT COUNT(*) FROM (
      SELECT c.id
      FROM claims c
      LEFT JOIN history h
        ON h.claim_id = c.id AND h.field = 'status' AND h.source = 'seed'
      GROUP BY c.id
      HAVING COUNT(h.id) != 1
    )
  `);
  if (malformedClaimHistory !== 0) {
    throw new Error(`${malformedClaimHistory} claims do not have exactly one seed status event`);
  }

  const nonOrphanPayments = counts.payments - orphans.length;
  const paymentHistory = scalar(
    db,
    "SELECT COUNT(*) FROM history WHERE field = 'payment' AND source = 'seed'",
  );
  if (paymentHistory !== nonOrphanPayments) {
    throw new Error(`Expected ${nonOrphanPayments} seed payment events, found ${paymentHistory}`);
  }
  const malformedPaymentHistory = scalar(db, `
    SELECT COUNT(*) FROM (
      SELECT p.id
      FROM payments p
      LEFT JOIN history h
        ON h.payment_id = p.id AND h.field = 'payment' AND h.source = 'seed'
      WHERE p.claim_id IS NOT NULL
      GROUP BY p.id
      HAVING COUNT(h.id) != 1
    )
  `);
  if (malformedPaymentHistory !== 0) {
    throw new Error(`${malformedPaymentHistory} payments do not have exactly one seed payment event`);
  }

  const signedPayments = scalar(db, 'SELECT COUNT(*) FROM payments WHERE signed_by IS NOT NULL');
  const approvalHistory = scalar(
    db,
    "SELECT COUNT(*) FROM history WHERE field = 'paymentApproval' AND source = 'seed'",
  );
  if (approvalHistory !== signedPayments) {
    throw new Error(`Expected ${signedPayments} seed approval events, found ${approvalHistory}`);
  }

  const expectedHistory = counts.claims + nonOrphanPayments + signedPayments;
  const actualHistory = scalar(db, 'SELECT COUNT(*) FROM history');
  if (actualHistory !== expectedHistory) {
    throw new Error(`History count mismatch: expected ${expectedHistory}, found ${actualHistory}`);
  }
  if (scalar(db, 'SELECT COUNT(*) FROM payments WHERE idempotency_key IS NOT NULL') !== 0) {
    throw new Error('Legacy payment idempotency keys must remain NULL');
  }

  return {
    ...counts,
    history: actualHistory,
    exceptions: scalar(db, 'SELECT COUNT(*) FROM exceptions'),
  };
}

function insertMetadata(db, seed) {
  const insert = db.prepare('INSERT INTO metadata (key, value) VALUES (?, ?)');
  insert.run('business_date', BUSINESS_DATE);
  insert.run('source_counts', JSON.stringify(sourceCounts(seed)));
  insert.run('codes_json', JSON.stringify(seed.codes));
}

function removeSidecars(databasePath) {
  fs.rmSync(`${databasePath}-wal`, { force: true });
  fs.rmSync(`${databasePath}-shm`, { force: true });
}

function buildDatabase(rootDir = PROJECT_ROOT) {
  const root = path.resolve(rootDir);
  const sourceDir = selectSourceDirectory(root);
  const seed = loadSeed(sourceDir);
  const dataDir = path.join(root, 'data');
  const databasePath = path.join(dataDir, 'portal.sqlite');
  let temporaryPath = path.join(dataDir, `.portal-${process.pid}-${randomUUID()}.sqlite`);
  let db;
  let inTransaction = false;

  fs.mkdirSync(dataDir, { recursive: true });
  try {
    db = openDatabase(temporaryPath);
    db.exec('BEGIN IMMEDIATE;');
    inTransaction = true;
    db.exec(SCHEMA);
    insertSeed(db, seed);
    const exceptionCounts = generateExceptions(db, seed);
    const counts = validateDatabase(db, seed, exceptionCounts);
    insertMetadata(db, seed);

    if (scalar(db, "SELECT value FROM metadata WHERE key = 'business_date'") !== BUSINESS_DATE) {
      throw new Error('Business date metadata validation failed');
    }
    db.exec('COMMIT;');
    inTransaction = false;
    db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
    db.close();
    db = null;
    removeSidecars(temporaryPath);

    // Sidecars belonging to an earlier database must not be applied to the replacement.
    removeSidecars(databasePath);
    fs.renameSync(temporaryPath, databasePath);
    temporaryPath = null;
    return { path: databasePath, counts };
  } catch (error) {
    if (db) {
      if (inTransaction) {
        try {
          db.exec('ROLLBACK;');
        } catch {
          // The original build error is more useful than a rollback cleanup error.
        }
      }
      try {
        db.close();
      } catch {
        // Preserve the original build error.
      }
    }
    if (temporaryPath) {
      fs.rmSync(temporaryPath, { force: true });
      removeSidecars(temporaryPath);
    }
    throw error;
  }
}

module.exports = { BUSINESS_DATE, buildDatabase, openDatabase };
