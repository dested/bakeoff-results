import type { TableDef } from '../game/types'
import { compileTable, type CompiledTable } from '../game/compile'
import neon from './neon.json'
import solar from './solar.json'
import voidTable from './void.json'
import { generateTable } from '../game/generate'

const registry = new Map<string, TableDef>()

export function registerTable(def: TableDef): string {
  if (!def.id) def.id = 'table-' + Math.floor(Math.random() * 1e9).toString(36)
  registry.set(def.id, def)
  return def.id
}

export function getTableDef(id: string): TableDef | undefined {
  return registry.get(id)
}

export function listTableDefs(): { id: string; name: string }[] {
  return [...registry.values()].map((d) => ({ id: d.id, name: d.name }))
}

const compiledCache = new Map<string, CompiledTable>()

export function getCompiled(id: string): CompiledTable | undefined {
  const def = registry.get(id)
  if (!def) return undefined
  let c = compiledCache.get(id)
  if (!c) {
    c = compileTable(def)
    compiledCache.set(id, c)
  }
  return c
}

export function validateTableDef(def: unknown): string[] {
  const errors: string[] = []
  const d = def as TableDef
  if (!d || typeof d !== 'object') return ['not an object']
  if (!d.id || typeof d.id !== 'string') errors.push('missing id')
  if (!d.name) errors.push('missing name')
  if (!(d.w > 100 && d.h > 200)) errors.push('bad w/h')
  if (!Array.isArray(d.walls) || d.walls.length < 4) errors.push('needs >= 4 walls (closed boundary)')
  if (!Array.isArray(d.flippers) || d.flippers.length < 2) errors.push('needs >= 2 flippers')
  if (!d.plunger || typeof d.plunger.x !== 'number') errors.push('missing plunger')
  if (!d.theme) errors.push('missing theme')
  return errors
}

registerTable(neon as unknown as TableDef)
registerTable(solar as unknown as TableDef)
registerTable(voidTable as unknown as TableDef)

export function addTable(json: unknown): { id: string; errors: string[] } {
  const errors = validateTableDef(json)
  if (errors.length) return { id: '', errors }
  const def = json as TableDef
  return { id: registerTable(def), errors: [] }
}

export function generateAndRegister(seed: number): TableDef {
  const def = generateTable(seed)
  registerTable(def)
  return def
}

export function defaultTableId(): string {
  return 'neon'
}
