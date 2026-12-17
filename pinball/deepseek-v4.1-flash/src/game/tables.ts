import neonRaw from '../tables/neon-nights.json';
import atlantisRaw from '../tables/atlantis-deep.json';
import solarRaw from '../tables/solar-flare.json';
import { normalizeTable, stripRuntimeTable } from './normalize';
import type { TableConfig, TableMeta } from './types';

export const BUILT_IN_TABLES: TableConfig[] = [
  normalizeTable(neonRaw, 'neon-nights'),
  normalizeTable(atlantisRaw, 'atlantis-deep'),
  normalizeTable(solarRaw, 'solar-flare'),
];

export const DEFAULT_TABLE_ID = 'neon-nights';
export const CUSTOM_TABLES_KEY = 'neon-arcade:custom-tables:v1';
export const HIGH_SCORES_KEY = 'neon-arcade:high-scores:v1';

export function builtInById(id: string): TableConfig | undefined {
  return BUILT_IN_TABLES.find((t) => t.id === id);
}

export function tableMeta(t: TableConfig, builtIn: boolean): TableMeta {
  return {
    id: t.id,
    name: t.name,
    tagline: t.tagline ?? t.theme.tagline ?? '',
    builtIn,
  };
}

export function tableToJson(t: TableConfig): string {
  return JSON.stringify(stripRuntimeTable(t), null, 2);
}

export function loadCustomTables(): TableConfig[] {
  try {
    const raw = localStorage.getItem(CUSTOM_TABLES_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    const out: TableConfig[] = [];
    for (const item of arr) {
      try {
        const t = normalizeTable(item, typeof item?.id === 'string' ? item.id : 'custom');
        if (!BUILT_IN_TABLES.some((b) => b.id === t.id)) out.push(t);
      } catch {
        // Skip malformed saved table.
      }
    }
    return out;
  } catch {
    return [];
  }
}

export function saveCustomTables(tables: TableConfig[]): void {
  try {
    localStorage.setItem(CUSTOM_TABLES_KEY, JSON.stringify(tables.map(stripRuntimeTable)));
  } catch {
    // Storage may be unavailable; the table still works for this session.
  }
}

export function loadHighScores(): Record<string, number> {
  try {
    const raw = localStorage.getItem(HIGH_SCORES_KEY);
    if (!raw) return {};
    const obj = JSON.parse(raw);
    if (typeof obj !== 'object' || obj === null) return {};
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(obj)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) out[k] = v;
    }
    return out;
  } catch {
    return {};
  }
}

export function saveHighScores(scores: Record<string, number>): void {
  try {
    localStorage.setItem(HIGH_SCORES_KEY, JSON.stringify(scores));
  } catch {
    // Ignore storage errors.
  }
}
