import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readTable } from '../src/config'
import { Ball, Field, Game, HZ, flap, idle, simulate } from '../src/physics'
import { Driver } from '../src/player'
import { MID, R, sample } from '../src/table'

const read = (file: string) => readFileSync(new URL('../public/tables/' + file, import.meta.url), 'utf8')
const files: string[] = JSON.parse(read('index.json'))
const tables = files.map((file) => readTable(read(file)))
const count = Number(process.argv[2] ?? 12)
const field = new Field(tables[0])

assert.throws(() => readTable('{}'))
assert.throws(() => sample('M 12 56 T 45 71'))
const mirrored = sample('M 50 42 L 80 92 Z', true)
assert.deepEqual(mirrored, [
  [2 * MID - 50, 42],
  [2 * MID - 80, 92],
  [2 * MID - 50, 42],
])

{
  const game = new Game(field)
  const a = new Ball(),
    b = new Ball()
  a.x = 120
  b.x = 120 + 2 * R - 1
  a.vx = 720
  game.pair(a, b)
  assert.ok(Math.abs(b.vx + a.vx - 720) < 1e-6)
  assert.ok(b.vx > 655 && b.vx < 720)
  assert.equal(b.x - a.x, 2 * R)
  const held = { left: true, right: false, launch: true }
  for (let i = 0; i < HZ; i++) game.step(held)
  assert.equal(game.charge, 1)
  assert.equal(game.flippers[0].pos, 1)
  assert.equal(game.flippers[1].pos, 0)
  game.step(idle())
  assert.equal(game.phase, 'play')
  assert.ok(game.balls[0].vy < -1950)
  for (let i = 0; i < 3; i++) {
    game.nudge(1)
    for (let j = 0; j < HZ / 4; j++) game.step(idle())
  }
  assert.ok(game.tilted)
}
{
  const game = new Game(field, 10),
    driver = new Driver()
  const events = new Set<string>()
  game.events = (e) => events.add(e.type)
  for (let i = 0; i < 60 * HZ; i++) game.step(driver.control(game))
  for (const event of ['multi', 'ramp', 'scoop', 'bonus', 'bat', 'pop']) assert.ok(events.has(event), event)
  assert.equal(game.escaped, 0)
  assert.equal(game.tick, 60 * HZ)
  console.log('Exhibition score at 60s', game.score)
}

for (const table of tables) {
  const field = new Field(table)
  const report = simulate(field, 42, 3)
  assert.deepEqual(report, simulate(field, 42, 3))
  assert.ok(report.score > 0 && report.seconds > 0)
  assert.equal(report.drained, 3)
  assert.equal(report.escaped, 0)
  assert.equal(simulate(field, 997, 1).drained, 1)
  assert.equal(simulate(field, 666, 8).drained, 8)
  let seconds = 0,
    score = 0,
    searches = 0,
    drained = 0,
    escaped = 0
  const events = new Set<string>()
  const start = performance.now()
  for (let seed = 0; seed < count; seed++) {
    const g = new Game(field, seed, 3)
    const input = idle()
    g.events = (e) => {
      events.add(e.type)
      if (e.type === 'search') searches++
    }
    while (g.phase !== 'over' && g.tick < 900 * HZ) g.step(flap(g, input))
    assert.equal(g.phase, 'over', 'Timed out on seed ' + seed)
    assert.equal(g.drained, 3, 'Incomplete game on seed ' + seed)
    assert.equal(g.escaped, 0, 'Escape on seed ' + seed)
    assert.equal(g.balls.length, 0)
    if (seed === 42) assert.equal(g.score, report.score)
    seconds += g.tick / HZ
    score += g.score
    drained += g.drained
    escaped += g.escaped
  }
  console.log(table.name, {
    count,
    drained,
    escaped,
    searches,
    meanScore: score / count,
    meanSeconds: seconds / count,
    wallSeconds: (performance.now() - start) / 1000,
  })
  if (count >= 100)
    for (const k of ['multi', 'scoop', 'ramp', 'skill']) assert.ok(events.has(k), 'No ' + k + ' events')
}
