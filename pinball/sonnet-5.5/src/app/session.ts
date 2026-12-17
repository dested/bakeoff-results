// One running game on screen: fixed-step simulation, renderer, sound and either a human or
// the autoplayer at the buttons.
import { applyInput, type BotInput } from '../engine/bot.ts';
import { Game } from '../engine/game.ts';
import { TICK } from '../engine/physics.ts';
import type { Compiled } from '../engine/table.ts';
import { PinballAudio } from '../audio/audio.ts';
import { TableRenderer, type Quality } from '../render/renderer.ts';
import type { CameraMode } from '../render/camera.ts';
import type { FromWorker, ToWorker } from './bot.worker.ts';

export type Driver = 'human' | 'auto' | 'idle';

export interface Hud {
  score: number;
  ball: number;
  balls: number;
  phase: string;
  multiplier: number;
  multiball: boolean;
  driver: Driver;
  goals: { label: string; value: number; target: number }[];
  mode: string | null;
  modeLeft: number;
  onPlunger: boolean;
  tilted: boolean;
  fps: number;
  escaped: number;
  charge: number; // plunger pull, -1 when not held
}

export class Session {
  table: Compiled;
  game: Game;
  renderer: TableRenderer;
  audio: PinballAudio;
  driver: Driver = 'idle';
  paused = false;
  onHud: ((h: Hud) => void) | null = null;
  onOver: ((score: number) => void) | null = null;
  private worker: Worker | null = null;
  private queue: BotInput[] = [];
  private safe = 0;
  private run = 0;
  private raf = 0;
  private last = 0;
  private acc = 0;
  private hudT = 0;
  private fps = 60;
  private charge = -1;
  private heat = 0;
  private reported = false;
  private startDelay = 0;
  private canvas: HTMLCanvasElement;
  private observer: ResizeObserver;
  private disposed = false;
  ready: Promise<void>;

  /** testing aid: with `manual` set nothing runs until step() is called, so a film can be captured frame by frame */
  manual = false;
  log: { t: number; fx?: unknown; frame?: unknown }[] = [];
  private clock = 0;

  constructor(canvas: HTMLCanvasElement, table: Compiled, quality: Quality, audio: PinballAudio, manual = false) {
    this.manual = manual;
    this.canvas = canvas;
    this.table = table;
    this.audio = audio;
    this.audio.setTheme(table.def.theme.music ?? 'abyss');
    this.game = new Game(table, 1);
    this.game.fx.length = 0;
    this.renderer = new TableRenderer(canvas, table, quality);
    this.renderer.attract = true;
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas);
    this.resize();
    this.last = performance.now();
    this.ready = this.renderer.warmUp().then(() => {
      if (this.disposed) return;
      this.last = performance.now();
      if (!this.manual) this.raf = requestAnimationFrame(this.loop);
    });
  }

  private resize() {
    this.renderer.resize(this.canvas.clientWidth || 1, this.canvas.clientHeight || 1);
  }

  /** begin a fresh game; `delay` holds the simulation while the intro plays */
  start(seed: number, driver: 'human' | 'auto', balls?: number, delay = 0) {
    this.game = new Game(this.table, seed, { balls });
    this.driver = driver;
    this.queue = [];
    this.safe = 0;
    this.acc = 0;
    this.charge = -1;
    this.reported = false;
    this.paused = false;
    this.startDelay = delay;
    this.renderer.attract = delay > 0;
    this.renderer.pull = 0;
    this.run++;
    if (driver === 'auto') {
      if (!this.worker) {
        this.worker = new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' });
        this.worker.onmessage = (e: MessageEvent<FromWorker>) => {
          if (e.data.run !== this.run) return;
          this.queue.push(...e.data.inputs);
          this.safe = e.data.upTo;
        };
      }
      this.worker.postMessage({ t: 'start', def: this.table.def, seed, balls, run: this.run } satisfies ToWorker);
    }
  }

  stop() {
    this.driver = 'idle';
    this.renderer.attract = true;
    this.game = new Game(this.table, 1);
    this.game.fx.length = 0;
    this.run++;
  }

  flip(button: 'left' | 'right', on: boolean) {
    // letting go always works, even while paused
    if (this.driver === 'human' && (!on || !this.paused)) this.game.setFlipper(button, on);
  }

  plunger(down: boolean) {
    if (this.driver !== 'human') return;
    if (this.paused) {
      if (!down) this.charge = -1;
      return;
    }
    if (down) {
      if (this.charge < 0 && this.game.ballOnPlunger) this.charge = 0;
    } else if (this.charge >= 0) {
      this.game.launch(this.charge);
      this.charge = -1;
    }
  }

  nudge(dx: number, dy: number) {
    if (this.driver !== 'human' || this.paused) return;
    this.game.nudge(dx, dy);
    this.renderer.rig.shake = 1;
  }

  setCamera(mode: CameraMode) {
    this.renderer.rig.mode = mode;
  }

  private loop = (now: number) => {
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.advance(dt);
  };

  /** one frame of exactly `dt` seconds, waiting for the autoplayer if it has to */
  async step(dt: number, draw = true) {
    const need = this.game.world.ticks + Math.ceil(dt / TICK) + 50;
    while (this.driver === 'auto' && this.safe < need) {
      this.worker?.postMessage({ t: 'at', tick: this.game.world.ticks } satisfies ToWorker);
      await new Promise((r) => setTimeout(r, 15));
    }
    this.advance(dt, draw);
  }

  private advance(dt: number, draw = true) {
    this.fps += (1 / Math.max(dt, 0.001) - this.fps) * 0.05;
    this.clock += dt;
    const g = this.game;
    if (this.startDelay > 0) {
      this.startDelay -= dt;
      if (this.startDelay <= 0) this.renderer.attract = false;
    } else if (!this.paused && this.driver !== 'idle') {
      if (this.charge >= 0) this.charge = Math.min(1, this.charge + dt / 1.1);
      this.acc += dt;
      let n = Math.floor(this.acc / TICK);
      this.acc -= n * TICK;
      while (n-- > 0) {
        if (this.driver === 'auto') {
          if (g.world.ticks >= this.safe) break; // wait for the autoplayer
          while (this.queue.length && this.queue[0].at <= g.world.ticks) applyInput(g, this.queue.shift()!);
        }
        g.step();
      }
      if (this.driver === 'auto') this.worker?.postMessage({ t: 'at', tick: g.world.ticks } satisfies ToWorker);
    }
    this.renderer.pull = this.charge >= 0 ? this.charge : 0;
    this.renderer.rig.idle = this.driver === 'idle';

    for (const f of g.fx) {
      this.renderer.handle(f);
      this.audio.handle(f);
      if (this.manual) this.log.push({ t: this.clock, fx: structuredClone(f) });
      if (f.t === 'ev' && (f.e.k === 'bumper' || f.e.k === 'target' || f.e.k === 'drop' || f.e.k === 'sling')) this.heat = Math.min(1, this.heat + 0.12);
      if (f.t === 'msg' && f.big) this.heat = 1;
    }
    g.fx.length = 0;
    this.heat = Math.max(0, this.heat - dt * 0.09);
    const mode = Object.keys(g.modes)[0] ?? null;
    const heard = {
      balls: this.driver === 'idle' || this.paused ? [] : g.world.balls,
      width: this.table.w,
      height: this.table.h,
      multiball: g.multiball,
      mode,
      phase: g.phase,
      // the opening sweep gets the fuller arrangement, the menu a quiet bed
      intensity: this.driver === 'idle' ? 0.1 : g.multiball ? 1 : Math.min(1, (this.startDelay > 0 ? 0.6 : 0.4) + this.heat * 0.6),
    };
    this.audio.update(heard);
    if (this.manual) this.log.push({ t: this.clock, frame: structuredClone(heard) });
    this.renderer.frame(g, dt, draw);

    if (g.phase === 'over' && !this.reported && this.driver !== 'idle') {
      this.reported = true;
      this.onOver?.(g.score);
    }
    if ((this.hudT -= dt) <= 0 || this.manual) {
      this.hudT = 0.08;
      this.onHud?.({
        score: g.score,
        ball: g.ballNo,
        balls: g.ballsPerGame,
        phase: g.phase,
        multiplier: g.multiplier,
        multiball: g.multiball,
        driver: this.driver,
        goals: (this.table.def.game?.goals ?? []).map((q) => ({
          label: q.label,
          target: q.target,
          value: Math.min(q.target, q.var === 'locks' ? g.locked : (g.vars[q.var] ?? 0)),
        })),
        mode,
        modeLeft: mode ? g.modes[mode] : 0,
        onPlunger: g.ballOnPlunger,
        tilted: g.tilted,
        fps: Math.round(this.fps),
        escaped: g.world.escaped,
        charge: this.charge,
      });
    }
  };

  /** testing aid: run the simulation forward to a time without drawing every frame */
  async skipTo(seconds: number) {
    this.startDelay = 0;
    this.renderer.attract = false;
    const g = this.game;
    const target = Math.round(seconds / TICK);
    this.paused = true;
    while (g.world.ticks < target && g.phase !== 'over') {
      if (this.driver === 'auto') {
        if (g.world.ticks >= this.safe) {
          this.worker?.postMessage({ t: 'at', tick: g.world.ticks } satisfies ToWorker);
          await new Promise((r) => setTimeout(r, 20));
          continue;
        }
        while (this.queue.length && this.queue[0].at <= g.world.ticks) applyInput(g, this.queue.shift()!);
      }
      g.step();
      // only the newest effects are worth showing
      if (target - g.world.ticks > 400) g.fx = g.fx.filter((f) => f.t === 'msg' || f.t === 'show');
      if (g.fx.length > 200) g.fx.splice(0, g.fx.length - 200);
    }
    this.paused = false;
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.observer.disconnect();
    this.worker?.terminate();
    this.renderer.dispose();
  }
}
