// The same shop, exported by a different old system, must give the same customers.
// Each seed file is read, written out again with its dates, money, yes/no answers, names,
// encoding or separator in another common form, and read once more.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { readSheet } from '../engine/read.ts'
import { buildRow, type Row } from '../engine/rows.ts'
import { Book } from '../engine/book.ts'

const seed = fileURLToPath(new URL('../seed/', import.meta.url))

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const parts = (iso: string) => iso.split('-').map(Number) as [number, number, number]
const two = (n: number) => String(n).padStart(2, '0')

const DATES: Record<string, (iso: string) => string> = {
  dayFirst: (s) => { const [y, m, d] = parts(s); return `${two(d)}/${two(m)}/${y}` },
  monthFirst: (s) => { const [y, m, d] = parts(s); return `${m}/${d}/${y}` },
  shortMonthName: (s) => { const [y, m, d] = parts(s); return `${d}-${MONTHS[m - 1].slice(0, 3)}-${two(y % 100)}` },
  longMonthName: (s) => { const [y, m, d] = parts(s); return `${MONTHS[m - 1]} ${d}, ${y}` },
  timestamp: (s) => `${s} 14:05:00`,
  spreadsheetDay: (s) => String(Math.round((Date.parse(s) - Date.UTC(1899, 11, 30)) / 86400000)),
}

const group = (n: number, sep: string) => String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g, sep)
const amount = (c: number, thousands: string, dec: string) => `${group(Math.abs(c) / 100, thousands)}${dec}${two(Math.abs(c) % 100)}`
const MONEY: Record<string, (cents: number) => string> = {
  dollars: (c) => `${c < 0 ? '-' : ''}$${amount(c, ',', '.')}`,
  euros: (c) => `${c < 0 ? '-' : ''}${amount(c, '.', ',')} €`,
  brackets: (c) => (c < 0 ? `(${amount(c, ',', '.')})` : amount(c, ',', '.')),
  debitCredit: (c) => `${amount(c, '', '.')} ${c < 0 ? 'CR' : 'DR'}`,
  trailingMinus: (c) => `${amount(c, '', '.')}${c < 0 ? '-' : ''}`,
  swiss: (c) => `${c < 0 ? '-' : ''}CHF ${amount(c, "'", '.')}`,
}

const YESNO: Record<string, [string, string]> = { trueFalse: ['TRUE', 'FALSE'], initials: ['Y', 'N'], bits: ['1', '0'], german: ['ja', 'nein'] }

const quote = (delimiter: string) => (s: string) => (s.includes(delimiter) || /["\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s)
const write = (lines: string[][], delimiter = ',') => lines.map((c) => c.map(quote(delimiter)).join(delimiter)).join('\r\n') + '\r\n'

const utf16 = (s: string) => new Uint8Array(Buffer.from('\ufeff' + s, 'utf16le'))
const utf8 = (s: string) => new TextEncoder().encode(s)

function read(bytes: Uint8Array) {
  const sheet = readSheet(bytes)
  const records = sheet.records.filter((r) => r.kind === 'row')
  const rows: Row[] = records.map((r) => buildRow(sheet, r))
  const book = new Book()
  book.add(rows.filter((r) => !r.problems.length), 'x', 1)
  return { sheet, records, rows, customers: book.list() }
}

const essence = (list: ReturnType<typeof read>['customers']) =>
  list
    .map((c) => [c.name, c.email, c.phone, c.street, c.city, c.postcode, c.since, c.owesCents, c.mayEmail].join('|'))
    .sort()

for (const file of readdirSync(seed).sort()) {
  test(`written another way: ${file}`, () => {
    const base = read(readFileSync(seed + file))
    const header = base.sheet.records.find((r) => r.kind === 'header')?.cells
    const body = base.records.map((r) => r.cells)
    const table = header ? [header, ...body] : body
    const col = (field: string) => base.sheet.columns.find((c) => c.field === field)
    const wanted = essence(base.customers)

    const same = (label: string, bytes: Uint8Array) => {
      const got = read(bytes)
      assert.equal(got.rows.length, base.rows.length, `${label}: rows`)
      assert.deepEqual(essence(got.customers), wanted, `${label}: customers`)
    }

    same('UTF-8', utf8(write(table)))
    same('UTF-16', utf16(write(table)))
    for (const d of [';', '\t', '|']) same(`separated by ${JSON.stringify(d)}`, utf8(write(table, d)))

    // a printed report: a title, page breaks with the headings again, a total at the end
    const pages: string[][] = [['The Corner Shop'], ['Printed 3 Mar 2026']]
    if (header) pages.push(header)
    body.forEach((row, i) => {
      if (i && i % 40 === 0) pages.push([`Page ${i / 40 + 1}`], ...(header ? [header] : []))
      pages.push(row)
    })
    pages.push([`Total records: ${body.length}`])
    same('as a printed report', utf8(write(pages)))

    const rewrite = (index: number, value: (row: Row) => string | null) =>
      body.map((cells, i) => {
        const next = base.rows[i].problems.length ? null : value(base.rows[i])
        return next === null ? cells : cells.map((c, j) => (j === index ? next : c))
      })
    const withHeader = (lines: string[][]) => utf8(write(header ? [header, ...lines] : lines))

    const since = col('since')
    if (since)
      for (const [label, format] of Object.entries(DATES))
        same(`dates: ${label}`, withHeader(rewrite(since.index, (r) => (r.values.since ? format(r.values.since) : null))))
    const owes = col('owesCents')
    if (owes)
      for (const [label, format] of Object.entries(MONEY))
        same(`money: ${label}`, withHeader(rewrite(owes.index, (r) => (r.values.owesCents === null ? null : format(r.values.owesCents)))))
    const may = col('mayEmail')
    if (may && !may.inverted)
      for (const [label, [yes, no]] of Object.entries(YESNO))
        same(`yes/no: ${label}`, withHeader(rewrite(may.index, (r) => (r.values.mayEmail === null ? null : r.values.mayEmail ? yes : no))))
    const name = col('name')
    if (name && header)
      same(
        'names as "Last, First"',
        withHeader(
          rewrite(name.index, (r) => {
            const words = r.values.name!.split(' ')
            return words.length > 1 ? `${words.slice(1).join(' ')}, ${words[0]}` : null
          }),
        ),
      )
  })
}
