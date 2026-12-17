// An imaginary pair of hands. Cues describe where to touch, never poses or effects.
import { pi, tau, sin, clamp, smooth, mix } from './art.js'
export function player(s) {
  let gestures = [],
    clock = 0,
    count = 0
  function hand(at, where, duration = 0.092, path = null) {
    gestures.push({ at, where, duration, path, key: 'film' + count++ })
  }
  const slot = (i) => () => s.slots[i],
    pony =
      (i, part = 2.36) =>
      () => {
        let p = s.party[i]
        return { x: p.x, y: p.y + part * p.scale }
      }
  const sky = () => s.sun,
    cloud = () => s.cloud
  const to =
    (where, arc = 0, sway = 0) =>
    (u, x, y) => {
      let p = where(),
        v = smooth(u)
      return { x: mix(x, p.x, v) + sin(pi * v) * sway, y: mix(y, p.y, v) + sin(pi * v) * arc }
    }
  const drag = (at, i, j, part = 1.67, d = 0.683) => hand(at, slot(i), d, to(pony(j, part), 0.515, 0.648))
  const here = (x, y) => () => ({ x: s.w * x, y: s.h * y })
  function wand(at, x, y, u, v, d, wiggle = 0.64) {
    hand(at, here(x, y), d, (t, a, b) => {
      let w = smooth(t)
      return { x: mix(a, s.w * u, w), y: mix(b, s.h * v, w) + sin(t * tau) * wiggle }
    })
  }
  function sweep(at) {
    wand(at, -0.445, 0.142, 0.427, 0.183, 1.16, 0.713)
  }
  function friends(at, x = 0.433, y = 0.273) {
    hand(at, slot(2), 1.633, (t, a, b) => {
      let q = smooth(t)
      return {
        x: mix(a, -s.w * 0.388, smooth(q * 2.55)) + s.w * (0.388 + x) * smooth((q - 0.39) * 1.634),
        y: mix(b, y * s.h, smooth(q * 2.44)) + 0.734 * sin(t * tau * 2.146),
      }
    })
  }
  function popSome(at, n) {
    for (let j = 0; j < n; j++)
      hand(
        at + j * 0.186,
        () =>
          s.orbs.find((o) => o.style === 'pet' && o.y < s.h * 0.56) ||
          s.orbs.find((o) => o.y < s.h * 0.44) ||
          here(0.36, 0.117)()
      )
  }
  // A greeting, the coronation, a little snack, then a very hot surprise.
  hand(0.74, pony(0))
  hand(1.09, pony(1))
  hand(1.448, pony(2))
  drag(2.071, 1, 1, 2.6, 0.516)
  drag(4.061, 0, 0)
  drag(6.026, 0, 1)
  drag(8.637, 3, 2)
  friends(10.922)
  popSome(12.894, 4)
  sweep(13.79)
  hand(15.217, pony(1, 1.09), 0.948)
  hand(17.648, sky)
  // Tidal pool
  drag(18.63, 1, 0, 2.72)
  hand(19.768, slot(0))
  friends(20.832, -0.266, 0.193)
  hand(22.746, () => s.party[0].pet || pony(0, 1.16)())
  drag(23.48, 3, 2)
  drag(24.744, 3, 1)
  hand(26.65, cloud)
  hand(28.96, sky)
  // Birthday
  drag(29.82, 1, 2, 2.841)
  drag(30.968, 1, 1, 2.815)
  hand(32.336, slot(0))
  hand(34.145, pony(2, 1), 0.853)
  hand(34.338, pony(0, 1), 0.941)
  friends(36.504)
  sweep(38.246)
  hand(39.661, sky)
  // Tiny pony, enormous burp, dance under the stars
  drag(40.671, 1, 1, 2.72)
  drag(41.881, 0, 1)
  drag(43.61, 3, 2)
  drag(43.993, 1, 0, 2.751, 0.876)
  hand(45.974, cloud, 1.737, to(here(0.317, 0.743), -0.92))
  wand(46.85, -0.437, 0.142, 0.417, 0.64, 1.68, 1.01)
  hand(49.139, sky)
  // A bouquet and a parade
  drag(50.128, 1, 1, 2.615)
  drag(51.51, 0, 0)
  friends(53.032)
  sweep(54.882)
  hand(56.245, pony(0, 1.2), 0.72)
  hand(56.492, pony(1, 1.2), 0.681)
  hand(56.698, pony(2, 1.2), 0.796)
  hand(58.693, pony(1))
  // If the window stays open, play on.
  for (let i = 0; i < 10; i++) {
    let t = 60.7 + i * 13
    hand(t, sky)
    drag(t + 1, 1, 1, 2.66)
    drag(t + 2.56, 0, 0)
    friends(t + 4.746)
    sweep(t + 6.578)
    drag(t + 8.2, 3, 2)
    hand(t + 10.55, cloud)
  }

  return function (dt) {
    clock += dt
    for (let g of gestures) {
      if (clock < g.at || g.done) continue
      if (!g.a) {
        let { x, y } = g.where()
        g.x = x
        g.y = y
        g.a = { x, y }
        s.down(g.key, x, y)
      }
      let u = clamp((clock - g.at) / g.duration)
      if (g.path) {
        g.a = g.path(u, g.x, g.y)
        s.move(g.key, g.a.x, g.a.y)
      }
      if (u === 1) {
        s.up(g.key, g.a.x, g.a.y)
        g.done = true
      }
    }
  }
}
