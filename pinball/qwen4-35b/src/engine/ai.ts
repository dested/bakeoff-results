import { PinballGame, Flipper } from './game';
import { Vec } from './vec';

/**
 * Deterministic auto-player. Decides when to fire each flipper from the ball's
 * predicted trajectory. A small seeded "whiff" chance keeps it human so balls
 * eventually drain and games end. Everything is driven by the simulation step,
 * so the same seed always plays the same way.
 */
export class AutoPlayer {
  private game: PinballGame;

  private pressL = 0;
  private pressR = 0;
  private coolL = 0;
  private coolR = 0;

  holdDuration = 0.085;
  releaseCooldown = 0.12;
  triggerRadius = 104;
  closeRadius = 52;
  leadTime = 0.05;
  /** chance to deliberately whiff a flip (lets balls drain) */
  missChance = 0.16;
  whiffCooldown = 0.34;

  constructor(game: PinballGame) {
    this.game = game;
  }

  update(flipper: Flipper, dt: number): boolean {
    const isLeft = flipper.side === 'left';
    let press = isLeft ? this.pressL : this.pressR;
    let cool = isLeft ? this.coolL : this.coolR;

    if (cool > 0) cool -= dt;

    const ball = this.game.ball;
    let shouldPress = false;

    if (ball && ball.alive && this.game.ballState === 'play') {
      const g = this.game.params.gravity;
      const t = this.leadTime;
      const px = ball.p.x + ball.v.x * t;
      const py = ball.p.y + ball.v.y * t + 0.5 * g * t * t;
      const sweet = this.sweetSpot(flipper);
      const dNow = Math.hypot(ball.p.x - sweet.x, ball.p.y - sweet.y);
      const dPred = Math.hypot(px - sweet.x, py - sweet.y);
      const movingDown = ball.v.y > -30;
      const abovePivot = ball.p.y < flipper.pivot.y + 62;

      if (movingDown && abovePivot && (dNow < this.closeRadius || dPred < this.triggerRadius)) {
        shouldPress = true;
      }

      // panic flap: ball sitting/rolling anywhere near a flipper pivot
      const dPivot = Math.hypot(ball.p.x - flipper.pivot.x, ball.p.y - flipper.pivot.y);
      if (ball.p.y > flipper.pivot.y - 170 && ball.v.y > -60 && dPivot < 250) {
        shouldPress = true;
      }
    }

    const idle = press <= 0 && cool <= 0;
    if (shouldPress && idle) {
      // human whiff: sometimes blow the flip
      if (this.game.rng.chance(this.missChance)) {
        cool = this.whiffCooldown;
      } else {
        press = this.holdDuration;
      }
    }

    if (press > 0) {
      press -= dt;
      if (press <= 0) {
        press = 0;
        cool = this.releaseCooldown;
      }
    }

    if (isLeft) {
      this.pressL = press;
      this.coolL = cool;
    } else {
      this.pressR = press;
      this.coolR = cool;
    }

    return press > 0;
  }

  private sweetSpot(flipper: Flipper): Vec {
    const f = 0.62;
    return {
      x: flipper.pivot.x + Math.cos(flipper.restAngle) * flipper.length * f,
      y: flipper.pivot.y + Math.sin(flipper.restAngle) * flipper.length * f,
    };
  }
}