// One shop: its customer book and every list it has been shown.

import { createHash } from 'node:crypto'
import { Book, type Change } from '../engine/book.ts'
import { FIELDS, settleFormat, type Column, type Field } from '../engine/columns.ts'
import { readSheet, type Sheet } from '../engine/read.ts'
import { readDate, readMoney, readPostcode, readYesNo } from '../engine/values.ts'
import { buildRow, buildRows, CUSTOMER_FIELDS, type CustomerField, type Fixes, type Row } from '../engine/rows.ts'

export class Refusal extends Error {
  status: number
  constructor(message: string, status = 400) {
    super(message)
    this.status = status
  }
}

export interface Import {
  id: string
  name: string
  createdAt: string
  hash: string
  bytes: Uint8Array
  sheet: Sheet
  rows: Map<number, Row>
  chosen: Record<number, Field>
  /** date columns the person has turned round */
  orders: Record<number, 'dmy' | 'mdy'>
  fixes: Record<number, Fixes>
  /** first and last names typed separately */
  halves: Record<number, { firstName: string; lastName: string }>
  /** line → did it make a new customer, or join one */
  inBook: Map<number, 'new' | 'joined'>
  seq: number | null
  undoneAt: string | null
  committedAt: string | null
  added: number
  changed: number
}

const ALIASES: Record<string, CustomerField> = { owes: 'owesCents', balance: 'owesCents', zip: 'postcode', address: 'street', town: 'city' }
/** columns of which there can be only one */
const SINGLE: Field[] = ['name', 'firstName', 'lastName', 'email', 'address', 'city', 'postcode', 'since', 'owesCents', 'mayEmail']

/** the fields another column must give up when a column becomes `f` */
const clashes = (f: Field): Field[] => {
  const out: Field[] = SINGLE.includes(f) ? [f] : []
  if (f === 'name') out.push('firstName', 'lastName')
  if (f === 'firstName' || f === 'lastName') out.push('name')
  return out
}

export class Workspace {
  book: Book
  imports = new Map<string, Import>()
  nextImport = 1
  nextSeq = 1
  onChange = () => {}

  constructor(book = new Book()) {
    this.book = book
  }

  create(name: string, bytes: Uint8Array): Import {
    if (!bytes.length) throw new Refusal('That file is empty.')
    let sheet: Sheet
    try {
      sheet = readSheet(bytes)
    } catch (e) {
      throw new Refusal(e instanceof Error && /[.]$/.test(e.message) ? e.message : 'This file could not be opened. Is it the customer list?', 422)
    }
    const binary = bytes.subarray(0, 4000).filter((b) => b < 9 || (b > 13 && b < 32 && b !== 26 && b !== 27)).length
    if (sheet.delimiter !== 'xlsx' && !/^utf-16/.test(sheet.encoding) && binary > 40)
      throw new Refusal('This does not look like a list of customers. It may be a picture or a program’s own file. Export it as CSV or a spreadsheet.', 422)
    const imp: Import = {
      id: String(this.nextImport++),
      name,
      createdAt: new Date().toISOString(),
      hash: createHash('sha256').update(bytes).digest('hex'),
      bytes,
      sheet,
      rows: new Map(),
      chosen: {},
      orders: {},
      fixes: {},
      halves: {},
      inBook: new Map(),
      seq: null,
      undoneAt: null,
      committedAt: null,
      added: 0,
      changed: 0,
    }
    this.rebuild(imp)
    this.imports.set(imp.id, imp)
    this.onChange()
    return imp
  }

  private rebuild(imp: Import) {
    imp.rows = new Map(buildRows(imp.sheet, imp.fixes).map((r) => [r.line, r]))
  }

  get(id: string): Import {
    const imp = this.imports.get(id)
    if (!imp) throw new Refusal('There is no such import.', 404)
    return imp
  }

  private waitingRows(imp: Import) {
    return [...imp.rows.values()].filter((r) => r.problems.length && !imp.inBook.has(r.line))
  }

  private readyRows(imp: Import) {
    return [...imp.rows.values()].filter((r) => !r.problems.length && !imp.inBook.has(r.line))
  }

  /** The documented shape of GET /api/imports/:id */
  summary(id: string) {
    const imp = this.get(id)
    return {
      id: imp.id,
      rows: imp.rows.size,
      columns: imp.sheet.columns.map((c) => ({ heading: c.heading, field: c.field })),
      waiting: this.waitingRows(imp).map((r) => ({ line: r.line, field: r.problems[0].field, reason: r.problems.map((p) => p.reason).join(' ') })),
    }
  }

  /** Everything the page needs to show one import. */
  detail(id: string) {
    const imp = this.get(id)
    const s = imp.sheet
    const ready = this.readyRows(imp)
    const dry = ready.length ? this.book.dryRun(ready, imp.id, this.nextSeq, this.knownLines(imp)) : null
    // what was typed the last time this same file was here
    const before = [...this.imports.values()].filter((o) => o !== imp && o.hash === imp.hash)
    const known = this.knownLines(imp)
    const rows = [...imp.rows.values()].map((r) => {
      const inBook = imp.inBook.get(r.line)
      const status = inBook ?? (r.problems.length ? 'waiting' : dry?.lines.get(r.line)?.made ? 'willAdd' : 'willJoin')
      const answers = imp.fixes[r.line]
      const rec = answers && s.records.find((x) => x.kind === 'row' && x.line === r.line)
      // only answers that were good last time are worth offering again
      const earlier = !answers && status === 'waiting' ? before.map((o) => (o.rows.get(r.line)?.problems.length ? undefined : o.fixes[r.line])).filter(Boolean).pop() : undefined
      return {
        line: r.line,
        status,
        values: r.values,
        problems: r.problems,
        notes: r.notes,
        fixed: !!answers,
        answers,
        /** this line of this file is already in the book, from an earlier copy */
        known: known.has(r.line),
        /** what was wrong with the file's own words, before anything was typed */
        original: rec ? buildRow(s, rec).problems : undefined,
        earlier,
      }
    })
    // who was written more than once, or was in the book already
    const same = new Map<number, number[]>()
    const note = (id: number, line: number) => (same.get(id) ?? same.set(id, []).get(id)!).push(line)
    for (const c of this.book.customers.values()) for (const src of c.sources) if (src.imp === imp.id) note(c.id, src.line)
    for (const [line, o] of dry?.lines ?? []) note(o.id, line)
    const joins: { name: string; lines: number[]; known: boolean }[] = []
    for (const [id, lines] of same) {
      const known = !!this.book.customers.get(id)?.sources.some((src) => src.imp !== imp.id)
      if (lines.length < 2 && !known) continue
      joins.push({ name: imp.rows.get(lines[0])?.values.name ?? '', lines: lines.sort((a, b) => a - b), known })
    }
    joins.sort((a, b) => a.lines[0] - b.lines[0])
    const changes = (dry?.diffs ?? []).slice(0, 40).map(({ before, after }) => ({
      name: after.name ?? '',
      fields: [
        ...CUSTOMER_FIELDS.filter((f) => before[f] !== after[f]).map((f) => ({ field: f as string, from: before[f], to: after[f] })),
        ...Object.keys(after.extra).filter((k) => before.extra[k] !== after.extra[k]).map((k) => ({ field: k, from: before.extra[k] ?? null, to: after.extra[k] })),
      ],
    }))
    const skipped = s.records
      .filter((r) => r.kind !== 'row')
      .map((r) => ({ line: r.line, end: r.end, kind: r.kind, text: r.cells.filter((c) => c.trim()).join(' · ').slice(0, 160) }))
    const twin = [...this.imports.values()].find((o) => o !== imp && o.hash === imp.hash && o.inBook.size)
    return {
      id: imp.id,
      name: imp.name,
      createdAt: imp.createdAt,
      committedAt: imp.committedAt,
      undoneAt: imp.undoneAt,
      added: imp.added,
      changed: imp.changed,
      lines: s.lineCount,
      columns: s.columns.map((c) => columnInfo(c, s)),
      rows,
      skipped,
      joins: joins.slice(0, 300),
      joinCount: joins.length,
      changes,
      claimed: s.claimed,
      currency: currencyOf(s),
      mended: s.mended,
      repaired: s.repaired,
      next: dry ? { add: dry.added.length, change: dry.changed.length, rows: ready.length } : { add: 0, change: 0, rows: 0 },
      seenBefore: twin ? { id: twin.id, name: twin.name, committedAt: twin.committedAt } : null,
      bookSize: this.book.customers.size,
    }
  }

  fix(id: string, line: number, body: unknown) {
    const imp = this.get(id)
    const rec = imp.sheet.records.find((r) => r.kind === 'row' && r.line === line)
    if (!rec) throw new Refusal(`Line ${line} of this file is not a customer.`, 404)
    if (imp.inBook.has(line)) throw new Refusal('That row is already in the book.', 409)
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Refusal('Send the field and what was typed, like {"email": "ann@example.com"}.')
    const fixes: Fixes = { ...imp.fixes[line] }
    const b = body as Record<string, unknown>
    const text = (key: string): string | undefined => {
      const v = b[key]
      if (v === undefined) return
      if (v === null) return ''
      if (typeof v === 'boolean') return v ? 'yes' : 'no'
      if (typeof v === 'number') return key === 'owesCents' ? (v / 100).toFixed(2) : String(v)
      if (typeof v !== 'string') throw new Refusal(`Type “${key}” as plain text.`)
      return v
    }
    // one half of a name typed: the other half stays as it was
    if (b.firstName !== undefined || b.lastName !== undefined) {
      const cell = (f: 'firstName' | 'lastName') => {
        const c = imp.sheet.columns.find((c) => c.field === f)
        return c ? (rec.cells[c.index] ?? '').trim() : undefined
      }
      const words = (imp.rows.get(line)?.values.name ?? '').split(' ')
      const had = imp.halves[line] ?? {
        firstName: cell('firstName') ?? words.slice(0, -1).join(' '),
        lastName: cell('lastName') ?? words.slice(-1).join(''),
      }
      const now = { firstName: text('firstName') ?? had.firstName, lastName: text('lastName') ?? had.lastName }
      imp.halves[line] = now
      fixes.name = [now.firstName, now.lastName].filter(Boolean).join(' ')
    }
    for (const key of Object.keys(b)) {
      if (key === 'firstName' || key === 'lastName') continue
      const field = ALIASES[key] ?? (key as CustomerField)
      if (!CUSTOMER_FIELDS.includes(field)) throw new Refusal(`The book has no “${key}” to put right.`)
      fixes[field] = text(key)!
    }
    imp.fixes[line] = fixes
    const row = buildRow(imp.sheet, rec, fixes)
    imp.rows.set(line, row)
    this.onChange()
    return { line, ok: row.problems.length === 0, problems: row.problems }
  }

  /** Put a row back to what the file says. */
  unfix(id: string, line: number) {
    const imp = this.get(id)
    const rec = imp.sheet.records.find((r) => r.kind === 'row' && r.line === line)
    if (!rec || imp.inBook.has(line)) return
    delete imp.fixes[line]
    delete imp.halves[line]
    imp.rows.set(line, buildRow(imp.sheet, rec))
    this.onChange()
  }

  /** What each column is: what we worked out, with the person's own choices laid over it. */
  private applyChoices(imp: Import) {
    const cols = imp.sheet.columns
    const want = cols.map((c) => imp.chosen[c.index] ?? c.auto)
    for (const [i, f] of Object.entries(imp.chosen)) {
      const clash = clashes(f)
      cols.forEach((c, j) => {
        if (j !== +i && !imp.chosen[c.index] && clash.includes(want[j])) want[j] = 'extra'
      })
    }
    const rows = imp.sheet.records.filter((r) => r.kind === 'row')
    cols.forEach((c, j) => {
      if (c.field !== want[j] || (c.field === 'since' && imp.orders[j])) {
        c.field = want[j]
        settleFormat(c, rows.map((r) => r.cells[c.index] ?? ''), c.heading)
        if (c.field === 'since') c.order = imp.orders[j] ?? c.order ?? imp.sheet.orderHint
      }
    })
    this.rebuild(imp)
  }

  setColumn(id: string, index: number, field: Field) {
    const imp = this.get(id)
    const column = imp.sheet.columns[index]
    if (!column) throw new Refusal('There is no such column.', 404)
    if (!FIELDS.includes(field)) throw new Refusal('The book has no such field.')
    if (imp.inBook.size) throw new Refusal('Some of this list is already in the book. Take the import back first, then change the columns.', 409)
    const clash = clashes(field)
    for (const [i, f] of Object.entries(imp.chosen)) if (+i !== index && clash.includes(f)) delete imp.chosen[+i]
    if (field === column.auto) delete imp.chosen[index]
    else imp.chosen[index] = field
    this.applyChoices(imp)
    this.onChange()
  }

  /** Read an ambiguous date column the other way round. */
  setDateOrder(id: string, index: number, order: 'dmy' | 'mdy') {
    const imp = this.get(id)
    const c = imp.sheet.columns[index]
    if (!c || c.field !== 'since') throw new Refusal('That column is not a date.')
    if (imp.inBook.size) throw new Refusal('Take the import back first.', 409)
    imp.orders[index] = order === 'mdy' ? 'mdy' : 'dmy'
    this.applyChoices(imp)
    this.onChange()
  }

  /** Which customer each line of this same file went into before. */
  private knownLines(imp: Import): Map<number, number> {
    const known = new Map<number, number>()
    for (const c of this.book.customers.values())
      for (const s of c.sources) if (s.imp !== imp.id && this.imports.get(s.imp)?.hash === imp.hash) known.set(s.line, c.id)
    return known
  }

  commit(id: string) {
    const imp = this.get(id)
    const ready = this.readyRows(imp)
    let change: Change = { added: [], changed: [], lines: new Map(), diffs: [] }
    if (ready.length) {
      imp.seq = this.nextSeq++
      change = this.book.add(ready, imp.id, imp.seq, this.knownLines(imp))
      for (const [line, o] of change.lines) imp.inBook.set(line, o.made ? 'new' : 'joined')
      imp.committedAt = new Date().toISOString()
      imp.undoneAt = null
      imp.added += change.added.length
      imp.changed += change.changed.length
      this.onChange()
    }
    return { added: change.added.length, changed: change.changed.length, waiting: this.waitingRows(imp).length }
  }

  undoPreview(id: string) {
    const imp = this.get(id)
    const would = this.book.wouldTakeBack(imp.id)
    return { ...would, before: this.book.customers.size, after: this.book.customers.size - would.removed }
  }

  undo(id: string) {
    const imp = this.get(id)
    const { removed, restored, dropped } = this.book.takeBack(imp.id)
    if (imp.inBook.size) imp.undoneAt = new Date().toISOString()
    // a later copy of the list that added nothing loses those lines too, and can bring them in again
    for (const line of dropped) {
      const other = this.imports.get(line.imp)
      other?.inBook.delete(line.line)
      if (other && !other.inBook.size) other.undoneAt = new Date().toISOString()
    }
    imp.inBook.clear()
    imp.seq = null
    imp.added = 0
    imp.changed = 0
    this.onChange()
    return { removed: removed.length, restored: restored.length, customers: this.book.customers.size }
  }

  list() {
    return [...this.imports.values()].map((imp) => ({
      id: imp.id,
      name: imp.name,
      createdAt: imp.createdAt,
      committedAt: imp.committedAt,
      undoneAt: imp.undoneAt,
      rows: imp.rows.size,
      currency: currencyOf(imp.sheet),
      inBook: imp.inBook.size,
      added: imp.added,
      changed: imp.changed,
      waiting: this.waitingRows(imp).length,
    }))
  }

  // ---- keeping it

  save(): string {
    return JSON.stringify({
      nextImport: this.nextImport,
      nextSeq: this.nextSeq,
      book: this.book.save(),
      imports: [...this.imports.values()].map(({ sheet, rows, bytes, inBook, ...rest }) => ({
        ...rest,
        bytes: Buffer.from(bytes).toString('base64'),
        inBook: [...inBook],
      })),
    })
  }

  static load(json: string): Workspace {
    const data = JSON.parse(json)
    const ws = new Workspace(new Book(data.book))
    ws.nextImport = data.nextImport
    ws.nextSeq = data.nextSeq
    for (const d of data.imports) {
      const bytes = new Uint8Array(Buffer.from(d.bytes, 'base64'))
      const imp: Import = { ...d, orders: d.orders ?? {}, halves: d.halves ?? {}, bytes, sheet: readSheet(bytes), rows: new Map(), inBook: new Map(d.inBook) }
      ws.applyChoices(imp)
      ws.imports.set(imp.id, imp)
    }
    return ws
  }
}

/** The money sign the file itself uses, if it shows one. */
function currencyOf(s: Sheet): string {
  const c = s.columns.find((c) => c.field === 'owesCents')
  if (!c) return ''
  const text = c.heading + ' ' + s.records.filter((r) => r.kind === 'row').slice(0, 200).map((r) => r.cells[c.index] ?? '').join(' ')
  if (/£|GBP/.test(text)) return '£'
  if (/CHF/.test(text)) return 'CHF '
  if (/€|EUR/.test(text) || (c.decimal === ',' && /offen|saldo|solde|betrag|guthaben/i.test(c.heading))) return '€'
  if (/\$/.test(text)) return '$'
  return ''
}

function columnInfo(c: Column, s: Sheet) {
  const values = s.records.filter((r) => r.kind === 'row').map((r) => (r.cells[c.index] ?? '').trim())
  // real values from the file, the telling ones first
  const samples: string[] = []
  for (const v of values) {
    if (samples.length >= 3) break
    if (v && !samples.includes(v)) samples.push(v)
  }
  const accented = values.find((v) => /[^\x00-\x7f]/.test(v) && !samples.includes(v))
  if (accented && samples.length === 3 && ['name', 'firstName', 'lastName', 'street', 'city'].includes(c.field)) samples[2] = accented
  // what each sample will be saved as, where the file writes it some other way
  const reads = samples.map((v) => {
    if (c.field === 'since') return readDate(v, c.order ?? s.orderHint, !!c.serial).value
    if (c.field === 'postcode') return readPostcode(v, !!c.pad).value
    if (c.field === 'mayEmail') return readYesNo(v, !!c.inverted).value
    if (c.field === 'owesCents') {
      const money = readMoney(v, c.decimal ?? '.', !!c.accounting).value
      return money === null ? null : c.negate ? -money : money
    }
    return null
  })
  return {
    index: c.index,
    heading: c.heading,
    reads,
    field: c.field,
    auto: c.auto,
    samples,
    filled: values.filter(Boolean).length,
    order: c.order,
    ambiguousOrder: c.ambiguousOrder,
    serial: c.serial,
    inverted: c.inverted,
    negate: c.negate,
    pad: c.pad,
  }
}
