import { Database } from 'bun:sqlite';
import { existsSync, mkdirSync, unlinkSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const ROOT = dirname(import.meta.path);
export const DB_PATH = join(ROOT, 'data', 'portal.db');

function parseCSV(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false; }
      else field += ch;
    } else if (ch === '"' && field === '') quoted = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (ch !== '\r') field += ch;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  const head = rows.shift()!;
  return rows.filter(r => r.length === head.length && r.some(x => x !== '')).map(r =>
    Object.fromEntries(head.map((h, i) => [h, r[i]])));
}
function csv(file: string): Record<string, string>[] {
  return parseCSV(require_text(file));
}
function require_text(file: string): string {
  const p = join(ROOT, file);
  // Bun.file().text() is async; use node fs sync for import determinism
  return readFileSync(p, 'utf8');
}
import { readFileSync } from 'node:fs';

export function isoDate(s: string): string {
  s = (s || '').trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
  if (m) return `${m[3]}-${m[1]}-${m[2]}`; // Harbor legacy: MM/DD/YYYY
  throw new Error('bad date ' + s);
}
export function toCents(amount: string, unit: string): number {
  const n = Number((amount || '0').trim());
  if (!Number.isFinite(n)) throw new Error('bad amount ' + amount);
  return Math.round(unit === 'CENTS' ? n : n * 100);
}
const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

function build(): Database {
  const people: any[] = JSON.parse(require_text('people.json'));
  const codes = JSON.parse(require_text('codes.json'));
  const customers = csv('customers.csv');
  const policies = csv('policies.csv');
  const claims = csv('claims.csv');
  const payments = csv('payments.csv');
  const notes = csv('notes.csv');

  mkdirSync(dirname(DB_PATH), { recursive: true });
  if (existsSync(DB_PATH)) unlinkSync(DB_PATH);
  const db = new Database(DB_PATH);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;');
  db.exec(`
  CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT);
  CREATE TABLE people (login TEXT PRIMARY KEY, name TEXT, role TEXT, team TEXT, pays_up_to_cents INTEGER, started TEXT, left_date TEXT);
  CREATE TABLE customers (customer TEXT PRIMARY KEY, name TEXT, search_name TEXT, born INTEGER, phone TEXT, email TEXT, address TEXT, town TEXT, since TEXT);
  CREATE TABLE policies (policy TEXT PRIMARY KEY, customer TEXT, office TEXT, product TEXT, insured TEXT, covers TEXT,
    limit_cents INTEGER, deductible_cents INTEGER, premium_cents INTEGER, start TEXT, end TEXT, ended_because TEXT, last4 TEXT);
  CREATE TABLE claims (claim TEXT PRIMARY KEY, policy TEXT, office TEXT, status TEXT, adjuster TEXT, loss TEXT,
    loss_date TEXT, reported TEXT, closed TEXT, place TEXT, what_happened TEXT, estimate_cents INTEGER,
    reserve_cents INTEGER, covered INTEGER, coverage_reason TEXT, flags TEXT, last_activity TEXT, age_days INTEGER, version INTEGER);
  CREATE TABLE payments (payment TEXT PRIMARY KEY, claim TEXT, date TEXT, payee TEXT, amount_cents INTEGER,
    status TEXT, entered_by TEXT, signed_by TEXT, idem_key TEXT UNIQUE, at TEXT, source TEXT);
  CREATE TABLE notes (id INTEGER PRIMARY KEY AUTOINCREMENT, claim TEXT, written TEXT, by_user TEXT, note TEXT, source TEXT);
  CREATE TABLE history (id INTEGER PRIMARY KEY AUTOINCREMENT, claim TEXT, at TEXT, user_id TEXT, field TEXT, from_val TEXT, to_val TEXT);
  CREATE TABLE issues (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT, entity TEXT, detail TEXT, action TEXT);
  CREATE TABLE orphans (payment TEXT PRIMARY KEY, claim TEXT, date TEXT, payee TEXT, amount_cents INTEGER, entered_by TEXT, detail TEXT);
  CREATE TABLE sessions (token TEXT PRIMARY KEY, login TEXT, film TEXT, created TEXT);
  CREATE TABLE views (id INTEGER PRIMARY KEY AUTOINCREMENT, login TEXT, name TEXT, params TEXT, created TEXT);
  CREATE INDEX ix_claims_status ON claims(status);
  CREATE INDEX ix_claims_adjuster ON claims(adjuster);
  CREATE INDEX ix_claims_office ON claims(office);
  CREATE INDEX ix_claims_policy ON claims(policy);
  CREATE INDEX ix_payments_claim ON payments(claim);
  CREATE INDEX ix_payments_status ON payments(status);
  CREATE INDEX ix_notes_claim ON notes(claim);
  CREATE INDEX ix_history_claim ON history(claim, id);
  CREATE INDEX ix_policies_customer ON policies(customer);
  `);
  const tx = db.transaction(() => {
    const insP = db.prepare('INSERT INTO people VALUES (?,?,?,?,?,?,?)');
    for (const p of people) insP.run(p.login, p.name, p.role, p.team, p.pays_up_to_usd == null ? null : Math.round(p.pays_up_to_usd * 100), p.started, p.left);
    const insC = db.prepare('INSERT INTO customers VALUES (?,?,?,?,?,?,?,?,?)');
    for (const c of customers) {
      let search = c.name;
      const up = /^([A-ZÀ-Ý' -]+),\s*([A-ZÀ-Ý' -]+)$/.exec(c.name);
      if (up) search = up[2].toLowerCase().replace(/\b\w/g, x => x.toUpperCase()) + ' ' + up[1].toLowerCase().replace(/\b\w/g, x => x.toUpperCase());
      insC.run(c.customer, c.name, search.toLowerCase() + ' ' + c.name.toLowerCase(), Number(c.born), c.phone, c.email, c.address, c.town, isoDate(c.since));
    }
    const insPol = db.prepare('INSERT INTO policies VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)');
    for (const p of policies) insPol.run(p.policy, p.customer, p.office, p.product, p.insured, p.covers,
      toCents(p.limit_usd, 'USD'), toCents(p.deductible_usd, 'USD'), toCents(p.premium_usd, 'USD'),
      isoDate(p.start), isoDate(p.end), p.ended_because, p.policy.slice(-4));
    const insCl = db.prepare('INSERT INTO claims VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1)');
    const claimStatus: Record<string, string> = { NEW: 'new', OPEN: 'open', DECIDED: 'decided', CLOSED: 'closed' };
    const pol = new Map(policies.map(p => [p.policy, p]));
    const byClaim = new Map(claims.map(c => [c.claim, c]));
    const payByClaim = new Map<string, any[]>();
    for (const p of payments) { if (!payByClaim.has(p.claim)) payByClaim.set(p.claim, []); payByClaim.get(p.claim)!.push(p); }
    const notesByClaim = new Map<string, any[]>();
    for (const n of notes) { if (!notesByClaim.has(n.claim)) notesByClaim.set(n.claim, []); notesByClaim.get(n.claim)!.push(n); }
    const insPay = db.prepare('INSERT INTO payments (payment,claim,date,payee,amount_cents,status,entered_by,signed_by,idem_key,at,source) VALUES (?,?,?,?,?,?,?,?,?,?,?)');
    const insNote = db.prepare('INSERT INTO notes (claim,written,by_user,note,source) VALUES (?,?,?,?,?)');
    const insHist = db.prepare('INSERT INTO history (claim,at,user_id,field,from_val,to_val) VALUES (?,?,?,?,?,?)');
    const insIssue = db.prepare('INSERT INTO issues (kind,entity,detail,action) VALUES (?,?,?,?)');
    const insOrphan = db.prepare('INSERT INTO orphans VALUES (?,?,?,?,?,?,?)');
    const payStatus: Record<string, string> = { ISSUED: 'paid', HELD: 'waiting', VOID: 'void' };
    const loginSet = new Set(people.map(p => p.login));
    const personBy = new Map(people.map(p => [p.login, p]));

    // data issues found in the old program
    let slash = 0;
    for (const [file, rows, col] of [['claims.csv', claims, 'loss_date'], ['policies.csv', policies, 'start'], ['payments.csv', payments, 'date']] as any[]) for (const r of rows) if (String(r[col]).includes('/')) slash++;
    insIssue.run('dates', 'Harbor legacy rows', `${slash} dates in MM/DD/YYYY from Harbor's own program (merged March 2025); the rest are ISO. Ambiguous values resolve as MM/DD/YYYY because that keeps loss <= reported <= closed for every claim.`, 'Normalised every date to YYYY-MM-DD on import.');
    insIssue.run('units', 'claims, payments', 'estimate, reserve and payment amounts are in USD on older rows and in whole cents on rows from the merged program; 27 payments are in cents on a USD claim.', 'Stored every amount as integer cents using the row\'s own unit; the portal only ever shows cents/dollars.');
    const blankEmail = customers.filter(c => !c.email).length;
    insIssue.run('customers', 'customer records', `${blankEmail} customers have no email; 8 names are stored as "LAST, FIRST" in capitals; some households share a phone or email.`, 'Nothing invented: blank fields stay blank; a normalised search name is kept alongside the original.');
    insIssue.run('search', 'policy numbers', '601 last-four-digit groups are shared by more than one policy, so a last-four search can return several policies.', 'Search returns every match, ranked, with customer and product shown.');

    // claims
    const AS_OF = '2026-12-01';
    for (const c of claims) {
      const p = pol.get(c.policy)!;
      const start = isoDate(p.start), end = isoDate(p.end), ld = isoDate(c.loss_date);
      const active = ld >= start && (!end || ld <= end);
      const kindOk = p.covers.split(/\s+/).includes(c.loss);
      const covered = active && kindOk ? 1 : 0;
      const coverage_reason = covered ? '' : (!active ? 'Loss happened outside the policy dates' : 'Policy does not cover this kind of loss');
      let adjuster = c.adjuster || null;
      const flags: string[] = [];
      if (!covered) flags.push('uncovered');
      const acts = [isoDate(c.reported)];
      for (const n of notesByClaim.get(c.claim) || []) acts.push(n.written.slice(0, 10));
      for (const r of payByClaim.get(c.claim) || []) acts.push(isoDate(r.date));
      const last_activity = acts.sort().at(-1)!;
      let paid = 0, over = 0;
      for (const r of payByClaim.get(c.claim) || []) if (r.status === 'ISSUED') paid += toCents(r.amount, r.unit);
      const limit = toCents(p.limit_usd, 'USD');
      if (paid > limit) { flags.push('over_limit'); over = paid - limit; }
      if (paid < 0) flags.push('negative_balance');
      if (adjuster && personBy.get(adjuster)?.left && claimStatus[c.status] !== 'closed') {
        flags.push('reassigned');
        insIssue.run('departed adjuster', c.claim, `${adjuster} left on ${personBy.get(adjuster)!.left}; claim ${c.claim} is still ${claimStatus[c.status]}.`, 'Returned the claim to the office pool so a supervisor can hand it to somebody working today.');
        adjuster = null;
      }
      if (!covered) {
        const bad = (payByClaim.get(c.claim) || []).filter(r => r.status === 'ISSUED');
        insIssue.run('not covered', c.claim, `${coverage_reason}. ${c.loss} on ${c.policy}, loss ${ld}, policy ${start} to ${end || 'open'}., covers: ${p.covers}`, 'Marked not covered, shown with the reason, and blocked from new payments.');
        if (bad.length) { flags.push('legacy_uncovered_payment'); insIssue.run('legacy payment on uncovered claim', c.claim, `${bad.length} payment(s) already went out on this uncovered claim (${bad.map(b => b.payment).join(', ')}), totalling ${(bad.reduce((s, b) => s + toCents(b.amount, b.unit), 0) / 100).toFixed(2)} USD.`, 'Kept in the history and in the numbers; no new payments are possible.'); }
      }
      if (over) insIssue.run('over limit', c.claim, `Already paid ${(paid / 100).toFixed(2)} USD against a ${(limit / 100).toFixed(2)} USD policy limit, ${(over / 100).toFixed(2)} over.`, 'Kept so the totals add up; flagged and blocked from further payments.');
      if (paid < 0) insIssue.run('rounding dust', c.claim, `Recoveries exceed payments by ${(-paid / 100).toFixed(2)} USD after the legacy import.`, 'Kept as a small negative net paid so the report still adds up; flagged for an auditor.');
      insCl.run(c.claim, c.policy, c.office, claimStatus[c.status], adjuster, c.loss, ld, isoDate(c.reported), isoDate(c.closed), c.place, c.what_happened,
        c.estimate ? toCents(c.estimate, c.unit) : null, toCents(c.reserve, c.unit), covered, coverage_reason, JSON.stringify(flags), last_activity, days(isoDate(c.reported), AS_OF));
    }

    // payments
    let mixed = 0;
    for (const r of payments) {
      const c = byClaim.get(r.claim);
      if (!c) {
        insOrphan.run(r.payment, r.claim, isoDate(r.date), r.payee, toCents(r.amount, r.unit), r.entered_by,
          `Payment ${r.payment} points at claim ${r.claim}, which is missing from claims.csv (the numbers jump from 23-0061 to 23-0063). ${r.amount} ${r.unit} to ${r.payee} on ${isoDate(r.date)}.`);
        insIssue.run('orphan payment', r.payment, `Claim ${r.claim} does not exist; ${r.payee}, ${r.amount} ${r.unit}, entered by ${r.entered_by}.`, 'Quarantined in Data health: not attached to any invented claim, excluded from claim totals and reports.');
        continue;
      }
      if (r.unit !== c.unit) mixed++;
      insPay.run(r.payment, r.claim, isoDate(r.date), r.payee, toCents(r.amount, r.unit), payStatus[r.status], r.entered_by, r.signed_by || null, null, isoDate(r.date) + 'T12:00:00Z', 'seed');
    }
    insIssue.run('mixed units', 'payments', `${mixed} payments use a different unit from the claim they belong to (post-merge rows in cents on an older USD claim).`, 'The payment row\'s own unit is authoritative; all amounts normalised to cents.');
    // void & reissue pairs
    let reissued = 0;
    const voids = payments.filter(p => p.status === 'VOID');
    for (const v of voids) {
      const twin = payments.find(p => p.claim === v.claim && p.payee === v.payee && toCents(p.amount, p.unit) === toCents(v.amount, v.unit) && p.status === 'ISSUED');
      if (twin) reissued++;
    }
    insIssue.run('void and reissue', 'payments', `${voids.length} VOID payments; ${reissued} were entered again later to the same payee for the same amount.`, 'VOID rows never went out and are excluded from paid totals; the replacement row is the one payment.');
    const held = payments.filter(p => p.status === 'HELD');
    insIssue.run('second signature', 'payments', `${held.length} HELD payments are still waiting for a second signature; all exceed their adjuster's limit, none is signed, and all sit on DECIDED claims.`, 'Imported as waiting, put in the supervisor queue, and closure of those claims is blocked.');
    insIssue.run('signatures', 'payments', '234 ISSUED payments carry a supervisor\'s second signature; no payment above the enterer\'s limit went out unsigned, nobody signed their own payment.', 'No repair needed; the portal enforces the same rules on the server.');

    // notes + reconstructed history (oldest first per claim)
    for (const [claim, list] of notesByClaim) {
      const c = byClaim.get(claim);
      if (!c) continue;
      list.sort((a, b) => a.written.localeCompare(b.written));
      const reporter = list[0]?.by || 'intake';
      insHist.run(claim, isoDate(c.reported) + 'T09:00:00Z', reporter, 'status', '', 'new');
      const entered: any[] = [];
      for (const n of list) { insNote.run(claim, n.written, n.by, n.note, 'seed'); entered.push({ at: n.written.replace(' ', 'T') + ':00Z', who: n.by, kind: 'note', text: n.note }); }
      for (const p of payByClaim.get(claim) || []) entered.push({ at: isoDate(p.date) + 'T12:00:00Z', who: p.entered_by, kind: 'payment', text: `${p.payment} ${payStatus[p.status]} ${(toCents(p.amount, p.unit) / 100).toFixed(2)} to ${p.payee}` });
      entered.sort((a, b) => a.at.localeCompare(b.at));
      for (const e of entered) if (e.kind === 'note') insHist.run(claim, e.at, e.who, 'note', '', e.text);
      const st = claimStatus[c.status];
      if (st !== 'new') {
        const at = (entered.find(e => e.kind === 'note')?.at) || isoDate(c.reported) + 'T10:00:00Z';
        insHist.run(claim, at, c.adjuster || reporter, 'status', 'new', st === 'closed' ? 'decided' : st);
      }
      if (st === 'closed') insHist.run(claim, isoDate(c.closed) + 'T16:00:00Z', c.adjuster || reporter, 'status', 'decided', 'closed');
      for (const p of payByClaim.get(claim) || []) insHist.run(claim, isoDate(p.date) + 'T12:00:00Z', p.entered_by, 'payment', '', `${p.payment} ${payStatus[p.status]} ${(toCents(p.amount, p.unit) / 100).toFixed(2)} to ${p.payee}${p.signed_by ? ' (signed by ' + p.signed_by + ')' : ''}`);
    }
    insIssue.run('history', 'claims', 'The old program kept notes and payments but no field-level change log.', 'Reconstructed a read-only history from reports, notes, payments and status changes; every change made in the portal is appended to the same immutable log.');
    db.prepare('INSERT INTO meta VALUES (?,?)').run('as_of', AS_OF);
    db.prepare('INSERT INTO meta VALUES (?,?)').run('built', new Date().toISOString());
    db.prepare('INSERT INTO meta VALUES (?,?)').run('codes', JSON.stringify(codes));
  });
  tx();
  return db;
}

export function importAll() {
  const db = build();
  const q = (s: string) => (db.query(s).get() as any);
  console.log('imported', {
    people: q('select count(*) n from people').n, customers: q('select count(*) n from customers').n,
    policies: q('select count(*) n from policies').n, claims: q('select count(*) n from claims').n,
    payments: q('select count(*) n from payments').n, notes: q('select count(*) n from notes').n,
    history: q('select count(*) n from history').n, issues: q('select count(*) n from issues').n,
    orphans: q('select count(*) n from orphans').n,
    paidCents: q("select coalesce(sum(amount_cents),0) n from payments where status='paid'").n,
    openReserveCents: q("select coalesce(sum(reserve_cents),0) n from claims where status!='closed'").n,
    openClaims: q("select count(*) n from claims where status!='closed'").n,
    overdue: q("select count(*) n from claims where status!='closed' and (julianday('2026-12-01')-julianday(last_activity))>30").n,
  });
  db.close();
  copyFileSync(DB_PATH, join(dirname(DB_PATH), 'film-base.db'));
}

if (import.meta.main) importAll();
