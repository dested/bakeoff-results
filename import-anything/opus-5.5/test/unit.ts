// npm test: the ten files, and what has to hold for all of them. Customers are compared one by one in test/seeds.py.
import { readFileSync, existsSync } from 'node:fs'
import { Shop } from '../server/shop.ts'

const FILES: Record<string, { rows: number; waits: number[]; people: number; has?: Record<string, unknown> }> = {
  'Halfmoon Yoga - Sheet1.csv': { rows: 620, waits: [5, 9, 150, 169, 179, 187, 231, 249, 309, 311, 481, 494, 550, 555, 607], people: 605, has: { name: 'Noreen Birdsall', since: '2011-03-07', postcode: '04188', owesCents: 3758, mayEmail: true } },
  'Kundenliste Bootsverleih Ahlsee.csv': { rows: 240, waits: [45, 106, 115, 163, 217], people: 235, has: { name: 'Dörte Dähne', since: '2023-02-21', owesCents: 165699, street: 'Birkenweg 73' } },
  'bramble nursery customers.csv': { rows: 158, waits: [141, 295], people: 156, has: { name: 'Steve Amundsen', street: '256 Creamery Rd', city: 'Little Sedge', postcode: '04033', since: '2019-05-08' } },
  'copperleaf_report_FINAL(2).csv': { rows: 331, waits: [47, 242, 315], people: 328, has: { name: 'Zoë Colfax', since: '2018-04-26' } },
  'fern-and-fable-books.csv': { rows: 184, waits: [57, 91, 102, 171, 185], people: 179, has: { name: 'Joseph Fairbanks', owesCents: -8830, street: '563 Icehouse Rd' } },
  'members.csv': { rows: 506, waits: [67, 154, 285, 354], people: 502, has: { name: 'Karl Achterberg', since: '2024-03-25', street: '683 Orchard St', city: 'Orrin Falls' } },
  'old mill bakery.csv': { rows: 412, waits: [161, 183, 235, 246, 350, 406], people: 406, has: { name: 'Craig St. Pierre', since: '2021-07-03', owesCents: 18771 } },
  'pocket_twine_customers_2026.csv': { rows: 1951, waits: [399, 1073, 1093, 1770, 1879], people: 1844, has: { name: 'Sarah Huang', street: '398 Stone Bridge Rd, Apt 8', city: 'Birchmere', since: '2013-12-06', owesCents: 17984 } },
  'saltbox-accounts-export.csv': { rows: 275, waits: [15, 18, 57, 91, 94, 129], people: 269, has: { name: 'Steve Van Dyke', since: '2022-05-10', owesCents: -5991, mayEmail: null } },
  'the long table.csv': { rows: 379, waits: [52, 127, 136, 169, 331], people: 362, has: { name: 'Beatriz Michaud', phone: '555 942 9996', since: '2017-01-20', owesCents: 5969 } },
}
let bad = 0
const is = (what: string, got: unknown, want: unknown) => { if (JSON.stringify(got) !== JSON.stringify(want)) { bad++; console.log(`  not right: ${what}\n    got  ${JSON.stringify(got)}\n    want ${JSON.stringify(want)}`) } }
const read = (f: string) => readFileSync(new URL(`../seed/${f}`, import.meta.url))

const all = new Shop()
let sum = 0
for (const [f, w] of Object.entries(FILES)) {
  const shop = new Shop()
  const id = shop.bring(f, read(f))
  const r = shop.get(id).report()
  is(`${f}: rows`, r.rows, w.rows)
  is(`${f}: waiting lines`, r.waiting.map((x) => x.line), w.waits)
  is(`${f}: nothing in the book before commit`, shop.book.size, 0)
  const c = shop.commit(id)
  is(`${f}: commit`, c, { added: w.people, changed: 0, waiting: w.waits.length })
  const p = shop.view(id).done
  is(`${f}: adds up`, p.added + p.joined + r.waiting.length, w.rows)
  if (w.has) {
    const one = shop.book.customers().find((x) => x.name === w.has!.name)
    is(`${f}: ${w.has.name}`, one && Object.fromEntries(Object.keys(w.has).map((k) => [k, one[k as 'name']])), w.has)
  }
  const before = JSON.stringify(shop.book.customers())
  const again = shop.bring(f, read(f))
  is(`${f}: twice`, shop.commit(again), { added: 0, changed: 0, waiting: w.waits.length })
  is(`${f}: twice, same book`, JSON.stringify(shop.book.customers()), before)
  shop.undo(again)
  is(`${f}: second one taken back`, JSON.stringify(shop.book.customers()), before)
  shop.undo(id)
  is(`${f}: taken back`, shop.book.size, 0)
  all.commit(all.bring(f, read(f)))
  sum += w.people
}
is('all ten in one book', all.book.size, sum)
const plain = () => JSON.stringify(all.book.customers().map(({ id, ...c }) => JSON.stringify(c)).sort())
const whole = plain()
all.undo('i4'); all.commit('i4')
is('one taken back and put back', plain() === whole, true)

// The file's own total at its foot.
const mill = all.get('i7')
is('the bakery adds up to its own total', [mill.claims().customers, mill.claims().owes], [mill.rows.length, mill.owed()])

// Putting right, a second commit, and undo over two imports that share somebody.
const csv = (s: string) => Buffer.from(s)
const s = new Shop()
const a = s.bring('a.csv', csv('Name,Email,Phone,Balance\nAnn Lee,ann@x.example,555-111-2222,5.00\nBo Ray,bo@@x.example,,1.00\nann LEE,ANN@x.example,,7.50\nCy Fox,,555-333-4444,\n'))
is('a: commit', s.commit(a), { added: 2, changed: 0, waiting: 1 })
is('a: further down wins', s.book.customers()[0].owesCents, 750)
s.type(a, [{ line: 3, typed: { email: 'bo@x' } }])
is('a: still waits', s.rowState(a, 3).waiting, true)
s.type(a, [{ line: 3, typed: { email: 'bo@x.example' } }])
is('a: second commit', s.commit(a), { added: 1, changed: 0, waiting: 0 })
const then = JSON.stringify(s.book.customers())
const b = s.bring('b.csv', csv('Name,Phone,Balance,Dog\nCy Fox,(555) 333-4444,9.00,Rex\nNew Guy,555-999-0000,,\n'))
is('b: commit', s.commit(b), { added: 1, changed: 1, waiting: 0 })
s.undo(b)
is('b: taken back', JSON.stringify(s.book.customers()), then)
s.commit(b); s.undo(a)
is('a taken back under b', s.book.customers().map((c) => [c.name, c.owesCents]), [['Cy Fox', 900], ['New Guy', null]])

// A book that is kept comes back the same.
const keep = `/tmp/foxglove-test-${process.pid}.journal`
const k1 = new Shop(keep)
k1.commit(k1.bring('the long table.csv', read('the long table.csv')))
k1.type('i1', [{ line: 136, typed: { name: 'Heidi Coburn' } }]); k1.commit('i1')
const k2 = new Shop(keep)
is('kept book', JSON.stringify(k2.book.customers()), JSON.stringify(k1.book.customers()))
k2.undo('i1')
is('undo after a restart', k2.book.size, 0)
if (existsSync(keep)) (await import('node:fs')).unlinkSync(keep)

console.log(bad ? `${bad} not right` : 'All right.')
process.exit(bad ? 1 : 0)
