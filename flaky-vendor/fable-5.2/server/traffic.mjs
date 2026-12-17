// Customers for the demo and the film: the same people in the same order every time.
export const KITES = [
  { item: 'Skipper (Diamond kite)', cents: 2400 },
  { item: 'Windjammer (Delta kite)', cents: 3400 },
  { item: 'Lantern (Box kite)', cents: 5800 },
  { item: 'Puddle Jumper (Pocket sled)', cents: 1400 },
  { item: 'Whirligig (Pinwheel spinner)', cents: 4200 },
  { item: 'Long Tom (Dragon kite)', cents: 8900 },
]
const FIRST = ['Ada', 'Tom', 'Mina', 'Lou', 'Priya', 'Sam', 'Noor', 'Kofi', 'Elsa', 'Jun', 'Rosa', 'Ivan', 'Maya', 'Theo', 'Anouk', 'Bram', 'Cleo', 'Dara', 'Emil', 'Faye', 'Gus', 'Hana', 'Idris', 'Jo', 'Kai', 'Lena', 'Milo', 'Nell', 'Omar', 'Pia']
const LAST = ['Finch', 'Okafor', 'Sato', 'Reyes', 'Nair', 'Holm', 'Haddad', 'Mensah', 'Lind', 'Park', 'Moreno', 'Petrov', 'Cohen', 'Laurent', 'de Vries', 'Bakker', 'Marsh', 'Quinn', 'Berg', 'Adler', 'Webb', 'Mori', 'Rahman', 'Kelly', 'Tanaka', 'Novak', 'Brandt', 'Shaw', 'Aziz', 'Costa']

export function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** One customer after another, always the same ones for the same seed. */
export function customers(seed, refusedShare = 0.05) {
  const r = rng(seed)
  const began = Date.now()
  let n = 0
  return () => {
    n++
    const k = KITES[Math.floor(r() * KITES.length)]
    const refused = r() < (typeof refusedShare === 'function' ? refusedShare(Date.now() - began) : refusedShare)
    const digits = () => String(1000 + Math.floor(r() * 9000))
    return {
      key: `walk-in-${seed}-${n}`,
      customer: `${FIRST[Math.floor(r() * FIRST.length)]} ${LAST[Math.floor(r() * LAST.length)]}`,
      item: k.item,
      card: `4${digits().slice(1)} ${digits()} ${digits()} ${refused ? '0000' : digits().replace(/0000/, '4242')}`,
      amountCents: k.cents,
    }
  }
}

/** Sends customers into `take` at `rate(ms since start)` orders a second, until stopped. */
export function startTraffic(take, rate, seed = 1, refusedShare = 0.05) {
  const next = customers(seed, refusedShare)
  const r = rng(seed * 7 + 3)
  const began = Date.now()
  let due = 0
  let last = began
  const timer = setInterval(() => {
    const now = Date.now()
    due += (rate(now - began) * (now - last)) / 1000
    last = now
    while (due >= 1) {
      due -= 1
      // A little unevenness, the way people arrive.
      setTimeout(() => { try { void take(next()).catch(() => {}) } catch {} }, Math.floor(r() * 220))
    }
  }, 110)
  return () => clearInterval(timer)
}
