import { randomBytes } from 'node:crypto'
import { type Day, startVendor } from '../../vendor/vendor'
import type { CreateOrderRequest } from '../shared/types'
import { PinwheelStore } from './db'
import { OrderEngine } from './engine'

/**
 * Deterministic "Windy Saturday" scenario for ?film=1.
 * Runs the REAL vendor/vendor.ts + REAL OrderEngine with an in-memory SQLite DB,
 * completely isolated from persisted orders and external Tollgate.
 */
export const FILM_DAY: Day = {
  seed: 42,
  charge: {
    silentPaid: 0.08,
    silentNot: 0.05,
    errorPaid: 0.07,
    errorNot: 0.05,
    falseDecline: 0.09,
    double: 0.14,
    slow: 0.16,
    busy: 0.06,
  },
  refund: {
    silentPaid: 0.1,
    errorNot: 0.1,
  },
  look: {
    silent: 0.02,
    error: 0.03,
  },
  events: {
    lost: 0.1,
    twice: 0.2,
    wrong: 0.12,
    lateMs: 4000,
  },
  down: [{ fromMs: 22_000, toMs: 35_000 }],
}

export interface ScheduledFilmOrder {
  atMs: number
  order: CreateOrderRequest
}

/**
 * Deterministic Saturday kite orders arriving while the shop runs.
 * Note: Order #0 (Maya Chen's Spinnaker Delta) is submitted live by the Kite Shop UI at t~2s!
 * Orders below run through the real engine + real Tollgate on schedule.
 */
export const FILM_ORDER_SCHEDULE: ScheduledFilmOrder[] = [
  // Morning breeze picks up (t = 7s..21s)
  {
    atMs: 7_200,
    order: { key: 'sat-02', customer: 'Owen Lindholm', item: 'Harbor Diamond', card: '4242-1102-8831-4102', amountCents: 3400 },
  },
  {
    atMs: 8_800,
    order: { key: 'sat-03', customer: 'Priya Nair', item: 'Gale Force Stunt', card: '4242-3301-7719-8841', amountCents: 11500 },
  },
  {
    atMs: 10_400,
    order: { key: 'sat-04', customer: 'Caleb Kowalski', item: 'Sunset Rokkaku', card: '4242-5591-2240-3109', amountCents: 8900 },
  },
  {
    atMs: 12_200,
    order: { key: 'sat-05', customer: 'Tessa Alvarez', item: 'Spinnaker Delta', card: '4242-8812-1044-6620', amountCents: 6800 },
  },
  {
    atMs: 13_900,
    order: { key: 'sat-06', customer: 'Jonas Berg', item: 'Pocket Parafoil', card: '4242-9001-4421-0000', amountCents: 4200 },
  },
  {
    atMs: 15_600,
    order: { key: 'sat-07', customer: 'Nadia Okafor', item: 'Zephyr Box Kite', card: '4242-6012-9910-5518', amountCents: 7600 },
  },
  {
    atMs: 17_400,
    order: { key: 'sat-08', customer: 'Hannah Takahashi', item: 'Gale Force Stunt', card: '4242-7741-3309-1284', amountCents: 11500 },
  },
  {
    atMs: 19_200,
    order: { key: 'sat-09', customer: 'Samir Patel', item: 'Sunset Rokkaku', card: '4242-2218-6612-7733', amountCents: 8900 },
  },
  {
    atMs: 20_800,
    order: { key: 'sat-10', customer: 'Clara Vance', item: 'Spinnaker Delta', card: '4242-4812-3190-9045', amountCents: 6800 },
  },

  // Tollgate falls over at 22s..35s — Saturday wind is up and customers keep ordering!
  {
    atMs: 22_800,
    order: { key: 'sat-11', customer: 'Leo Morales', item: 'Zephyr Box Kite', card: '4242-5100-7712-2398', amountCents: 7600 },
  },
  {
    atMs: 24_600,
    order: { key: 'sat-12', customer: 'Freya Lindqvist', item: 'Gale Force Stunt', card: '4242-6102-8834-4410', amountCents: 11500 },
  },
  {
    atMs: 26_400,
    order: { key: 'sat-13', customer: 'Devon Brooks', item: 'Harbor Diamond', card: '4242-3198-5501-6722', amountCents: 3400 },
  },
  {
    atMs: 28_100,
    order: { key: 'sat-14', customer: 'Mei-Ling Zhou', item: 'Sunset Rokkaku', card: '4242-7912-1188-5031', amountCents: 8900 },
  },
  {
    atMs: 29_900,
    order: { key: 'sat-15', customer: 'Gavin Reid', item: 'Pocket Parafoil', card: '4242-9211-6604-8129', amountCents: 4200 },
  },
  {
    atMs: 31_700,
    order: { key: 'sat-16', customer: 'Soraia Silva', item: 'Spinnaker Delta', card: '4242-1455-9023-3377', amountCents: 6800 },
  },
  {
    atMs: 33_500,
    order: { key: 'sat-17', customer: 'Benji Park', item: 'Zephyr Box Kite', card: '4242-8123-4490-0000', amountCents: 7600 },
  },

  // Tollgate comes back at 35s — final afternoon orders as backlog drains cleanly!
  {
    atMs: 36_400,
    order: { key: 'sat-18', customer: 'Iris MacLeod', item: 'Harbor Diamond', card: '4242-2771-8890-1954', amountCents: 3400 },
  },
  {
    atMs: 37_800,
    order: { key: 'sat-19', customer: 'Mateo Herrera', item: 'Spinnaker Delta', card: '4242-6620-3341-7288', amountCents: 6800 },
  },
]

function findFreePort(): number {
  const probe = Bun.serve({
    port: 0,
    hostname: '127.0.0.1',
    fetch: () => new Response(''),
  })
  const port = probe.port!
  void probe.stop(true)
  return port
}

export interface FilmSession {
  id: string
  startedAt: number
  engine: OrderEngine
  vendor: ReturnType<typeof startVendor>
  vendorPort: number
  timers: ReturnType<typeof setTimeout>[]
  disposeTimer: ReturnType<typeof setTimeout>
  disposed: boolean
}

export class FilmManager {
  private sessions = new Map<string, FilmSession>()

  constructor(private readonly serverPort: number) {}

  startSession(dayOverride?: Day, scheduleOverride?: ScheduledFilmOrder[]): FilmSession {
    // Keep memory tidy: keep at most 2 concurrent film sessions (dispose oldest if exceeded)
    if (this.sessions.size >= 2) {
      const oldestKey = this.sessions.keys().next().value
      if (oldestKey) this.dispose(oldestKey)
    }

    const id = `film_${randomBytes(5).toString('hex')}`
    const vendorPort = findFreePort()
    const hookUrl = `http://127.0.0.1:${this.serverPort}/api/film/${id}/vendor/events`
    const vendor = startVendor({
      port: vendorPort,
      day: dayOverride ?? FILM_DAY,
      hook: hookUrl,
    })

    const store = new PinwheelStore(':memory:')
    const engine = new OrderEngine({
      store,
      vendorUrl: `http://127.0.0.1:${vendorPort}`,
    })
    engine.start()

    const startedAt = Date.now()
    const timers: ReturnType<typeof setTimeout>[] = []
    const schedule = scheduleOverride ?? FILM_ORDER_SCHEDULE

    for (const item of schedule) {
      const t = setTimeout(() => {
        const s = this.sessions.get(id)
        if (!s || s.disposed) return
        s.engine.createOrder(item.order)
      }, item.atMs)
      timers.push(t)
    }

    // Auto-dispose ephemeral film session after 2 minutes so nothing is ever kept
    const disposeTimer = setTimeout(() => {
      this.dispose(id)
    }, 120_000)

    const session: FilmSession = {
      id,
      startedAt,
      engine,
      vendor,
      vendorPort,
      timers,
      disposeTimer,
      disposed: false,
    }
    this.sessions.set(id, session)
    return session
  }

  get(id: string): FilmSession | null {
    const s = this.sessions.get(id)
    return s && !s.disposed ? s : null
  }

  dispose(id: string) {
    const s = this.sessions.get(id)
    if (!s || s.disposed) return
    s.disposed = true
    clearTimeout(s.disposeTimer)
    for (const t of s.timers) clearTimeout(t)
    s.engine.stop()
    s.vendor.stop()
    s.engine.store.close()
    this.sessions.delete(id)
  }

  disposeAll() {
    for (const id of [...this.sessions.keys()]) {
      this.dispose(id)
    }
  }
}
