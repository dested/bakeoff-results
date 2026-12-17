// Reads a whole file: encoding, layout, which lines are customers, and what the columns are.

import { unzipSync } from 'fflate'
import { decodeBytes } from './decode.ts'
import { cleanCell, detectDelimiter, parseDelimited, type Delim, type Rec } from './parse.ts'
import { detectColumns, emailish, fold, FIRST_NAMES, isKnownHeading, moneyish, personish, phoneish, streetish, type Column } from './columns.ts'
import { isYesNo, looksLikeDate, POSTCODE, readMoney, type DateOrder } from './values.ts'

export type LineKind = 'row' | 'header' | 'blank' | 'title' | 'page' | 'repeat' | 'total' | 'note' | 'end'

export interface SheetRec extends Rec {
  kind: LineKind
  /** values beyond the last column, kept */
  surplus?: string[]
  /** too many pieces and no telling which is which */
  shifted?: boolean
}

export interface Sheet {
  encoding: string
  delimiter: Delim | 'xlsx' | 'html' | 'vcard' | 'json'
  /** fragments of double-encoded text that were put right */
  repaired: number
  lineCount: number
  records: SheetRec[]
  columns: Column[]
  width: number
  /** what the file's own total line claims */
  claimed: { line: number; text: string; count: number | null; sum: number | null } | null
  /** how lines with too many or too few cells were mended */
  mended: { line: number; how: string }[]
  /** order for ambiguous dates, taken from the rest of the file */
  orderHint: DateOrder
  /** email domains seen, commonest first: used only for suggestions */
  domains: string[]
}

const filled = (cells: string[]) => cells.filter((c) => c.trim() !== '')

const dataLike = (v: string) =>
  emailish(v) || (phoneish(v) && /\d{4}/.test(v)) || looksLikeDate(v) || (moneyish(v) && /\d/.test(v)) || /^\d{3,}$/.test(v)

// ---------------------------------------------------------------- other containers

const xmlText = (s: string) => cleanCell(s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, ''))

function readXlsx(bytes: Uint8Array): Rec[] {
  let unpacked = 0
  const files = unzipSync(bytes, {
    filter: (f) => {
      if (!/^xl\/(worksheets\/[^/]+\.xml|sharedStrings\.xml|styles\.xml|workbook\.xml)$/.test(f.name)) return false
      unpacked += f.originalSize
      if (unpacked > 150 * 1024 * 1024) throw new Error('This spreadsheet unpacks to far more than a customer list could be.')
      return true
    },
  })
  // some programs prefix every tag (<x:row>)
  const text = (name: string) => (files[name] ? new TextDecoder().decode(files[name]).replace(/<(\/?)[A-Za-z][\w.-]*:/g, '<$1') : '')
  const shared = [...text('xl/sharedStrings.xml').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) =>
    [...m[1].replace(/<rPh[\s\S]*?<\/rPh>/g, '').matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => xmlText(t[1])).join(''),
  )
  const sheetNames = Object.keys(files)
    .filter((n) => /^xl\/worksheets\/[^/]+\.xml$/.test(n))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
  if (!sheetNames.length) throw new Error('This spreadsheet has no sheet in it.')
  // Macs once counted days from 1904
  const epoch = Date.UTC(1899, 11, 30) + (/date1904="(1|true)"/i.test(text('xl/workbook.xml')) ? 1462 * 86400000 : 0)
  // number formats that make a number a date
  const styles = text('xl/styles.xml')
  const custom = new Map([...styles.matchAll(/<numFmt [^>]*numFmtId="(\d+)"[^>]*formatCode="([^"]*)"/g)].map((m) => [+m[1], m[2]]))
  const xfs = [...(/<cellXfs[^>]*>([\s\S]*?)<\/cellXfs>/.exec(styles)?.[1] ?? '').matchAll(/<xf [^>]*?numFmtId="(\d+)"/g)].map((m) => +m[1])
  const isDateStyle = (s: number) => {
    const id = xfs[s] ?? 0
    return (id >= 14 && id <= 17) || id === 22 || /[dy]/i.test((custom.get(id) ?? '').replace(/"[^"]*"|\[[^\]]*\]/g, ''))
  }
  const readOne = (name: string): Rec[] => {
    const out: Rec[] = []
    for (const row of text(name).matchAll(/<row\b([^>]*?)(\/>|>([\s\S]*?)<\/row>)/g)) {
      const line = +(/\br="(\d+)"/.exec(row[1])?.[1] ?? out.length + 1)
      const cells: string[] = []
      for (const c of (row[3] ?? '').matchAll(/<c\b([^>]*?)(\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = /\br="([A-Z]+)\d+"/.exec(c[1])?.[1]
        const col = ref ? [...ref].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1 : cells.length
        const type = /\bt="(\w+)"/.exec(c[1])?.[1]
        const inner = c[3] ?? ''
        let v = /<v>([\s\S]*?)<\/v>/.exec(inner)?.[1] ?? ''
        if (type === 's') v = shared[+v] ?? ''
        else if (type === 'inlineStr') v = xmlText(inner)
        else if (type === 'b') v = v === '1' ? 'TRUE' : 'FALSE'
        else {
          v = xmlText(v)
          // numbers are stored as binary fractions: 5.5555512E9, 37.580000000000005
          if ((!type || type === 'n') && v && Number.isFinite(+v) && /e|\.\d{7,}/i.test(v)) v = String(Math.round(+v * 1e6) / 1e6)
        }
        // (a phone number in a cell formatted as a date is left as the number it is)
        if ((!type || type === 'n') && v && +v > 0 && +v < 100000 && isDateStyle(+(/\bs="(\d+)"/.exec(c[1])?.[1] ?? 0)))
          v = new Date(epoch + Math.floor(+v) * 86400000).toISOString().slice(0, 10)
        if (!v || col >= 400) continue
        while (cells.length < col) cells.push('')
        cells[col] = v.normalize('NFC')
      }
      out.push({ line, end: line, cells, raw: cells.join(' · ') })
    }
    return out
  }
  // the biggest sheet is the list; other sheets under the same headings belong to it
  const sheets = sheetNames.map(readOne)
  const size = (s: Rec[]) => s.filter((r) => r.cells.length > 1).length
  const main = sheets.reduce((a, b) => (size(b) > size(a) ? b : a))
  const heading = (s: Rec[]) => JSON.stringify(s.find((r) => r.cells.length > 1)?.cells.map((c) => c.trim().toLowerCase()) ?? null)
  const out = [...main]
  for (const other of sheets) {
    if (other === main || !size(other) || heading(other) !== heading(main)) continue
    const offset = out[out.length - 1].line
    out.push(...other.map((r) => ({ ...r, line: r.line + offset, end: r.end + offset })))
  }
  return out
}

function readHtml(text: string): Rec[] {
  const out: Rec[] = []
  const starts: number[] = [0]
  for (let i = 0; i < text.length; i++) if (text[i] === '\n') starts.push(i + 1)
  const lineAt = (pos: number) => {
    let lo = 0
    let hi = starts.length - 1
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1
      if (starts[mid] <= pos) lo = mid
      else hi = mid - 1
    }
    return lo + 1
  }
  const opens = [...text.matchAll(/<(?:ss:)?row\b[^>]*>|<tr\b[^>]*>/gi)]
  for (let k = 0; k < opens.length; k++) {
    const from = opens[k].index + opens[k][0].length
    const chunk = text.slice(from, opens[k + 1]?.index ?? text.length)
    const end = /<\/(?:tr|(?:ss:)?row|table)>/i.exec(chunk)
    const body = end ? chunk.slice(0, end.index) : chunk
    const cells = [...body.matchAll(/<(t[dh]|(?:ss:)?cell)\b[^>]*?(?:\/>|>([\s\S]*?)<\/\1>)/gi)].map((c) =>
      xmlText((c[2] ?? '').replace(/<br\s*\/?>/gi, '\n')).trim(),
    )
    out.push({ line: lineAt(opens[k].index), end: lineAt(from + body.length), cells, raw: cells.join(' · ') })
  }
  return out
}

function readVcard(text: string): Rec[] {
  const head = ['Name', 'Email', 'Phone', 'Street', 'City', 'Postcode', 'Note', 'Other email', 'Other phone', 'Organisation', 'Birthday']
  const out: Rec[] = [{ line: 0, end: 0, cells: head, raw: '' }]
  const lines = text.split(/\r\n|\n|\r/)
  let card: Record<string, string> | null = null
  let start = 0
  for (let i = 0; i < lines.length; i++) {
    let l = lines[i]
    while (/^[ \t]/.test(lines[i + 1] ?? '')) l += lines[++i].slice(1)
    // old phones wrap accented text as =C3=A9
    if (/;ENCODING=QUOTED-PRINTABLE/i.test(l)) {
      while (l.endsWith('=') && i + 1 < lines.length) l = l.slice(0, -1) + lines[++i]
      const at = l.indexOf(':') + 1
      l = l.slice(0, at) + l.slice(at).replace(/(=[0-9A-F]{2})+/gi, (run) => new TextDecoder().decode(new Uint8Array(run.split('=').slice(1).map((h) => parseInt(h, 16)))))
    }
    const m = /^(?:item\d+\.)?([A-Z-]+)(?:;[^:]*)?:(.*)$/i.exec(l)
    if (!m) continue
    const key = m[1].toUpperCase()
    const value = m[2].replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1').trim()
    if (key === 'BEGIN') [card, start] = [{}, i + 1]
    else if (!card) continue
    else if (key === 'END') {
      out.push({ line: start, end: i + 1, cells: head.map((h) => card![h] ?? ''), raw: card.Name ?? '' })
      card = null
    } else if (key === 'FN') card.Name = value
    else if (key === 'N' && !card.Name) card.Name = value.split(';').slice(0, 2).reverse().join(' ').trim()
    else if (key === 'EMAIL') card.Email === undefined ? (card.Email = value) : (card['Other email'] = value)
    else if (key === 'TEL') card.Phone === undefined ? (card.Phone = value) : (card['Other phone'] = value)
    else if (key === 'NOTE') card.Note = value
    else if (key === 'ORG') card.Organisation = value.replace(/;+$/, '')
    else if (key === 'BDAY') card.Birthday = value
    else if (key === 'ADR') {
      const p = m[2].split(';')
      Object.assign(card, { Street: p[2] ?? '', City: p[3] ?? '', Postcode: p[5] ?? '' })
    }
  }
  return out
}

/** An array of records, as some apps export them. */
function readJson(text: string): Rec[] | null {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return null
  }
  const list = Array.isArray(data) ? data : data && typeof data === 'object' ? Object.values(data).find(Array.isArray) : null
  if (!list?.length || !list.every((x) => x && typeof x === 'object' && !Array.isArray(x))) return null
  const flat = (list as Record<string, unknown>[]).map((o) => {
    const out: Record<string, string> = {}
    const walk = (v: unknown, key: string) => {
      if (v === null || v === undefined) return
      if (Array.isArray(v)) out[key] = v.map((x) => (typeof x === 'object' ? JSON.stringify(x) : String(x))).join('; ')
      else if (typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, k in o || k in out ? `${key} ${k}` : k)
      else out[key] = cleanCell(String(v)).normalize('NFC')
    }
    for (const [k, v] of Object.entries(o)) walk(v, k)
    return out
  })
  const keys = new Set<string>()
  for (const o of flat) {
    for (const k in o) keys.add(k)
    if (keys.size > 300) throw new Error('This does not look like a list of customers: it has hundreds of different fields.')
  }
  const head = [...keys]
  // the line each record starts on, for the person to find it again
  const starts: number[] = []
  let line = 1
  let depth = 0
  let inString = false
  const base = Array.isArray(data) ? 1 : 2
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (c === '\n') line++
    if (inString) {
      if (c === '\\') i++
      else if (c === '"') inString = false
    } else if (c === '"') inString = true
    else if (c === '{' || c === '[') {
      if (c === '{' && depth === base) starts.push(line)
      depth++
    } else if (c === '}' || c === ']') depth--
  }
  return [
    { line: 0, end: 0, cells: head, raw: head.join(' · ') },
    ...flat.map((o, i) => ({ line: starts[i] ?? i + 1, end: starts[i] ?? i + 1, cells: head.map((h) => o[h] ?? ''), raw: Object.values(o).join(' · ') })),
  ]
}

// ---------------------------------------------------------------- which lines are customers

const PAGE = /^\W*(page|seite|página|pagina|blad|sheet)\s*\d+(\s*(of|von|de|\/|van|sur)\s*\d+)?\W*$/i
const TOTAL = /^\W*(grand\s+|sub[\s-]?|report\s+)?(totals?|totaal|totale|gesamt(summe|betrag)?|summe|zwischensumme|sum|suma|somme|total général)\b\s*($|[:(=\d$€£-]|(of|for|due|owing|owed|balance|outstanding|amount|number|customers?|clients?|members?|records?|readers?|guests?|rows?|on)\b)|^\W*(number of|count of|total number|record count|records?:|rows?:|customers?:|clients?:)|^\s*\d[\d,.]*\s+(customers?|records?|clients?|members?|entries|rows|contacts|kunden|accounts)\b|\btotals?\s{0,3}:?\s{0,3}$|\b(carried|brought)\s+(forward|over)\b|^\W*(page|running|section|closing|opening)\s+(total|balance)\b|^\W*[bc]\/f\b/i
const ENDING = /^\W*(end of|end report|\*+\s*end|ende der)/i
const RUNNING = /^\W*(printed|exported|generated|report|created|run on|as of|date:|confidential|copyright|©)/i
const HEADWORDS = /\b(list|report|customers?|clients?|members?|readers?|guests?|page|total|class(es)?|group|section|club|shop|accounts?|regulars|new|old|wholesale|retail|trade|monday|tuesday|wednesday|thursday|friday|saturday|sunday|morning|afternoon|evening|january|february|march|april|may|june|july|august|september|october|november|december|printed|export|sheet|inactive|active|archive|deliver(y|ies))\b/i

const same = (a: string[], header: string[]) => {
  const h = header.map((c) => fold(c).trim())
  let hits = 0
  let need = 0
  h.forEach((c, i) => {
    if (!c) return
    need++
    if (fold(a[i] ?? '').trim() === c) hits++
  })
  return need >= 2 && hits >= Math.max(2, Math.ceil(need * 0.6))
}

function modalWidth(recs: Rec[]): number {
  const counts = new Map<number, number>()
  for (const r of recs) if (filled(r.cells).length >= 2) counts.set(r.cells.length, (counts.get(r.cells.length) ?? 0) + 1)
  let best = 1
  let n = 0
  for (const [k, v] of counts) if (v > n || (v === n && k > best)) [best, n] = [k, v]
  return best
}

function findHeader(recs: Rec[], width: number): number {
  const nonBlank = recs.map((r, i) => [r, i] as const).filter(([r]) => filled(r.cells).length > 0)
  for (let k = 0; k < Math.min(nonBlank.length, 40); k++) {
    const [r, i] = nonBlank[k]
    const cells = filled(r.cells).map((c) => c.trim())
    if (cells.length < Math.min(2, width)) continue
    if (cells.some((c) => emailish(c) || looksLikeDate(c) || /^[\d\s()+.\-\/]{5,}$/.test(c))) continue
    if (cells.some((c) => c.length > 45)) continue
    const known = cells.filter(isKnownHeading).length
    if (known >= 2 || (known >= 1 && width <= 3)) {
      // a row of group titles can sit above the real headings
      let at = i
      let most = known
      for (const [next, j] of nonBlank.slice(k + 1, k + 3)) {
        const c = filled(next.cells).map((x) => x.trim())
        const n = c.filter(isKnownHeading).length
        if (n <= most || c.some(dataLike)) break
        at = j
        most = n
      }
      return at
    }
    if (r.cells.length < width - 1 || cells.length < Math.ceil(width * 0.6)) continue
    // headings nobody would guess: words sitting on top of columns that otherwise hold data
    const after = nonBlank.slice(k + 1, k + 30).map(([x]) => x).filter((x) => x.cells.length === r.cells.length)
    if (after.length < 2) continue
    let contrast = 0
    r.cells.forEach((head, c) => {
      if (!head.trim() || dataLike(head.trim())) return
      const below = after.map((x) => (x.cells[c] ?? '').trim()).filter(Boolean)
      if (below.length < 2) return
      const share = (p: (v: string) => boolean) => below.filter(p).length / below.length
      if (share(dataLike) > 0.7 || share(streetish) > 0.7) contrast++
      else if (share(isYesNo) > 0.8 && !isYesNo(head)) contrast++
    })
    if (known === 0) {
      // nothing on this line is a heading anybody uses, so it must not look like the lines under it
      const likeItsColumn = r.cells.some((head, c) => {
        const h = head.trim()
        if (!h || !personish(h)) return false
        const below = after.map((x) => (x.cells[c] ?? '').trim()).filter(Boolean)
        return below.length > 1 && below.filter(personish).length / below.length > 0.7 && h.split(/\s+/).some((w) => FIRST_NAMES.has(fold(w)))
      })
      if (likeItsColumn || cells.some((c) => /@|\.(com|net|org|co|uk|de|example)\b/i.test(c))) continue
    }
    if (contrast >= 1 && cells.every((c) => !dataLike(c))) return i
    if (known >= 1 && contrast >= 1) return i
  }
  return -1
}

function classify(rec: Rec, header: string[] | null, width: number): LineKind {
  const cells = filled(rec.cells).map((c) => c.trim())
  if (!cells.length) return 'blank'
  if (header && same(rec.cells, header)) return 'repeat'
  const contact = cells.some((c) => emailish(c) || (phoneish(c) && c.replace(/\D/g, '').length >= 7 && !looksLikeDate(c)))
  if (cells.every((c) => /^[-=_*#.~+|:\s]+$/.test(c))) return 'title'
  if (!contact) {
    if (cells.some((c) => PAGE.test(c))) return 'page'
    if (cells.some((c) => ENDING.test(c))) return 'end'
    if (cells.slice(0, 3).some((c) => TOTAL.test(c)) && cells.length <= Math.max(3, width * 0.6)) return 'total'
    if (cells.length <= 2 && RUNNING.test(cells[0])) return 'title'
    // a line much shorter than the table, holding no data, is a title ("Smith & Sons, Bakers")
    if (width >= 4 && rec.cells.length < width / 2 && !cells.some(dataLike)) return 'note'
  }
  if (cells.length === 1 && width > 2) {
    const c = cells[0]
    if (emailish(c) || contact) return 'row'
    // a lone name is a customer with nothing to reach them by; a lone phrase in the first cell is a section heading
    if (rec.cells.length >= width - 1 && personish(c) && !HEADWORDS.test(c) && !/\d/.test(c) && c.split(/\s+/).length <= 3) {
      const known = fold(c).split(/[\s,]+/).some((w) => FIRST_NAMES.has(w))
      if (known || rec.cells.findIndex((x) => x.trim()) > 0) return 'row'
    }
    return 'note'
  }
  return 'row'
}

// ---------------------------------------------------------------- lines with the wrong number of cells

/** How well a row of the right width agrees with what each column usually holds. */
function fitness(cells: string[], kinds: string[]): number {
  let s = 0
  cells.forEach((raw, i) => {
    const v = raw.trim()
    const k = kinds[i]
    if (!v || !k) return
    const test: Record<string, () => boolean> = {
      email: () => emailish(v),
      phone: () => phoneish(v),
      since: () => looksLikeDate(v) || /^\d{5}$/.test(v),
      owesCents: () => moneyish(v),
      postcode: () => POSTCODE.test(v) || /^\d{3,4}$/.test(v),
      mayEmail: () => isYesNo(v),
      city: () => !/\d/.test(v) && !/^\s*(apt|unit|suite|flat|#)/i.test(v),
      name: () => !/[@\d]/.test(v),
      firstName: () => !/[@\d]/.test(v),
      lastName: () => !/[@\d]/.test(v),
      street: () => true,
    }
    if (test[k]) s += test[k]() ? 1 : -1
  })
  return s
}

/** Every typed value sits in a column of its kind, and at least `least` of them do. */
function agrees(cells: string[], kinds: string[], least: number): boolean {
  let good = 0
  for (let i = 0; i < cells.length; i++) {
    const s = fitness([cells[i]], [kinds[i]])
    if (s < 0) return false
    if (s > 0 && kinds[i] !== 'street') good++
  }
  return good >= least
}

const ADDRESS_TAIL = /^\s*(apt|apartment|unit|suite|ste|flat|#|bldg|floor|fl|lot|no\.?|po box|c\/o)\b|^\s*#/i

function mendWide(rec: Rec, width: number, columns: Column[], delim: string): string[] | null {
  let cells = rec.cells.slice()
  const kinds = columns.map((c) => c.field)
  const joiner = delim === 'spaces' || delim.length > 1 ? ' ' : delim
  while (cells.length > width) {
    let best: string[] | null = null
    let bestScore = -Infinity
    let ties = 0
    for (let i = 0; i < cells.length - 1; i++) {
      const kind = kinds[i]
      const [left, right] = [cells[i].trim(), cells[i + 1]]
      const plausible =
        kind === 'street' || kind === 'address' || kind === 'extra' ||
        ((kind === 'name' || kind === 'lastName') && /^ /.test(right) && /^\p{L}[\p{L}'’-]*$/u.test(left) && /^\s*\p{L}[\p{L}'’.-]*$/u.test(right)) ||
        (kind === 'owesCents' && /^[-$€£(]?\d{1,3}$/.test(left) && /^\d{3}([.]\d{1,2})?\)?$/.test(right.trim())) ||
        (kind === 'since' && /^\s*\d{4}$/.test(right))
      if (!plausible) continue
      const merged = [...cells.slice(0, i), cells[i] + joiner + cells[i + 1], ...cells.slice(i + 2)]
      let score = fitness(merged.slice(0, width), kinds.slice(0, width))
      // "161 Cove View Dr, Apt 10": the second half of an address begins with a space
      if (ADDRESS_TAIL.test(cells[i + 1])) score += 3
      else if (/^ /.test(cells[i + 1])) score += 1.5
      if (kinds[i] === 'street' || kinds[i] === 'address') score += 0.75
      else if (kinds[i] === 'extra') score += 0.25
      if (i === cells.length - 2 && kinds[width - 1] === 'extra') score += 0.2
      if (score > bestScore) [best, bestScore, ties] = [merged, score, 0]
      else if (score === bestScore) ties++
    }
    if (!best || ties > 1) return null
    cells = best
  }
  return agrees(cells.slice(0, width), kinds, 0) ? cells : null
}

// ---------------------------------------------------------------- the whole file

export function readSheet(bytes: Uint8Array): Sheet {
  let records: Rec[]
  let encoding = 'utf-8'
  let delimiter: Sheet['delimiter'] = ','
  let repaired = 0
  let lineCount = 0

  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
    records = readXlsx(bytes)
    delimiter = 'xlsx'
    lineCount = records.length ? records[records.length - 1].line : 0
  } else {
    if (bytes[0] === 0xd0 && bytes[1] === 0xcf) throw new Error('This is an old-style Excel file (.xls). Open it and save it as CSV or .xlsx, then drop that here.')
    if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44) throw new Error('This is a PDF, which is a picture of a list. Ask for it as a spreadsheet or CSV file.')
    const d = decodeBytes(bytes)
    encoding = d.encoding
    repaired = d.repaired
    let text = d.text.replace(/\u001a+$/, '').replace(/\0/g, '')
    lineCount = text.split(/\r\n|\n|\r/).length - (/[\r\n]$/.test(text) ? 1 : 0)
    if (/^\s*</.test(text) && /<(table|tr|Workbook)\b/i.test(text.slice(0, 5000))) {
      records = readHtml(text)
      delimiter = 'html'
    } else if (/^\s*[[{]/.test(text) && (records = readJson(text)!)) {
      delimiter = 'json'
    } else if (/^\s*BEGIN:VCARD/i.test(text)) {
      records = readVcard(text)
      delimiter = 'vcard'
    } else {
      const sep = /^"?sep=(.)"?(\r\n|\n|\r)/i.exec(text)
      if (sep) {
        delimiter = sep[1] as Delim
        records = parseDelimited(text.slice(sep[0].length), delimiter as Delim).map((r) => ({ ...r, line: r.line + 1, end: r.end + 1 }))
      } else {
        delimiter = detectDelimiter(text)
        records = parseDelimited(text, delimiter as Delim)
      }
    }
  }

  // (several records can share a line in one-line JSON or HTML; the line is how a row is addressed)
  let last = 0
  for (const r of records) {
    if (r.line <= last && !(r.line === 0 && last === 0)) r.line = last + 1
    r.end = Math.max(r.end, r.line)
    last = r.line
  }
  let used = 0
  for (const r of records) for (let i = r.cells.length - 1; i >= used; i--) if (r.cells[i].trim()) used = i + 1
  const width = Math.min(modalWidth(records), Math.max(used, 1))
  if (width > 300) throw new Error('This does not look like a list of customers: a line has hundreds of columns.')
  const synthetic = delimiter === 'vcard' || delimiter === 'json'
  const headerAt = synthetic ? 0 : findHeader(records, width)
  let header: string[] | null = headerAt >= 0 ? records[headerAt].cells.slice() : null

  const out: SheetRec[] = records.map((r, i) => {
    let kind: LineKind
    if (i === headerAt) kind = synthetic ? 'title' : 'header'
    else if (headerAt >= 0 && i < headerAt) kind = filled(r.cells).length ? 'title' : 'blank'
    else kind = classify(r, header, width)
    return { ...r, cells: r.cells.slice(), kind }
  })

  // trailing delimiters in the header make columns that never hold anything
  let w = width
  if (header) {
    while (header.length > w && !header[header.length - 1].trim()) header.pop()
    if (header.length > w) w = header.length
  }

  const mended: Sheet['mended'] = []
  const rowRecs = () => out.filter((r) => r.kind === 'row')

  const fit = (r: SheetRec) => {
    while (r.cells.length < w) r.cells.push('')
  }

  // a lone person's name in the thick of the list is a customer who has to wait, not a heading:
  // headings stand next to a gap or a repeated header, or are a word the columns already use (a town, a class)
  {
    const used = new Set(out.filter((r) => r.kind === 'row').flatMap((r) => r.cells.map((c) => fold(c).trim())))
    out.forEach((r, i) => {
      if (r.kind !== 'note' || r.cells.length < w - 1) return
      const cells = filled(r.cells)
      const c = cells[0]?.trim() ?? ''
      const words = c.split(/\s+/).length
      if (cells.length !== 1 || words < 2 || words > 3 || !personish(c) || HEADWORDS.test(c) || /\d/.test(c) || used.has(fold(c))) return
      if (out[i - 1]?.kind === 'row' && out[i + 1]?.kind === 'row') r.kind = 'row'
    })
  }

  // decide the columns from the rows that are the right shape, then mend the rest
  let shaped = rowRecs().filter((r) => r.cells.length === w)
  if (!shaped.length) shaped = rowRecs()
  let columns = detectColumns(header, w, shaped.map((r) => r.cells))

  // a line break that was not quoted splits one customer over two lines
  for (let i = 0; i < out.length - 1; i++) {
    const a = out[i]
    const b = out[i + 1]
    if (a.kind !== 'row' && a.kind !== 'note') continue
    if (b.kind !== 'row' && b.kind !== 'note') continue
    if (a.cells.length >= w || b.cells.length >= w || a.cells.length + b.cells.length - 1 !== w || a.cells.length < 2) continue
    // two short customers must never become one: the second half may not begin like a person,
    // and only one half may carry an email address
    const head = (b.cells[0] ?? '').trim()
    if (personish(head) || emailish(head) || (a.cells.some(emailish) && b.cells.some(emailish))) continue
    const cells = [...a.cells.slice(0, -1), `${a.cells[a.cells.length - 1]}\n${b.cells[0]}`, ...b.cells.slice(1)]
    if (!agrees(cells, columns.map((c) => c.field), 2)) continue
    a.cells = cells
    a.kind = 'row'
    a.end = b.end
    a.raw = `${a.raw}\n${b.raw}`
    out.splice(i + 1, 1)
    mended.push({ line: a.line, how: 'A line break in the middle of a customer was joined back up.' })
  }

  for (const r of out) {
    if (r.kind !== 'row' && r.kind !== 'total') continue
    if (r.cells.length > w) {
      // trailing empty cells are harmless, unless an unquoted comma has pushed everything along
      const trimmed = r.cells.slice(w).every((c) => !c.trim()) ? r.cells.slice(0, w) : null
      const kinds = columns.map((c) => c.field)
      const joined = mendWide(r, w, columns, delimiter as string)
      if (joined && (!trimmed || fitness(joined, kinds) > fitness(trimmed, kinds))) {
        r.cells = joined
        mended.push({ line: r.line, how: 'This line had a stray separator inside one value; the pieces were put back together.' })
      } else if (trimmed) r.cells = trimmed
      else {
        // still too long: keep what is over, and hold the line unless the columns plainly agree
        const surplus = r.cells.slice(w).map((c) => c.trim())
        r.cells = r.cells.slice(0, w)
        r.surplus = surplus.filter(Boolean)
        r.shifted = !agrees(r.cells, kinds, 1)
      }
    }
    fit(r)
  }

  // a line that still has more cells than there are columns cannot be trusted
  // only a total for the whole file can be held against ours, not a page's or a section's
  const totals = out.filter((r) => r.kind === 'total' && !/\b(page|sub|carried|brought|section|running)/i.test(r.cells.join(' ')))
  const grand = totals.filter((r) => /^\W*(grand\s+total|total|gesamt|summe)/i.test(filled(r.cells)[0] ?? ''))
  const claimedRec = grand.pop() ?? (totals.length === 1 ? totals[0] : undefined)
  let claimed: Sheet['claimed'] = null
  if (claimedRec) {
    const owes = columns.find((c) => c.field === 'owesCents')
    const cells = filled(claimedRec.cells)
    const count = cells.map((c) => /^\D*?(\d[\d,.]*)\s+(customers?|records?|clients?|members?|entries|rows|contacts|kunden|accounts)\b|^(?:number of|count of|total number|record count|records?|rows?|customers?|clients?)\D*(\d+)\s*$/i.exec(c.trim())).find(Boolean)
    const sum = owes ? readMoney(claimedRec.cells[owes.index] ?? '', owes.decimal ?? '.', owes.accounting).value : null
    claimed = {
      line: claimedRec.line,
      text: claimedRec.cells.filter((c) => c.trim()).join('  ·  '),
      count: count ? Number((count[1] ?? count[3]).replace(/[,.]/g, '')) : null,
      sum,
    }
  }

  // ambiguous dates take their lead from everything else in the file
  const orders = columns.filter((c) => c.order).map((c) => c.order!)
  let orderHint: DateOrder | undefined = orders[0]
  const sample = rowRecs().slice(0, 300)
  if (!orderHint) {
    // other date columns in the same file
    for (let c = 0; c < w && !orderHint; c++) {
      let dmy = 0
      let mdy = 0
      for (const r of sample) {
        const m = /^(\d{1,2})[./-](\d{1,2})[./-]\d{2,4}$/.exec((r.cells[c] ?? '').trim())
        if (!m) continue
        if (+m[1] > 12) dmy++
        if (+m[2] > 12) mdy++
      }
      if (dmy !== mdy) orderHint = dmy > mdy ? 'dmy' : 'mdy'
    }
  }
  if (!orderHint) {
    const all = sample.flatMap((r) => r.cells)
    const headingText = fold((header ?? []).join(' '))
    const since = columns.find((c) => c.field === 'since')
    const dots = since ? sample.filter((r) => /^\d{1,2}\.\d{1,2}\.\d{2,4}$/.test((r.cells[since.index] ?? '').trim())).length > sample.length / 3 : false
    if (dots || delimiter === ';' || /\b(postcode|post code|plz)\b/.test(headingText)) orderHint = 'dmy'
    else if (/\bzip\b|\bstate\b/.test(headingText) || all.some((v) => /^\$|^\(\d{3}\) ?\d{3}-\d{4}$|^\+1[ .-]/.test(v.trim()))) orderHint = 'mdy'
    else orderHint = 'dmy'
  }
  for (const c of columns) if (c.field === 'since' && !c.order) c.order = orderHint

  // postcodes that a spreadsheet has stripped of their leading zero
  const post = columns.find((c) => c.field === 'postcode')
  if (post) {
    const codes = rowRecs().map((r) => (r.cells[post.index] ?? '').trim()).filter((v) => /^\d+$/.test(v))
    const five = codes.filter((v) => v.length === 5).length
    const short = codes.filter((v) => v.length === 3 || v.length === 4).length
    const zip = /\bzip\b/i.test(post.heading.replace(/_/g, ' '))
    post.pad = short > 0 && codes.length > 0 && (five + short) / codes.length > 0.95 && ((five > 0 && (five > short * 0.5 || zip)) || zip)
  }

  const domainCount = new Map<string, number>()
  for (const r of rowRecs()) {
    for (const v of r.cells) {
      const m = /^[^\s@]+@([^\s@]+\.[a-z]{2,})$/i.exec(v.trim())
      if (m) domainCount.set(m[1].toLowerCase(), (domainCount.get(m[1].toLowerCase()) ?? 0) + 1)
    }
  }

  return {
    encoding,
    delimiter,
    repaired,
    lineCount: Math.max(lineCount, out.length ? out[out.length - 1].end : 0),
    records: out,
    columns,
    width: w,
    claimed,
    mended,
    orderHint,
    domains: [...domainCount].sort((a, b) => b[1] - a[1]).map(([d]) => d),
  }
}
