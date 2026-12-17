// A world is one shop's worth of state: its own store, its own engine, its own conversation with a Tollgate.
// The real one lives in data/. The film plays in a fresh one in memory.
import { Engine } from './engine'
import { Store } from './store'
import { Tollgate } from './tollgate'

export type World = { engine: Engine; store: Store; tg: Tollgate; vendorUrl: string; dbPath: string }

export function createWorld(o: { dbPath: string; vendorUrl: string }): World {
  const store = new Store(o.dbPath)
  const tg = new Tollgate(o.vendorUrl.replace(/\/+$/, ''))
  const engine = new Engine(store, tg)
  engine.start()
  return { engine, store, tg, vendorUrl: o.vendorUrl, dbPath: o.dbPath }
}

export function stopWorld(w: World) {
  w.engine.stop()
  try {
    w.store.close()
  } catch {
    // already closed
  }
}
