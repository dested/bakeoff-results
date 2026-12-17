// Run by ./build. Loads the export, works out everything wrong with it, and
// fails the build if the seed cannot be read at all.

import { loadSeed } from '../server/seed.mjs';
import { diagnose } from '../server/diagnose.mjs';
import { buildDatabase } from '../server/db.mjs';
import { writeFileSync } from 'node:fs';

const t0 = Date.now();
const seed = loadSeed();
const findings = diagnose(seed);
const db = buildDatabase(seed);
const meta = db.__meta;

const problems = [
  ['people', meta.counts.people],
  ['customers', meta.counts.customers],
  ['policies', meta.counts.policies],
  ['claims', meta.counts.claims],
  ['payments', meta.counts.payments],
  ['notes', meta.counts.notes],
  ['history', meta.counts.history],
];
console.log(`build: seed read from ${meta.seedDir} in ${Date.now() - t0} ms`);
for (const [k, v] of problems) console.log(`build:   ${k.padEnd(10)} ${v}`);
if (meta.counts.quarantinedPayments) console.log(`build:   quarantined payments (no claim to hang them on): ${meta.counts.quarantinedPayments}`);

const counts = db.prepare(`SELECT
  (SELECT COUNT(*) FROM claims WHERE covered = 1) AS covered,
  (SELECT COUNT(*) FROM claims WHERE covered = 0) AS uncovered,
  (SELECT COUNT(*) FROM claims WHERE status <> 'closed') AS open,
  (SELECT COUNT(*) FROM payments WHERE status = 'waiting') AS waiting,
  (SELECT COUNT(*) FROM payments WHERE status = 'void') AS void,
  (SELECT COUNT(*) FROM claims WHERE adjuster_id IS NULL AND status <> 'closed') AS unassigned
`).get();
console.log(`build:   covered ${counts.covered}, not covered ${counts.uncovered}, open ${counts.open}, waiting for a signature ${counts.waiting}, unassigned ${counts.unassigned}`);

if (meta.counts.claims !== seed.claims.length) { console.error('build: claims did not all load'); process.exit(1); }
if (meta.counts.customers !== seed.customers.length) { console.error('build: customers did not all load'); process.exit(1); }
if (meta.counts.policies !== seed.policies.length) { console.error('build: policies did not all load'); process.exit(1); }

const bad = db.prepare("SELECT COUNT(*) AS n FROM claims WHERE loss_date IS NOT NULL AND (length(loss_date) <> 10 OR loss_date NOT LIKE '____-__-__')").get().n;
if (bad) { console.error(`build: ${bad} claims still have a date that is not YYYY-MM-DD`); process.exit(1); }
const badMoney = db.prepare('SELECT COUNT(*) AS n FROM payments WHERE typeof(amount_cents) <> \'integer\'').get().n;
if (badMoney) { console.error(`build: ${badMoney} payments are not whole cents`); process.exit(1); }

// The door needs to know who may sign in, before anybody is signed in. It reads
// this file rather than the API, so that signing in does not need a session.
const roster = seed.people.map((p) => ({
  login: p.id,
  name: p.name,
  role: p.role,
  team: p.team || null,
  pays_up_to_usd: p.pays_up_to_cents == null ? null : p.pays_up_to_cents / 100,
  started: p.started || null,
  left: p.left_on || null,
}));
const rosterPath = new URL('../web/roster.json', import.meta.url);
writeFileSync(rosterPath, JSON.stringify(roster, null, 1) + '\n');
console.log(`build:   wrote web/roster.json (${roster.length} people who may sign in)`);

console.log(`build: ${findings.length} things found wrong with the old export, all written down`);
for (const f of findings) console.log(`build:   [${f.severity}] ${f.title}`);
db.close();
console.log('build: seed is sound');
