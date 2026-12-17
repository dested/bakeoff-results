/**
 * The scorekeeper. It reads the load's pose to say how many slits are behind
 * it. Only the page and the test tools import this; the world and the ants do not.
 */
import { cos, sin } from './exact.ts';
import type { Load } from './body.ts';
import { T_OUTLINE, WALL1, WALL2 } from './room.ts';

/** How many slits the whole load is past: 0, 1 or 2. */
export function slitsCleared(load: Load): 0 | 1 | 2 {
  const c = cos(load.a), s = sin(load.a);
  let back = Infinity;
  for (const [x, y] of T_OUTLINE) back = Math.min(back, load.x + c * x - s * y);
  return back > WALL2.x1 ? 2 : back > WALL1.x1 ? 1 : 0;
}
