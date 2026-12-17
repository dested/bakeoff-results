// Reads the export of the 2004 claims program and returns clean, typed rows.
// Everything the old program got wrong is normalised here, and every normalisation
// is recorded so DATA.md and the UI can talk about it honestly.

import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const projectRoot = join(here, '..');

export function seedDir() {
  const candidate = join(projectRoot, 'seed');
  return existsSync(join(candidate, 'claims.csv')) ? candidate : projectRoot;
}

function readText(name) {
  const p = join(seedDir(), name);
  if (!existsSync(p)) throw new Error(`seed file missing: ${p}`);
  return readFileSync(p, 'utf8');
}

export function parseCsv(text) {
  const rows = [];
  let field = '';
  let row = [];
  let quoted = false;
  let i = 0;
  const pushField = () => { row.push(field); field = ''; };
  const pushRow = () => { row.push(field); field = ''; if (row.length > 1 || row[0] !== '') rows.push(row); row = []; };
  while (i < text.length) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i += 2; continue; }
        quoted = false; i += 1; continue;
      }
      field += c; i += 1; continue;
    }
    if (c === '"') { quoted = true; i += 1; continue; }
    if (c === ',') { pushField(); i += 1; continue; }
    if (c === '\r') { i += 1; continue; }
    if (c === '\n') { pushRow(); i += 1; continue; }
    field += c; i += 1;
  }
  if (field !== '' || row.length) pushRow();
  if (!rows.length) return [];
  const head = rows[0].map((h) => h.trim());
  return rows.slice(1).map((r) => {
    const o = {};
    head.forEach((h, k) => { o[h] = r[k] === undefined ? '' : r[k]; });
    return o;
  });
}

// ---- normalisers -----------------------------------------------------------

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const US = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;

export function parseDate(value) {
  if (value == null) return null;
  const s = String(value).trim();
  if (!s) return null;
  let m = ISO.exec(s);
  if (m) return s;
  m = US.exec(s);
  if (m) {
    const mm = m[1].padStart(2, '0');
    const dd = m[2].padStart(2, '0');
    return `${m[3]}-${mm}-${dd}`;
  }
  // 2021-1-4 style
  m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  return null;
}

export function wasUsFormat(value) {
  return US.test(String(value == null ? '' : value).trim());
}

// `unit` on the row says whether the number is dollars or cents.
export function toCents(value, unit) {
  if (value == null || String(value).trim() === '') return null;
  const n = Number(String(value).replace(/[$,]/g, ''));
  if (!Number.isFinite(n)) return null;
  return unit === 'CENTS' ? Math.round(n) : Math.round(n * 100);
}

export function toDollars(cents) {
  if (cents == null) return '';
  return (cents / 100).toFixed(2);
}

const strip = (s) => (s == null ? '' : String(s).trim());

// ---- load ------------------------------------------------------------------

export function loadSeed() {
  const dir = seedDir();
  const people = JSON.parse(readText('people.json'));
  const codes = JSON.parse(readText('codes.json'));
  const customersRaw = parseCsv(readText('customers.csv'));
  const policiesRaw = parseCsv(readText('policies.csv'));
  const claimsRaw = parseCsv(readText('claims.csv'));
  const paymentsRaw = parseCsv(readText('payments.csv'));
  const notesRaw = parseCsv(readText('notes.csv'));

  const issues = [];
  const note = (kind, detail, extra) => issues.push({ kind, detail, ...extra });

  const peopleById = new Map();
  for (const p of people) {
    peopleById.set(p.login, {
      id: p.login,
      name: strip(p.name),
      role: strip(p.role),
      team: p.team ? strip(p.team) : null,
      paysUpToCents: p.pays_up_to_usd == null ? null : Math.round(Number(p.pays_up_to_usd) * 100),
      started: parseDate(p.started),
      leftOn: p.left ? parseDate(p.left) : null,
    });
  }

  const customers = customersRaw.map((r) => {
    const email = strip(r.email).toLowerCase();
    const phone = strip(r.phone);
    return {
      id: strip(r.customer),
      name: strip(r.name),
      born: r.born ? Number(r.born) : null,
      phone,
      email,
      address: strip(r.address),
      town: strip(r.town),
      since: parseDate(r.since),
      hasEmail: email !== '',
    };
  });

  const policies = policiesRaw.map((r) => {
    const start = parseDate(r.start);
    const end = parseDate(r.end);
    const usStart = wasUsFormat(r.start);
    const usEnd = wasUsFormat(r.end);
    if (usStart || usEnd) note('date-format', `policy ${r.policy}`, { count: 1 });
    return {
      id: strip(r.policy),
      customerId: strip(r.customer),
      office: strip(r.office),
      product: strip(r.product),
      insured: strip(r.insured),
      covers: strip(r.covers).split(/\s+/).filter(Boolean),
      limitCents: toCents(r.limit_usd, 'USD'),
      deductibleCents: toCents(r.deductible_usd, 'USD'),
      premiumCents: toCents(r.premium_usd, 'USD'),
      start,
      end: strip(r.end) === '' ? null : end,
      endedBecause: strip(r.ended_because),
      usDates: usStart || usEnd,
    };
  });

  const claims = claimsRaw.map((r) => {
    const lossDate = parseDate(r.loss_date);
    const reported = parseDate(r.reported);
    const closed = parseDate(r.closed);
    const us = wasUsFormat(r.loss_date) || wasUsFormat(r.reported) || wasUsFormat(r.closed);
    return {
      id: strip(r.claim),
      policyId: strip(r.policy),
      office: strip(r.office),
      status: strip(r.status).toLowerCase(),
      adjusterId: strip(r.adjuster) || null,
      loss: strip(r.loss),
      lossDate,
      reported,
      closed,
      place: strip(r.place),
      whatHappened: strip(r.what_happened),
      estimateCents: toCents(r.estimate, r.unit),
      reserveCents: toCents(r.reserve, r.unit),
      unit: strip(r.unit),
      usDates: us,
    };
  });

  const payments = paymentsRaw.map((r) => {
    const statusRaw = strip(r.status);
    const amount = toCents(r.amount, r.unit);
    return {
      id: strip(r.payment),
      claimId: strip(r.claim),
      date: parseDate(r.date),
      payee: strip(r.payee),
      amountCents: amount,
      status: statusRaw === 'ISSUED' ? 'paid' : statusRaw === 'HELD' ? 'waiting' : 'void',
      enteredBy: strip(r.entered_by) || null,
      signedBy: strip(r.signed_by) || null,
      kind: amount != null && amount < 0 ? 'recovery' : 'payment',
      usDate: wasUsFormat(r.date),
      idemKey: `seed:${strip(r.payment)}`,
      unit: strip(r.unit),
    };
  });

  const notes = notesRaw.map((r, i) => ({
    id: i + 1,
    claimId: strip(r.claim),
    written: strip(r.written),
    by: strip(r.by),
    note: strip(r.note),
  }));

  return { dir, codes, people: [...peopleById.values()], customers, policies, claims, payments, notes, issues };
}
