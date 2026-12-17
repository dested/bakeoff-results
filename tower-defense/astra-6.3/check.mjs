import fs from 'node:fs'
import assert from 'node:assert/strict'
import { state, play, towers, spots, launch, order, tick, waves } from './sim.mjs'

assert.equal(waves.length, 30)
assert.equal(new Set(spots.map((s) => s.x + ',' + s.y)).size, spots.length)
const cheapest = towers.reduce((a, b) => (a.cost < b.cost ? a : b))
for (const name of ['win', 'lazy']) {
  const orders = JSON.parse(fs.readFileSync(name + '.json', 'utf8'))
  const g = state(1)
  let n = 0
  while (!g.over) {
    for (const o of orders.filter((o) => o.wave === g.wave)) {
      if (name === 'lazy') {
        assert.equal(o.action, 'build')
        assert.equal(o.tower, cheapest.id)
      }
      assert(order(g, o), 'Invalid or unaffordable order ' + JSON.stringify(o))
      n++
    }
    if (name === 'lazy') assert(g.gold < cheapest.cost || g.towers.length === spots.length)
    launch(g)
    while (g.running) tick(g)
  }
  assert.equal(n, orders.length)
  const result = play(1, orders)
  assert.deepEqual(result, { wave: g.wave, lives: g.lives, won: g.won })
  assert.equal(result.won, name === 'win')
  if (name === 'lazy') assert(result.wave <= 15)
  console.log(name, result)
}

// Try every base tower with the same preference for central platforms.
const priority = [2, 7, 1, 4, 10, 3, 8, 11, 5, 9, 6, 0, 14, 12, 13, 20, 16, 17, 15, 18, 19]
for (const t of towers) {
  const orders = Array.from({ length: 15 }, (_, i) =>
    priority.map((index) => ({
      action: 'build',
      wave: i + 1,
      tower: t.id,
      ...spots[index],
    })),
  ).flat()
  const result = play(1, orders)
  assert(!result.won && result.wave <= 15)
  console.log(t.name + ' only lost on wave ' + result.wave)
}
