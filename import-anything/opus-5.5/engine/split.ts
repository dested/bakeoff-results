// Text in, records out, each with the line of the file it starts on.

export type Rec = { line: number; cells: string[]; quoted: boolean[] }

const NL = /\r\n|\n|\r/g

function parse(text: string, delim: string, backslash: boolean, limit = Infinity): Rec[] {
  const recs: Rec[] = []
  const n = text.length
  let i = 0
  let line = 1
  const literalQuotes = new Set<number>() // quotes that turned out to be part of the text
  // How many separators a line usually has, to notice a quote that runs away with the lines below it.
  const tally = new Map<number, number>()
  for (const l of text.slice(0, 60000).split(NL).slice(0, 400)) if (l.trim()) { const c = count(l, delim); tally.set(c, (tally.get(c) ?? 0) + 1) }
  const typical = [...tally].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0

  while (i < n && recs.length < limit) {
    const rec: Rec = { line, cells: [], quoted: [] }
    for (;;) {
      // one cell, starting at i
      let j = i
      while (text[j] === ' ' && delim !== ' ') j++
      let done = false
      if (text[j] === '"' && !literalQuotes.has(j)) {
        let k = j + 1
        let out = ''
        let nl = 0
        let closed = false
        let stray = false
        while (k < n) {
          const c = text[k]
          if (backslash && c === '\\' && text[k + 1] === '"') { out += '"'; k += 2; continue }
          if (c === '"') {
            if (text[k + 1] === '"') { out += '"'; k += 2; continue }
            let e = k + 1
            while (text[e] === ' ' && delim !== ' ') e++
            const x = text[e]
            if (x === undefined || x === delim || x === '\n' || x === '\r') { closed = true; k = e; break }
            stray = true
            out += '"'; k++
            continue
          }
          if (c === '\r' || c === '\n') {
            if (c === '\r' && text[k + 1] === '\n') { out += '\n'; k += 2 } else { out += '\n'; k++ }
            nl++
            continue
          }
          out += c
          k++
        }
        // A quote that swallows whole records was never an opening quote.
        let swallowed = closed && nl > 0 && typical >= 2 && out.split('\n').slice(1).some((l) => count(l, delim) >= typical * 0.7)
        if (closed && !swallowed && stray && nl === 0 && out.includes(delim)) {
          // "Al" knows the owner, "Big" Al: keep whichever reading gives the row its usual number of cells.
          const eol = /[\r\n]/.exec(text.slice(j))
          const line = text.slice(j, eol ? j + eol.index : n)
          const asQuoted = rec.cells.length + count(text.slice(k, j + line.length), delim)
          const asText = rec.cells.length + count(line, delim)
          swallowed = Math.abs(asText - typical) < Math.abs(asQuoted - typical)
        }
        if (closed && !swallowed) {
          rec.cells.push(out)
          rec.quoted.push(true)
          line += nl
          i = k
          done = true
        } else literalQuotes.add(j)
      }
      if (!done) {
        let k = i
        while (k < n && text[k] !== delim && text[k] !== '\n' && text[k] !== '\r') k++
        rec.cells.push(text.slice(i, k))
        rec.quoted.push(false)
        i = k
      }
      if (text[i] === delim) { i++; if (i < n) continue; rec.cells.push(''); rec.quoted.push(false) }
      break
    }
    if (text[i] === '\r') { i += text[i + 1] === '\n' ? 2 : 1; line++ } else if (text[i] === '\n') { i++; line++ }
    recs.push(rec)
  }
  return recs
}

const count = (s: string, d: string) => s.split(d).length - 1

function consistency(recs: Rec[]): { score: number; width: number } {
  const tally = new Map<number, number>()
  let total = 0
  for (const r of recs) {
    if (r.cells.every((c) => !c.trim())) continue
    total++
    tally.set(r.cells.length, (tally.get(r.cells.length) ?? 0) + 1)
  }
  let best = { score: 0, width: 1 }
  for (const [w, c] of tally) {
    if (w < 2) continue
    const near = c + 0.5 * ((tally.get(w + 1) ?? 0) + (tally.get(w - 1) ?? 0))
    const score = (near / total) * (1 + Math.log2(Math.min(w, 24)) / 4)
    if (score > best.score) best = { score, width: w }
  }
  return best
}

// Columns kept in line with spaces, the way an old till prints them.
function fixedWidth(text: string): Rec[] | null {
  const lines = text.split(NL)
  const body = lines.filter((l) => l.trim().length > 12 && /\S\s{2,}\S/.test(l))
  if (body.length < 4 || body.length < lines.filter((l) => l.trim()).length * 0.6) return null
  const len = Math.max(...body.map((l) => l.length))
  const ink = new Array(len + 1).fill(0)
  for (const l of body) for (let i = 0; i < l.length; i++) if (l[i] !== ' ') ink[i]++
  const allowed = Math.floor(body.length * 0.02)
  const starts: number[] = []
  for (let i = 0; i < len; i++) {
    if (ink[i] > allowed && (i === 0 || ink[i - 1] <= allowed)) starts.push(i)
  }
  // A gap of one space is only a gap when nearly every line starts a word there.
  const cols = starts.filter((s, i) => i === 0 || body.filter((l) => l[s - 1] === ' ' || l[s - 1] === undefined).length >= body.length * 0.98)
  if (cols.length < 2) return null
  return lines.map((l, i) => {
    const cells = cols.map((s, k) => l.slice(k === 0 ? 0 : s, cols[k + 1] ?? undefined).trim())
    const filled = cells.filter(Boolean).length
    return { line: i + 1, cells: filled > 1 ? cells : [l.trim(), ...cols.slice(1).map(() => '')], quoted: cells.map(() => false) }
  })
}

export type Split = { recs: Rec[]; delim: string; lines: number }

export function split(text: string): Split {
  let offset = 0
  let body = text
  let forced: string | null = null
  const sep = /^"?sep=(.)"?[^\S\r\n]*(\r\n|\n|\r)/i.exec(text)
  if (sep) {
    forced = sep[1]
    body = text.slice(sep[0].length)
    offset = 1
  }
  const brk = text.match(NL)?.length ?? 0
  const lines = brk + (/[\r\n]$/.test(text) || text === '' ? 0 : 1)
  const bs = /\\"/.test(body)

  let best = { delim: ',', score: -1, bs: false }
  for (const delim of forced ? [forced] : [',', ';', '\t', '|', '^', '~']) {
    if (!forced && !body.includes(delim)) continue
    for (const b of bs ? [false, true] : [false]) {
      const { score } = consistency(parse(body, delim, b, 400))
      if (score > best.score + 1e-9) best = { delim, score, bs: b }
    }
  }
  let recs = parse(body, best.delim, best.bs)

  // Every line wrapped in quotes as if it were one value: take the wrapping off.
  const filled = recs.filter((r) => r.cells.some((c) => c.trim()))
  const wrapped = filled.filter((r) => r.cells.filter((c) => c.trim()).length === 1 && r.quoted[0] && /[,;\t|]/.test(r.cells[0]))
  if (filled.length >= 2 && wrapped.length >= filled.length * 0.8) {
    const inner = [',', ';', '\t', '|']
      .map((d) => ({ d, s: consistency(wrapped.slice(0, 400).flatMap((r) => parse(r.cells[0], d, false))) }))
      .sort((a, b) => b.s.score - a.s.score)[0]
    best = { delim: inner.d, score: inner.s.score, bs: false }
    recs = recs.map((r) => {
      const x = parse(r.cells[0], inner.d, false)[0]
      return x ? { line: r.line, cells: x.cells, quoted: x.quoted } : r
    })
  } else if (!forced) {
    // Columns held in line with spaces. A comma inside "Blanchard, Wanda" doesn't make that a comma file.
    const spaced = body.split(NL).filter((l) => l.trim())
    const gaps = spaced.filter((l) => (l.match(/\S {2,}(?=\S)/g) ?? []).length >= 2).length
    const f = (best.delim === ',' || best.score < 0.5) && gaps > spaced.length * 0.6 ? fixedWidth(body) : null
    if (f && f[0].cells.length >= 3 && (best.score < 0.9 || f[0].cells.length > consistency(recs).width)) {
      recs = f
      best.delim = ' '
    }
  }
  for (const r of recs) r.line += offset
  return { recs, delim: best.delim, lines }
}
