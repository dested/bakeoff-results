import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const need = ['index.html', 'server.mjs', 'src/core.js', 'src/world.js', 'src/game.js',
  'src/bot.js', 'src/audio.js', 'src/render.js', 'src/main.js', 'README.md'];

let bad = 0;
for (const f of need) {
  if (!fs.existsSync(path.join(root, f))) { console.error('missing ' + f); bad++; }
}

const { solve } = await import('../src/bot.js');
const { createWorld } = await import('../src/world.js');

// world sanity: every seed must produce a reachable, varied track
let motifs = new Set();
for (let s = 1; s <= 24; s++) {
  const w = createWorld(s);
  w.ensure(60000);
  let prevX = -1e9;
  for (const p of w.plats) {
    if (p.x + p.w <= prevX) { console.error('seed ' + s + ' overlapping slabs'); bad++; break; }
    prevX = p.x + p.w;
    if (p.safe.length === 0) { console.error('seed ' + s + ' slab ' + p.i + ' has no safe landing'); bad++; }
  }
  for (const p of w.plats) motifs.add(Math.round(p.y / 40));
}

const t0 = Date.now();
let fails = 0;
const N = 24;
for (let s = 1; s <= N; s++) {
  const r = solve(s, 300);
  if (!r.survived) { fails++; console.error(`seed ${s} died at ${r.bounces} (${r.reason})`); }
}
const ms = Date.now() - t0;

if (bad) { console.error('check: ' + bad + ' problem(s)'); process.exit(1); }
if (fails) { console.error('check: ' + fails + '/' + N + ' worlds not survivable'); process.exit(1); }
console.log(`check: ok — ${N} worlds x 300 bounces survived in ${ms}ms, ${motifs.size} height bands`);