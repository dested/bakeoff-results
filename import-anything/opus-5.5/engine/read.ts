// One value in, what it says out. Nothing in here guesses: a value is read, is empty, or is bad.

export type Read<T> = { ok: true; value: T | null } | { ok: false; kind: string; reason: string }
const good = <T>(value: T | null): Read<T> => ({ ok: true, value })
const bad = (kind: string, reason: string): Read<never> => ({ ok: false, kind, reason })

const SPACES = /[\s\u00a0\u2000-\u200d\u202f\u205f\u2060\u3000\ufeff\u00ad]+/g

/** Tidy the paper, not the words: spaces, guards a spreadsheet adds, letters a web shop escaped. */
export function tidy(raw: string | null | undefined): string {
  if (!raw) return ''
  if (!/[^\x20-\x7e]|  |^[ =']| $|&/.test(raw)) return raw
  let s = raw.replace(/[\u0001-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').replace(SPACES, ' ').trim()
  const guard = /^="(.*)"$/.exec(s)
  if (guard) s = guard[1].trim()
  if (/^'[\d+=(-]/.test(s)) s = s.slice(1)
  if (s.includes('&') && s.includes(';'))
    s = s
      .replace(/&#(\d{2,5});/g, (_, d) => String.fromCodePoint(+d))
      .replace(/&#x([0-9a-f]{2,5});/gi, (_, d) => String.fromCodePoint(parseInt(d, 16)))
      .replace(/&(amp|quot|apos|lt|gt|nbsp|eacute|egrave|uuml|ouml|auml|szlig|ntilde|oslash|aring|ccedil);/gi, (m, e: string) => {
        const t: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ', eacute: 'é', egrave: 'è', uuml: 'ü', ouml: 'ö', auml: 'ä', szlig: 'ß', ntilde: 'ñ', oslash: 'ø', aring: 'å', ccedil: 'ç' }
        const v = t[e.toLowerCase()]
        return v ? (/^[A-Z]/.test(e) ? v.toUpperCase() : v) : m
      })
      .trim()
  return s
}

/** Cells that say in words that there is nothing in them. */
export const isNothing = (s: string) =>
  s === '' || /^(-+|–|—|\.+|\/|n\/?a|n\.\s?a\.|null|\(null\)|nil|none|\\n|k\.?\s?a\.?|keine?|leer|not given|not known|unknown|unbekannt|empty|\(none\)|\(blank\)|blank|no e-?mail|no phone|no number)$/i.test(s)

/** "Na" is a surname and Leer is a town: for names and places only the plainest signs of nothing count. */
const isNothingHere = (s: string, what: string) => what === 'name' || what === 'town' ? s === '' || /^(-+|–|—|\.+|\/|n\/a|null|\(null\)|\\n|not given|not known|unknown|unbekannt|\(none\)|\(blank\)|blank)$/i.test(s) : isNothing(s)

export const isSheetError = (s: string) => /^#(N\/A|NV|REF!?|VALUE!?|WERT!?|NAME\??|DIV\/0!?|NUM!?|ZAHL!?|NULL!?|ERROR!?|BEZUG!?|SPILL!?|CALC!?)$/i.test(s) || /^#{2,}$/.test(s)
export const isScientific = (s: string) => /^[+-]?\d(?:[.,]\d+)?E[+]?\d{1,2}$/i.test(s)
const lostLetter = (s: string) => /\ufffd/.test(s) || /\p{L}\?+\p{L}/u.test(s) || /(^|\s)\?\p{Ll}/u.test(s)

const broken = (s: string, what: string) =>
  bad('sheet-error', `The spreadsheet lost this ${what} and left “${s}” in its place.`)

// ---------------------------------------------------------------- text

export function readText(raw: string, what: string): Read<string> {
  const s = tidy(raw)
  if (isSheetError(s)) return broken(s, what)
  if (what !== 'note' && lostLetter(s)) return bad('lost-letter', `A letter was lost here before the file reached us: “${s}”.`)
  if (isNothingHere(s, what)) return good<string>(null)
  return good(s)
}

export function readName(raw: string, lastFirst: boolean): Read<string> {
  const r = readText(raw, 'name')
  if (!r.ok || !r.value) return r
  if (!/\p{L}/u.test(r.value)) return bad('name-bad', `“${r.value}” isn’t a name.`)
  return good(firstNameFirst(r.value, lastFirst))
}

const SUFFIX = /^(jr|sr|junior|senior|ii|iii|iv|md|phd|esq|dds|cpa|rn)\.?$/i
const COMPANY = /^(inc|ltd|llc|llp|co|corp|gmbh|plc|limited|company|sons|e\.?k|ag|kg|ohg|s\.?a|b\.?v)\b\.?/i

export function firstNameFirst(s: string, lastFirst: boolean): string {
  const parts = s.split(',').map((x) => x.trim())
  if (parts.length === 2 && parts[0] && parts[1] && !SUFFIX.test(parts[1]) && !COMPANY.test(parts[1])) return `${parts[1]} ${parts[0]}`
  if (parts.length === 3 && SUFFIX.test(parts[1])) return `${parts[2]} ${parts[0]}, ${parts[1]}`
  if (parts.length === 3 && SUFFIX.test(parts[2])) return `${parts[1]} ${parts[0]}, ${parts[2]}`
  if (lastFirst && parts.length === 1) {
    const w = s.split(' ')
    if (w.length < 2) return s
    // "Van Dyke Steve", "St. Pierre Craig": the first name is the last word.
    return `${w[w.length - 1]} ${w.slice(0, -1).join(' ')}`
  }
  return s
}

// ---------------------------------------------------------------- email

const LOCAL = /^[^\s@,;:<>()[\]"\\]+$/
const DOMAIN = /^([\p{L}\p{N}]([\p{L}\p{N}-]*[\p{L}\p{N}])?\.)+\p{L}{2,}$/u

export function isEmail(s: string): boolean {
  const at = s.split('@')
  return at.length === 2 && LOCAL.test(at[0]) && !/^\.|\.$|\.\./.test(at[0]) && DOMAIN.test(at[1])
}

export function readEmail(raw: string): Read<string> {
  let s = tidy(raw)
  if (s.length > 400) return bad('email-bad', `“${s.slice(0, 40)}…” isn’t an email address.`)
  if (isSheetError(s)) return broken(s, 'email')
  if (isNothing(s)) return good<string>(null)
  s = s.replace(/^mailto:\s*/i, '').replace(/[;,]+$/, '').trim()
  const inside = /^[^<>]*<([^<>\s]+@[^<>\s]+)>$/.exec(s)
  if (inside) s = inside[1].replace(/^mailto:/i, '')
  if (isEmail(s)) return good(s)
  const several = s.split(/[\s;,/|]+|\bor\b|\band\b|\bund\b/).filter((x) => isEmail(x))
  if (several.length > 1) return bad('email-two', `There are ${several.length === 2 ? 'two' : several.length} emails here, and the book keeps one.`)
  if (/@.*@/.test(s)) return bad('email-at', `“${s}” has one @ too many.`)
  if (!s.includes('@')) {
    if (/\s*(\sat\s|\(at\)|\[at\]|\{at\}|\(a\))\s*/i.test(s)) return bad('email-at', `“${s}” says “at” where the @ should be.`)
    return bad('email-no-at', `“${s}” stops before the @. The rest of the address is missing.`)
  }
  const [local, dom] = s.split('@')
  if (!local) return bad('email-bad', `“${s}” has nothing before the @.`)
  if (/\.$/.test(dom) || !dom.includes('.')) return bad('email-end', dom ? `“${s}” is cut off at the end.` : `“${s}” stops at the @.`)
  if (/\s/.test(s)) return bad('email-bad', `“${s}” has a gap in it.`)
  return bad('email-bad', `“${s}” isn’t a whole email address.`)
}

/** What was probably meant. Only ever offered, never used by itself. */
export function suggestEmail(raw: string, domains: string[]): string | null {
  let s = tidy(raw).replace(/^mailto:\s*/i, '')
  s = s.replace(/\s*(\sat\s|\(at\)|\[at\]|\{at\}|\(a\))\s*/i, '@').replace(/\s*(\sdot\s|\(dot\)|\[dot\])\s*/gi, '.').replace(/@+/g, '@').replace(/\s+/g, '').replace(/\.{2,}/g, '.')
  if (isEmail(s)) return s
  const [local, dom] = s.split('@')
  if (dom && LOCAL.test(local)) {
    const d = dom.replace(/,/g, '.').toLowerCase()
    if (isEmail(`${local}@${d}`)) return `${local}@${d}`
    const stem = d.replace(/\.+$/, '')
    const fits = stem.length >= 3 ? domains.filter((x) => x.startsWith(stem + '.') || (x.startsWith(stem) && stem.length >= x.length - 3)) : []
    if (fits.length === 1 && isEmail(`${local}@${fits[0]}`)) return `${local}@${fits[0]}`
  }
  return null
}

// ---------------------------------------------------------------- phone

export const digitsOf = (s: string) => s.replace(/\D/g, '')
const CODES = ['1', '7', '20', '27', '30', '31', '32', '33', '34', '36', '39', '40', '41', '43', '44', '45', '46', '47', '48', '49', '51', '52', '54', '55', '56', '57', '60', '61', '62', '63', '64', '65', '66', '81', '82', '84', '86', '90', '91', '351', '352', '353', '354', '358', '420', '421', '385', '386']

/** The same number however it is written: +1 555 364 7786 is 555-364-7786. */
export function phoneKey(s: string): string {
  const plain = s.replace(/\(0\)/, '')
  let d = digitsOf(plain.replace(/\s*(ext|x|app|durchwahl)\.?\s*\d+$/i, ''))
  const intl = /^\s*(\+|00)/.test(plain)
  if (intl) {
    d = d.replace(/^00/, '')
    const code = CODES.filter((c) => d.startsWith(c)).sort((a, b) => b.length - a.length)[0]
    if (code) d = d.slice(code.length)
  } else if (d.length === 11 && d[0] === '1') d = d.slice(1)
  return d.replace(/^0+/, '') || d
}

export const looksLikePhone = (s: string) => {
  if (!/^\+?[\d\s().\/·–-]{5,24}(\s*(ext|x|app)\.?\s*\d{1,6})?$/i.test(s)) return false
  const n = digitsOf(s.replace(/(ext|x|app)\.?\s*\d+$/i, '')).length
  return n >= 6 && n <= 15
}

/** `ten`: nearly every number in this column has ten digits, so one with nine has lost one. */
export function readPhone(raw: string, ten = false): Read<string> {
  let s = tidy(raw).replace(/^(tel|phone|mob|mobile|cell|telefon|fon|t|m|p)[.:]+\s*/i, '')
  if (isSheetError(s)) return broken(s, 'phone number')
  if (isNothing(s)) return good<string>(null)
  if (s.length > 200) return bad('phone-bad', `“${s.slice(0, 40)}…” isn’t a phone number.`)
  if (isScientific(s)) return bad('phone-ruined', `The spreadsheet saved it as “${s}”. The last digits are gone.`)
  s = s.replace(/^(\d{7,15})[.,]0+$/, '$1')
  if (looksLikePhone(s)) {
    if (ten) {
      const n = digitsOf(s.replace(/(ext|x)\.?\s*\d+$/i, '')).length
      const d = digitsOf(s)
      if (!(n === 10 || n === 7 || (n === 11 && d[0] === '1') || /^\s*(\+|00)/.test(s)))
        return bad('phone-length', n < 10 ? `“${s}” is ${n === 9 ? 'one digit' : 'some digits'} short.` : `“${s}” has ${n === 11 ? 'a digit' : 'digits'} too many.`)
    }
    return good(s)
  }
  const several = s.split(/\s*(?:[;,|]|\/|\bor\b|\band\b|\boder\b|&)\s*/).filter((x) => looksLikePhone(x) && digitsOf(x).length >= 7)
  if (several.length > 1) return bad('phone-two', `There are ${several.length === 2 ? 'two' : several.length} numbers here, and the book keeps one.`)
  if (/^[+\d\s().\/-]+$/.test(s)) return bad('phone-length', digitsOf(s).length < 6 ? `“${s}” is too short for a phone number.` : `“${s}” is too long for a phone number.`)
  return bad('phone-bad', `“${s}” isn’t a phone number.`)
}

// ---------------------------------------------------------------- postcode

export function readPostcode(raw: string, pad: number): Read<string> {
  let s = tidy(raw)
  if (isSheetError(s)) return broken(s, 'postcode')
  if (isNothing(s)) return good<string>(null)
  if (isScientific(s)) return bad('number-ruined', `The spreadsheet turned this postcode into “${s}”.`)
  s = s.replace(/^(\d{3,9})[.,]0+$/, '$1')
  if (pad && /^\d{3,4}(-\d{4})?$/.test(s)) {
    const [a, b] = s.split('-')
    s = a.padStart(pad, '0') + (b ? '-' + b : '')
  }
  if (lostLetter(s)) return bad('lost-letter', `A letter was lost here: “${s}”.`)
  return good(s)
}

// ---------------------------------------------------------------- money

export type MoneyStyle = { decimal: '.' | ','; sure?: boolean; invert?: boolean }

const CURRENCY = /(US|CA|AU|NZ)?\$|£|€|¥|(?<!\p{L})(USD|EUR|GBP|CAD|AUD|NZD|CHF|SEK|NOK|DKK|PLN|CZK|HUF|EUROS?|SFr|Fr|kr|zł|Kč|Ft)(?!\p{L})\.?/giu

export function moneyParts(raw: string): { body: string; neg: boolean; zero: boolean } | null {
  let s = tidy(raw)
  if (/^(-+|–|—|nil|zero|null|paid|paid up|settled|all square|quitt|bezahlt)$/i.test(s.replace(CURRENCY, '').trim())) return { body: '0', neg: false, zero: true }
  s = s.replace(CURRENCY, '').trim().replace(/[−–]/g, '-')
  let neg = false
  const p = /^\((.*)\)$/.exec(s)
  if (p) { neg = true; s = p[1].trim() }
  const tail = /^(.*\d[-,.]*)\s*(CR|DR|C|D|Cr\.|Dr\.|H|S|Haben|Soll|(?:in )?credit|debit|owed|owing|due|outstanding)\.?$/i.exec(s)
  if (tail) { if (/^(c|h|in )/i.test(tail[2])) neg = !neg; s = tail[1].trim() }
  const lead = /^(CR|DR)\.?\s*(?=[\d(])/i.exec(s)
  if (lead) { if (/^c/i.test(lead[1])) neg = !neg; s = s.slice(lead[0].length) }
  s = s.replace(/[,.]-+$/, '')
  if (/-$/.test(s)) { neg = !neg; s = s.slice(0, -1).trim() }
  if (/^-/.test(s)) { neg = !neg; s = s.slice(1).trim() }
  s = s.replace(/^\+/, '').replace(CURRENCY, '').trim()
  if (!/^[\d.,'’ ]*\d[\d.,'’ ]*$/.test(s)) return null
  return { body: s.replace(/['’ ]/g, ''), neg, zero: false }
}

export function readMoney(raw: string, style: MoneyStyle): Read<number> {
  const s = tidy(raw)
  if (s === '') return good<number>(null)
  if (isSheetError(s)) return broken(s, 'amount')
  if (isScientific(s)) return bad('number-ruined', `The spreadsheet turned this amount into “${s}”.`)
  if (/^(n\/?a|none|unknown|k\.?a\.?|\\n)$/i.test(s)) return good<number>(null)
  const m = moneyParts(s)
  if (!m) return bad('money-bad', `“${s}” isn’t an amount of money.`)
  const last = Math.max(m.body.lastIndexOf('.'), m.body.lastIndexOf(','))
  let whole = m.body
  let frac = ''
  if (last >= 0) {
    const sep = m.body[last]
    const other = sep === '.' ? ',' : '.'
    const after = m.body.slice(last + 1)
    const times = m.body.split(sep).length - 1
    // "1.234" where everything else is "12.50": a thousand, or a slip? The file doesn't say.
    if (!m.body.includes(other) && times === 1 && after.length === 3 && sep === style.decimal && style.sure && !/^0?$/.test(m.body.slice(0, last))) return bad('money-bad', `“${s}” could be two different amounts.`)
    const isDecimal = m.body.includes(other) ? times === 1 : times === 1 && (after.length !== 3 || sep === style.decimal && /^0?$/.test(m.body.slice(0, last)))
    if (isDecimal) { whole = m.body.slice(0, last); frac = after }
    const groups = whole.split(/[.,]/)
    if (groups.length > 1 && (groups[0].length > 3 || groups.slice(1).some((g) => g.length !== 3 && g.length !== 2))) return bad('money-bad', `“${s}” isn’t an amount of money.`)
    whole = whole.replace(/[.,]/g, '')
  }
  let cents = Number(whole || '0') * 100
  if (frac.length <= 2) cents += Number(frac.padEnd(2, '0') || '0')
  else cents += Math.round(Number('0.' + frac) * 100)
  if (!Number.isSafeInteger(cents)) return bad('money-bad', `“${s}” isn’t an amount of money.`)
  if (m.neg !== !!style.invert) cents = -cents
  return good(cents === 0 ? 0 : cents)
}

// ---------------------------------------------------------------- yes and no

const YES = /^(yes|yep|yeah|y|true|t|1|x|✓|✔|☑|ja|j|wahr|oui|o|vrai|s[iíì]|sim|da|tak|on|ok|okay|opted[ -]?in|opt[ -]?in|subscribed|active|allowed|agreed|checked|sure|of course|please|gerne|jawohl)(?![\p{L}\p{N}])[\s!.,]*(please|bitte|thanks|thank you|danke|s'il vous plaît|merci|subscribed|is fine|ok|that's fine|of course|sure|happy to)?[\s!.]*$/iu
const NO = /^(no|nope|n|false|f|0|nein|nej|nei|ej|nao|não|falsch|non|faux|nie|nee|off|opted[ -]?out|opt[ -]?out|unsubscribed|never|not|don'?t|do not|declined|refused|✗|✘|☐)(?![\p{L}\p{N}])[\s!.,]*(thanks|thank you|danke|merci|please|bitte|subscribed|opted in|way|e-?mails?|contact|write|wanted)?[\s!.]*$/iu

export function flagOf(raw: string): boolean | null | undefined {
  const s = tidy(raw)
  if (isNothing(s) && !/^no /i.test(s)) return null
  if (/^[✓✔☑]$/.test(s)) return true
  if (/^[✗✘☐]$/.test(s)) return false
  if (YES.test(s)) return true
  if (NO.test(s)) return false
  return undefined
}

export function readFlag(raw: string, negated: boolean): Read<boolean> {
  const s = tidy(raw)
  if (isSheetError(s)) return broken(s, 'yes or no')
  const f = flagOf(s)
  if (f === undefined) return bad('flag-bad', `“${s}” is neither yes nor no.`)
  return good(f === null ? null : negated ? !f : f)
}

// ---------------------------------------------------------------- dates

export type DateOrder = 'dmy' | 'mdy' | 'ymd'
const MONTHS: Record<string, number> = {}
const addMonths = (list: string) => list.split(' ').forEach((names, i) => names.split('|').forEach((m) => (MONTHS[m] = i + 1)))
addMonths('jan|january feb|february mar|march apr|april may jun|june jul|july aug|august sep|sept|september oct|october nov|november dec|december')
addMonths('jan|januar|jän|jänner feb|februar|feber mär|märz|mrz|maerz apr|april mai jun|juni jul|juli aug|august sep|september okt|oktober nov|november dez|dezember')
addMonths('janv|janvier févr|fév|février|fevrier|fevr mars avr|avril mai juin juil|juillet août|aout sept|septembre oct|octobre nov|novembre déc|décembre|decembre')
addMonths('ene|enero feb|febrero mar|marzo abr|abril may|mayo jun|junio jul|julio ago|agosto sep|septiembre|set oct|octubre nov|noviembre dic|diciembre')
addMonths('gen|gennaio feb|febbraio mar|marzo apr|aprile mag|maggio giu|giugno lug|luglio ago|agosto set|settembre ott|ottobre nov|novembre dic|dicembre')
addMonths('jan|januari feb|februari mrt|maart apr|april mei jun|juni jul|juli aug|augustus|augusti sep|september okt|oktober nov|november dec|december')
addMonths('jan|janeiro fev|fevereiro mar|março abr|abril mai|maio jun|junho jul|julho ago|agosto set|setembro out|outubro nov|novembro dez|dezembro')

addMonths('sty|stycznia lut|lutego mar|marca kwi|kwietnia maj|maja cze|czerwca lip|lipca sie|sierpnia wrz|września|wrzesnia paź|paz|października|pazdziernika lis|listopada gru|grudnia')
addMonths('jan feb mars apr maj jun|juni jul|juli aug|augusti|august sep|sept okt|oktober nov dec|desember|des')

const pad = (n: number, w = 2) => String(n).padStart(w, '0')
export const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate()
export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

function fullYear(y: string): number {
  const n = Number(y)
  if (y.length >= 3) return n
  return 2000 + n <= new Date().getFullYear() ? 2000 + n : 1900 + n
}

export const serialToISO = (n: number) => {
  const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(n) * 86400000)
  return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
}

/** Take the clock and the weekday off a date. */
const bareDate = (s: string) =>
  s
    .replace(/[T ,]+\d{1,2}[:.]\d{2}([:.]\d{2}([.,]\d+)?)?\s*([ap]\.?m\.?|uhr|h)?\s*(Z|UTC|GMT|[+-]\d{2}:?\d{2})?$/i, '')
    .replace(/^(mon(day)?|tue(s|sday)?|wed(nesday)?|thu(r|rs|rsday)?|fri(day)?|sat(urday)?|sun(day)?|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|mo|di|mi|do|fr|sa|so)[.,]?\s+(?=[\dA-Za-zäé])/i, '')
    .trim()

export type Numeric = { a: string; b: string; c: string; sep: string }
export function numericDate(raw: string): Numeric | null {
  const s = bareDate(tidy(raw))
  let m = /^(\d{1,4})\s*([.\/\- ])\s*(\d{1,2})\s*\2\s*(\d{1,4})$/.exec(s)
  if (m) return { a: m[1], b: m[3], c: m[4], sep: m[2] }
  m = /^(\d{4})(\d{2})(\d{2})$/.exec(s)
  if (m && +m[1] >= 1900 && +m[1] <= 2100) return { a: m[1], b: m[2], c: m[3], sep: '' }
  m = /^(\d{2})(\d{2})(\d{4})$/.exec(s)
  if (m && +m[3] >= 1900 && +m[3] <= 2100) return { a: m[1], b: m[2], c: m[3], sep: '' }
  return null
}

export const valid = (y: number, m: number, d: number) => y >= 1900 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= daysIn(y, m)

export function orderOf(n: Numeric, column: DateOrder): { y: number; m: number; d: number } {
  if (n.a.length >= 3) return { y: +n.a, m: +n.b, d: +n.c }
  if (column === 'ymd' && n.c.length <= 2) return { y: fullYear(n.a), m: +n.b, d: +n.c }
  if (column === 'mdy') return { y: fullYear(n.c), m: +n.a, d: +n.b }
  return { y: fullYear(n.c), m: +n.b, d: +n.a }
}

export function textDate(raw: string): { y: number; m: number; d: number } | null {
  const s = bareDate(tidy(raw)).toLowerCase()
  const month = (w: string) => MONTHS[w.replace(/\.$/, '')]
  let m = /^(\d{1,2})(?:st|nd|rd|th|er|\.|º)?[\s\-\/.]*(?:of\s+|de\s+)?(\p{L}{3,}\.?)[\s\-\/.,']*(?:de\s+)?(\d{2}|\d{4})$/u.exec(s)
  if (m && month(m[2])) return { y: fullYear(m[3]), m: month(m[2]), d: +m[1] }
  m = /^(\p{L}{3,}\.?)[\s\-\/.]*(\d{1,2})(?:st|nd|rd|th)?[\s,\-\/.]+'?(\d{2}|\d{4})$/u.exec(s)
  if (m && month(m[1])) return { y: fullYear(m[3]), m: month(m[1]), d: +m[2] }
  m = /^(\d{4})[\s\-\/.]+(\p{L}{3,}\.?)[\s\-\/.]+(\d{1,2})$/u.exec(s)
  if (m && month(m[2])) return { y: +m[1], m: month(m[2]), d: +m[3] }
  return null
}

export const isSerial = (s: string) => /^\d{5}([.,]\d+)?$/.test(s) && +s.slice(0, 5) >= 10000 && +s.slice(0, 5) < 73000

export function readDate(raw: string, order: DateOrder): Read<string> {
  const s = tidy(raw)
  if (isSheetError(s)) return broken(s, 'date')
  if (isNothing(s)) return good<string>(null)
  if (isScientific(s)) return bad('number-ruined', `The spreadsheet turned this date into “${s}”.`)
  const n = numericDate(s)
  const t = n ? orderOf(n, order) : textDate(s)
  if (!t) {
    if (isSerial(s)) return good(serialToISO(parseFloat(s)))
    if (/^\d{4}$/.test(s) || /^\p{L}+\.?[\s\-'\/]*\d{2,4}$/u.test(s) || /^\d{1,2}[\/.-]\d{4}$/.test(s)) return bad('date-part', `“${s}” is only part of a date. The day is missing.`)
    return bad('date-bad', `“${s}” isn’t a date.`)
  }
  if (valid(t.y, t.m, t.d)) return good(`${pad(t.y, 4)}-${pad(t.m)}-${pad(t.d)}`)
  if (t.m >= 1 && t.m <= 12 && t.y >= 1900 && t.y <= 2100 && t.d > 0) return bad('date-none', `“${s}” doesn’t exist. ${MONTH_NAMES[t.m - 1]}${t.m === 2 ? ` ${t.y}` : ''} has ${daysIn(t.y, t.m)} days.`)
  if (t.m > 12 && t.y >= 1900) return bad('date-none', `“${s}” doesn’t exist. There is no month ${t.m}.`)
  return bad('date-none', `“${s}” isn’t a date that exists.`)
}
