// Runs the Tollgate from vendor/ next to the order service, for people and for the film.
// It is the same vendor code; the only thing added is that a new "day" can be handed in on
// stdin, so the weather can change without Tollgate losing its books. Dies with its parent.
import { readFileSync } from 'node:fs'
import { startVendor, type Day } from '../vendor/vendor.ts'

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`)
  return i < 0 ? null : (process.argv[i + 1] ?? null)
}
const day: Day = JSON.parse(readFileSync(arg('day') ?? new URL('../vendor/day.json', import.meta.url), 'utf8'))
const vendor = startVendor({ port: Number(arg('port') ?? 9000), day, hook: arg('hook') })
console.log('ready')
for await (const line of console) {
  try {
    const m = JSON.parse(line)
    if (m.day) vendor.newDay(m.day)
  } catch {}
}
vendor.stop()
process.exit(0)
