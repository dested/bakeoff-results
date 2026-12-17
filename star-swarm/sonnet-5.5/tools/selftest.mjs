// Quick self-test: maps are symmetric/fair, matches finish, results are deterministic.
import { genMap, HAND_MAPS } from '../public/js/maps.js';
import { play } from '../public/js/match.js';

function fail(msg) { console.error('SELFTEST FAIL:', msg); process.exit(1); }

function envSignature(m, h) {
  // sorted list of (distance, level, guard) from home h to every other star: equal for every home on a fair map
  const a = m.stars[h];
  return m.stars.map((b, i) => i === h ? null : [Math.hypot(a.x - b.x, a.y - b.y), `${b.level}/${b.guard || 0}/${b.owner >= 0 ? 'H' : 'N'}`])
    .filter(Boolean).sort((p, q) => p[0] - q[0]);
}
function same(a, b) {
  if (a.length !== b.length) return false;
  const left = b.slice();
  for (const p of a) {
    const k = left.findIndex((q) => q[1] === p[1] && Math.abs(q[0] - p[0]) < 1.5);
    if (k < 0) return false;
    left.splice(k, 1);
  }
  return true;
}
function checkFair(m, label) {
  const ref = envSignature(m, 0);
  for (let h = 1; h < m.sides; h++) if (!same(envSignature(m, h), ref)) fail(`${label}: home ${h} sees a different map than home 0`);
  for (const s of m.stars) if (s.x < 0 || s.x > m.w || s.y < 0 || s.y > m.h) fail(`${label}: star outside the map`);
}
let n = 0;
for (let sides = 2; sides <= 6; sides++) for (let seed = 1; seed <= 12; seed++) { const m = genMap(seed, sides); if (m.sides !== sides) fail('sides'); checkFair(m, `gen ${sides}/${seed}`); n++; }
for (const h of HAND_MAPS) { const m = h.build(); checkFair(m, h.id); n++; }
console.log('maps ok:', n);

const a = play(5, ['hard', 'random']);
const b = play(5, ['hard', 'random']);
if (JSON.stringify(a) !== JSON.stringify(b)) fail('not deterministic');
if (!(a.winner === 0 || a.winner === 1) || !(a.seconds > 5)) fail('bad result ' + JSON.stringify(a));
for (const sides of [['medium', 'easy', 'random'], ['hard', 'hard', 'easy', 'medium']]) {
  const r = play(3, sides, { maxTicks: 30 * 60 * 3 });
  if (typeof r.seconds !== 'number') fail('bad result');
}
console.log('matches ok:', JSON.stringify(a));
