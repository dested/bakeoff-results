// The one thing that comes from outside: a weak smell of the nest.
// This is the only code that knows where the nest is. It hands out a strength at a
// point and nothing else. It passes straight through walls.

import { exp } from './dmath.js';

export function makeScent(nest, cfg, rng) {
  const reach = cfg.reach;
  const noise = cfg.noise;
  return {
    // Strength without noise (used only to draw it).
    clean(x, y) {
      const dx = x - nest.x;
      const dy = y - nest.y;
      return exp(-Math.sqrt(dx * dx + dy * dy) / reach);
    },
    // What a sense organ at this point reports.
    sniff(x, y) {
      return this.clean(x, y) * (1 + noise * rng.gauss());
    },
  };
}
