// The rows that wait, gathered into jobs: forty rows with one problem are one job.
import { isEmail, readEmail, tidy } from './read.ts'
import { FIELDS, type Field } from './book.ts'
import type { Importer, Row, Problem } from './importer.ts'

export type Item = {
  line: number; name: string | null; email: string | null; phone: string | null; city: string | null; street: string | null
  raw: string; reason: string; field: Field; suggestion: string | null; choices: string[]; canClear: boolean
  also: { field: Field; raw: string; reason: string; suggestion: string | null }[]
}
export type Job = { key: string; field: Field; kind: string; title: string; hint: string; items: Item[]; clearable: number; clearText: string; suggested: number }

const GROUP: Record<string, string> = {
  'email-at': 'email', 'email-end': 'email', 'email-no-at': 'email', 'email-bad': 'email', 'email-two': 'email-two',
  'phone-length': 'phone', 'phone-bad': 'phone', 'date-none': 'date', 'date-bad': 'date-bad', 'date-part': 'date-part',
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : `${n} ${many}`)
const WHAT: Record<Field, [string, string]> = {
  name: ['name', 'names'], email: ['email', 'emails'], phone: ['phone number', 'phone numbers'], street: ['street', 'streets'], city: ['town', 'towns'],
  postcode: ['postcode', 'postcodes'], since: ['date', 'dates'], owesCents: ['amount', 'amounts'], mayEmail: ['yes or no', 'yes-or-noes'],
}
const EMPTY: Record<Field, string> = {
  name: 'Leave the name empty', email: 'Bring them in without an email', phone: 'Bring them in without a phone number', street: 'Bring them in without a street', city: 'Bring them in without a town',
  postcode: 'Bring them in without a postcode', since: 'Bring them in without a date', owesCents: 'Bring them in without an amount', mayEmail: 'Don’t email them',
}

function words(kind: string, field: Field, n: number): { title: string; hint: string } {
  const [one, many] = WHAT[field]
  switch (kind) {
    case 'email': return { title: plural(n, 'An email that can’t be right', 'emails that can’t be right'), hint: n === 1 ? 'Mail sent there would come back.' : 'Mail sent to these would come back.' }
    case 'email-two': return { title: plural(n, 'Two emails in one place', 'rows with two emails'), hint: 'The book keeps one for each person. Pick it.' }
    case 'phone-ruined': return { title: plural(n, 'A phone number the spreadsheet ruined', 'phone numbers the spreadsheet ruined'), hint: 'It rounded them off when it saved the file, so the last digits are gone from the file itself. If you have the number somewhere, type it here.' }
    case 'phone-two': return { title: plural(n, 'Two phone numbers in one place', 'rows with two phone numbers'), hint: 'The book keeps one for each person. Pick it.' }
    case 'phone': return { title: plural(n, 'A phone number that can’t be right', 'phone numbers that can’t be right'), hint: 'Nobody would pick up.' }
    case 'date': return { title: plural(n, 'A date that doesn’t exist', 'dates that don’t exist'), hint: 'We won’t guess which day was meant.' }
    case 'date-part': return { title: plural(n, 'A date with a piece missing', 'dates with a piece missing'), hint: 'The book keeps the whole date.' }
    case 'date-bad': return { title: plural(n, 'A date we can’t read', 'dates we can’t read'), hint: 'It should be a day, a month and a year.' }
    case 'sheet-error': return { title: plural(n, `A ${one} the spreadsheet lost`, `${many} the spreadsheet lost`), hint: 'A formula in the spreadsheet broke, and this is all it saved.' }
    case 'name-missing': return { title: plural(n, 'Somebody without a name', 'people without a name'), hint: 'The email often says who it is.' }
    case 'no-contact': return { title: plural(n, 'Somebody you can’t reach', 'people you can’t reach'), hint: 'No email and no phone number in the file. One of the two is enough.' }
    case 'lost-letter': return { title: plural(n, `A ${one} with a letter missing`, `${many} with a letter missing`), hint: 'The letter was already gone when the file was made.' }
    case 'number-ruined': return { title: plural(n, `A ${one} the spreadsheet ruined`, `${many} the spreadsheet ruined`), hint: 'It rounded them off when it saved the file.' }
    case 'flag-bad': return { title: plural(n, 'Neither yes nor no', 'that are neither yes nor no'), hint: 'May you send this person email? Type yes or no.' }
    default: return { title: plural(n, `A ${one} we can’t read`, `${many} we can’t read`), hint: 'Type it the way it should be.' }
  }
}

function clears(imp: Importer, row: Row, p: Problem): boolean {
  if (p.field === 'name' || p.kind === 'no-contact' || p.kind === 'name-missing') return false
  if (row.problems.length > 1) return false
  if (p.field === 'email') return !!row.values.phone
  if (p.field === 'phone') return !!row.values.email
  return true
}

export function jobs(imp: Importer): Job[] {
  const groups = new Map<string, { field: Field; kind: string; rows: Row[] }>()
  for (const r of imp.waiting()) {
    const p = r.problems[0]
    const kind = GROUP[p.kind] ?? p.kind
    const key = `${p.field}:${kind}`
    if (!groups.has(key)) groups.set(key, { field: p.field, kind, rows: [] })
    groups.get(key)!.rows.push(r)
  }
  return [...groups].map(([key, g]) => {
    const items: Item[] = g.rows.map((r) => {
      const p = r.problems[0]
      const v = r.values
      return {
        line: r.line, name: v.name, email: v.email, phone: v.phone, city: v.city, street: v.street,
        raw: p.raw, reason: p.reason, field: p.field, suggestion: imp.suggestion(p), choices: imp.choices(p), canClear: clears(imp, r, p),
        also: r.problems.slice(1).map((q) => ({ field: q.field, raw: q.raw, reason: q.reason, suggestion: imp.suggestion(q) })),
      }
    })
    const n = items.length
    return { key, field: g.field, kind: g.kind, ...words(g.kind, g.field, n), items, clearable: items.filter((i) => i.canClear).length, clearText: EMPTY[g.field], suggested: items.filter((i) => i.suggestion && !i.also.length).length }
  }).sort((a, b) => FIELDS.indexOf(a.field) - FIELDS.indexOf(b.field))
}

/** Somebody put one row right. Which other rows does the very same correction fix? Offered, never done unasked. */
export function likeIt(imp: Importer, line: number, field: Field, raw: string, typed: string): { line: number; name: string | null; raw: string; value: string }[] {
  const t = tidy(typed)
  const out: { line: number; name: string | null; raw: string; value: string }[] = []
  const others = imp.waiting().filter((r) => r.line !== line && r.problems[0].field === field && r.problems.length === 1)
  if (!others.length || !raw) return out
  const offer = (r: Row, value: string) => out.push({ line: r.line, name: r.values.name, raw: r.problems[0].raw, value })

  if (t === '') {
    const kind = imp.row(line)?.problems[0]?.kind
    for (const r of others) if (clears(imp, r, r.problems[0]) && (!kind || r.problems[0].kind === kind)) offer(r, '')
    return out
  }
  if (field === 'mayEmail' || field === 'owesCents' || field === 'city' || field === 'postcode') {
    for (const r of others) if (r.problems[0].raw.toLowerCase() === raw.toLowerCase()) offer(r, t)
    return out
  }
  if (field !== 'email' || !isEmail(t)) return out
  // What changed between what was there and what was typed?
  let a = 0
  while (a < raw.length && a < t.length && raw[a].toLowerCase() === t[a].toLowerCase()) a++
  let b = 0
  while (b < raw.length - a && b < t.length - a && raw[raw.length - 1 - b].toLowerCase() === t[t.length - 1 - b].toLowerCase()) b++
  const was = raw.slice(a, raw.length - b), now = t.slice(a, t.length - b)
  const tail = raw.includes('@') ? raw.slice(raw.lastIndexOf('@')).toLowerCase() : null
  for (const r of others) {
    const x = r.problems[0].raw
    let y: string | null = null
    const xt = x.includes('@') ? x.slice(x.lastIndexOf('@')).toLowerCase() : null
    if (tail && xt === tail && b === 0) y = x.slice(0, x.lastIndexOf('@')) + t.slice(t.lastIndexOf('@'))
    else if (!raw.includes('@') && !was && b === 0 && now.startsWith('@') && !x.includes('@') && !/\s/.test(x)) y = x + now
    else if (was && was.trim() !== '' && x.split(was).length === 2) y = x.replace(was, now)
    else if (!was && now === '' ) y = null
    if (!y && /@@/.test(raw) && !/@@/.test(t)) y = x.replace(/@+/, '@')
    if (y && isEmail(y) && readEmail(y).ok) offer(r, y)
  }
  return out
}
