import { parseTableConfig, type TableConfig } from '../schema/tableSchema';
import neonOverdriveRaw from './neon-overdrive.json';
import clockworkCitadelRaw from './clockwork-citadel.json';
import solarEclipseRaw from './solar-eclipse.json';

export const BUILTIN_TABLES: TableConfig[] = [
  parseTableConfig(neonOverdriveRaw),
  parseTableConfig(clockworkCitadelRaw),
  parseTableConfig(solarEclipseRaw),
];

export const DEFAULT_TABLE: TableConfig = BUILTIN_TABLES[0];

export function getTableById(id: string): TableConfig | undefined {
  return BUILTIN_TABLES.find((t) => t.id === id);
}
