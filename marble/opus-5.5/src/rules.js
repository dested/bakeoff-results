// The physical rules of the game, shared by the player, the bot and the world generator.
export const R = 0.3;            // marble radius
export const VMAX = 12;          // fastest the marble can be steered sideways, units per second
export const GAIN = 18;          // how hard the marble chases the thumb
export const LAG = 0.03;         // seconds it takes to change its mind
export const EDGE = 4.4;         // the marble can't be steered further out than this
export const STEP = 1 / 240;     // fixed simulation step
export const RIM = R * 0.62;     // forgiveness past the edge of a plate
export const CENTRE = 0.34;      // a landing this close to the painted spot is a centre hit
export const HOP_H = 1.6;        // height of a one beat bounce

const K = 1 - Math.exp(-STEP / LAG);
/** One fixed step of steering. `m` has u (sideways position) and v (its speed). */
export function steer(m, target) {
  const t = target < -EDGE ? -EDGE : target > EDGE ? EDGE : target;
  let want = (t - m.u) * GAIN;
  if (want > VMAX) want = VMAX; else if (want < -VMAX) want = -VMAX;
  m.v += (want - m.v) * K;
  m.u += m.v * STEP;
}

/** Vertical flight for the hop that leaves row `a` and lands on row `b`, at phase p (0..1). */
export function flightY(a, b, p) {
  const h = HOP_H * a.hop * a.hop * (a.hop > 1 ? 0.82 : a.hop < 1 ? 1.15 : 1);
  return a.y + (b.y - a.y) * p + 4 * h * p * (1 - p);
}

/** Sideways centre of an obstacle at a given beat. */
export function obstacleU(o, beat) {
  if (!o.amp) return o.u;
  return o.u + o.amp * Math.cos((beat - o.beat0) * 6.283185307 / o.period + o.phase);
}

/** Can a marble resting at sideways position u be on this row? Returns the shape it lands on, or null. */
export function landOn(row, u) {
  let best = null, bd = 1e9;
  for (const s of row.shapes) {
    const d = Math.abs(u - s.u);
    if (d > s.half + RIM) continue;
    if (s.hole && d < s.hole - RIM * 0.5) continue;
    if (d < bd) { bd = d; best = s; }
  }
  return best;
}
/** Distance from the painted sweet spot of a shape. */
export function offCentre(s, u) {
  if (s.hole) return Math.abs(Math.abs(u - s.u) - (s.half + s.hole) / 2);
  return Math.abs(u - (s.spot ?? s.u));
}
/** Does obstacle o touch a marble centred at (s along the track, u sideways, y up) on this beat? */
export function blocks(o, s, u, y, beat, pad = 0) {
  if (y - R * 0.7 > o.top || y + R * 0.7 < o.bot) return false;
  const ds = s - o.s, rr = o.r + R * 0.8 + pad;
  const w2 = rr * rr - ds * ds;
  if (w2 <= 0) return false;
  const du = u - obstacleU(o, beat);
  return du * du < w2;
}
