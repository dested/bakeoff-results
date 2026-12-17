import { create } from 'zustand';
import type { TableDef } from '../engine/types';

export interface Settings {
  master: number; sfx: number; music: number; // 0..1
  camera: 'follow' | 'full' | 'low' | 'top';
  quality: 'high' | 'medium' | 'low';
  shake: boolean;
  keys: { left: string[]; right: string[]; plunge: string[]; nudgeLeft: string[]; nudgeRight: string[]; nudgeUp: string[] }; // KeyboardEvent.code
}
export interface HighScore { name: string; score: number; seed: string; when: number }
export interface Problem { level: 'error' | 'warning'; where: string; message: string }
/** What the workshop gets back after trying a table. */
export interface TableReport {
  ok: boolean;
  problems: Problem[];
  /** Filled in when the table loads: results of simulated games with flapping flippers */
  sim?: { games: number; medianScore: number; medianBallSeconds: number; escaped: number; stuck: number; neverHit: string[] };
}

export interface AppState {
  ready: boolean;
  /** menu: title / table picker over a self-playing table. play: a person is playing. workshop: the JSON editor beside the live table. film: hands-off showreel (no menu UI at all). */
  screen: 'menu' | 'play' | 'workshop' | 'film';
  paused: boolean;
  autoplay: boolean;
  tables: TableDef[];
  currentId: string;
  /** Data URLs of small portrait playfield pictures by table id, filled in as they are painted */
  thumbs: Record<string, string>;
  hud: { score: number; ball: number; balls: number; phase: 'attract' | 'plunge' | 'live' | 'bonus' | 'over'; multiball: boolean; saving: boolean; pull: number; seed: string; lastScore: number; newHigh: boolean; tilted: boolean; fps: number };
  highScores: Record<string, HighScore[]>;
  settings: Settings;
  soundBlocked: boolean;
  /** Ids of tables that only exist in this browser (made or changed in the workshop) */
  localIds: string[];
}

export interface AppActions {
  selectTable(id: string): void;
  /** Start a game for a person. No seed = random. */
  play(seed?: string): void;
  /** Let the machine play itself on the current table */
  watch(): void;
  toMenu(): void;
  setPaused(p: boolean): void;
  openWorkshop(id?: string): void;
  /** Parse, validate and, if there are no errors, load this JSON live. Cheap enough to call on a debounce of 400 ms. */
  tryTable(json: string): TableReport;
  /** Slower check: plays ~20 games headless. */
  testTable(json: string): Promise<TableReport>;
  /** Keep the table in this browser (localStorage) */
  saveTable(json: string): TableReport;
  deleteLocal(id: string): void;
  /** Everything Claude needs to know to write or change a table, with the request and (optionally) the current JSON filled in */
  promptFor(request: string, json?: string): string;
  setSettings(s: Partial<Settings>): void;
  saveHighScore(name: string): void;
  /** Click / UI sounds */
  blip(kind: 'move' | 'ok' | 'back'): void;
  unlockAudio(): void;
}

const noop = () => {};
export const DEFAULT_SETTINGS: Settings = {
  master: 0.9, sfx: 1, music: 0.7, camera: 'follow', quality: 'high', shake: true,
  keys: { left: ['ArrowLeft', 'KeyZ', 'ShiftLeft'], right: ['ArrowRight', 'Slash', 'ShiftRight'], plunge: ['Space', 'ArrowDown', 'Enter'], nudgeLeft: ['KeyA'], nudgeRight: ['KeyD'], nudgeUp: ['ArrowUp', 'KeyW'] },
};

/** State lives here; the controller (src/app/controller.ts) replaces the actions once it boots. */
export const useApp = create<AppState & { actions: AppActions }>(() => ({
  ready: false, screen: 'menu', paused: false, autoplay: true, tables: [], currentId: '', thumbs: {},
  hud: { score: 0, ball: 1, balls: 3, phase: 'attract', multiball: false, saving: false, pull: 0, seed: '', lastScore: 0, newHigh: false, tilted: false, fps: 0 },
  highScores: {}, settings: DEFAULT_SETTINGS, soundBlocked: false, localIds: [],
  actions: {
    selectTable: noop, play: noop, watch: noop, toMenu: noop, setPaused: noop, openWorkshop: noop, tryTable: () => ({ ok: false, problems: [] }), testTable: async () => ({ ok: false, problems: [] }),
    saveTable: () => ({ ok: false, problems: [] }), deleteLocal: noop, promptFor: () => '', setSettings: noop, saveHighScore: noop, blip: noop, unlockAudio: noop,
  },
}));
