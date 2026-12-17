import type { GameEngine } from './engine';
import { BUILD_SPOTS, findSpotByCoords } from './map';
import type { Order } from './types';

interface QueuedOrder {
  order: Order;
  idx: number;
  done: boolean;
}

const S = (id: number) => BUILD_SPOTS[id];

// Showcase Grandmaster plan (Amber Hearth + Galvanic Frost-Prism hybrid)
// Deploys all 6 towers by Wave 7, showcases every transformative upgrade branch & all 6 synergy reactions!
const FILM_SHOWCASE_ORDERS: Order[] = [
  // Opening (W1): Sundew + Bramble cover mites & early scarabs
  { wave: 1, action: 'build', tower: 'sundew', x: S(3).x, y: S(3).y },
  { wave: 1, action: 'build', tower: 'bramble', x: S(4).x, y: S(4).y },
  // W2-3: Pitch Lobber AoE Resin + Mist Atomizer
  { wave: 2, action: 'upgrade', tower: 'sundew:pitch', x: S(3).x, y: S(3).y },
  { wave: 3, action: 'build', tower: 'mist', x: S(2).x, y: S(2).y },
  // W4-5: Voltaic Coil at Hairpin + Lantern Kiln between Sundew/Mist/Bramble -> Amber Ignite + Hearth Aura!
  { wave: 4, action: 'build', tower: 'voltaic', x: S(6).x, y: S(6).y },
  { wave: 5, action: 'build', tower: 'kiln', x: S(1).x, y: S(1).y },
  // W6-8: Needle on East Overlook Plinth (#5) + Resonance Spire + Second Mist BEFORE Veil-Moths!
  { wave: 6, action: 'build', tower: 'needle', x: S(5).x, y: S(5).y },
  { wave: 7, action: 'upgrade', tower: 'voltaic:spire', x: S(6).x, y: S(6).y },
  { wave: 8, action: 'build', tower: 'mist', x: S(12).x, y: S(12).y },
  { wave: 8, action: 'upgrade', tower: 'mist:frost', x: S(2).x, y: S(2).y },
  { wave: 9, action: 'upgrade', tower: 'kiln:flare', x: S(1).x, y: S(1).y },
  // W10-12: Burrow-Root vines + Prism Refractor + Amber Mire pools!
  { wave: 10, action: 'upgrade', tower: 'bramble:roots', x: S(4).x, y: S(4).y },
  { wave: 11, action: 'upgrade', tower: 'needle:prism', x: S(5).x, y: S(5).y },
  { wave: 11, action: 'upgrade', tower: 'sundew:mire', x: S(3).x, y: S(3).y },
  // W12-14: Arc Capacitor at Cloister Hearth (#14) + Hollow Syringe (Venom-Bloom!) + Sovereign Mist!
  { wave: 12, action: 'build', tower: 'voltaic', x: S(14).x, y: S(14).y },
  { wave: 13, action: 'upgrade', tower: 'voltaic:capacitor', x: S(14).x, y: S(14).y },
  { wave: 13, action: 'build', tower: 'needle', x: S(10).x, y: S(10).y },
  { wave: 14, action: 'upgrade', tower: 'needle:syringe', x: S(10).x, y: S(10).y },
  { wave: 14, action: 'upgrade', tower: 'mist:lure', x: S(12).x, y: S(12).y },
  { wave: 15, action: 'upgrade', tower: 'mist:sovereign', x: S(12).x, y: S(12).y },
  // W16-17: Greenhouse Hearth buffing Cloister + Sun-Glass Focus beam on Cloister Sun-Plinth (#15)!
  { wave: 16, action: 'build', tower: 'kiln', x: S(11).x, y: S(11).y },
  { wave: 16, action: 'upgrade', tower: 'kiln:overdrive', x: S(11).x, y: S(11).y },
  { wave: 17, action: 'build', tower: 'sundew', x: S(15).x, y: S(15).y },
  { wave: 17, action: 'upgrade', tower: 'sundew:lens', x: S(15).x, y: S(15).y },
  // W18-20: Tier-3 Apex Evolutions for the Wave 20 Bronze Herald Goliath Boss!
  { wave: 18, action: 'upgrade', tower: 'voltaic:fulminator', x: S(14).x, y: S(14).y },
  { wave: 18, action: 'upgrade', tower: 'bramble:ironwood', x: S(4).x, y: S(4).y },
  { wave: 19, action: 'upgrade', tower: 'kiln:zenith', x: S(1).x, y: S(1).y },
  { wave: 19, action: 'upgrade', tower: 'needle:plague', x: S(10).x, y: S(10).y },
  { wave: 20, action: 'upgrade', tower: 'kiln:sunforge', x: S(11).x, y: S(11).y },
  { wave: 20, action: 'upgrade', tower: 'sundew:helios', x: S(15).x, y: S(15).y },
  { wave: 20, action: 'upgrade', tower: 'mist:rime', x: S(2).x, y: S(2).y },
  { wave: 20, action: 'upgrade', tower: 'voltaic:storm', x: S(6).x, y: S(6).y },
  { wave: 21, action: 'upgrade', tower: 'needle:crown', x: S(5).x, y: S(5).y },
  { wave: 21, action: 'build', tower: 'bramble', x: S(9).x, y: S(9).y },
  { wave: 21, action: 'upgrade', tower: 'bramble:cluster', x: S(9).x, y: S(9).y },
  { wave: 22, action: 'upgrade', tower: 'bramble:canopy', x: S(9).x, y: S(9).y },
  { wave: 23, action: 'build', tower: 'voltaic', x: S(19).x, y: S(19).y },
  { wave: 23, action: 'upgrade', tower: 'voltaic:capacitor', x: S(19).x, y: S(19).y },
  { wave: 24, action: 'upgrade', tower: 'voltaic:fulminator', x: S(19).x, y: S(19).y },
  { wave: 25, action: 'build', tower: 'bramble', x: S(16).x, y: S(16).y },
  { wave: 25, action: 'upgrade', tower: 'bramble:roots', x: S(16).x, y: S(16).y },
  { wave: 26, action: 'upgrade', tower: 'bramble:ironwood', x: S(16).x, y: S(16).y },
];

export class FilmDirector {
  private queue: QueuedOrder[];
  private started = false;
  private startDelay = 0.35;
  private actionCooldown = 0;
  private selectClearTimer = 0;
  private earlyCallWait = 0;
  private elapsedReal = 0;
  private highlight: { x: number; y: number; alpha: number; color: string } | null = null;

  constructor() {
    this.queue = FILM_SHOWCASE_ORDERS
      .map((order, idx) => ({ order, idx, done: false }))
      .sort((a, b) => a.order.wave - b.order.wave || a.idx - b.idx);
  }

  public getHighlight(): { x: number; y: number; alpha: number; color: string } | null {
    return this.highlight;
  }

  public update(
    realDt: number,
    engine: GameEngine,
    callbacks: {
      setSpeed: (s: number) => void;
      selectTower: (uid: number | null) => void;
    }
  ): void {
    this.elapsedReal += realDt;

    if (this.highlight) {
      this.highlight.alpha = Math.max(0, this.highlight.alpha - realDt * 1.6);
      if (this.highlight.alpha <= 0) this.highlight = null;
    }

    if (this.selectClearTimer > 0) {
      this.selectClearTimer -= realDt;
      if (this.selectClearTimer <= 0) {
        callbacks.selectTower(null);
      }
    }

    if (engine.lost || engine.won) {
      callbacks.setSpeed(1);
      return;
    }

    // Immediate crisp opening: place Sundew & Bramble, send Wave 1!
    if (!this.started) {
      this.startDelay -= realDt;
      if (this.startDelay <= 0) {
        this.started = true;
        this.tryExecuteNextOrder(engine, 1, callbacks.selectTower);
        this.tryExecuteNextOrder(engine, 1, callbacks.selectTower);
        engine.startNextWave(false);
        callbacks.setSpeed(4);
      }
      return;
    }

    // Build / upgrade smoothly as Dew arrives
    this.actionCooldown -= realDt;
    if (this.actionCooldown <= 0) {
      const targetWave = Math.min(30, engine.wave + 1);
      const didAct = this.tryExecuteNextOrder(engine, targetWave, callbacks.selectTower);
      if (didAct) {
        this.actionCooldown = 0.25;
      }
    }

    // Brisk veteran early-wave calling right after spawn finishes (zero boring dead air!)
    if (engine.canStartNextWave()) {
      const hasBossAlive = engine.enemies.some((e) => e.boss);
      if (!engine.waveActive) {
        this.earlyCallWait += realDt;
        if (this.earlyCallWait >= 0.12) {
          this.earlyCallWait = 0;
          this.tryExecuteNextOrder(engine, engine.wave + 1, callbacks.selectTower);
          engine.startNextWave(true);
        }
      } else if (!hasBossAlive && engine.wave < 20) {
        const waitTarget = engine.wave < 10 ? 0.18 : 0.45;
        const maxAlive = engine.wave < 10 ? 28 : 22;
        this.earlyCallWait += realDt;
        if (this.earlyCallWait >= waitTarget && engine.enemies.length <= maxAlive) {
          this.earlyCallWait = 0;
          this.tryExecuteNextOrder(engine, engine.wave + 1, callbacks.selectTower);
          engine.startNextWave(true);
        }
      } else {
        this.earlyCallWait = 0;
      }
    } else {
      this.earlyCallWait = 0;
    }

    // Smooth cinematic speed curve: brisk through early waves, slowing dramatically for Wave 20 Boss!
    const hasBoss = engine.enemies.some((e) => e.boss);
    if (hasBoss) {
      callbacks.setSpeed(1.7);
    } else if (engine.wave >= 17) {
      callbacks.setSpeed(4.2);
    } else if (engine.wave >= 11) {
      callbacks.setSpeed(5.2);
    } else {
      callbacks.setSpeed(5.9);
    }
  }

  private tryExecuteNextOrder(
    engine: GameEngine,
    currentWave: number,
    selectTower: (uid: number | null) => void
  ): boolean {
    let blocked = false;
    for (const item of this.queue) {
      if (item.done) continue;
      if (item.order.wave > currentWave) break;
      if (blocked && item.order.action !== 'sell') continue;

      const res = engine.executeSingleOrder(item.order, false);
      if (res === 'done') {
        item.done = true;
        const spot = findSpotByCoords(item.order.x, item.order.y);
        if (spot) {
          this.highlight = {
            x: spot.x,
            y: spot.y,
            alpha: 1,
            color: item.order.action === 'upgrade' ? '#ffe07d' : item.order.action === 'sell' ? '#ff8e96' : '#7ef4ff',
          };
          const tw = engine.getTowerAtSpot(spot.id);
          if (tw) {
            selectTower(tw.uid);
            this.selectClearTimer = 1.4;
          }
        }
        return true;
      } else if (res === 'invalid') {
        item.done = true;
      } else {
        blocked = true;
      }
    }
    return false;
  }
}
