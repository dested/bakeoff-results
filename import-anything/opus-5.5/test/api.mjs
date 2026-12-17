// Puts files through the server the way the owner's test does. node test/api.mjs <base> <files...>
import { readFileSync } from 'node:fs'
import { basename } from 'node:path'
const [base, ...files] = process.argv.slice(2)
const j = async (m, p, b, raw) => { const r = await fetch(base + p, { method: m, body: raw ?? (b && JSON.stringify(b)) }); return [r.status, await r.json()] }
for (const f of files) {
  const [, { id, error }] = await j('POST', `/api/imports?name=${encodeURIComponent(basename(f))}`, null, readFileSync(f))
  if (error) { console.log(basename(f), 'REFUSED', error); continue }
  const [, rep] = await j('GET', `/api/imports/${id}`)
  const [, c] = await j('POST', `/api/imports/${id}/commit`)
  const [, all] = await j('GET', '/api/customers')
  console.log(basename(f), id, 'rows', rep.rows, 'waiting', rep.waiting.length, 'commit', JSON.stringify(c), 'book', all.length)
}
