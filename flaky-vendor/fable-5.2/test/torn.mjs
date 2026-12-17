// Power cut at a random byte: cut the journal anywhere, open it again, and see that what is left is whole.
import fs from 'node:fs'
import { openJournal } from '../server/journal.mjs'
import { createEngine } from '../server/engine.mjs'
const src = process.argv[2] ?? (() => { throw new Error("usage: node test/torn.mjs data/<port>-<tag>/journal.jsonl") })()
const full = fs.readFileSync(src)
const lines = full.toString('utf8').split('\n').length - 1
let worst = 0
for (let i = 0; i < 200; i++) {
  const cut = Math.floor(Math.random() * full.length)
  const dir = `/tmp/torn/${i}`
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(`${dir}/journal.jsonl`, full.subarray(0, cut))
  const j = openJournal(`${dir}/journal.jsonl`)
  const whole = full.subarray(0, cut).toString('utf8').split('\n').length - 1
  if (j.records.length !== whole) throw new Error(`cut ${cut}: ${j.records.length} records, expected ${whole}`)
  const size = fs.statSync(`${dir}/journal.jsonl`).size
  const lastNl = full.subarray(0, cut).lastIndexOf(10) + 1
  if (size !== lastNl) throw new Error(`cut ${cut}: file is ${size} bytes, expected ${lastNl}`)
  worst = Math.max(worst, cut - lastNl)
  j.close()
  if (i < 12) {
    // And the engine builds its state from it without complaint (vendor unreachable on purpose).
    const e = createEngine({ dir, vendor: 'http://127.0.0.1:9' })
    const n = e.orders.size
    let terminalOk = true
    for (const o of e.orders.values()) if (!['working', 'paid', 'failed'].includes(o.status)) terminalOk = false
    if (!terminalOk) throw new Error('bad status after replay')
    e.close()
    await new Promise((r) => setTimeout(r, 30))
    if (i === 0) console.log('example: cut at', cut, 'of', full.length, '->', n, 'orders rebuilt')
  }
}
console.log(`200 random cuts of a ${lines}-line journal: every reopening kept exactly the whole lines (largest torn tail dropped: ${worst} bytes)`)
fs.rmSync('/tmp/torn', { recursive: true, force: true })
process.exit(0)
