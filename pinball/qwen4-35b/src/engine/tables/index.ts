import { TableConfig } from '../table';
import { neonNights } from './neon';

export const TABLES: TableConfig[] = [neonNights];

export function getTable(id: string): TableConfig {
  return TABLES.find((t) => t.id === id) ?? TABLES[0];
}