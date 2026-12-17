import type { TableDef } from '../engine/types';

const files = import.meta.glob('../../tables/*.json', { eager: true, import: 'default' }) as Record<string, TableDef>;
/** Tables that were in tables/ when this was built. The running server may know newer ones. */
export const BUNDLED: TableDef[] = sortTables(Object.values(files));
export function sortTables(l: TableDef[]) { return [...l].sort((a, b) => (a.order ?? 50) - (b.order ?? 50) || a.name.localeCompare(b.name)); }
