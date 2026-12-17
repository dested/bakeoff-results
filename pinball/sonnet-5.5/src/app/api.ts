// window.__pinball: scripted access for testing.
import { playGame, type PlayResult } from '../engine/headless.ts';
import { compileTable } from '../engine/table.ts';
import type { TableDef } from '../engine/types.ts';
import { builtinTables } from './tables.ts';

let current: TableDef = builtinTables()[0];
let starter: ((seed: number) => void) | null = null;
let waiting: number | null = null;
let reader: (() => unknown) | null = null;

export function setApiTable(def: TableDef) {
  current = def;
}

export function bindApi(start: (seed: number) => void, state: () => unknown) {
  starter = start;
  reader = state;
  if (waiting !== null) {
    start(waiting);
    waiting = null;
  }
}

export interface PinballApi {
  /** start a game on screen (you play it) with this seed */
  newGame(seed?: number): void;
  /** play a whole game headlessly with the flippers flapping; same seed, same result */
  play(seed?: number, balls?: number): PlayResult;
  /** what the on-screen game is doing */
  state(): unknown;
  table: string;
}

const api: PinballApi = {
  newGame(seed = 1) {
    if (starter) starter(seed);
    else waiting = seed;
  },
  play(seed = 1, balls = 3) {
    return playGame(compileTable(current), seed, Math.max(1, Math.floor(balls) || 3));
  },
  state() {
    return reader?.() ?? null;
  },
  get table() {
    return current.id;
  },
};

declare global {
  interface Window {
    __pinball: PinballApi;
  }
}
window.__pinball = api;
