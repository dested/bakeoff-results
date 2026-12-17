import assert from 'node:assert/strict'
import { Course, STEPS, contact, offset, player, random, solve, spineX, steer } from './src/course.js'

const count = +process.argv[2] || 100,
  length = +process.argv[3] || 300
console.time('pilot')
for (let seed = 0; seed < count; seed++) {
  const result = solve(seed, length)
  assert.deepEqual(
    result,
    { survived: true, bounces: length, reason: null },
    'Pilot failed on seed ' + seed + ' at ' + result.bounces
  )
}
console.timeEnd('pilot')
console.log(count, 'seeds survived', length, 'bounces each')

// Independent checks of the route and an alternative controller that reacts
// 250 ms late, changes its input just once per beat, and aims imperfectly.
const long = Math.max(1400, length)
const patterns = new Set()
for (let seed = 0; seed < Math.min(100, count); seed++) {
  const course = new Course(seed),
    hero = player(),
    rng = random(seed * 13)
  let prev = course.next(),
    goal = 0
  for (let i = 1; i <= long; i++) {
    const row = course.next()
    patterns.add(row.move)
    assert.equal(row.n, i)
    assert.ok(Math.abs(row.x - prev.x) <= 2.440001)
    assert.ok(Math.abs(offset(row, i)) < 1e-8)
    for (const x of row.spines) {
      assert.equal(spineX(row, x, i), x)
      assert.equal(contact(row, x).reason, 'thorn')
    }
    assert.ok(contact(row, row.x).coin)
    assert.equal(contact(row, 15).reason, 'water')
    for (let j = 0; j < STEPS; j++) {
      if (j === 30) goal = row.x + (rng() - 0.5) * 0.65
      steer(hero, goal)
    }
    assert.ok(contact(row, hero.x).coin, 'Missed on seed ' + seed + ' at ' + row.n)
    prev = row
  }
}
console.log(
  'Late controller cleared',
  long,
  'bounces on',
  Math.min(100, count),
  'seeds across',
  patterns.size,
  'patterns'
)
for (const seed of [36, -5, 4294967295]) {
  const a = new Course(seed),
    b = new Course(seed)
  for (let i = 0; i < 128; i++) assert.deepEqual(a.next(), b.next())
}
