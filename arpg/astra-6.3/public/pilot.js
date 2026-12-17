import { road, dist, kits } from './shared.js'
export function pilot(send, index, film = false) {
  let me,
    d,
    state,
    seq = 0,
    last = -1,
    trip = false,
    cycle = 0,
    loot = 0,
    back = 0,
    gear = 0,
    done = false,
    kill = 0
  const lane = film ? 0 : [0, -1, 1, 0, 0, -1, 1][index % 7]
  let returnBy = Infinity
  function receive(m) {
    if (m.welcome) me = m.welcome
    if (m.d) d = m.d
    if (m.loot) loot++
    if (m.kill === 15) done = state.t
    if (m.kill != null) kill++
    if (m.t) state = m
    if (m.invite && !m.bartering && film) send({ op: 'accept', id: m.invite, bartering: false })
  }
  function drive(now, remaining = Infinity) {
    if (!state || !me || state.t === last) return
    last = state.t
    const p = state.people.find((q) => q.id === me)
    if (!p || !p.hp || state.home) return
    const { x, y, c } = p
    if (x < 4 && trip) {
      trip = false
      back++
      loot = kill = 0
      cycle++
      done = false
    }
    if (x > 11) trip = true
    const move = (tx = x, ty = y) => {
      const n = Math.max(0.1, Math.hypot(tx - x, ty - y))
      send({ op: 'move', x: (tx - x) / n, y: (ty - y) / n, seq: ++seq })
    }
    const cast = (i, a) => send({ op: 'cast', i, x: a.x, y: a.y, target: a.id })
    if (!film && back && remaining < 5 && x < 8) {
      move()
      return
    }
    if (!film && back && remaining < 2.4 && x > 10) {
      move()
      send({ op: 'recall' })
      return
    }
    if (d.points) send({ op: 'rank', i: [1, 4, 0, 2, 3][(d.l - 1) % 5] })
    if (now > gear) {
      const score = (i) => (i ? i.l + 3 * i.r + (i.a[0] || 0) * 0.75 : -1)
      let item = d.bag.find((i) => score(i) > score(d.eq[i.s]))
      if (item) send({ op: 'gear', action: 'equip', id: item.id })
      else if (d.bag.length > 12) send({ op: 'gear', action: 'sell', id: d.bag[0].id })
      gear = now + 0.35
    }
    if (
      trip &&
      (film
        ? done &&
          (state.t - done > 2.65 || (state.t - done > 0.53 && !state.drops.some((a) => a.item.r === 4)))
        : (loot && (now > returnBy || remaining < 3 || loot >= 2 || x > 36)) || x > 80 || d.bag.length > 21)
    ) {
      move()
      send({ op: 'recall' })
      returnBy = Infinity
      return
    }
    if (!film && loot && returnBy === Infinity) returnBy = now + 1.5
    if (film && !cycle && now < 2.61) {
      const u = (index === 1 ? -1 : index === 2 ? 1 : 0) * 2.31,
        v = index === 0 ? 0.91 : -0.24
      if (now < 1.33 && Math.hypot(x - u, y - v) > 0.35) move(u, v)
      else move()
      return
    }
    if (film && cycle && done === false && d.boss) {
      const u = index === 1 ? -2.36 : index === 2 ? 2.36 : 0,
        v = index === 0 ? 1.4 : 0.516
      if (Math.hypot(u - x, v - y) > 0.41) move(u, v)
      else {
        move()
        if (now > 55 && !state.cd[3]) cast(3, p)
      }
      return
    }
    if (x < 11) {
      const off = film ? (index === 0 ? 0 : index === 1 ? 1.74 : -1.74) : 0.64 * ((index % 3) - 1)
      move(x < 7 ? 8 : 13, road(10) + off)
      return
    }
    if (!state.cd[6] && p.hp / p.max < 0.62) cast(6, p)
    const center = (xx) => (lane ? lane * 12 : road(xx))
    let ms = state.monsters.filter(
      (m) => dist(p, m) < 11 && (Math.abs(center(m.x) - m.y) < 7 || dist(p, m) < 4 || m.k === 15)
    )
    let closest = ms.sort((a, b) => dist(p, a) - dist(p, b))[0]
    let a = ms.find((m) => m.k === 15) || closest
    if (closest && dist(p, closest) < 3 && c === 0) a = closest
    const drop = state.drops
      .filter(
        (i) => !film || (done && i.item.r === 4) || (!done && x < 100 && (i.x > x - 3 || i.item.r >= 3))
      )
      .sort((a, b) => dist(p, a) - dist(p, b))[0]
    let tx = x + 4,
      ty = center(x + 4) + 0.95 * ((index % 3) - 1)
    if (x > 100) {
      tx = 112
      ty = 0
    }
    if (x < 15 && lane) {
      tx = 17
      ty = lane * 12
    }
    if (a) {
      let n = dist(p, a),
        r = c === 0 ? 1.95 : 5
      if (!film || a.x > x - 2 || a.b) {
        if (n > r) {
          tx = a.x
          ty = a.y
        } else {
          tx = x
          ty = y
        }
      }
      const use = (i) => !state.cd[i] && state.mp >= kits[c][i][1] && n < kits[c][i][3] - 0.12
      if (
        use(3) &&
        (c !== 2 || p.hp < p.max * 0.8 || state.people.some((q) => dist(q, p) < 7 && q.hp < q.max * 0.76))
      )
        cast(3, a)
      else if (use(4) && (ms.length > 1 || a.b)) cast(4, a)
      else if (use(1)) cast(1, a)
      else if (use(2)) cast(2, a)
      else if (use(0)) cast(0, a)
    }
    if (drop && (!film || !a || drop.x >= x - 1 || drop.item.r >= 3) && dist(p, drop) < (film ? 7 : 18)) {
      tx = drop.x
      ty = drop.y
    }
    const danger = [...state.fields, ...ms.map((m) => m.tell)].find(
      (b) =>
        b && b.c == null && b.left < 0.68 && dist(p, b) < b.r + 0.15 && (!b.inner || dist(p, b) > b.inner)
    )
    if (danger) {
      let angle = Math.atan2(p.y - danger.y, p.x - danger.x)
      if (danger.inner) {
        tx = danger.x
        ty = danger.y
      } else {
        tx = x + Math.cos(angle) * 4
        ty = y + Math.sin(angle) * 4
      }
      if (!state.cd[5] && danger.left < 0.39 && danger.r > 2.6) cast(5, { x: tx, y: ty })
    }
    if (film && x < 100) {
      const stop =
        now < 7 ? 23 : now < 11 ? 37 : now < 15 ? 53 : now < 19 ? 68 : now < 23 ? 84 : now < 30 ? 99 : 114
      if (x >= stop && !a && !drop) {
        tx = x
        ty = y
      }
      if (now > 32 && x < 98) {
        tx = x + 5
        ty = road(tx)
      }
    }
    if (film && now > 31 && x > 94 && x < 104 && !done) {
      tx = 108
      ty = 0
    }
    if (film && x > 98 && !a && !drop && !done) {
      tx = 112
      ty = 0
    }
    if (film && done && !drop) {
      move()
      return
    }
    if (film && !danger && !drop && c && x > 11 && x < 100) {
      const v = c === 1 ? 1 : -1
      if (tx > x + 1 && (!a || dist(a, p) > 6)) {
        ty += v * 1.28
      }
    }
    if (Math.hypot(tx - x, ty - y) < 0.45) move()
    else move(tx, ty)
  }
  return {
    drive,
    receive,
    info: () => ({ id: me, back, kill, p: state?.people.find((q) => q.id === me), loot }),
  }
}
