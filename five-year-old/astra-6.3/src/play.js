import { randGen, clamp, mix, smooth, tau, pi, sin, cos, abs, min, max } from './art.js'
import { worlds, layout, bed } from './worlds.js'
import { kind } from './toys.js'

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const ballNear = (a, b, r) => Math.abs(a.x - b.x) <= r && distance(a, b) < r
const acts = {
  berry: ['kiss', 'heart'],
  donut: ['wheel', 'donut'],
  chilli: ['rocket', 'star'],
  ice: ['sneeze', 'snow'],
  banana: ['slide', 'banana'],
  melon: ['spit', 'drop'],
  soda: ['float', ''],
  corn: ['pop', 'poof'],
  cookie: ['big', 'cookie'],
  broccoli: ['stink', 'broccoli'],
  carrot: ['bounce', 'bunny'],
  lolly: ['twirl', 'lolly'],
  grapes: ['tiny', 'grapes'],
  apple: ['hiccup', 'apple'],
  cherries: ['chorus', 'note'],
  cupcake: ['party', 'heart'],
  pineapple: ['shimmy', 'pineapple'],
  lemon: ['sour', 'star'],
}
const no = () => {}
const base = { fx: no, ribbon: no, sound: no }
function wave(t) {
  return sin(pi * clamp(t))
}
function bump(t) {
  return 1 - (2 * clamp(t) - 1) ** 2
}
// Worn toys turn a short face tap into the pony's own trick.
const tricks = {
  crown: ['bow', 'star'],
  bow: ['kiss', 'heart'],
  party: ['party', 'note'],
  flower: ['grow', 'daisy'],
  pirate: ['sail', 'fish'],
  headphones: ['shimmy', 'note'],
  beanie: ['sneeze', 'snow'],
  witch: ['frog', 'frog'],
  tophat: ['magic', 'bunny'],
  sundae: ['stink', 'sundae'],
  cactus: ['wheel', 'cactus'],
  halo: ['fly', 'star'],
  propeller: ['hover', 'poof'],
  cowboy: ['gallop', 'note'],
  tiara: ['twirl', 'snow'],
  snail: ['tiny', 'snail'],
}
// All positions here are stage coordinates, independent of canvas pixel density.
export class Play {
  constructor(w, h, seed, events = base) {
    this.r = randGen(seed)
    this.events = events
    this.time = 0
    this.played = 0
    this.world = 0
    this.change = 10
    this.storm = -9
    this.cloudX = 0
    this.cloudY = 0
    this.lastTouch = -1
    this.lastSong = -10
    this.worlds = worlds.map(() => [0, 0, 0, 0])
    this.queue = []
    this.party = [0, 1, 2].map((i) => ({
      i,
      task: '',
      started: -10,
      food: '',
      hat: null,
      hatTime: -6,
      held: null,
      boing: -2,
      stamp: -1,
      focus: 0,
      mood: -5,
    }))
    this.orbs = []
    this.flights = []
    this.slots = [0, 1, 2, 3].map((i) => ({ i, birth: -3 }))
    this.hands = new Map()
    this.sun = {}
    this.cloud = {}
    this.hint = { start: 3, index: 0, level: 0 }
    this.serial = 0
    this.nextVisit = 208
    this.mobile = Array(7).fill(-60)
    this.resize(w, h)
    this.setToys()
    this.step(0)
    for (let i = 0; i < 7; i++) this.ambient(true)
  }
  get resting() {
    return this.world === bed || this.played >= 1013
  }
  resize(w, h) {
    if (this.layout) {
      const items = [...this.orbs, ...this.flights]
      for (let o of items) {
        o.x *= w / this.w
        o.y *= h / this.h
        if (o.fromX !== undefined) {
          o.fromX *= w / this.w
          o.fromY *= h / this.h
        }
      }
    }
    this.layout = layout(w, h)
    this.w = w
    this.h = h
    this.party.forEach((p, i) => {
      let a = this.layout.party[i]
      p.x = a.x
      p.y = p.baseY = a.y
      p.scale = a.scale
      p.dx = 0
      p.dy = 0
      p.lean = 0
      p.tilt = 0
      p.turn = a.turn
    })
    this.step(0)
  }
  setToys() {
    if (this.world === bed) return
    for (let s of this.slots) {
      let b = worlds[this.world],
        idx = this.worlds[this.world][s.i]
      s.id =
        s.i === 0 || s.i === 3
          ? b.snacks[(idx % 3) * 2 + (s.i === 3 ? 1 : 0)]
          : s.i === 1
            ? b.hats[idx % b.hats.length]
            : b.critters[idx % b.critters.length]
    }
  }
  act(p, id, food = '') {
    p.task = id
    p.started = this.time
    p.food = food
  }
  sound(k, pitch = 1, variant = 0) {
    this.events.sound(k, pitch, variant, this.world)
  }
  fx(type, x, y, n = 1, item = '') {
    this.serial++
    this.events.fx(type, x, y, n, item)
  }
  trail(a, b, r) {
    this.serial++
    this.events.ribbon(a.x, a.y, b.x, b.y, r)
  }
  after(sec, fn) {
    this.queue.push({ at: this.time + sec, fn })
  }
  toss(x, y, id = '', size = 0.463, vx = 0, vy = 3, life = 6, style = 'float') {
    const o = { x, y, id, r: size, birth: this.time, vx, vy, life, style, seed: this.r() * tau }
    if (this.orbs.length >= 39) this.orbs.shift()
    this.orbs.push(o)
    return o
  }
  ambient(initial = false) {
    const a = this.r() > 0.5 ? 1 : -1
    let x = (0.126 + this.r() * (this.w / 2 - 0.321)) * a
    let y = initial ? 0.5 + this.r() * this.h * 0.84 : -0.016
    if (!initial && this.world === bed) y = 0.3
    let o = this.toss(x, y, '', 0.158 + this.r() * 0.256, 0.14 * a, 0.42 + this.r() * 0.15, 19, 'air')
    if (initial) o.birth -= 0.561
  }
  pop(o, soft = false) {
    const i = this.orbs.indexOf(o)
    if (i < 0) return
    this.orbs.splice(i, 1)
    this.fx(soft ? 'puff' : 'pop', o.x, o.y, o.r, o.id)
    if (!soft) {
      this.sound(o.id && kind(o.id) === 'pet' ? 'pet' : 'pop', 0.76 + this.r() * 0.58, o.id)
      if (o.rain) this.magic(o)
      if (o.id) {
        const p = this.nearest(o.x, o.y)
        p.boing = this.time
        p.mood = this.time + 0.674
        this.fx('fling', o.x, o.y, 0.58, o.id)
      }
    }
  }
  nearest(x, y) {
    let p = this.party[0],
      score = Infinity
    for (let a of this.party) {
      let d = Math.hypot(a.x - x, a.y + 1.84 * a.scale - y)
      if (d < score) {
        p = a
        score = d
      }
    }
    return p
  }
  mouth(p) {
    return {
      x: p.x + p.scale * (1.326 * sin(p.turn) - sin(p.tilt) * 1.92),
      y: p.y + p.scale * (1.546 + 1.77 * p.stretch),
    }
  }
  ready(p, x, y) {
    let dx = (x - p.x) / p.scale,
      dy = (y - p.y) / p.scale
    let d = this.layout.party[p.i].turn
    return (
      (dy > -0.43 && dy < 2.288 && abs(dx) < 1.38) ||
      Math.hypot(dx - sin(p.turn) * 0.73, (dy - 2.482) * 0.79) < 1.747 ||
      Math.hypot(dx + 2.43 * sin(d), dy - 1.47) < 0.984
    )
  }
  target(x, y) {
    let k = { x, y }
    if (ballNear(this.sun, k, 1.265)) return { type: 'sun' }
    if (ballNear(this.cloud, k, 1.29)) return { type: 'cloud' }
    if (this.world !== bed) {
      let slot = this.slots.reduce((a, b) => (distance(k, a) < distance(k, b) ? a : b))
      if (ballNear(slot, k, slot.r * 1.19)) return { type: 'gift', slot }
    }
    if (this.visit && ballNear(k, this.visit, 1.061)) return { type: 'visitor' }
    let buddy = this.party.find((p) => p.pet && ballNear(p.pet, k, 0.741 * p.scale))
    if (buddy) return { type: 'buddy', buddy }
    let orb = null,
      best = 1.05
    for (let o of this.orbs) {
      let d = distance(o, k) / max(0.515, o.r * 1.28)
      if (d < best) {
        best = d
        orb = o
      }
    }
    if (orb && orb.style !== 'air' && (orb.id || orb.r > 0.43)) return { type: 'orb', orb }
    let pony = this.nearest(x, y)
    if (this.ready(pony, x, y) && pony.held === null) {
      if (pony.hat && y > pony.y + 3.43 * pony.scale && abs(x - pony.x) < 1.352 * pony.scale)
        return { type: 'worn', wearer: pony }
      return { type: 'pony', pony }
    }
    if (orb) return { type: 'orb', orb }
    return { type: 'air' }
  }
  down(key, x, y) {
    if (this.hands.has(key)) this.up(key, x, y)
    const t = this.time
    this.lastTouch = t
    let hit = this.target(x, y)
    const a = {
      ...hit,
      key,
      x,
      y,
      ox: x,
      oy: y,
      start: t,
      last: t,
      sample: t,
      len: 0,
      dist: 0,
      drag: false,
      next: t + 0.284,
    }
    this.hands.set(key, a)
    if (this.resting && !(this.world === bed && a.type === 'sun')) {
      a.type = 'rest'
      this.soothe(x, y)
      return
    }
    switch (a.type) {
      case 'sun':
        this.travel()
        this.fx('pop', x, y, 1.22)
        break
      case 'cloud':
        this.conduct()
        this.fx('pop', x, y, 1.03)
        break
      case 'visitor':
        a.id = this.visit.id
        this.visit = null
        this.fx('love', x, y, 0.751)
        this.sound('pop', 1.13)
        break
      case 'buddy': {
        let b = a.buddy.pet
        b.key = key
        a.carried = b
        this.fx('love', x, y, 0.714)
        this.sound('pet', 1.1, b.id)
        break
      }
      case 'orb':
        this.pop(a.orb)
        break
      case 'worn': {
        a.kind = 'hat'
        a.id = a.wearer.hat
        a.wearer.hat = null
        a.wearer.boing = t
        this.fx('pop', x, y, 0.811)
        this.sound('pop', 1.177)
        break
      }
      case 'gift': {
        let s = a.slot
        a.id = s.id
        a.kind = kind(s.id)
        a.slotX = s.x
        a.slotY = s.y
        s.birth = t
        this.worlds[this.world][s.i]++
        this.setToys()
        this.fx('pop', s.x, s.y, 1)
        this.sound('pop', 0.9 + s.i * 0.11)
        if (a.kind === 'pet') {
          this.sound('pet', 1, a.id)
          a.chain = Array.from({ length: 5 }, () => ({ x: s.x, y: s.y }))
        }
        break
      }
      case 'pony': {
        const p = a.pony
        p.held = key
        p.stamp = t
        p.grabX = x - p.x
        p.grabY = y - p.y
        p.mood = t + 0.489
        a.butt =
          y < p.y + p.scale * 1.736 ||
          (x - p.x) * Math.sign(this.layout.party[p.i].turn) < -p.scale * 0.94
        this.act(p, 'grab')
        this.fx(a.butt ? 'pop' : 'love', x, y, 0.63)
        this.sound(a.butt ? 'squeak' : 'sing', 1, p.i)
        break
      }
      default:
        this.draw(x, y)
    }
    if (this.hands.size > 1) {
      let b = [...this.hands.values()].find((b) => b !== a)
      if (b && distance(a, b) > 0.1) this.fx('love', x, y, 0.57)
    }
  }
  move(key, x, y) {
    let a = this.hands.get(key)
    if (!a) return
    let t = this.time,
      k = { x, y },
      d = distance(k, a)
    if (d < 0.007) return
    this.lastTouch = t
    a.last = t
    a.len += d
    a.dist += d
    if (!a.drag && Math.hypot(x - a.ox, y - a.oy) > 0.13) a.drag = true
    this.trail(a, k, this.resting ? 0.081 : a.type === 'pony' ? 0.389 : 0.254)
    if (!this.resting) {
      if (a.dist > 0.562) {
        a.dist = 0
        this.fx('dust', x, y, 0.42)
        if (a.type !== 'gift' && this.r() < (a.type === 'pony' ? 0.24 : 0.47)) {
          this.toss(x, y, '', 0.186 + this.r() * 0.268, this.r() * 2 - 1, 1.27 + this.r(), 4)
          this.sound('harp', 0.5 + y / this.h)
        }
      }
      if (a.type !== 'gift' && a.type !== 'cloud') {
        // Sweep pop with a wide line, even if events arrive far apart.
        let vx = x - a.x,
          vy = y - a.y
        for (let i = this.orbs.length - 1; i >= 0; i--) {
          let o = this.orbs[i]
          if (t - o.birth < 0.354) continue
          let f = clamp(((o.x - a.x) * vx + (o.y - a.y) * vy) / (d * d))
          if (Math.hypot(o.x - a.x - vx * f, o.y - a.y - vy * f) < o.r + 0.236) this.pop(o)
        }
      }
    } else if (t - a.sample > 0.22) {
      a.sample = t
      this.soothe(x, y)
    }
    a.x = x
    a.y = y
  }
  up(key, x, y) {
    let a = this.hands.get(key)
    if (!a) return
    if (Math.hypot(x - a.ox, y - a.oy) > 0.068) this.move(key, x, y)
    const t = this.time,
      p = a.pony
    this.hands.delete(key)
    this.lastTouch = t
    if (p && p.held === key) p.held = null
    if (this.resting) return
    if (a.type === 'visitor') {
      let p = this.nearest(x, y)
      p.visited = t
      p.guest = a.id
      this.fx('star', p.x, p.y + 1.53, 1.226, a.id)
      if (a.id === 'star') {
        this.act(p, 'twirl')
        this.toot(p, 1.236, 'star')
        this.sound('travel')
      } else if (a.id === 'lamb') {
        this.act(p, 'bounce')
        this.befriend(p, a)
        this.sound('rest')
      } else {
        this.act(p, 'fly')
        this.sound('hat')
      }
    } else if (a.type === 'buddy') {
      if (a.carried.key !== key) return
      const p = a.buddy,
        b = p.pet
      if (!b) return
      b.key = null
      let other = this.nearest(x, y)
      if (a.drag && p !== other && this.ready(other, x, y)) {
        p.pet = other.pet
        other.pet = b
        this.fx('pop', x, y, 0.819)
      } else {
        b.at = t
        p.boing = t + 0.114
        this.babyHop(b)
      }
    } else if (a.type === 'worn') {
      if (!a.drag) this.fx('fling', x, y, 0.714, a.id)
      else
        this.flights.push({
          x,
          y,
          fromX: x,
          fromY: y,
          start: t,
          p: this.nearest(x, y),
          id: a.id,
          kind: 'hat',
        })
    } else if (a.type === 'gift') {
      let target = this.nearest(a.x, a.y)
      if (a.chain) {
        if (a.drag && this.ready(target, a.x, a.y)) {
          this.befriend(target, a)
        } else this.parade(a)
        return
      }
      if (!a.drag) {
        let selected =
          this.party.find((p) => p.held !== null) ||
          this.party.filter((p) => t - p.stamp < 2.5 && p.stamp >= 0).sort((a, b) => b.stamp - a.stamp)[0]
        if (selected) target = selected
        else if (a.slot.i === 1) target = this.party[1]
      }
      const startX = a.drag ? a.x : a.slotX,
        startY = a.drag ? a.y : a.slotY
      this.flights.push({
        x: startX,
        y: startY,
        fromX: startX,
        fromY: startY,
        start: t,
        p: target,
        id: a.id,
        kind: a.kind,
      })
    } else if (p) {
      if (a.butt || t - a.start > 0.422 || a.drag) {
        p.power = clamp((t - a.start) * 0.685 + a.len * 0.047)
        this.act(p, 'toot')
        this.toot(p, 0.664 + p.power * 0.607, '')
      } else {
        this.perform(p)
      }
    }
  }
  draw(x, y) {
    this.fx('pop', x, y, 0.561)
    this.toss(x, y, '', 0.462 + this.r() * 0.295, this.r() * 2 - 1, 1.6 + this.r() * 2, 7.69)
    this.sound('harp', 0.68 + y / this.h)
  }
  soothe(x, y) {
    this.fx('whisper', x, y, 0.505, this.r() > 0.45 ? 'star' : 'heart')
    const chime = clamp(Math.round(x / (this.w * 0.0952)) + 3, 0, 6)
    if (y > this.h - 4) this.mobile[chime] = this.time
    this.sound('rest', 0.62 + y / this.h, chime)
    const p = this.nearest(x, y)
    p.dream = this.time
  }
  babyHop(b) {
    this.fx('star', b.x, b.y, 0.594)
    for (let j = -1; j <= 1; j++) this.toss(b.x, b.y, b.id, 0.366, j * 2.63, 3.117, 3.648)
  }
  befriend(p, a) {
    if (p.pet) this.fx('fling', p.pet.x, p.pet.y, 0.56, p.pet.id)
    p.pet = { id: a.id, x: a.x, y: a.y, at: this.time }
    this.fx('love', a.x, a.y, 1.053)
    p.boing = this.time
    p.mood = this.time + 0.614
    this.sound('pet', 1.194, a.id)
  }
  perform(p) {
    if (!p.hat) {
      this.act(p, 'sing')
      this.fx('fling', p.x, p.y + 2.916 * p.scale, 0.671, 'note')
      return
    }
    let [action, id] = tricks[p.hat]
    let n = p.i === 2 ? -1 : 1
    this.act(p, action)
    if (action === 'stink') {
      this.toot(p, 1.186, id)
      this.after(0.532, () => {
        if (p.task === 'stink') this.toot(p, 0.744, id)
      })
    } else if (action === 'frog') {
      this.fx('toot', p.x, p.y + 1.293, 1.27, 'poof')
      this.sound('croak')
      this.after(2.159, () => {
        if (p.task === 'frog') {
          this.fx('toot', p.x, p.y + 1.293, 1.261, 'poof')
          this.sound('hat', 1, p.i)
        }
      })
    } else if (action === 'magic') {
      for (let j = -1; j <= 1; j++)
        this.after((j + 1) * 0.167, () => {
          this.fx('fling', p.x + j * 0.833, p.y + 2.04 * p.scale, 1.034, 'bunny')
          this.sound('pet', 1 + 0.136 * j, 'bunny')
        })
    } else if (action === 'grow') {
      for (let j = -3; j <= 3; j++)
        this.after((j + 3) * 0.116, () => {
          this.fx('bloom', p.x + j * 0.714, p.y - 0.89, 0.971, 'daisy')
          this.sound('harp', 0.876 + (j + 3) * 0.101)
        })
    } else if (action === 'shimmy' || action === 'gallop') {
      for (let i = 0; i < 7; i++)
        this.after(i * 0.252, () => {
          this.fx('fling', p.x + 1.161 * n * (i % 2 ? 1 : -1), p.y + 1.863, 0.612, 'note')
          this.sound(action === 'gallop' ? 'hoof' : 'sing', 1 + (i % 2) * 0.25, (i + p.i) % 3)
        })
    } else {
      this.fx('star', p.x, p.y + 3.544 * p.scale, 0.934, id)
      for (let j = -1; j <= 1; j++)
        this.toss(p.x + n * 0.61, p.y + 1.529, id, 0.467, j * 3.71, 3.992, 3.824)
      this.sound(action === 'sneeze' ? 'burp' : 'hat', 1, p.i)
    }
  }
  parade(a) {
    let x = a.x,
      y = a.y
    this.fx('pop', x, y, 0.84)
    this.sound('pet', 1.23, a.id)
    for (let j = 0; j < 7; j++) {
      let angle = (tau * j) / 7
      let from = a.drag ? a.chain[min(j, 4)] : a
      let o = this.toss(
        from.x,
        from.y,
        a.id,
        j === 0 ? 0.729 : 0.555,
        cos(angle) * 4.76,
        sin(angle) * 4.13 - 1.663,
        9,
        'pet'
      )
      o.index = j
    }
    this.party.forEach((p) => (p.boing = this.time + 0.131 * p.i))
  }
  arrive(f) {
    let p = f.p,
      t = this.time
    if (f.kind === 'hat') {
      p.hat = f.id
      p.hatTime = t
      this.act(p, 'wear')
      this.fx('star', f.x, f.y, 1.073)
      this.sound('hat', 1, p.i)
    } else {
      this.act(p, 'chew', f.id)
      this.fx('taste', f.x, f.y, 0.553, f.id)
      this.sound('eat', 1, p.i)
    }
  }
  toot(p, r, item, spit = false) {
    let i = p.i,
      d = i === 2 ? -1 : 1
    let x = spit ? this.mouth(p).x : p.x - p.scale * d * 1.045
    let y = p.y + (spit ? 1.63 : 0.943) * p.scale
    this.fx('toot', x, y, r, item || 'poof')
    this.sound(spit ? 'burp' : 'toot', r, i)
    let n = Math.round(3 + r * 3)
    for (let j = 0; j < n; j++) {
      let angle = this.r() * pi * 1.29 - 0.667
      let dir = (spit ? 1 : -1) * d
      this.toss(
        x,
        y,
        j % 2 === 0 ? item : '',
        0.248 + this.r() * 0.245 * r,
        dir * (0.78 + cos(angle) * 2.63) * r,
        1.063 + sin(angle) * 3.66 * r,
        4.8
      )
    }
  }
  surprise(p) {
    const [action, id] = acts[p.food]
    this.act(p, action, p.food)
    this.toot(
      p,
      action === 'rocket' ? 1.55 : action === 'stink' ? 1.36 : 1,
      id,
      ['float', 'spit', 'sneeze', 'hiccup'].includes(action)
    )
    if (action === 'party' || action === 'chorus') {
      for (let buddy of this.party)
        if (p !== buddy)
          this.after(0.17 + 0.12 * buddy.i, () => {
            if (buddy.held === null) {
              this.act(buddy, 'sing')
              this.sound('sing', 1, buddy.i)
              this.fx('fling', buddy.x, buddy.y + 2, 1, id)
            }
          })
    }
    if (action === 'party') this.conduct()
    if (action === 'pop' || action === 'hiccup' || action === 'stink')
      for (let j = 1; j <= 2; j++)
        this.after(j * 0.432, () => {
          if (p.task === action) this.toot(p, 1 - j * 0.186, id, action === 'hiccup')
        })
  }
  // The falling objects keep the character of the place they came from.
  sprinkle(x, y) {
    const o = this.toss(x, y, worlds[this.world].shower, 0.485, this.r() * 2 - 1, -1, 9, 'rain')
    o.rain = true
  }
  magic(o) {
    let p = this.nearest(o.x, o.y)
    switch (this.world) {
      case 0:
        this.fx('star', o.x, o.y, 1.047, 'star')
        this.sound('hat')
        break
      case 1:
        for (let i = -1; i <= 1; i++)
          this.toss(o.x, o.y, i === 0 ? 'octo' : 'fish', 0.451, 3.25 * i, 3.079, 3.21)
        this.sound('pet', 0.871, 'whale')
        break
      case 2:
        this.fx('star', o.x, o.y, 0.934, 'lolly')
        this.babyHop({ x: o.x, y: o.y, id: 'cupcake' })
        break
      case 3:
        this.fx('toot', o.x, o.y, 1.139, 'star')
        if (p.held === null) this.act(p, 'hover')
        this.sound('travel')
        break
      case 4:
        for (let i = -1; i <= 1; i++)
          this.fx('bloom', o.x + i * 0.683, o.y - 0.913, 0.72, i === 0 ? 'bee' : 'daisy')
        this.sound('pet', 1.085, 'bee')
        break
      case 5:
        if (p.held === null) this.act(p, 'frog')
        this.fx('star', p.x, p.y + 1.52, 1.14, 'bat')
        this.sound('croak')
        break
      case 6:
        this.fx('toot', o.x, o.y, 0.953, 'snow')
        if (p.held === null) this.act(p, 'sneeze')
        this.sound('burp')
        break
      case 7:
        this.fx('star', o.x, o.y, 0.93, 'note')
        this.toot(p, 0.827, 'note')
        break
    }
  }
  conduct() {
    const t = this.time
    this.storm = t
    this.sound('cloud')
    const order = [0, 1, 2, 1, 0, 2, 2, 1, 0]
    for (let j = 0; j < order.length; j++) {
      this.after(j * 0.312, () => {
        if (this.storm !== t) return
        let p = this.party[order[j]]
        p.boing = this.time
        this.sound('choir', j % 4 === 3 ? 1.501 : 1, p.i)
        this.fx('fling', p.x, p.y + 2.61 * p.scale, 0.6, 'note')
        if (this.cloudHeld) this.sprinkle(this.cloud.x, this.cloud.y - 0.36)
        else for (let a of [-1, 1]) this.sprinkle(this.r() * 0.46 * this.w * a, this.h * 0.912)
      })
    }
  }
  travel() {
    if (this.change < 0.577) return
    const end = this.world === bed
    this.change = 0
    if (end) this.played = 0
    this.sound(end ? 'wake' : 'travel')
    this.after(0.361, () => {
      this.swap(end ? 0 : (this.world + 1) % bed)
      this.party.forEach((p, i) => {
        p.boing = this.time + 0.118 * i
      })
    })
  }
  swap(n) {
    this.orbs.length = 0
    this.world = n
    this.storm = -10
    this.slots.forEach((s, i) => (s.birth = this.time + 0.058 * i))
    this.setToys()
    for (let i = 0; i < 5; i++) this.ambient()
  }
  sleep() {
    this.queue.length = this.flights.length = 0
    for (let a of this.hands.values()) {
      a.type = 'rest'
      a.pony = null
    }
    this.party.forEach((p) => {
      p.hat = null
      p.pet = null
      p.guest = null
      p.held = null
      this.act(p, 'sleep')
    })
    this.nextVisit = 208
    this.visit = null
    this.swap(bed)
    this.sound('sleep')
  }
  step(dt) {
    this.time += dt
    this.change += dt
    let t = this.time
    if (this.world !== bed && ((t - this.lastTouch < 12 && this.lastTouch >= 0) || this.played > 1001))
      this.played += dt
    this.visitors()
    if (this.played >= 1020 && this.world !== bed) this.sleep()
    for (let j = 0; j < this.queue.length; ) {
      let e = this.queue[j]
      if (e.at <= t) {
        this.queue.splice(j, 1)
        e.fn()
      } else j++
    }
    for (let i = 0; i < 4; i++) {
      const s = this.slots[i],
        slot = this.layout.slots[i],
        a = t * 1.43 + i * 1.96
      s.x = slot.x + 0.078 * cos(a)
      s.y = slot.y + 0.133 * sin(a)
      let t0 = t - s.birth
      s.r = slot.r
      s.size = slot.r * (smooth((t0 - 0.089) * 2.4) + 0.131 * wave((t0 - 0.28) * 3.1))
    }
    for (let [id, friend] of [
      ['sun', this.sun],
      ['cloud', this.cloud],
    ]) {
      const j = id === 'sun' ? 1 : -1
      friend.x = this.layout[id].x - 0.079 * sin(t * 1.78 + j)
      friend.y = this.layout[id].y + 0.085 * sin(t * 2.163 + j)
    }
    this.cloudHeld = false
    for (let a of this.hands.values()) {
      if (a.type === 'cloud' && a.drag) {
        this.cloudHeld = true
        this.cloudX = a.x - this.cloud.x
        this.cloudY = a.y - this.cloud.y
      }
    }
    if (!this.cloudHeld) {
      this.cloudX *= Math.exp(-dt * 7.8)
      this.cloudY *= Math.exp(-dt * 7.8)
    }
    this.cloud.x += this.cloudX
    this.cloud.y += this.cloudY
    let attention = null
    for (let a of this.hands.values()) {
      attention = a
      if (t > a.next) {
        a.next = t + 0.348
        if (this.resting) this.soothe(a.x, a.y)
        else if (a.type === 'cloud') {
          this.sprinkle(a.x, a.y)
          let buddy = this.nearest(a.x, a.y)
          buddy.boing = this.time
          this.sound('choir', 1, buddy.i)
        } else if (a.type === 'buddy') {
          this.fx('love', a.x, a.y, 0.48)
          this.sound('pet', 0.794 + this.r() * 0.226, a.carried.id)
        } else if (a.type === 'pony') {
          this.fx('love', a.x, a.y, 0.63)
          this.sound('squeak', 0.963 + 0.256 * clamp(t - a.start))
        } else if (a.type !== 'gift') this.draw(a.x, a.y)
        else this.fx('dust', a.x, a.y, 0.56)
      }
      if (a.chain) {
        let lead = a
        for (let j = 0; j < a.chain.length; j++) {
          let o = a.chain[j],
            w = 1 - Math.exp(-dt * 6)
          o.x = mix(o.x, lead.x, w)
          o.y = mix(o.y, lead.y, w)
          lead = o
        }
      }
    }
    for (let j = this.flights.length - 1; j >= 0; j--) {
      let f = this.flights[j],
        p = f.p,
        hat = f.kind === 'hat'
      let dest = hat ? { x: p.x, y: p.y + 3.844 * p.scale } : this.mouth(p)
      let w = clamp((t - f.start) * 2.18)
      let old = { x: f.x, y: f.y }
      f.x = mix(f.fromX, dest.x, smooth(w))
      f.y = mix(f.fromY, dest.y, smooth(w)) + wave(w) * 0.547
      f.size = 0.786 * (1 - 0.764 * w ** 3)
      if (!hat) p.focus = t + 0.083
      if (!attention) attention = f
      if (w === 1) {
        this.arrive(f)
        this.flights.splice(j, 1)
      } else if (dt > 0) this.trail(old, f, 0.18)
    }
    this.hinting(t)
    for (let i = 0; i < 3; i++) {
      let p = this.party[i]
      this.animate(p, dt, attention)
      if (p.pet) {
        let b = p.pet,
          hand = this.hands.get(b.key),
          d = i === 2 ? -1 : 1
        let x = hand ? hand.x : p.x + 1.042 * d * p.scale
        let y = hand
          ? hand.y
          : p.y +
            (0.116 + 0.566 * abs(sin(t * 3.35 + i)) ** 3 + 0.975 * wave((t - b.at) * 1.287)) * p.scale
        b.x = mix(b.x, x, 1 - Math.exp(-dt * (hand ? 26 : 9)))
        b.y = mix(b.y, y, 1 - Math.exp(-dt * (hand ? 26 : 8)))
      }
    }
    for (let j = this.orbs.length - 1; j >= 0; j--) this.float(this.orbs[j], dt)
    if (this.orbs.length < 10 && this.r() < dt * 1.14) this.ambient()
  }
  // The day has a different wildlife at dawn, afternoon, dusk and bedtime.
  visitors() {
    if (this.world === bed) return
    let u = this.played
    if (u > this.nextVisit && u < 993) {
      let id = u < 449 ? 'butterfly' : u < 695 ? 'balloon' : u < 910 ? 'star' : 'lamb'
      this.visit = { at: this.time, id, d: this.r() > 0.5 ? -1 : 1, size: 0.001, x: 0, y: -1 }
      this.nextVisit = u + 26 + this.r() * 7
    }
    let v = this.visit
    if (!v) return
    let a = this.time - v.at,
      w = a / 11
    let old = { x: v.x, y: v.y }
    v.x = (w - 0.5) * (this.w + 1.36) * v.d
    v.y = this.layout.tall
      ? this.h * 0.681 + sin(a * 1.619) * 1.266
      : 1.036 + 0.424 * sin(a * 1.981) + 1.174 * abs(cos(w * pi * 3)) ** 5
    v.size = 0.894 * smooth(a * 2) * smooth((11 - a) * 2)
    if (v.id === 'star' && a > 0.09) this.trail(old, v, 0.119)
    if (w > 1) this.visit = null
  }
  hinting(t) {
    let h = this.hint
    h.demo = 0
    if (t - this.lastTouch < 3.7 || this.world === bed || this.played > 998 || this.hands.size) {
      h.level = 0
      h.start = t
      return
    }
    if (t > h.start + 4.31) {
      h.index = (h.index + 1) % 7
      h.start = t
    }
    let a = t - h.start
    let o = [
      this.slots[0],
      this.party[1],
      this.slots[2],
      this.sun,
      this.slots[1],
      this.cloud,
      this.slots[3],
    ][h.index]
    h.level = wave(a / 2.81)
    h.x = o.x
    h.y = o.y + (o.i === 1 && o.baseY ? 1.497 : 0)
    if (o.id && a > 0.671 && a < 2.483) {
      const p = this.party[h.index === 4 ? 1 : h.index === 0 ? 0 : 2]
      const dest = h.index === 4 ? { x: p.x, y: p.y + 3.86 } : this.mouth(p)
      let u = clamp((a - 0.671) / 1.812)
      h.demo = wave(u)
      h.dx = mix(o.x, dest.x, smooth(u)) + sin(u * pi) * 0.723
      h.dy = mix(o.y, dest.y, smooth(u)) + 0.416 * sin(u * pi)
      if (h.index !== 4) p.focus = t + 0.071
    }
    if (h.level > 0.84 && t - this.lastSong > 3.5) {
      this.lastSong = t
      this.fx('dust', h.x, h.y, 0.816)
      this.party[h.index % 3].boing = t
      this.party[h.index % 3].mood = t + 0.683
    }
  }
  float(o, dt) {
    let age = this.time - o.birth
    if (age > o.life || o.y > this.h + 1) {
      this.orbs.splice(this.orbs.indexOf(o), 1)
      return
    }
    let pet = o.style === 'pet',
      rain = o.style === 'rain'
    let r = o.r
    let wave = sin(age * 2.37 + o.seed)
    if (pet) {
      o.vy += (0.37 * sin(this.time * 2 + o.index) - o.vy * 0.277) * dt
      o.vx += 1.83 * dt * wave
    } else if (rain) {
      o.vy = mix(o.vy, -2.066, dt * 2)
    } else {
      o.vx *= Math.exp(-dt * 1.46)
      o.vy = mix(o.vy, o.style === 'air' ? 0.52 : 1.487, min(1, dt * 1.33))
    }
    // Drift either side of the ponies' faces instead of masking them.
    if (o.style !== 'air' && age > 0.166) {
      for (let p of this.party) {
        let x = o.x - p.x - 0.52 * sin(p.turn) * p.scale,
          y = o.y - p.y - 2.18 * p.scale
        let q = 1.17 * p.scale + 0.8 * r - Math.hypot(x, y * 0.894)
        if (q > 0) o.x += dt * (x >= 0 ? 1 : -1) * q * 4.42
      }
    }
    let oldY = o.y
    o.x += dt * (o.vx + wave * 0.32)
    o.y += dt * o.vy
    if (abs(o.x) > this.w / 2 - r) {
      o.x = Math.sign(o.x) * (this.w / 2 - r)
      o.vx *= -0.93
    }
    if (o.y < r && o.vy < 0) {
      o.y = r
      o.vy = abs(o.vy) * 0.77
      if (rain) {
        o.style = 'float'
        o.life = age + 1.831
      }
      if (pet && oldY > r) this.sound('pop', 0.69)
    }
    if (pet && o.y > this.h * 0.64 && o.vy > 0) o.vy = -o.vy * 0.9
    if (o.style === 'float' && o.y > this.h * 0.69) o.life = min(o.life, age + 0.45)
    o.size = r * smooth(age * 5.1) * smooth((o.life - age) * 2.2)
  }
  animate(p, dt, attention) {
    let t = this.time,
      i = p.i,
      home = this.layout.party[i],
      dir = i === 2 ? -1 : 1
    let a = t - p.started,
      k = p.task
    if (k === 'chew' && a > 0.568) {
      this.surprise(p)
      a = 0
      k = p.task
    }
    let { x, y, scale, turn } = home
    let kick = 0,
      puff = 0,
      tilt = 0,
      stretch = 0,
      nod = 0,
      lean = 0,
      flip = 0,
      joy = p.mood > t,
      open = 0
    let sleep = 0,
      floating = 0
    const since = t - p.visited
    p.wing = p.guest === 'butterfly' ? smooth(since * 2) * smooth((13 - since) * 1.13) : 0
    p.flying = p.guest === 'balloon' ? smooth(since * 2) * smooth((10 - since) * 1.18) : 0
    if (p.wing || p.flying) {
      y += (0.663 + 0.214 * sin(t * 3.115 + i)) * max(p.wing, p.flying)
    }
    let target = attention || (this.hint.level > 0.02 ? this.hint : null)
    let gx = target ? clamp((target.x - x) * 0.52, -1, 1) : sin(t * 0.91 + i) * 0.333
    let gy = target ? clamp((target.y - y - 2.036) * 0.326, -1, 1) : 0.16 * cos(t * 1.067 + i)
    p.gaze = mix(p.gaze || 0, gx, clamp(dt * 7))
    p.lookY = mix(p.lookY || 0, gy, clamp(dt * 7))
    if (
      attention &&
      attention.type === 'gift' &&
      attention.kind === 'food' &&
      this.nearest(attention.x, attention.y) === p
    )
      open = 1
    if (p.focus > t) open = 1.318
    if (this.world === bed || this.played > 1002) {
      sleep = this.world === bed ? 1 : smooth((this.played - 1004 - i * 1.46) / 9)
      let pulse = sin(t * 1.74 + i)
      let snore = max(0, pulse) ** 3
      y += 0.087 * pulse
      nod = sleep * 0.251
      tilt = 0.064 * sleep * sin(i * 3.91 + 1)
      stretch = -0.05 * sleep + snore * 0.017
      y -= 0.563 * scale * sleep
      open = snore * 0.53
      if (this.world !== bed) open += wave((this.played - 1002 - 1.76 * i) / 5) * 1.24
      if (t - p.dream < 1) stretch += wave(t - p.dream) * 0.15
      if (this.world === bed && this.r() < dt * 0.43) this.fx('whisper', x, y + 2.51, 0.374, 'heart')
    } else if (p.held !== null) {
      let h = this.hands.get(p.held)
      if (h) {
        let press = t - h.start
        x = clamp(h.x - p.grabX, -this.w * 0.5 + 1.169, this.w * 0.5 - 1.169)
        y = clamp(h.y - p.grabY, 0.27, this.h - 3.58 * scale)
        puff = smooth(press * 0.855)
        tilt = clamp((p.x - x) * 0.24, -0.49, 0.49) + sin(press * 17) * 0.07
        stretch = -0.221 * wave(press / 0.34) - 0.057 + 0.036 * sin(t * 17)
        kick = 0.36 + abs(tilt)
        scale *= 1 + puff * 0.187
        open = 0.816 + 0.25 * sin(press * 12)
        joy = true
      }
    } else if (a < 3.047) {
      let half = wave(a / 0.73),
        u = wave(a / 1.324),
        v = smooth(a / 0.591) * smooth((2.98 - a) / 0.671)
      let jump = wave(a / 1.22)
      let jig = sin(a * 13.813)
      switch (k) {
        case 'bow':
          tilt = 0.218 * jump
          nod = 0.456 * jump
          stretch = -0.216 * jump
          joy = jump > 0.06
          open = half
          break
        case 'gallop':
        case 'sail':
          x += v * dir * sin(a * 3.184) * 0.938
          y += abs(sin(a * 7.125)) * v * 0.609
          kick = 0.892 * v
          nod = v * 0.14 * cos(a * 7.125)
          tilt = sin(a * 6.249) * v * 0.227
          joy = v > 0.5
          open = v * 0.733
          break
        case 'hover':
        case 'fly':
          y += v * (1.343 + sin(a * 8.436) * 0.263)
          kick = v
          open = v * 0.937
          x += v * sin(a * 5.483) * 0.576
          turn += 0.377 * v * sin(a * 5.483)
          tilt = sin(a * 6.138) * v * 0.21
          if (this.r() < v * dt * 9) this.fx('jet', x, y, 0.49, k === 'fly' ? 'heart' : 'poof')
          break
        case 'frog':
          if (a < 2.157) y += abs(sin(5.826 * a)) * 1.38
          break
        case 'sing':
        case 'wear':
          y += half * 0.763
          stretch = 0.127 * sin(a * 13) * half
          tilt = -dir * 0.196 * half
          open = half * 0.989
          joy = half > 0.14
          kick = half * 0.937
          if (k === 'wear') turn += dir * tau * smooth(a / 1.137)
          break
        case 'chew':
          puff = a * 1.2
          stretch = -0.22 * a - 0.061 * abs(sin(a * 18))
          nod = 0.191 * abs(sin(17 * a))
          joy = true
          open = 0.379 * abs(sin(a * 18))
          break
        case 'toot':
        case 'rocket':
        case 'kiss':
        case 'spit': {
          let power = k === 'toot' ? p.power : k === 'rocket' ? 1.381 : 0.416
          kick = jump
          y += bump(a / 1.08) * (0.86 + 1.356 * power)
          x += dir * 0.453 * jump
          tilt = -dir * (0.272 + 0.16 * power) * jump
          turn += 0.466 * dir * jump
          lean = -jump * 0.144
          stretch = 0.173 * jump + 0.143 * wave(a / 0.183)
          open = jump
          joy = jump > 0.28
          if (k === 'rocket') flip = -tau * smooth((a - 0.061) / 1.138)
          if (jump > 0.08 && this.r() < dt * 18)
            this.fx(
              'jet',
              p.x - dir * 0.721,
              p.y + 0.347,
              0.553,
              k === 'rocket' ? 'star' : k === 'kiss' ? 'heart' : ''
            )
          break
        }
        case 'wheel':
        case 'slide':
        case 'twirl':
          y += 1.224 * u
          kick = u
          joy = u > 0.21
          if (k === 'wheel') tilt = -dir * tau * smooth(a / 1.366)
          if (k === 'slide') {
            tilt = 1.173 * sin(a * 6) * u
            flip = tau * smooth((a - 0.22) / 0.984)
          }
          if (k === 'twirl') turn += tau * 2 * smooth(a / 1.97)
          x += dir * 0.671 * u * sin(a * 6)
          open = 0.68 * u
          break
        case 'float':
        case 'stink':
        case 'big':
        case 'tiny': {
          let factor = k === 'tiny' ? -0.465 : k === 'big' ? 0.314 : 0.049
          scale *= 1 + v * factor
          y += v * (k === 'float' ? 1.94 : k === 'stink' ? 1.173 : 0.418) + 0.203 * v * jig
          tilt = sin(4.557 * a) * 0.246 * v
          puff = k === 'tiny' ? 0 : v
          if (k === 'float') floating = v
          open = 0.681 * v
          kick = 0.821 * v
          joy = jig > 0.44 && v > 0.2
          break
        }
        case 'sneeze':
        case 'sour':
          nod = 0.243 * half - 0.351 * sin(13 * a) * u
          tilt = 0.142 * sin(22 * a) * u
          joy = u > 0.11
          open = half * 0.969
          stretch = 0.23 * u * sin(a * 16)
          if (k === 'sour') scale *= 1 + u * 0.276
          break
        case 'shimmy':
          tilt = 0.261 * v * jig
          x += 0.483 * v * jig
          turn += 0.46 * v * jig
          open = 0.71 * v
          kick = 0.651 * v
          break
        default:
          if (k) {
            let j = abs(sin(a * 7.276)) * smooth((1.742 - a) * 1.9)
            y += j * (k === 'bounce' ? 1.675 : 0.948)
            kick = j
            open = j * 1.071
            joy = j > 0.39
            tilt = 0.238 * sin(a * 7.276) * j
          }
      }
    }
    const hop = wave((t - p.boing) / 0.47)
    if (!sleep && hop > 0) {
      y += hop * 0.649
      kick = max(kick, hop)
      tilt += 0.143 * hop * dir
      open = max(open, hop)
    }
    // Ease carried bodies into the pose. Leave the quicker offsets unsmoothed.
    let tx = p.held !== null ? x - home.x : 0,
      ty = p.held !== null ? y - home.y : 0
    let speed = 1 - Math.exp(-dt * (p.held !== null ? 22 : 9))
    p.dx = mix(p.dx, tx, speed)
    p.dy = mix(p.dy, ty, speed)
    x = x - tx + p.dx
    y = y - ty + p.dy
    y = clamp(y, 0.12, this.h - 2.814 * scale)
    if (this.world !== bed && t - this.lastTouch > 2.65 && p.task !== 'sleep' && a > 3) {
      if (i === 1) open = max(open, 0.835 * max(0, sin(1.373 * t)) ** 2)
      if (i === 2 && t < 2.91) joy = true
    }
    if (this.world !== bed && t < 2.28 && this.lastTouch < 0) {
      if (i === 1) open = 0.89
      if (i === 2) joy = true
    }
    p.frog = p.task === 'frog' && a < 2.157 && this.world !== bed
    Object.assign(p, {
      x,
      y,
      scale,
      turn,
      tilt,
      nod,
      lean,
      stretch,
      puff,
      kick,
      joy,
      open,
      sleep,
      flip,
      floating,
    })
  }
}

// Accelerated touch fuzzer. Use the actual hit testing, queues and physics.
// Count new visual responses emitted during input, independently of idle animation.
export function monkey(seed = 1, seconds = 3600, w = 14.39, h = 10) {
  let r = randGen(seed | 0),
    sim = new Play(w, h, seed | 0),
    actions = 0,
    reactions = 0,
    longestQuiet = 0,
    stuck = false,
    since = null
  let dt = 1 / 30,
    hands = new Map()
  const attempt = (fn) => {
    let before = sim.serial
    actions++
    fn()
    if (sim.serial > before) {
      reactions++
      if (since !== null) longestQuiet = max(longestQuiet, sim.time - since)
      since = null
    } else since ??= sim.time
  }
  const rx = () => w * (r() - 0.5),
    ry = () => r() * h
  for (let j = 0; j < Math.ceil(seconds / dt); j++) {
    if (r() < 0.48) {
      let key = Math.floor(r() * 10)
      if (!hands.has(key)) {
        let x = rx(),
          y = ry(),
          length = r() < 0.61 ? 0 : Math.floor(r() * 29 + 1)
        attempt(() => sim.down(key, x, y))
        if (length) hands.set(key, { x, y, tx: rx(), ty: ry(), length })
        else sim.up(key, x, y)
      }
    }
    for (let [key, a] of hands) {
      let x = mix(a.x, a.tx, 1 / a.length),
        y = mix(a.y, a.ty, 1 / a.length)
      if (Math.hypot(x - a.x, y - a.y) >= 0.01) attempt(() => sim.move(key, x, y))
      a.x = x
      a.y = y
      if (--a.length <= 0) {
        sim.up(key, x, y)
        hands.delete(key)
      }
    }
    sim.step(dt)
    if (since !== null) longestQuiet = max(longestQuiet, sim.time - since)
    if (
      sim.party.some((p) => !Number.isFinite(p.x + p.y + p.scale + p.turn) || abs(p.x) > w || p.y > h) ||
      sim.queue.length > 512 ||
      sim.orbs.some((o) => !Number.isFinite(o.x + o.y)) ||
      sim.hands.size > 10
    )
      stuck = true
  }
  return { actions, reactions, longestQuiet, stuck: stuck || longestQuiet > 1 }
}
