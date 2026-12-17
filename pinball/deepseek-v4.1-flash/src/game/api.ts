import type { GameSnapshot } from './engine';
import type { PlayResult } from './simulate';
import type { Seed, TableConfig } from './types';

export interface NewGameResult {
  tableId: string;
  seed: string;
  balls: number;
  ball: number;
  score: number;
  phase: GameSnapshot['phase'];
}

export interface AudioState {
  context: string;
  playing: boolean;
  enabled: boolean;
}

export interface PinballAPI {
  version: string;
  ready: boolean;
  newGame(seed?: Seed): NewGameResult;
  play(seed?: Seed, balls?: number): PlayResult;
  getState(): GameSnapshot | null;
  getTable(): TableConfig;
  setTable(id: string): boolean;
  listTables(): Array<{ id: string; name: string; builtIn: boolean }>;
  getAudioState(): AudioState;
}

declare global {
  interface Window {
    __pinball: PinballAPI;
  }
}

export {};
