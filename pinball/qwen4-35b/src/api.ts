import { PinballGame, FIXED_DT } from './engine/game';
import { getTable, TABLES } from './engine/tables';
import type { TableConfig } from './engine/table';

export interface PlayResult {
  score: number;
  drained: number;
  escaped: number;
  seconds: number;
}

export interface NewGameResult {
  score: number;
  balls: number;
  seed: number;
  table: string;
  seedOk: boolean;
}

export interface PinballApi {
  /** Start a fresh game on the given table with a deterministic seed. */
  newGame(seed: number, table?: string): NewGameResult;
  /** Headless, synchronous, deterministic: play exactly `balls` balls and report. */
  play(seed: number, balls: number, table?: string, maxSeconds?: number): PlayResult;
  /** Live state of the on-screen game (null if none). */
  state(): Record<string, unknown> | null;
  /** List available table ids. */
  tables(): string[];
  version: string;
}

declare global {
  interface Window {
    __pinball?: PinballApi;
  }
}

export interface ApiHooks {
  restart: (seed: number, cfg: TableConfig) => void;
  getState: () => Record<string, unknown> | null;
  getCurrentTableId: () => string;
}

export function installApi(hooks: ApiHooks): PinballApi {
  const api: PinballApi = {
    version: '1.0.0',

    newGame(seed: number, table?: string): NewGameResult {
      const cfg = getTable(table ?? hooks.getCurrentTableId());
      const s = (seed >>> 0) || 1;
      hooks.restart(s, cfg);
      return { score: 0, balls: cfg.balls, seed: s, table: cfg.name, seedOk: true };
    },

    play(seed: number, balls: number, table?: string, maxSeconds = 900): PlayResult {
      const cfg = getTable(table ?? hooks.getCurrentTableId());
      const n = Math.max(1, Math.min(9, Math.floor(balls) || 3));
      const game = new PinballGame(cfg, {
        seed: (seed >>> 0) || 1,
        autoPlay: true,
        balls: n,
        emitEvents: false,
      });
      const maxSteps = Math.ceil(maxSeconds / FIXED_DT);
      let steps = 0;
      while (steps < maxSteps && !game.gameOver) {
        game.step(FIXED_DT);
        game.drainEvents();
        steps++;
      }
      const s = game.snapshot();
      return { score: s.score, drained: s.drained, escaped: s.escaped, seconds: s.seconds };
    },

    state() {
      return hooks.getState();
    },

    tables() {
      return TABLES.map((t) => t.id);
    },
  };
  window.__pinball = api;
  return api;
}