// Reef Rush. Both the live clock and the order runner advance this simulation one tick at a time.
export const FPS = 30
export function rng(seed) {
  let s = seed | 0
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0
    return s / 4294967296
  }
}
// Sample the same smooth route for drawing, range checks, and enemy positions.
// Each step in the distance lookup table is one map unit, regardless of curvature.
const knots = [
  [-55, 225],
  [65, 227],
  [210, 205],
  [333, 199],
  [412, 254],
  [398, 350],
  [306, 409],
  [177, 459],
  [122, 548],
  [158, 647],
  [282, 701],
  [439, 688],
  [572, 610],
  [619, 494],
  [606, 332],
  [658, 208],
  [783, 146],
  [930, 149],
  [1049, 197],
  [1090, 282],
  [1045, 374],
  [930, 430],
  [843, 501],
  [827, 607],
  [892, 692],
  [1017, 733],
  [1176, 713],
]
export const path = []
for (let i = 0; i < knots.length - 1; i++) {
  const [a, b, c, d] = [knots[i - 1] || knots[i], knots[i], knots[i + 1], knots[i + 2] || knots[i + 1]]
  for (let j = 0; j < 170; j++) {
    const u = j / 170
    const [x, y] = b.map(
      (v, k) =>
        v +
        0.5 *
          u *
          (c[k] - a[k] + u * (2 * a[k] - 5 * v + 4 * c[k] - d[k] + u * (3 * v - a[k] - 3 * c[k] + d[k]))),
    )
    path.push({ x, y })
  }
}
let length = 0,
  prev = path[0]
const samples = []
for (const p of path) {
  length += Math.hypot(p.x - prev.x, p.y - prev.y)
  while (samples.length <= length) samples.push(p)
  prev = p
}
export const end = samples.length - 1
export const pos = (d) => samples[Math.max(0, Math.min(end, Math.round(d)))]
export const spots = [
  [135, 331],
  [255, 312], // 0 lagoon
  [510, 392],
  [451, 510],
  [320, 539],
  [218, 561],
  [504, 176], // 2 center
  [728, 364],
  [828, 275],
  [962, 288],
  [730, 501], // 7 ridge
  [967, 572],
  [1082, 481],
  [1166, 333], // 11 east
  [650, 714],
  [758, 782],
  [395, 805],
  [133, 134],
  [1176, 155],
  [61, 740],
  [1092, 608],
].map(([x, y]) => ({ x, y }))
// Upgrade tuples contain name, gold cost and the in-game explanation.
export const towers = [
  {
    id: 'rivet',
    name: 'Rivet',
    role: 'Rapid fire',
    cost: 75,
    range: 205,
    delay: 6,
    power: 9,
    color: '#ffbd32',
    info: 'Fast single shots. Excels against fins and wings. Armor stops most hits.',
    paths: [
      [
        ['Double tap', 95, 'Fires twice every other burst.'],
        ['Deck sweeper', 170, 'All bursts double. Executes targets under 18% HP except bosses.'],
      ],
      [
        ['Barbed tips', 90, 'Shots leave a stacking bleed that ignores armor.'],
        ['Winch', 160, 'Bleed lasts twice as long. Hits deal triple damage to slowed foes.'],
      ],
    ],
  },
  {
    id: 'powder',
    name: 'Powder',
    role: 'Splash',
    cost: 125,
    range: 237,
    delay: 38,
    power: 57,
    color: '#ff6848',
    info: 'Blasts a 73 radius and ignores armor. Cannot target or hit flying rays.',
    paths: [
      [
        ['Cluster shot', 130, 'Wider blasts scatter two extra charges into nearby targets.'],
        ['Hot coals', 200, 'Each blast leaves burning water for 3 seconds.'],
      ],
      [
        ['Hull breaker', 100, 'Blasts strip armor permanently and deal double damage to shells.'],
        ['Depth charge', 190, 'Also hits divers underwater. Stuns on impact, with a short immunity.'],
      ],
    ],
  },
  {
    id: 'frost',
    name: 'Frost',
    role: 'Slow',
    cost: 100,
    range: 184,
    delay: 23,
    power: 14,
    color: '#67eaff',
    info: 'Chills a small group by 36% for 2s. Slow effects do not stack.',
    paths: [
      [
        ['Brittle', 110, 'Chilled enemies take 30% more damage from all sources.'],
        ['Hailstorm', 185, 'Shards jump to two more groups. Brittle rises to 45%.'],
      ],
      [
        ['Cold snap', 105, 'Every third hit freezes the group solid for 1 second.'],
        ['Iceberg', 170, 'Chilled enemies burst on death, dealing 8% of their max HP nearby.'],
      ],
    ],
  },
  {
    id: 'tesla',
    name: 'Tesla',
    role: 'Chain',
    cost: 150,
    range: 215,
    delay: 21,
    power: 30,
    color: '#c28aff',
    info: 'Lightning jumps between 3 targets up to 112 apart. Jellies block it.',
    paths: [
      [
        ['Arc fork', 135, 'Jumps to 5 targets. Extra 40% damage against chilled foes.'],
        ['Surge', 220, 'Every 3rd arc links 9 targets for twice the damage.'],
      ],
      [
        ['Capacitor', 115, 'Fewer jumps, but the first hit triples and ignores armor.'],
        ['Thunderhead', 200, 'Prioritizes heavy targets. Marked foes take double arc damage.'],
      ],
    ],
  },
  {
    id: 'venom',
    name: 'Venom',
    role: 'Poison',
    cost: 110,
    range: 226,
    delay: 24,
    power: 12,
    color: '#95ec59',
    info: 'Spreads poison for 26 DPS over 4s. Bypasses armor and blocks healing. Turtles are immune.',
    paths: [
      [
        ['Concentrate', 105, 'Targets the strongest. Poison stacks to 4 doses.'],
        ['Corrosion', 210, 'Each dose also melts 0.7% of max HP per second, capped at 24 DPS.'],
      ],
      [
        ['Contagion', 115, 'Poison spreads to neighbors within 68.'],
        ['Bloom', 175, 'Poisoned kills spread a stronger dose and burst for 80 damage.'],
      ],
    ],
  },
  {
    id: 'sonar',
    name: 'Sonar',
    role: 'Reveal',
    cost: 90,
    range: 205,
    delay: 30,
    power: 8,
    color: '#ff8fc8',
    info: 'Pulses reveal divers and mark all targets for +20% damage for 2s.',
    paths: [
      [
        ['Overclock', 120, 'Other towers within range fire 20% faster. Does not stack.'],
        ['Amplifier', 195, 'Boost rises to 35%. Marks now amplify damage by 40%.'],
      ],
      [
        ['Echo', 95, 'Pulses deal 2.5× damage and reach 50 farther.'],
        ['Resonance', 165, 'Doubles pulse damage and cuts healing on marked targets by 80%.'],
      ],
    ],
  },
]
export const types = {
  c: {
    name: 'Claw',
    hp: 1,
    speed: 104,
    loss: 1,
    trait: 'Marches in packs',
    tip: 'Splash or chain hits clear packs.',
  },
  d: {
    name: 'Dart',
    hp: 0.72,
    speed: 174,
    loss: 1,
    trait: 'Sprints ahead',
    tip: 'Chill it at a bend or cover the exit.',
  },
  b: {
    name: 'Ironback',
    hp: 2.25,
    speed: 81,
    loss: 3,
    trait: '14 armor per hit',
    tip: 'Powder and poison bypass armor.',
  },
  r: {
    name: 'Sky ray',
    hp: 1.18,
    speed: 138,
    loss: 2,
    trait: 'Flies • sheds poison early',
    tip: 'Use Rivet or Tesla to cover the air.',
  },
  s: {
    name: 'Inky',
    hp: 1.14,
    speed: 119,
    loss: 2,
    trait: 'Dives for 3 of every 4s',
    tip: 'Sonar reveals submerged targets.',
  },
  j: {
    name: 'Volt jelly',
    hp: 1.46,
    speed: 95,
    loss: 2,
    trait: 'Blocks arcs & sonic damage',
    tip: 'Use Powder or poison against jellies.',
  },
  t: {
    name: 'Nurse turtle',
    hp: 2,
    speed: 92,
    loss: 3,
    trait: 'Heals allies • venom immune',
    tip: 'Poison its allies. Focus the nurse with heavy hits.',
  },
  p: {
    name: 'Puff',
    hp: 1.72,
    speed: 98,
    loss: 3,
    trait: 'Splits into 3 fry',
    tip: 'Keep splash damage in reserve.',
  },
  f: {
    name: 'Fry',
    hp: 0.32,
    speed: 151,
    loss: 1,
    trait: 'Hatches from a puff',
    tip: 'Add splash near the lighthouse.',
  },
  k: {
    name: 'Captain Chomp',
    hp: 6.3,
    speed: 72,
    loss: 12,
    trait: 'Armored • resists slow',
    tip: 'Mark and stack poison. Break armor early.',
  },
}
// Each token sends a pack (type followed by count). Repeated types keep their
// place in the queue, while the forecast groups them for display.
const packs = [
  'c9',
  'c7 d5',
  'd5 c10 d3',
  'c6 b3 c9',
  'd7 b4 d7',
  'r6 c14',
  'b6 r6 d5',
  'p5 d9 c9',
  'j8 b6 c10',
  'c9 k1 d9',
  's7 c11 r5',
  'p8 b8 d10',
  'j8 t3 b7 r6',
  's8 d10 p7 s5',
  'b10 t4 j8 r12',
  'p9 s9 j10 d14',
  'r10 b10 t4 c18',
  's12 t5 p10 j7',
  'd16 r14 s10 b7',
  'p7 t4 k1 j6 k1 r9',
  'b13 d16 s12 t5',
  'r14 j12 t6 p10',
  's14 p12 b12 r12',
  'd18 t6 j14 s14',
  'b12 k1 t5 p12 k1 d14',
  'p15 r15 t8 s14 d12',
  'j17 b13 t8 s14 p10',
  'r20 s17 j14 d17 t7',
  'p15 t8 b14 k1 s14 r14',
  'j12 k1 t6 b10 k1 p9 s10 k1 r14 d16',
]
export const waves = packs.map((str, i) => {
  const total = {}
  let time = 0
  const spawns = []
  for (const pack of str.split(' ')) {
    const id = pack[0],
      count = +pack.slice(1)
    total[id] = (total[id] || 0) + count
    for (let n = 0; n < count; n++) {
      spawns.push({ id, time })
      time += Math.round(
        ((id === 'k' ? 1.5 : id === 'b' || id === 'p' || id === 't' ? 0.79 : id === 'd' ? 0.38 : 0.59) * 30) /
          (1 + i * 0.029),
      )
    }
    time += 14
  }
  return { spawns, total }
})
export const byId = Object.fromEntries(towers.map((t) => [t.id, t]))
export function next(t, path = 0) {
  return byId[t.id].paths[t.path ?? path][t.level - 1]
}
export function radius(t) {
  return byId[t.id].range + (t.id === 'sonar' && t.path === 1 ? 50 : 0)
}
export function refund(t) {
  return Math.round(t.spent * 0.72)
}
export function state(seed = 1) {
  return {
    seed,
    wave: 1,
    lives: 20,
    gold: 255,
    towers: [],
    enemies: [],
    zones: [],
    leaks: [],
    running: false,
    over: false,
    won: false,
    kills: 0,
    clock: 0,
    serial: 0,
  }
}
export const aims = ['Auto', 'First', 'Strong', 'Weak', 'Last', 'Air', 'Nurse']
export function aimLabel(t) {
  if (t.id === 'sonar') return 'All'
  if (t.focus) return aims[t.focus]
  if (t.id === 'venom') return t.path === 0 ? 'Strong' : 'Spread'
  if (t.id === 'tesla' && t.level === 3 && t.path === 1) return 'Strong'
  return 'First'
}
export function setAim(t, i) {
  if (t.id === 'sonar' || !Number.isInteger(i) || !aims[i]) return
  t.focus = i
}
export function order(g, o) {
  if (g.over) return false
  const { x, y, action, tower: id } = o
  if (!spots.some((p) => p.x === x && p.y === y)) return false
  const t = g.towers.find((p) => p.x === x && p.y === y)
  if (action === 'build' && !t && byId[id]?.cost <= g.gold) {
    g.gold -= byId[id].cost
    g.towers.push({
      x,
      y,
      id,
      level: 1,
      path: null,
      spent: byId[id].cost,
      focus: 0,
      cd: 0,
      shots: 0,
      kills: 0,
      damage: 0,
      angle: -0.8,
    })
    setAim(g.towers.at(-1), o.focus)
  } else if (t && action === 'upgrade' && (!id || t.id === id)) {
    const branch = o.path === 1 ? 1 : 0,
      u = next(t, branch)
    if (!u || u[1] > g.gold) return false
    t.level++
    t.path ??= branch
    setAim(t, o.focus)
    t.spent += u[1]
    g.gold -= u[1]
  } else if (t && action === 'sell' && (!id || id === t.id)) {
    g.gold += refund(t)
    g.towers.splice(g.towers.indexOf(t), 1)
  } else return false
  for (const a of g.towers) {
    a.boost = 0
    for (const b of g.towers)
      if (b !== a && b.id === 'sonar' && b.path === 0 && dist(a, b) <= radius(b) ** 2)
        a.boost = Math.max(a.boost, b.level === 3 ? 0.35 : 0.2)
  }
  return true
}
export function launch(g) {
  if (g.over || g.running) return
  g.running = true
  g.time = 0
  g.i = 0
  g.waveLeaks = 0
  for (const t of g.towers) t.cd = 0
  const random = rng(g.seed * 757 + g.wave * 7433)
  g.queue = waves[g.wave - 1].spawns.map(({ id, time }) => ({
    id,
    time,
    v: 0.94 + random() * 0.12,
    phase: Math.floor(random() * 80),
  }))
}
export function vitality(w) {
  return Math.round(58 + 11 * w + 0.61 * w * w + Math.max(0, w - 23) ** 2 * 2.65)
}
export function health(id, w) {
  return Math.round(vitality(w) * types[id].hp * (id === 'k' ? 1 + Math.max(0, w - 20) * 0.026 : 1))
}
function spawn(g, id, d, v, phase) {
  const base = types[id],
    max = health(id, g.wave)
  const e = {
    id,
    num: g.serial++,
    d,
    x: pos(d).x,
    y: pos(d).y,
    max,
    hp: max,
    speed: base.speed * v,
    age: phase,
    blocked: 0,
    hidden: 0,
    healed: 0,
    armor: id === 'b' ? 14 : id === 'k' ? 9 : 0,
    hide: false,
    mark: 0,
    weak: 0,
    ice: 0,
    slow: 0,
    poison: 0,
    bleed: 0,
    freeze: 0,
    lock: 0,
  }
  g.enemies.push(e)
  return e
}
export const dist = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2
// Armor always lets at least 8% through. Mark and brittle multiply independently.
function hit(g, t, e, dmg, pierce = false) {
  if (e.hp <= 0 || (e.id === 't' && t.id === 'venom')) return
  if (!pierce && e.armor) e.blocked += Math.min(e.armor, dmg * 0.92)
  const amount =
    Math.max(dmg * 0.08, dmg - (pierce ? 0 : e.armor)) *
    (1 + (e.mark ? e.amp : 0)) *
    (1 + (e.weak ? e.brittle : 0))
  t.damage += Math.min(e.hp, amount)
  e.hp -= amount
  e.flash = g.clock
  if (e.hp <= 0) {
    e.killer = t
    t.kills++
    g.kills++
  }
}
function poison(t, e, dps, stack, melt, bloom) {
  if (e.id === 't') return
  if (!e.poison) e.doses = 0
  e.poison = e.id === 'r' ? 48 : 120
  e.doses = Math.min(4, e.doses + (stack ? 1 : 0)) || 1
  e.dps = Math.max(e.dps || 0, dps)
  e.melt ||= melt
  e.bloom ||= bloom
  e.toxin = t
}
export function chooseTarget(g, t) {
  const { id, focus } = t
  const deep = id === 'powder' && t.level === 3 && t.path === 1
  const r = radius(t) ** 2
  let target = null,
    score = -Infinity
  const heavy =
    focus === 2 ||
    (!focus && ((id === 'venom' && t.path === 0) || (id === 'tesla' && t.path === 1 && t.level === 3)))
  for (const e of g.enemies) {
    if (
      e.hp <= 0 ||
      dist(t, e) > r ||
      (e.hide && id !== 'sonar' && !deep) ||
      (id === 'powder' && e.id === 'r') ||
      (id === 'tesla' && e.id === 'j') ||
      (id === 'venom' && e.id === 't')
    )
      continue
    let priority = heavy ? e.hp : e.d
    if (focus === 3) priority = -e.hp
    else if (focus === 4) priority = -e.d
    else if ((focus === 5 && e.id === 'r') || (focus === 6 && e.id === 't')) priority += 10000
    else if (!focus && id === 'venom' && t.path !== 0 && e.poison > 15) priority -= 5000 + e.poison
    if (priority > score) {
      target = e
      score = priority
    }
  }
  return target
}
function fire(g, t, fx) {
  const q = chooseTarget(g, t)
  if (!q) return
  const { id, delay, power } = byId[t.id],
    top = t.level === 3
  const a = t.path === 0,
    b = t.path === 1
  const r = radius(t) ** 2
  t.cd += delay / (1 + t.boost)
  t.shots++
  t.angle = Math.atan2(q.y - t.y + 25, q.x - t.x)
  t.last = g.clock
  const aoe = (center, rad, fn, deep = false) => {
    for (const e of g.enemies) if (e.hp > 0 && (deep || !e.hide) && dist(center, e) <= rad * rad) fn(e)
  }
  if (id === 'rivet') {
    let n = a && (top || t.shots % 2 === 0) ? 2 : 1
    while (n-- && q.hp > 0) {
      hit(g, t, q, b && top && q.slow ? power * 3 : power)
      if (a && top && q.id !== 'k' && q.hp / q.max < 0.18) hit(g, t, q, q.hp, true)
    }
    if (b) {
      q.bleed = top ? 80 : 40
      q.bleedDps = Math.min((q.bleedDps || 0) + 4, 44)
      q.barbs = t
    }
    fx?.('bolt', t, q)
  } else if (id === 'powder') {
    const rad = a ? 93 : 73
    const scatter = []
    aoe(
      q,
      rad,
      (e) => {
        if (e.id === 'r') return
        const shell = e.id === 'b' || e.id === 'k'
        if (b) {
          e.armor = 0
          if (top && !e.lock) {
            e.freeze = 14
            e.lock = 75
          }
        }
        hit(g, t, e, b && shell ? power * 2 : power, true)
        if (a && e !== q) scatter.push(e)
      },
      b && top,
    )
    if (a) {
      for (const e of scatter.slice(0, 2)) {
        aoe(e, 50, (n) => {
          if (n.id !== 'r') hit(g, t, n, 25, true)
        })
        fx?.('spark', t, e)
      }
      if (top) g.zones.push({ x: q.x, y: q.y, t, age: 90 })
    }
    fx?.('boom', t, q, rad)
  } else if (id === 'frost') {
    const areas = [q]
    if (a && top)
      for (const e of g.enemies)
        if (
          areas.length < 3 &&
          !e.hide &&
          e.hp > 0 &&
          dist(e, t) <= r &&
          areas.every((f) => dist(e, f) > 60 ** 2)
        )
          areas.push(e)
    for (const f of areas) {
      aoe(f, 60, (e) => {
        e.slow = 60
        if (b) {
          if (t.shots % 3 === 0 && !e.lock) {
            e.freeze = 30
            e.lock = 80
          }
          if (top) {
            e.ice = 60
            e.chiller = t
          }
        }
        if (a) {
          e.weak = 60
          e.brittle = top ? 0.45 : 0.3
        }
        hit(g, t, e, power)
      })
      fx?.('snow', t, f, b && t.shots % 3 === 0)
    }
  } else if (id === 'tesla') {
    const surge = top && a && t.shots % 3 === 0
    const chain = []
    let current = q
    for (let i = 0; i < (b ? 2 : a ? (surge ? 9 : 5) : 3); i++) {
      chain.push(current)
      hit(
        g,
        t,
        current,
        power *
          (b && i === 0 ? 3 : 1) *
          (a && current.slow ? 1.4 : 1) *
          (surge || (b && top && current.mark) ? 2 : 1),
        b && i === 0,
      )
      let nearest = null,
        min = 112 ** 2
      for (const e of g.enemies)
        if (!e.hide && e.hp > 0 && e.id !== 'j' && !chain.includes(e)) {
          const d = dist(current, e)
          if (d <= min) {
            nearest = e
            min = d
          }
        }
      if (!nearest) break
      current = nearest
    }
    fx?.('arc', t, q, chain)
  } else if (id === 'venom') {
    const coat = (e) => poison(t, e, a ? 32 : 26, a, a && top, b && top)
    if (b) aoe(q, 68, coat)
    else coat(q)
    hit(g, t, q, power, true)
    fx?.('dart', t, q, b)
  } else {
    aoe(
      t,
      radius(t),
      (e) => {
        e.hide = false
        e.mark = 60
        e.amp = a && top ? 0.4 : 0.2
        if (b && top) e.suppress = 60
        if (e.id !== 'j') hit(g, t, e, power * (b ? (top ? 5 : 2.5) : 1))
      },
      true,
    )
    fx?.('pulse', t, q, radius(t))
  }
}
function leakReason(e) {
  if (e.healed > e.hp * 0.5) return 'Healed ' + Math.round(e.healed) + ' HP'
  if (e.blocked > 0) return 'Blocked ' + Math.round(e.blocked) + ' dmg'
  if (e.hidden > 30) return 'Hidden ' + (e.hidden / FPS).toFixed(1) + 's'
  if (e.hp === e.max) return 'Untouched'
  if (e.healed > 0) return 'Healed ' + Math.round(e.healed) + ' HP'
  if (e.id === 'f') return 'Split off a Puff'
  if (e.id === 'r') return 'Flew over blasts'
  if (e.id === 'j') return 'Resisted arcs'
  if (e.id === 't') return 'Venom immune'
  return Math.ceil(e.hp) + ' HP left'
}
// Effect callbacks are optional and read combat state without consuming game RNG.
// A tick resolves movement, zones, shots, chained deaths and finally leaks.
export function tick(g, fx) {
  if (!g.running) return
  const { queue } = g
  g.clock++
  while (g.i < queue.length && queue[g.i].time <= g.time) {
    const { id, v, phase } = queue[g.i++]
    const e = spawn(g, id, 0, v, phase)
    if (id === 'k') fx?.('boss', null, e)
  }
  g.time++
  for (const e of g.enemies) {
    e.age++
    if (e.mark) e.mark--
    if (e.suppress) e.suppress--
    if (e.slow) e.slow--
    if (e.weak) e.weak--
    if (e.ice) e.ice--
    if (e.lock) e.lock--
    if (e.freeze) e.freeze--
    e.hide = e.id === 's' && !e.mark && e.age % 120 < 90
    if (e.hide) e.hidden++
    if (e.bleed) {
      if (e.age % 6 === 0) hit(g, e.barbs, e, e.bleedDps / 5, true)
      if (!--e.bleed) e.bleedDps = 0
    }
    if (e.poison) {
      if (e.age % 6 === 0)
        hit(g, e.toxin, e, (e.doses * (e.dps + (e.melt ? Math.min(24, e.max * 0.007) : 0))) / 5, true)
      if (!--e.poison) {
        e.dps = 0
        e.bloom = false
        e.melt = false
      }
    }
    if (e.id === 't' && e.age % 45 === 0 && e.hp > 0) {
      let healed = false
      for (const n of g.enemies)
        if (n.id !== 't' && n.hp > 0 && n.hp < n.max && !n.poison && dist(e, n) < 135 ** 2) {
          const before = n.hp
          n.hp = Math.min(n.max, n.hp + Math.min(n.max * 0.09, e.max * 0.14) * (n.suppress ? 0.2 : 1))
          n.healed += n.hp - before
          healed = true
        }
      if (healed) fx?.('heal', e, e)
    }
    const speed = e.freeze ? 0 : e.slow ? (e.id === 'k' ? 0.84 : 0.64) : 1
    e.d += (e.speed * speed) / FPS
    const p = pos(e.d)
    e.x = p.x
    e.y = p.y
  }
  for (const z of g.zones) {
    if (--z.age % 10 === 0)
      for (const e of g.enemies) if (!e.hide && e.id !== 'r' && dist(e, z) < 75 ** 2) hit(g, z.t, e, 7, true)
  }
  if (g.zones.length) g.zones = g.zones.filter((z) => z.age)
  for (const t of g.towers) {
    if (t.cd > 0) t.cd--
    if (t.cd <= 0) fire(g, t, fx)
  }
  // A shatter can kill an earlier entry in the array. Resolve to a fixed point
  // before checking leaks so the last tower can still save the lighthouse.
  for (let dirty = true; dirty;) {
    dirty = false
    for (const e of g.enemies)
      if (e.hp <= 0 && !e.dead) {
        e.dead = true
        g.gold += e.id === 'k' ? 26 : e.id === 'f' ? 0 : 2
        fx?.('pop', e.killer, e)
        if (e.ice || e.bloom) {
          for (const n of g.enemies)
            if (n.hp > 0 && dist(e, n) < 84 ** 2) {
              if (e.ice) hit(g, e.chiller, n, e.max * 0.08, true)
              if (e.bloom) {
                hit(g, e.toxin, n, 80, true)
                poison(e.toxin, n, 40, false, false, true)
              }
              if (n.hp <= 0) dirty = true
            }
          fx?.('burst', e, e, e.ice)
        }
        if (e.id === 'p')
          for (let i = -1; i < 2; i++) spawn(g, 'f', Math.max(0, e.d + i * 25), 1 + i * 0.07, 0)
      }
  }
  let keep = 0
  for (const e of g.enemies)
    if (!e.dead) {
      if (e.d >= end && !g.over) {
        const loss = types[e.id].loss
        g.lives = Math.max(0, g.lives - loss)
        g.waveLeaks += loss
        g.leaks.push({
          wave: g.wave,
          id: e.id,
          hp: Math.ceil((e.hp / e.max) * 100),
          reason: leakReason(e),
          loss,
        })
        fx?.('leak', e, e, loss)
        if (!g.lives) {
          g.running = false
          g.over = true
        }
      } else g.enemies[keep++] = e
    }
  g.enemies.length = keep
  if (g.over) return
  if (!keep && g.i === queue.length) {
    g.running = false
    g.zones = []
    g.bonus = 62 + g.wave * 2
    g.gold += g.bonus
    if (g.wave === 30) {
      g.over = true
      g.won = true
    } else g.wave++
  }
}
export function play(seed, orders) {
  const g = state(seed)
  while (!g.over) {
    for (const o of orders) if (o.wave === g.wave) order(g, o)
    launch(g)
    while (g.running) tick(g)
  }
  return { wave: g.wave, lives: g.lives, won: g.won }
}
