import assert from 'node:assert/strict'
import { Match, sim, dt } from './game.js'
function setup() {
  const events = []
  const game = new Match('test', { humans: 2, event: (e) => events.push(e) })
  game.first = 0
  game.inbound(0)
  const [p, mate, a, b] = game.players
  p.x = 3
  p.z = 0
  mate.x = 7
  mate.z = 0
  a.x = -6
  a.z = -2
  b.x = -5
  b.z = 2
  game.give(p, true)
  function tick(n, k, l) {
    for (let i = 0; i < n; i++) game.tick([k, l])
  }
  return { game, p, mate, a, b, events, tick }
}
{
  const { game, events, tick } = setup()
  tick(23, { shoot: true })
  tick(1)
  assert.equal(game.ball.mode, 'shot')
  assert.equal(game.ball.points, 3)
  assert.equal(events.find((e) => e.type === 'shot').chance, 1)
  game.clock = 0.02
  tick(70)
  assert.equal(game.score[0], 3, 'a jumper released before the horn counts')
  tick(72)
  assert.equal(game.phase, 'break')
}
{
  const { game, events, tick, a } = setup()
  tick(21, { shoot: true })
  tick(1)
  const ball = game.ball
  // Jump across the descending ball at the cylinder.
  a.x = 10
  a.z = 0
  a.action = 'block'
  a.len = 0.66
  a.a = 0.29
  ball.u = 0.977
  ball.make = false
  tick(1)
  assert.equal(game.score[0], 3)
  assert.equal(events.at(-1).what, 'goal')
}
{
  const { game, p, mate, tick } = setup()
  tick(1, { turbo: true, pass: true })
  assert.equal(game.ball.mode, 'lob')
  tick(51)
  assert.equal(mate.slams, 1)
  assert.equal(p.ast, 1)
  assert.equal(game.dunks, 1)
}
{
  const { game, tick, p } = setup()
  p.x = 8
  tick(1, { shoot: true })
  assert.equal(p.action, 'lay')
  tick(30)
  assert.equal(game.ball.points, 2)
}
{
  const { game, tick } = setup()
  game.shotClock = 0.005
  tick(1)
  assert.equal(game.phase, 'violation')
  tick(70)
  assert.equal(game.pos, 1)
  assert.equal(game.shotClock, 14)
  game.quarter = 4
  game.clock = dt * 0.5
  tick(1)
  assert.equal(game.done, false)
  tick(211)
  assert.equal(game.quarter, 5)
  assert.ok(game.clock > 59)
}
{
  const { game, p, tick, a } = setup()
  a.x = p.x + 1
  a.z = 0
  p.protect = 0
  game.rand = () => 0
  tick(1, {}, { steal: true, turbo: true })
  tick(6)
  assert.equal(p.action, 'hurt')
  assert.equal(game.ball.mode, 'loose')
}
{
  const { game, p } = setup()
  for (let n = 0; n < 3; n++) game.scoreIt(p, 2, 'shot')
  assert.ok(p.fire > 0)
}
{
  const m = new Match(205)
  const kinds = new Set()
  let n = 0
  while (!m.done) {
    m.tick()
    for (const p of m.players) if (p.action === 'dunk') kinds.add(p.kind)
    assert.ok(++n < 100000)
    assert.ok(Number.isFinite(m.ball.y + m.ball.z + m.ball.x))
  }
  assert.equal(kinds.size, 7)
  assert.deepEqual(sim('205').score, m.score)
  assert.equal(m.results.length, m.quarter)
  assert.equal(m.phase, 'final')
}
const start = performance.now()
let low = Infinity,
  high = 0,
  tot = 0,
  extra = 0,
  dunks = 0
for (let i = 0; i < 50; i++) {
  const m = sim(i)
  low = Math.min(low, ...m.score)
  high = Math.max(high, ...m.score)
  tot += m.score[0] + m.score[1]
  extra += m.quarters - 4
  dunks += m.dunks
  assert.notEqual(m.score[0], m.score[1])
  assert.equal(m.seconds, 480 + 60 * (m.quarters - 4))
  assert.ok(m.dunks > 0 && m.quarters >= 4)
}
console.log('50 games completed', {
  low,
  high,
  mean: tot / 100,
  extra,
  dunks,
  ms: Math.round(performance.now() - start),
})
