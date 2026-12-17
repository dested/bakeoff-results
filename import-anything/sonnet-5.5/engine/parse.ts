// Splits text into records, remembering which line of the file each one starts on.

export interface Rec {
  /** 1-based line of the file this record starts on */
  line: number
  /** last line it covers */
  end: number
  cells: string[]
  raw: string
}

export type Delim = ',' | ';' | '\t' | '|' | '^' | '~' | 'spaces'

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }

export function cleanCell(s: string): string {
  if (s.indexOf('&') >= 0) {
    s = s.replace(/&(#x?[0-9a-f]+|amp|lt|gt|quot|apos|nbsp);/gi, (all, e: string) => {
      if (e[0] !== '#') return ENTITIES[e.toLowerCase()] ?? all
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
      return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : all
    })
  }
  s = s.replace(/[\u200b-\u200d\u2060\ufeff]/g, '').replace(/\u00a0/g, ' ').replace(/\r\n?/g, '\n')
  // Excel's ="04021" and '0555 text markers
  const formula = /^="(.*)"$/s.exec(s.trim())
  if (formula) s = formula[1]
  if (/^'[+0]?\d/.test(s)) s = s.slice(1)
  return s
}

function lineStarts(text: string): string[] {
  return text.split(/\r\n|\n|\r/)
}

/** Where the columns of a fixed-width report begin: positions that are blank on (nearly) every table line. */
export function fixedColumns(lines: string[]): number[] {
  const body = lines.filter((l) => /\S\s{2,}\S/.test(l) && !/^[\s\-=_*+|]+$/.test(l)).slice(0, 400)
  if (body.length < 5) return []
  const width = Math.max(...body.map((l) => l.length))
  const starts: number[] = []
  let gap = 0
  let seenText = false
  for (let p = 0; p < width; p++) {
    let blank = 0
    for (const l of body) if ((l[p] ?? ' ') === ' ') blank++
    if (blank >= body.length * 0.97) gap++
    else {
      if (seenText && gap >= 2) starts.push(p)
      seenText = true
      gap = 0
    }
  }
  return starts
}

function sliceFixed(line: string, starts: number[]): string[] {
  if (!line.trim()) return ['']
  // a title or a note runs straight across the columns
  if (starts.some((p) => line.length >= p && (line[p - 1] ?? ' ') !== ' ')) return line.trim().split(/\s{2,}|\t/)
  const cells = [line.slice(0, starts[0]).trim()]
  starts.forEach((p, i) => cells.push(line.slice(p, starts[i + 1]).trim()))
  return line.trim().length <= starts[0] ? [line.trim()] : cells
}

/** Parse delimited text. Lenient: stray quotes stay as text rather than swallowing the file. */
export function parseDelimited(text: string, delim: Delim, maxLines = Infinity): Rec[] {
  const lines = lineStarts(text)
  if (lines.length && lines[lines.length - 1] === '') lines.pop()
  const out: Rec[] = []
  const limit = Math.min(lines.length, maxLines)
  const starts = delim === 'spaces' ? fixedColumns(lines) : []
  let i = 0
  while (i < limit) {
    const first = i
    if (delim === 'spaces') {
      const raw = lines[i]
      const cells = starts.length >= 2 ? sliceFixed(raw, starts) : raw.trim() ? raw.trim().split(/\s{2,}|\t/) : ['']
      out.push({ line: i + 1, end: i + 1, cells: cells.map(cleanCell), raw })
      i++
      continue
    }
    const res = parseRecord(lines, i, delim, true) ?? parseRecord(lines, i, delim, false)!
    out.push({
      line: first + 1,
      end: res.next,
      cells: res.cells.map(cleanCell),
      raw: lines.slice(first, res.next).join('\n'),
    })
    i = res.next
  }
  return out
}

/** Returns null if a quoted field never closes properly (so the caller retries with quotes as text). */
function parseRecord(lines: string[], start: number, delim: string, quotes: boolean): { cells: string[]; next: number } | null {
  const cells: string[] = []
  let row = start
  let s = lines[row]
  let p = 0
  for (;;) {
    let value = ''
    let q = p
    while (quotes && s[q] === ' ' && delim !== ' ') q++
    if (quotes && s[q] === '"') {
      p = q + 1
      let escaped = 0
      for (;;) {
        const at = s.indexOf('"', p)
        if (at < 0) {
          value += s.slice(p)
          row++
          if (row >= lines.length || row - start > 200 || value.length > 20000) return null
          value += '\n'
          s = lines[row]
          p = 0
          // a whole line with an email address and several cells is a customer, not part of a note
          if (!s.includes('"') && /@[^\s]+\./.test(s) && s.split(delim).length > 3) return null
          continue
        }
        if (s[at - 1] === '\\' && (escaped % 2 === 1 || (s[at + 1] !== delim && at + 1 < s.length && s[at + 1] !== '"'))) {
          escaped++
          value += s.slice(p, at - 1) + '"'
          p = at + 1
          continue
        }
        value += s.slice(p, at)
        if (s[at + 1] === '"') {
          value += '"'
          p = at + 2
          continue
        }
        p = at + 1
        break
      }
      // anything left before the delimiter belongs to the field
      let d = s.indexOf(delim, p)
      if (d < 0) d = s.length
      const rest = s.slice(p, d)
      // a "quoted" cell that runs over lines and then carries on was a stray quote mark all along
      if (row > start && rest.trim()) return null
      if (rest.trim()) value = `"${value}"${rest}`
      p = d
    } else {
      let d = s.indexOf(delim, p)
      if (d < 0) d = s.length
      value = s.slice(p, d)
      p = d
    }
    cells.push(value)
    if (p >= s.length) break
    p++ // over the delimiter
  }
  return { cells, next: row + 1 }
}

/** The delimiter that splits the most lines into the same number of cells. */
export function detectDelimiter(text: string): Delim {
  const candidates: Delim[] = [',', ';', '\t', '|', '^', '~']
  const head = text.slice(0, 60000)
  let best: Delim = ','
  let bestScore = 0
  for (const d of candidates) {
    if (head.indexOf(d) < 0) continue
    const recs = parseDelimited(head, d, 300).filter((r) => r.cells.some((c) => c.trim()))
    if (!recs.length) continue
    const counts = new Map<number, number>()
    for (const r of recs) counts.set(r.cells.length, (counts.get(r.cells.length) ?? 0) + 1)
    let mode = 1
    let n = 0
    for (const [k, v] of counts) if (k >= 2 && (v > n || (v === n && k > mode))) [mode, n] = [k, v]
    if (mode < 2) continue
    const score = (n / recs.length) ** 2 * Math.log2(mode + 1) * (d === ',' || d === ';' || d === '\t' ? 1.1 : 1)
    if (score > bestScore) [best, bestScore] = [d, score]
  }
  if (best === ',') {
    const lines = lineStarts(head).filter((l) => l.trim()).slice(0, 200)
    const commas = lines.map((l) => l.split(',').length - 1)
    // one comma at most on a line, and three or more columns that line up: the comma is inside a name
    if (commas.every((n) => n <= 1) && fixedColumns(lines).length >= 2) return 'spaces'
  }
  if (bestScore < 0.6) {
    const lines = lineStarts(head).filter((l) => l.trim()).slice(0, 200)
    const counts = new Map<number, number>()
    for (const l of lines) {
      const k = l.trim().split(/\s{2,}|\t/).length
      counts.set(k, (counts.get(k) ?? 0) + 1)
    }
    let mode = 1
    let n = 0
    for (const [k, v] of counts) if (k >= 2 && v > n) [mode, n] = [k, v]
    if (mode >= 3 && n / lines.length > 0.6 && (n / lines.length) ** 2 * Math.log2(mode + 1) > bestScore) return 'spaces'
    // gaps in the columns hide from the count above, but not from their positions
    if (bestScore < 0.3 && fixedColumns(lines).length >= 2) return 'spaces'
  }
  return best
}
