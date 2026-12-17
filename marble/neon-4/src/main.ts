import { SoundEngine } from './audio/synth';
import { MarbleBot, solveSeed } from './core/bot';
import {
  CORRIDOR_LIMIT,
  FILM_SHOWCASE_SEED,
  FIXED_DT,
  STEER_MAX_SPEED,
} from './core/constants';
import { GameEngine } from './core/engine';
import { clamp } from './core/physics';
import { normalizeSeed } from './core/rng';
import type { SolveResult } from './core/types';
import { MarbleRenderer } from './render/renderer';
import { Hud } from './ui/hud';

declare global {
  interface Window {
    __marble: {
      solve: (seed: number | string, bounces: number) => SolveResult;
      getState: () => ReturnType<GameEngine['getSnapshot']>;
      restart: (seed?: number | string) => void;
    };
  }
}

class App {
  private canvas: HTMLCanvasElement;
  private renderer: MarbleRenderer;
  private sound: SoundEngine;
  private hud: Hud;

  private engine!: GameEngine;
  private filmBot: MarbleBot | null = null;

  private readonly filmMode: boolean;
  private readonly explicitSeed: string | null;

  // Input state (shared physical limits enforced inside engine!)
  private inputMode: 'idle' | 'mouse' | 'touch' | 'keys' = 'idle';
  private targetX = 0;
  private activeTouchId: number | null = null;
  private touchAnchorClientX = 0;
  private touchAnchorTargetX = 0;
  private keyLeft = false;
  private keyRight = false;

  private accumulator = 0;
  private lastFrameMs = 0;
  private startupSoundFired = false;

  constructor() {
    const params = new URLSearchParams(window.location.search);
    this.filmMode = params.get('film') === '1' || params.get('film') === 'true';
    this.explicitSeed = params.get('seed');

    this.canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
    this.renderer = new MarbleRenderer(this.canvas);
    this.sound = new SoundEngine();

    this.hud = new Hud(
      this.filmMode,
      () => this.restartRun(),
      () => this.sound.toggleMute(),
    );

    if (this.filmMode) {
      this.filmBot = new MarbleBot('film');
    }

    this.startRun(this.pickInitialSeed());
    this.bindInputs();
    this.exposeGlobalApi();

    // Eagerly unlock Web Audio (succeeds immediately in ?film=1 & permitted browsers; re-tried on user gestures!)
    this.sound.unlock();
    this.hud.updateAudioIcon(this.sound.isMuted, this.sound.isRunning);

    this.lastFrameMs = performance.now();
    requestAnimationFrame((now) => this.loop(now));
  }

  private pickInitialSeed(): number {
    if (this.explicitSeed !== null && this.explicitSeed.trim() !== '') {
      return normalizeSeed(this.explicitSeed);
    }
    if (this.filmMode) {
      return FILM_SHOWCASE_SEED;
    }
    // Fresh randomized seed for normal play
    return (Math.floor(Math.random() * 0x7fffffff) + 1) >>> 0;
  }

  private startRun(seed: number | string): void {
    this.engine = new GameEngine(seed, false);
    this.filmBot?.reset();
    this.renderer.resetCamera(this.engine.biomeIndex);
    this.accumulator = 0;
    this.targetX = 0;
    this.startupSoundFired = false;

    if (this.inputMode === 'touch') {
      this.touchAnchorTargetX = 0;
    }
    this.hud.updateLive(0, 0, false);
  }

  private restartRun(overrideSeed?: number | string): void {
    this.sound.unlock();
    let nextSeed: number | string;
    if (overrideSeed !== undefined) {
      nextSeed = overrideSeed;
    } else if (this.explicitSeed !== null && this.explicitSeed.trim() !== '') {
      // Explicit ?seed=<n>: replay that exact world so player can master it
      nextSeed = this.explicitSeed;
    } else if (this.filmMode) {
      nextSeed = FILM_SHOWCASE_SEED;
    } else {
      nextSeed = (Math.floor(Math.random() * 0x7fffffff) + 1) >>> 0;
    }
    this.startRun(nextSeed);
  }

  private bindInputs(): void {
    if (this.filmMode) {
      // Film mode plays completely autonomously without accidental interference
      return;
    }

    const unlockAudio = () => {
      this.sound.unlock();
      this.hud.updateAudioIcon(this.sound.isMuted, this.sound.isRunning);
    };

    // Desktop Mouse: effortless zero-click direct corridor tracking
    window.addEventListener('pointermove', (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        if (this.activeTouchId === e.pointerId) {
          const dxPx = e.clientX - this.touchAnchorClientX;
          const spanPx = Math.max(160, window.innerWidth * 0.44);
          const worldSpan = 13.6; // full left-to-right playable reach
          this.targetX = clamp(
            this.touchAnchorTargetX + (dxPx / spanPx) * worldSpan,
            -CORRIDOR_LIMIT + 0.6,
            CORRIDOR_LIMIT - 0.6,
          );
          this.inputMode = 'touch';
          this.hud.hideSteerCue();
        }
        return;
      }

      // Mouse / pen: map comfortable center 64% of screen width cleanly to [-7.2, +7.2]
      const w = Math.max(1, window.innerWidth);
      const norm = (e.clientX / w - 0.5) / 0.32;
      this.targetX = clamp(norm * 7.2, -CORRIDOR_LIMIT + 0.6, CORRIDOR_LIMIT - 0.6);
      this.inputMode = 'mouse';
      this.hud.hideSteerCue();
    });

    this.canvas.addEventListener('pointerdown', (e: PointerEvent) => {
      unlockAudio();
      // Instant tap-to-restart if already dead or past initial fall glance!
      if (
        this.engine.status === 'dead' ||
        (this.engine.status === 'falling' && this.engine.elapsedSec - this.engine.deathTime > 0.25)
      ) {
        this.restartRun();
        return;
      }

      if (e.pointerType === 'touch') {
        this.activeTouchId = e.pointerId;
        this.touchAnchorClientX = e.clientX;
        this.touchAnchorTargetX = this.engine.marble.x;
        this.targetX = this.engine.marble.x;
        this.inputMode = 'touch';
        this.hud.hideSteerCue();
        try {
          this.canvas.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      } else {
        const w = Math.max(1, window.innerWidth);
        const norm = (e.clientX / w - 0.5) / 0.32;
        this.targetX = clamp(norm * 7.2, -CORRIDOR_LIMIT + 0.6, CORRIDOR_LIMIT - 0.6);
        this.inputMode = 'mouse';
        this.hud.hideSteerCue();
      }
    });

    const releaseTouch = (e: PointerEvent) => {
      if (e.pointerType === 'touch' && this.activeTouchId === e.pointerId) {
        this.activeTouchId = null;
        // Hold current marble lateral spot smoothly when thumb lifts
        this.targetX = this.engine.marble.x;
      }
    };
    window.addEventListener('pointerup', releaseTouch);
    window.addEventListener('pointercancel', releaseTouch);

    // Keyboard fallback (ArrowLeft/Right, A/D, and instant Space/Enter/R restart!)
    window.addEventListener('keydown', (e: KeyboardEvent) => {
      unlockAudio();
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        this.keyLeft = true;
        this.inputMode = 'keys';
        this.hud.hideSteerCue();
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        this.keyRight = true;
        this.inputMode = 'keys';
        this.hud.hideSteerCue();
      } else if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyR') {
        if (this.engine.status !== 'playing') {
          e.preventDefault();
          this.restartRun();
        }
      } else if (e.code === 'KeyM') {
        const muted = this.sound.toggleMute();
        this.hud.updateAudioIcon(muted, this.sound.isRunning);
      }
    });

    window.addEventListener('keyup', (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.keyLeft = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') this.keyRight = false;
    });
  }

  private computeHumanDesiredVx(): number {
    if (this.inputMode === 'idle') {
      // Gentle self-centering along opening runway before the player's first gesture
      return clamp((0 - this.engine.marble.x) * 8.0, -STEER_MAX_SPEED, STEER_MAX_SPEED);
    }
    if (this.inputMode === 'keys') {
      const dir = (this.keyRight ? 1 : 0) - (this.keyLeft ? 1 : 0);
      return dir * STEER_MAX_SPEED;
    }
    // Crisp proportional velocity tracking toward targetX (strictly bounded by shared STEER_MAX_SPEED & STEER_MAX_ACCEL)
    const err = this.targetX - this.engine.marble.x;
    return clamp(err * 11.5, -STEER_MAX_SPEED, STEER_MAX_SPEED);
  }

  private loop(nowMs: number): void {
    const rawDt = (nowMs - this.lastFrameMs) / 1000;
    this.lastFrameMs = nowMs;
    const dt = clamp(rawDt, 0, 0.08);

    // Keep attempting audio unlock cleanly during film mode
    if (this.filmMode && !this.sound.isRunning) {
      this.sound.unlock();
    }

    // Fire opening beat-0 tactile launch chime once audio is running
    if (!this.startupSoundFired && this.sound.isRunning && this.engine.bounces === 0) {
      this.startupSoundFired = true;
      this.sound.handleEvents([
        {
          type: 'bounce',
          x: 0,
          y: 0,
          s: 0,
          beat: 0,
          biomeIndex: this.engine.biomeIndex,
          streak: 0,
          scoreDelta: 0,
          tileKind: 'solid',
          intensity: 0.3,
        },
      ]);
    }

    this.accumulator += dt;
    while (this.accumulator >= FIXED_DT) {
      const desiredVx = this.filmMode && this.filmBot
        ? this.filmBot.computeDesiredVx(this.engine)
        : this.computeHumanDesiredVx();

      this.engine.stepFixed(desiredVx);
      const events = this.engine.drainEvents();
      if (events.length > 0) {
        this.sound.handleEvents(events);
        this.renderer.handleEvents(events);
      }

      // Safety net for ?film=1: if a seed ever somehow died, seamlessly restart immediately
      if (this.filmMode && this.engine.status === 'dead') {
        this.restartRun();
      }

      this.accumulator -= FIXED_DT;
    }

    this.renderer.render(this.engine, dt);
    this.hud.updateLive(this.engine.score, this.engine.streak, this.engine.status === 'dead');

    requestAnimationFrame((t) => this.loop(t));
  }

  private exposeGlobalApi(): void {
    window.__marble = {
      solve: (seed: number | string, bounces: number): SolveResult => solveSeed(seed, bounces),
      getState: () => this.engine.getSnapshot(),
      restart: (seed?: number | string) => this.restartRun(seed),
    };
  }
}

// Expose solver immediately at module evaluation so headless harnesses work even without WebGL!
window.__marble = {
  solve: (seed: number | string, bounces: number): SolveResult => solveSeed(seed, bounces),
  getState: () => {
    throw new Error('App not initialized yet');
  },
  restart: () => {},
};

window.addEventListener('DOMContentLoaded', () => {
  new App();
});
