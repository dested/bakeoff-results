// What DATA.md says about the old data, checked against the files and against what ./build made of them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { parseCsv } from '../server/csv.ts';
import { importSeed } from '../server/import.ts';

const dir = mkdtempSync(join(tmpdir(), 'harbor-data-'));
const result = importSeed('seed', join(dir, 'x.db'));
const db = new DatabaseSync(join(dir, 'x.db'));
test.after(() => { db.close(); rmSync(dir, { recursive: true, force: true }); });
const csv = f => parseCsv(readFileSync(`seed/${f}.csv`, 'utf8'));
const all = (sql, ...a) => db.prepare(sql).all(...a);
const one = (sql, ...a) => Object.values(db.prepare(sql).get(...a))[0];

test('every row of every file is in', () => {
  assert.deepEqual(result.counts, { people: 24, customers: 2400, policies: 3950, claims: 1150, payments: 1233, notes: 9592 });
});
test('every estimate is the figure its adjuster wrote in the notes, so no unit label is wrong', () => {
  for (const c of all('SELECT id, estimateCents e FROM claims WHERE estimateCents IS NOT NULL')) {
    const said = all('SELECT text FROM notes WHERE claimId = ?', c.id).flatMap(n => [...n.text.matchAll(/\$([\d,]+(?:\.\d\d)?)/g)].map(m => Math.round(+m[1].replace(/,/g, '') * 100)));
    assert.ok(said.includes(c.e), `${c.id}: ${c.e} is not in its notes`);
  }
});
test('every payment is the figure in the notes, but the one whose claim is missing', () => {
  const silent = all('SELECT id, claimId, amountCents a FROM payments').filter(p => !all('SELECT text FROM notes WHERE claimId = ?', p.claimId).some(n => [...n.text.matchAll(/\$([\d,]+(?:\.\d\d)?)/g)].some(m => Math.round(+m[1].replace(/,/g, '') * 100) === Math.abs(p.a))));
  assert.deepEqual(silent.map(p => p.id), ['P30440']);
});
test('the month comes first in the dates with slashes', () => {
  const slashed = ['policies', 'claims', 'payments'].flatMap(f => csv(f).flatMap(r => Object.values(r))).filter(v => /^\d\d\/\d\d\/\d{4}$/.test(v));
  assert.equal(slashed.length, 1328);
  assert.ok(Math.max(...slashed.map(s => +s.slice(0, 2))) === 12 && Math.max(...slashed.map(s => +s.slice(3, 5))) === 31);
  assert.equal(one('SELECT count(*) FROM customers c WHERE since <> (SELECT min(start) FROM policies WHERE customerId = c.id)'), 0);
});
test('nobody paid over their limit alone, and nobody signed for themselves', () => {
  assert.equal(one(`SELECT count(*) FROM payments p JOIN people e ON e.id = p.enteredBy WHERE p.status = 'paid' AND p.amountCents > e.limitCents AND p.signedBy IS NULL`), 0);
  assert.equal(one('SELECT count(*) FROM payments WHERE signedBy = enteredBy'), 0);
});
test('what was found', () => {
  assert.deepEqual(result.issues, { twice: 46, namesake: 5, email: 5, 'closed-reserve': 23, 'paid-not-covered': 2, 'over-limit': 6, left: 9, 'open-not-covered': 18, 'same-loss': 4, nobody: 26, 'no-claim': 1, dates: 1, units: 1, phones: 1, voids: 1 });
  assert.equal(one(`SELECT count(*) FROM claims WHERE status = 'closed' AND reserveCents <> 0`), 0);
  assert.equal(one(`SELECT count(*) FROM history WHERE field = 'reserveCents' AND "to" = '0'`), 23);
  assert.equal(one(`SELECT count(*) FROM history WHERE field = 'phone'`), 20, 'every phone that was written differently has its line');
});
test('history, notes and payments cannot be rewritten, not even by somebody who opens the file', () => {
  assert.throws(() => db.exec(`UPDATE history SET "to" = '1' WHERE id = 1`), /cannot be changed/);
  assert.throws(() => db.exec('DELETE FROM history WHERE id = 1'), /cannot be removed/);
  assert.throws(() => db.exec(`UPDATE notes SET text = 'x' WHERE id = 1`), /cannot be changed/);
  assert.throws(() => db.exec(`UPDATE payments SET amountCents = 1 WHERE id = 'P30118'`), /cannot be rewritten/);
  assert.throws(() => db.exec(`UPDATE payments SET status = 'void' WHERE id = 'P30118'`), /is settled/);
  assert.throws(() => db.exec(`UPDATE payments SET signedBy = NULL WHERE id = 'P30119'`), /is settled/);
  assert.throws(() => db.exec(`INSERT OR REPLACE INTO notes (id, claimId, at, "by", text) SELECT id, claimId, at, "by", 'x' FROM notes WHERE id = 1`), /cannot be changed/);
  assert.throws(() => db.exec(`INSERT OR REPLACE INTO payments SELECT * FROM payments WHERE id = 'P30118'`), /cannot be rewritten/);
});
test('rows taken off the end, or changed with the guards taken out, are missed', async () => {
  const { Store } = await import('../server/store.ts');
  const path = join(dir, 'y.db'); importSeed('seed', path);
  const raw = new DatabaseSync(path), check = () => { const s = new Store(path), r = s.checkHistory(); s.close(); return r; };
  assert.equal(check().ok, true);
  raw.exec('DROP TRIGGER notes_fixed'); raw.exec(`UPDATE notes SET text = text || '.' WHERE id = 5000`);
  assert.equal(check().brokenAt, 'note 5000');
  raw.exec('DROP TRIGGER notes_fixed'); raw.exec(`UPDATE notes SET text = substr(text, 1, length(text) - 1) WHERE id = 5000`); assert.equal(check().ok, true);
  assert.throws(() => raw.exec(`UPDATE payments SET status = 'void', why = 'Taken back by x' WHERE id = 'P30118'`), /is settled/, 'a payment of another day cannot be taken back');
  raw.exec('DROP TRIGGER payments_fixed'); raw.exec(`UPDATE payments SET amountCents = amountCents + 1 WHERE id = 'P30118'`);
  assert.equal(check().brokenAt, 'a payment from the old program');
  raw.exec('DROP TRIGGER payments_fixed'); raw.exec(`UPDATE payments SET amountCents = amountCents - 1 WHERE id = 'P30118'`); assert.equal(check().ok, true);
  raw.exec('DROP TRIGGER history_kept'); raw.exec('DELETE FROM history WHERE id = (SELECT max(id) FROM history)');
  assert.equal(check().ok, false);
  raw.close();
});
test('a file from before the notes were sealed still opens, and is sealed', async () => {
  const { Store } = await import('../server/store.ts'), path = join(dir, 'z.db'); importSeed('seed', path);
  const raw = new DatabaseSync(path);
  raw.exec(`DROP TRIGGER notes_once; DROP TRIGGER notes_fixed; DROP TRIGGER notes_kept; ALTER TABLE notes DROP COLUMN hash; ALTER TABLE notes DROP COLUMN reached; ALTER TABLE claims DROP COLUMN asked; ALTER TABLE claims DROP COLUMN refused; DROP TABLE parties`); raw.close();
  const s = new Store(path); assert.equal(s.checkHistory().ok, true); assert.equal(s.claims.size, 1150); s.close();
});
