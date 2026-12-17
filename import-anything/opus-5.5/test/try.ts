import { readFileSync, readdirSync } from 'node:fs'
import { Importer } from '../engine/importer.ts'
import { Book } from '../engine/book.ts'
const dir = process.argv[2] ?? 'seed'
const only = process.argv[3]
const book = new Book()
for (const f of readdirSync(dir).filter((f) => !f.endsWith('.json')).sort()) {
  if (only && !f.includes(only)) continue
  const t = performance.now()
  try {
    const i = new Importer('i', f, readFileSync(`${dir}/${f}`))
    const ms = performance.now() - t
    console.log(`\n=== ${f}  [${i.how}] delim ${JSON.stringify(i.delim)} rows ${i.rows.length} ${ms.toFixed(0)}ms  how ${JSON.stringify(i.layout.how)}`)
    console.log('   ', i.layout.columns.map((c) => `${c.heading}→${c.role}${c.backup ? '(' + c.backup + ')' : ''}`).join(' | '))
    const j: Record<string, number> = {}
    for (const x of i.layout.junk) j[x.why] = (j[x.why] ?? 0) + 1
    console.log('    junk', JSON.stringify(j), i.layout.junk.filter((x) => !['empty', 'heading'].includes(x.why)).slice(0, 5).map((x) => x.line + ':' + x.text).join(' / '), 'mended', i.rows.filter((r) => r.mended).length)
    console.log('    row1', JSON.stringify(i.rows[0].values))
    for (const r of i.report().waiting) console.log('    wait', JSON.stringify(r))
    const c = i.commit(book)
    console.log('    commit', JSON.stringify(c), 'book', book.size, 'claims', i.claims(), i.owed())
  } catch (e) { console.log('\n=== ' + f, 'REFUSED', (e as Error).stack) }
}
