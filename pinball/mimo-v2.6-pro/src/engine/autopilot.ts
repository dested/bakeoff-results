import type { PinballGame } from './game';
import { flipperTip } from './game';

/**
 * Deterministic auto-player.  Keeps the ball alive the way an attentive
 * player would: flip as the ball drops into the flipper zone, release when
 * it is away.  Used by window.__pinball.play() and by film mode.
 */
export class AutoPilot {
  private game: PinballGame;
  private coolL = 0;
  private coolR = 0;
  private launchDelay: number;

  constructor(game: PinballGame, launchDelay = 1.15) {
    this.game = game;
    this.launchDelay = launchDelay;
  }

  update(dt: number): void {
    const g = this.game;
    if (this.coolL > 0) this.coolL -= dt;
    if (this.coolR > 0) this.coolR -= dt;

    if (g.state === 'ready') {
      g.setFlipper('left', false);
      g.setFlipper('right', false);
      if (g.readyTime > this.launchDelay) {
        const pl = g.table.plunger;
        const t = 0.62 + 0.3 * g.rng();
        g.launch(pl.minPower + (pl.maxPower - pl.minPower) * t);
      }
      return;
    }

    if (g.state !== 'playing' || !g.ball) {
      g.setFlipper('left', false);
      g.setFlipper('right', false);
      return;
    }

    const ball = g.ball;
    const flipL = g.flippers.find((f) => f.def.side === 'left');
    const flipR = g.flippers.find((f) => f.def.side === 'right');
    if (flipL) {
      const want = this.shouldFlip(flipL.def.x, flipL.def.y, flipL.def.length, true, ball.x, ball.y, ball.vx, ball.vy);
      if (want && this.coolL <= 0) {
        g.setFlipper('left', true);
        this.coolL = 0.17;
      } else if (!want && this.coolL <= 0) {
        g.setFlipper('left', false);
      }
    }
    if (flipR) {
      const want = this.shouldFlip(flipR.def.x, flipR.def.y, flipR.def.length, false, ball.x, ball.y, ball.vx, ball.vy);
      if (want && this.coolR <= 0) {
        g.setFlipper('right', true);
        this.coolR = 0.17;
      } else if (!want && this.coolR <= 0) {
        g.setFlipper('right', false);
      }
    }
  }

  private shouldFlip(
    px: number,
    py: number,
    length: number,
    isLeft: boolean,
    bx: number,
    by: number,
    vx: number,
    vy: number,
  ): boolean {
    const dx = bx - px;
    const dy = by - py;
    const reach = length + 70;
    const sideOk = isLeft ? dx > -30 && dx < reach : dx < 30 && dx > -reach;
    if (!sideOk) return false;
    if (dy < -120 || dy > 85) return false;

    // resting on the flipper: launch it
    const speed = Math.hypot(vx, vy);
    if (dy > -22 && speed < 260) return true;

    // dropping in: flip when close enough that the rising flipper will meet it
    if (vy > -350 && dy > -112 && dy < 60) {
      if (speed < 200) return true;
      return dy > -72;
    }
    // ball moving down fast near the pivot: flip to save
    if (vy > 260 && dy > -60 && dy < 40) return true;
    return false;
  }
}

/** Convenience: run a whole game headless as fast as possible. */
export function runAutoGame(
  game: PinballGame,
  balls: number,
  fixedDt: number,
): { score: number; drained: number; escaped: number; simSeconds: number } {
  const pilot = new AutoPilot(game);
  const maxSteps = Math.ceil((60 * 10 * Math.max(1, balls)) / fixedDt); // hard safety cap
  let steps = 0;
  while (!game.isOver() && steps < maxSteps) {
    pilot.update(fixedDt);
    game.step(fixedDt);
    steps++;
    void flipperTip;
  }
  return {
    score: game.score,
    drained: game.drained,
    escaped: game.escaped,
    simSeconds: game.simTime,
  };
}
