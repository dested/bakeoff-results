// A spreadsheet that was never saved as a list. It is a zip with a little XML in it, so it can be read all the same.
import { inflateRawSync } from 'node:zlib'
import { serialToISO } from './read.ts'
import type { Rec } from './split.ts'

function unzip(b: Buffer): Map<string, () => string> {
  let end = b.length - 22
  while (end >= 0 && b.readUInt32LE(end) !== 0x06054b50) end--
  if (end < 0) throw new Error('not a zip')
  const n = b.readUInt16LE(end + 10)
  let p = b.readUInt32LE(end + 16)
  const out = new Map<string, () => string>()
  for (let i = 0; i < n && b.readUInt32LE(p) === 0x02014b50; i++) {
    const method = b.readUInt16LE(p + 10), size = b.readUInt32LE(p + 20), full = b.readUInt32LE(p + 24)
    const nl = b.readUInt16LE(p + 28), xl = b.readUInt16LE(p + 30), cl = b.readUInt16LE(p + 32), at = b.readUInt32LE(p + 42)
    const name = b.toString('utf8', p + 46, p + 46 + nl)
    out.set(name, () => {
      if (full > 200e6) throw new Error('too big')
      const from = at + 30 + b.readUInt16LE(at + 26) + b.readUInt16LE(at + 28)
      const raw = b.subarray(from, from + size)
      return (method === 0 ? raw : inflateRawSync(raw, { maxOutputLength: 200e6 })).toString('utf8')
    })
    p += 46 + nl + xl + cl
  }
  return out
}

const plain = (s: string) =>
  s.replace(/&(?:lt|gt|amp|quot|apos|#\d+|#x[0-9a-f]+);/gi, (m) => ({ '&lt;': '<', '&gt;': '>', '&amp;': '&', '&quot;': '"', '&apos;': "'" })[m] ?? String.fromCodePoint(m[2] === 'x' ? parseInt(m.slice(3), 16) : +m.slice(2, -1)))
    .replace(/_x([0-9A-F]{4})_/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
const attr = (tag: string, name: string) => new RegExp(`\\b${name}="([^"]*)"`).exec(tag)?.[1]
const texts = (xml: string) => plain([...xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').matchAll(/<t\b[^>]*?(?:\/>|>([\s\S]*?)<\/t>)/g)].map((m) => m[1] ?? '').join(''))

export function readWorkbook(bytes: Uint8Array): Rec[] | null {
  const zip = unzip(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength))
  if (!zip.has('xl/workbook.xml')) return null
  const get = (f: string) => zip.get(f)?.() ?? ''
  const shared = [...get('xl/sharedStrings.xml').matchAll(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g)].map((m) => texts(m[1] ?? ''))
  const old = /date1904="(1|true)"/.test(get('xl/workbook.xml')) ? 1462 : 0

  // Which styles mean "this number is a date", and which mean "show it with its noughts".
  const styles = get('xl/styles.xml')
  const codes = new Map([...styles.matchAll(/<numFmt\b[^>]*>/g)].map((m) => [attr(m[0], 'numFmtId'), plain(attr(m[0], 'formatCode') ?? '')]))
  const looks = [.../<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/.exec(styles)?.[1].matchAll(/<xf\b[^>]*>/g) ?? []].map((m) => {
    const id = attr(m[0], 'numFmtId') ?? '0'
    const code = (codes.get(id) ?? '').replace(/"[^"]*"|\\.|\[[^\]]*\]/g, '')
    const n = +id
    return { date: (n >= 14 && n <= 17) || n === 22 || (n >= 27 && n <= 36) || /[dy]/i.test(code), pad: /^0{2,}$/.test(code) ? code.length : 0 }
  })

  const sheet = (xml: string): Rec[] => {
    const recs: Rec[] = []
    let line = 0
    for (const r of xml.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
      const at = +(attr(r[1], 'r') ?? line + 1)
      while (++line < at && recs.length < 200000) recs.push({ line, cells: [''], quoted: [false] })
      line = at
      const cells: string[] = []
      for (const c of (r[2] ?? '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = /^[A-Z]+/.exec(attr(c[1], 'r') ?? '')?.[0]
        const i = ref ? [...ref].reduce((n, x) => n * 26 + x.charCodeAt(0) - 64, 0) - 1 : cells.length
        const t = attr(c[1], 't') ?? 'n', body = c[2] ?? ''
        const v = plain(/<v\b[^>]*>([\s\S]*?)<\/v>/.exec(body)?.[1] ?? '')
        const look = looks[+(attr(c[1], 's') ?? 0)]
        let s = v
        if (t === 's') s = shared[+v] ?? ''
        else if (t === 'inlineStr') s = texts(body)
        else if (t === 'b') s = v === '1' ? 'TRUE' : 'FALSE'
        else if (t === 'n' && v !== '') {
          const n = Number(v)
          if (look?.date && n > 0) s = serialToISO(n + old)
          else { s = String(+n.toPrecision(15)); if (look?.pad && Number.isInteger(n)) s = s.padStart(look.pad, '0') }
        }
        while (cells.length < i) cells.push('')
        cells[i] = s
      }
      recs.push({ line, cells, quoted: cells.map(() => false) })
    }
    const width = Math.max(1, ...recs.map((r) => r.cells.length))
    for (const r of recs) while (r.cells.length < width) { r.cells.push(''); r.quoted.push(false) }
    return recs
  }
  // The sheet with the most in it is the list.
  const ink = (r: Rec[]) => r.reduce((n, x) => n + x.cells.filter(Boolean).length, 0)
  const all = [...zip.keys()].filter((k) => /^xl\/worksheets\/[^/]+\.xml$/.test(k)).sort().map((k) => sheet(get(k)))
  return all.sort((a, b) => ink(b) - ink(a))[0] ?? null
}
