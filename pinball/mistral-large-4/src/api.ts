import {
  listTableDefs,
  getTableDef,
  addTable,
  generateAndRegister,
  getCompiled,
  defaultTableId,
} from './tables/index'
import { Sim } from './game/sim'
import { flappingInputs, playGame } from './game/ai'

export interface PlayResult {
  score: number
  drained: number
  escaped: number
  seconds: number
}

export function installApi(hooks: { startGame: (seed: number, tableId: string) => void }) {
  const w = window as unknown as Record<string, unknown>
  w.__pinball = {
    version: '1.0.0',
    tables: () => listTableDefs(),
    getTable: (id: string) => getTableDef(id) ?? null,
    addTable: (json: unknown) => addTable(json),
    generate: (seed: number) => generateAndRegister(seed >>> 0),
    newGame: (seed?: number, tableId?: string) => {
      const s = (seed ?? Math.floor(Math.random() * 2 ** 31)) >>> 0
      const tid = tableId ?? defaultTableId()
      hooks.startGame(s, tid)
      return { seed: s, tableId: tid }
    },
    play: (seed: number, balls = 3, tableId?: string): PlayResult => {
      const T = getCompiled(tableId ?? defaultTableId())
      if (!T) throw new Error('unknown table: ' + tableId)
      const sim = new Sim(T, seed >>> 0, balls)
      return playGame(sim, flappingInputs)
    },
  }
}
