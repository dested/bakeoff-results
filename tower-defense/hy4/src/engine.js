export const CELL = 48;
export const GW = 25;
export const GH = 15;
export const FIELD_X = 40;
export const FIELD_Y = 120;
export const FIELD_W = GW * CELL;
export const FIELD_H = GH * CELL;
export const VW = 1600;
export const VH = 900;

export const WAYPOINTS = [
  [0, 2], [5, 2], [5, 7], [2, 7], [2, 12], [10, 12],
  [10, 4], [15, 4], [15, 10], [20, 10], [20, 6], [24, 6],
];

export const cx = (c) => FIELD_X + (c + 0.5) * CELL;
export const cy = (r) => FIELD_Y + (r + 0.5) * CELL;

export const PATH_CELLS = (() => {
  const out = [];
  const push = (c, r) => {
    if (!out.length || out[out.length - 1].c !== c || out[out.length - 1].r !== r) out.push({ c, r });
  };
  for (let i = 0; i < WAYPOINTS.length - 1; i++) {
    const [a, b] = [WAYPOINTS[i], WAYPOINTS[i + 1]];
    const dc = Math.sign(b[0] - a[0]);
    const dr = Math.sign(b[1] - a[1]);
    let c = a[0], r = a[1];
    push(c, r);
    while (c !== b[0] || r !== b[1]) { c += dc; r += dr; push(c, r); }
  }
  return out;
})();

const pathSet = new Set(PATH_CELLS.map((p) => p.c + ',' + p.r));
export const DECOR = [
  [22, 12], [23, 12], [22, 13], [23, 13], [21, 13],
  [0, 0], [1, 0], [24, 14], [23, 14],
];
const decorSet = new Set(DECOR.map((p) => p[0] + ',' + p[1]));

export const SPOTS = (() => {
  const out = [];
  for (let r = 0; r < GH; r++) for (let c = 0; c < GW; c++) {
    const k = c + ',' + r;
    if (!pathSet.has(k) && !decorSet.has(k)) out.push({ x: c, y: r });
  }
  return out;
})();
export const SPOT_SET = new Set(SPOTS.map((s) => s.x + ',' + s.y));

export const PATH_PTS = (() => {
  const pts = PATH_CELLS.map((p) => ({ x: cx(p.c), y: cy(p.r) }));
  pts.unshift({ x: FIELD_X - 36, y: pts[0].y });
  pts.push({ x: FIELD_X + FIELD_W + 16, y: pts[pts.length - 1].y });
  return pts;
})();

export const SEGMENTS = (() => {
  let acc = 0;
  const segs = [];
  for (let i = 0; i < PATH_PTS.length - 1; i++) {
    const a = PATH_PTS[i], b = PATH_PTS[i + 1];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    segs.push({ a, b, len, start: acc, ux: (b.x - a.x) / len, uy: (b.y - a.y) / len });
    acc += len;
  }
  return { segs, total: acc };
})();
export const PATH_LENGTH = SEGMENTS.total;

export function posAt(d) {
  if (d <= 0) return { x: PATH_PTS[0].x, y: PATH_PTS[0].y, ux: 1, uy: 0 };
  const segs = SEGMENTS.segs;
  if (d >= SEGMENTS.total) {
    const s = segs[segs.length - 1];
    return { x: s.b.x, y: s.b.y, ux: s.ux, uy: s.uy };
  }
  let lo = 0, hi = segs.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (segs[m].start + segs[m].len < d) lo = m + 1; else hi = m; }
  const s = segs[lo];
  const k = d - s.start;
  return { x: s.a.x + s.ux * k, y: s.a.y + s.uy * k, ux: s.ux, uy: s.uy };
}

export const UPGRADES = [
  { id: 'chill', tower: 'sprinkler', name: 'Chill Mist', cost: 70, desc: 'Every jet chills: -28% speed for 1.8s. Turns cheap guns into crowd control.' },
  { id: 'pressure', tower: 'sprinkler', name: 'Pressure Jet', cost: 95, desc: 'Jets shove enemies 18px back down the path and hit harder.' },
  { id: 'mark', tower: 'beehive', name: 'Pollen Mark', cost: 95, desc: 'Bees mark every enemy they touch: +25% damage taken for 3.5s from any source.' },
  { id: 'swarm', tower: 'beehive', name: 'Lingering Swarm', cost: 145, desc: 'Instead of only chaining, bees stay as a stinging cloud that damages everything inside.' },
  { id: 'lens', tower: 'lantern', name: 'Ground Lens', cost: 130, desc: 'Beams ignore all armour and plating, and reach 15% further.' },
  { id: 'prism', tower: 'lantern', name: 'Prism Splitter', cost: 165, desc: 'Each beam forks to 3 targets at 70% damage. Reveals everything it touches.' },
  { id: 'bramble', tower: 'trellis', name: 'Root Snare', cost: 115, desc: 'Every 2.6s the trellis roots everything in its aura for 0.55s.' },
  { id: 'graft', tower: 'trellis', name: 'Grafted Grove', cost: 140, desc: 'Trellises within 2 cells fuse: +40% aura radius and +18% damage per neighbour.' },
  { id: 'bloom', tower: 'compost', name: 'Fungal Bloom', cost: 135, desc: 'Shells leave a 3s spore cloud that burns everything inside, even burrowed pests.' },
  { id: 'loam', tower: 'compost', name: 'Heavy Loam', cost: 150, desc: 'Direct shell hits stun for 0.7s and the splash radius grows.' },
  { id: 'effigy', tower: 'scarecrow', name: 'Dread Effigy', cost: 130, desc: 'Panicked pests sometimes flee backwards for 0.9s.' },
  { id: 'tithe', tower: 'scarecrow', name: 'Harvest Tithe', cost: 150, desc: 'Kills inside the aura pay +60% bounty, plus +10 credits every wave.' },
  { id: 'symbiosis', tower: 'mycelium', name: 'Symbiosis', cost: 160, desc: 'Every linked tower gains +14% damage per other tower in the same network (cap +70%).' },
  { id: 'relay', tower: 'mycelium', name: 'Light Relay', cost: 175, desc: 'Link radius nearly doubles, the net chills enemies, and linked towers conduct lantern light to reveal cloaked pests.' },
];
export const UPG = Object.fromEntries(UPGRADES.map((u) => [u.id, u]));
export const UPG_FOR = (id) => UPGRADES.filter((u) => u.tower === id);

export const TOWERS = [
  {
    id: 'sprinkler', name: 'Mister', cost: 55, glyph: 'M', color: '#6fd6e8', kind: 'jet',
    role: 'Rapid water', damage: 9, rate: 3.2, range: 112,
    blurb: 'Cheap, fast, short-ranged. Water does half damage to slugs. Too weak to scratch plating alone.',
    detail: 'Hits one target with a jet of water. proj, water',
  },
  {
    id: 'trellis', name: 'Thorn Trellis', cost: 95, glyph: 'T', color: '#8fd66b', kind: 'aura',
    role: 'Area denial', damage: 15, rate: 0, range: 84,
    blurb: 'No projectile: thorns constantly shred everything nearby and slow them. Hits burrowed pests.',
    detail: 'Continuous aura damage per second. aura, slow',
  },
  {
    id: 'beehive', name: 'Beehive', cost: 110, glyph: 'B', color: '#f4c04a', kind: 'chain',
    role: 'Chain / swarm', damage: 19, rate: 1.05, range: 165,
    blurb: 'Bees leap between nearby pests (up to 3), decaying damage. Answers broods and crowds.',
    detail: 'Chains 3 targets within 92px. proj',
  },
  {
    id: 'scarecrow', name: 'Scarecrow', cost: 115, glyph: 'S', color: '#e89a63', kind: 'support',
    role: 'Force multiplier', damage: 0, rate: 0, range: 122,
    blurb: 'Deals no damage. Panics pests in its aura: +35% damage taken, armour cut to a quarter, slight slow.',
    detail: 'Support aura. Does nothing without damage towers nearby.',
  },
  {
    id: 'compost', name: 'Spore Mortar', cost: 130, glyph: 'C', color: '#c58ce0', kind: 'mortar',
    role: 'Splash', damage: 44, rate: 0.46, range: 250,
    blurb: 'Lobs a slow shell at a fixed point. Big splash, no lead: fast pests walk out of it. Cannot hit cloaked pests.',
    detail: 'Projectile with 62px splash. proj, splash',
  },
  {
    id: 'lantern', name: 'Storm Lantern', cost: 145, glyph: 'L', color: '#ffe08a', kind: 'beam',
    role: 'Precision / light', damage: 36, rate: 0.6, range: 215,
    blurb: 'Long range instant beam. Never misses, lights up cloaked pests for every other tower.',
    detail: 'Instant single-target beam, reveals. beam, light',
  },
  {
    id: 'mycelium', name: 'Mycelium Net', cost: 150, glyph: 'N', color: '#a7a0e8', kind: 'support',
    role: 'Network', damage: 0, rate: 0, range: 112,
    blurb: 'No attack. Links nearby towers: +16% fire rate, and grants light/slow combos when upgraded.',
    detail: 'Links towers inside 112px. Pure combo piece.',
  },
];
export const TD = Object.fromEntries(TOWERS.map((t) => [t.id, t]));

export const ENEMIES = {
  aphid: { name: 'Aphid', hp: 34, speed: 62, bounty: 7, color: '#b6e26a', r: 9, leak: 1 },
  scarab: { name: 'Plated Scarab', hp: 92, speed: 40, bounty: 13, color: '#7ab0c9', r: 12, leak: 1, flat: 9 },
  beetle: { name: 'Iron Beetle', hp: 155, speed: 34, bounty: 16, color: '#8892a6', r: 13, leak: 1, resist: 0.45 },
  moth: { name: 'Shade Moth', hp: 72, speed: 78, bounty: 12, color: '#d9c0ec', r: 10, leak: 1, cloak: true },
  slug: { name: 'Glass Slug', hp: 430, speed: 24, bounty: 30, color: '#a9e6d0', r: 15, leak: 2, slowImmune: true, waterResist: true },
  locust: { name: 'Locust', hp: 46, speed: 96, bounty: 9, color: '#f0d264', r: 8, leak: 1, split: 2 },
  locustling: { name: 'Locustling', hp: 22, speed: 118, bounty: 3, color: '#f5e08a', r: 6, leak: 1, hidden: true },
  borer: { name: 'Vine Borer', hp: 112, speed: 66, bounty: 14, color: '#d59a72', r: 11, leak: 1, burrow: true },
  spore: { name: 'Blight Spore', hp: 132, speed: 38, bounty: 18, color: '#c78cd0', r: 13, leak: 1, deathHeal: true },
  creeper: { name: 'Creeper', hp: 185, speed: 48, bounty: 17, color: '#7fcf8e', r: 12, leak: 1, regen: 0.075, splashImmune: true, accelerate: true },
  wasp: { name: 'Glass Wasp', hp: 86, speed: 106, bounty: 12, color: '#f2a86a', r: 9, leak: 1, evade: 0.5 },
  monarch: { name: 'Blight Monarch', hp: 2400, speed: 30, bounty: 140, color: '#e36f9c', r: 24, leak: 4, resist: 0.32, boss: true, suppress: 165 },
};

const W = (groups, extra = {}) => ({ groups: groups.map(([t, n, gap, at]) => ({ t, n, gap, at: at || 0 })), ...extra });
export const WAVES = [
  W([['aphid', 8, 0.85]]),
  W([['aphid', 11, 0.7], ['scarab', 2, 1.2, 4]]),
  W([['scarab', 5, 0.9], ['aphid', 10, 0.5, 4]]),
  W([['beetle', 4, 1.4], ['aphid', 10, 0.45, 1]]),
  W([['locust', 10, 0.55], ['scarab', 4, 1.0, 3]]),
  W([['moth', 6, 0.95], ['aphid', 12, 0.4, 2]]),
  W([['slug', 2, 3.2], ['wasp', 8, 0.6, 1], ['beetle', 4, 1.2, 3]]),
  W([['borer', 8, 0.85], ['moth', 6, 0.9, 2], ['aphid', 12, 0.35, 4]]),
  W([['spore', 2, 1.6], ['creeper', 3, 1.2, 2], ['locust', 8, 0.42, 5]]),
  W([['beetle', 5, 0.8], ['scarab', 5, 0.7, 1], ['wasp', 6, 0.5, 4], ['moth', 5, 0.7, 8]]),
  W([['creeper', 4, 1.0], ['moth', 5, 0.65, 2], ['slug', 2, 2.6, 5]]),
  W([['slug', 2, 2.4], ['wasp', 8, 0.45, 1], ['borer', 5, 0.7, 4]]),
  W([['beetle', 7, 0.75], ['spore', 4, 1.3, 2], ['locust', 10, 0.35, 5]]),
  W([['creeper', 6, 0.9], ['moth', 6, 0.55, 1], ['wasp', 6, 0.5, 5], ['scarab', 5, 0.6, 9]]),
  W([['monarch', 1, 1, 1], ['aphid', 10, 0.35, 3], ['beetle', 3, 1.1, 8]]),
  W([['borer', 12, 0.6], ['scarab', 10, 0.65, 2], ['spore', 6, 1.3, 5]]),
  W([['slug', 4, 2.0], ['creeper', 8, 0.9, 1], ['wasp', 14, 0.4, 4]]),
  W([['moth', 14, 0.5], ['beetle', 12, 0.7, 2], ['locust', 18, 0.3, 6]]),
  W([['spore', 8, 1.1], ['borer', 12, 0.55, 2], ['creeper', 8, 0.9, 7]]),
  W([['monarch', 1, 1, 1], ['wasp', 16, 0.4, 2], ['scarab', 12, 0.6, 7]]),
  W([['slug', 5, 1.8], ['moth', 14, 0.45, 1], ['beetle', 12, 0.65, 4]]),
  W([['locust', 24, 0.24], ['spore', 8, 1.0, 3], ['creeper', 10, 0.75, 6]]),
  W([['borer', 16, 0.45], ['wasp', 18, 0.35, 2], ['beetle', 12, 0.6, 5]]),
  W([['creeper', 14, 0.6], ['slug', 5, 1.7, 1], ['moth', 16, 0.4, 5], ['spore', 6, 1.2, 9]]),
  W([['monarch', 1, 1, 1], ['borer', 14, 0.5, 2], ['moth', 16, 0.4, 6], ['locust', 18, 0.3, 10]]),
  W([['beetle', 18, 0.5], ['scarab', 16, 0.45, 2], ['wasp', 18, 0.32, 5], ['spore', 8, 1.0, 8]]),
  W([['creeper', 16, 0.55], ['slug', 6, 1.5, 1], ['borer', 16, 0.42, 3], ['moth', 16, 0.38, 7]]),
  W([['locust', 30, 0.2], ['spore', 10, 0.9, 2], ['wasp', 20, 0.3, 5], ['beetle', 14, 0.55, 9]]),
  W([['monarch', 1, 1, 0], ['creeper', 16, 0.5, 2], ['moth', 18, 0.35, 6], ['borer', 16, 0.42, 10], ['slug', 6, 1.5, 14]]),
  W([['monarch', 1, 1, 0], ['monarch', 1, 1, 12], ['creeper', 14, 0.55, 2], ['moth', 18, 0.35, 6], ['borer', 14, 0.45, 10], ['slug', 5, 1.6, 14]]),
];
for (let i = 0; i < WAVES.length; i++) WAVES[i].num = i + 1;

export const START_CREDITS = 260;
export const START_LIVES = 22;
export const STIPEND = (w) => 70 + w * 3;
export const CLEAR_BONUS = (w) => 20 + w * 2;
export const HP_SCALE = (w) => 1 + (w - 1) * 0.18 + Math.pow(Math.max(0, w - 8), 1.65) * 0.075;
export const DT = 1 / 60;

function rng(seed) {
  let a = (seed >>> 0) ^ 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Game {
  constructor(seed = 1, opts = {}) {
    this.seed = seed >>> 0;
    this.rand = rng(this.seed);
    this.orders = (opts.orders || []).slice();
    this.captureEvents = !!opts.captureEvents;
    this.headless = !!opts.headless;
    this.autoAdvance = opts.autoAdvance !== false;
    this.t = 0;
    this.wave = 0;
    this.waveTime = 0;
    this.credits = START_CREDITS;
    this.lives = START_LIVES;
    this.won = false;
    this.over = false;
    this.towers = [];
    this.bySpot = new Map();
    this.enemies = [];
    this.projectiles = [];
    this.clouds = [];
    this.spawnQueue = [];
    this.events = [];
    this.log = [];
    this.leaks = [];
    this.waveCredits = [];
    this.orderLog = [];
    this.kills = 0;
    this.eid = 1;
    this.pid = 1;
    this.spent = 0;
    this.interWave = 1.8;
    this.phase = 'inter';
    this.stats = { byTower: {}, blocked: {}, leakedTypes: {} };
    this.startWave();
  }

  emit(e) { if (this.captureEvents) this.events.push(e); }
  note(s) { if (this.log.length < 300) this.log.push({ t: this.t, s }); }

  order(o) {
    if (!o || typeof o !== 'object') return { ok: false, why: 'bad order' };
    const key = (o.x | 0) + ',' + (o.y | 0);
    const act = o.action;
    if (act === 'build') {
      const d = TD[o.tower];
      if (!d) return this.fail(o, 'unknown tower');
      if (!SPOT_SET.has(key)) return this.fail(o, 'not a build pad');
      if (this.bySpot.has(key)) return this.fail(o, 'pad occupied');
      if (this.credits < d.cost) return this.fail(o, 'need ' + (d.cost - this.credits) + ' more');
      this.credits -= d.cost;
      this.spent += d.cost;
      const t = {
        id: d.id, def: d, x: o.x | 0, y: o.y | 0, px: cx(o.x | 0), py: cy(o.y | 0),
        ups: new Set(), cd: 0, fireMul: 1, dmgMul: 1, rangeMul: 1, linked: 0,
        grove: 0, suppressed: false, pulse: 0, flash: 0, target: null, shots: 0, damage: 0,
      };
      this.towers.push(t);
      this.bySpot.set(key, t);
      this.emit({ type: 'build', x: t.px, y: t.py, tower: d.id });
      this.note('Built ' + d.name + ' at ' + o.x + ',' + o.y);
      return this.ok(o);
    }
    const t = this.bySpot.get(key);
    if (!t) return this.fail(o, 'no tower there');
    if (act === 'sell') {
      let v = t.def.cost;
      for (const u of t.ups) v += UPG[u].cost;
      const refund = Math.floor(v * 0.65);
      this.credits += refund;
      this.towers.splice(this.towers.indexOf(t), 1);
      this.bySpot.delete(key);
      this.emit({ type: 'sell', x: t.px, y: t.py });
      this.note('Sold ' + t.def.name + ' (+' + refund + ')');
      return this.ok(o, refund);
    }
    if (act === 'upgrade') {
      let u;
      if (UPG[o.tower]) u = UPG[o.tower];
      else {
        const list = UPG_FOR(t.id);
        if (o.tower && o.tower !== t.id && !UPG[o.tower]) return this.fail(o, 'wrong upgrade');
        u = list.find((z) => !t.ups.has(z.id));
      }
      if (!u) return this.fail(o, 'no upgrades left');
      if (u.tower !== t.id) return this.fail(o, 'upgrade belongs to ' + u.tower);
      if (t.ups.has(u.id)) return this.fail(o, 'already upgraded');
      if (this.credits < u.cost) return this.fail(o, 'need ' + (u.cost - this.credits) + ' more');
      this.credits -= u.cost;
      this.spent += u.cost;
      t.ups.add(u.id);
      this.emit({ type: 'upgrade', x: t.px, y: t.py, tower: t.id, up: u.id });
      this.note(t.def.name + ' → ' + u.name);
      return this.ok(o);
    }
    return this.fail(o, 'unknown action');
  }
  ok(o, refund) { this.orderLog.push({ wave: this.wave, action: o.action, tower: o.tower, x: o.x, y: o.y, ok: true, refund }); return { ok: true, refund }; }
  fail(o, why) { this.orderLog.push({ wave: this.wave, action: o.action, tower: o.tower, x: o.x, y: o.y, ok: false, why }); return { ok: false, why }; }

  applyOrders(w) {
    for (const o of this.orders) {
      if ((o.wave | 0) === w) this.order(o);
    }
  }

  startWave() {
    if (this.wave >= WAVES.length) { this.won = true; this.over = true; this.emit({ type: 'win' }); this.note('The Bloom survives.'); return; }
    this.wave++;
    this.phase = 'wave';
    this.waveTime = 0;
    const stipend = STIPEND(this.wave);
    let tithe = 0;
    for (const t of this.towers) if (t.ups.has('tithe')) tithe += 10;
    this.credits += stipend + tithe;
    this.waveCredits.push({ wave: this.wave, credits: this.credits, stipend: stipend + tithe });
    this.applyOrders(this.wave);
    const def = WAVES[this.wave - 1];
    const hp = HP_SCALE(this.wave) * (def.hp || 1);
    this.spawnQueue = [];
    for (const g of def.groups) {
      for (let i = 0; i < g.n; i++) this.spawnQueue.push({ at: g.at + i * g.gap, t: g.t, hp, w: this.wave });
    }
    this.spawnQueue.sort((a, b) => a.at - b.at || (a.t < b.t ? -1 : 1));
    this.qi = 0;
    this.emit({ type: 'wave', wave: this.wave, def });
    this.note('Wave ' + this.wave + ' begins. +' + stipend + ' credits.');
  }

  spawn(spec) {
    const d = ENEMIES[spec.t];
    if (!d) return;
    const maxHp = Math.round(d.hp * spec.hp * (d.boss ? 1 : 1));
    const e = {
      uid: this.eid++, type: spec.t, def: d, dist: 0, hp: maxHp, maxHp,
      speed: d.speed * (1 + (spec.w - 1) * 0.012), w: spec.w,
      slowUntil: 0, slowMul: 1, stunUntil: 0, fearUntil: 0, markUntil: 0,
      panicUntil: 0, strippedUntil: 0, lit: false, burrowed: false,
      cloaked: !!d.cloak, phaseOff: (this.eid * 0.618) % 3.4, bornAt: this.t,
      x: PATH_PTS[0].x, y: PATH_PTS[0].y, ux: 1, uy: 0,
      flashes: 0, damageBy: {}, blocked: {}, lastBlock: '', spawnT: this.t,
      suppress: 0, dotAcc: 0,
    };
    if (d.flat) e.flat = 3.5 + spec.w * 0.55;
    if (d.resist) e.resist = d.resist;
    this.enemies.push(e);
    this.emit({ type: 'spawn', uid: e.uid, t: e.type });
  }

  damage(e, amt, o = {}) {
    if (e.hp <= 0) return 0;
    let why = '';
    if (e.burrowed && !o.aura) why = 'burrowed underground';
    else if (o.splash && e.def.splashImmune) why = 'immune to splash';
    else if (o.proj && e.def.evade && this.rand() < e.def.evade) why = 'dodged the projectile';
    if (why) { e.blocked[why] = (e.blocked[why] || 0) + 1; e.lastBlock = why; this.stats.blocked[why] = (this.stats.blocked[why] || 0) + 1; return 0; }
    let dmg = amt;
    if (o.water && e.def.waterResist) dmg *= 0.5;
    if (e.cloaked && !e.lit) {
      dmg *= 0.2;
      const w = 'shrouded in darkness (80% lost)';
      e.blocked[w] = (e.blocked[w] || 0) + 1;
      e.lastBlock = w;
    }
    const stripped = this.t < e.strippedUntil;
    const resist = stripped ? (e.resist || 0) * 0.25 : (e.resist || 0);
    const flat = stripped ? (e.flat || 0) * 0.25 : (e.flat || 0);
    if (!o.ignoreArmor) {
      dmg *= (1 - Math.min(0.85, resist));
      if (!o.aura) dmg -= flat;
    }
    let vuln = 1;
    if (this.t < e.markUntil) vuln *= 1.25;
    if (this.t < e.panicUntil) vuln *= 1.35;
    dmg *= vuln;
    if (dmg <= 0) { const w = 'plating soaked the hit'; e.blocked[w] = (e.blocked[w] || 0) + 1; e.lastBlock = w; this.stats.blocked[w] = (this.stats.blocked[w] || 0) + 1; return 0; }
    e.hp -= dmg;
    e.flashes = 1;
    const k = o.tower || 'other';
    e.damageBy[k] = (e.damageBy[k] || 0) + dmg;
    this.stats.byTower[k] = (this.stats.byTower[k] || 0) + dmg;
    if (o.src) { o.src.damage += dmg; }
    this.emit({ type: 'hit', x: e.x, y: e.y, dmg, tower: k, crit: dmg > 40 });
    if (e.hp <= 0) this.kill(e, o);
    return dmg;
  }

  kill(e, o = {}) {
    e.hp = 0;
    this.kills++;
    let bounty = Math.round(e.def.bounty * (0.9 + e.w * 0.006));
    if (o.src) {
      for (const s of this.towers) if (s.ups.has('tithe') && Math.hypot(s.px - e.x, s.py - e.y) <= s.def.range * 1.05) { bounty = Math.round(bounty * 1.6); break; }
    }
    this.credits += bounty;
    this.emit({ type: 'kill', x: e.x, y: e.y, t: e.type, bounty, boss: !!e.def.boss });
    if (e.def.split) {
      for (let i = 0; i < e.def.split; i++) {
        const d = ENEMIES.locustling;
        const c = {
          uid: this.eid++, type: 'locustling', def: d, dist: Math.max(0, e.dist - 8 - i * 10),
          hp: d.hp * (1 + (e.w - 1) * 0.4), maxHp: d.hp * (1 + (e.w - 1) * 0.4),
          speed: d.speed, w: e.w, slowUntil: 0, slowMul: 1, stunUntil: 0, fearUntil: 0,
          markUntil: 0, panicUntil: 0, strippedUntil: 0, lit: false, burrowed: false,
          cloaked: false, phaseOff: 0, bornAt: this.t, x: e.x, y: e.y, ux: 1, uy: 0,
          flashes: 0, damageBy: {}, blocked: {}, lastBlock: '', spawnT: this.t, dotAcc: 0,
        };
        this.enemies.push(c);
      }
    }
    if (e.def.deathHeal) {
      this.emit({ type: 'sporeburst', x: e.x, y: e.y });
      for (const n of this.enemies) {
        if (n === e || n.hp <= 0) continue;
        if (Math.hypot(n.x - e.x, n.y - e.y) < 105) {
          n.hp = Math.min(n.maxHp, n.hp + n.maxHp * 0.26);
          n.strippedUntil = Math.max(n.strippedUntil, this.t);
          n.markUntil = Math.max(n.markUntil, this.t);
          n.armorBuffUntil = this.t + 4;
          n.resistBoost = 0.12;
        }
      }
    }
  }

  leak(e) {
    const loss = e.def.leak;
    this.lives -= loss;
    this.stats.leakedTypes[e.type] = (this.stats.leakedTypes[e.type] || 0) + 1;
    const sorted = Object.entries(e.damageBy).sort((a, b) => b[1] - a[1]);
    const top = sorted[0];
    let reason;
    if (e.lastBlock && (e.blocked[e.lastBlock] || 0) >= 3) reason = e.lastBlock + ' (' + e.blocked[e.lastBlock] + ' hits)';
    else if (!top) reason = 'nothing ever hit it';
    else reason = 'only ' + (TD[top[0]] ? TD[top[0]].name : top[0]) + ' reached it (' + Math.round(top[1]) + '/' + Math.round(e.maxHp) + ' dmg)';
    const rec = { wave: this.wave, type: e.type, name: e.def.name, reason, loss, hp: Math.round(e.hp), maxHp: Math.round(e.maxHp), blocked: Object.assign({}, e.blocked) };
    this.leaks.push(rec);
    this.emit({ type: 'leak', x: e.x, y: e.y, t: e.type, loss });
    this.note('LEAK: ' + e.def.name + ' (' + Math.round(e.hp) + '/' + Math.round(e.maxHp) + ' hp) — ' + reason);
    if (this.lives <= 0) { this.lives = 0; this.over = true; this.won = false; this.emit({ type: 'lose' }); this.note('The Bloom has fallen.'); }
  }

  network() {
    const T = this.towers;
    const nets = [];
    for (const m of T) {
      m.linked = 0; m.dmgMul = 1; m.fireMul = 1; m.rangeMul = 1; m.grove = 0; m.suppressed = false;
    }
    const myco = T.filter((t) => t.id === 'mycelium');
    for (const m of myco) {
      const rad = m.ups.has('relay') ? 196 : 112;
      const linked = T.filter((t) => t !== m && Math.hypot(t.px - m.px, t.py - m.py) <= rad);
      nets.push({ m, linked, rad });
      for (const t of linked) { t.linked++; t.fireMul += 0.16; }
      if (m.ups.has('symbiosis')) {
        const bonus = Math.min(0.7, linked.length * 0.14);
        for (const t of linked) t.dmgMul += bonus;
      }
    }
    this.nets = nets;
    const bosses = this.enemies.filter((e) => e.hp > 0 && e.def.suppress);
    const lamps = T.filter((t) => t.id === 'lantern');
    for (const t of T) {
      if (t.id === 'trellis' && t.ups.has('graft')) {
        const n = T.filter((z) => z !== t && z.id === 'trellis' && z.ups.has('graft') && Math.abs(z.x - t.x) <= 2 && Math.abs(z.y - t.y) <= 2).length;
        t.grove = n;
        t.rangeMul += 0.4;
        t.dmgMul += n * 0.18;
      }
      if (t.ups.has('lens')) t.rangeMul += 0.15;
      for (const e of bosses) {
        if (Math.hypot(t.px - e.x, t.py - e.y) <= e.def.suppress) { t.suppressed = true; break; }
      }
      if (t.suppressed) t.fireMul *= 0.5;
    }
    for (const e of this.enemies) {
      e.lit = false;
      for (const t of lamps) {
        if (Math.hypot(t.px - e.x, t.py - e.y) <= t.def.range * t.rangeMul) { e.lit = true; break; }
      }
      if (!e.lit && nets.length) {
        outer: for (const net of nets) {
          if (!net.m.ups.has('relay')) continue;
          for (const t of net.linked) {
            if (Math.hypot(t.px - e.x, t.py - e.y) <= t.def.range * t.rangeMul) { e.lit = true; break outer; }
          }
        }
      }
    }
  }

  targetable(e, t) {
    if (e.hp <= 0) return false;
    if (Math.hypot(t.px - e.x, t.py - e.y) > t.def.range * t.rangeMul) return false;
    if (e.burrowed) return false;
    return true;
  }
  best(t) {
    let b = null, bd = -1;
    for (const e of this.enemies) if (e.hp > 0 && e.dist > bd && this.targetable(e, t)) { bd = e.dist; b = e; }
    return b;
  }
  inRange(t, aura) {
    const out = [];
    const rad = aura || t.def.range * t.rangeMul;
    for (const e of this.enemies) if (e.hp > 0 && Math.hypot(t.px - e.x, t.py - e.y) <= rad) out.push(e);
    return out;
  }

  fire(t) {
    const d = t.def;
    let power = d.damage * t.dmgMul;
    const self = { tower: t.id, src: t };
    t.shots++;
    t.flash = 1;
    if (d.kind === 'jet') {
      const e = this.best(t);
      if (!e) return;
      t.target = e;
      const amt = power + (t.ups.has('pressure') ? 3 : 0);
      this.emit({ type: 'shot', kind: 'jet', x: t.px, y: t.py, tx: e.x, ty: e.y, tower: t.id });
      this.damage(e, amt, { ...self, proj: true, water: true });
      if (t.ups.has('chill') && !e.def.slowImmune) { e.slowUntil = Math.max(e.slowUntil, this.t + 1.8); e.slowMul = Math.min(e.slowMul, 0.72); }
      if (t.ups.has('pressure') && !e.def.slowImmune && e.hp > 0) e.dist = Math.max(0, e.dist - 18);
    } else if (d.kind === 'beam') {
      const cand = this.enemies.filter((e) => this.targetable(e, t)).sort((a, b) => b.dist - a.dist);
      const n = t.ups.has('prism') ? 3 : 1;
      const chosen = cand.slice(0, n);
      if (!chosen.length) return;
      t.target = chosen[0];
      for (let i = 0; i < chosen.length; i++) {
        const e = chosen[i];
        if (t.ups.has('prism')) e.lit = true;
        this.emit({ type: 'shot', kind: 'beam', x: t.px, y: t.py, tx: e.x, ty: e.y, tower: t.id });
        this.damage(e, power * (t.ups.has('prism') ? 0.7 : 1), { ...self, ignoreArmor: t.ups.has('lens') });
      }
    } else if (d.kind === 'chain') {
      const first = this.best(t);
      if (!first) return;
      t.target = first;
      const hit = [first];
      let cur = first;
      const max = 3;
      while (hit.length < max) {
        let n = null, nd = -1;
        for (const e of this.enemies) {
          if (e.hp <= 0 || hit.includes(e) || !this.targetable(e, t)) continue;
          if (Math.hypot(e.x - cur.x, e.y - cur.y) > 92) continue;
          if (e.dist > nd) { nd = e.dist; n = e; }
        }
        if (!n) break;
        hit.push(n); cur = n;
      }
      for (let i = 0; i < hit.length; i++) {
        this.emit({ type: 'shot', kind: 'chain', x: i ? hit[i - 1].x : t.px, y: i ? hit[i - 1].y : t.py, tx: hit[i].x, ty: hit[i].y, tower: t.id });
        this.damage(hit[i], power * Math.pow(0.78, i), { ...self, proj: true });
        if (t.ups.has('mark')) hit[i].markUntil = Math.max(hit[i].markUntil, this.t + 3.5);
      }
      if (t.ups.has('swarm')) this.clouds.push({ x: first.x, y: first.y, r: 66, dps: power * 1.5, until: this.t + 1.6, kind: 'swarm', tower: t.id });
    } else if (d.kind === 'mortar') {
      const e = this.best(t);
      if (!e) return;
      t.target = e;
      this.projectiles.push({ pid: this.pid++, x: t.px, y: t.py, tx: e.x, ty: e.y, speed: 285, power, tower: t.id, ups: t.ups });
      this.emit({ type: 'shot', kind: 'mortar', x: t.px, y: t.py, tx: e.x, ty: e.y, tower: t.id });
    }
  }

  step(dt = DT) {
    if (this.over) return this.events;
    this.events.length = 0;
    this.t += dt;
    if (this.phase === 'wave') this.waveTime += dt;
    this.network();

    for (const t of this.towers) { t.flash *= 0.86; t.pulse -= dt; }

    for (const e of this.enemies) {
      e.flashes *= 0.85;
      if (this.t > e.slowUntil) e.slowMul = 1;
      if (e.def.burrow) {
        const p = (this.t - e.bornAt + e.phaseOff) % 3.4;
        e.burrowed = p > 2.0;
      }
      if (e.def.boss) {
        const p = (this.t - e.bornAt) % 9;
        e.cloaked = p > 7.4 && p < 8.5;
        if (!e.lastSpawn) e.lastSpawn = this.t;
        if (this.t - e.lastSpawn > 3.2) {
          e.lastSpawn = this.t;
          for (let i = 0; i < 3; i++) this.spawnAphidAt(e);
        }
      }
      const p = posAt(e.dist);
      e.x = p.x; e.y = p.y; e.ux = p.ux; e.uy = p.uy;
      const resistBoost = this.t < (e.armorBuffUntil || 0) ? (e.resistBoost || 0) : 0;
      e.resist = (e.def.resist || 0) + resistBoost;
      if (e.def.regen && e.hp > 0) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * e.def.regen * dt);
    }

    for (const t of this.towers) {
      const d = t.def;
      if (d.kind === 'aura' || d.kind === 'support') continue;
      t.cd -= dt * t.fireMul;
      if (t.cd <= 0) {
        this.fire(t);
        t.cd = 1 / d.rate;
      }
    }

    for (const t of this.towers) {
      const d = t.def;
      const rad = d.range * t.rangeMul;
      if (d.kind === 'aura') {
        for (const e of this.inRange(t, rad)) {
          this.damage(e, d.damage * t.dmgMul * dt, { tower: t.id, src: t, aura: true });
          if (!e.def.slowImmune) { e.slowUntil = Math.max(e.slowUntil, this.t + 0.25); e.slowMul = Math.min(e.slowMul, 0.86); }
        }
        if (t.ups.has('bramble') && t.pulse <= 0) {
          t.pulse = 2.6;
          this.emit({ type: 'snare', x: t.px, y: t.py, r: rad });
          for (const e of this.inRange(t, rad)) if (!e.def.boss) e.stunUntil = Math.max(e.stunUntil, this.t + 0.55);
        }
      } else if (t.id === 'scarecrow') {
        for (const e of this.inRange(t, rad)) {
          e.panicUntil = this.t + 0.2;
          e.strippedUntil = this.t + 0.2;
          if (!e.def.slowImmune) { e.slowUntil = Math.max(e.slowUntil, this.t + 0.25); e.slowMul = Math.min(e.slowMul, 0.9); }
          if (t.ups.has('effigy') && this.t >= (e.fearUntil || 0) && this.rand() < 0.28 * dt) e.fearUntil = this.t + 0.9;
        }
      }
    }

    for (const net of this.nets || []) {
      if (!net.m.ups.has('relay')) continue;
      for (const t of net.linked) {
        for (const e of this.inRange(t, t.def.range * t.rangeMul)) {
          if (!e.def.slowImmune) { e.slowUntil = Math.max(e.slowUntil, this.t + 0.25); e.slowMul = Math.min(e.slowMul, 0.88); }
        }
      }
    }

    for (let i = this.clouds.length - 1; i >= 0; i--) {
      const c = this.clouds[i];
      if (this.t >= c.until) { this.clouds.splice(i, 1); continue; }
      for (const e of this.enemies) {
        if (e.hp <= 0 || Math.hypot(e.x - c.x, e.y - c.y) > c.r) continue;
        this.damage(e, c.dps * dt, { tower: c.tower, aura: true });
      }
    }

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const dx = p.tx - p.x, dy = p.ty - p.y;
      const dist = Math.hypot(dx, dy);
      const mv = p.speed * dt;
      if (dist <= mv) {
        const r = p.ups.has('loam') ? 78 : 62;
        this.emit({ type: 'boom', x: p.tx, y: p.ty, r });
        for (const e of this.enemies) {
          if (e.hp <= 0 || Math.hypot(e.x - p.tx, e.y - p.ty) > r) continue;
          const direct = Math.hypot(e.x - p.tx, e.y - p.ty) < 18;
          this.damage(e, p.power, { tower: p.tower, proj: true, splash: true });
          if (p.ups.has('loam') && direct && e.hp > 0) e.stunUntil = Math.max(e.stunUntil, this.t + 0.7);
        }
        if (p.ups.has('bloom')) this.clouds.push({ x: p.tx, y: p.ty, r: 58, dps: p.power * 0.42, until: this.t + 3, kind: 'bloom', tower: p.tower });
        this.projectiles.splice(i, 1);
      } else { p.x += dx / dist * mv; p.y += dy / dist * mv; }
    }

    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      let sp = e.speed * e.slowMul;
      if (e.burrowed) sp *= 1.5;
      if (e.def.accelerate) sp *= 1 + Math.min(1.1, (this.t - e.spawnT) * 0.028);
      if (this.t < e.stunUntil) sp = 0;
      if (this.t < (e.fearUntil || 0)) sp = -e.speed * 0.7;
      e.dist += sp * dt;
      if (e.dist < 0) e.dist = 0;
      if (e.dist >= PATH_LENGTH) this.leak(e);
      if (this.over) break;
    }
    this.enemies = this.enemies.filter((e) => e.hp > 0 && e.dist < PATH_LENGTH);

    if (this.phase === 'wave') {
      while (this.qi < this.spawnQueue.length && this.spawnQueue[this.qi].at <= this.waveTime) { this.spawn(this.spawnQueue[this.qi]); this.qi++; }
      if (!this.over && this.qi >= this.spawnQueue.length && this.enemies.length === 0 && this.projectiles.length === 0 && this.clouds.length === 0) {
        const bonus = CLEAR_BONUS(this.wave);
        this.credits += bonus;
        this.emit({ type: 'clear', wave: this.wave, bonus });
        this.note('Wave ' + this.wave + ' cleared. +' + bonus + ' bonus.');
        if (this.wave >= WAVES.length) { this.won = true; this.over = true; this.emit({ type: 'win' }); this.note('The Bloom survives.'); }
        else if (this.autoAdvance) { this.phase = 'inter'; this.interWave = 1.8; }
        else this.phase = 'ready';
      }
    } else if (this.phase === 'inter') {
      this.interWave -= dt;
      if (this.interWave <= 0) this.startWave();
    }
    return this.events;
  }

  spawnAphidAt(e) {
    const d = ENEMIES.aphid;
    const hp = d.hp * HP_SCALE(e.w) * 0.7;
    this.enemies.push({
      uid: this.eid++, type: 'aphid', def: d, dist: Math.max(0, e.dist - 12), hp, maxHp: hp,
      speed: d.speed, w: e.w, slowUntil: 0, slowMul: 1, stunUntil: 0, fearUntil: 0,
      markUntil: 0, panicUntil: 0, strippedUntil: 0, lit: false, burrowed: false,
      cloaked: false, phaseOff: 0, bornAt: this.t, x: e.x, y: e.y, ux: 1, uy: 0,
      flashes: 0, damageBy: {}, blocked: {}, lastBlock: '', spawnT: this.t, dotAcc: 0,
    });
  }

  forecast(n = 4) {
    return this.enemies.filter((e) => e.hp > 0).sort((a, b) => b.dist - a.dist).slice(0, n).map((e) => ({
      type: e.type, name: e.def.name, hp: e.hp, maxHp: e.maxHp,
      dist: e.dist, pct: e.dist / PATH_LENGTH,
      eta: Math.max(0, (PATH_LENGTH - e.dist) / Math.max(12, e.speed * e.slowMul)),
      lit: e.lit, cloaked: e.cloaked, burrowed: e.burrowed,
    }));
  }
}

export function play(seed, orders, opts = {}) {
  const g = new Game(seed, { orders, headless: true, autoAdvance: true, ...opts });
  let steps = 0;
  const max = 60 * 60 * 45;
  while (!g.over && steps < max) { g.step(DT); steps++; }
  const r = { wave: g.wave, lives: g.lives, won: g.won };
  Game.last = g;
  return r;
}

export function towerInfo() {
  return TOWERS.map((t) => ({
    id: t.id, name: t.name, cost: t.cost, role: t.role, kind: t.kind,
    damage: t.damage, rate: t.rate, range: t.range, blurb: t.blurb,
    upgrades: UPG_FOR(t.id).map((u) => ({ id: u.id, name: u.name, cost: u.cost, desc: u.desc })),
  }));
}
