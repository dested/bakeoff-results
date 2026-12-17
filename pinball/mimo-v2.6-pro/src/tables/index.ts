import type { TableDef } from '../engine/types';

const modules = import.meta.glob<TableDef>('./*.json', { eager: true, import: 'default' });

export const tables: TableDef[] = Object.values(modules).sort((a, b) =>
  a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
);

export function getTable(id: string): TableDef | undefined {
  return tables.find((t) => t.id === id);
}

export function getTableOrDefault(id?: string | null): TableDef {
  if (id) {
    const t = getTable(id);
    if (t) return t;
  }
  return tables.find((t) => t.id === 'neon-classic') ?? tables[0];
}
