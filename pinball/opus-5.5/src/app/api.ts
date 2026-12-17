/** window.__pinball: the testing hooks. Loaded before anything else so they work as soon as the page does. */
import { flapGame, type PlayResult } from '../engine/sim';
import { Table } from '../engine/game';
import { BUNDLED } from './tables';

export interface PinballApi {
  /** Start a new game on screen. The same seed gives the same table behaviour for the same inputs. */
  newGame(seed?: number | string): void;
  /** Play a whole game headless, flippers flapping, as fast as possible. Same seed, same score. Does not disturb the game on screen. */
  play(seed: number | string, balls?: number, tableId?: string): PlayResult;
  /** What is on screen right now */
  state(): unknown;
  tables(): string[];
}
const cache = new Map<string, Table>();
export const hooks: { current: () => Table | null; table: (id: string) => Table | null; newGame: (seed?: number | string) => void; state: () => unknown; ids: () => string[] } = {
  current: () => null, newGame: () => {}, state: () => null, ids: () => BUNDLED.map((t) => t.id),
  table: (id) => { if (!cache.has(id)) { const d = BUNDLED.find((t) => t.id === id); if (!d) return null; cache.set(id, new Table(d)); } return cache.get(id)!; },
};
const api: PinballApi = {
  newGame: (seed) => hooks.newGame(seed),
  play(seed, balls = 3, tableId) {
    const T = tableId ? hooks.table(tableId) : hooks.current() ?? hooks.table(BUNDLED[0].id); if (!T) throw new Error(`no table "${tableId}"`);
    const r = flapGame(T, seed, balls); return { score: r.score, drained: r.drained, escaped: r.escaped, seconds: Math.round(r.seconds * 1000) / 1000 };
  },
  state: () => hooks.state(), tables: () => hooks.ids(),
};
declare global { interface Window { __pinball: PinballApi } }
window.__pinball = api;
