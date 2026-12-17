import { audio } from './audio/audio';
import { getTable, allTables, BUILTIN_TABLES } from './engine/catalog';
import { DT, Sim, playGame } from './engine/sim';
import type { Controller, SimEvent, TableCfg } from './engine/types';
import { Renderer } from './render/renderer';

export interface HostOptions {
  film?: boolean;
  controller?: Controller;
  seed?: number | string;
  balls?: number;
  tableId?: string;
  onStats?: (s: Sim) => void;
  onTableChange?: (cfg: TableCfg) => void;
}

export class GameHost {
  canvas: HTMLCanvasElement;
  renderer: Renderer;
  cfg: TableCfg;
  sim: Sim;
  film: boolean;
  controller: Controller;
  seed: number | string;
  balls: number;
  running = false;
  private raf = 0;
  private last = 0;
  private acc = 0;
  private overAt = 0;
  private filmGames = 0;
  onStats?: (s: Sim) => void;
  onTableChange?: (cfg: TableCfg) => void;

  constructor(canvas: HTMLCanvasElement, opts: HostOptions = {}) {
    this.canvas = canvas;
    this.renderer = new Renderer(canvas);
    this.film = !!opts.film;
    this.controller = opts.controller ?? (this.film ? 'ai' : 'human');
    this.seed = opts.seed ?? (this.film ? 2024 : Math.floor(Math.random() * 1e9));
    this.balls = opts.balls ?? 3;
    this.cfg = getTable(opts.tableId ?? null);
    this.onStats = opts.onStats;
    this.onTableChange = opts.onTableChange;
    this.sim = new Sim(this.cfg, this.seed, this.balls, this.controller);
    const ro = new ResizeObserver(() => this.resize());
    ro.observe(canvas.parentElement || canvas);
    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  resize() {
    const p = this.canvas.parentElement;
    const w = p ? p.clientWidth : window.innerWidth;
    const h = p ? p.clientHeight : window.innerHeight;
    this.renderer.resize(w, h, window.devicePixelRatio || 1);
  }

  setTable(cfg: TableCfg, seed?: number | string, controller?: Controller) {
    this.cfg = cfg;
    if (seed !== undefined) this.seed = seed;
    if (controller) this.controller = controller;
    this.newGame(this.seed, this.balls, this.controller);
  }

  newGame(seed: number | string, balls = this.balls, controller: Controller = this.controller) {
    this.seed = seed;
    this.balls = balls;
    this.controller = controller;
    this.sim = new Sim(this.cfg, seed, balls, controller);
    this.acc = 0;
    this.overAt = 0;
    this.renderer.particles.length = 0;
    this.renderer.floaters.length = 0;
    this.renderer.rings.length = 0;
    return this.sim;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    audio.start();
    const loop = (ts: number) => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(loop);
      const frame = Math.min(0.13, Math.max(0, (ts - this.last) / 1000));
      this.last = ts;
      this.acc += frame;
      let steps = 0;
      while (this.acc >= DT && steps < 120) { this.sim.step(DT); this.acc -= DT; steps++; }
      if (steps >= 120) this.acc = 0;
      const evs = this.sim.takeEvents();
      if (evs.length) this.handleEvents(evs);
      this.renderer.update(frame);
      this.renderer.draw(this.sim);
      this.onStats?.(this.sim);
      if (this.sim.over) {
        if (!this.overAt) this.overAt = ts;
        if (this.film && ts - this.overAt > 1400) {
          this.filmGames++;
          const tables = allTables();
          const next = tables[this.filmGames % Math.min(3, tables.length)];
          this.cfg = next;
          this.newGame(2024 + this.filmGames * 7919, 3, 'ai');
          this.overAt = 0;
          this.onTableChange?.(next);
        }
      }
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() { this.running = false; cancelAnimationFrame(this.raf); }

  private handleEvents(evs: SimEvent[]) {
    this.renderer.consume(evs, this.cfg);
    const counts = new Map<string, number>();
    for (const e of evs) counts.set(e.kind, (counts.get(e.kind) || 0) + 1);
    let played = 0;
    for (const [kind, n] of counts) {
      if (kind === 'score') continue;
      const times = Math.min(n, kind === 'hit' ? 2 : 3);
      for (let i = 0; i < times && played < 9; i++) { audio.play(kind, 0.6); played++; }
    }
  }
}

export interface PlayResult { score: number; drained: number; escaped: number; seconds: number }

export interface PinballAPI {
  newGame(seed?: number | string): Sim;
  play(seed?: number | string, balls?: number, tableId?: string): PlayResult;
  tables(): string[];
  setTable(id: string): void;
  audioState(): string;
  host: GameHost | null;
  readonly game: Sim | null;
  DT: number;
  builtin: TableCfg[];
}

export function installPinball(host: GameHost | null): PinballAPI {
  let fallback: Sim | null = null;
  const api = {
    host,
    DT,
    builtin: BUILTIN_TABLES,
    newGame(seed = 1) {
      if (!host) {
        fallback = new Sim(BUILTIN_TABLES[0], seed, 3, 'flap');
        return fallback;
      }
      return host.newGame(seed, host.balls, 'flap');
    },
    play(seed = 1, balls = 3, tableId?: string) {
      const cfg = tableId ? getTable(tableId) : (host ? host.cfg : BUILTIN_TABLES[0]);
      return playGame(cfg, seed, balls, 'flap', 900);
    },
    tables() { return allTables().map(t => t.id); },
    setTable(id: string) { if (host) host.setTable(getTable(id)); },
    audioState() { return audio.ctx ? audio.ctx.state : 'none'; },
  } as PinballAPI;
  Object.defineProperty(api, 'game', { enumerable: true, get: () => host ? host.sim : fallback });
  (window as unknown as { __pinball: PinballAPI }).__pinball = api;
  return api;
}
