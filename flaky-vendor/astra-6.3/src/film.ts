import { Engine } from "./engine"
import { products } from "./products"
import { startVendor, type Day } from "../dist/vendor"
const weather: Day = {
  seed: 17,
  charge: {
    silentPaid: 0.12,
    silentNot: 0.025,
    errorNot: 0.02,
    errorPaid: 0.05,
    falseDecline: 0.1,
    double: 0.18,
    slow: 0.09,
    busy: 0.01,
  },
  refund: { silentPaid: 0.25, errorNot: 0.15 },
  look: { silent: 0.01, error: 0.01 },
  events: { lost: 0.12, twice: 0.12, wrong: 0.05, lateMs: 5200 },
  down: [{ fromMs: 14200, toMs: 32600 }],
}
const names = [
  "Avery Chen",
  "Theo Park",
  "Ruby Clarke",
  "Hugo Price",
  "Maya Ortiz",
  "Finn Wallace",
  "Juno Hall",
  "Aisha Reed",
  "Oliver Kim",
  "Mila Rossi",
  "Sam Taylor",
  "Elena Cruz",
  "Leo Bennett",
  "Noor Ali",
  "Rowan Bell",
  "Nora Park",
  "Drew Ellis",
  "Isla Santos",
  "Mason King",
  "Amara Ito",
  "Felix Martin",
  "Rory Davis",
  "Ivy Brown",
  "Jules Tran",
  "Aria Lane",
  "Beau Young",
  "Clara Shah",
  "Miles Green",
  "Ana Lewis",
  "Jamie Ng",
  "Arlo Ford",
  "Jade Novak",
  "Lou Rivers",
  "Ben Hughes",
  "Louise Carter",
  "Emil Tan",
  "Mabel Ray",
  "Shay Grant",
  "Teddy Wu",
  "Dev Patel",
]
const times = [
  0, 80, 320, 810, 1230, 1800, 2460, 3550, 4800, 6100, 7800, 9150, 10400, 11700, 12400, 12800, 13400, 13800,
  14000, 15000, 16100, 17600, 18200, 19100, 20500, 21750, 22900, 24800, 25600, 27000, 28200, 29600, 31200,
  32300, 33600, 35700, 37600, 39200, 41600, 44200,
]

export function morning(hook: string) {
  const vendor = startVendor({ day: weather, port: 0, hook })
  const engine = new Engine(":memory:", "http://127.0.0.1:" + vendor.port)
  const order = (i: number) => {
    const p = products[(i * 3 + Math.floor(i / 4)) % 4]
    void engine.accept({
      customer: names[i],
      key: "saturday-" + i,
      card: i === 10 ? "40000000" : String(42423100 + i * 37),
      item: p.name,
      amountCents: p.amountCents,
    })
  }
  order(0)
  engine.start()
  const timers = times.slice(1).map((t, i) => setTimeout(() => order(i + 1), t))
  return {
    engine,
    stop() {
      timers.forEach(clearTimeout)
      vendor.stop()
      engine.stop()
    },
  }
}
