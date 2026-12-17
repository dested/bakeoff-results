#!/usr/bin/env bun
// Deterministic reproduction: how long does ONE refused card (ending 0000) take to become `failed` on a bad Tollgate day?
//   bun test/slow-fail.ts [--amount 413] [--day hostile] [--sp 9840]
// Tollgate's luck depends only on (day seed, card, amount, how many orders before it had the same card+amount, request number),
// so with amount 413 on test/days/hostile.json the first 14 requests are: silent busy error silent busy silent silent busy silent silent silent error error 402.
// Outages are removed from the day so that Tollgate is "well" for the whole measurement.
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
const ROOT = resolve(import.meta.dir, '..')
const arg = (n: string, d: string) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : process.argv[i + 1]! }
const sp = Number(arg('sp', '9840')), vp = sp + 1, amount = Number(arg('amount', '413'))
const day = JSON.parse(readFileSync(join(ROOT, 'test', 'days', `${arg('day', 'hostile')}.json`), 'utf8'))
day.down = []
const dayFile = `/tmp/slow-fail-day-${sp}.json`
writeFileSync(dayFile, JSON.stringify(day))
const clean = () => { try { for (const f of readdirSync(join(ROOT, 'data'))) if (f.startsWith(`shop-${sp}-`)) rmSync(join(ROOT, 'data', f)) } catch {} }
clean()
const vend = Bun.spawn([process.execPath, join(ROOT, 'vendor', 'vendor.ts'), '--port', String(vp), '--day', dayFile, '--hook', `http://127.0.0.1:${sp}/vendor/events`, '--books', `/tmp/slow-fail-books-${sp}.json`], { stdout: 'ignore', stderr: 'ignore' })
await Bun.sleep(400)
const svc = Bun.spawn(['./run', '--port', String(sp), '--vendor', `http://127.0.0.1:${vp}`], { cwd: ROOT, stdout: 'ignore', stderr: 'ignore' })
const bye = () => { try { svc.kill(9); vend.kill(9) } catch {} clean() }
process.on('exit', bye)
await Bun.sleep(600)
const t0 = Date.now()
const post = async (key: string, card: string) => (await fetch(`http://127.0.0.1:${sp}/api/orders`, { method: 'POST', body: JSON.stringify({ key, customer: 'x', item: 'Kite', card, amountCents: amount }) })).json() as Promise<any>
const o = await post('slow-fail-1', '4000000000000000') // the first order with this card+amount
console.log('order', o.id, o.status)
for (;;) {
  const j: any = await (await fetch(`http://127.0.0.1:${sp}/api/orders/${o.id}`)).json()
  if (j.status !== 'working' || Date.now() - t0 > 240_000) {
    console.log(`status ${j.status} after ${((Date.now() - t0) / 1000).toFixed(1)} s (Tollgate never down; the books never held a charge for it: ${!existsSync(`/tmp/slow-fail-books-${sp}.json`) || readFileSync(`/tmp/slow-fail-books-${sp}.json`, 'utf8').trim().length < 5 ? 'right: no charge in the books' : 'WRONG: a charge exists'})`)
    const d: any = await (await fetch(`http://127.0.0.1:${sp}/api/staff/orders/${o.id}`)).json()
    console.log((d.log ?? []).filter((l: any) => l.kind === 'send' || l.kind === 'answer' || l.kind === 'decide').map((l: any) => `  +${((l.at - t0) / 1000).toFixed(1)}s ${l.kind}: ${String(l.text).slice(0, 110)}`).join('\n'))
    break
  }
  await Bun.sleep(500)
}
process.exit(0)
