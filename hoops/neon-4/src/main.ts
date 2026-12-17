import '@fontsource/bungee/400.css';
import '@fontsource/russo-one/400.css';
import '@fontsource/chakra-petch/600.css';
import '@fontsource/chakra-petch/700.css';
import './ui/styles.css';

import { SoundEngine } from './audio/soundEngine';
import { FIXED_DT } from './core/constants';
import { MatchEngine, simulateMatch } from './core/engine';
import { hashSeed, PRNG } from './core/prng';
import type { MatchConfig, SimResult } from './core/types';
import { InputManager } from './input/inputManager';
import { GameRenderer } from './render/renderer';
import { HudController } from './ui/hud';
import { MenuController } from './ui/menus';

declare global {
  interface Window {
    __hoops: {
      readonly quarter: number;
      readonly clock: number;
      readonly score: [number, number];
      readonly phase: string;
      readonly done: boolean;
      readonly shotClock: number;
      readonly totalDunks: number;
      sim: (seed: number | string) => SimResult;
    };
  }
}

// Curated showcase seed (real deterministic engine seed verified for an action-packed 60s ?film=1:
// 7.1s Alley-Oop + Replay, 15.7s Swish, 20.8s 360 Windmill Poster, 29.3s Heating Up 3PT,
// 38.1s ON FIRE Flaming Basketball, 44.1s Between-the-Legs Poster Dunk + Replay!)
const FILM_SEED = 3567;
const FILM_TEAMS: [string, string] = ['volts', 'phantoms'];

class RimshockApp {
  private engine: MatchEngine;
  private renderer: GameRenderer;
  private sound: SoundEngine;
  private input: InputManager;
  private hud: HudController;
  private menu: MenuController;

  private lastConfig: MatchConfig;
  private isAttractMenu = false;
  private isPaused = false;
  private isFilmMode = false;
  private isDemoMode = false;
  private accum = 0;
  private lastFrameTime = performance.now();

  constructor() {
    const params = new URLSearchParams(window.location.search);
    const filmParam = params.get('film');
    const demoParam = params.get('demo');

    this.isFilmMode = filmParam === '1' || filmParam === 'true';
    this.isDemoMode = demoParam !== null && demoParam !== '';

    this.sound = new SoundEngine();
    this.input = new InputManager(() => this.sound.unlock());

    // Instant Escape/P pause response even before next RAF tick
    window.addEventListener('keydown', (e) => {
      if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) {
        if (!this.isAttractMenu && !this.isFilmMode) {
          if (this.menu.getScreen() === 'pause' || this.menu.getScreen() === 'none') {
            this.input.consumePause();
            this.togglePause();
          }
        }
      }
    });

    // Build initial match configuration
    if (this.isFilmMode) {
      this.lastConfig = {
        seed: FILM_SEED,
        mode: 'film',
        difficulty: 'allstar',
        teamKeys: FILM_TEAMS,
        duos: [
          [0, 1], // Spark Cole & Titan Thorne
          [0, 1], // Mirage Fontaine & Glitch Takahashi
        ],
        enableReplays: true,
        autoAdvanceBreaks: true,
      };
      this.isAttractMenu = false;
    } else if (this.isDemoMode) {
      const numSeed = hashSeed(demoParam!);
      const rng = new PRNG(numSeed ^ 0x51a7b3);
      const keys = ['volts', 'flares', 'jackals', 'phantoms'];
      const t0 = rng.int(0, 3);
      let t1 = rng.int(0, 2);
      if (t1 >= t0) t1++;
      this.lastConfig = {
        seed: demoParam!,
        mode: 'demo',
        difficulty: 'allstar',
        teamKeys: [keys[t0], keys[t1]],
        enableReplays: true,
        autoAdvanceBreaks: true,
      };
      this.isAttractMenu = false;
    } else {
      // Live animated 3D arena demo playing cleanly behind the Title Menu!
      this.lastConfig = {
        seed: 1996,
        mode: 'demo',
        difficulty: 'allstar',
        teamKeys: ['volts', 'flares'],
        enableReplays: false,
        autoAdvanceBreaks: true,
      };
      this.isAttractMenu = true;
    }

    this.engine = new MatchEngine(this.lastConfig);

    // Optional QA jump-to-timestamp for deterministic frame inspection (never active in normal URLs)
    const seekSec = parseFloat(params.get('seek') || '0');
    if (seekSec > 0 && Number.isFinite(seekSec) && (this.isFilmMode || this.isDemoMode)) {
      const steps = Math.min(60000, Math.floor(seekSec / FIXED_DT));
      for (let i = 0; i < steps; i++) {
        this.engine.step(FIXED_DT);
      }
    }

    const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
    this.renderer = new GameRenderer(canvas, this.engine.state);

    const hudRoot = document.getElementById('hud-root') as HTMLElement;
    this.hud = new HudController(hudRoot, {
      onToggleMute: () => {
        this.sound.unlock();
        return this.sound.toggleMute();
      },
      onPause: () => this.togglePause(),
    });

    const menuRoot = document.getElementById('menu-root') as HTMLElement;
    this.menu = new MenuController(menuRoot, {
      onStartMatch: (cfg) => this.startMatch(cfg),
      onResume: () => this.togglePause(false),
      onContinueBreak: () => {
        this.menu.hide();
        this.engine.advanceFromBreak();
      },
      onRematch: () => {
        this.startMatch({
          ...this.lastConfig,
          seed: Math.floor(Math.random() * 1e9) + 1,
        });
      },
      onReturnToMenu: () => this.returnToMenu(),
      onToggleMute: () => {
        const m = this.sound.toggleMute();
        this.hud.setMutedVisual(m);
        return m;
      },
      onClickSound: (confirm) => {
        this.sound.unlock();
        this.sound.playUIClick(confirm);
      },
      getGamepadCount: () => this.input.getConnectedGamepadCount(),
    });

    // Expose required window.__hoops API immediately!
    const self = this;
    window.__hoops = {
      get quarter() {
        return self.engine.state.quarter;
      },
      get clock() {
        return Math.round(self.engine.state.clock * 10) / 10;
      },
      get score(): [number, number] {
        return [self.engine.state.score[0], self.engine.state.score[1]];
      },
      get phase() {
        return self.isAttractMenu ? 'menu' : self.engine.state.phase;
      },
      get done() {
        return self.isAttractMenu ? false : self.engine.state.done;
      },
      get shotClock() {
        return Math.round(self.engine.state.shotClock * 10) / 10;
      },
      get totalDunks() {
        return self.engine.state.totalDunks;
      },
      sim(seed: number | string): SimResult {
        return simulateMatch(seed);
      },
    };

    if (this.isAttractMenu) {
      this.hud.setVisible(false);
      this.menu.showTitle();
    } else {
      this.hud.setVisible(true, this.isFilmMode || this.isDemoMode);
      this.menu.hide();
      // Unlock Web Audio immediately for unattended ?film=1 / ?demo= playback!
      this.sound.unlock();
    }

    requestAnimationFrame((now) => this.loop(now));
  }

  private startMatch(cfg: MatchConfig): void {
    this.lastConfig = cfg;
    this.isAttractMenu = false;
    this.isPaused = false;
    this.engine = new MatchEngine(cfg);
    this.renderer.syncRoster(this.engine.state);
    this.menu.hide();
    this.hud.setVisible(true, cfg.mode === 'film');
    this.sound.unlock();
  }

  private returnToMenu(): void {
    this.isAttractMenu = true;
    this.isPaused = false;
    this.engine = new MatchEngine({
      seed: Math.floor(Math.random() * 1e6) + 1,
      mode: 'demo',
      difficulty: 'allstar',
      teamKeys: this.menu.selectedTeams,
      enableReplays: false,
      autoAdvanceBreaks: true,
    });
    this.hud.setVisible(false);
    this.menu.showTitle();
  }

  private togglePause(force?: boolean): void {
    if (this.isAttractMenu || this.isFilmMode || this.engine.state.done) return;
    this.isPaused = force !== undefined ? force : !this.isPaused;
    if (this.isPaused) {
      this.menu.showPause(this.sound.isMuted());
    } else {
      this.menu.hide();
    }
  }

  private loop(now: number): void {
    requestAnimationFrame((t) => this.loop(t));

    const frameDt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;

    // Handle hotkeys (Pause / Mute)
    if (this.input.consumeMute()) {
      this.sound.unlock();
      const m = this.sound.toggleMute();
      this.hud.setMutedVisual(m);
    }
    if (this.input.consumePause() && !this.isAttractMenu && !this.isFilmMode) {
      if (this.menu.getScreen() === 'pause' || this.menu.getScreen() === 'none') {
        this.togglePause();
      }
    }

    // Keep attempting Web Audio unlock in ?film=1 mode so sound starts seamlessly
    if (this.isFilmMode) {
      this.sound.unlock();
    }

    if (!this.isPaused) {
      this.accum += frameDt;
      while (this.accum >= FIXED_DT) {
        const inputs = this.isAttractMenu
          ? undefined
          : this.input.sample(this.engine.state.mode);
        this.engine.step(FIXED_DT, inputs);
        this.accum -= FIXED_DT;

        // Forward per-step simulation events to 3D VFX & Procedural Audio!
        const evs = this.engine.state.events;
        if (evs.length > 0) {
          this.renderer.handleEvents(evs, this.engine.state);
          if (!this.isAttractMenu) {
            this.sound.handleEvents(evs);
          }
        }

        // Loop attract background game seamlessly if it finishes while sitting on menu
        if (this.isAttractMenu && this.engine.state.done) {
          this.engine = new MatchEngine({
            seed: Math.floor(Math.random() * 1e6) + 1,
            mode: 'demo',
            difficulty: 'allstar',
            teamKeys: ['volts', 'flares'],
            enableReplays: false,
            autoAdvanceBreaks: true,
          });
        }
      }
    }

    // Manage Quarter Break & Final Screen overlays
    const s = this.engine.state;
    if (!this.isAttractMenu && !this.isPaused) {
      if (s.phase === 'final' && !this.isFilmMode) {
        this.menu.showFinalScreen(s);
      } else if (
        (s.phase === 'quarter_break' || s.phase === 'overtime_break') &&
        !this.isFilmMode &&
        !this.isDemoMode
      ) {
        this.menu.showQuarterBreak(s);
      } else if (
        (this.menu.getScreen() === 'break' && s.phase !== 'quarter_break' && s.phase !== 'overtime_break')
      ) {
        this.menu.hide();
      }
    }

    // Update continuous audio (crowd bed, shot-clock beep, 90s arcade funk groove)
    if (!this.isAttractMenu && !this.isPaused) {
      this.sound.update(s.crowdExcitement, s.shotClock, s.phase === 'live');
    }

    // Render 3D scene & sync HUD
    this.renderer.render(s, this.isPaused ? 0 : frameDt, this.isAttractMenu);
    if (!this.isAttractMenu) {
      this.hud.update(s, (x, y, z) => this.renderer.projectWorld(x, y, z));
    }
  }
}

new RimshockApp();
