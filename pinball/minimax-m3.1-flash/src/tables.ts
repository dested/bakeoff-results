import { validateTable, TableError } from './engine/table';
import type { TableDef } from './engine/table';

/** Tables shipped with the game (one JSON file each). */
const bundled = import.meta.glob('./tables/*.json', { eager: true, import: 'default' }) as Record<
  string,
  unknown
>;

const CUSTOM_KEY = 'pinball.customTables';

export interface TableEntry {
  def: TableDef;
  custom: boolean;
  error?: string;
}

function loadCustom(): unknown[] {
  try {
    const raw = localStorage.getItem(CUSTOM_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustom(tables: unknown[]) {
  try {
    localStorage.setItem(CUSTOM_KEY, JSON.stringify(tables));
  } catch {
    /* storage disabled - custom tables simply won't persist */
  }
}

function entry(def: unknown, custom: boolean): TableEntry {
  try {
    return { def: validateTable(def), custom };
  } catch (e) {
    const msg = e instanceof TableError ? e.message : String(e);
    const fallback = {
      id: 'broken',
      name: 'BROKEN TABLE',
      width: 920,
      height: 1120,
      theme: {
        bg: '#000',
        bg2: '#111',
        accent: '#f00',
        accent2: '#0ff',
        accent3: '#ff0',
        metal: '#fff',
        rail: '#888',
      },
      drain: { x: 0, y: 0, w: 0, h: 0 },
      flippers: {
        left: { x: 0, y: 0, len: 80, rest: 30, active: -30 },
        right: { x: 0, y: 0, len: 80, rest: 150, active: 210 },
      },
      walls: [],
    } as unknown as TableDef;
    return { def: fallback, custom, error: msg };
  }
}

export function allTables(): TableEntry[] {
  const out: TableEntry[] = [];
  for (const raw of Object.values(bundled)) out.push(entry(raw, false));
  for (const raw of loadCustom()) out.push(entry(raw, true));
  return out;
}

export function bundledTables(): TableEntry[] {
  return Object.values(bundled).map((raw) => entry(raw, false));
}

export function upsertCustom(raw: unknown): TableEntry {
  const e = entry(raw, true);
  if (!e.error) {
    const list = loadCustom().filter((t) => (t as { id?: string }).id !== e.def.id);
    list.push(raw);
    saveCustom(list);
  }
  return e;
}
