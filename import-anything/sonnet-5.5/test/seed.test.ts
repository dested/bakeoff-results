// The ten files in seed/, read and checked line by line. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Book } from '../engine/book.ts'
import { readSheet } from '../engine/read.ts'
import { buildRows } from '../engine/rows.ts'
import { Workspace } from '../server/workspace.ts'

const load = (file: string) => {
  const sheet = readSheet(readFileSync(new URL(`../seed/${file}`, import.meta.url)))
  return { sheet, rows: buildRows(sheet, {}) }
}

interface Expect {
  file: string
  rows: number
  customers: number
  /** line → field, for every row that must wait */
  waiting: Record<number, string>
  records: Record<number, Record<string, unknown>>
}

const EXPECT: Expect[] = [
  {
    file: 'Halfmoon Yoga - Sheet1.csv',
    rows: 620,
    customers: 605,
    waiting: {
      5: 'email', 9: 'phone', 150: 'phone', 169: 'phone', 179: 'phone', 187: 'street', 231: 'phone', 249: 'street',
      309: 'email', 311: 'phone', 481: 'phone', 494: 'street', 550: 'phone', 555: 'email', 607: 'phone',
    },
    records: {
      // zip lost its leading zero, date became a day number
      3: {
        name: 'Elaine Tran', email: 'elainetran54@post.example', phone: '5559093267', street: '1977 Ridge Rd', city: 'Harrow Landing',
        postcode: '04163', since: '2014-04-27', owesCents: 0, mayEmail: true, extra: { Class: 'Tue 6pm', 'Careful with': 'Left knee' },
      },
      620: { name: 'Judith Dahlberg', postcode: '04107', since: '2022-09-18', mayEmail: false, extra: {} },
    },
  },
  {
    file: 'Kundenliste Bootsverleih Ahlsee.csv',
    rows: 240,
    customers: 235,
    waiting: { 45: 'email', 106: 'since', 115: 'email', 163: 'since', 217: 'email' },
    records: {
      5: {
        name: 'Käthe Lorenzen', email: 'kathe_lorenzen54@seepost.example', phone: '0555/6164748', street: 'Schulstraße 134',
        city: 'Süderbrück', postcode: '29516', since: '2020-03-16', owesCents: 0, mayEmail: false, extra: { 'Kd-Nr': '4247', Boot: 'Kajak' },
      },
      72: { name: 'Gesine Thießen', city: 'Ahlsee', since: '2021-09-09' },
    },
  },
  {
    file: 'bramble nursery customers.csv',
    rows: 158,
    customers: 156,
    waiting: { 141: 'email', 295: 'email' },
    records: {
      // one cell holds the whole address
      2: {
        name: 'Steve Amundsen', email: 'steveamundsen@orrinnet.example', phone: '+1 555 364 7786', street: '256 Creamery Rd',
        city: 'Little Sedge', postcode: '04033', since: '2019-05-08', owesCents: 16223, mayEmail: null, extra: {},
      },
    },
  },
  {
    file: 'copperleaf_report_FINAL(2).csv',
    rows: 331,
    customers: 328,
    waiting: { 47: 'email', 242: 'email', 315: 'email' },
    records: {
      60: { name: 'Cheryl Conklin', owesCents: 104897, since: '2012-07-12' },
      75: { name: 'Bonnie Robichaud', owesCents: -2118, since: '2012-06-27', postcode: '04107', extra: { Piece: 'Cuckoo, loud' } },
    },
  },
  {
    file: 'fern-and-fable-books.csv',
    rows: 184,
    customers: 179,
    waiting: { 57: 'email', 91: 'email', 102: 'email', 171: 'name', 185: 'email' },
    records: {
      8: {
        name: 'Stella McAvoy', email: 'stella.mcavoy@shoreline.example', phone: '(555) 956-6075', street: '1113 Main St',
        city: 'Harrow Landing', postcode: '04163', since: '2017-11-02', owesCents: 2425, mayEmail: true,
        extra: { 'Favourite shelf': 'Anything with a dog in it' },
      },
    },
  },
  {
    file: 'members.csv',
    rows: 506,
    customers: 502,
    waiting: { 67: 'email', 154: 'email', 285: 'email', 354: 'email' },
    records: {
      4: {
        name: "Duane O'Brien", email: null, phone: '555-322-4333', street: '1792 Minnow Ln', city: 'Little Sedge', postcode: '04033',
        since: '2013-06-25', owesCents: null, mayEmail: null, extra: { 'Column 1': 'M25046', 'Column 9': 'C2' },
      },
    },
  },
  {
    file: 'old mill bakery.csv',
    rows: 412,
    customers: 406,
    waiting: { 161: 'email', 183: 'email', 235: 'email', 246: 'email', 350: 'email', 406: 'email' },
    records: {
      20: { name: 'Bruce Ledbetter', owesCents: 187276, since: '2017-11-15', extra: { Usual: 'Country loaf', 'Last in': '01/19/26' } },
      25: { name: 'Craig St. Pierre', since: '2021-07-03', postcode: '04033' },
    },
  },
  {
    file: 'pocket_twine_customers_2026.csv',
    rows: 1951,
    customers: 1844,
    waiting: { 399: 'email', 1073: 'email', 1093: 'email', 1770: 'email', 1879: 'email' },
    records: {
      // a comma inside the address that nobody quoted
      122: {
        name: 'Jackie St. Pierre', phone: '555.319.4047', street: '161 Cove View Dr, Apt 10', city: 'Birchmere', postcode: '04107',
        since: '2022-12-28', owesCents: 0, mayEmail: false, extra: { DEPT: 'Rope', TYPE: 'Trade' },
      },
      662: { name: 'Wade Bondarenko', since: '2025-07-03', owesCents: 9939, mayEmail: true },
    },
  },
  {
    file: 'saltbox-accounts-export.csv',
    rows: 275,
    customers: 269,
    waiting: { 15: 'since', 18: 'email', 57: 'email', 91: 'since', 94: 'since', 129: 'since' },
    records: {
      // day first, accounting money, and a column that asks the opposite question
      5: {
        name: 'Melissa Drummond', since: '2011-03-12', owesCents: 105414, mayEmail: false, extra: { 'Last order': '04/07/2025', Wood: 'Pine' },
      },
      13: { name: 'Steve Van Dyke', phone: null, owesCents: -5991, mayEmail: null },
    },
  },
  {
    file: 'the long table.csv',
    rows: 379,
    customers: 362,
    waiting: { 52: 'email', 127: 'email', 136: 'name', 169: 'email', 331: 'name' },
    records: {
      5: {
        name: 'Lillian Kellerman', email: 'lilliankellerman70@shoreline.example', phone: '555 757 7928', since: '2013-08-03',
        owesCents: 0, mayEmail: false, extra: { table: 'Window', eats: 'No nuts' },
      },
    },
  },
]

for (const e of EXPECT) {
  test(e.file, () => {
    const { rows } = load(e.file)
    assert.equal(rows.length, e.rows, 'rows with a customer in them')
    const waiting = Object.fromEntries(rows.filter((r) => r.problems.length).map((r) => [r.line, r.problems[0].field]))
    assert.deepEqual(waiting, Object.fromEntries(Object.entries(e.waiting)))
    for (const [line, want] of Object.entries(e.records)) {
      const row = rows.find((r) => r.line === +line)
      assert.ok(row, `line ${line} is a customer`)
      for (const [field, value] of Object.entries(want)) assert.deepEqual((row.values as any)[field], value, `line ${line} ${field}`)
    }
    const book = new Book()
    const good = rows.filter((r) => !r.problems.length)
    const first = book.add(good, 'a', 1)
    assert.equal(book.customers.size, e.customers)
    assert.equal(first.added.length, e.customers)
    // the same file again changes nothing and doubles nobody
    const again = book.add(load(e.file).rows.filter((r) => !r.problems.length), 'b', 2)
    assert.equal(again.added.length, 0)
    assert.equal(again.changed.length, 0)
    assert.equal(book.customers.size, e.customers)
  })
}

test('old mill bakery: the money adds up to the file’s own total line', () => {
  const { sheet, rows } = load('old mill bakery.csv')
  assert.equal(sheet.claimed?.count, 412)
  assert.equal(sheet.claimed?.sum, 3099156)
  assert.equal(rows.reduce((sum, r) => sum + (r.values.owesCents ?? 0), 0), 3099156)
})

test('copperleaf: titles, page headings and the end line are not customers', () => {
  const kinds: Record<string, number> = {}
  for (const r of load('copperleaf_report_FINAL(2).csv').sheet.records) kinds[r.kind] = (kinds[r.kind] ?? 0) + 1
  assert.deepEqual(kinds, { title: 3, blank: 8, header: 1, row: 331, page: 6, repeat: 6, end: 1 })
})

test('later lines win, capitals and spaces do not make a second person', () => {
  const book = new Book()
  book.add(load('the long table.csv').rows.filter((r) => !r.problems.length), 'a', 1)
  const jack = book.list().filter((c) => c.email === 'jack_marquardt@lakemail.example')
  assert.equal(jack.length, 1)
  assert.equal(jack[0].name, 'Jack Marquardt')
  assert.equal(jack[0].owesCents, 5427)
  assert.equal(jack[0].phone, '555 476 1780')
})

test('every file into one book, then taken back one at a time, restores it exactly', () => {
  const book = new Book()
  const snapshot = () => JSON.stringify(book.list().sort((a, b) => a.id - b.id))
  const before: string[] = []
  let seq = 1
  for (const e of EXPECT) {
    before.push(snapshot())
    book.add(load(e.file).rows.filter((r) => !r.problems.length), e.file, seq++)
  }
  for (const e of [...EXPECT].reverse()) {
    book.remove((s) => s.imp === e.file)
    assert.equal(snapshot(), before.pop(), `after taking back ${e.file}`)
  }
  assert.equal(book.customers.size, 0)
})

test('import, put a row right, send again, take back', () => {
  const ws = new Workspace()
  const bytes = readFileSync(new URL('../seed/old mill bakery.csv', import.meta.url))
  const imp = ws.create('old mill bakery.csv', bytes)
  assert.equal(ws.summary(imp.id).rows, 412)
  assert.equal(ws.summary(imp.id).waiting.length, 6)
  assert.equal(ws.book.customers.size, 0)
  assert.deepEqual(ws.commit(imp.id), { added: 406, changed: 0, waiting: 6 })
  ws.fix(imp.id, 161, { email: 'aaronclaiborne@shoreline.example' })
  assert.deepEqual(ws.commit(imp.id), { added: 1, changed: 0, waiting: 5 })
  const twice = ws.create('again.csv', bytes)
  assert.deepEqual(ws.commit(twice.id), { added: 0, changed: 0, waiting: 6 })
  ws.undo(twice.id)
  assert.equal(ws.book.customers.size, 407)
  ws.undo(imp.id)
  assert.equal(ws.book.customers.size, 0)
})
