// Runs the built-in bot over many seeds:  node scripts/fairness.mjs [seeds] [bounces] [firstSeed]
import { solve } from '../src/core/bot.js';
import { World } from '../src/core/gen.js';

const seeds = Number(process.argv[2] || 100);
const bounces = Number(process.argv[3] || 300);
const first = Number(process.argv[4] || 1);
const t0 = Date.now();
const fails = [];
let fallbacks = 0;
let sections = 0;
for (let s = first; s < first + seeds; s++) {
  const r = solve(s, bounces);
  if (!r.survived) fails.push({ seed: s, ...r });
  const w = new World(s);
  w.ensure(bounces);
  fallbacks += w.stats.fallbacks;
  sections += w.sections.length;
}
console.log(`${seeds - fails.length}/${seeds} worlds survived ${bounces} bounces in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
console.log(`generator: ${fallbacks} fallback stretches out of ${sections}`);
for (const f of fails.slice(0, 40)) console.log(f);
process.exitCode = fails.length ? 1 : 0;
