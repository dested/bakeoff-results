// Runs Tollgate from vendor/ for the demo, and goes away when the shop does.
import { readFileSync } from 'node:fs'
import { startVendor, type Day } from '../vendor/vendor.ts'

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`)
  return i < 0 ? null : (process.argv[i + 1] ?? null)
}
const day: Day = JSON.parse(readFileSync(arg('day') ?? new URL('../vendor/day.json', import.meta.url), 'utf8'))
startVendor({ port: Number(arg('port')), day, hook: arg('hook') })
const parent = process.ppid
setInterval(() => {
  try {
    process.kill(parent, 0)
  } catch {
    process.exit(0)
  }
}, 1000)
