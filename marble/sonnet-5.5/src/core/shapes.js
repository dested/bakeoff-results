// Where everything is at beat time `tau`. The simulation, the generator's fairness
// proof, the bot and the renderer all read positions from here, so they cannot disagree.
import { BEAT_Z, R, GRACE, HIT_PAD, TILE_DEPTH } from './constants.js';

const TAU = Math.PI * 2;
export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const smooth = (u) => u * u * (3 - 2 * u);

export function tileX(tile, tau) {
  const m = tile.move;
  if (!m) return tile.x;
  if (m.type === 'sine') return tile.x + m.amp * Math.sin(TAU * (tau / m.per + m.ph));
  // 'slide': waits off to one side, then shunts into its final place well before the marble arrives
  const u = clamp((tau - m.t0) / m.dur, 0, 1);
  return tile.x + m.from * (1 - smooth(u));
}

// How far along z (either side) each hazard can touch the marble, in world units.
export const HAZARD_DEPTH = { gate: 0.4, hammer: 0.5, train: 0.6, roller: 0.7, skittle: 0.4 };
export function hazardHalfBeats(h) {
  return (HAZARD_DEPTH[h.type] / 2 + R * 0.45) / BEAT_Z;
}

export function swingX(h, tau) {
  return (h.x || 0) + (h.amp ? h.amp * Math.sin(TAU * (tau / h.per + h.ph)) : 0);
}

export function trainCars(h, tau) {
  // cars on an endless loop of length `span`; returns centre and length of each, unwrapped near the track
  const out = [];
  for (const car of h.cars) {
    let p = (car.at + h.speed * tau + h.off) % h.span;
    if (p < 0) p += h.span;
    out.push({ x: p - h.span / 2, len: car.len, kind: car.kind });
  }
  return out;
}

// Calls fn(lo, hi) for every lateral stretch the hazard fills at beat tau (unpadded).
export function eachBlocked(h, tau, fn) {
  switch (h.type) {
    case 'gate': {
      const c = swingX(h, tau);
      fn(-9, c - h.w / 2);
      fn(c + h.w / 2, 9);
      break;
    }
    case 'hammer':
    case 'roller': {
      const c = swingX(h, tau);
      fn(c - h.hw, c + h.hw);
      break;
    }
    case 'skittle':
      fn(h.x - h.hw, h.x + h.hw);
      break;
    case 'train':
      for (const c of trainCars(h, tau)) {
        fn(c.x - c.len / 2, c.x + c.len / 2);
        fn(c.x - h.span - c.len / 2, c.x - h.span + c.len / 2);
        fn(c.x + h.span - c.len / 2, c.x + h.span + c.len / 2);
      }
      break;
  }
}

// Signed clearance between the marble at x and the hazard: <0 means hit.
export function hazardClearance(h, tau, x) {
  let best = 1e9;
  eachBlocked(h, tau, (lo, hi) => {
    const a = lo - HIT_PAD;
    const b = hi + HIT_PAD;
    const d = x < a ? a - x : x > b ? x - b : -Math.min(x - a, b - x);
    if (d < best) best = d;
  });
  return best;
}

export function isSolid(tile) {
  return tile.kind !== 'cracked';
}

// The tile the marble would come down on at x, or null. Solid tiles win over cracked ones.
export function tileUnder(row, x) {
  let best = null;
  let bestScore = 1e9;
  for (const tile of row.tiles) {
    const d = Math.abs(x - tileX(tile, row.t));
    const reach = tile.w / 2 + (isSolid(tile) ? GRACE : 0);
    if (d > reach) continue;
    const score = (isSolid(tile) ? 0 : 100) + d;
    if (score < bestScore) {
      bestScore = score;
      best = tile;
    }
  }
  return best;
}

export { TILE_DEPTH };
