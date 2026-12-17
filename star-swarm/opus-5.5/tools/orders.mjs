// node tools/orders.mjs <n> <sides> [startSeed] [map] — order-size statistics and idle-at-cap time per side
import { createMatch } from '../web/js/game.js';
import { DT, capOf } from '../web/js/sim.js';
const n = +(process.argv[2] || 4);
const sides = (process.argv[3] || 'hard,medium').split(',');
const start = +(process.argv[4] || 1);
const map = process.argv[5] || null;
const st = {};
for (let g = 0; g < n; g++) {
  const rot = g % sides.length;
  const seat = sides.map((_, k) => sides[(k + rot) % sides.length]);
  const { sim, controllers } = createMatch({ seed: start + g, sides: seat, map });
  const orig = sim.order.bind(sim);
  sim.order = (p, srcs, tgt, f) => {
    const r = orig(p, srcs, tgt, f);
    if (r > 0) {
      const k = seat[p - 1]; const s = st[k] || (st[k] = { orders: 0, tiny: 0, small: 0, sizes: [], self: 0, capT: 0, T: 0 });
      s.orders++; s.sizes.push(r); if (r <= 3) s.tiny++; else if (r < 12) s.small++; if (srcs.length === 1 && srcs[0] === tgt) s.self++;
    }
    return r;
  };
  while (sim.winner < 0 && sim.tick < 1200 / DT) {
    for (const c of controllers) c && c.update(sim);
    sim.step();
    if (sim.tick % 30 === 0) for (let p = 1; p <= sim.players; p++) {
      if (!sim.alive[p]) continue;
      const s = st[seat[p - 1]] || (st[seat[p - 1]] = { orders: 0, tiny: 0, small: 0, sizes: [], self: 0, capT: 0, T: 0 });
      let starCount = 0, capped = 0;
      for (const x of sim.stars) if (x.owner === p) { starCount++; if (x.cnt[p] >= capOf(x.level) - 1) capped++; }
      s.T += starCount; s.capT += capped;
    }
  }
}
for (const [k, s] of Object.entries(st)) {
  s.sizes.sort((a, b) => a - b);
  const q = (f) => s.sizes[Math.floor(f * (s.sizes.length - 1))];
  console.log(`${k}: orders=${s.orders} tiny(<=3)=${s.tiny} small(4-11)=${s.small} upgrades=${s.self} size p10=${q(0.1)} med=${q(0.5)} p90=${q(0.9)} star-time at cap=${(100 * s.capT / Math.max(1, s.T)).toFixed(1)}%`);
}
