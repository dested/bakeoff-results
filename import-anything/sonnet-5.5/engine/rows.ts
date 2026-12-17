// One line of the file → one would-be customer, with everything that stops it from coming in.

import { fold, FIRST_NAMES, SURNAME_FIRST, type Column, type Field } from './columns.ts'
import type { Sheet, SheetRec } from './read.ts'
import {
  excelSerial, flipName, isNothing, readDate, readEmail, readMoney, readName, readPhone, readPlace, readPostcode, readYesNo,
  sheetError, splitAddress, tidyName, type Problem, type Read,
} from './values.ts'

export interface Values {
  name: string | null
  email: string | null
  phone: string | null
  street: string | null
  city: string | null
  postcode: string | null
  since: string | null
  owesCents: number | null
  mayEmail: boolean | null
  extra: Record<string, string>
}

export type CustomerField = Exclude<keyof Values, 'extra'>
export const CUSTOMER_FIELDS: CustomerField[] = ['name', 'email', 'phone', 'street', 'city', 'postcode', 'since', 'owesCents', 'mayEmail']

export interface RowProblem extends Problem {
  field: CustomerField
  /** what the file says */
  raw: string
}

export interface Row {
  line: number
  values: Values
  problems: RowProblem[]
  /** things we changed that the person might want to know about */
  notes: string[]
}

export type Fixes = Partial<Record<CustomerField, string>>

export const emptyValues = (): Values => ({
  name: null, email: null, phone: null, street: null, city: null, postcode: null, since: null, owesCents: null, mayEmail: null, extra: {},
})

/** "edithpapadakis88@…" → "Edith Papadakis", offered (never applied) for a nameless line. */
export function nameFromEmail(email: string | null): string | undefined {
  if (!email) return
  const local = fold(email.split('@')[0]).replace(/\d+$/, '')
  const parts = local.split(/[._-]+/).filter(Boolean)
  if (parts.length === 2 && parts.every((p) => /^[a-z]{2,}$/.test(p))) return tidyName(parts.join(' '))
  if (parts.length === 1)
    for (let i = parts[0].length - 2; i >= 3; i--)
      if (FIRST_NAMES.has(parts[0].slice(0, i))) return tidyName(`${parts[0].slice(0, i)} ${parts[0].slice(i)}`)
}

export function buildRow(sheet: Sheet, rec: SheetRec, fixes: Fixes = {}): Row {
  const values = emptyValues()
  const problems: RowProblem[] = []
  const notes: string[] = []
  const cell = (c: Column) => (rec.cells[c.index] ?? '').trim()
  const of = (f: Field) => sheet.columns.filter((c) => c.field === f)
  const first = (f: Field) => of(f).find((c) => !isNothing(cell(c))) ?? of(f)[0]

  function set<K extends CustomerField>(field: K, raw: string, read: Read<Values[K]>) {
    values[field] = read.value
    if (read.problem) problems.push({ ...read.problem, field, raw })
  }
  const typed = (f: CustomerField) => (fixes[f] === undefined ? undefined : fixes[f]!.trim())

  // ---- address in one cell
  const addressCol = first('address')
  const address = addressCol && cell(addressCol) ? splitAddress(cell(addressCol)) : null

  // ---- name
  const words = (s: string) => s.split(/[\s,]+/).map((w) => w.replace(/[^\p{L}]/gu, '')).filter(Boolean)
  {
    const fix = typed('name')
    if (fix !== undefined) set('name', fix, readName(flipName(fix)))
    else {
      const f = first('firstName')
      const l = first('lastName')
      const n = first('name')
      if (f || l) {
        const parts = [f ? cell(f) : n ? cell(n) : '', l ? cell(l) : n && f ? cell(n) : ''].map((p) => (isNothing(p) ? '' : p))
        const joined = parts.filter(Boolean).join(' ')
        // "#REF!" in either half spoils the name, even with a good half beside it
        const spoiled = parts.map((p) => (p ? sheetError(p, 'name') : undefined)).find(Boolean)
        set('name', joined, spoiled ? { value: null, problem: spoiled } : readName(joined))
      } else if (n) {
        let raw = cell(n)
        const shout = SURNAME_FIRST.exec(raw)
        if (n.surnameFirst && shout) raw = `${shout[1]}, ${shout[2]}`
        set('name', cell(n), readName(flipName(raw)))
      }
    }
    // we had to guess at the capitals: a better-written copy of the same name should win
    const written = [first('firstName'), first('lastName'), first('name')].map((c) => (c ? cell(c) : '')).join(' ')
    const letters = written.replace(/[^\p{L}]/gu, '')
    if (fix === undefined && letters && words(written).some((w) => w.length > 2 && (w === w.toUpperCase() || w === w.toLowerCase()) && w.toUpperCase() !== w.toLowerCase())) notes.push('name-recased')
  }

  // ---- email (a second email column stands in when the first is empty)
  const emails = of('email')
  const emailCol = first('email')
  {
    const raw = typed('email') ?? (emailCol ? cell(emailCol) : '')
    set('email', raw, readEmail(raw, sheet.domains))
  }

  // ---- phone (a second phone column stands in when the first is empty)
  // the mobile is the number to ring, wherever it sits
  const mobile = (c: Column) => (/mobile|cell|handy|mobil|portable|gsm|mobiel|movil|móvil/i.test(c.heading) ? 0 : 1)
  const phones = of('phone').sort((a, b) => mobile(a) - mobile(b))
  const phoneCol = phones.find((c) => !isNothing(cell(c))) ?? phones[0]
  {
    const raw = typed('phone') ?? (phoneCol ? cell(phoneCol) : '')
    set('phone', raw, readPhone(raw))
  }

  // ---- street, city, postcode
  {
    const streets = of('street').map(cell).filter(Boolean)
    const raw = typed('street') ?? (streets.length ? streets.join(', ') : address?.street ?? '')
    const spoiled = typed('street') === undefined ? streets.map((s) => sheetError(s, 'street')).find(Boolean) : undefined
    set('street', raw, spoiled ? { value: null, problem: spoiled } : readPlace(raw, 'street'))
  }
  {
    const c = first('city')
    const raw = typed('city') ?? (c ? cell(c) : address?.city ?? '')
    set('city', raw, readPlace(raw, 'town'))
  }
  {
    const c = first('postcode')
    const raw = typed('postcode') ?? (c ? cell(c) : address?.postcode ?? '')
    const pad = !!c?.pad && typed('postcode') === undefined
    set('postcode', raw, readPostcode(raw, pad))
    if (pad && values.postcode && values.postcode !== raw.replace(/\.0+$/, '')) notes.push('postcode-zero')
  }

  // ---- since
  {
    const c = first('since')
    const order = c?.order ?? sheet.orderHint
    const fix = typed('since')
    const raw = fix ?? (c ? cell(c) : '')
    set('since', raw, readDate(raw, order, fix === undefined && !!c?.serial))
    if (fix === undefined && values.since && /^\d{5}(\.\d+)?$/.test(raw) && excelSerial(+raw) === values.since) notes.push('date-serial')
  }

  // ---- money (a ledger may keep it on two sides, or say Dr/Cr in the next column)
  {
    const fix = typed('owesCents')
    if (fix !== undefined) set('owesCents', fix, readMoney(fix, first('owesCents')?.decimal ?? '.', false))
    else {
      let total: number | null = null
      let problem: Read<number>['problem']
      let written = ''
      for (const c of of('owesCents')) {
        const raw = rec.cells[c.index] ?? ''
        const read = readMoney(raw, c.decimal ?? '.', !!c.accounting)
        if (read.problem && !problem) [problem, written] = [read.problem, raw.trim()]
        if (read.value !== null) total = (total ?? 0) + (c.negate ? -read.value : read.value) || 0
      }
      const way = sheet.columns.find((c) => c.drcr)
      if (way && total !== null && total > 0 && /^cr/i.test(cell(way))) total = -total
      set('owesCents', written, { value: problem ? null : total, problem })
    }
  }

  // ---- may we email
  {
    const c = first('mayEmail')
    const fix = typed('mayEmail')
    const raw = fix ?? (c ? cell(c) : '')
    set('mayEmail', raw, readYesNo(raw, fix === undefined && !!c?.inverted))
  }

  // ---- everything the book has no place for
  for (const c of sheet.columns) {
    const spare = c.field === 'extra' || (c.field === 'phone' && c !== phoneCol) || (c.field === 'email' && c !== emailCol && emails.length > 1)
    if (!spare) continue
    const v = (rec.cells[c.index] ?? '').trim()
    if (v) values.extra[c.heading] = v
  }
  if (address?.region) values.extra['State'] = address.region
  if (address?.country) values.extra['Country'] = address.country
  if (rec.surplus?.length) values.extra['More on this line'] = rec.surplus.join(', ')

  // ---- the book's own rule
  const has = (f: CustomerField) => problems.some((p) => p.field === f)
  // once somebody has looked at the line and typed something, their word settles it
  if (rec.shifted && !Object.keys(fixes).length)
    problems.unshift({ field: 'name', kind: 'shifted', raw: rec.raw.slice(0, 200), reason: 'This line has more pieces than there are columns, so some may be in the wrong place.' })
  if (!values.name && !has('name')) {
    problems.unshift({ field: 'name', kind: 'no-name', raw: '', reason: 'There is no name on this line.', suggestion: nameFromEmail(values.email) })
  }
  if (!values.email && !values.phone && !has('email') && !has('phone')) {
    problems.push({ field: 'email', kind: 'no-contact', raw: '', reason: 'No email address and no phone number. The book needs one of them.' })
  }
  return { line: rec.line, values, problems, notes }
}

export function buildRows(sheet: Sheet, fixes: Record<number, Fixes>): Row[] {
  return sheet.records.filter((r) => r.kind === 'row').map((r) => buildRow(sheet, r, fixes[r.line]))
}
