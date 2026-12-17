// Fairness proof. A stretch of world is a list of moments ("constraints"), each with a set of
// lateral positions that are safe then. Working backwards we keep only the positions from
// which the next moment's set is still reachable, using deliberately weaker steering than the
// player really has. A stretch is accepted only if (almost) every safe landing leads onward
// and everything the previous stretch could leave you in connects to it.
import { HIT_PAD } from './constants.js';
import { tileX, isSolid, eachBlocked, hazardHalfBeats } from './shapes.js';

export const GMIN = -3.375;
export const GSTEP = 0.075;
export const GN = 91;
export const gx = (i) => GMIN + i * GSTEP;
export const gi = (x) => Math.max(0, Math.min(GN - 1, Math.round((x - GMIN) / GSTEP)));

function fill(mask, lo, hi, v) {
  let a = Math.ceil((lo - GMIN) / GSTEP - 1e-6);
  let b = Math.floor((hi - GMIN) / GSTEP + 1e-6);
  if (a < 0) a = 0;
  if (b > GN - 1) b = GN - 1;
  for (let i = a; i <= b; i++) mask[i] = v;
}

function carve(mask, h, tau, pad) {
  eachBlocked(h, tau, (lo, hi) => fill(mask, lo - pad, hi + pad, 0));
}

// Build the constraint list for rows + hazards. `margin` keeps paths clear of edges.
export function constraintsFor(rows, hazards, margin = 0.11) {
  const list = [];
  for (const row of rows) {
    const mask = new Uint8Array(GN);
    for (const tile of row.tiles) {
      if (!isSolid(tile)) continue;
      const c = tileX(tile, row.t);
      const half = tile.w / 2 - Math.min(margin, tile.w / 4);
      fill(mask, c - half, c + half, 1);
    }
    list.push({ t: row.t, enter: row.t, leave: row.t, mask, row });
  }
  for (const h of hazards) {
    const zh = hazardHalfBeats(h);
    const times = [h.t - zh, h.t - zh / 2, h.t, h.t + zh / 2, h.t + zh];
    // A hazard sitting on a landing row narrows that row; otherwise it is a moment of its own.
    const rowC = list.find((c) => c.row && Math.abs(c.t - h.t) < 1e-6);
    let mask;
    if (rowC) {
      mask = rowC.mask;
      rowC.enter = Math.min(rowC.enter, h.t - zh);
      rowC.leave = Math.max(rowC.leave, h.t + zh);
    } else {
      mask = new Uint8Array(GN).fill(1);
      // the marble has to be clear before the window opens; while it is open it may still slide,
      // but only within the clear stretch it is already in
      list.push({ t: h.t, enter: h.t - zh, leave: h.t + zh, mask, row: null });
    }
    for (const tau of times) carve(mask, h, tau, HIT_PAD + margin * 0.6);
  }
  list.sort((a, b) => a.t - b.t);
  return list;
}

// Distance the marble can be trusted to cover in `ds` seconds. Measured from the real steering
// (arrival within 0.07), then slowed by a quarter and given 30 ms of slack.
const REACH = [[0, 0], [0.06, 0], [0.1, 0.18], [0.19, 0.62], [0.26, 1.18], [0.33, 1.78], [0.41, 2.4], [0.48, 3.0], [0.62, 4.1], [3, 6.8]];
export function reach(ds, grip = 1) {
  const t = grip < 1 ? ds * 0.7 : ds;
  if (t <= 0) return 0;
  for (let i = 1; i < REACH.length; i++) {
    const [t1, d1] = REACH[i];
    if (t <= t1) {
      const [t0, d0] = REACH[i - 1];
      return d0 + ((t - t0) / (t1 - t0)) * (d1 - d0);
    }
  }
  return 6.8;
}

// viable[j] = safe positions at moment j from which the rest of the list can be completed.
export function viability(list, beatSec, grip) {
  const out = new Array(list.length);
  for (let j = list.length - 1; j >= 0; j--) {
    const v = Uint8Array.from(list[j].mask);
    if (j + 1 < list.length) {
      const r = reach((list[j + 1].enter - list[j].leave) * beatSec, grip);
      const k = Math.floor(r / GSTEP + 1e-6);
      const next = out[j + 1];
      // nearest viable cell to the left/right of each index
      let last = -1e9;
      const left = new Int32Array(GN);
      for (let i = 0; i < GN; i++) {
        if (next[i]) last = i;
        left[i] = i - last;
      }
      last = 1e9;
      for (let i = GN - 1; i >= 0; i--) {
        if (next[i]) last = i;
        if (v[i] && Math.min(left[i], last - i) > k) v[i] = 0;
      }
    }
    // inside a hazard window the marble can drift along its clear stretch before leaving
    if (!list[j].row && list[j].leave > list[j].enter) slide(v, list[j].mask, reach((list[j].leave - list[j].enter) * beatSec, grip));
    out[j] = v;
  }
  return out;
}

// Spread viable positions up to `dist` along contiguous runs of `mask`.
export function slide(v, mask, dist) {
  const k = Math.floor(dist / GSTEP + 1e-6);
  if (k < 1) return;
  const src = Uint8Array.from(v);
  let left = -1;
  for (let i = 0; i < GN; i++) {
    if (!mask[i]) left = -1;
    else if (src[i]) left = k;
    else if (left > 0) {
      left--;
      v[i] = 1;
    }
  }
  left = -1;
  for (let i = GN - 1; i >= 0; i--) {
    if (!mask[i]) left = -1;
    else if (src[i]) left = k;
    else if (left > 0) {
      left--;
      v[i] = 1;
    }
  }
}

export const countOf = (m) => {
  let n = 0;
  for (let i = 0; i < GN; i++) n += m[i];
  return n;
};

// Can everything viable at the end of the previous stretch get into this one?
export function connects(prev, first, ds, grip) {
  const k = Math.floor(reach(ds, grip) / GSTEP + 1e-6);
  for (let i = 0; i < GN; i++) {
    if (!prev[i]) continue;
    let ok = false;
    for (let j = Math.max(0, i - k); j <= Math.min(GN - 1, i + k) && !ok; j++) if (first[j]) ok = true;
    if (!ok) return false;
  }
  return true;
}
