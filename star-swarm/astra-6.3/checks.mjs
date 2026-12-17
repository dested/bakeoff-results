import assert from 'node:assert/strict';
import { Match, play, HZ } from './src/sim.mjs';
import { generate, atlas } from './src/maps.mjs';

const idle = ['you', 'you'];
const field = {
  nodes: [
    [0, 0, 1, 100, 0],
    [720, 0, 1, 100, 1],
    [360, 0, 2, 50],
  ],
};
function advance(g, seconds) {
  for (let i = 0; i < seconds * HZ; i++) g.step();
}
{
  const g = new Match(field, idle);
  const [a, b, c] = g.stars;
  assert(!g.send(0, b, c, 1));
  assert(!g.send(0, a, a, 1));
  assert(!g.send(1, b, a, 101));
  advance(g, 1);
  assert.deepEqual([a.n, b.n, c.n], [107, 107, 50]);
  const id = a.units.at(-1);
  g.send(0, a, c, 51);
  advance(g, 4);
  assert.equal(c.owner, 0);
  assert.equal(c.units[0], id);
  const reinforcements = a.units.slice(-55);
  g.send(0, a, c, 55);
  advance(g, 5);
  assert(reinforcements.every((u) => c.units.includes(u)));
}
{
  let crosses = 0;
  const g = new Match(field, idle, 1, (name) => {
    if (name === 'cross') crosses++;
  });
  const [a, b] = g.stars;
  g.send(0, a, b, 100);
  g.send(1, b, a, 100);
  advance(g, 4);
  assert.equal(crosses, 100);
  assert.equal(g.fleets.length, 0);
  assert.equal(a.n, 28);
  assert.equal(b.n, 28);
}
{
  // An exiled player may make a comeback before the end of the flight.
  const g = new Match(
    {
      nodes: [
        [0, 0, 1, 100, 0],
        [144, 0, 1, 99, 1],
        [1008, 0, 2, 20],
      ],
    },
    idle
  );
  const [a, b, c] = g.stars;
  g.send(0, a, c, 100);
  g.send(1, b, a, 99);
  advance(g, 3);
  assert.equal(a.owner, 1);
  assert.equal(g.winner, null);
  advance(g, 6);
  assert.equal(c.owner, 0);
}
for (let n = 2; n <= 6; n++) {
  for (let seed = 0; seed < 50; seed++) {
    const map = generate(seed, n);
    assert.deepEqual(map, generate(seed, n));
    const g = new Match(map, Array(n).fill('you'));
    const profile = (s) =>
      g.stars
        .filter((a) => s !== a)
        .map((a) => [Math.round(g.distance[s.i][a.i] * 1e6), a.k, a.n, a.owner < 0])
        .sort();
    for (const s of g.stars.filter((s) => s.owner >= 0)) {
      assert.deepEqual(profile(s), profile(g.stars[0]));
      assert.equal(s.n, g.stars[0].n);
    }
  }
}
for (const m of atlas) {
  const g = new Match(m, Array(m.sides).fill('hard'), 3938);
  const last = Array(m.sides).fill(-Infinity);
  g.emit = (name, f) => {
    if (name !== 'send') return;
    assert(g.time - last[f.side] >= 1.24);
    last[f.side] = g.time;
  };
  for (let i = 0; g.winner === null && i < 600; i++) {
    advance(g, 1);
    const ids = [...g.stars.flatMap((s) => s.units), ...g.fleets.flatMap((f) => f.units.slice(f.head))];
    assert.equal(new Set(ids).size, ids.length);
    assert.equal(
      ids.length,
      g.totals.reduce((x, y) => x + y, 0) + g.stars.reduce((x, s) => x + (s.owner < 0 ? s.n : 0), 0)
    );
  }
  assert(g.winner !== null);
  console.log(m.name, Math.round(g.time * 10) / 10, 'seconds,', g.orders, 'orders');
}
assert.deepEqual(play('orbit', ['hard', 'medium', 'easy']), play('orbit', ['hard', 'medium', 'easy']));
console.log('Rules, maps, pilot cadence, unit identities and repeatability passed.');
if (process.argv.includes('--duels')) {
  const n = 200;
  for (const opponent of ['random', 'easy', 'medium', 'hard']) {
    let wins = 0,
      total = 0;
    const t = performance.now();
    for (let i = 0; i < n; i++) {
      const { winner, seconds } = play(i, ['hard', opponent]);
      if (!winner) wins++;
      total += seconds;
    }
    console.log(
      'Hard vs',
      opponent,
      wins + '/' + n,
      'mean seconds',
      Math.round(total / n),
      'batch ms',
      Math.round(performance.now() - t)
    );
    if (opponent === 'random') assert(wins >= n * 0.95);
    if (opponent === 'easy') assert(wins > n * 0.5);
  }
}
