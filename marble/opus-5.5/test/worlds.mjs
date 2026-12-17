// Runs the bot through many worlds. node test/worlds.mjs [seeds] [bounces] [firstSeed]
import { solve } from '../src/solve.js';
const n = +process.argv[2] || 100, b = +process.argv[3] || 300, from = +process.argv[4] || 0;
let dead = 0, ms = performance.now();
for (let s = from; s < from + n; s++) { const r = solve(s, b); if (!r.survived) { dead++; console.log('seed', s, r); } }
ms = performance.now() - ms;
console.log(`${n - dead}/${n} worlds survived for ${b} bounces, ${(ms / n).toFixed(0)} ms each`);
process.exit(dead ? 1 : 0);
