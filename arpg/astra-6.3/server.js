import { createServer } from 'node:http'
import { readFileSync, mkdirSync, readdirSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { WebSocketServer } from 'ws'
import { kits, road, clamp, dist, walk, need, beasts, shrines, tollNames, vigils } from './public/shared.js'
const port = Number(process.argv[process.argv.indexOf('--port') + 1]) || 8000
const assets = new Map()
for (const file of readdirSync('public')) assets.set('/' + file, readFileSync('public/' + file))
for (const f of ['three.module.js', 'three.core.js'])
  assets.set('/' + f, readFileSync('node_modules/three/build/' + f))
const server = createServer((req, res) => {
  let path = req.url.split('?')[0]
  if (path == '/') path = '/index.html'
  if (!assets.has(path)) {
    res.writeHead(404)
    res.end()
    return
  }
  res.writeHead(200, {
    'Content-Type':
      (path.endsWith('.js') ? 'text/javascript' : path.endsWith('.css') ? 'text/css' : 'text/html') +
      '; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
  })
  res.end(assets.get(path))
})
mkdirSync('saves', { recursive: true })
const db = new DatabaseSync('saves/bell.db')
db.exec('PRAGMA journal_mode=WAL;CREATE TABLE IF NOT EXISTS heroes (token TEXT PRIMARY KEY, data TEXT)')
const write = db.prepare('INSERT OR REPLACE INTO heroes VALUES (?,?)'),
  read = db.prepare('SELECT data FROM heroes WHERE token=?')
function save(p) {
  write.run(p.token, JSON.stringify(p.d))
}
function checkpoint() {
  db.exec('BEGIN')
  for (let p of players.values()) save(p)
  db.exec('COMMIT')
}
let uid = 0,
  t = 0,
  tick = 0,
  sunrise = 0
const players = new Map(),
  mobs = new Map(),
  drops = new Map(),
  fields = [],
  events = []
const rand = Math.random,
  int = (n) => Math.floor(rand() * n),
  pick = (a) => a[int(a.length)],
  token = () => randomBytes(24).toString('hex')
const send = (p, data) => {
  if (p.ws.readyState === 1) p.ws.send(JSON.stringify(data))
}
const tell = (p, msg) => send(p, { msg })
const chat = (name, line, group) => {
  for (const p of players.values()) if (!group || group === p.party) send(p, { name, line, party: !!group })
}
const emit = (fx, x, y, args = {}) => events.push({ fx, x, y, ...args })
const active = (p) => p.hp > 0 && p.x >= 10.65
const nearby = (p, r) => Array.from(players.values()).filter((q) => q.hp > 0 && dist(p, q) <= r)
const enemies = (p, r) =>
  Array.from(mobs.values()).filter((q) => q.hp > 0 && dist(p, q) <= r + (q.k === 15 ? 1.2 : 0))
const same = (a, b) => a === b || (a.party && a.party === b.party)
function makeItem(s, r, l) {
  const names = [
    ['Iron', 'Briar', 'Meteor', 'Eclipse', 'Hymn'],
    ['Cape', 'Shroud', 'Cloak', 'Veil', 'Wings'],
    ['Helm', 'Laurel', 'Circlet', 'Crest', 'Halo'],
    ['Ring', 'Loop', 'Seal', 'Coil', 'Orbit'],
    ['Greaves', 'Treads', 'Boots', 'Steps', 'Spurs'],
  ]
  const prefixes = ['Dawn', 'Dusk', 'Fox', 'Stone', 'Storm', 'Blood', 'Wind', 'Star']
  const power = l + r * 1.7 + rand() * 2
  let attrs = {},
    main = [0, 1, 2, 3, 6][s]
  let pool = [0, 1, 2, 3, 4, 5, 6, 7]
  for (let i = 0; i <= Math.min(3, r); i++) {
    const id = i ? pick(pool) : main
    pool.splice(pool.indexOf(id), 1)
    attrs[id] = Math.ceil(
      (power * (0.72 + rand() * 0.46) + 2) * [1, 4, 1, 0.6, 0.8, 0.28, 0.6, 0.24][id] * (i ? 0.65 : 1)
    )
  }
  const suffix = Object.keys(attrs)
    .filter((a) => a != main)
    .pop()
  return {
    s,
    r,
    l,
    id: token().slice(0, 16),
    name: (r ? prefixes[suffix] + ' ' : 'Worn ') + names[s][r],
    a: attrs,
    value: Math.ceil((l + 3) * 1.7 ** r * 2),
    up: 0,
  }
}
const hasRelic = (p, slot) => p.d.eq[slot]?.r === 4
function stats(p) {
  const { c, eq, l } = p.d,
    a = [0, 0, 0, 5, 0, 0, 0, 0]
  for (let item of eq) if (item) for (let k in item.a) a[k] += item.a[k]
  p.max = [164, 117, 109][c] + (l - 1) * 17 + a[1]
  p.power = [21, 14, 22][c] + (l - 1) * 2 + a[0]
  p.speed = 5.74 * (1 + Math.min(0.4, a[6] / 100))
  p.a = a
  p.hp = Math.min(p.hp, p.max)
  p.dirty = true
}
function enter(ws, msg) {
  let d,
    key = typeof msg.token === 'string' && msg.token.length === 48 ? msg.token : null
  if (key) {
    const row = read.get(key)
    if (!row) return ws.send(JSON.stringify({ error: 'No saved hero here. Create a new one.' }))
    if ([...players.values()].some((p) => p.token === key))
      return ws.send(JSON.stringify({ error: 'This hero is already online.' }))
    d = JSON.parse(row.data)
  } else {
    const name = String(msg.name || '').trim()
    if (!/^[\p{L}\p{N} _'-]{1,16}$/u.test(name) || ![0, 1, 2].includes(msg.c))
      return ws.send(JSON.stringify({ error: 'Use 1–16 letters, numbers, spaces or dashes.' }))
    key = token()
    d = {
      name,
      c: msg.c,
      l: 1,
      xp: 0,
      gold: 0,
      kills: 0,
      boss: 0,
      marks: 0,
      points: 0,
      ranks: [0, 0, 0, 0, 0],
      eq: [makeItem(0, 0, 1), makeItem(1, 0, 1), null, null, null],
      bag: [],
      deaths: 0,
    }
  }
  d.vigils ??= 0
  d.depth ??= 0
  d.best ??= 0
  d.hunts ??= [d.marks, 0, 0, 0, 0, 0, 0]
  d.seals ??= [-1, -1, -1]
  const p = {
    ws,
    d,
    token: key,
    chain: 0,
    combo: 0,
    id: ++uid,
    x: rand() * 3 - 1.5,
    y: rand() * 4 - 2,
    hp: 1,
    mp: 100,
    face: 0,
    cd: Array(7).fill(0),
    dx: 0,
    dy: 0,
    seq: 0,
    guard: 0,
    haste: 0,
    slow: 0,
    immune: 0,
    lock: 0,
    party: 0,
    step: t,
    speak: -9,
    last: t,
  }
  p.display = d.name
  if ([...players.values()].some((a) => a.display.toLowerCase() === p.display.toLowerCase()))
    p.display += ' #' + p.id
  stats(p)
  p.hp = p.max
  players.set(p.id, p)
  ws.player = p
  save(p)
  send(p, { welcome: p.id, token: key, d })
  chat('', p.display + ' has entered Lantern Rest.')
}
function tradeEnd(p, msg) {
  if (!p.trade) return
  const q = p.trade.q
  for (const a of [p, q]) {
    a.trade = null
    send(a, { trade: null, msg })
  }
}
// Every offer revision requires two fresh confirmations.
function tradeUpdate(p) {
  const q = p.trade.q
  for (const a of [p, q]) {
    let view = (b) => ({
      id: b.id,
      rev: b.trade.rev,
      item: b.d.bag.find((i) => i.id === b.trade.item),
      gold: b.trade.gold,
      ok: b.trade.ok,
    })
    send(a, { trade: [view(a), view(a.trade.q)] })
  }
}
function leaveParty(p) {
  if (!p.party) return
  const rest = [...players.values()].filter((a) => a !== p && same(a, p))
  if (rest.length === 1) rest[0].party = 0
  p.party = 0
}
function social(p, m) {
  const q = players.get(m.id)
  if (m.op === 'inspect' && q) {
    const { c, l, eq, depth, kills, boss } = q.d
    send(p, {
      inspect: { name: q.display, c, l, eq, depth, kills, boss, id: q.id, max: q.max, power: q.power },
    })
    return
  }
  if (m.op === 'leave') {
    leaveParty(p)
    return
  }
  if (m.op === 'cancel') return tradeEnd(p, 'Trade closed.')
  if (m.op === 'offer' || m.op === 'agree') {
    if (!p.trade) return
    const a = p.trade,
      b = a.q.trade,
      r = a.q
    if (m.op === 'offer') {
      if (!Number.isSafeInteger(m.gold) || m.gold < 0 || m.gold > p.d.gold) return
      a.item = p.d.bag.find((i) => i.id === m.item)?.id
      a.gold = m.gold
      a.ok = b.ok = false
      a.rev = b.rev = ++uid
    } else {
      if (m.rev !== a.rev) return tradeUpdate(p)
      a.ok = true
      if (b.ok) {
        if (!a.item && !b.item && !a.gold && !b.gold) return tradeEnd(p, 'Nothing offered.')
        for (const u of [p, r]) {
          let z = u.trade
          if (
            z.gold > u.d.gold ||
            (z.item && !u.d.bag.some((i) => i.id === z.item)) ||
            u.d.bag.length - Number(!!z.item) + Number(!!z.q.trade.item) > 24
          )
            return tradeEnd(p, 'Check pack space and gold.')
        }
        // Compute both packs from the same view, then persist them atomically.
        const changes = [p, r].map((hero) => {
          const own = hero.trade
          const other = own.q.trade
          const bag = hero.d.bag.filter((i) => i.id !== own.item)
          if (other.item) bag.push(own.q.d.bag.find((i) => i.id === other.item))
          return { hero, data: { ...hero.d, bag, gold: hero.d.gold - own.gold + other.gold } }
        })
        db.exec('BEGIN')
        try {
          for (const { hero, data } of changes) write.run(hero.token, JSON.stringify(data))
          db.exec('COMMIT')
        } catch (err) {
          db.exec('ROLLBACK')
          console.error('Trade storage error', err)
          return tradeEnd(p, 'Trade could not be saved. Both players kept their offers.')
        }
        for (const { hero, data } of changes) {
          hero.d = data
          hero.dirty = true
        }
        return tradeEnd(p, 'Exchange complete.')
      }
    }
    return tradeUpdate(p)
  }
  if (!q || q === p) return
  const bartering = m.op === 'trade'
  if (bartering || m.op === 'invite') {
    if (t - p.lastInvite < 0.32) return tell(p, 'One moment before the next request.')
    p.lastInvite = t
    if (bartering && (p.trade || q.trade || p.x >= 10 || q.x >= 10))
      return tell(p, 'Both traders must be free in town.')
    if (!bartering && q.party) return tell(p, 'Already in a company.')
    q.invite = { id: p.id, bartering, until: t + 24 }
    send(q, { invite: p.id, bartering, from: p.display })
    tell(p, 'Request sent to ' + q.display + '.')
  } else if (
    m.op === 'accept' &&
    p.invite?.id === q.id &&
    p.invite.until > t &&
    p.invite.bartering === m.bartering
  ) {
    p.invite = null
    if (m.bartering) {
      if (p.trade || q.trade || p.x >= 10 || q.x >= 10) return
      for (const u of [p, q]) u.trade = { q: u === p ? q : p, gold: 0, ok: false, rev: ++uid }
      p.trade.rev = q.trade.rev
      tradeUpdate(p)
    } else if (!p.party) {
      if (q.party && [...players.values()].filter((a) => a.party === q.party).length >= 6)
        return tell(p, 'Company full.')
      p.party = q.party = q.party || ++uid
      chat('', p.display + ' joined the company.', p.party)
    }
  }
}
function grab(p) {
  for (const [id, a] of drops)
    if (a.owner === p.id && dist(a, p) < 2.6) {
      if (p.d.bag.length >= 24) {
        if (!(t - p.full < 4)) {
          p.full = t
          tell(p, 'Pack full. Sell in town or salvage an item.')
        }
        return
      }
      p.d.bag.push(a.item)
      p.dirty = true
      drops.delete(id)
      send(p, { loot: a.item })
    }
}
function message(p, m) {
  const d = p.d
  switch (m.op) {
    case 'move':
      if (!Number.isFinite(m.x) || !Number.isFinite(m.y) || Math.abs(m.x) > 1 || Math.abs(m.y) > 1) return
      p.dx = m.x
      p.dy = m.y
      p.seq = Number.isSafeInteger(m.seq) ? m.seq : 0
      p.last = t
      if (p.dx || p.dy) p.home = 0
      break
    case 'cast':
      if (
        p.hp > 0 &&
        Number.isInteger(m.i) &&
        m.i >= 0 &&
        m.i <= 6 &&
        Number.isFinite(m.x) &&
        Math.abs(m.x) < 1e4 &&
        Number.isFinite(m.y) &&
        Math.abs(m.y) < 1e4
      )
        cast(p, m)
      break
    case 'recall':
      if (p.hp > 0 && p.x >= 10 && !p.home) {
        p.home = t + 1.55
        p.dx = p.dy = 0
        emit('recall', p.x, p.y)
      }
      break
    case 'travel':
      if (p.hp > 0 && p.x < 10 && [1, 2, 3].includes(m.i) && d.marks & (1 << (m.i - 1))) {
        tradeEnd(p, 'Trade closed.')
        ;[p.x, p.y] = shrines[m.i]
        p.immune = t + 2
        p.dx = p.dy = 0
        emit('arrival', p.x, p.y)
      }
      break
    case 'take':
      if (p.hp > 0) grab(p)
      break
    case 'vigil': {
      const a = lamps.find((a) => dist(a, p) < 3.2)
      if (a && active(p) && a.until <= t && !a.wave) {
        a.wave = 1
        a.next = t + 0.8
        a.until = t + 47
        a.who.clear()
        chat(
          '',
          p.display +
            ' lit the ' +
            a.name +
            '. Join the vigil in ' +
            ['Honeywood', 'the Violet Cairns', 'Cinder Abbey'][a.z] +
            '.'
        )
        emit('level', a.x, a.y)
      }
      break
    }
    case 'depth':
      if (p.x < 10 && Number.isInteger(m.i) && m.i >= 0 && m.i <= d.best) {
        d.depth = m.i
        p.dirty = true
        tell(p, 'Current toll  ·  ' + tollNames[m.i])
      }
      break
    case 'seal':
      if ([0, 1, 2].includes(m.i) && d.marks & (1 << m.i) && [0, 1].includes(m.choice)) {
        if (d.seals[m.i] !== -1 && p.x >= 10) return tell(p, 'Change a blessing in town.')
        d.seals[m.i] = m.choice
        p.dirty = true
      }
      break
    case 'respec':
      if (!p.trade && p.x < 10 && d.gold >= 45 && d.ranks.some((v) => v)) {
        d.gold -= 45
        d.points += d.ranks.reduce((a, b) => a + b, 0)
        d.ranks.fill(0)
        p.dirty = true
      }
      break
    case 'buy': {
      const cost = 40 + d.l * 6
      if (!p.trade && p.x < 10 && [0, 1, 2, 3, 4].includes(m.i)) {
        if (d.gold < cost) return tell(p, 'Not enough gold.')
        if (d.bag.length >= 24) return tell(p, 'Your pack is full.')
        const a = makeItem(m.i, 2, d.l)
        a.value = Math.min(a.value, Math.floor(cost / 2))
        d.gold -= cost
        d.bag.push(a)
        p.dirty = true
        send(p, { loot: a })
      }
      break
    }
    case 'sellWorn':
      if (p.x < 10 && !p.trade) {
        for (let a of d.bag) if (a.r <= 1 && !a.up) d.gold += a.value
        d.bag = d.bag.filter((a) => a.r > 1 || a.up)
        p.dirty = true
      }
      break
    case 'rank':
      if (d.points > 0 && [0, 1, 2, 3, 4].includes(m.i) && d.ranks[m.i] < 5) {
        d.points--
        d.ranks[m.i]++
        p.dirty = true
      }
      break
    case 'gear': {
      if (p.trade || !p.hp) return
      const at = d.bag.findIndex((i) => i.id === m.id)
      if (at < 0) return
      const item = d.bag[at]
      if (m.action === 'equip') {
        let old = d.eq[item.s]
        d.eq[item.s] = item
        d.bag.splice(at, 1)
        if (old) d.bag.push(old)
        stats(p)
      } else if (m.action === 'forge' && p.x < 10 && item.up < 5) {
        const cost = item.value * (item.up + 1)
        if (d.gold < cost) return tell(p, 'Not enough gold.')
        d.gold -= cost
        for (let k in item.a) item.a[k] += Math.ceil(item.a[k] * 0.12)
        item.up++
      } else if (m.action === 'sell') {
        d.gold += p.x < 10 ? item.value : Math.ceil(item.value * 0.35)
        d.bag.splice(at, 1)
      }
      p.dirty = true
      break
    }
    case 'strip':
      if (!p.trade && d.bag.length < 24 && d.eq.some((i) => i?.id && i.id === m.id)) {
        const i = d.eq.findIndex((a) => a?.id === m.id)
        d.bag.push(d.eq[i])
        d.eq[i] = null
        stats(p)
      }
      break
    case 'chat':
      if (typeof m.line === 'string' && m.line.trim() && t - p.speak > 0.6) {
        p.speak = t
        chat(p.display, m.line.trim().slice(0, 160), m.party ? p.party : 0)
      }
      break
    default:
      social(p, m)
  }
}
const wss = new WebSocketServer({ server, maxPayload: 2048, perMessageDeflate: false })
wss.on('connection', (ws, req) => {
  if (
    req.headers.origin &&
    req.headers.origin !== 'http://' + req.headers.host &&
    req.headers.origin !== 'https://' + req.headers.host
  )
    return ws.close()
  ws.rate = 0
  ws.alive = true
  ws.on('error', () => ws.terminate())
  ws.on('pong', () => (ws.alive = true))
  ws.on('message', (raw) => {
    if (++ws.rate > 240) return ws.terminate()
    try {
      const m = JSON.parse(raw)
      if (!m || typeof m.op !== 'string') return
      if (!ws.player) {
        if (m.op === 'join') enter(ws, m)
      } else message(ws.player, m)
    } catch (err) {
      if (!(err instanceof SyntaxError || err instanceof TypeError)) console.error('Message error', err)
    }
  })
  ws.on('close', () => {
    const p = ws.player
    if (!p) return
    tradeEnd(p, 'Trade closed.')
    leaveParty(p)
    save(p)
    players.delete(p.id)
    for (const [id, a] of drops) if (a.owner === p.id) drops.delete(id)
    chat('', p.display + ' has departed.')
  })
})
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) {
      ws.terminate()
      continue
    }
    ws.alive = false
    ws.ping()
  }
}, 30000)
const baseHP = (k) => Math.round(beasts[k][1] * [1.4, 1.96, 2.66, 1.93][Math.floor(k / 5)])
function spawn(k, x, y, leader = false, minion = false) {
  const m = {
    k,
    x,
    y,
    bx: x,
    by: y,
    id: ++uid,
    leader,
    hp: baseHP(k),
    face: 3,
    stun: 0,
    cd: 0,
    hits: new Map(),
    phase: 1,
    cycle: 0,
    minion,
  }
  m.max = m.hp
  mobs.set(m.id, m)
  return m
}
for (let j = 0; j < 3; j++) {
  for (let lane of [-1, 0, 1])
    for (let i = 0; i < 3; i++) {
      let x = 17 + 32 * j + 9 * i,
        y = lane ? lane * (12 + Math.sin(x) * 2) : road(x)
      let chief = i === 2 || (lane && i === 1)
      spawn(j * 5 + (chief ? 4 : (i + 1 + j) % 4), x, y, chief)
      for (let d of [-1, 1])
        spawn(j * 5 + ((i + (d > 0 ? 2 : 0) + j + (lane ? 1 : 0)) % 4), x + 1.6 * d, y + (lane || 1) * 2.3)
      if (lane || j > 0) spawn(5 * j + ((i + 3) % 4), x - 0.9, y - 2)
    }
}
spawn(15, 112, 0, true)
const lamps = vigils.map(([x, y, name], i) => ({
  x,
  y,
  name,
  i,
  z: Math.floor(i / 2),
  until: 0,
  wave: 0,
  next: 0,
  who: new Map(),
}))
function updateVigils() {
  for (let a of lamps) {
    if (!a.wave) continue
    const standing = nearby(a, 6.65).filter(active)
    if (a.until <= t) {
      for (let [id, m] of mobs) if (m.lamp === a) mobs.delete(id)
      for (let p of standing) tell(p, 'Vigil lost. Try again in a moment.')
      a.wave = 0
      a.until = t + 20
      continue
    }
    if (!standing.length) continue
    for (let p of standing) a.who.set(p.id, (a.who.get(p.id) || 0) + 1)
    if (a.next > t) continue
    let remaining = [...mobs.values()].filter((m) => m.lamp === a && m.hp > 0).length
    if (remaining > 0) continue
    if (a.wave === 4) {
      for (let p of standing) {
        if (a.who.get(p.id) < 15) continue
        const d = p.d,
          first = !(d.vigils & (1 << a.i))
        d.vigils |= 1 << a.i
        d.gold += 70 * (a.z + 1)
        p.dirty = true
        const id = ++uid,
          item = makeItem(int(5), first && a.z === 2 ? 4 : 3, 5 + a.z * 6 + 3 * d.depth)
        drops.set(id, { x: a.x, y: a.y, id, item, owner: p.id, end: t + 75 })
        tell(p, 'Vigil complete  ·  +' + 70 * (a.z + 1) + ' gold')
      }
      emit('arrival', a.x, a.y)
      a.wave = 0
      a.until = t + 88
      continue
    }
    const count = 3 + a.wave + Math.min(4, standing.length - 1)
    for (let j = 0; j < count; j++) {
      const angle = (j * 2 * Math.PI) / count + a.wave
      const k = 5 * a.z + ((j + a.wave) % 4)
      const m = spawn(k, a.x + 4.3 * Math.sin(angle), a.y + 4.3 * Math.cos(angle), false, true)
      m.lamp = a
      m.hp = m.max = Math.round(m.hp * (1 + a.wave * 0.46))
      m.cd = t + 0.65
      emit('strike', m.x, m.y, { r: 0.88, kind: 'summon' })
    }
    a.next = t + 3
    a.wave++
  }
}
function reward(m) {
  let group = new Set()
  for (let [id, at] of m.hits) {
    const q = players.get(id)
    if (q && t - at < 16 && dist(q, m) < 20) {
      group.add(q)
      if (q.party) for (const v of nearby(q, 14)) if (same(q, v)) group.add(v)
    }
  }
  const k = m.k,
    z = Math.floor(k / 5) + 1
  for (let p of group) {
    const d = p.d
    d.kills++
    if (hasRelic(p, 1) && p.hp > 0) p.hp = Math.min(p.max, p.hp + p.max * 0.03)
    const mult = nearby(p, 11).some((q) => p !== q && same(p, q)) ? 1.25 : 1
    let xp = Math.round((m.leader ? 58 : 19) * z * mult * (m.minion ? 0.4 : 1)),
      gold = 2 + int(5 * z) + (m.leader ? 10 * z : 0)
    gold = Math.ceil(gold * (1 + 0.26 * d.depth))
    xp = Math.ceil(xp * (1 + 0.25 * d.depth))
    d.gold += gold
    if (d.l < 25) {
      d.xp += xp
      while (d.xp >= need(d.l) && d.l < 25) {
        d.xp -= need(d.l)
        d.l++
        d.points++
        stats(p)
        if (p.hp) p.hp = p.max
        p.mp = 100
        emit('level', p.x, p.y, { id: p.id, l: d.l })
      }
    }
    if (m.leader) {
      if (!(d.marks & (1 << (z - 1))))
        tell(p, k === 15 ? 'The sun is free. A new cycle begins.' : 'Bell rekindled. Town passage unlocked.')
      d.marks |= 1 << (z - 1)
      d.hunts[d.depth] |= 1 << (z - 1)
      if (k === 15) d.boss++
      if (d.hunts[d.depth] === 15 && d.depth === d.best && d.best < tollNames.length - 1) {
        d.best++
        tell(p, 'New toll unlocked  ·  ' + tollNames[d.best] + '  ·  J')
      }
    }
    send(p, { kill: k, xp, gold })
    if (m.leader || d.kills === 1 || rand() < (m.minion ? 0.15 : 0.43)) {
      const roll = rand() + d.depth * 0.018 + z * 0.026 + (m.leader ? 0.19 : 0)
      let r = k === 15 ? 4 : roll > 1.19 ? 4 : roll > 1.01 ? 3 : roll > 0.77 ? 2 : roll > 0.37 ? 1 : 0
      const item = makeItem(int(5), r, Math.max(1, Math.min(d.l + 2, 6 * z) + int(3) - 1 + d.depth * 3))
      const id = ++uid
      drops.set(id, {
        id,
        owner: p.id,
        item,
        x: m.x + rand() * 1.4 - 0.7,
        y: m.y + rand() * 1.4 - 0.7,
        end: t + 75,
      })
    }
    p.dirty = true
  }
  if (k === 15) sunrise = t + 35
  if (k === 15)
    chat(
      '',
      'Veyr has fallen. The morning belongs to ' +
        [...group]
          .map((p) => p.display)
          .slice(0, 5)
          .join(', ') +
        '.'
    )
}
function hit(p, m, power, stun = 0) {
  if (m.hp <= 0 || m.ward > t) return
  let crit = rand() < Math.min(0.8, p.a[3] / 100 + (t < p.haste ? 0.25 : 0))
  const dmg = Math.max(1, Math.round(power * 0.69 ** p.d.depth * (crit ? 1.85 : 1) * (0.91 + rand() * 0.18)))
  if (crit && hasRelic(p, 3)) p.mp = Math.min(100, p.mp + 3)
  m.hits.set(p.id, t)
  m.hp = Math.max(0, m.hp - dmg)
  if (m.k === 15 && m.phase < 3 && m.hp <= m.max * (1 - m.phase * 0.33)) {
    m.hp = Math.floor(m.max * (1 - m.phase * 0.33))
    m.ward = t + 1.91
    m.tell = null
  }
  if (p.hp > 0) p.hp = Math.min(p.max, p.hp + dmg * Math.min(0.19, p.a[5] / 100))
  if (stun && m.k !== 15) {
    m.stun = t + stun * (m.leader ? 0.45 : 1)
    m.tell = null
  }
  emit('hit', m.x, m.y, { id: m.id, d: dmg, crit, by: p.id })
  if (!m.hp) {
    m.tell = null
    m.back = t + (m.k === 15 ? 28 : m.leader ? 18 : clamp(14 - players.size * 0.3, 3.2, 13))
    emit('fall', m.x, m.y, { k: m.k, id: m.id })
    reward(m)
    if (m.minion) mobs.delete(m.id)
  }
}
function harm(p, d, kind) {
  if (!active(p) || p.immune > t) return
  let n = Math.max(
    1,
    Math.round(
      ((d * (1 + 0.29 * p.d.depth) * (0.9 + rand() * 0.2) * 80) / (80 + p.a[2] + (p.d.c === 0 ? 16 : 0))) *
        (p.guard > t ? 0.34 : 1)
    )
  )
  p.hp = Math.max(0, p.hp - n)
  if (kind === 'snare') p.slow = t + 2
  emit('hurt', p.x, p.y, { d: n, id: p.id })
  if (!p.hp) {
    p.queued = null
    p.d.deaths++
    p.dirty = true
    p.revive = t + 4
    p.home = 0
    emit('fall', p.x, p.y, { id: p.id, k: -1 })
  }
}
// Input magnitude never multiplies the server-owned displacement.
function move(p, x, y, r) {
  const n = Math.max(Math.hypot(x, y), 1e-8)
  walk(p, p.x + (x / n) * r, p.y + (y / n) * r)
}
function cast(p, { x, y, i, target }) {
  if (p.home > t || p.cd[i] > t + 0.17) return
  if (p.cd[i] > t || (p.lock > t && i < 5)) {
    if (i > 0) p.queued = { i, x, y, target, until: t + 0.32 }
    return
  }
  const c = p.d.c,
    rank = p.d.ranks[i] || 0,
    skill = kits[c][i],
    cost = skill?.[1] || 0
  if (i === 6) {
    if (p.hp === p.max) return
    p.hp = Math.min(p.max, p.hp + p.max * 0.57)
    p.cd[6] = t + 15
    if (p.d.seals[0] === 1) p.guard = t + 4
    emit('flask', p.x, p.y)
    return
  }
  if (i === 5) {
    if (dist(p, { x, y }) < 0.01) return
    if (p.d.seals[0] === 0) {
      p.mp = Math.min(100, p.mp + 22)
      p.haste = Math.max(p.haste, t + 1)
    }
    emit('dash', p.x, p.y, { tx: x, ty: y, c })
    move(p, x - p.x, y - p.y, 3.55)
    p.immune = t + 0.43
    p.cd[5] = t + (hasRelic(p, 4) ? 1.69 : 2.6)
    if (hasRelic(p, 2)) p.cd[4] -= 1
    p.lock = t + 0.12
    return
  }
  if (p.mp < cost || (p.x < 10.65 && i !== 3)) return
  const haste = 1 + Math.min(0.75, p.a[4] / 100) + (p.haste > t ? 0.35 : 0)
  const range = skill[3]
  let list = enemies(p, range),
    dest = { x, y },
    nearest = list.sort((a, b) => dist(dest, a) - dist(dest, b))[0]
  let aim = list.find((a) => a.id === target) || nearest
  if (!i && !aim) return
  if (aim && (i === 0 || dist(dest, aim) < 3 || target === aim.id)) dest = { x: aim.x, y: aim.y }
  let len = dist(dest, p)
  if (len > range) {
    dest.x = p.x + ((dest.x - p.x) * range) / len
    dest.y = p.y + ((dest.y - p.y) * range) / len
  }
  const origin = { x: p.x, y: p.y }
  let a = (p.face = Math.atan2(dest.x - p.x, dest.y - p.y))
  let dmg = p.power * (1 + rank * 0.19)
  if (i === 0 && hasRelic(p, 0) && ++p.combo % 6 === 0) dmg *= 3
  if (i === 0 && p.d.seals[1] === 0 && ++p.chain % 4 === 0) dmg *= 2
  if (i && p.d.seals[1] === 1 && aim && aim.hp < aim.max * 0.5) dmg *= 1.22
  if (i === 3 && p.d.seals[2] === 0) p.cd[1] = t
  if (i === 4 && p.d.seals[2] === 1) p.hp = Math.min(p.max, p.hp + p.max * 0.24)
  p.lock = t + (i ? 0.25 : 0.14) / haste
  p.cd[i] = t + (skill[2] / haste) * (1 - (i ? rank * 0.033 : 0))
  p.mp = Math.min(100, p.mp - cost + (i ? 0 : [8, 6, 9][c]))
  let fx = { id: p.id, c, i, a, tx: dest.x, ty: dest.y }
  if (i === 3) {
    for (const q of nearby(p, range)) {
      if (!c) q.guard = t + 5 + rank * 0.5
      if (c === 1) q.haste = t + 5 + rank * 0.5
      if (c === 2) q.hp = Math.min(q.max, q.hp + q.max * 0.4 + dmg * 0.9)
      emit('bless', q.x, q.y, { c })
    }
    if (!c) p.taunt = t + 5
  } else if (c === 0) {
    if (i === 2) move(p, dest.x - p.x, dest.y - p.y, Math.min(6, Math.max(0, dist(dest, p) - 0.7)))
    for (const m of i === 2 ? enemies(p, 3.1) : list) {
      let cos = Math.cos(a - Math.atan2(m.x - p.x, m.y - p.y))
      if (i || cos > -0.18 || dist(p, m) < 1.3)
        hit(p, m, dmg * [1, 2.3, 1.7, 0, 4.4][i], [0, 0.25, 1.4, 0, 2][i])
    }
  } else if (i === 4) {
    fields.push({ ...dest, c, p, n: 4, at: t, dmg: dmg * (c === 1 ? 1.66 : 1.42) })
  } else if (c === 1) {
    if (!i) hit(p, aim, dmg)
    if (i === 1)
      for (const m of list)
        if (Math.cos(a - Math.atan2(m.x - p.x, m.y - p.y)) > 0.55 || dist(m, p) < 2) hit(p, m, 2.45 * dmg)
    if (i === 2) for (const m of enemies(dest, 3.2)) hit(p, m, dmg * 1.6, 2.7)
  } else {
    if (!i) {
      hit(p, aim, dmg)
      let next = enemies(aim, 3.8).find((m) => m !== aim)
      if (next) {
        hit(p, next, 0.6 * dmg)
        fx.nx = next.x
        fx.ny = next.y
      }
    }
    if (i === 1) for (const m of enemies(dest, 3.6)) hit(p, m, dmg * 2.4)
    if (i === 2) for (const m of list) hit(p, m, dmg * 1.3, 2)
  }
  emit('cast', origin.x, origin.y, fx)
}
function danger(m, x, y, r, delay, dmg, kind, inner = 0) {
  fields.push({ m, x, y, r, at: t + delay, dmg, kind, inner })
}
function act(m, prey) {
  const [, , , dmg, , cd, delay, r, kind] = beasts[m.k],
    phase = m.phase
  m.cycle++
  m.cd = t + cd - (phase - 1) * 0.29
  let lock = ['bite', 'smash', 'snare', 'drain'].includes(kind)
  m.tell = { x: lock ? m.x : prey.x, y: lock ? m.y : prey.y, at: t + delay, r, dmg, kind }
  if (kind === 'volley' || kind === 'boss') {
    const targets = nearby(m, 12).filter(active).slice(0, 6)
    for (const a of targets) if (a !== prey) danger(m, a.x, a.y, 1.85, 1.25, dmg * 0.65, 'pool')
    if (phase >= 2) {
      if (m.cycle % 2 === 0) {
        danger(m, m.x, m.y, 10, 1.55, dmg * 1.3, 'eclipse', 3.6)
        emit('roar', m.x, m.y, { phase })
      } else
        for (let i = 0; i < 8; i++) {
          let a = (i * Math.PI) / 4 + t
          danger(m, m.x + Math.sin(a) * 5, m.y + Math.cos(a) * 5, 1.8, 1.55, dmg, 'pool')
        }
      if (phase === 3) danger(m, m.x, m.y, 4, 2.45, dmg, 'smash')
    }
  }
}
function strike(m, a) {
  const { x, y, r, dmg, kind, inner } = a
  if (kind === 'rush') {
    m.x = clamp(x, 11, 122)
    m.y = y
  }
  if (kind === 'spawn' && m.cycle % 2 === 1 && mobs.size < 160) spawn(7, m.x + 1, m.y, false, true)
  if (kind === 'mend') for (let u of enemies(m, 6)) if (u !== m) u.hp = Math.min(u.max, u.hp + 22)
  for (let p of nearby({ x, y }, r + 0.15)) {
    if (inner && dist(a, p) < inner) continue
    harm(p, dmg, kind)
    if (kind === 'drain') m.hp = Math.min(m.max, m.hp + 9)
  }
  emit('strike', x, y, { r, kind, ox: m.x, oy: m.y })
  if (kind === 'pool' && !a.residue)
    fields.push({ ...a, m, r: r * 0.8, dmg: dmg * 0.5, at: t + 1.2, residue: true })
}
function updateEnemy(m, dt) {
  if (!m.hp) {
    if (m.back < t) {
      m.x = m.bx
      m.y = m.by
      m.hp = m.max = baseHP(m.k)
      m.hits.clear()
      m.phase = 1
      m.cycle = 0
      m.scaled = false
      m.stun = 0
      m.cd = t + 0.85
    }
    return
  }
  if (t < m.stun) return
  if (m.tell) {
    if (t >= m.tell.at) {
      strike(m, m.tell)
      m.tell = null
    }
    return
  }
  let prey,
    best = 1e4
  const boss = m.k === 15,
    pack = nearby(m, boss ? 14 : 10).filter(active)
  for (let p of pack) {
    let n = dist(m, p)
    if (n > (boss ? 12 : m.leader ? 8.3 : 7) && !m.hits.has(p.id)) continue
    const score = n - (p.taunt > t ? 8 : 0)
    if (score < best) {
      best = score
      prey = p
    }
  }
  if (!prey || dist(m, { x: m.bx, y: m.by }) > 13) {
    if (m.minion && !prey && !m.lamp) return mobs.delete(m.id)
    if (dist(m, { x: m.bx, y: m.by }) > 0.3) move(m, m.bx - m.x, m.by - m.y, dt * 3.7)
    if (!prey) {
      m.hp = Math.min(m.max, m.hp + dt * m.max * 0.08)
      if (m.hp >= m.max) {
        m.phase = 1
        m.hits.clear()
        m.scaled = false
      }
    }
    return
  }
  if (!m.scaled || (boss && m.scaledCount < pack.length)) {
    m.scaled = true
    const add = Math.round(
      baseHP(m.k) * Math.min(boss ? 17 : 4, Math.max(0, pack.length - 1) * (boss ? 1.89 : 0.92))
    )
    m.scaledCount = pack.length
    const max = m.lamp ? m.max + add : baseHP(m.k) + add
    m.hp = Math.ceil((m.hp * max) / m.max)
    m.max = max
  }
  if (boss && m.phase < 3 && m.hp / m.max <= 1 - m.phase * 0.33) {
    m.phase++
    m.cd = t + 1.45
    m.cycle = 1
    emit('roar', m.x, m.y, { phase: m.phase })
    for (let i of [-1, 1]) spawn(m.phase === 2 ? 10 : 13, m.x + 3 * i, m.y + 2, false, true)
    danger(m, m.x, m.y, 5.3, 1.22, 63, 'smash')
    if (m.phase === 3) {
      for (let j = 0; j < 10; j++) {
        const a = (j * Math.PI) / 5
        danger(m, m.x + Math.cos(a) * 8, m.y + Math.sin(a) * 8, 1.65, 1.24, 44, 'pool')
      }
    }
  }
  let [, , speed, , range] = beasts[m.k]
  m.face = Math.atan2(prey.x - m.x, prey.y - m.y)
  let n = dist(prey, m)
  if (n < range && t > m.cd) act(m, prey)
  else if (n > range * 0.76) move(m, prey.x - m.x, prey.y - m.y, speed * dt)
  else if (range > 5 && n < 3 && !boss) move(m, m.x - prey.x, m.y - prey.y, dt * speed * 0.65)
  for (let b of mobs.values())
    if (b !== m && b.hp && Math.abs(b.x - m.x) < 1.3 && dist(b, m) < (boss ? 1.35 : 0.95))
      move(m, m.x - b.x, m.y - b.y, dt * 1.6)
  m.x = Math.max(10.8, m.x)
}
const round = (n) => Math.round(100 * n) / 100
// Broadcast public actor state. Private drops, inventory and cooldowns go only to the owner.
function snapshot() {
  const trials = lamps.map((a) => [Math.max(0, Math.ceil(a.until - t)), a.wave])
  const people = [...players.values()].map((p) => ({
    id: p.id,
    x: round(p.x),
    y: round(p.y),
    f: round(p.face),
    hp: Math.ceil(p.hp),
    max: p.max,
    c: p.d.c,
    name: p.display,
    l: p.d.l,
    party: p.party,
    look: [...p.d.eq.map((i) => (i ? i.r : -1)), p.d.best],
    depth: p.d.depth,
    v: round(p.v),
    guard: p.guard > t,
    haste: p.haste > t,
    slow: p.slow > t,
    immune: p.immune > t,
  }))
  const danger = (a) => ({
    x: round(a.x),
    y: round(a.y),
    r: a.r,
    left: round(a.at - t),
    kind: a.kind,
    inner: a.inner,
  })
  const monsters = [...mobs.values()]
    .filter((m) => m.hp)
    .map((m) => ({
      id: m.id,
      x: round(m.x),
      y: round(m.y),
      f: round(m.face),
      hp: Math.ceil(m.hp),
      max: m.max,
      k: m.k,
      b: m.leader,
      phase: m.phase,
      ward: m.ward > t,
      tell: m.tell ? danger(m.tell) : undefined,
      stun: m.stun > t,
    }))
  for (let p of players.values()) {
    if (p.ws.bufferedAmount > 128000) continue
    const close = (a) => Math.abs(p.x - a.x) < 25 && Math.abs(p.y - a.y) < 23
    send(p, {
      t: round(t),
      trials,
      dawn: Math.max(0, round(sunrise - t)),
      seq: p.seq,
      people,
      monsters: monsters.filter(close),
      events: events.filter(close),
      fields: fields.filter(close).map((a) => ({ ...danger(a), c: a.c })),
      drops: [...drops.values()].filter((a) => a.owner === p.id),
      cd: p.cd.map((v) => Math.max(0, round(v - t))),
      mp: Math.floor(p.mp),
      power: p.power,
      a: p.a,
      home: p.home > t ? round(p.home - t) : 0,
      dead: p.revive > t ? round(p.revive - t) : 0,
      d: p.dirty ? p.d : undefined,
    })
    p.dirty = false
  }
  events.length = 0
}
function step() {
  t = ++tick / 30
  if (tick % 30 === 0) for (const ws of wss.clients) ws.rate = 0
  if (!players.size) return
  const dt = 1 / 30
  for (const p of players.values()) {
    p.v = p.speed * (t < p.slow ? 0.5 : 1) * (t < p.haste ? 1.2 : 1)
    if (p.hp <= 0 && t < p.revive) continue
    if (p.queued && p.queued.until < t) p.queued = null
    if (p.queued && t >= p.lock && t >= p.cd[p.queued.i]) {
      const request = p.queued
      p.queued = null
      cast(p, request)
    }
    if (!p.hp || (p.home && p.home <= t)) {
      p.hp = p.max
      p.mp = 100
      p.x = 0
      p.y = 0
      p.dx = p.dy = p.home = 0
      emit('arrival', p.x, p.y)
    }
    if (t - p.last < 0.4 && (p.dx || p.dy)) {
      move(p, p.dx, p.dy, dt * p.v)
      if (t > p.lock) p.face = Math.atan2(p.dx, p.dy)
    }
    p.hp = Math.min(p.max, p.hp + p.max * (p.x < 10 ? 0.34 : 0.008) * dt)
    p.mp = Math.min(100, p.mp + dt * (7 + p.a[7]))
    if (p.trade && p.x >= 10) tradeEnd(p, 'Left town.')
    if (tick % 4 === 0) grab(p)
  }
  if (tick % 3 === 0) updateVigils()
  for (const m of mobs.values()) updateEnemy(m, dt)
  for (let i = fields.length - 1; i >= 0; i--) {
    const a = fields[i]
    if ((a.m && !a.m.hp) || (a.p && (!active(a.p) || !players.has(a.p.id)))) {
      fields.splice(i, 1)
      continue
    }
    if (t < a.at) continue
    if (a.m) strike(a.m, a)
    else {
      emit('pulse', a.x, a.y, { c: a.c })
      for (const m of enemies(a, 4.7)) hit(a.p, m, a.dmg, 0.25)
      if (--a.n) {
        a.at = t + 0.7
        continue
      }
    }
    fields.splice(i, 1)
  }
  for (let [id, a] of drops) if (a.end < t) drops.delete(id)
  if (tick % 2 === 0) snapshot()
  if (tick % 60 === 0) checkpoint()
}
let last = performance.now()
setInterval(() => {
  const now = performance.now()
  last = Math.max(last, now - 250)
  while (now - last >= 1000 / 30) {
    last += 1000 / 30
    step()
  }
}, 8)
for (const s of ['SIGTERM', 'SIGINT'])
  process.on(s, () => {
    console.log('Stopping on ' + s)
    checkpoint()
    process.exit()
  })
server.listen(port, '0.0.0.0', () => console.log('Bellwake on ' + port))
