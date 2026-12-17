// Reading one value. Each reader either understands what is written or says, in plain words, why not.
// Nothing here ever guesses: a suggestion is only ever offered to the person, never applied.

export type Problem = {
  /** stable id used to put the same problem in one job */
  kind: string
  reason: string
  suggestion?: string
}

export type Read<T> = { value: T | null; problem?: Problem }

const ok = <T>(value: T | null): Read<T> => ({ value })
const bad = <T>(kind: string, reason: string, suggestion?: string): Read<T> => ({
  value: null,
  problem: { kind, reason, suggestion },
})

/** Words older programs write when they mean "nothing here". */
const NOTHING = /^(n\/a|n\.a\.|null|\(null\)|nil|none|\(none\)|\(blank\)|-{1,3}|—|–|no e-?mail|no phone|keine)$/i
export const SHEET_ERROR = /^(#(n\/a|ref!|value!|div\/0!|name\?|num!|null!|spill!|calc!|error!?)|#{3,})$/i

export const isNothing = (s: string) => !s || NOTHING.test(s)

export function sheetError(raw: string, what: string): Problem | undefined {
  if (SHEET_ERROR.test(raw))
    return { kind: 'sheet-error', reason: `The spreadsheet put an error (${raw}) where the ${what} should be.` }
  if (raw.includes('\ufffd') || /\p{L}\?\p{Ll}/u.test(raw))
    return { kind: 'garbled', reason: `Some letters in this ${what} were lost before the file reached us.` }
}

// ---------------------------------------------------------------- email

const EMAIL = /^[^\s@<>(),;:"[\]\\]+@[^\s@<>(),;:"[\]\\.]+(\.[^\s@<>(),;:"[\]\\.]+)*\.[\p{L}]{2,}$/u

export function isEmail(s: string): boolean {
  return EMAIL.test(s) && !s.includes('..') && !/^\.|\.@/.test(s)
}

export function readEmail(input: string, domains: string[] = []): Read<string> {
  let s = input.trim()
  if (isNothing(s)) return ok<string>(null)
  const err = sheetError(s, 'email address')
  if (err) return { value: null, problem: err }
  if (s.length > 320) return bad('email-bad', 'This is far too long to be an email address.')
  const angled = /<([^<>]+@[^<>]+)>\s*$/.exec(s)
  if (angled) s = angled[1].trim()
  s = s.replace(/^mailto:/i, '')
  if (isEmail(s)) return ok(s === s.toUpperCase() ? s.toLowerCase() : s)

  const suggest = (t: string) => (isEmail(t) ? t : undefined)
  const emails = s.split(/\s*(?:[;,/|]|\s(?:and|or)\s|\s)\s*/).filter(isEmail)
  if (emails.length > 1) return bad('email-two', 'There are two email addresses here. The book holds one.', emails[0])
  if (/@\s*@/.test(s)) return bad('email-double-at', 'The email address has two @ signs.', suggest(s.replace(/@\s*@+/, '@')))
  const at = /^(\S+)\s+(?:at|\(at\)|\[at\])\s+(\S+)$/i.exec(s) ?? /^(\S+?)(?:\(at\)|\[at\])(\S+)$/i.exec(s)
  if (at) return bad('email-at-word', 'The email address says “at” instead of @.', suggest(`${at[1]}@${at[2]}`))
  if (/^[^@]+@[^@]+,[a-z]{2,}$/i.test(s))
    return bad('email-comma', 'The email address has a comma where a dot goes.', suggest(s.replace(/,([a-z]+)$/i, '.$1')))
  if (/\s/.test(s) && isEmail(s.replace(/\s+/g, '')))
    return bad('email-space', 'The email address has a space in it.', s.replace(/\s+/g, ''))
  const cut = /^([^@\s]+)@([^@\s]*?)\.?$/.exec(s)
  if (cut) {
    const [, local, domain] = cut
    const full = domains.filter((d) => d.startsWith(domain.toLowerCase()) && d !== domain.toLowerCase())
    if (domain && (s.endsWith('.') || !domain.includes('.'))) {
      const guess = full.length === 1 ? `${local}@${full[0]}` : suggest(s.replace(/\.+$/, ''))
      return bad('email-cut', 'The end of the email address is missing.', guess)
    }
    if (!domain) return bad('email-cut', 'The email address stops at the @.')
  }
  if (!s.includes('@')) return bad('email-no-at', 'This email address has no @ in it.')
  return bad('email-bad', 'This is not an email address.', suggest(s.replace(/[.,;:]+$/, '').replace(/\.{2,}/g, '.')))
}

// ---------------------------------------------------------------- phone

export function readPhone(input: string): Read<string> {
  let s = input.trim()
  if (isNothing(s)) return ok<string>(null)
  if (s.length > 80) return bad('phone-bad', 'This is far too long to be a phone number.')
  if (/^-?\d+([.,]\d+)?\s*e\s*\+\s*\d+$/i.test(s))
    return bad('phone-spreadsheet', `The spreadsheet turned this phone number into ${s}, so its last digits are lost.`)
  const err = sheetError(s, 'phone number')
  if (err) return { value: null, problem: err }
  s = s.replace(/^(\d{7,})\.0+$/, '$1').replace(/\s+/g, ' ')
  const core = s.replace(/\b(ext|x|extn)\.?\s*\d+$/i, '').replace(/\b(mobile|cell|home|work|tel|phone|h|m|w)\b[.:]?/gi, '')
  const digits = core.replace(/\D/g, '')
  if (/\p{L}/u.test(core) || /[@#*=?!$%]/.test(core)) return bad('phone-bad', 'This is not a phone number.')
  if (digits.length < 6) return bad('phone-short', 'This phone number is too short.')
  if (/^0+$/.test(digits)) return bad('phone-bad', 'This is a row of noughts, not a phone number.')
  if (digits.length > 26) return bad('phone-long', 'This phone number is too long.')
  return ok(s)
}

// ---------------------------------------------------------------- dates

export type DateOrder = 'dmy' | 'mdy' | 'ymd'

const MONTHS: Record<string, number> = {}
;[
  'jan january januar janvier enero gennaio januari janeiro',
  'feb february februar février fevrier febrero febbraio februari fevereiro',
  'mar march märz maerz mär mars marzo maart março mrt',
  'apr april avril abril aprile avr abr',
  'may mai mayo maggio mei maio',
  'jun june juni juin junio giugno junho',
  'jul july juli juillet julio luglio julho juil',
  'aug august août aout agosto augustus ago',
  'sep sept september septembre septiembre settembre setembro set',
  'oct october oktober octobre octubre ottobre outubro okt out ott',
  'nov november novembre noviembre novembro',
  'dec december dezember décembre decembre diciembre dicembre dezembro dez dic déc',
].forEach((names, i) => names.split(' ').forEach((n) => (MONTHS[n] = i + 1)))

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export function prettyDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return `${d} ${MONTH_NAMES[m - 1]} ${y}`
}

const fullYear = (y: string) => {
  const n = Number(y)
  if (y.length > 2) return n
  return n <= (new Date().getFullYear() % 100) + 2 ? 2000 + n : 1900 + n
}

const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate()
const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`

function checked(y: number, m: number, d: number, raw: string): Read<string> {
  if (y >= 1850 && y <= 2100 && m >= 1 && m <= 12 && d >= 1) {
    const max = daysIn(y, m)
    if (d <= max) return ok(iso(y, m, d))
    return bad('date-impossible', `There is no ${d} ${MONTH_NAMES[m - 1]} ${y}. That month has ${max} days.`, prettyDate(iso(y, m, max)))
  }
  return bad('date-impossible', `“${raw}” is not a date that exists.`)
}

const NUMERIC = /^(\d{1,4})\s*[./\-\s]\s*(\d{1,2})\s*[./\-\s]\s*(\d{1,4})$/
const TIME_TAIL = /(?:[ T]|,\s*|\sat\s)\s*\d{1,2}:\d{2}(:\d{2}(\.\d+)?)?\s*([ap]\.?m\.?)?\s*(z|utc|gmt|bst|cet|cest|est|edt|pst|pdt|[+-]\d{2}:?\d{2})?$/i
const WEEKDAY = /^(mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun|monday|tuesday|wednesday|thursday|friday|saturday|sunday|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)\.?,?\s+(?=\d)/i

/** The date itself, without the weekday in front, the time behind or the apostrophe in "Jan ’09". */
const bareDate = (s: string) =>
  s
    .trim()
    .replace(WEEKDAY, '')
    .replace(TIME_TAIL, '')
    .replace(/[\s\-/]['’](\d\d)$/, ' $1')

export function excelSerial(n: number): string {
  const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(n) * 86400000)
  return iso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate())
}

/** The two leading numbers of an all-numeric date, to work out whether a column is day-first. */
export function dayMonthParts(s: string): [number, number] | null {
  if (s.length > 60) return null
  const m = NUMERIC.exec(bareDate(s))
  if (!m || m[1].length === 4) return null
  return [Number(m[1]), Number(m[2])]
}

export function looksLikeDate(s: string): boolean {
  if (s.length > 60) return false
  const t = bareDate(s)
  if (/^(19|20)\d\d(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])$/.test(t)) return true
  if (NUMERIC.test(t)) {
    const m = NUMERIC.exec(t)!
    return (m[1].length === 4 && m[3].length <= 2) || (m[1].length <= 2 && (m[3].length === 4 || m[3].length === 2))
  }
  return namedMonth(t) !== null
}

function namedMonth(t: string): [string, number, string] | null {
  const u = t.toLowerCase().replace(/^(mon|tue|wed|thu|fri|sat|sun)[a-z]*,?\s+/, '')
  let m = /^(\d{1,2})(?:st|nd|rd|th|er|º|°|\.)?[\s\-/.]*(?:(?:de|of)\s+)?([\p{L}]{3,})\.?[\s\-/.,']*(?:de\s+)?(\d{4}|\d{2})$/u.exec(u)
  if (m && MONTHS[m[2]]) return [m[1], MONTHS[m[2]], m[3]]
  m = /^([\p{L}]{3,})\.?[\s\-/.]*(\d{1,2})(?:st|nd|rd|th)?[\s,\-/.']+(\d{4}|\d{2})$/u.exec(u)
  if (m && MONTHS[m[1]]) return [m[2], MONTHS[m[1]], m[3]]
  m = /^(\d{4})[\s\-/.]+([\p{L}]{3,})[\s\-/.]+(\d{1,2})$/u.exec(u)
  if (m && MONTHS[m[2]]) return [m[3], MONTHS[m[2]], m[1]]
  return null
}

export function readDate(input: string, order: DateOrder, serial: boolean): Read<string> {
  const s = input.trim()
  if (isNothing(s) || /^0{1,4}[-./]0{1,2}[-./]0{1,4}$/.test(s)) return ok<string>(null)
  const err = sheetError(s, 'date')
  if (err) return { value: null, problem: err }
  if (s.length > 60) return bad('date-unreadable', 'This is not a date.')
  const t = bareDate(s)

  if (/^\d{8}$/.test(t)) return checked(+t.slice(0, 4), +t.slice(4, 6), +t.slice(6), s)
  if (/^\d{5}(\.\d+)?$/.test(t) && (serial || (+t > 30000 && +t < 60000))) return ok(excelSerial(+t))

  const named = namedMonth(t)
  if (named) return checked(fullYear(named[2]), named[1], +named[0], s)

  const m = NUMERIC.exec(t)
  if (m) {
    const [, a, b, c] = m
    if (a.length === 4) return checked(+a, +b, +c, s)
    if (c.length === 4 || c.length === 2) {
      let day = order === 'mdy' ? +b : +a
      let month = order === 'mdy' ? +a : +b
      if (month > 12 && day <= 12) {
        // written the other way round from the rest of the column: ask, don't assume
        const real = day <= 31 && month <= daysIn(fullYear(c), day) ? iso(fullYear(c), day, month) : undefined
        return bad(
          'date-order',
          `“${s}” is written ${order === 'mdy' ? 'day' : 'month'} first, unlike the other dates in this file.`,
          real && prettyDate(real),
        )
      }
      return checked(fullYear(c), month, day, s)
    }
  }
  if (/^\d{4}$/.test(t)) return bad('date-partial', `Only a year (${s}), not a date.`, `1 January ${s}`)
  const my = /^([\p{L}]{3,})\.?\s+(\d{4})$/u.exec(t)
  if (my && MONTHS[my[1].toLowerCase()])
    return bad('date-partial', `“${s}” has no day in it.`, `1 ${MONTH_NAMES[MONTHS[my[1].toLowerCase()] - 1]} ${my[2]}`)
  return bad('date-unreadable', `“${s}” is not a date.`)
}

// ---------------------------------------------------------------- money

export type Decimal = '.' | ','

export const CURRENCY = /(us\$|a\$|c\$|nz\$|[$€£¥₩₹]|(?<![\p{L}])(eur|usd|gbp|chf|aud|cad|nzd|sek|nok|dkk|pln|kr|zł|fr\.?)(?![\p{L}]))/giu

/** Returns whole cents. */
export function readMoney(input: string, decimal: Decimal, accounting = false): Read<number> {
  const raw = input.trim()
  if (!raw) return ok<number>(null)
  if (raw.length > 40) return bad('money-unreadable', 'This is not an amount of money.')
  if (/^-?\d+([.,]\d+)?\s*e\s*\+\s*\d+$/i.test(raw))
    return bad('money-spreadsheet', `The spreadsheet turned this amount into ${raw}, so the exact figure is lost.`)
  if (SHEET_ERROR.test(raw)) return { value: null, problem: sheetError(raw, 'amount') }
  let s = raw.replace(CURRENCY, '').trim()
  // an accounting sheet writes zero as a lone dash
  if (/^[-–—]$/.test(s)) return ok<number>(accounting || s !== raw ? 0 : null)
  if (/^(nil|none|zero|nothing)$/i.test(s)) return ok<number>(0)
  if (isNothing(s)) return ok<number>(null)
  // the Swiss and Dutch "12.-" and "12,-" mean no pence, not a minus
  s = s.replace(/(\d)[.,](-{1,2}|—)(?=\s|$)/, '$1')
  let sign = 1
  const ahead = /^(cr|dr)\.?\s*(?=[\d(])/i.exec(s)
  if (ahead) {
    if (/^c/i.test(ahead[1])) sign = -1
    s = s.slice(ahead[0].length)
  }
  const credit = /(?<![\p{L}])(cr|credit|h|haben)\.?$/iu.exec(s)
  const debit = /(?<![\p{L}])(dr|db|debit|s|soll)\.?$/iu.exec(s)
  if (credit) {
    sign = -1
    s = s.slice(0, credit.index)
  } else if (debit) s = s.slice(0, debit.index)
  s = s.trim()
  const paren = /^\((.*)\)$/.exec(s)
  if (paren) {
    sign = -1
    s = paren[1].trim()
  }
  const lead = /^([-−+])\s*/.exec(s)
  if (lead) {
    if (lead[1] !== '+') sign = -1
    s = s.slice(lead[0].length)
  }
  const tail = /\s*([-−+])$/.exec(s)
  if (tail) {
    if (tail[1] !== '+') sign = -1
    s = s.slice(0, tail.index)
  }
  s = s.trim().replace(/[\u202f\u2009]/g, ' ').replace(/[.,]-{1,2}$/, '').replace(/(\d)['’ ](?=\d{3}(\D|$))/g, '$1')
  const other = decimal === '.' ? ',' : '.'
  const grouped = new RegExp(`^\\d{1,3}(\\${other}\\d{3})+(\\${decimal}\\d{1,2})?$`)
  const plain = new RegExp(`^(\\d+(\\${decimal}\\d{0,2})?|\\${decimal}\\d{1,2})$`)
  let n: number | null = null
  if (grouped.test(s)) n = Number(s.split(other).join('').replace(decimal, '.'))
  else if (plain.test(s)) n = Number(s.replace(decimal, '.'))
  else if (new RegExp(`^\\d+\\${other}\\d{1,2}$`).test(s)) n = Number(s.replace(other, '.')) // one-off other decimal mark, unambiguous
  else if (/^\d+\.\d{3,}$/.test(s) && /(0000\d|9999\d)$/.test(s)) n = Math.round(Number(s) * 100) / 100 // float noise from a program
  if (n === null || !Number.isFinite(n) || n > 1e10) return bad('money-unreadable', `“${raw}” is not an amount of money.`)
  return ok(sign * Math.round(n * 100) || 0)
}

// ---------------------------------------------------------------- yes / no

const YES = /^(-1|sì|agreed|consented|granted|y|yes|yes please|yes, please|true|t|1|x|✓|✔|☑|ja|j|oui|o|si|sí|sim|ok|okay|opt(ed)?[ -]?in|subscribed|allowed|please do|ja bitte|wahr|vrai|verdadero)$/i
const NO = /^(declined|refused|withdrawn|no e-?mails?|n|no|no thanks|no, thanks|false|f|0|nein|non|nee|nej|não|nao|opt(ed)?[ -]?out|unsubscribed|do not|don'?t|nein danke|falsch|faux|falso|✗|✘|☐)$/i

export const isYesNo = (s: string) => YES.test(s.trim()) || NO.test(s.trim())

/** `inverted`: the column asks the opposite question ("No emails"). */
export function readYesNo(input: string, inverted: boolean): Read<boolean> {
  const s = input.trim().replace(/[.!]+$/, '')
  // "no email" is an empty cell in most columns, but an answer to this question
  if (/^no e-?mails?$/i.test(s)) return ok(inverted)
  if (isNothing(s)) return ok<boolean>(null)
  if (/^(unsubscribed|opt(ed)?[ -]?out|do not( e-?mail| contact)?)$/i.test(s)) return ok(false)
  if (/^(subscribed|opt(ed)?[ -]?in)$/i.test(s)) return ok(true)
  if (YES.test(s)) return ok(!inverted)
  if (NO.test(s)) return ok(inverted)
  const err = sheetError(s, 'yes-or-no')
  if (err) return { value: null, problem: err }
  return bad('yesno-unreadable', `Can’t tell whether “${s}” means yes or no.`)
}

// ---------------------------------------------------------------- names

const SUFFIX = /^(jr|sr|ii|iii|iv|v|phd|md|dds|esq|cbe|obe|mbe)\.?$/i
const LETTERS_AFTER = /^(II|III|IV|MD|DDS|CBE|OBE|MBE)\.?$/i
const SHORT_NAMES = new Set('al ed jo bo ty li wu ng ho lu yu xu an le de la du mc st'.split(' '))
const PARTICLES = new Set('van von der den de del della di da la le du bin ibn y zu ten ter'.split(' '))

function capWord(w: string): string {
  return w
    .toLowerCase()
    .replace(/(^|[-’'(.])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase())
    .replace(/^Mc(\p{L})/u, (_, c: string) => 'Mc' + c.toUpperCase())
    .replace(/(?<=\p{L}{2})['’]S\b/gu, "'s")
}

/** SHOUTED or whispered words are written the way a person writes a name. Mixed case is left alone. */
export function tidyName(name: string): string {
  const words = name.replace(/\s+/g, ' ').trim().split(' ')
  const letters = name.replace(/[^\p{L}]/gu, '')
  const allUpper = letters.length > 1 && letters === letters.toUpperCase() && letters !== letters.toLowerCase()
  const allLower = letters.length > 1 && letters === letters.toLowerCase() && letters !== letters.toUpperCase()
  return words
    .map((w, i) => {
      const l = w.replace(/[^\p{L}]/gu, '')
      if (!l) return w
      if (i > 1 && LETTERS_AFTER.test(w)) return w.toUpperCase()
      if (/^Mc\p{Lu}{2,}$/u.test(w)) return capWord(w)
      const upper = l === l.toUpperCase() && l !== l.toLowerCase()
      if (allLower) return i > 0 && PARTICLES.has(w) && words.length > 2 ? w : capWord(w)
      if (upper && (allUpper ? l.length > 1 : l.length > 2 || SHORT_NAMES.has(l.toLowerCase()))) {
        if (/^(II|III|IV|VI|VII|VIII)$/.test(w) || /[&]/.test(w)) return w
        if (i > 0 && /^(von|der|den|zu)$/i.test(w) && words.length > 2) return w.toLowerCase()
        return capWord(w)
      }
      return w
    })
    .join(' ')
}

/** "Blanchard, Wanda" → "Wanda Blanchard". */
export function flipName(s: string): string {
  const parts = s.split(',').map((p) => p.trim())
  if (parts.length < 2 || !parts[0] || !parts[1]) return s.replace(/,\s*$/, '').trim()
  const suffixes = parts.slice(1).filter((p) => SUFFIX.test(p))
  const rest = parts.slice(1).filter((p) => !SUFFIX.test(p)).join(' ').split(' ').filter(Boolean)
  // "Smith, John Jr." — the letters after a name belong after the surname
  while (rest.length > 1 && SUFFIX.test(rest[rest.length - 1])) suffixes.unshift(rest.pop()!)
  if (!rest.length) return `${parts[0]} ${suffixes.join(' ')}`
  if (/\b(ltd|llc|inc|gmbh|co|plc|sons?|bros)\b\.?$/i.test(rest.join(' '))) return s
  return [rest.join(' '), parts[0], ...suffixes].join(' ')
}

export function readName(input: string): Read<string> {
  const s = input.replace(/\s+/g, ' ').trim()
  if (isNothing(s)) return ok<string>(null)
  const err = sheetError(s, 'name')
  if (err) return { value: null, problem: err }
  if (!/\p{L}/u.test(s)) return bad('name-bad', `“${s}” is not a name.`)
  if (s.includes('@')) return bad('name-bad', 'This is an email address where the name goes.')
  return ok(tidyName(s))
}

// ---------------------------------------------------------------- places

export function readPlace(input: string, what: string): Read<string> {
  const s = input
    .split('\n')
    .map((part) => part.replace(/[ \t]+/g, ' ').trim())
    .filter(Boolean)
    .join(', ')
  if (!s || /^(-{1,3}|—|null|\(blank\)|n\/a)$/i.test(s)) return ok<string>(null)
  const err = sheetError(s, what)
  if (err) return { value: null, problem: err }
  return ok(s)
}

export function readPostcode(input: string, pad: boolean): Read<string> {
  let s = input.replace(/\s+/g, ' ').trim()
  if (isNothing(s)) return ok<string>(null)
  const err = sheetError(s, 'postcode')
  if (err) return { value: null, problem: err }
  if (/^\d+([.,]\d+)?e\+\d+$/i.test(s)) return bad('postcode-spreadsheet', `The spreadsheet turned this postcode into ${s}.`)
  s = s.replace(/^(\d{3,6})\.0+$/, '$1')
  if (pad && /^\d{3,4}$/.test(s)) s = s.padStart(5, '0')
  return ok(s)
}

export const POSTCODE = /^(\d{4,6}(-\d{4})?|[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}|[A-Z]\d[A-Z] ?\d[A-Z]\d|\d{4} ?[A-Z]{2}|\d{3} \d{2}|\d{2}-\d{3})$/i

export interface Address {
  street: string | null
  city: string | null
  postcode: string | null
  region: string | null
  country: string | null
}

const COUNTY = /^(co\.? \p{L}+|county \p{L}+|(north|south|east|west) (yorkshire|sussex|midlands)|\p{L}+shire|kent|essex|surrey|cornwall|devon|dorset|norfolk|suffolk|somerset|cumbria|merseyside|greater \p{L}+)$/iu
const COUNTRY = /^(uk|u\.k\.|united kingdom|england|scotland|wales|northern ireland|ireland|usa|u\.s\.a\.|united states( of america)?|canada|australia|new zealand|germany|deutschland|austria|österreich|switzerland|schweiz|france|netherlands|belgium|spain|italy)$/i

/** One cell holding the whole address. */
export function splitAddress(input: string): Address {
  const out: Address = { street: null, city: null, postcode: null, region: null, country: null }
  const parts = input
    .split(/\n|,|;/)
    .map((p) => p.trim())
    .filter(Boolean)
  if (!parts.length) return out
  if (parts.length > 2 && COUNTRY.test(parts[parts.length - 1])) out.country = parts.pop()!
  let tail = parts.length > 1 ? parts.pop()! : ''
  const take = (re: RegExp, s: string) => {
    const m = re.exec(s)
    return m ? m : null
  }
  if (tail) {
    // "Little Sedge 04033", "22933 Süderbrück", "NY 12345", "Oxford OX1 2AB"
    let m = take(/^(.*?)\s*\b(\d{5}(?:-\d{4})?|[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}|[A-Z]\d[A-Z] ?\d[A-Z]\d)$/i, tail)
    if (m) {
      out.postcode = m[2]
      tail = m[1]
    } else if ((m = take(/^(\d{4} ?[A-Z]{2}|\d{4,5})\s+(.*)$/i, tail))) {
      out.postcode = m[1]
      tail = m[2]
    } else if (POSTCODE.test(tail)) {
      out.postcode = tail
      tail = ''
    }
    if (/^[A-Z]{2,3}$/.test(tail)) {
      out.region = tail
      tail = ''
    }
    const st = /^(.*?)\s+([A-Z]{2})$/.exec(tail)
    if (st && out.postcode) {
      out.region = st[2]
      tail = st[1]
    }
    if (!tail && parts.length > 1) tail = parts.pop()!
    if (parts.length > 1 && COUNTY.test(tail)) {
      out.region = tail
      tail = parts.pop()!
    }
    out.city = tail || null
  }
  out.street = parts.join(', ') || null
  return out
}
