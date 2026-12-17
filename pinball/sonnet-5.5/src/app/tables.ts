// Tables come from ./tables at run time (so a new file only needs a page reload). The ones
// present at build time are also bundled, so the game is usable the instant it loads.
import { compileTable, type Compiled } from '../engine/table.ts';
import type { TableDef } from '../engine/types.ts';

const bundled = Object.values(import.meta.glob('../../tables/*.json', { eager: true, import: 'default' })) as TableDef[];

export function builtinTables(): TableDef[] {
  return sort(bundled.slice());
}

function sort(list: TableDef[]) {
  return list.sort((a, b) => (a.id === 'abyss' ? -1 : b.id === 'abyss' ? 1 : a.name.localeCompare(b.name)));
}

export async function loadTables(): Promise<{ tables: TableDef[]; errors: string[] }> {
  const byId = new Map(bundled.map((t) => [t.id, t]));
  const errors: string[] = [];
  try {
    const names: string[] = await (await fetch('/tables/index.json', { cache: 'no-store' })).json();
    for (const n of names) {
      try {
        const def = (await (await fetch(`/tables/${n}`, { cache: 'no-store' })).json()) as TableDef;
        validate(def);
        byId.set(def.id, def);
      } catch (e) {
        errors.push(`${n}: ${(e as Error).message}`);
      }
    }
  } catch {
    // no table folder (static hosting): the bundled ones will do
  }
  return { tables: sort([...byId.values()]), errors };
}

/** enough to give a readable message instead of a crash; `npm run check-table` is thorough */
export function validate(def: TableDef): Compiled {
  if (!def || typeof def !== 'object') throw new Error('not a table object');
  for (const k of ['id', 'name', 'theme', 'size', 'outline', 'drainY', 'plunger', 'flippers', 'elements'] as const)
    if (def[k] === undefined) throw new Error(`missing "${k}"`);
  if (!Array.isArray(def.flippers) || !def.flippers.length) throw new Error('needs at least one flipper');
  return compileTable(def);
}
