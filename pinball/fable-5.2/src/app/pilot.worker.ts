// The autopilot thinks several seconds ahead in here and sends only button presses.
// The page runs the same deterministic game and presses the same buttons at the same ticks.
import { compileLayout } from '../sim/layout';
import { Game, Program } from '../sim/game';
import { Autopilot } from '../sim/autopilot';
import type { TableSpec } from '../sim/spec';

export interface Press { t: number; b: 'L' | 'l' | 'R' | 'r' | 'P' | 'p' }
export type ToPilot = { k: 'start'; id: number; spec: TableSpec; seed: number | string; balls?: number; sloppy?: number } | { k: 'at'; id: number; t: number } | { k: 'stop' };
export interface FromPilot { id: number; upTo: number; presses: Press[]; over: boolean }

let run: { id: number; g: Game; ap: Autopilot; at: number } | null = null;
const AHEAD = 9000;
const post = (m: FromPilot) => (self as unknown as Worker).postMessage(m);

export function recordTick(g: Game, ap: Autopilot, out: Press[]) {
  const l = g.inLeft, r = g.inRight, p = g.inPlunge, t = g.world.tick;
  ap.tick();
  if (g.inLeft !== l) out.push({ t, b: g.inLeft ? 'L' : 'l' });
  if (g.inRight !== r) out.push({ t, b: g.inRight ? 'R' : 'r' });
  if (g.inPlunge !== p) out.push({ t, b: g.inPlunge ? 'P' : 'p' });
  g.step();
}

function pump() {
  const q = run; if (!q) return;
  const t0 = performance.now(), out: Press[] = [];
  while (performance.now() - t0 < 30 && q.g.phase !== 'over' && q.g.world.tick < q.at + AHEAD) recordTick(q.g, q.ap, out);
  post({ id: q.id, upTo: q.g.world.tick, presses: out, over: q.g.phase === 'over' });
  if (q.g.phase !== 'over') setTimeout(pump, q.g.world.tick >= q.at + AHEAD ? 120 : 0); else run = null;
}

if (typeof self !== 'undefined' && typeof (self as any).window === 'undefined') self.onmessage = (e: MessageEvent<ToPilot>) => {
  const m = e.data;
  if (m.k === 'start') {
    const g = new Game(new Program(compileLayout(m.spec)), m.seed, { balls: m.balls, fx: false });
    const was = run; run = { id: m.id, g, ap: new Autopilot(g, { sloppy: m.sloppy ?? 3 }), at: 0 }; if (!was) setTimeout(pump, 0);
  } else if (m.k === 'at') { if (run && run.id === m.id) run.at = m.t; } else run = null;
};
