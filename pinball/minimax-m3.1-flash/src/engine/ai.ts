import { FIXED_DT } from './sim';
import type { Sim } from './sim';

/**
 * A deterministic auto-player.
 *
 * It plays the way a competent human does: it charges the plunger, watches the
 * ball, and flips when the ball is descending into a flipper's strike zone.
 * It is used by the attract mode, the film mode and the headless `play()` API.
 */
export class AutoPlayer {
  left = false;
  right = false;
  plunger = false;
  private holdLeft = 0;
  private holdRight = 0;
  private chargeTarget = 1;
  private rng: () => number;

  constructor(seed = 1) {
    let a = seed >>> 0;
    this.rng = () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  update(sim: Sim, dt: number = FIXED_DT) {
    const ball = sim.ball;
    const table = sim.table;

    // ---- plunger ---------------------------------------------------------
    if (sim.phase === 'ready') {
      if (this.plungerChargeTarget === undefined) {
        this.plungerChargeTarget = 0.82 + this.rng() * 0.18;
      }
      this.plunger = sim.plungerCharge < this.plungerChargeTarget;
      if (sim.plungerCharge >= this.plungerChargeTarget) {
        this.plunger = false;
      }
    } else {
      this.plunger = false;
      this.plungerChargeTarget = undefined;
    }

    // ---- flippers --------------------------------------------------------
    let wantLeft = false;
    let wantRight = false;
    if (ball && sim.phase === 'play') {
      const look = 0.055;
      const px = ball.x + ball.vx * look;
      const py = ball.y + ball.vy * look;
      const descending = ball.vy > -30;
      const fl = table.flippers.left;
      const fr = table.flippers.right;
      if (descending) {
        if (inStrike(px, py, fl.x, fl.y, fl.len, 'left')) wantLeft = true;
        if (inStrike(px, py, fr.x, fr.y, fr.len, 'right')) wantRight = true;
      }
      // If the ball is very close and rising fast, still catch it.
      if (!wantLeft && !wantRight) {
        const dl = Math.hypot(px - fl.x, py - fl.y);
        const dr = Math.hypot(px - fr.x, py - fr.y);
        if (dl < fl.len * 0.8 && py > fl.y - 55 && ball.vy > -140 && ball.vx > 0) wantLeft = true;
        if (dr < fr.len * 0.8 && py > fr.y - 55 && ball.vy > -140 && ball.vx < 0) wantRight = true;
      }
    }

    if (wantLeft) this.holdLeft = 0.13;
    if (wantRight) this.holdRight = 0.13;
    this.holdLeft = Math.max(0, this.holdLeft - dt);
    this.holdRight = Math.max(0, this.holdRight - dt);

    const left = this.holdLeft > 0;
    const right = this.holdRight > 0;
    if (left !== this.left) {
      sim.pressFlipper('left', left);
      this.left = left;
    }
    if (right !== this.right) {
      sim.pressFlipper('right', right);
      this.right = right;
    }
    if (this.plunger !== sim.plungerHeld) sim.holdPlunger(this.plunger);
  }

  private plungerChargeTarget: number | undefined;
}

function inStrike(px: number, py: number, pivotX: number, pivotY: number, len: number, side: 'left' | 'right'): boolean {
  const dx = px - pivotX;
  const dy = py - pivotY;
  if (dy < -125 || dy > 55) return false;
  if (Math.abs(dx) > len + 28) return false;
  if (side === 'left' && dx < -52) return false;
  if (side === 'right' && dx > 52) return false;
  return true;
}
