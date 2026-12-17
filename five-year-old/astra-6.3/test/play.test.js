import test from 'node:test'
import assert from 'node:assert/strict'
import { Play, monkey } from '../src/play.js'
import { foods, hats, pets } from '../src/toys.js'
import { bed, worlds } from '../src/worlds.js'
import { player } from '../src/film.js'

function advance(g, seconds, controller = null) {
  const dt = 1 / 60
  for (let j = 0; j < Math.round(seconds * 60); j++) {
    controller?.(dt)
    g.step(dt)
  }
}
function touch(g, o, id = 1) {
  g.down(id, o.x, o.y)
  g.up(id, o.x, o.y)
}
function tablet() {
  return new Play((10 * 1180) / 820, 10, 112)
}
test('reading-free targets remain separate on tall and wide layouts', () => {
  for (let [w, h] of [
    [14.39, 10],
    [10.5, 22.72],
    [13.25, 12.78],
    [21.64, 10],
    [10.5, 15.1],
  ]) {
    let g = new Play(w, h, 404)
    for (let i = 0; i < 40; i++) {
      for (let s of g.slots) {
        assert.equal(g.target(s.x, s.y).slot, s)
        assert.ok(Math.abs(s.x) + s.r <= w / 2 + 0.08 && s.y + s.r < h)
      }
      for (let p of g.party) assert.equal(g.target(p.x, p.y + 2 * p.scale).pony, p)
      assert.equal(g.target(g.cloud.x, g.cloud.y).type, 'cloud')
      assert.equal(g.target(g.sun.x, g.sun.y).type, 'sun')
      advance(g, 0.16)
    }
  }
})
test('tapping, dragging and dressing work together', () => {
  let g = tablet()
  const [snack, hat, friend] = g.slots
  const p = g.party[1]
  g.down(1, snack.x, snack.y)
  g.move(1, p.x, p.y + 2)
  g.down(2, hat.x, hat.y)
  g.up(1, p.x, p.y + 2)
  g.up(2, hat.x, hat.y)
  g.down(3, friend.x, friend.y)
  g.move(3, p.x, p.y + 1)
  g.up(3, p.x, p.y + 1)
  advance(g, 0.71)
  assert.equal(p.hat, 'crown')
  assert.equal(p.pet.id, 'duck')
  assert.equal(g.hands.size, 0)
  assert.equal(snack.id, 'chilli')
  touch(g, snack)
  advance(g, 1.12)
  assert.equal(g.party[0].task, 'rocket')
})
test('cloud music and the magic of all places and wearables', () => {
  const g = tablet(),
    ids = new Set()
  for (const k of worlds.keys()) {
    if (k === bed) break
    assert.equal(g.world, k)
    touch(g, g.cloud)
    advance(g, 0.33)
    assert.ok(g.orbs.some((o) => o.rain))
    g.pop(g.orbs.find((o) => o.rain))
    for (let i = 0; i < 4; i++) {
      for (let slot of g.slots) ids.add(slot.id)
      for (let slot of g.slots) touch(g, slot)
      advance(g, 1.3)
    }
    touch(g, g.sun)
    advance(g, 1)
    assert.equal(g.world, (k + 1) % bed)
  }
  for (let id of [...foods, ...hats, ...pets]) assert.ok(ids.has(id), id)
  for (let hat of hats) {
    const p = g.party[1]
    p.hat = hat
    g.perform(p)
    advance(g, 3.2)
    assert.ok(Number.isFinite(p.x + p.y + p.turn + p.scale))
  }
})
test('bedtime is quiet and can be played through', () => {
  let g = tablet()
  g.played = 1019.91
  g.down(2, 0, 3.55)
  advance(g, 10)
  assert.equal(g.world, bed)
  assert.ok(g.party.every((p) => p.sleep === 1))
  let before = g.serial
  g.move(2, 0, 1.2)
  g.up(2, 0, 1.2)
  assert.ok(g.serial > before)
  touch(g, g.sun)
  advance(g, 2)
  assert.equal(g.world, 0)
  assert.equal(g.hands.size, 0)
  assert.ok(g.party.every((p) => !p.sleep))
})
test('film drives real input and leaves no hand held down', () => {
  const g = new Play(160 / 9, 10, 2026)
  const film = player(g)
  advance(g, 60, film)
  assert.equal(g.world, 4)
  assert.equal(g.hands.size, 0)
  assert.equal(g.party[1].hat, 'flower')
})
test('one hour of random contacts', () => {
  const result = monkey(75, 3600)
  assert.ok(result.actions > 100000)
  assert.ok(result.longestQuiet < 1)
  assert.equal(result.stuck, false)
})
