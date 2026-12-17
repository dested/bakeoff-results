/* Hothouse: Night Bloom — deterministic tower defense. Built from src/. */
(function(){
"use strict";
const CELL = 48;
const GW = 25;
const GH = 15;
const FIELD_X = 40;
const FIELD_Y = 120;
const FIELD_W = GW * CELL;
const FIELD_H = GH * CELL;
const VW = 1600;
const VH = 900;

const WAYPOINTS = [
  [0, 2], [5, 2], [5, 7], [2, 7], [2, 12], [10, 12],
  [10, 4], [15, 4], [15, 10], [20, 10], [20, 6], [24, 6],
];

const cx = (c) => FIELD_X + (c + 0.5) * CELL;
const cy = (r) => FIELD_Y + (r + 0.5) * CELL;

const PATH_CELLS = (() => {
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
const DECOR = [
  [22, 12], [23, 12], [22, 13], [23, 13], [21, 13],
  [0, 0], [1, 0], [24, 14], [23, 14],
];
const decorSet = new Set(DECOR.map((p) => p[0] + ',' + p[1]));

const SPOTS = (() => {
  const out = [];
  for (let r = 0; r < GH; r++) for (let c = 0; c < GW; c++) {
    const k = c + ',' + r;
    if (!pathSet.has(k) && !decorSet.has(k)) out.push({ x: c, y: r });
  }
  return out;
})();
const SPOT_SET = new Set(SPOTS.map((s) => s.x + ',' + s.y));

const PATH_PTS = (() => {
  const pts = PATH_CELLS.map((p) => ({ x: cx(p.c), y: cy(p.r) }));
  pts.unshift({ x: FIELD_X - 36, y: pts[0].y });
  pts.push({ x: FIELD_X + FIELD_W + 16, y: pts[pts.length - 1].y });
  return pts;
})();

const SEGMENTS = (() => {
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
const PATH_LENGTH = SEGMENTS.total;

function posAt(d) {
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

const UPGRADES = [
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
const UPG = Object.fromEntries(UPGRADES.map((u) => [u.id, u]));
const UPG_FOR = (id) => UPGRADES.filter((u) => u.tower === id);

const TOWERS = [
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
const TD = Object.fromEntries(TOWERS.map((t) => [t.id, t]));

const ENEMIES = {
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
const WAVES = [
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

const START_CREDITS = 260;
const START_LIVES = 22;
const STIPEND = (w) => 70 + w * 3;
const CLEAR_BONUS = (w) => 20 + w * 2;
const HP_SCALE = (w) => 1 + (w - 1) * 0.18 + Math.pow(Math.max(0, w - 8), 1.65) * 0.075;
const DT = 1 / 60;

function rng(seed) {
  let a = (seed >>> 0) ^ 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class Game {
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

function play(seed, orders, opts = {}) {
  const g = new Game(seed, { orders, headless: true, autoAdvance: true, ...opts });
  let steps = 0;
  const max = 60 * 60 * 45;
  while (!g.over && steps < max) { g.step(DT); steps++; }
  const r = { wave: g.wave, lives: g.lives, won: g.won };
  Game.last = g;
  return r;
}

function towerInfo() {
  return TOWERS.map((t) => ({
    id: t.id, name: t.name, cost: t.cost, role: t.role, kind: t.kind,
    damage: t.damage, rate: t.rate, range: t.range, blurb: t.blurb,
    upgrades: UPG_FOR(t.id).map((u) => ({ id: u.id, name: u.name, cost: u.cost, desc: u.desc })),
  }));
}


const Sound = {
  ctx: null,
  master: null,
  muted: false,
  last: {},
  ambient: null,
  ready: false,
  tries: 0,
  pulse: 0,

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC({ latencyHint: 'interactive' });
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.55;
      this.master.connect(this.ctx.destination);
      this.noise = this.makeNoise();
      this.ambience();
      this.ready = true;
      this.unlock();
    } catch (e) { this.ctx = null; }
  },
  makeNoise() {
    const n = Math.floor(this.ctx.sampleRate * 1.2);
    const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    let s = 12345;
    for (let i = 0; i < n; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; d[i] = (s / 0x3fffffff - 1) * 0.6; }
    return buf;
  },
  unlock() {
    if (!this.ctx) { this.init(); return; }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  },
  ambience() {
    const c = this.ctx;
    const g = c.createGain();
    g.gain.value = 0.055;
    g.connect(this.master);
    const filt = c.createBiquadFilter();
    filt.type = 'lowpass'; filt.frequency.value = 320;
    filt.connect(g);
    const src = c.createBufferSource();
    src.buffer = this.noise; src.loop = true; src.connect(filt); src.start();
    for (const [f, v] of [[55, 0.5], [82.4, 0.28], [110.3, 0.18]]) {
      const o = c.createOscillator();
      const og = c.createGain();
      o.type = 'sine'; o.frequency.value = f; og.gain.value = v * 0.16;
      o.connect(og); og.connect(g); o.start();
      const lfo = c.createOscillator(); const lg = c.createGain();
      lfo.frequency.value = 0.07 + f / 3000; lg.gain.value = v * 0.07;
      lfo.connect(lg); lg.connect(og.gain); lfo.start();
    }
    this.ambient = g;
  },
  tone(freq, dur, type, vol, slide, delay) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const c = this.ctx, t = c.currentTime + (delay || 0);
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol || 0.12), t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.03);
    this.pulse = 1;
  },
  burst(dur, vol, freq, delay) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const c = this.ctx, t = c.currentTime + (delay || 0);
    const s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 500; f.Q.value = 0.9;
    const g = c.createGain();
    g.gain.setValueAtTime(Math.max(0.0001, vol || 0.1), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master);
    s.start(t); s.stop(t + dur + 0.02);
    this.pulse = 1;
  },
  cue(name, arg) {
    if (!this.ctx) this.init();
    if (!this.ctx || this.muted) return;
    const now = performance.now();
    const gap = { shot: 90, kill: 130, hit: 160, boom: 140, leak: 260, build: 80, upgrade: 90, select: 60 }[name] || 0;
    if (gap && now - (this.last[name] || 0) < gap) return;
    this.last[name] = now;
    switch (name) {
      case 'shot': this.tone(680 + (arg || 0) * 40, 0.055, 'triangle', 0.025, 0.7); break;
      case 'beam': this.tone(880, 0.13, 'sawtooth', 0.028, 1.6); break;
      case 'boom': this.burst(0.22, 0.09, 240); this.tone(110, 0.22, 'sine', 0.07, 0.5); break;
      case 'kill': this.tone(420, 0.045, 'square', 0.012, 1.5); break;
      case 'build': this.tone(330, 0.1, 'triangle', 0.075, 1.5); this.tone(495, 0.13, 'sine', 0.05, 1.2, 0.07); break;
      case 'upgrade': this.tone(392, 0.1, 'triangle', 0.06); this.tone(523, 0.1, 'triangle', 0.06, 1, 0.08); this.tone(784, 0.18, 'sine', 0.055, 1, 0.16); break;
      case 'sell': this.tone(400, 0.12, 'triangle', 0.05, 0.55); break;
      case 'undo': this.tone(300, 0.08, 'sine', 0.05, 0.8); break;
      case 'leak': this.burst(0.4, 0.14, 160); this.tone(150, 0.42, 'sawtooth', 0.075, 0.45); break;
      case 'wave': this.tone(196, 0.5, 'sine', 0.08, 1.01); this.tone(294, 0.45, 'triangle', 0.05, 1.01, 0.05); this.burst(0.3, 0.05, 900); break;
      case 'clear': this.tone(523, 0.16, 'sine', 0.06); this.tone(659, 0.24, 'sine', 0.05, 1, 0.09); break;
      case 'win': [262, 330, 392, 523, 659].forEach((f, i) => this.tone(f, 0.9, 'triangle', 0.07, 1, i * 0.13)); break;
      case 'lose': this.tone(220, 1.2, 'sawtooth', 0.09, 0.35); this.burst(0.8, 0.08, 120); break;
      case 'select': this.tone(620, 0.035, 'sine', 0.025); break;
      case 'deny': this.tone(180, 0.09, 'square', 0.03, 0.8); break;
    }
  },
  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.55;
    if (!m) this.unlock();
  },
};


const PAL = {
  bg0: '#06181a', bg1: '#0b2a29', glass: '#1b4a45', line: '#2b605a',
  ink: '#dff3e7', dim: '#88b7ab', gold: '#f4c861', amber: '#ffd98a',
  danger: '#ff7189', moss: '#79c46a', water: '#6fd6e8', violet: '#c58ce0',
};

function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
function fillRR(c, x, y, w, h, r, col) { rr(c, x, y, w, h, r); c.fillStyle = col; c.fill(); }
function strokeRR(c, x, y, w, h, r, col, lw) { rr(c, x, y, w, h, r); c.strokeStyle = col; c.lineWidth = lw || 1; c.stroke(); }
function txt(c, s, x, y, size, col, align, weight) {
  c.font = (weight || 600) + ' ' + size + 'px "Trebuchet MS", "Segoe UI", sans-serif';
  c.textAlign = align || 'left'; c.textBaseline = 'middle';
  c.fillStyle = col; c.fillText(s, x, y);
}
function mono(c, s, x, y, size, col, align) {
  c.font = '600 ' + size + 'px "Consolas", "SF Mono", monospace';
  c.textAlign = align || 'left'; c.textBaseline = 'middle';
  c.fillStyle = col; c.fillText(s, x, y);
}
function glow(c, x, y, r, col, a) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.globalAlpha = a === undefined ? 1 : a;
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  c.globalAlpha = 1;
}

const FX = {
  shots: [], rings: [], parts: [], texts: [], flash: 0, leakFlash: 0, waveBanner: 0, bannerText: '',
  cap: 260,
  handle(evs, game, ui) {
    for (const e of evs) {
      if (e.type === 'shot') {
        if (this.shots.length < 120) this.shots.push({ x: e.x, y: e.y, tx: e.tx, ty: e.ty, kind: e.kind, tower: e.tower, life: e.kind === 'mortar' ? 0.5 : 0.18, max: e.kind === 'mortar' ? 0.5 : 0.18 });
        Sound.cue(e.kind === 'beam' ? 'beam' : 'shot', TD[e.tower] ? TOWERS.indexOf(TD[e.tower]) : 0);
      } else if (e.type === 'hit') {
        if (e.crit && Math.random() < 0.28) this.parts.push({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * 60, vy: -Math.random() * 50, life: 0.4, max: 0.4, col: PAL.amber, sz: 2 });
      } else if (e.type === 'boom') {
        this.rings.push({ x: e.x, y: e.y, r: 8, max: e.r, life: 0.5, col: PAL.violet });
        for (let i = 0; i < 7; i++) {
          const a = i * 0.9 + Math.random();
          this.parts.push({ x: e.x, y: e.y, vx: Math.cos(a) * 80, vy: Math.sin(a) * 80, life: 0.5, max: 0.5, col: PAL.violet, sz: 2.5 });
        }
        Sound.cue('boom');
      } else if (e.type === 'kill') {
        if (this.parts.length < this.cap) for (let i = 0; i < (e.boss ? 22 : 3); i++) {
          const a = Math.random() * 6.28, s = 30 + Math.random() * 90;
          this.parts.push({ x: e.x, y: e.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.55, max: 0.55, col: e.boss ? PAL.danger : (ENEMIES[e.t] ? ENEMIES[e.t].color : PAL.moss), sz: e.boss ? 3 : 2 });
        }
        if (e.boss) { this.rings.push({ x: e.x, y: e.y, r: 10, max: 140, life: 0.9, col: PAL.gold }); this.texts.push({ x: e.x, y: e.y - 30, s: 'MONARCH DOWN', life: 1.6, col: PAL.gold, sz: 16 }); }
        Sound.cue('kill');
      } else if (e.type === 'leak') {
        this.leakFlash = 1;
        this.rings.push({ x: FIELD_X + FIELD_W - 10, y: e.y, r: 10, max: 90, life: 0.7, col: PAL.danger });
        this.texts.push({ x: FIELD_X + FIELD_W - 40, y: e.y - 24, s: 'LEAK -' + e.loss, life: 1.4, col: PAL.danger, sz: 15 });
        Sound.cue('leak');
      } else if (e.type === 'build') {
        this.rings.push({ x: e.x, y: e.y, r: 6, max: 46, life: 0.45, col: TD[e.tower] ? TD[e.tower].color : PAL.moss });
        this.parts.push({ x: e.x, y: e.y, vx: 0, vy: -30, life: 0.5, max: 0.5, col: PAL.moss, sz: 3 });
        Sound.cue('build');
      } else if (e.type === 'upgrade') {
        this.rings.push({ x: e.x, y: e.y, r: 8, max: 62, life: 0.6, col: PAL.gold });
        if (this.texts.length > 7) this.texts.shift();
        this.texts.push({ x: e.x, y: e.y - 44, s: UPG[e.up] ? UPG[e.up].name.toUpperCase() : 'UPGRADE', life: 0.9, col: PAL.gold, sz: 9 });
        Sound.cue('upgrade');
      } else if (e.type === 'sell') {
        this.rings.push({ x: e.x, y: e.y, r: 30, max: 8, life: 0.35, col: PAL.dim });
        Sound.cue('sell');
      } else if (e.type === 'snare') {
        this.rings.push({ x: e.x, y: e.y, r: 10, max: e.r, life: 0.45, col: PAL.moss });
      } else if (e.type === 'sporeburst') {
        this.rings.push({ x: e.x, y: e.y, r: 8, max: 105, life: 0.7, col: '#d98ce0' });
      } else if (e.type === 'wave') {
        if (e.wave % 5 === 0 || e.wave === 30) { this.waveBanner = 1.5; this.bannerText = e.wave === 30 ? 'FINAL WAVE' : 'WAVE ' + e.wave; }
        else this.waveBanner = Math.max(this.waveBanner, 0);
        Sound.cue('wave');
      } else if (e.type === 'clear') {
        this.texts.push({ x: VW / 2, y: 90, s: 'WAVE ' + e.wave + ' CLEARED  +' + e.bonus, life: 1.8, col: PAL.moss, sz: 18 });
        Sound.cue('clear');
      } else if (e.type === 'win') { Sound.cue('win'); }
      else if (e.type === 'lose') { Sound.cue('lose'); }
    }
  },
  update(dt) {
    this.flash *= 0.9; this.leakFlash *= 0.94; this.waveBanner = Math.max(0, this.waveBanner - dt);
    for (const a of [this.shots, this.rings, this.parts, this.texts]) {
      for (let i = a.length - 1; i >= 0; i--) {
        const p = a[i];
        p.life -= dt;
        if (p.life <= 0) { a.splice(i, 1); continue; }
        if (p.vx !== undefined) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 90 * dt; }
        if (p.max !== undefined && p.r !== undefined && a === this.rings) p.r += (p.max - p.r) * Math.min(1, dt * 7);
        if (a === this.texts) p.y -= 16 * dt;
      }
    }
  },
  draw(c) {
    c.save();
    for (const s of this.shots) {
      const a = Math.min(1, s.life / s.max);
      c.globalAlpha = a * 0.9;
      c.lineWidth = s.kind === 'beam' ? 3 : s.kind === 'chain' ? 2 : 1.6;
      c.strokeStyle = s.kind === 'beam' ? PAL.amber : s.kind === 'chain' ? '#f4c04a' : s.kind === 'mortar' ? PAL.violet : PAL.water;
      if (s.kind === 'beam') { c.shadowBlur = 18; c.shadowColor = PAL.amber; }
      c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.tx, s.ty); c.stroke();
      c.shadowBlur = 0;
    }
    c.globalAlpha = 1;
    for (const r of this.rings) {
      c.globalAlpha = Math.min(1, r.life) * 0.65;
      c.strokeStyle = r.col; c.lineWidth = 2;
      c.beginPath(); c.arc(r.x, r.y, r.r, 0, 7); c.stroke();
    }
    c.globalAlpha = 1;
    for (const p of this.parts) {
      c.globalAlpha = Math.min(1, p.life / p.max);
      c.fillStyle = p.col;
      c.fillRect(p.x - p.sz / 2, p.y - p.sz / 2, p.sz, p.sz);
    }
    c.globalAlpha = 1;
    for (const t of this.texts) {
      c.globalAlpha = Math.min(1, t.life);
      txt(c, t.s, t.x, t.y, t.sz, t.col, 'center', 700);
    }
    c.globalAlpha = 1;
    c.restore();
  },
};

const Render = {
  time: 0,
  motes: null,
  initMotes() {
    this.motes = [];
    let s = 424242;
    const r = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
    for (let i = 0; i < 90; i++) this.motes.push({ x: r() * VW, y: r() * VH, r: 0.6 + r() * 1.8, s: 4 + r() * 16, p: r() * 6.28 });
  },
  background(c) {
    const g = c.createLinearGradient(0, 0, VW, VH);
    g.addColorStop(0, '#05191c'); g.addColorStop(0.55, PAL.bg1); g.addColorStop(1, '#08201f');
    c.fillStyle = g; c.fillRect(0, 0, VW, VH);
    glow(c, 800, -120, 900, 'rgba(36,110,91,0.30)', 1);
    glow(c, 1500, 900, 700, 'rgba(20,80,95,0.22)', 1);
    c.save();
    c.strokeStyle = 'rgba(90,170,150,0.075)'; c.lineWidth = 1.5;
    for (let x = 0; x <= VW; x += 100) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, VH); c.stroke(); }
    for (let y = 0; y <= VH; y += 100) { c.beginPath(); c.moveTo(0, y); c.lineTo(VW, y); c.stroke(); }
    c.strokeStyle = 'rgba(120,200,170,0.045)';
    for (let x = -900; x < VW; x += 100) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + VH, VH); c.stroke(); }
    c.restore();
    if (!this.motes) this.initMotes();
    for (const m of this.motes) {
      const y = (m.y + this.time * m.s * 0.35) % VH;
      const x = m.x + Math.sin(this.time * 0.4 + m.p) * 12;
      c.globalAlpha = 0.16 + 0.16 * Math.sin(this.time * 1.1 + m.p);
      c.fillStyle = PAL.amber;
      c.beginPath(); c.arc(x, y, m.r, 0, 7); c.fill();
    }
    c.globalAlpha = 1;
    c.save();
    c.strokeStyle = 'rgba(70,140,105,0.16)'; c.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      const x = 90 + i * 230;
      c.beginPath(); c.moveTo(x, 0);
      c.bezierCurveTo(x + 30, 70, x - 24, 110, x + 10, 170 + (i % 3) * 34);
      c.stroke();
      for (let k = 1; k < 4; k++) {
        const yy = 45 + k * 40;
        c.fillStyle = 'rgba(90,170,120,0.13)';
        c.beginPath(); c.ellipse(x + 8 + (k % 2 ? 12 : -12), yy, 12, 5, k % 2 ? 0.4 : -0.4, 0, 7); c.fill();
      }
    }
    c.restore();
  },
  field(c, game, ui) {
    fillRR(c, FIELD_X - 8, FIELD_Y - 8, FIELD_W + 16, FIELD_H + 16, 16, 'rgba(6,26,26,0.72)');
    strokeRR(c, FIELD_X - 8, FIELD_Y - 8, FIELD_W + 16, FIELD_H + 16, 16, 'rgba(120,200,160,0.22)', 2);
    c.save();
    c.beginPath(); c.rect(FIELD_X, FIELD_Y, FIELD_W, FIELD_H); c.clip();
    const g = c.createLinearGradient(0, FIELD_Y, 0, FIELD_Y + FIELD_H);
    g.addColorStop(0, 'rgba(10,38,36,0.9)'); g.addColorStop(1, 'rgba(7,28,30,0.95)');
    c.fillStyle = g; c.fillRect(FIELD_X, FIELD_Y, FIELD_W, FIELD_H);
    c.strokeStyle = 'rgba(100,175,150,0.045)'; c.lineWidth = 1;
    for (let x = FIELD_X; x <= FIELD_X + FIELD_W; x += CELL) { c.beginPath(); c.moveTo(x, FIELD_Y); c.lineTo(x, FIELD_Y + FIELD_H); c.stroke(); }
    for (let y = FIELD_Y; y <= FIELD_Y + FIELD_H; y += CELL) { c.beginPath(); c.moveTo(FIELD_X, y); c.lineTo(FIELD_X + FIELD_W, y); c.stroke(); }
    this.decor(c);
    this.path(c, game);
    this.pads(c, game, ui);
    c.restore();
  },
  decor(c) {
    for (const [cc, r] of DECOR) {
      const x = cx(cc), y = cy(r);
      glow(c, x, y, 34, 'rgba(60,150,170,0.16)', 1);
      c.fillStyle = 'rgba(24,76,86,0.62)';
      c.beginPath(); c.ellipse(x, y, 21, 14, 0, 0, 7); c.fill();
      c.strokeStyle = 'rgba(120,210,200,0.20)'; c.lineWidth = 1;
      for (let k = 1; k <= 2; k++) { c.beginPath(); c.ellipse(x, y, 21 - k * 5, 14 - k * 3.4, 0, 0, 7); c.stroke(); }
      c.fillStyle = 'rgba(105,195,115,0.55)';
      c.beginPath(); c.moveTo(x - 3, y + 1); c.arc(x - 3, y + 1, 8, -0.5, 1.9); c.closePath(); c.fill();
      c.fillStyle = 'rgba(240,190,220,0.7)';
      c.beginPath(); c.arc(x + 4, y - 3, 2, 0, 7); c.fill();
    }
  },
  path(c, game) {
    const pts = PATH_PTS;
    const draw = (w, col, dash) => {
      c.beginPath(); c.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y);
      c.lineJoin = 'round'; c.lineCap = 'round';
      c.lineWidth = w; c.strokeStyle = col;
      if (dash) c.setLineDash(dash); else c.setLineDash([]);
      c.stroke(); c.setLineDash([]);
    };
    draw(44, 'rgba(50,90,60,0.30)');
    draw(38, '#1a332c');
    draw(38, 'rgba(90,160,90,0.10)');
    c.save();
    c.setLineDash([7, 15]); c.lineDashOffset = -this.time * 16;
    draw(2, 'rgba(150,215,140,0.28)'); c.restore();
    c.setLineDash([]);
    for (let d = 60; d < PATH_LENGTH; d += 130) {
      const p = posAt(d);
      c.save(); c.translate(p.x, p.y); c.rotate(Math.atan2(p.uy, p.ux));
      c.strokeStyle = 'rgba(160,220,150,0.22)'; c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(-5, -6); c.lineTo(2, 0); c.lineTo(-5, 6); c.stroke();
      c.restore();
    }
    const a = PATH_PTS[0], b = PATH_PTS[PATH_PTS.length - 1];
    glow(c, a.x + 8, a.y, 52, 'rgba(110,220,150,0.30)', 1);
    glow(c, b.x - 8, b.y, 62 + Math.sin(this.time * 2) * 8, 'rgba(255,90,110,0.34)', 1);
    c.strokeStyle = PAL.danger; c.lineWidth = 2; c.globalAlpha = 0.75;
    c.beginPath(); c.moveTo(b.x - 6, b.y - 24); c.lineTo(b.x - 6, b.y + 24); c.stroke();
    c.globalAlpha = 1;
  },
  pads(c, game, ui) {
    const sel = ui.shop;
    for (const s of SPOTS) {
      const x = cx(s.x), y = cy(s.y);
      if (game.bySpot.has(s.x + ',' + s.y)) continue;
      const ok = sel && SPOT_SET.has(s.x + ',' + s.y);
      c.fillStyle = ok ? 'rgba(140,225,150,0.30)' : 'rgba(110,180,150,0.13)';
      c.beginPath(); c.arc(x, y, ok ? 2.6 : 1.5, 0, 7); c.fill();
      if (ok) {
        c.strokeStyle = 'rgba(140,225,150,0.14)'; c.lineWidth = 1;
        strokeRR(c, x - CELL / 2 + 3, y - CELL / 2 + 3, CELL - 6, CELL - 6, 6, 'rgba(140,225,150,0.15)', 1);
      }
    }
  },
  range(c, x, y, r, col, alpha, dash) {
    c.save();
    c.globalAlpha = alpha;
    c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    c.globalAlpha = Math.min(1, alpha * 2.4);
    c.strokeStyle = col; c.lineWidth = 1.4;
    if (dash) c.setLineDash([6, 7]);
    c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke();
    c.restore();
  },
  networkLinks(c, game) {
    for (const net of game.nets || []) {
      for (const t of net.linked) {
        c.save();
        c.globalAlpha = 0.35 + 0.12 * Math.sin(this.time * 3 + t.x);
        c.strokeStyle = '#a7a0e8'; c.lineWidth = 1.4; c.setLineDash([4, 6]); c.lineDashOffset = -this.time * 14;
        c.beginPath(); c.moveTo(net.m.px, net.m.py); c.lineTo(t.px, t.py); c.stroke();
        c.restore();
      }
    }
  },
  towerGlyph(c, id, x, y, col) {
    c.save(); c.translate(x, y);
    c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 1.8; c.lineCap = 'round';
    if (id === 'sprinkler') {
      c.beginPath(); c.arc(0, 3, 6, Math.PI, 0); c.stroke();
      for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(i * 5, 0); c.lineTo(i * 7, -9); c.stroke(); }
      c.beginPath(); c.arc(0, 8, 2, 0, 7); c.fill();
    } else if (id === 'trellis') {
      for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(-9, i * 7); c.lineTo(9, -i * 7); c.stroke(); }
      c.beginPath(); c.moveTo(-9, -8); c.lineTo(-9, 9); c.moveTo(9, -8); c.lineTo(9, 9); c.stroke();
    } else if (id === 'beehive') {
      c.beginPath(); c.moveTo(-8, -5); c.lineTo(0, -10); c.lineTo(8, -5); c.lineTo(8, 6); c.lineTo(0, 11); c.lineTo(-8, 6); c.closePath(); c.stroke();
      for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(-6, i * 4); c.lineTo(6, i * 4); c.stroke(); }
    } else if (id === 'scarecrow') {
      c.beginPath(); c.moveTo(-9, 1); c.lineTo(9, 1); c.moveTo(0, -8); c.lineTo(0, 10); c.stroke();
      c.beginPath(); c.arc(0, -7, 4, 0, 7); c.stroke();
      c.beginPath(); c.moveTo(-6, -9); c.lineTo(6, -9); c.stroke();
    } else if (id === 'compost') {
      c.beginPath(); c.arc(0, 4, 8, Math.PI, 0); c.stroke();
      c.beginPath(); c.moveTo(-8, 4); c.lineTo(8, 4); c.stroke();
      for (const [dx, dy] of [[-5, -5], [1, -8], [6, -3]]) { c.beginPath(); c.arc(dx, dy, 1.6, 0, 7); c.fill(); }
    } else if (id === 'lantern') {
      c.beginPath(); c.moveTo(-6, -8); c.lineTo(6, -8); c.lineTo(8, 8); c.lineTo(-8, 8); c.closePath(); c.stroke();
      c.beginPath(); c.moveTo(-6, -8); c.lineTo(0, -12); c.lineTo(6, -8); c.stroke();
      c.beginPath(); c.arc(0, 0, 3, 0, 7); c.fill();
      for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; c.beginPath(); c.moveTo(Math.cos(a) * 10, Math.sin(a) * 10); c.lineTo(Math.cos(a) * 13, Math.sin(a) * 13); c.stroke(); }
    } else if (id === 'mycelium') {
      c.beginPath(); c.arc(0, 0, 3, 0, 7); c.fill();
      for (let i = 0; i < 5; i++) {
        const a = i * 1.256 + 0.3;
        c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * 10, Math.sin(a) * 10); c.stroke();
        c.beginPath(); c.arc(Math.cos(a) * 10, Math.sin(a) * 10, 1.8, 0, 7); c.fill();
      }
    }
    c.restore();
  },
  modeBadge(t) {
    if (t.id === 'lantern') return t.ups.has('prism') ? 'P3' : t.ups.has('lens') ? 'PI' : 'LT';
    if (t.id === 'mycelium') return t.ups.has('relay') ? 'RL' : 'NT';
    if (t.id === 'scarecrow') return t.ups.has('tithe') ? 'TT' : 'PN';
    if (t.id === 'trellis') return t.ups.has('graft') ? 'GV' : t.ups.has('bramble') ? 'RS' : 'TH';
    if (t.id === 'beehive') return t.ups.has('swarm') ? 'SW' : t.ups.has('mark') ? 'MK' : 'CH';
    if (t.id === 'compost') return t.ups.has('bloom') ? 'BL' : t.ups.has('loam') ? 'ST' : 'SP';
    return t.ups.has('pressure') ? 'PJ' : t.ups.has('chill') ? 'CH' : 'WJ';
  },
  statusLabel(t, game) {
    if (t.id === 'lantern') return t.ups.has('prism') ? 'PRISM x3' : t.ups.has('lens') ? 'PIERCE' : 'LIGHT';
    if (t.id === 'mycelium') return (t.ups.has('relay') ? 'RELAY ' : 'NET ') + (game.nets ? game.nets.reduce((n, z) => z.m === t ? z.linked.length : n, 0) : 0) + ' LINK';
    if (t.id === 'scarecrow') return t.ups.has('tithe') ? 'PANIC+TITHE' : 'PANIC AURA';
    if (t.id === 'trellis') return t.ups.has('graft') ? 'GROVE x' + (1 + t.grove) : t.ups.has('bramble') ? 'ROOT SNARE' : 'THORN AURA';
    if (t.id === 'beehive') return t.ups.has('swarm') ? 'SWARM CLOUD' : t.ups.has('mark') ? 'MARK+CHAIN' : 'CHAIN x3';
    if (t.id === 'compost') return t.ups.has('bloom') ? 'BLOOM SHELL' : t.ups.has('loam') ? 'STUN SHELL' : 'SPLASH';
    return t.ups.has('pressure') ? 'JET+CHILL' : t.ups.has('chill') ? 'CHILL JET' : 'WATER JET';
  },
  towers(c, game, ui) {
    this.networkLinks(c, game);
    for (const t of game.towers) {
      const d = t.def, col = d.color;
      const rad = d.range * t.rangeMul;
      const auraKind = d.kind === 'aura' || d.kind === 'support' || t.id === 'lantern';
      if (auraKind) {
        const cc = t.id === 'lantern' ? PAL.amber : t.id === 'mycelium' ? '#a7a0e8' : t.id === 'scarecrow' ? '#e89a63' : PAL.moss;
        this.range(c, t.px, t.py, rad, cc, 0.016, true);
      }
      const active = ui.selectedTower === t || (ui.hover && ui.hover.x === t.x && ui.hover.y === t.y);
      if (active) this.range(c, t.px, t.py, rad, col, 0.075, true);
      if (t.flash > 0.05) glow(c, t.px, t.py, 30, col, t.flash * 0.35);
      if (t.id === 'lantern') glow(c, t.px, t.py, rad * 0.78, 'rgba(255,220,140,0.032)', 1);
      fillRR(c, t.px - 19, t.py - 19, 38, 38, 9, 'rgba(8,28,28,0.94)');
      strokeRR(c, t.px - 19, t.py - 19, 38, 38, 9, col, active ? 2 : 1.2);
      c.save(); c.globalAlpha = 0.16; c.fillStyle = col; rr(c, t.px - 19, t.py - 19, 38, 38, 9); c.fill(); c.restore();
      this.towerGlyph(c, t.id, t.px, t.py, col);
      const ups = UPG_FOR(t.id);
      for (let i = 0; i < ups.length; i++) {
        c.fillStyle = t.ups.has(ups[i].id) ? PAL.gold : 'rgba(120,160,140,0.28)';
        c.fillRect(t.px - 8 + i * 9, t.py + 15, 6, 3);
      }
      const mode = this.modeBadge(t);
      fillRR(c, t.px + 11, t.py - 24, 16, 12, 3, 'rgba(4,20,20,0.9)');
      txt(c, mode, t.px + 19, t.py - 18, 8, col, 'center', 700);
      if (active) {
        const label = this.statusLabel(t, game);
        c.font = '600 9px "Consolas", monospace';
        const w = c.measureText(label).width + 10;
        fillRR(c, t.px - w / 2, t.py + 21, w, 13, 3, 'rgba(4,20,20,0.95)');
        txt(c, label, t.px, t.py + 27, 9, col, 'center', 700);
      }
      if (active && t.target && t.target.hp > 0) {
        c.save(); c.globalAlpha = 0.6; c.setLineDash([3, 4]); c.strokeStyle = col;
        c.beginPath(); c.moveTo(t.px, t.py); c.lineTo(t.target.x, t.target.y); c.stroke(); c.restore();
      }
      if (t.suppressed) {
        txt(c, '!', t.px + 17, t.py - 17, 13, PAL.danger, 'center', 700);
      }
    }
  },
  enemyShape(c, e, x, y, r) {
    const col = e.def.color, t = e.type;
    c.save(); c.translate(x, y);
    const ang = Math.atan2(e.uy, e.ux);
    c.rotate(ang);
    c.fillStyle = col; c.strokeStyle = 'rgba(6,24,22,0.85)'; c.lineWidth = 1.4;
    c.shadowBlur = e.def.boss ? 22 : 0; c.shadowColor = col;
    if (t === 'moth' || t === 'monarch') {
      const s = t === 'monarch' ? 1.5 : 1;
      c.beginPath(); c.ellipse(-2 * s, -7 * s, 9 * s, 6 * s, -0.5, 0, 7); c.fill(); c.stroke();
      c.beginPath(); c.ellipse(-2 * s, 7 * s, 9 * s, 6 * s, 0.5, 0, 7); c.fill(); c.stroke();
      c.fillStyle = '#2a2036'; c.beginPath(); c.ellipse(0, 0, 5 * s, 8 * s, 0, 0, 7); c.fill();
      c.beginPath(); c.moveTo(4 * s, -3 * s); c.lineTo(11 * s, -8 * s); c.moveTo(4 * s, 3 * s); c.lineTo(11 * s, 8 * s); c.stroke();
      if (t === 'monarch') {
        c.strokeStyle = PAL.gold; c.lineWidth = 2;
        c.beginPath(); c.moveTo(-2, -14); c.lineTo(-2, -22); c.moveTo(3, -14); c.lineTo(6, -21); c.stroke();
      }
    } else if (t === 'slug') {
      c.beginPath(); c.ellipse(-2, 0, r * 1.35, r * 0.75, 0, 0, 7); c.fill(); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.ellipse(-3, -3, 12, 4, -0.3, 3.4, 6); c.stroke();
      c.fillStyle = '#eafff5'; c.beginPath(); c.arc(9, -5, 2, 0, 7); c.fill();
    } else if (t === 'beetle' || t === 'scarab') {
      c.beginPath(); c.ellipse(0, 0, r, r * 0.85, 0, 0, 7); c.fill(); c.stroke();
      c.strokeStyle = t === 'scarab' ? '#e6f4ff' : '#3b4552'; c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(-r * 0.8, 0); c.lineTo(r * 0.8, 0); c.stroke();
      for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(i * 5, -r * 0.7); c.lineTo(i * 5, r * 0.7); c.stroke(); }
      c.strokeStyle = 'rgba(10,30,28,0.6)';
      for (let i = -1; i <= 1; i += 2) { c.beginPath(); c.moveTo(-2, i * r * 0.8); c.lineTo(-6, i * (r + 4)); c.stroke(); }
    } else if (t === 'wasp' || t === 'locust' || t === 'locustling') {
      c.fillStyle = 'rgba(230,255,240,0.35)';
      c.beginPath(); c.ellipse(-2, -r * 0.8, r * 0.9, r * 0.45, -0.5, 0, 7); c.fill();
      c.beginPath(); c.ellipse(-2, r * 0.8, r * 0.9, r * 0.45, 0.5, 0, 7); c.fill();
      c.fillStyle = col; c.beginPath(); c.ellipse(0, 0, r, r * 0.62, 0, 0, 7); c.fill(); c.stroke();
      c.strokeStyle = '#3a2a18'; c.beginPath(); c.moveTo(-2, -r * 0.5); c.lineTo(-2, r * 0.5); c.moveTo(3, -r * 0.4); c.lineTo(3, r * 0.4); c.stroke();
    } else if (t === 'borer') {
      for (let i = -1; i <= 1; i++) { c.beginPath(); c.ellipse(i * r * 0.65, 0, r * 0.45, r * 0.7, 0, 0, 7); c.fill(); c.stroke(); }
      c.strokeStyle = '#5a3320'; c.beginPath(); c.moveTo(r * 0.9, 0); c.lineTo(r * 1.5, 0); c.stroke();
    } else if (t === 'spore') {
      c.beginPath();
      for (let i = 0; i < 12; i++) { const a = i * 0.5236, rr2 = i % 2 ? r * 0.8 : r * 1.15; c.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2); }
      c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#f0d0ff'; c.beginPath(); c.arc(0, 0, 3, 0, 7); c.fill();
    } else if (t === 'creeper') {
      c.strokeStyle = col; c.lineWidth = r * 0.8; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-r, 0); c.quadraticCurveTo(0, -r, r, 0); c.stroke();
      c.strokeStyle = '#1c4a2a'; c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(-r, 0); c.quadraticCurveTo(0, -r, r, 0); c.stroke();
      c.fillStyle = '#d8ff9a'; c.beginPath(); c.arc(r * 0.7, -2, 2.5, 0, 7); c.fill();
    } else {
      c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.stroke();
      c.strokeStyle = 'rgba(10,40,25,0.5)';
      c.beginPath(); c.arc(0, 0, r * 0.55, 0.2, 2.8); c.stroke();
      c.fillStyle = '#f4ffd8'; c.beginPath(); c.arc(r * 0.4, -r * 0.3, 1.8, 0, 7); c.fill();
    }
    c.restore();
  },
  enemies(c, game) {
    for (const e of game.enemies) {
      if (e.hp <= 0) continue;
      const r = e.def.r;
      if (e.cloaked && !e.lit) {
        c.save(); c.globalAlpha = 0.42;
        glow(c, e.x, e.y, r * 2.2, 'rgba(180,140,220,0.20)', 1);
        c.restore();
      }
      if (e.burrowed) {
        c.save(); c.globalAlpha = 0.55;
        c.strokeStyle = '#d59a72'; c.setLineDash([3, 4]); c.lineWidth = 1.6;
        c.beginPath(); c.arc(e.x, e.y, r + 4, 0, 7); c.stroke(); c.restore();
      }
      if (e.dist / PATH_LENGTH > 0.82) glow(c, e.x, e.y, r * 3, 'rgba(255,90,110,0.20)', 1);
      c.save();
      if (e.cloaked && !e.lit) c.globalAlpha = 0.55;
      if (e.burrowed) c.globalAlpha = 0.35;
      this.enemyShape(c, e, e.x, e.y, r);
      c.restore();
      if (e.flashes > 0.03) { c.save(); c.globalAlpha = e.flashes * 0.42; c.strokeStyle = '#ffffff'; c.lineWidth = 1.5; c.beginPath(); c.arc(e.x, e.y, r * 0.92, 0, 7); c.stroke(); c.restore(); }
      const hp = Math.max(0, e.hp / e.maxHp);
      const w = Math.max(18, r * 2 + 8), yy = e.y - r - 9;
      c.fillStyle = 'rgba(4,20,18,0.85)'; c.fillRect(e.x - w / 2, yy, w, 3.5);
      c.fillStyle = hp > 0.6 ? '#8fe07a' : hp > 0.3 ? PAL.gold : PAL.danger;
      c.fillRect(e.x - w / 2, yy, w * hp, 3.5);
      let px = e.x - 10;
      const pip = (col, sym) => { txt(c, sym, px, yy - 7, 9, col, 'center', 700); px += 9; };
      if (e.def.flat) pip('#b9d9ef', '▣');
      if (e.def.resist) pip('#aeb9c9', '◆');
      if (e.cloaked) pip(e.lit ? PAL.amber : '#c9a7e8', '◐');
      if (e.def.evade) pip('#f2a86a', '≈');
      if (e.def.regen) pip('#7fcf8e', '+');
      if (e.def.deathHeal) pip('#d98ce0', '✿');
      if (e.def.burrow && e.burrowed) pip('#d59a72', '⋯');
      if (game.t < e.markUntil) pip(PAL.gold, '•');
      if (game.t < e.panicUntil) pip('#e89a63', '!');
      if (game.t < e.stunUntil) pip('#9ad8ff', '✳');
      else if (game.t < e.slowUntil) pip('#8fd8ff', '❄');
      if (e.def.suppress) {
        c.save(); c.globalAlpha = 0.16; c.setLineDash([4, 6]); c.strokeStyle = PAL.danger; c.lineWidth = 2;
        c.beginPath(); c.arc(e.x, e.y, e.def.suppress, 0, 7); c.stroke(); c.restore();
      }
    }
  },
  clouds(c, game) {
    for (const cl of game.clouds) {
      const a = Math.min(1, (cl.until - game.t) / 0.5);
      const col = cl.kind === 'swarm' ? '#f4c04a' : PAL.violet;
      c.save(); c.globalAlpha = 0.10 * a; c.fillStyle = col;
      c.beginPath(); c.arc(cl.x, cl.y, cl.r, 0, 7); c.fill();
      c.globalAlpha = 0.5 * a; c.setLineDash([5, 6]); c.strokeStyle = col; c.lineWidth = 1.6;
      c.beginPath(); c.arc(cl.x, cl.y, cl.r, 0, 7); c.stroke();
      c.restore();
      for (let i = 0; i < 5; i++) {
        const ang = this.time * 1.7 + i * 1.26;
        c.globalAlpha = 0.55 * a; c.fillStyle = col;
        c.beginPath(); c.arc(cl.x + Math.cos(ang) * cl.r * 0.6, cl.y + Math.sin(ang) * cl.r * 0.6, 2.2, 0, 7); c.fill();
      }
      c.globalAlpha = 1;
    }
    for (const p of game.projectiles) {
      glow(c, p.x, p.y, 14, 'rgba(197,140,224,0.5)', 1);
      c.fillStyle = '#e3c2f2'; c.beginPath(); c.arc(p.x, p.y, 4, 0, 7); c.fill();
      c.save(); c.globalAlpha = 0.3; c.setLineDash([2, 4]); c.strokeStyle = PAL.violet;
      c.beginPath(); c.arc(p.tx, p.ty, p.ups.has('loam') ? 78 : 62, 0, 7); c.stroke(); c.restore();
    }
  },
  danger(c, game) {
    const f = game.forecast(4);
    const near = game.enemies.filter((e) => e.hp > 0 && e.dist / PATH_LENGTH > 0.8).length;
    if (near > 0) {
      const y = PATH_PTS[PATH_PTS.length - 1].y;
      const a = 0.4 + 0.3 * Math.sin(this.time * 6);
      c.save(); c.globalAlpha = a;
      txt(c, '◄ ' + near + ' AT THE GATE', FIELD_X + FIELD_W - 12, y - 42, 12, PAL.danger, 'right', 700);
      c.restore();
    }
    return f;
  },
  hoverGhost(c, game, ui) {
    if (!ui.hover) return;
    const h = ui.hover;
    if (!SPOT_SET.has(h.x + ',' + h.y)) return;
    const x = cx(h.x), y = cy(h.y);
    const t = game.bySpot.get(h.x + ',' + h.y);
    if (ui.shop && !t) {
      const d = TD[ui.shop];
      const afford = game.credits >= d.cost;
      c.save(); c.globalAlpha = 0.8;
      strokeRR(c, x - 19, y - 19, 38, 38, 9, afford ? d.color : PAL.danger, 2);
      this.towerGlyph(c, d.id, x, y, afford ? d.color : PAL.danger);
      c.restore();
      this.range(c, x, y, d.range, afford ? d.color : PAL.danger, 0.07, true);
      mono(c, afford ? d.cost + 'c' : 'NEED ' + (d.cost - game.credits), x, y - 30, 10, afford ? PAL.gold : PAL.danger, 'center');
    } else if (!t) {
      strokeRR(c, x - CELL / 2 + 2, y - CELL / 2 + 2, CELL - 4, CELL - 4, 6, 'rgba(160,230,180,0.5)', 1.4);
    }
  },
  wrap(c, s, x, y, maxW, lh, size, col, maxLines) {
    c.font = '500 ' + size + 'px "Trebuchet MS", sans-serif';
    c.textAlign = 'left'; c.textBaseline = 'middle';
    const words = s.split(' ');
    let line = '', n = 0;
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (c.measureText(t).width > maxW && line) {
        c.fillStyle = col; c.fillText(line, x, y + n * lh);
        n++; line = w;
        if (maxLines && n >= maxLines) return n;
      } else line = t;
    }
    if (line) { c.fillStyle = col; c.fillText(line, x, y + n * lh); n++; }
    return n;
  },
  button(c, b, ui) {
    const hov = ui.hoverBtn === b.id;
    fillRR(c, b.x, b.y, b.w, b.h, 6, b.active ? 'rgba(120,215,150,0.20)' : hov ? 'rgba(120,200,170,0.14)' : 'rgba(8,30,30,0.72)');
    strokeRR(c, b.x, b.y, b.w, b.h, 6, b.active ? 'rgba(150,235,170,0.75)' : 'rgba(110,180,155,0.3)', 1.2);
    txt(c, b.label, b.x + b.w / 2, b.y + b.h / 2 + 0.5, b.size || 12, b.active ? PAL.moss : b.danger ? PAL.danger : hov ? PAL.ink : PAL.dim, 'center', 700);
  },
  hud(c, game, ui, buttons) {
    fillRR(c, 0, 0, VW, 112, 0, 'rgba(5,20,21,0.92)');
    c.strokeStyle = 'rgba(120,200,160,0.22)'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(0, 111); c.lineTo(VW, 111); c.stroke();
    glow(c, 140, 0, 260, 'rgba(80,190,140,0.16)', 1);
    txt(c, 'HOTHOUSE', 40, 38, 30, PAL.ink, 'left', 700);
    txt(c, 'N I G H T   B L O O M', 42, 66, 11, PAL.moss, 'left', 700);
    txt(c, 'GLASS ARK 07  ·  KEEP THE LAST BLOOM ALIVE', 42, 88, 10, PAL.dim, 'left', 500);

    const chips = [
      { l: 'WAVE', v: String(game.wave).padStart(2, '0') + ' / 30', col: PAL.ink, x: 340 },
      { l: 'BLOOM INTEGRITY', v: String(game.lives) + ' / 22', col: game.lives <= 6 ? PAL.danger : PAL.moss, x: 480 },
      { l: 'CREDITS', v: String(game.credits), col: PAL.gold, x: 660 },
    ];
    for (const ch of chips) {
      fillRR(c, ch.x, 24, ch.w || 150, 64, 8, 'rgba(10,38,36,0.8)');
      strokeRR(c, ch.x, 24, ch.w || 150, 64, 8, 'rgba(110,185,155,0.22)', 1);
      txt(c, ch.l, ch.x + 12, 42, 9, PAL.dim, 'left', 700);
      txt(c, ch.v, ch.x + 12, 66, 22, ch.col, 'left', 700);
    }
    for (const b of buttons) if (b.zone === 'hud' || !b.zone) this.button(c, b, ui);
    const pct = game.phase === 'wave' ? Math.min(1, game.qi / Math.max(1, game.spawnQueue.length)) : 1;
    c.fillStyle = 'rgba(120,200,160,0.15)'; c.fillRect(340, 98, 480, 3);
    c.fillStyle = PAL.moss; c.fillRect(340, 98, 480 * pct, 3);
    txt(c, game.phase === 'wave' ? 'SPAWNING ' + game.qi + '/' + game.spawnQueue.length : 'BUILD PHASE', 830, 99, 9, PAL.dim, 'left', 600);
    if (ui.film) {
      txt(c, 'AUTOPLAY · SEED 1 · WIN SCRIPT', 1256, 99, 9, PAL.gold, 'right', 700);
    } else {
      txt(c, 'SEED 1', 1256, 99, 9, PAL.dim, 'right', 600);
    }
  },
  panel(c, game, ui, forecast) {
    const X = 1250, W = 342;
    fillRR(c, X, 120, W, 720, 12, 'rgba(6,26,26,0.88)');
    strokeRR(c, X, 120, W, 720, 12, 'rgba(120,200,160,0.24)', 1.5);
    txt(c, "GARDENER'S DESK", X + 14, 138, 12, PAL.ink, 'left', 700);
    txt(c, ui.film ? 'WATCHING' : (ui.paused ? 'PAUSED' : 'RUNNING'), X + W - 14, 138, 10, ui.paused && !ui.film ? PAL.gold : PAL.moss, 'right', 700);

    const def = WAVES[Math.min(WAVES.length - 1, game.wave - 1)];
    const next = game.phase === 'ready' || game.phase === 'inter' ? WAVES[Math.min(WAVES.length - 1, game.wave)] : def;
    const agg = {};
    for (const g of (next ? next.groups : [])) agg[g.t] = (agg[g.t] || 0) + g.n;
    txt(c, (game.phase === 'wave' ? 'IN THIS WAVE' : 'NEXT WAVE  ' + (Math.min(30, game.wave + 1))), X + 14, 162, 10, PAL.dim, 'left', 700);
    let px = X + 14, py = 182;
    for (const [k, n] of Object.entries(agg)) {
      const d = ENEMIES[k];
      const s = n + ' ' + (d.name.length > 12 ? d.name.slice(0, 11) : d.name);
      c.font = '600 10px "Trebuchet MS", sans-serif';
      const w = c.measureText(s).width + 22;
      if (px + w > X + W - 10) { px = X + 14; py += 20; }
      fillRR(c, px, py - 9, w, 17, 4, 'rgba(20,54,48,0.8)');
      c.fillStyle = d.color; c.beginPath(); c.arc(px + 8, py - 0.5, 3.4, 0, 7); c.fill();
      txt(c, s, px + 15, py, 10, PAL.ink, 'left', 600);
      px += w + 5;
    }
    const sep = (y) => { c.strokeStyle = 'rgba(110,180,155,0.16)'; c.beginPath(); c.moveTo(X + 12, y); c.lineTo(X + W - 12, y); c.stroke(); };
    sep(210);
    txt(c, 'BUILD   ·   KEYS 1 - 7', X + 14, 226, 10, PAL.dim, 'left', 700);
    for (let i = 0; i < TOWERS.length; i++) {
      const d = TOWERS[i], y = 242 + i * 32;
      const sel = ui.shop === d.id;
      const aff = game.credits >= d.cost;
      fillRR(c, X + 12, y, W - 24, 29, 5, sel ? 'rgba(120,215,150,0.16)' : 'rgba(12,42,39,0.7)');
      if (sel) strokeRR(c, X + 12, y, W - 24, 29, 5, 'rgba(150,235,170,0.7)', 1.5);
      fillRR(c, X + 18, y + 5, 19, 19, 4, 'rgba(6,26,26,0.9)');
      txt(c, String(i + 1), X + 27.5, y + 14.5, 11, PAL.dim, 'center', 700);
      c.fillStyle = d.color; c.beginPath(); c.arc(X + 47, y + 14, 4.5, 0, 7); c.fill();
      txt(c, d.name, X + 58, y + 14, 12, sel ? PAL.ink : '#c3e2d3', 'left', 600);
      txt(c, d.cost + 'c', X + W - 22, y + 14, 12, aff ? PAL.gold : PAL.danger, 'right', 700);
      if (!aff) txt(c, 'short ' + (d.cost - game.credits), X + W - 58, y + 14, 9, PAL.danger, 'right', 600);
    }
    sep(474);
    txt(c, ui.selectedTower ? 'SELECTED TOWER' : ui.shop ? 'ABOUT TO PLACE' : 'INSPECTOR', X + 14, 490, 10, PAL.dim, 'left', 700);
    const t = ui.selectedTower;
    if (t) {
      const d = t.def;
      txt(c, d.name.toUpperCase(), X + 14, 511, 14, d.color, 'left', 700);
      txt(c, d.role + '  ·  ' + Render.statusLabel(t, game), X + 14, 529, 9, PAL.dim, 'left', 600);
      const ups = UPG_FOR(t.id);
      for (let i = 0; i < ups.length; i++) {
        const u = ups[i], y = 542 + i * 26;
        const has = t.ups.has(u.id), aff = game.credits >= u.cost;
        fillRR(c, X + 12, y, W - 24, 23, 4, has ? 'rgba(244,200,97,0.13)' : 'rgba(12,42,39,0.75)');
        txt(c, (has ? '✓ ' : '') + u.name, X + 18, y + 11.5, 11, has ? PAL.gold : PAL.ink, 'left', 600);
        txt(c, has ? 'OWNED' : u.cost + 'c', X + W - 20, y + 11.5, 11, has ? PAL.gold : aff ? PAL.gold : PAL.danger, 'right', 700);
        ui.upgradeRows.push({ x: X + 12, y, w: W - 24, h: 23, id: u.id, tower: t });
      }
      txt(c, 'U upgrade   ·   S sell   ·   ' + Math.round(t.damage) + ' dmg dealt', X + 14, 596, 9, PAL.dim, 'left', 600);
    } else if (ui.shop) {
      const d = TD[ui.shop];
      txt(c, d.name.toUpperCase(), X + 14, 511, 14, d.color, 'left', 700);
      txt(c, 'COST ' + d.cost + ' · RANGE ' + d.range + ' · ' + d.kind.toUpperCase(), X + 14, 529, 9, PAL.gold, 'left', 600);
      this.wrap(c, d.blurb, X + 14, 548, W - 30, 14, 10, '#b9d9c9', 3);
      txt(c, 'CLICK A PAD TO PLACE  ·  ESC TO CANCEL', X + 14, 596, 9, PAL.moss, 'left', 700);
    } else {
      this.wrap(c, 'Click a tower to inspect it and buy the upgrade that changes how it works.', X + 14, 516, W - 30, 13, 10, '#b9d9c9', 2);
      txt(c, 'TILE MODE BADGES', X + 14, 550, 9, PAL.gold, 'left', 700);
      this.wrap(c, 'LT light · PI pierce · P3 prism · NT network · RL relay · PN panic · TT tithe · TH thorns · RS roots · GV grove · CH chain · MK mark · SW swarm · SP shell · ST stun · BL bloom · WJ water · PJ jet', X + 14, 566, W - 30, 11, 9, PAL.dim, 3);
    }
    sep(604);
    txt(c, 'LEAK WATCH', X + 14, 620, 10, PAL.dim, 'left', 700);
    txt(c, 'ETA TO GATE', X + W - 14, 620, 9, PAL.dim, 'right', 600);
    for (let i = 0; i < 4; i++) {
      const f = forecast[i], y = 638 + i * 17;
      if (!f) { txt(c, '— clear —', X + 14, y, 9, 'rgba(140,190,165,0.5)', 'left', 500); continue; }
      const d = ENEMIES[f.type];
      c.fillStyle = d.color; c.beginPath(); c.arc(X + 18, y, 3, 0, 7); c.fill();
      txt(c, f.name, X + 26, y, 10, f.pct > 0.85 ? PAL.danger : PAL.ink, 'left', 600);
      const bw = 86, bx = X + 160;
      c.fillStyle = 'rgba(120,180,150,0.2)'; c.fillRect(bx, y - 2, bw, 4);
      c.fillStyle = f.hp / f.maxHp > 0.5 ? PAL.moss : PAL.danger; c.fillRect(bx, y - 2, bw * (f.hp / f.maxHp), 4);
      txt(c, (f.eta < 1 ? '<1' : Math.round(f.eta)) + 's', X + W - 16, y, 10, f.pct > 0.85 ? PAL.danger : PAL.dim, 'right', 700);
    }
    const last = game.leaks[game.leaks.length - 1];
    if (last) {
      txt(c, 'LAST LEAK', X + 14, 714, 9, PAL.danger, 'left', 700);
      txt(c, last.name + ': ' + last.reason.slice(0, 42), X + 14, 730, 9, '#e2a9ae', 'left', 500);
    } else { txt(c, 'NO LEAKS YET — the glass holds', X + 14, 722, 9, PAL.moss, 'left', 600); }
    sep(742);
    txt(c, 'FIELD NOTES', X + 14, 756, 10, PAL.dim, 'left', 700);
    const notes = game.log.slice(-5);
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i], leak = n.s.startsWith('LEAK'), build = n.s.startsWith('Built'), clr = n.s.startsWith('Wave');
      txt(c, '› ' + n.s.slice(0, 46), X + 14, 776 + i * 14, 9, leak ? PAL.danger : build ? PAL.moss : clr ? PAL.gold : '#9dc4b4', 'left', 500);
    }
  },
  bottom(c, game, ui) {
    fillRR(c, 0, 848, VW, 52, 0, 'rgba(5,20,21,0.9)');
    c.strokeStyle = 'rgba(120,200,160,0.2)'; c.beginPath(); c.moveTo(0, 848); c.lineTo(VW, 848); c.stroke();
    txt(c, 'SPACE pause  ·  1-7 build  ·  U upgrade  ·  S sell  ·  CTRL+Z undo  ·  N next wave  ·  1/2/4 speeds: [ ]  ·  M mute  ·  H help', 40, 866, 10, PAL.dim, 'left', 600);
    const status = ui.film ? 'AUTOPLAY: a good gardener plays the winning line'
      : ui.paused ? 'PAUSED · build and undo freely · ' + (ui.undoStack.length ? ui.undoStack.length + ' action(s) undoable' : 'nothing to undo')
      : game.phase === 'ready' ? 'WAVE CLEARED · press N to send the next wave'
      : 'DEFENDING · ' + game.enemies.length + ' pests on the glass';
    txt(c, status, 40, 886, 11, ui.paused && !ui.film ? PAL.gold : PAL.moss, 'left', 700);
    const bars = 22, bx = VW - 250;
    for (let i = 0; i < bars; i++) {
      const h = 5 + Math.abs(Math.sin(this.time * 2.2 + i * 0.7)) * (Sound.muted ? 3 : 14 + Sound.pulse * 10);
      c.fillStyle = Sound.muted ? 'rgba(140,180,160,0.25)' : 'rgba(140,220,170,' + (0.3 + h / 40) + ')';
      c.fillRect(bx + i * 10, 884 - h / 2, 5, h);
    }
    txt(c, Sound.muted ? 'SOUND OFF' : 'SOUND ON', VW - 40, 866, 10, Sound.muted ? PAL.dim : PAL.moss, 'right', 700);
  },
  codex(c) {
    c.fillStyle = 'rgba(3,14,15,0.94)'; c.fillRect(0, 0, VW, VH);
    glow(c, VW / 2, 400, 900, 'rgba(70,180,130,0.14)', 1);
    txt(c, 'THE GARDENER’S CODEX', VW / 2, 46, 30, PAL.ink, 'center', 700);
    txt(c, 'every pest answers to something  ·  press H or ESC to close', VW / 2, 76, 12, PAL.dim, 'center', 500);
    const cols = [60, 560, 1060];
    txt(c, 'THE SEVEN GARDENERS', cols[0], 112, 15, PAL.moss, 'left', 700);
    for (let i = 0; i < TOWERS.length; i++) {
      const d = TOWERS[i], y = 140 + i * 96;
      fillRR(c, cols[0] - 10, y - 14, 480, 88, 8, 'rgba(10,38,36,0.72)');
      c.fillStyle = d.color; c.beginPath(); c.arc(cols[0] + 10, y + 6, 6, 0, 7); c.fill();
      txt(c, (i + 1) + '  ' + d.name.toUpperCase(), cols[0] + 26, y + 4, 14, d.color, 'left', 700);
      txt(c, d.cost + 'c  ·  ' + d.role + '  ·  range ' + d.range, cols[0] + 300, y + 4, 10, PAL.gold, 'left', 600);
      this.wrap(c, d.blurb, cols[0] + 26, y + 26, 440, 14, 10, '#b9d9c9', 2);
      const ups = UPG_FOR(d.id);
      txt(c, ups.map((u) => u.name + ' ' + u.cost + 'c').join('   /   '), cols[0] + 26, y + 62, 10, PAL.amber, 'left', 600);
    }
    txt(c, 'THE ELEVEN PESTS', cols[1], 112, 15, PAL.danger, 'left', 700);
    const pests = ['aphid', 'scarab', 'beetle', 'moth', 'slug', 'locust', 'borer', 'spore', 'creeper', 'wasp', 'monarch'];
    const ans = [
      'Swarm. Cheap rapid fire clears them.',
      'Plating soaks small hits. Big hits, auras, or a Scarecrow stripping armour.',
      '45% resistance. Ground Lens ignores it; Scarecrow cuts it to a quarter.',
      'Shaded: 80% damage lost until a Lantern lights it. Prism / Light Relay spread the light.',
      'Huge HP, slow-immune, half damage from water. Needs burst, not chip damage.',
      'Splits into two fast broodlings. Chain, splash and clouds answer crowds.',
      'Burrows for 1.4s of every 3.4s. Auras and clouds hit it underground.',
      'Death heals and armours everything nearby. Kill it early or far from the crowd.',
      'Regenerates, accelerates, immune to splash. Needs sustained direct fire.',
      'Dodges half of all projectiles. Beams and auras never miss.',
      'Boss: resist, suppression aura, cloak bursts, spawns aphids, costs 4 lives.',
    ];
    for (let i = 0; i < pests.length; i++) {
      const d = ENEMIES[pests[i]], y = 140 + i * 62;
      fillRR(c, cols[1] - 10, y - 14, 480, 56, 8, 'rgba(10,38,36,0.72)');
      c.fillStyle = d.color; c.beginPath(); c.arc(cols[1] + 10, y + 4, 6, 0, 7); c.fill();
      txt(c, d.name.toUpperCase(), cols[1] + 26, y + 2, 13, d.color, 'left', 700);
      this.wrap(c, ans[i], cols[1] + 26, y + 22, 440, 13, 10, '#b9d9c9', 2);
    }
    txt(c, 'COMBOS THAT WIN ARGUMENTS', cols[2], 112, 15, PAL.gold, 'left', 700);
    const combos = [
      ['LIGHT + NETWORK', 'Storm Lantern reveals shade moths. Mycelium Light Relay conducts that light to every linked tower — suddenly the whole kill-box can see.'],
      ['PANIC + BURST', 'Scarecrow cuts armour to a quarter and adds +35% damage taken. A Lens Lantern or a Bloom shell inside that aura does the rest.'],
      ['GROVES', 'Grafted Thorn Trellises fuse when within two pads. Aura radius +40% and +18% damage per neighbour — and thorns hit burrowed pests.'],
      ['MARK + SWARM', 'Pollen Mark adds +25% damage from every source. Lingering Swarm and Fungal Bloom clouds then tick that bonus on a whole crowd.'],
      ['ROOTS + SHELLS', 'Root Snare holds pests inside theSpore Mortar blast. Heavy Loam stuns again on impact; Fungal Bloom clouds finish what crawls out.'],
      ['THE TRAP', 'Only cheapest towers is a wall of wet paper: plating, shade, regen and dodge all answer it at once. Build wide early, then specialise.'],
    ];
    let y = 140;
    for (const [title, body] of combos) {
      const n = this.wrap(c, body, cols[2], y + 26, 470, 15, 11, '#b9d9c9', 3);
      fillRR(c, cols[2] - 10, y - 14, 490, 30 + n * 15 + 14, 8, 'rgba(10,38,36,0.72)');
      txt(c, title, cols[2], y + 4, 13, PAL.gold, 'left', 700);
      this.wrap(c, body, cols[2], y + 28, 470, 15, 11, '#b9d9c9', 3);
      y += 44 + n * 15;
    }
    txt(c, 'ECONOMY', cols[2], 700, 13, PAL.gold, 'left', 700);
    this.wrap(c, 'Credits come from a wave stipend, kill bounties and a clear bonus. Harvest Tithe pays +60% for kills inside a Scarecrow aura. Selling refunds 65% of everything spent.', cols[2], 722, 470, 15, 11, '#b9d9c9', 5);
  },
  overlay(c, game, ui) {
    if (ui.help) return;
    if (ui.mode === 'title') {
      c.fillStyle = 'rgba(3,14,15,0.86)'; c.fillRect(0, 0, VW, VH);
      glow(c, VW / 2, 430, 620, 'rgba(70,180,130,0.24)', 1);
      txt(c, 'HOTHOUSE', VW / 2, 330, 78, PAL.ink, 'center', 700);
      txt(c, 'N I G H T   B L O O M', VW / 2, 390, 20, PAL.moss, 'center', 700);
      txt(c, 'The last garden on earth is inside a glass ark. Something is eating its way in.', VW / 2, 450, 17, '#bfe2d0', 'center', 500);
      this.wrap(c, 'Seven kinds of gardener. Eleven kinds of pest. Thirty waves. Cheap guns will not save you — learn which towers answer which pests, then combine them. Build while paused, undo your mistakes, and keep the Bloom alive.', VW / 2 - 380, 500, 760, 26, 14, PAL.dim, 3);
      const p = 0.6 + 0.4 * Math.sin(this.time * 3);
      c.globalAlpha = p;
      fillRR(c, VW / 2 - 160, 600, 320, 54, 10, 'rgba(120,220,150,0.14)');
      strokeRR(c, VW / 2 - 160, 600, 320, 54, 10, 'rgba(150,235,170,0.8)', 2);
      c.globalAlpha = 1;
      txt(c, ui.film ? 'A GOOD GARDENER PLAYS ITSELF' : 'ENTER THE GLASS  ·  CLICK / ENTER', VW / 2, 627, 15, PAL.ink, 'center', 700);
      txt(c, ui.film ? 'SEED 1  ·  30 WAVES  ·  WIN SCRIPT  ·  SOUND ON' : 'SPACE pause   ·   1-7 pick a gardener   ·   click a pad to build', VW / 2, 690, 12, PAL.dim, 'center', 600);
      return;
    }
    if (ui.mode === 'over') {
      c.fillStyle = game.won ? 'rgba(6,30,22,0.82)' : 'rgba(30,8,14,0.84)'; c.fillRect(0, 0, VW, VH);
      glow(c, VW / 2, 420, 560, game.won ? 'rgba(120,230,150,0.25)' : 'rgba(255,90,110,0.22)', 1);
      txt(c, game.won ? 'THE BLOOM SURVIVES' : 'THE GLASS BREAKS', VW / 2, 360, 58, game.won ? PAL.moss : PAL.danger, 'center', 700);
      txt(c, game.won ? '30 waves held · ' + game.lives + ' integrity left' : 'fell on wave ' + game.wave + ' of 30', VW / 2, 420, 20, PAL.ink, 'center', 600);
      txt(c, game.kills + ' pests stopped  ·  ' + game.towers.length + ' gardeners planted  ·  ' + game.spent + 'c spent', VW / 2, 462, 14, PAL.dim, 'center', 500);
      if (game.leaks.length) txt(c, 'last leak: ' + game.leaks[game.leaks.length - 1].name + ' — ' + game.leaks[game.leaks.length - 1].reason, VW / 2, 496, 13, '#e2a9ae', 'center', 500);
      txt(c, 'press R to plant again', VW / 2, 560, 14, PAL.gold, 'center', 700);
      return;
    }
    if (ui.paused && !ui.film && game.phase !== 'ready') {
      fillRR(c, FIELD_X + 380, FIELD_Y + 12, 440, 40, 8, 'rgba(8,30,28,0.85)');
      strokeRR(c, FIELD_X + 380, FIELD_Y + 12, 440, 40, 8, 'rgba(244,200,97,0.5)', 1.2);
      txt(c, '⏸  PAUSED  ·  BUILD PHASE  ·  UNDO AVAILABLE', FIELD_X + 600, FIELD_Y + 32, 13, PAL.gold, 'center', 700);
    } else if (game.phase === 'ready' && !ui.film) {
      fillRR(c, FIELD_X + 380, FIELD_Y + 12, 440, 40, 8, 'rgba(8,30,28,0.85)');
      strokeRR(c, FIELD_X + 380, FIELD_Y + 12, 440, 40, 8, 'rgba(140,225,150,0.6)', 1.2);
      txt(c, 'WAVE CLEARED  ·  PRESS N OR CLICK TO SEND NEXT', FIELD_X + 600, FIELD_Y + 32, 13, PAL.moss, 'center', 700);
    }
    if (FX.waveBanner > 0) {
      const a = Math.min(1, FX.waveBanner, (2.4 - FX.waveBanner) * 3);
      c.save(); c.globalAlpha = a;
      glow(c, VW / 2, 200, 260, 'rgba(120,220,150,0.16)', 1);
      txt(c, FX.bannerText, VW / 2, 190, 38, PAL.ink, 'center', 700);
      c.restore();
    }
    if (FX.leakFlash > 0.02) {
      c.save(); c.globalAlpha = FX.leakFlash * 0.25; c.fillStyle = PAL.danger; c.fillRect(0, 0, VW, VH); c.restore();
    }
  },
};


const UI = {
  canvas: null, ctx: null, dpr: 1, scale: 1, ox: 0, oy: 0,
  game: null, film: false, filmSpeed: 27.5, mode: 'title', paused: true,
  speed: 1, shop: null, selectedTower: null, hover: null, hoverBtn: null,
  undoStack: [], upgradeRows: [], help: false, buttons: [], message: '', messageT: 0,
  lastFrame: 0, acc: 0, running: true, startedAt: 0,
};

function snapshot() {
  const g = UI.game;
  return {
    credits: g.credits, spent: g.spent,
    towers: g.towers.map((t) => ({ id: t.id, x: t.x, y: t.y, ups: [...t.ups], cd: t.cd, damage: t.damage, shots: t.shots })),
  };
}
function restore(s) {
  const g = UI.game;
  g.credits = s.credits; g.spent = s.spent;
  g.towers = s.towers.map((z) => ({
    id: z.id, def: TD[z.id], x: z.x, y: z.y, px: cx(z.x), py: cy(z.y),
    ups: new Set(z.ups), cd: z.cd, fireMul: 1, dmgMul: 1, rangeMul: 1, linked: 0,
    grove: 0, suppressed: false, pulse: 0, flash: 0, target: null, shots: z.shots, damage: z.damage,
  }));
  g.bySpot = new Map(g.towers.map((t) => [t.x + ',' + t.y, t]));
  g.nets = [];
  UI.selectedTower = null;
}
function say(s) { UI.message = s; UI.messageT = 2.2; }
function pushUndo() { if (UI.paused && !UI.film) UI.undoStack.push(snapshot()); }
function doOrder(o) {
  const g = UI.game;
  if (o.action === 'build' || o.action === 'upgrade' || o.action === 'sell') pushUndo();
  const r = g.order(o);
  if (!r.ok) { Sound.cue('deny'); say('CANNOT: ' + r.why); }
  else if (o.action === 'build') { UI.selectedTower = g.bySpot.get(o.x + ',' + o.y); }
  return r;
}
function undo() {
  if (UI.film) return;
  if (!UI.paused) { say('UNDO ONLY WHILE PAUSED'); Sound.cue('deny'); return; }
  if (!UI.undoStack.length) { say('NOTHING TO UNDO THIS PAUSE'); Sound.cue('deny'); return; }
  restore(UI.undoStack.pop());
  Sound.cue('undo'); say('UNDONE');
}
function buildButtons() {
  const B = [];
  const add = (id, x, y, w, h, label, opt) => B.push(Object.assign({ id, x, y, w, h, label, zone: 'hud', size: 12 }, opt || {}));
  add('pause', 900, 20, 96, 32, UI.paused && !UI.film ? '▶  RUN' : '⏸  PAUSE', { active: UI.paused && !UI.film });
  add('s1', 1004, 20, 44, 32, '1×', { active: UI.speed === 1 && !UI.film });
  add('s2', 1052, 20, 44, 32, '2×', { active: UI.speed === 2 && !UI.film });
  add('s4', 1100, 20, 44, 32, '4×', { active: UI.speed === 4 && !UI.film });
  add('undo', 1152, 20, 96, 32, '↶  UNDO', { active: UI.undoStack.length > 0 });
  add('next', 900, 60, 112, 32, 'NEXT  ▶', { active: UI.game.phase === 'ready' });
  add('mute', 1020, 60, 96, 32, Sound.muted ? '♪  OFF' : '♪  SOUND', { active: !Sound.muted });
  add('help', 1124, 60, 124, 32, '?  CODEX');
  UI.buttons = B;
}
function setSpeed(s) { if (!UI.film) { UI.speed = s; Sound.cue('select'); } }
function togglePause() {
  if (UI.film || UI.mode !== 'play') return;
  if (UI.game.phase === 'ready') { nextWave(); return; }
  UI.paused = !UI.paused;
  if (!UI.paused) UI.undoStack = [];
  Sound.cue('select');
}
function nextWave() {
  const g = UI.game;
  if (UI.film) return;
  if (g.phase === 'ready') { g.startWave(); UI.paused = false; UI.undoStack = []; Sound.cue('wave'); }
  else if (UI.paused) { UI.paused = false; UI.undoStack = []; }
}
function restart() {
  const opts = { captureEvents: true, autoAdvance: UI.film };
  if (UI.film) opts.orders = window.__FILM_ORDERS || [];
  UI.game = new Game(1, opts);
  UI.paused = UI.film ? false : true;
  UI.mode = 'play'; UI.speed = UI.film ? UI.filmSpeed : 1;
  UI.undoStack = []; UI.selectedTower = null; UI.shop = null; UI.acc = 0; UI.help = false;
  FX.shots.length = 0; FX.rings.length = 0; FX.parts.length = 0; FX.texts.length = 0;
  FX.waveBanner = 0;
}
function begin() {
  if (UI.mode !== 'title') return;
  UI.mode = 'play';
  UI.paused = true;
  Sound.init(); Sound.unlock();
}
function gridAt(lx, ly) {
  if (lx < FIELD_X || ly < FIELD_Y || lx >= FIELD_X + FIELD_W || ly >= FIELD_Y + FIELD_H) return null;
  return { x: Math.floor((lx - FIELD_X) / CELL), y: Math.floor((ly - FIELD_Y) / CELL) };
}
function logical(e) {
  const r = UI.canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left - UI.ox) / UI.scale, y: (e.clientY - r.top - UI.oy) / UI.scale };
}
function hitBtn(l) { for (const b of UI.buttons) if (l.x >= b.x && l.x <= b.x + b.w && l.y >= b.y && l.y <= b.y + b.h) return b; return null; }
function clickBtn(b) {
  switch (b.id) {
    case 'pause': togglePause(); break;
    case 's1': setSpeed(1); break;
    case 's2': setSpeed(2); break;
    case 's4': setSpeed(4); break;
    case 'undo': undo(); break;
    case 'next': nextWave(); break;
    case 'mute': Sound.setMuted(!Sound.muted); break;
    case 'help': UI.help = !UI.help; Sound.cue('select'); break;
  }
}
function onClick(e) {
  Sound.init(); Sound.unlock();
  if (UI.mode === 'title') { begin(); return; }
  if (UI.mode === 'over') return;
  const l = logical(e);
  const b = hitBtn(l);
  if (b) { clickBtn(b); return; }
  if (UI.help) { UI.help = false; return; }
  if (l.x >= 1250 && l.x <= 1592 && l.y >= 120 && l.y <= 840) {
    for (let i = 0; i < TOWERS.length; i++) {
      const y = 242 + i * 32;
      if (l.y >= y && l.y <= y + 29 && l.x >= 1262 && l.x <= 1578) {
        UI.shop = UI.shop === TOWERS[i].id ? null : TOWERS[i].id;
        UI.selectedTower = null;
        Sound.cue('select');
        return;
      }
    }
    for (const r of UI.upgradeRows) {
      if (l.x >= r.x && l.x <= r.x + r.w && l.y >= r.y && l.y <= r.y + r.h) {
        if (r.tower.ups.has(r.id)) { say('ALREADY OWNED'); return; }
        doOrder({ action: 'upgrade', tower: r.id, x: r.tower.x, y: r.tower.y });
        return;
      }
    }
    return;
  }
  const g = gridAt(l.x, l.y);
  if (!g) { UI.selectedTower = null; return; }
  const k = g.x + ',' + g.y;
  const t = UI.game.bySpot.get(k);
  if (UI.shop && !t) { doOrder({ action: 'build', tower: UI.shop, x: g.x, y: g.y }); return; }
  if (t) { UI.selectedTower = t; UI.shop = null; Sound.cue('select'); }
  else { UI.selectedTower = null; }
}
function onMove(e) {
  const l = logical(e);
  UI.hover = gridAt(l.x, l.y);
  UI.hoverBtn = hitBtn(l) ? hitBtn(l).id : null;
}
function onContext(e) {
  e.preventDefault();
  if (UI.mode !== 'play' || UI.film) return;
  const l = logical(e), g = gridAt(l.x, l.y);
  if (!g) return;
  const t = UI.game.bySpot.get(g.x + ',' + g.y);
  if (t) { doOrder({ action: 'sell', tower: t.id, x: t.x, y: t.y }); UI.selectedTower = null; }
}
function onKey(e) {
  Sound.init(); Sound.unlock();
  const k = e.key;
  if (UI.mode === 'title') { if (k === 'Enter' || k === ' ') { e.preventDefault(); begin(); } return; }
  if (k === 'r' || k === 'R') { restart(); return; }
  if (k === 'h' || k === 'H' || k === '?') { UI.help = !UI.help; return; }
  if (k === 'Escape') { UI.help = false; UI.shop = null; UI.selectedTower = null; return; }
  if (k === 'm' || k === 'M') { Sound.setMuted(!Sound.muted); return; }
  if (e.ctrlKey && (k === 'z' || k === 'Z')) { e.preventDefault(); undo(); return; }
  if (UI.film) return;
  if (k === ' ') { e.preventDefault(); togglePause(); return; }
  if (k === 'n' || k === 'N') { nextWave(); return; }
  if (k === 'u' || k === 'U') {
    const t = UI.selectedTower;
    if (!t) { say('SELECT A TOWER FIRST'); return; }
    const u = UPG_FOR(t.id).find((z) => !t.ups.has(z.id));
    if (!u) { say('NO UPGRADES LEFT'); return; }
    doOrder({ action: 'upgrade', tower: u.id, x: t.x, y: t.y });
    return;
  }
  if (k === 's' || k === 'S' || k === 'Delete' || k === 'Backspace') {
    const t = UI.selectedTower;
    if (t) { doOrder({ action: 'sell', tower: t.id, x: t.x, y: t.y }); UI.selectedTower = null; }
    return;
  }
  if (k === '[') { setSpeed(UI.speed === 4 ? 2 : UI.speed === 2 ? 1 : 1); return; }
  if (k === ']') { setSpeed(UI.speed === 1 ? 2 : 4); return; }
  if (k >= '1' && k <= '7') {
    const t = TOWERS[+k - 1];
    UI.shop = UI.shop === t.id ? null : t.id;
    UI.selectedTower = null;
    Sound.cue('select');
  }
}
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = window.innerWidth, h = window.innerHeight;
  UI.dpr = dpr;
  UI.canvas.width = Math.round(w * dpr);
  UI.canvas.height = Math.round(h * dpr);
  UI.canvas.style.width = w + 'px'; UI.canvas.style.height = h + 'px';
  UI.scale = Math.min(w / VW, h / VH);
  UI.ox = (w - VW * UI.scale) / 2;
  UI.oy = (h - VH * UI.scale) / 2;
}
function frame(ts) {
  const dt = Math.min(UI.film ? 0.25 : 0.08, (ts - UI.lastFrame) / 1000 || 0);
  UI.lastFrame = ts;
  Render.time += dt;
  Sound.pulse *= 0.92;
  UI.messageT = Math.max(0, UI.messageT - dt);
  if (UI.film && Sound.ctx && Sound.ctx.state !== 'running' && ts - UI.startedAt < 8000) Sound.unlock();
  const g = UI.game;
  if (UI.mode === 'play' && !UI.paused && !UI.help && !g.over) {
    UI.acc += dt * (UI.film ? UI.filmSpeed : UI.speed);
    let steps = 0;
    const maxSteps = UI.film ? 600 : 30;
    while (UI.acc >= DT && steps < maxSteps) {
      g.step(DT);
      FX.handle(g.events, g, UI);
      g.events.length = 0;
      UI.acc -= DT;
      steps++;
      if (g.over) break;
    }
    if (steps === maxSteps) UI.acc = 0;
    for (const e of g.events) FX.handle([e], g, UI);
    g.events.length = 0;
  } else {
    FX.handle(g.events, g, UI);
    g.events.length = 0;
  }
  if (g.over && UI.mode === 'play') UI.mode = 'over';
  for (const e of g.events) FX.handle([e], g, UI);
  FX.update(dt);
  buildButtons();
  UI.upgradeRows = [];

  const c = UI.ctx;
  c.setTransform(UI.dpr, 0, 0, UI.dpr, 0, 0);
  c.fillStyle = '#030e0e';
  c.fillRect(0, 0, UI.canvas.width, UI.canvas.height);
  c.translate(UI.ox, UI.oy);
  c.scale(UI.scale, UI.scale);
  c.save();
  c.beginPath(); c.rect(0, 0, VW, VH); c.clip();
  Render.background(c);
  Render.field(c, g, UI);
  Render.towers(c, g, UI);
  Render.clouds(c, g);
  FX.draw(c);
  Render.enemies(c, g);
  const forecast = Render.danger(c, g);
  Render.hoverGhost(c, g, UI);
  Render.hud(c, g, UI, UI.buttons);
  Render.panel(c, g, UI, forecast);
  Render.bottom(c, g, UI);
  if (UI.help) Render.codex(c);
  Render.overlay(c, g, UI);
  if (UI.messageT > 0) {
    c.globalAlpha = Math.min(1, UI.messageT);
    fillRR(c, FIELD_X + 400, 790, 400, 34, 8, 'rgba(8,30,28,0.9)');
    txt(c, UI.message, FIELD_X + 600, 807, 12, PAL.gold, 'center', 700);
    c.globalAlpha = 1;
  }
  c.restore();
  requestAnimationFrame(frame);
}
function init() {
  const params = new URLSearchParams(location.search);
  UI.film = params.get('film') === '1';
  UI.filmSpeed = Number(window.__FILM_SPEED) || 27.5;
  UI.canvas = document.getElementById('screen');
  UI.ctx = UI.canvas.getContext('2d', { alpha: false });
  resize();
  window.addEventListener('resize', resize);
  UI.canvas.addEventListener('mousemove', onMove);
  UI.canvas.addEventListener('click', onClick);
  UI.canvas.addEventListener('contextmenu', onContext);
  window.addEventListener('keydown', onKey);
  window.addEventListener('pointerdown', () => { Sound.init(); Sound.unlock(); }, { once: true });
  const opts = { captureEvents: true, autoAdvance: UI.film };
  if (UI.film) opts.orders = window.__FILM_ORDERS || [];
  UI.game = new Game(1, opts);
  UI.mode = 'title';
  UI.paused = !UI.film;
  UI.speed = UI.film ? UI.filmSpeed : 1;
  UI.startedAt = performance.now();
  Sound.init(); Sound.unlock();
  if (UI.film) setTimeout(() => { if (UI.mode === 'title') { UI.mode = 'play'; UI.paused = false; Sound.cue('wave'); } }, 1400);
  window.__td = {
    play,
    towers: towerInfo(),
    spots: SPOTS.map((s) => ({ x: s.x, y: s.y })),
    towerIds: TOWERS.map((t) => t.id),
    costs: Object.fromEntries(TOWERS.map((t) => [t.id, t.cost])),
    towersById: Object.fromEntries(towerInfo().map((t) => [t.id, t])),
    upgrades: UPGRADES.map((u) => ({ id: u.id, tower: u.tower, name: u.name, cost: u.cost, desc: u.desc })),
    enemies: Object.keys(ENEMIES),
    waves: WAVES.length,
    seed: 1,
    state: () => ({ wave: UI.game.wave, lives: UI.game.lives, credits: UI.game.credits, won: UI.game.won, over: UI.game.over, towers: UI.game.towers.length, phase: UI.game.phase }),
    debug: () => ({ renderTime: Render.time, simTime: UI.game.t, acc: UI.acc, filmSpeed: UI.filmSpeed, paused: UI.paused, mode: UI.mode, enemies: UI.game.enemies.length, shots: FX.shots.length, parts: FX.parts.length, rings: FX.rings.length, audio: Sound.ctx ? Sound.ctx.state : 'none', muted: Sound.muted }),
    lastRun: () => {
      const g = Game.last;
      if (!g) return null;
      return { wave: g.wave, lives: g.lives, won: g.won, kills: g.kills, leaks: g.leaks, waveCredits: g.waveCredits, orderLog: g.orderLog, stats: g.stats, time: g.t };
    },
    ui,
  };
  requestAnimationFrame(frame);
}
const ui = UI;
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();

})();
