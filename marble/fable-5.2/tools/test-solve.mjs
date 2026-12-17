import { solve } from '../src/solve.js';
import { World } from '../src/world.js';
const n = +(process.argv[2] || 100), b = +(process.argv[3] || 300); let bad = 0; const t = performance.now(); const why = {};
for (let s = 0; s < n; s++) { const r = solve(s, b); if (!r.survived) { bad++; const w = new World(s); w.ensure(r.bounces + 3); const row = w.rows[r.bounces + 1]; const k = JSON.stringify(row.spec); why[k] = (why[k] || 0) + 1; if (bad < 8) console.log(s, r, k, 'beat', row.beat); } }
console.log(`${n - bad}/${n} survived ${b} bounces in ${((performance.now() - t) / 1000).toFixed(1)} s`); console.log(why);
let phrases = 0, rejected = 0, unproven = 0; for (let s = 0; s < n; s++) { const w = new World(s); w.ensure(b + 40); phrases += w.phrases; rejected += w.rejected; unproven += w.unproven; }
console.log(`${phrases} phrases, ${rejected} candidates thrown away, ${unproven} used without proof`);
