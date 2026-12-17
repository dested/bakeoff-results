import neonVoid from '../tables/neon_void.json';
import gravityWell from '../tables/gravity_well.json';
import circuitLattice from '../tables/circuit_lattice.json';
import type { TableCfg } from './types';

const DEFAULTS = {
  width: 600, height: 1000, gravity: 1400, ballRadius: 9,
  drag: 0.12, maxSpeed: 3200, balls: 3,
  subtitle: 'CUSTOM TABLE',
};

export function normalize(raw: unknown): TableCfg {
  if (!raw || typeof raw !== 'object') throw new Error('table must be an object');
  const o = raw as Record<string, unknown>;
  if (typeof o.id !== 'string' || !o.id) throw new Error('table needs an "id"');
  if (typeof o.name !== 'string' || !o.name) throw new Error('table needs a "name"');
  const t = o.theme && typeof o.theme === 'object' ? o.theme as Record<string, unknown> : {};
  const cfg = {
    ...DEFAULTS,
    ...o,
    theme: {
      bg: '#050814', bg2: '#0b1230', wall: '#2b4d7a', accent: '#38f8e0',
      accent2: '#ff4fd8', hot: '#ffd166', text: '#d8f6ff', glow: 1, pattern: 'grid',
      ...t,
    },
    walls: Array.isArray(o.walls) ? o.walls : [],
    bumpers: Array.isArray(o.bumpers) ? o.bumpers : [],
    wells: Array.isArray(o.wells) ? o.wells : [],
    flippers: Array.isArray(o.flippers) ? o.flippers : [],
    zones: Array.isArray(o.zones) ? o.zones : [],
    launch: (o.launch && typeof o.launch === 'object') ? o.launch : { x: 564, y: 950, angle: -90, minPower: 1700, maxPower: 1950 },
  } as unknown as TableCfg;
  if (cfg.walls.some(w => !Array.isArray(w.points) || w.points.length < 2)) throw new Error('every wall needs at least 2 points');
  if (cfg.flippers.length === 0) cfg.flippers = (neonVoid as unknown as TableCfg).flippers;
  if (!cfg.launch) throw new Error('table needs a launch');
  return cfg;
}

export const BUILTIN_TABLES: TableCfg[] = [
  normalize(neonVoid), normalize(gravityWell), normalize(circuitLattice),
];

const KEY = 'pinball-lab-custom-tables';

export function loadCustomTables(): TableCfg[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr.map(normalize);
  } catch { return []; }
}

export function saveCustomTables(tables: TableCfg[]) {
  try { localStorage.setItem(KEY, JSON.stringify(tables)); } catch { /* storage unavailable */ }
}

export function allTables(): TableCfg[] {
  return [...BUILTIN_TABLES, ...loadCustomTables()];
}

export function getTable(id: string | null | undefined, customs: TableCfg[] = loadCustomTables()): TableCfg {
  return [...BUILTIN_TABLES, ...customs].find(t => t.id === id) || BUILTIN_TABLES[0];
}
