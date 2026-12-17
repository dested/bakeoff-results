// The house player. It looks a few rows ahead, like a person does, and steers through the same
// `steer()` with the same limits. It is never told the line the generator had in mind.
import { CELLS, SUB, cellU, uCell, landing, inFlight, blockedAt, CELL } from './lanes.js';
import { VMAX, CENTRE } from './rules.js';

const BIG = 1e6, LOOK = 6;
export class Bot {
  /** style.care: how much it likes the middle of the plate. style.smooth: move like a hand rather than like a machine. */
  constructor(style = {}) { this.care = style.care ?? 1; this.smooth = !!style.smooth; this.greed = style.greed ?? 0; this.i = -1; }

  like(b) {
    const cost = new Float32Array(CELLS).fill(BIG);
    let any = false;
    for (const rim of [-0.16, -0.05, 0.1]) {
      const ok = landing(b, rim);
      for (let c = 0; c < CELLS; c++) if (ok[c]) {
        any = true; const u = cellU(c); let off = 9, g = 0;
        for (const s of b.shapes) { const d = s.hole ? Math.abs(Math.abs(u - s.u) - (s.half + s.hole) / 2) : Math.abs(u - (s.spot ?? s.u)); if (d < off && Math.abs(u - s.u) <= s.half + 0.2) { off = d; g = s.kind === 'saucer' && b.shapes.length > 1 ? this.greed : 0; } }
        cost[c] = Math.min(off, 1.5) * this.care + (off > CENTRE ? 0.25 * this.care : 0) + (rim > -0.1 ? 4 : 0) - g;
      }
      if (any) break;
    }
    return cost;
  }
  /** Value of being at each cell on leaving `a`, given the value of landing on each cell of `b`. */
  back(a, b, vb, keep) {
    const list = inFlight(a, b), steps = list ? SUB : 1;
    const per = VMAX * 0.82 * (list ? a.dur : a.dur - 0.05) / steps / CELL, n = Math.max(1, Math.floor(per));
    const w = 0.0022 * steps;
    let v = vb; const layers = keep ? [vb] : null;
    for (let k = steps - 1; k >= 0; k--) {
      const out = new Float32Array(CELLS).fill(BIG);
      const bad = list && blockedAt(a, b, list, k, 0.3), hard = bad && blockedAt(a, b, list, k, 0.09);
      for (let c = 0; c < CELLS; c++) {
        let best = BIG;
        for (let d = Math.max(0, c - n), e = Math.min(CELLS - 1, c + n); d <= e; d++) { const q = v[d] + w * (d - c) * (d - c); if (q < best) best = q; }
        out[c] = best + (bad && bad[c] ? (hard && hard[c] ? 1e4 : 1.2) : 0);
      }
      v = out; if (keep) layers.unshift(v);
    }
    if (keep) this.layers = { layers, n, w, steps };
    return v;
  }
  plan(sim) {
    const rows = []; for (let k = 0; k <= LOOK; k++) rows.push(sim.world.row(sim.i + k));
    let v = this.like(rows[LOOK]);
    for (let k = LOOK - 1; k >= 1; k--) {
      v = this.back(rows[k], rows[k + 1], v, false);
      const l = this.like(rows[k]); for (let c = 0; c < CELLS; c++) v[c] += l[c];
    }
    this.back(rows[0], rows[1], v, true);
    // walk the table forward from where the marble is now
    const { layers, n, w, steps } = this.layers; let c = uCell(sim.m.u);
    this.line = [sim.m.u];
    for (let k = 0; k < steps; k++) {
      let best = Infinity, bc = c;
      for (let d = Math.max(0, c - n), e = Math.min(CELLS - 1, c + n); d <= e; d++) { const q = layers[k + 1][d] + w * (d - c) * (d - c); if (q < best) { best = q; bc = d; } }
      c = bc; this.line.push(cellU(c));
    }
    this.i = sim.i;
  }
  target(sim) {
    if (sim.state === 'hold') return 0;
    if (sim.state !== 'run') return sim.m.u;
    if (this.i !== sim.i) this.plan(sim);
    const p = Math.max(0, Math.min(1, sim.phase)), L = this.line;
    if (L.length === 2) {
      if (!this.smooth) return L[1];
      const q = Math.min(1, p / 0.72); return L[0] + (L[1] - L[0]) * q * q * (3 - 2 * q);
    }
    const ahead = Math.min(SUB, (p + 0.075 / sim.a.dur) * SUB), k = Math.min(SUB - 1, Math.floor(ahead));
    return L[k] + (L[k + 1] - L[k]) * (ahead - k);
  }
}
