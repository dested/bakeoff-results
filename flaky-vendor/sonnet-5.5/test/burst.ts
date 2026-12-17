#!/usr/bin/env bun
// POST latency under a big burst: bun test/burst.ts [--n 500] [--day hostile] [--sp 9830]
// Starts its own Tollgate + service, fires N orders at once (unique keys), then N more as 50 concurrent copies of ONE key,
// then kills -9 the service in the middle of a burst and checks that every acked order survives.
import { readdirSync, rmSync, mkdtempSync } from 'node:fs'
import { join, resolve } from 'node:path'

const ROOT = resolve(import.meta.dir, '..')
const arg = (n: string, d: string) => {
  const i = process.argv.indexOf(`--${n}`)
  return i < 0 ? d : process.argv[i + 1]!
}
const N = Number(arg('n', '500'))
const sp = Number(arg('sp', '9830'))
const vp = sp + 1
const day = arg('day', 'hostile')
const work = mkdtempSync('/tmp/burst-')
const SVC = `http://127.0.0.1:${sp}`
const clean = () => {
  try {
    for (const f of readdirSync(join(ROOT, 'data'))) if (f.startsWith(`shop-${sp}-`)) rmSync(join(ROOT, 'data', f))
  } catch {}
}
clean()
const kids: ReturnType<typeof Bun.spawn>[] = []
const bye = () => {
  kids.forEach((k) => { try { k.kill(9) } catch {} })
  clean()
}
process.on('exit', bye)
for (const s of ['SIGINT', 'SIGTERM'] as const) process.on(s, () => { bye(); process.exit(130) })
const vend = Bun.spawn([process.execPath, join(ROOT, 'vendor', 'vendor.ts'), '--port', String(vp), '--day', join(ROOT, 'test', 'days', `${day}.json`), '--hook', `${SVC}/vendor/events`, '--books', join(work, 'books.json')], { stdout: 'ignore', stderr: 'ignore' })
kids.push(vend)
await Bun.sleep(400)
const start = async () => {
  const t0 = performance.now()
  const p = Bun.spawn(['./run', '--port', String(sp), '--vendor', `http://127.0.0.1:${vp}`], { cwd: ROOT, stdout: 'ignore', stderr: 'ignore' })
  kids.push(p)
  for (;;) {
    try {
      const r = await fetch(`${SVC}/api/orders`, { signal: AbortSignal.timeout(300) })
      await r.arrayBuffer()
      return { p, ms: performance.now() - t0 }
    } catch {
      await Bun.sleep(5)
    }
  }
}
const pct = (a: number[], p: number) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor((a.length * p) / 100))] ?? 0
const post = async (key: string, card = '4242424242424242', amountCents = 2500) => {
  const t = performance.now()
  try {
    const r = await fetch(`${SVC}/api/orders`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key, customer: 'Burst', item: 'Kite', card, amountCents }), signal: AbortSignal.timeout(10000) })
    const j: any = await r.json()
    return { ms: performance.now() - t, id: j.id as string, status: r.status, st: j.status as string }
  } catch (e) {
    return { ms: performance.now() - t, id: '', status: 0, st: String(e) }
  }
}
let svc = await start()
console.log(`service up after ${svc.ms.toFixed(0)} ms`)

// 1. N unique orders at once
let r = await Promise.all(Array.from({ length: N }, (_, i) => post(`burst-${i}`, i % 10 === 0 ? '4000000000000000' : '4242424242424242', 1000 + (i % 13))))
const ms1 = r.map((x) => x.ms)
console.log(`1) ${N} concurrent unique POSTs: p50 ${pct(ms1, 50).toFixed(0)} p95 ${pct(ms1, 95).toFixed(0)} p99 ${pct(ms1, 99).toFixed(0)} max ${Math.max(...ms1).toFixed(0)} ms; non-200: ${r.filter((x) => x.status !== 200).length}; distinct ids ${new Set(r.map((x) => x.id)).size}`)
const ids = new Map(r.map((x, i) => [`burst-${i}`, x.id]))

// 2. 60 concurrent copies of one key
const same = await Promise.all(Array.from({ length: 60 }, () => post('burst-same')))
console.log(`2) 60 concurrent POSTs of one key: distinct ids ${new Set(same.map((x) => x.id)).size} (must be 1); max ${Math.max(...same.map((x) => x.ms)).toFixed(0)} ms`)

// 3. kill -9 in the middle of a burst of acked orders; everything acked must come back, with the same id
const acked = new Map<string, string>()
const inflight = Array.from({ length: N }, (_, i) => post(`burst2-${i}`).then((x) => { if (x.status === 200) acked.set(`burst2-${i}`, x.id) }))
while (acked.size < Math.floor(N / 3)) await Bun.sleep(2)
svc.p.kill(9)
await svc.p.exited
await Promise.all(inflight)
console.log(`3) killed -9 mid-burst: ${acked.size} of ${N} were acked before the kill`)
svc = await start()
console.log(`   restarted, answering after ${svc.ms.toFixed(0)} ms`)
const list: any[] = await (await fetch(`${SVC}/api/orders`)).json()
const have = new Map(list.map((o) => [o.key, o.id]))
let lost = 0, changed = 0
for (const [k, id] of [...acked, ...ids]) {
  if (!have.has(k)) lost++
  else if (have.get(k) !== id) changed++
}
console.log(`   after restart: list has ${list.length} orders; acked orders missing: ${lost}; ids that changed: ${changed}`)
const again = await Promise.all([...acked.keys()].slice(0, 100).map((k) => post(k)))
console.log(`   re-POST of 100 acked keys after restart: id mismatches ${again.filter((x, i) => x.id !== acked.get([...acked.keys()][i]!)).length}; max ${Math.max(...again.map((x) => x.ms)).toFixed(0)} ms`)
svc.p.kill(9)
vend.kill(9)
process.exit(lost || changed ? 1 : 0)
