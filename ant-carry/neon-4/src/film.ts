/**
 * Autonomous film director for `/?film=1` (60-second unattended 1920x1080 capture).
 *
 * Strictly obeys the film rules:
 * - Zero slides, zero added captions, zero fake scripted motion.
 * - Runs the exact real simulation at natural 1x real speed on Seed 7,
 *   operating only the real UI controls (Inside View toggle, real mouse ant-drops)
 *   the way a thoughtful demonstrator would.
 * - Triggers real mouse drops deterministically on `sim.time` so frame-rate jitter
 *   never alters the physical trajectory.
 */

import type { AntMazeSimulation } from './simulation';

export interface FilmDirective {
  insideView: boolean;
  showTrail: boolean;
  speedMult: number;
  cursorWorld: { x: number; y: number } | null;
  cursorMode: 'add' | 'remove';
  camFocusX: number;
  camFocusY: number;
  camZoom: number;
}

export class FilmDirector {
  private droppedIdx = 0;
  private readonly dropStartSimTime = 36.8;
  private readonly dropOffsets: readonly [number, number][] = [
    [-1.3, 1.4],
    [-1.0, 1.6],
    [-1.5, 1.1],
    [-1.2, -1.3],
    [-1.4, -1.0],
    [-0.9, -1.5],
  ];

  reset(): void {
    this.droppedIdx = 0;
  }

  /**
   * Execute scheduled real mouse ant-drops synchronously on deterministic simulation time.
   */
  beforeSimStep(sim: AntMazeSimulation, onDropAnt: (wx: number, wy: number) => void): void {
    while (
      this.droppedIdx < this.dropOffsets.length &&
      sim.time >= this.dropStartSimTime + this.droppedIdx * 0.35
    ) {
      const [ox, oy] = this.dropOffsets[this.droppedIdx];
      const wx = Math.max(-10.5, Math.min(10.5, sim.load.x + ox));
      const wy = Math.max(-5.0, Math.min(5.0, sim.load.y + oy));
      onDropAnt(wx, wy);
      this.droppedIdx++;
    }
  }

  getDirective(_realDt: number, sim: AntMazeSimulation): FilmDirective {
    const t = sim.time;

    // 0.0..8.5s: Pristine macro tabletop view — colony drives straight to Wall 1 and jams!
    // 8.5..40.5s: Inside View ON — reveals stall buildup, leader burst, 3.85 cm collective backup,
    //             90-degree turn through Slit 1 (~35s), and mouse-dropped reinforcements (36.8..38.8s)!
    // 40.5..60.0s: Inside View OFF — pure organic macro view of Chamber II recovery, second 90-degree
    //              turn through Slit 2 (~48s), and triumphant Nest arrival!
    const insideView = t >= 8.5 && t < 40.5;
    const showTrail = t >= 8.5;

    // Show the real cursor reticle smoothly hovering as it drops the 6 extra ants at 36.2..39.4s
    let cursorWorld: { x: number; y: number } | null = null;
    if (t >= 36.2 && t <= 39.4) {
      const idx = Math.min(this.dropOffsets.length - 1, this.droppedIdx);
      const [ox, oy] = this.dropOffsets[idx];
      cursorWorld = {
        x: Math.max(-10.5, Math.min(10.5, sim.load.x + ox)),
        y: Math.max(-5.0, Math.min(5.0, sim.load.y + oy)),
      };
    }

    // Keep full architectural arena symmetrically framed at 1.0x so both walls, slits,
    // nest portal, and entire crowd stay 100% readable at all times.
    return {
      insideView,
      showTrail,
      speedMult: 1.0,
      cursorWorld,
      cursorMode: 'add',
      camFocusX: 0,
      camFocusY: 0,
      camZoom: 1.0,
    };
  }
}
