// One file on its way into the book.
import { createHash } from 'node:crypto'
import { decode } from './decode.ts'
import { split, type Rec } from './split.ts'
import { readWorkbook } from './xlsx.ts'
import { layOut, headScore, norm, readHow, asideText, addressText, ZIP_IN, type Column, type Layout, type Role, type DataRow } from './layout.ts'
import {
  tidy, isNothing, isSheetError, isEmail, readText, readName, readEmail, readPhone, readPostcode, readMoney, readFlag, readDate,
  suggestEmail, looksLikePhone, numericDate, orderOf, valid, phoneKey, digitsOf, type Read, type DateOrder,
} from './read.ts'
import { Book, FIELDS, nameKey, type Values, type Field } from './book.ts'

export type Problem = { field: Field; kind: string; reason: string; raw: string }
export type Row = {
  line: number
  cells: string[]
  mended?: string
  typed: Partial<Record<Field, string>>
  values: Values
  problems: Problem[]
  inBook: boolean
  skipped: boolean
}
export type Commit = { at: string; added: number; changed: number; waiting: number; joined: number; rows: number }

export class PlainError extends Error {
  status: number
  constructor(status: number, message: string) { super(message); this.status = status }
}

export const FIELD_OF: Record<Role, string> = {
  name: 'name', first: 'name', last: 'name', email: 'email', phone: 'phone', street: 'street', street2: 'street', house: 'street',
  city: 'city', postcode: 'postcode', address: 'street', place: 'city', since: 'since', owes: 'owesCents', credit: 'owesCents', may: 'mayEmail', extra: 'extra',
}

const LAST_ZIP = new RegExp(String.raw`^(.*?)[,\s]+(${ZIP_IN})$`, 'su')
const FIRST_ZIP = new RegExp(String.raw`^(?:[A-Z]{1,2}-)?(${ZIP_IN})\s+(.+)$`, 'su')
const COUNTRY = /^(usa?|u\.s\.a?\.?|united states|uk|united kingdom|england|scotland|wales|ireland|canada|deutschland|germany|france|austria|österreich|schweiz|switzerland)$/i

/** "12 Mill St / Orrin Falls 04021" in one cell, into its three parts. */
export function splitAddress(raw: string, towns?: Set<string>): { street: string | null; city: string | null; postcode: string | null; state?: string } {
  let state: string | undefined
  let parts = addressText(raw).split('\n').map(tidy).filter(Boolean)
  if (parts.length === 1) parts = parts[0].split(/\s*[,;]\s*/).map(tidy).filter(Boolean)
  if (parts.length > 1 && COUNTRY.test(parts[parts.length - 1])) parts.pop()
  let city: string | null = null
  let postcode: string | null = null
  const last = parts[parts.length - 1] ?? ''
  let m = FIRST_ZIP.exec(last)
  if (m && /^\p{L}/u.test(m[2]) && (parts.length > 1 || /\p{L}/u.test(m[2]))) {
    postcode = m[1]; city = m[2]; parts.pop()
  } else if ((m = LAST_ZIP.exec(last))) {
    postcode = m[2]
    const rest = tidy(m[1]).replace(/,$/, '')
    parts.pop()
    if (/^[A-Z]{2}\.?$/.test(rest) && parts.length > 1) { city = parts.pop()!; state = rest }
    else if (parts.length) city = rest
    else {
      const town = [...(towns ?? [])].filter((t) => rest.toLowerCase().endsWith(' ' + t.toLowerCase())).sort((a, b) => b.length - a.length)[0]
      if (town) { city = rest.slice(-town.length); parts.push(tidy(rest.slice(0, -town.length)).replace(/,$/, '')) }
      else {
        const cut = /^(.*\b(?:st|rd|ln|ave?|avenue|dr|ct|way|street|road|lane|drive|court|blvd|pl|place|sq|hwy|ter|green|close|(?:road|hwy|route) \d+)\.?)\s+(\p{Lu}.*)$/iu.exec(rest)
        if (cut) { parts.push(cut[1]); city = cut[2] } else parts.push(rest)
      }
    }
  } else if (new RegExp(`^${ZIP_IN}$`, 'u').test(last) && parts.length > 1) {
    postcode = last; parts.pop()
    if (parts.length > 1) city = parts.pop()!
  } else if (parts.length > 1 && !/\d/.test(last)) city = parts.pop()!
  // "Marl Bay, ME 04219" or "Marl Bay ME": the town is Marl Bay. The state is kept, the book just has no line for it.
  const us = city && postcode && /^\d{5}/.test(postcode) ? /^(.+?),?\s+([A-Z]{2})\.?$/u.exec(city) : null
  if (us) { city = us[1]; state = us[2] }
  return { street: parts.join(', ') || null, city, postcode, state }
}

export class Importer {
  id: string
  name: string
  at: string
  hash: string
  how: string
  repaired: number
  delim: string
  lines: number
  layout: Layout
  rows: Row[] = []
  commits: Commit[] = []
  undone: { at: string; removed: number; restored: number } | null = null
  fate = new Map<number, { line?: number; name?: string | null }>() // who a row was joined to
  private founders = new Map<string, number>()
  moved: number[] = [] // columns a person put right
  private recs: Rec[]
  private byLine = new Map<number, Row>()
  private towns = new Set<string>()

  constructor(id: string, name: string, bytes: Uint8Array, at = new Date().toISOString()) {
    this.id = id
    this.name = name
    this.at = at
    if (!bytes.length) throw new PlainError(422, 'That file is empty. There is nothing in it to read.')
    refuse(bytes)
    this.hash = createHash('sha256').update(bytes).digest('hex')
    const book = workbook(bytes)
    if (book) {
      this.how = 'spreadsheet'
      this.repaired = 0
      this.recs = book
      this.delim = '\t'
      this.lines = book.length
    } else {
      const d = decode(bytes)
      this.how = d.how
      this.repaired = d.repaired
      const s = split(d.text)
      this.recs = s.recs
      this.delim = s.delim
      this.lines = s.lines
    }
    this.layout = layOut(this.recs, this.delim, name)
    if (!this.layout.rows.length) throw new PlainError(422, 'There are no customers in that file that we can see. Is it the right one?')
    this.build()
  }

  private build() {
    this.rows = this.layout.rows.map((r: DataRow) => ({ line: r.line, cells: r.cells, mended: r.mended, typed: {}, values: null as unknown as Values, problems: [], inBook: false, skipped: false }))
    this.byLine = new Map(this.rows.map((r) => [r.line, r]))
    this.reread()
  }

  reread() {
    const city = this.layout.columns.find((c) => c.role === 'city' || c.role === 'place')
    this.towns = new Set(city ? this.rows.map((r) => tidy(r.cells[city.index])).filter(Boolean) : [])
    this.domains = null
    for (const r of this.rows) this.read(r)
  }

  row(line: number) { return this.byLine.get(line) }
  private col(role: Role): Column | undefined { return this.layout.columns.find((c) => c.role === role) }

  private read(row: Row) {
    const { how } = this.layout
    const problems: Problem[] = []
    const v: Values = { name: null, email: null, phone: null, street: null, city: null, postcode: null, since: null, owesCents: null, mayEmail: null, extra: {} }
    const cell = (c?: Column) => (c ? row.cells[c.index] ?? '' : '')
    const take = <T>(field: Field, raw: string, r: Read<T>) => {
      const typed = row.typed[field]
      if (typed !== undefined) r = this.readTyped(field, typed) as Read<T>
      if (r.ok) (v as Record<string, unknown>)[field] = r.value
      else problems.push({ field, kind: r.kind, reason: r.reason, raw: typed !== undefined ? typed : tidy(raw) })
    }

    // Name
    const n = this.col('name'), f = this.col('first'), l = this.col('last')
    if (n) take('name', cell(n), readName(cell(n), how.lastFirst))
    else {
      const a = readText(cell(f), 'name'), b = readText(cell(l), 'name')
      const raw = [cell(f), cell(l)].map(tidy).filter(Boolean).join(' ')
      if (!a.ok) take('name', raw, a)
      else if (!b.ok) take('name', raw, b)
      else take('name', raw, { ok: true, value: [a.value, b.value].filter(Boolean).join(' ') || null })
    }

    // How to reach them
    const ec = this.col('email'), pc = this.col('phone')
    const second = (kind: 'email' | 'phone') => this.layout.columns.filter((c) => c.backup === kind).map(cell).find((x) => (kind === 'email' ? isEmail(tidy(x)) : looksLikePhone(tidy(x)))) ?? ''
    let em = cell(ec), ph = cell(pc)
    // One column for "contact", with an email for some and a number for others: each goes where it belongs.
    if (tidy(em) && isNothing(tidy(ph)) && looksLikePhone(tidy(em)) && digitsOf(em).length >= 7) { ph = em; em = '' }
    else if (tidy(ph) && isNothing(tidy(em)) && isEmail(tidy(ph))) { em = ph; ph = '' }
    // A second phone or email column is kept as it is. It only stands in for somebody who would have no other.
    const lost = isNothing(tidy(em)) && isNothing(tidy(ph)) && row.typed.email === undefined && row.typed.phone === undefined
    const e1 = lost ? second('email') || em : em
    const p1 = lost && !e1 ? second('phone') || ph : ph
    take('email', e1, readEmail(e1))
    take('phone', p1, readPhone(p1, how.ten))

    // Where they live
    const ac = this.col('address'), place = this.col('place')
    if (ac) {
      const raw = cell(ac)
      const r = readText(raw, 'address')
      const a = r.ok ? splitAddress(raw, this.towns) : { street: null, city: null, postcode: null, state: undefined }
      if (a.state) v.extra.State = a.state
      take('street', raw, r.ok ? { ok: true, value: a.street } : r)
      take('city', '', { ok: true, value: a.city })
      take('postcode', '', { ok: true, value: a.postcode })
      const c = this.col('city'), z = this.col('postcode')
      if (c && !v.city) take('city', cell(c), readText(cell(c), 'town'))
      if (z && !v.postcode) take('postcode', cell(z), readPostcode(cell(z), how.pad))
    } else {
      const sc = this.col('street'), hc = this.col('house'), s2 = this.col('street2')
      const base = cell(sc)
      const part = (c?: Column) => { const t = tidy(cell(c)); return t && !isNothing(t) && !isSheetError(t) ? t : '' }
      const no = part(hc), apt = part(s2)
      const whole = (street: string) => [hc && sc && hc.index < sc.index ? [no, street] : [street, no], []].flat().filter(Boolean).join(' ') + (apt ? (street || no ? ', ' : '') + apt : '')
      const r = readText(base, 'street')
      take('street', base, r.ok ? { ok: true, value: whole(r.value ?? '') || null } : r)
      if (place) {
        const t = tidy(cell(place))
        const a = splitAddress('x\n' + t)
        if (a.state) v.extra.State = a.state
        const bad = readText(t, 'town')
        take('city', t, bad.ok ? { ok: true, value: a.postcode ? a.city : bad.value } : bad)
        take('postcode', '', { ok: true, value: a.postcode })
      } else {
        const c = this.col('city'), z = this.col('postcode')
        take('city', cell(c), readText(cell(c), 'town'))
        take('postcode', cell(z), readPostcode(cell(z), how.pad))
      }
    }

    // The rest
    const sc = this.col('since'), oc = this.col('owes'), mc = this.col('may')
    take('since', cell(sc), readDate(cell(sc), how.order))
    const cc = this.col('credit')
    const owes = readMoney(cell(oc), how.money), credit = readMoney(cell(cc), how.money)
    if (!cc || !owes.ok) take('owesCents', cell(oc), owes)
    else if (!credit.ok) take('owesCents', cell(cc), credit)
    else take('owesCents', [cell(oc), cell(cc)].filter(Boolean).join(' / '), { ok: true, value: owes.value === null && credit.value === null ? null : (owes.value ?? 0) - Math.abs(credit.value ?? 0) })
    take('mayEmail', cell(mc), readFlag(cell(mc), how.negated))
    for (const c of this.layout.columns) if (c.role === 'extra') {
      const raw = row.cells[c.index] ?? ''
      const t = raw.includes('\n') ? raw.replace(/\r\n?/g, '\n').split('\n').map(tidy).join('\n').trim() : tidy(raw)
      v.extra[c.key] = t === '' ? null : t
    }

    // What the book asks of everybody
    if (!v.name && !problems.some((p) => p.field === 'name')) problems.unshift({ field: 'name', kind: 'name-missing', reason: 'There is no name on this row.', raw: '' })
    if (!v.email && !v.phone && !problems.some((p) => p.field === 'email' || p.field === 'phone'))
      problems.push({ field: 'email', kind: 'no-contact', reason: 'No email and no phone number. The book needs one of them.', raw: '' })
    row.values = v
    row.problems = problems
  }

  /** What a person typed: the same rules, and a little more patience. */
  private readTyped(field: Field, typed: string): Read<unknown> {
    const { how } = this.layout
    const s = tidy(typed)
    if (s === '') return { ok: true, value: null }
    switch (field) {
      case 'name': return readName(s, false)
      case 'email': return readEmail(s)
      case 'phone': return readPhone(s, false)
      case 'street': return readText(s, 'street')
      case 'city': return readText(s, 'town')
      case 'postcode': return readPostcode(s, how.pad)
      case 'owesCents': return readMoney(s, { decimal: how.money.decimal })
      case 'mayEmail': return readFlag(s, false)
      case 'since': {
        const n = numericDate(s)
        if (n && n.a.length <= 2) {
          const other: DateOrder = how.order === 'mdy' ? 'dmy' : 'mdy'
          const a = orderOf(n, how.order), b = orderOf(n, other)
          if (!valid(a.y, a.m, a.d) && valid(b.y, b.m, b.d)) return readDate(s, other)
        }
        return readDate(s, how.order)
      }
    }
  }

  // ------------------------------------------------------------ putting right

  type(line: number, typed: Record<string, unknown>) {
    const row = this.byLine.get(line)
    if (!row) throw new PlainError(404, `There is no customer on line ${line} of this file.`)
    if (row.inBook) throw new PlainError(409, `Line ${line} is already in the book.`)
    const fields = Object.keys(typed)
    for (const k of fields) if (!FIELDS.includes(k as Field)) throw new PlainError(400, `The book has no place called “${k}”.`)
    if (!fields.length) throw new PlainError(400, 'Nothing was typed.')
    for (const k of fields as Field[]) row.typed[k] = typed[k] === null || typed[k] === undefined ? '' : String(typed[k])
    row.skipped = false
    this.read(row)
    return row
  }
  untype(line: number) {
    const row = this.byLine.get(line)
    if (row && !row.inBook) { row.typed = {}; row.skipped = false; this.read(row) }
  }
  skip(line: number, skipped: boolean) {
    const row = this.byLine.get(line)
    if (!row || row.inBook) throw new PlainError(409, 'That row can’t be left out now.')
    row.skipped = skipped
  }

  // ------------------------------------------------------------ columns

  get locked() { return this.rows.some((r) => r.inBook) }

  setColumn(index: number, role: Role) {
    if (this.locked) throw new PlainError(409, 'These rows are in the book. Take the import back first, then change the column.')
    const c = this.layout.columns.find((x) => x.index === index)
    if (!c) throw new PlainError(404, 'There is no such column.')
    const was = c.role
    if (was === role) return
    const take = (r: Role, give: Role) => { for (const x of this.layout.columns) if (x !== c && x.role === r) { x.role = give } }
    // Whoever had that place takes this one's, so one move is enough.
    if (role !== 'extra') take(role, ['address', 'place'].includes(was) || (was === 'name' && role !== 'first' && role !== 'last') ? 'extra' : was === 'extra' ? 'extra' : was)
    c.role = role
    if (role === 'name') { take('first', 'extra'); take('last', 'extra') }
    if (role === 'first' || role === 'last') {
      const n = this.col('name')
      if (n) n.role = role === 'first' && !this.col('last') ? 'last' : role === 'last' && !this.col('first') ? 'first' : 'extra'
    }
    if (role === 'address') { take('street', 'extra'); take('city', 'extra'); take('postcode', 'extra') }
    if (role === 'place') { take('city', 'extra'); take('postcode', 'extra') }
    if (!this.moved.includes(index)) this.moved.push(index)
    this.layout.how = readHow(this.layout.rows, this.layout.columns, this.delim, asideText(this.layout.junk, this.name))
    this.reread()
  }

  flip(what: 'order' | 'lastFirst' | 'negated' | 'invert') {
    if (this.locked) throw new PlainError(409, 'These rows are in the book. Take the import back first, then change the column.')
    const h = this.layout.how
    if (what === 'order') h.order = h.order === 'mdy' ? 'dmy' : 'mdy'
    if (what === 'lastFirst') h.lastFirst = !h.lastFirst
    if (what === 'negated') h.negated = !h.negated
    if (what === 'invert') h.money = { ...h.money, invert: !h.money.invert }
    this.reread()
  }

  // ------------------------------------------------------------ into the book and out again

  waiting() { return this.rows.filter((r) => !r.inBook && !r.skipped && r.problems.length) }
  ready() { return this.rows.filter((r) => !r.inBook && !r.skipped && !r.problems.length) }

  commit(book: Book, at = new Date().toISOString()): Commit {
    const ready = this.ready()
    const d = book.add(this.id, ready.map((r) => ({ line: r.line, v: r.values })))
    for (const r of ready) {
      r.inBook = true
      const f = d.fate.get(r.line)!
      if (!f.joined) this.founders.set(f.id, r.line)
      else this.fate.set(r.line, this.founders.has(f.id) ? { line: this.founders.get(f.id) } : { name: book.get(f.id)?.name })
    }
    const c: Commit = { at, added: d.added, changed: d.changed, waiting: this.waiting().length, joined: [...d.fate.values()].filter((f) => f.joined).length, rows: ready.length }
    if (ready.length || !this.commits.length) this.commits.push(c)
    if (ready.length) this.undone = null
    return c
  }

  undo(book: Book, at = new Date().toISOString()) {
    const d = book.remove(this.id)
    for (const r of this.rows) r.inBook = false
    this.commits = []
    this.fate.clear()
    this.founders.clear()
    this.undone = { at, removed: d.removed, restored: d.restored }
    return this.undone
  }

  // ------------------------------------------------------------ what it says about itself

  private domains: string[] | null = null
  private knownDomains() {
    if (this.domains) return this.domains
    const m = new Map<string, number>()
    for (const r of this.rows) if (r.values.email) { const d = r.values.email.split('@')[1].toLowerCase(); m.set(d, (m.get(d) ?? 0) + 1) }
    return (this.domains = [...m].filter(([, n]) => n >= 2 || m.size < 4).map(([d]) => d))
  }
  suggestion(p: Problem): string | null {
    if (p.field === 'email' && p.raw) return suggestEmail(p.raw, this.knownDomains())
    return null
  }
  choices(p: Problem): string[] {
    if (p.kind === 'email-two') return p.raw.split(/[\s;,/|]+|\bor\b|\band\b|\bund\b/).filter(isEmail)
    if (p.kind === 'phone-two') return p.raw.split(/\s*(?:[;,|]|\/|\bor\b|\band\b|\boder\b|&)\s*/).filter((x) => looksLikePhone(x))
    return []
  }

  /** The numbers the file itself gives at its foot, next to what was read. */
  claims() {
    const out: { customers?: number; owes?: number; line?: number } = {}
    const owes = this.col('owes')
    for (const j of this.layout.junk) if (j.why === 'total') {
      for (const c of j.cells) { const m = /^(?:total:?\s*)?([\d.,]+) (customers?|clients?|members?|rows?|records?|kunden|accounts?|entries|guests?)\b/i.exec(tidy(c)); if (m) { out.customers = +m[1].replace(/\D/g, ''); out.line = j.line } }
      if (owes) { const r = readMoney(j.cells[owes.index] ?? '', this.layout.how.money); if (r.ok && r.value !== null) { out.owes = r.value; out.line = j.line } }
    }
    return out
  }
  owed() {
    const owes = this.col('owes')
    if (!owes) return null
    let sum = 0, n = 0
    const credit = this.col('credit')
    for (const r of this.rows) {
      const m = readMoney(r.cells[owes.index] ?? '', this.layout.how.money), c = readMoney(credit ? r.cells[credit.index] ?? '' : '', this.layout.how.money)
      if (m.ok && m.value !== null) { sum += m.value; n++ }
      if (c.ok && c.value !== null) { sum -= Math.abs(c.value); n++ }
    }
    return n ? sum : null
  }

  /** How this shop writes money, so the page can write it back the same way. */
  moneyLook() {
    const owes = this.col('owes')
    let symbol = ''
    if (owes) for (const r of this.rows) { const m = /[$£€]|\b(?:EUR|GBP|USD|CHF|kr)\b/.exec(r.cells[owes.index] ?? ''); if (m) { symbol = m[0]; break } }
    return { symbol, decimal: this.layout.how.money.decimal }
  }

  report() {
    const w = this.waiting()
    return {
      id: this.id,
      rows: this.rows.length,
      columns: this.layout.columns.map((c) => ({ heading: c.heading, field: FIELD_OF[c.role], ...(c.role !== FIELD_OF[c.role] && FIELD_OF[c.role] === 'name' ? { part: c.role } : {}), ...(c.role === 'address' ? { fields: ['street', 'city', 'postcode'] } : c.role === 'place' ? { fields: ['postcode', 'city'] } : {}) })),
      waiting: w.map((r) => ({ line: r.line, field: r.problems[0].field, reason: r.problems[0].reason, value: r.problems[0].raw || null, ...(r.problems.length > 1 ? { also: r.problems.slice(1).map((p) => ({ field: p.field, reason: p.reason, value: p.raw || null })) } : {}) })),
    }
  }
}

function workbook(b: Uint8Array): Rec[] | null {
  if (!(b[0] === 0x50 && b[1] === 0x4b && b[2] === 3 && b[3] === 4)) return null
  try {
    const r = readWorkbook(b)
    if (r) return r
  } catch { /* said below */ }
  throw new PlainError(415, 'We can’t open that file. If it comes from a spreadsheet, open it there, choose “Save as” or “Download”, pick CSV, and drop that here.')
}

/** Files that aren't lists at all: say so kindly, and say what to do. */
function refuse(b: Uint8Array) {
  const is = (...x: number[]) => x.every((v, i) => b[i] === v)
  if (is(0xd0, 0xcf, 0x11, 0xe0)) throw new PlainError(415, 'That is an old Excel file. Open it, choose “Save as”, pick CSV, and drop that here.')
  if (is(0x25, 0x50, 0x44, 0x46)) throw new PlainError(415, 'That is a PDF, made for printing. Ask your old till for a list it calls “export” or “CSV”, and drop that here.')
  if (is(0x89, 0x50, 0x4e, 0x47) || is(0xff, 0xd8, 0xff) || is(0x47, 0x49, 0x46)) throw new PlainError(415, 'That is a picture. We need the list itself, as a file.')
  if (is(0x1f, 0x8b)) throw new PlainError(415, 'That file is packed. Unpack it first, then drop what is inside.')
}

export { headScore, norm, nameKey, phoneKey }
export type { Role, Column }
