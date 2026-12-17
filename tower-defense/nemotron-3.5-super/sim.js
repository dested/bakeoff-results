// Deep Trench Defense - deterministic simulation
// Theme: deep sea. Towers are biotech trench defenses; enemies are trench creatures.

const TILE = 40;
const COLS = 24;
const ROWS = 18;
const TPS = 60;

const PATH = [
  { x: 0.5, y: 9.0 },
  { x: 5.0, y: 9.0 },
  { x: 5.0, y: 4.0 },
  { x: 11.0, y: 4.0 },
  { x: 11.0, y: 12.0 },
  { x: 17.0, y: 12.0 },
  { x: 17.0, y: 6.0 },
  { x: 23.0, y: 6.0 },
  { x: 23.5, y: 6.0 }
];

function segDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function distToPath(tx, ty) {
  let best = 1e9;
  for (let i = 0; i < PATH.length - 1; i++) {
    best = Math.min(best, segDist(tx, ty, PATH[i].x, PATH[i].y, PATH[i + 1].x, PATH[i + 1].y));
  }
  return best;
}

function buildSpots() {
  const onPath = new Set();
  for (let i = 0; i < PATH.length - 1; i++) {
    const x1 = PATH[i].x, y1 = PATH[i].y, x2 = PATH[i + 1].x, y2 = PATH[i + 1].y;
    const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)) * 4;
    for (let s = 0; s <= steps; s++) {
      const f = s / steps;
      onPath.add(`${Math.round((x1 + (x2 - x1) * f) * 4)},${Math.round((y1 + (y2 - y1) * f) * 4)}`);
    }
  }
  const spots = [];
  for (let cy = 0; cy < ROWS; cy++) {
    for (let cx = 0; cx < COLS; cx++) {
      if (onPath.has(`${cx * 4},${cy * 4}`)) continue;
      if (distToPath(cx + 0.5, cy + 0.5) > 2.6) continue;
      spots.push({ x: cx, y: cy });
    }
  }
  return spots;
}

const SPOTS = buildSpots();

function createRNG(seed) {
  let s = (seed >>> 0) || 1;
  return {
    next() {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    },
    int(max) {
      return Math.floor(this.next() * max);
    }
  };
}

function towerDef(id) { return TOWERS.find(t => t.id === id); }

const TOWERS = [
  {
    id: 'zip', name: 'Squirt', cost: 30, range: 2.3, dmg: 8, rate: 8, color: '#4cc9f0',
    up1: { cost: 25, name: 'AP Rounds', desc: 'Ignores armor; +2 dmg' },
    up2: { cost: 50, name: 'Spin-Up', desc: 'Fires up to 2x faster vs a held target' }
  },
  {
    id: 'harpoon', name: 'Harpoon', cost: 45, range: 6.6, dmg: 85, rate: 44, color: '#f72585',
    up1: { cost: 30, name: 'Penetrator', desc: 'Shoots through up to 3 enemies in a line' },
    up2: { cost: 50, name: 'Spotter', desc: 'Marks target: +20% dmg vs it from all towers; reveals ghosts' }
  },
  {
    id: 'depth', name: 'Depth Charge', cost: 50, range: 4.4, dmg: 34, rate: 50, color: '#ff9f1c', radius: 1.5,
    up1: { cost: 35, name: 'Cluster', desc: 'Splits into 4 bomblets on impact' },
    up2: { cost: 55, name: 'Napalm', desc: 'Leaves burning oil (4 dmg/tick, 6s)' }
  },
  {
    id: 'ink', name: 'Ink Cloud', cost: 40, range: 3.0, rate: 40, color: '#7209b7', radius: 1.8,
    up1: { cost: 30, name: 'Oil Slick', desc: 'Slowed enemies take +30% dmg from all sources' },
    up2: { cost: 60, name: 'Flash Freeze', desc: '25% chance per shot to freeze target for 0.5s' }
  },
  {
    id: 'eel', name: 'Eel Coil', cost: 55, range: 3.2, dmg: 22, rate: 42, color: '#00f2ff', chains: 2, chainRadius: 1.8,
    up1: { cost: 40, name: 'Overload', desc: 'Chains to up to 4 targets' },
    up2: { cost: 50, name: 'Surge', desc: '+50% dmg on primary target' }
  },
  {
    id: 'glow', name: 'Biolight', cost: 50, range: 3.0, rate: 1, color: '#ccff00', boostRange: 3.0,
    up1: { cost: 45, name: 'Overclock', desc: '+55% dmg, +35% rate to boosted towers' },
    up2: { cost: 70, name: 'Focus', desc: 'Boosted towers gain +1 range and reveal ghosts' }
  }
];

function mkTower(kindId, x, y) {
  const def = towerDef(kindId);
  return {
    id: kindId, x, y, level: 0, cd: 0, target: null, spin: 0,
    dmg: def.dmg || 0, range: def.range, rate: def.rate,
    color: def.color, radius: def.radius, chains: def.chains, chainRadius: def.chainRadius,
    spent: def.cost
  };
}

function upgradeCost(kindId, level) {
  const def = towerDef(kindId);
  return level === 0 ? def.up1.cost : level === 1 ? def.up2.cost : null;
}

function applyUpgrade(t) {
  const def = towerDef(t.id);
  const next = t.level === 0 ? def.up1 : t.level === 1 ? def.up2 : null;
  if (!next) return false;
  if (t.id === 'zip' && t.level === 0) t.armorPierce = true;
  if (t.id === 'harpoon' && t.level === 0) t.pierce = 3;
  if (t.id === 'harpoon' && t.level === 1) t.spotter = true;
  if (t.id === 'depth' && t.level === 0) t.cluster = true;
  if (t.id === 'depth' && t.level === 1) t.napalm = true;
  if (t.id === 'ink' && t.level === 1) t.flashFreeze = true;
  if (t.id === 'eel' && t.level === 0) t.chains = 4;
  if (t.id === 'eel' && t.level === 1) t.surge = true;
  if (t.id === 'glow' && t.level === 0) t.overclock = true;
  if (t.id === 'glow' && t.level === 1) t.focus = true;
  t.level++;
  return true;
}

function revealsGhost(t) {
  if (t.id === 'harpoon') return true;
  if (t.id === 'glow' && t.level === 2) return true;
  return false;
}

function boostFor(t, towers) {
  let dmg = 1, rate = 1, range = 0, reveal = false;
  for (const g of towers) {
    if (g.id !== 'glow' || g === t) continue;
    const dx = (t.x - g.x) * TILE, dy = (t.y - g.y) * TILE;
    const gr = (g.range + (g.level === 2 ? 1 : 0)) * TILE;
    if (dx * dx + dy * dy > gr * gr) continue;
    const b = g.level >= 1 ? 0.55 : 0.35;
    dmg *= (1 + b);
    rate *= (1 + (g.level >= 1 ? 0.35 : 0.20));
    if (g.level === 2) { range += 1; reveal = true; }
  }
  return { dmg, rate, range, reveal };
}

const ENEMIES = {
  fry:    { name: 'Fry',       hp: 40,  spd: 1.00, reward: 8,  armor: 0, shield: 0 },
  dart:   { name: 'Dart',      hp: 22,  spd: 1.80, reward: 6,  armor: 0, shield: 0 },
  goliath:{ name: 'Goliath',   hp: 240, spd: 0.55, reward: 22, armor: 0, shield: 0 },
  shoe:   { name: 'Horseshoe', hp: 110, spd: 0.85, reward: 13, armor: 6, shield: 0 },
  oyster: { name: 'Oyster',    hp: 150, spd: 0.80, reward: 16, armor: 0, shield: 110 },
  leech:  { name: 'Leech',     hp: 95,  spd: 0.85, reward: 11, armor: 0, shield: 0, heal: 4, healR: 1.6 },
  nest:   { name: 'Egg Sac',   hp: 65,  spd: 0.95, reward: 10, armor: 0, shield: 0, spawn: 2 },
  ghost:  { name: 'Lantern',   hp: 75,  spd: 1.10, reward: 14, armor: 0, shield: 0, stealth: true },
  jelly:  { name: 'Phase Jelly', hp: 115, spd: 0.95, reward: 17, armor: 0, shield: 0, phase: true },
  larva:  { name: 'Larva',     hp: 12,  spd: 1.50, reward: 2,  armor: 0, shield: 0 }
};

const WAVE_NAMES = [
  'First Contact','Schooling','Current','Crush','Pressure','The Wall','Brine',
  'Shell Game','Ironclad','Pearl Diver','Red Tide','Oyster Bed','Bloom',
  'Leech Run','Nesting','Lanterns','Black Water','Jelly Storm','Abyss',
  'Hadal','Trench','Crusher','Shells','Leech King','Broodmother','Spectre',
  'Phase Shift','Leviathan','The Wall Breaks','Final Pressure'
];
function waveName(w) { return WAVE_NAMES[w - 1] || `Wave ${w}`; }

function waveDef(w, rng) {
  const hpMult = 1 + 0.13 * (w - 1);
  const spawns = [];
  const push = (kind, t, n = 1) => { for (let i = 0; i < n; i++) spawns.push({ t, kind }); };

  const base = 3 + Math.floor(w / 3);
  for (let i = 0; i < base; i++) push('fry', 60 + i * 24);

  if (w >= 3)  { for (let i = 0; i < Math.floor(w / 3); i++) push('dart', 40 + i * 30); }
  if (w >= 6)  { for (let i = 0; i < Math.floor(w / 5); i++) push('goliath', 100 + i * 90); }
  if (w >= 9)  { for (let i = 0; i < Math.floor(w / 4); i++) push('shoe', 80 + i * 45); }
  if (w >= 12) { for (let i = 0; i < Math.floor(w / 6); i++) push('oyster', 120 + i * 110); }
  if (w >= 15) { for (let i = 0; i < Math.floor(w / 7); i++) push('leech', 90 + i * 80); }
  if (w >= 18) { for (let i = 0; i < Math.floor(w / 8); i++) push('nest', 70 + i * 70); }
  if (w >= 21) { for (let i = 0; i < Math.floor(w / 9); i++) push('ghost', 50 + i * 60); }
  if (w >= 24) { for (let i = 0; i < Math.floor(w / 10); i++) push('jelly', 110 + i * 95); }

  spawns.sort((a, b) => a.t - b.t);
  for (const s of spawns) s.t += rng.int(7);
  spawns.sort((a, b) => a.t - b.t);
  return { id: w, name: waveName(w), spawns, hpMult };
}

function segLen(a, b) { return Math.hypot(b.x - a.x, b.y - a.y); }

class Sim {
  constructor(seed) {
    this.seed = seed;
    this.rng = createRNG(seed);
    this.ticks = 0;
    this.wave = 1;
    this.lives = 40;
    this.money = 200;
    this.totalKills = 0;
    this.enemies = [];
    this.towers = [];
    this.projectiles = [];
    this.patches = [];
    this.floats = [];
    this.waveActive = false;
    this.spawnQueue = [];
    this.intermission = 0;
    this.waveStartTick = 0;
    this.won = false;
    this.over = false;
    this.waveDef = null;
    this._eid = 0;
  }

  static play(seed, orders = []) {
    const sim = new Sim(seed);
    const ord = [...orders].sort((a, b) => a.wave - b.wave);
    let oi = 0;
    while (!sim.over && !sim.won && sim.ticks < 300000) {
      oi = sim.stepOrders(ord, oi);
      sim.step();
    }
    return { wave: sim.won ? 30 : sim.wave, lives: sim.lives, won: !!sim.won };
  }

  stepOrders(ords, oi) {
    while (oi < ords.length && ords[oi].wave <= this.wave) {
      if (ords[oi].wave <= this.wave) this.applyOrder(ords[oi]);
      oi++;
    }
    return oi;
  }

  applyOrder(o) {
    const spot = SPOTS.find(s => s.x === o.x && s.y === o.y);
    if (!spot) return;
    const existing = this.towers.find(t => t.x === o.x && t.y === o.y);
    if (o.action === 'build') {
      const def = towerDef(o.tower);
      if (!def || existing || this.money < def.cost) return;
      this.money -= def.cost;
      this.towers.push(mkTower(o.tower, o.x, o.y));
    } else if (o.action === 'upgrade') {
      if (!existing || existing.id !== o.tower) return;
      const cost = upgradeCost(existing.id, existing.level);
      if (cost === null || this.money < cost) return;
      this.money -= cost;
      applyUpgrade(existing);
      existing.spent += cost;
    } else if (o.action === 'sell') {
      if (!existing) return;
      this.money += Math.floor(existing.spent * 0.75);
      this.towers = this.towers.filter(t => t !== existing);
    }
  }

  step() {
    if (this.over || this.won) return;
    this.ticks++;

    if (!this.waveActive) {
      if (this.intermission > 0) this.intermission--;
      if (this.intermission === 0) {
        if (this.wave > 30) { this.won = true; this.wave = 30; return; }
        this.startWave();
      }
      this.updateEnemies();
      this.updateTowers();
      this.updateProjectiles();
      this.updatePatches();
      return;
    }

    while (this.spawnQueue.length &&       this.spawnQueue[0].t <= this.ticks - this.waveStartTick) {
      this.spawnEnemy(this.spawnQueue.shift().kind);
    }

    this.updateEnemies();
    this.updateTowers();
    this.updateProjectiles();
    this.updatePatches();

    if (this.spawnQueue.length === 0 && this.enemies.length === 0) {
      this.waveActive = false;
      this.wave++;
      this.money += 12 + this.wave * 3;
      this.intermission = 90;
    }
  }

  startWave() {
    this.waveDef = waveDef(this.wave, this.rng);
    this.waveStartTick = this.ticks;
    this.spawnQueue = [...this.waveDef.spawns];
    this.waveActive = true;
  }

  nextEid() { return ++this._eid; }

  spawnEnemy(kind) {
    const base = ENEMIES[kind];
    if (!base) return;
    const hm = this.waveDef.hpMult;
    this.enemies.push({
      id: this.nextEid(), kind, name: base.name,
      hp: base.hp * hm, maxHp: base.hp * hm,
      spd: base.spd, armor: base.armor, shield: base.shield, maxShield: base.shield,
      reward: base.reward,
      x: PATH[0].x * TILE + TILE / 2, y: PATH[0].y * TILE + TILE / 2,
      seg: 0, dist: 0,
      leaked: false, dead: false,
      slow: 1, slowTick: 0, freeze: 0,
      burn: 0, burnDmg: 0,
      mark: 0, markTick: 0,
      stealth: !!base.stealth,
      phase: !!base.phase, phaseTick: 0, phaseOn: this.rng.int(2) === 0,
      heal: base.heal || 0, healR: base.healR || 0,
      spawn: base.spawn || 0, spawned: false,
      shieldRegen: 0
    });
  }

  spawnEnemyAt(kind, x, y, seg, dist) {
    const base = ENEMIES[kind];
    const hm = this.waveDef.hpMult;
    this.enemies.push({
      id: this.nextEid(), kind, name: base.name,
      hp: base.hp * hm * 0.5, maxHp: base.hp * hm * 0.5,
      spd: base.spd, armor: 0, shield: 0, maxShield: 0, reward: base.reward,
      x, y, seg, dist,
      leaked: false, dead: false,
      slow: 1, slowTick: 0, freeze: 0, burn: 0, burnDmg: 0,
      mark: 0, markTick: 0, stealth: false, phase: false, phaseOn: false,
      heal: 0, healR: 0, spawn: 0, spawned: true, shieldRegen: 0
    });
  }

  updateEnemies() {
    const en = this.enemies;
    for (const e of en) {
      if (e.dead || e.leaked) continue;
      if (e.heal > 0) {
        for (const o of en) {
          if (o === e || o.dead || o.leaked) continue;
          const dx = o.x - e.x, dy = o.y - e.y;
          if (dx * dx + dy * dy <= e.healR * e.healR * TILE * TILE && o.hp < o.maxHp) {
            o.hp = Math.min(o.maxHp, o.hp + e.heal / TPS);
          }
        }
      }
      if (e.maxShield > 0 && e.shield < e.maxShield) {
        e.shieldRegen = (e.shieldRegen || 0) + 1;
        if (e.shieldRegen > 120) e.shield = Math.min(e.maxShield, e.shield + 0.4);
      }
      e.hitRecently = false;
    }

    for (let i = en.length - 1; i >= 0; i--) {
      const e = en[i];
      if (e.dead) {
        if (e.spawn > 0 && !e.spawned) {
          e.spawned = true;
          for (let k = 0; k < e.spawn; k++) this.spawnEnemyAt('larva', e.x, e.y, e.seg, e.dist);
        }
        en.splice(i, 1);
        continue;
      }
      if (e.leaked) { en.splice(i, 1); continue; }

      if (e.phase) {
        e.phaseTick++;
        if (e.phaseTick > 90) { e.phaseTick = 0; e.phaseOn = !e.phaseOn; }
      }

      if (e.slowTick > 0) { e.slowTick--; if (e.slowTick === 0) e.slow = 1; }
      if (e.freeze > 0) e.freeze--;
      if (e.markTick > 0) { e.markTick--; if (e.markTick === 0) e.mark = 0; }

      if (e.freeze <= 0) this.moveAlong(e, e.spd * TILE / TPS * e.slow);

      if (e.burn > 0) {
        e.burn--;
        e.hp -= e.burnDmg;
      }

      if (e.dead) continue;

      if (e.seg >= PATH.length - 1 && e.dist >= segLen(PATH[PATH.length - 2], PATH[PATH.length - 1])) {
        e.leaked = true;
        if (typeof DEBUG_LEAK !== 'undefined' && DEBUG_LEAK) console.log('LEAK', this.wave, e.kind, 'seg', e.seg, 'pos', Math.round(e.x/40), Math.round(e.y/40), 'hp', Math.round(e.hp));
        this.lives -= Math.max(1, Math.floor(e.maxHp / 250));
        this.floats.push({ x: e.x, y: e.y, text: 'LEAK', life: 50, color: '#f72585' });
        if (this.lives <= 0) { this.lives = 0; this.over = true; }
      }
    }
  }

  moveAlong(e, speed) {
    let remaining = speed;
    while (remaining > 0 && e.seg < PATH.length - 1) {
      const a = PATH[e.seg], b = PATH[e.seg + 1];
      const segL = segLen(a, b);
      const left = segL - e.dist;
      if (remaining >= left - 1e-6) {
        remaining -= left;
        e.seg++;
        e.dist = 0;
        if (e.seg >= PATH.length - 1) { e.dist = segLen(PATH[PATH.length - 2], PATH[PATH.length - 1]); }
      } else {
        e.dist += remaining;
        remaining = 0;
      }
    }
    if (e.seg >= PATH.length - 1) { e.x = PATH[PATH.length - 1].x * TILE; e.y = PATH[PATH.length - 1].y * TILE; return; }
    const a = PATH[e.seg], b = PATH[e.seg + 1];
    const segL = segLen(a, b);
    const f = segL > 0 ? Math.min(1, e.dist / segL) : 0;
    e.x = (a.x + (b.x - a.x) * f) * TILE + TILE / 2;
    e.y = (a.y + (b.y - a.y) * f) * TILE + TILE / 2;
  }

  updateTowers() {
    for (const t of this.towers) {
      const def = towerDef(t.id);
      if (t.cd > 0) t.cd--;
      if (!t.target || t.target.dead || t.target.leaked || !this.inRange(t, t.target)) {
        t.target = this.pickTarget(t);
      }
      if (t.cd <= 0 && t.target) this.fire(t, t.target);
    }
  }

  pickTarget(t) {
    const def = towerDef(t.id);
    const boost = boostFor(t, this.towers);
    const r = (def.range + boost.range) * TILE;
    const r2 = r * r;
    let best = null, bestProg = -1;
    for (const e of this.enemies) {
      if (e.dead || e.leaked || e.freeze > 0) continue;
      const dx = e.x - (t.x * TILE + TILE / 2), dy = e.y - (t.y * TILE + TILE / 2);
      if (dx * dx + dy * dy > r2) continue;
      if (e.stealth && !revealsGhost(t)) continue;
      const prog = e.seg * 1000 + e.dist;
      if (t.id === 'harpoon') {
        if (best === null || e.hp > bestProg) { best = e; bestProg = e.hp; }
      } else {
        if (best === null || prog > bestProg) { best = e; bestProg = prog; }
      }
    }
    return best;
  }

  inRange(t, e) {
    const boost = boostFor(t, this.towers);
    const r = (t.range + boost.range) * TILE;
    const dx = e.x - (t.x * TILE + TILE / 2), dy = e.y - (t.y * TILE + TILE / 2);
    return dx * dx + dy * dy <= r * r;
  }

  fire(t, e) {
    const def = towerDef(t.id);
    const boost = boostFor(t, this.towers);
    let rate = def.rate / boost.rate;
    if (t.id === 'zip') {
      if (t.target === e) { t.spin = Math.min(t.spin + 1, 90); }
      else { t.spin = 0; }
      rate /= (1 + 0.5 * Math.min(t.spin, 60) / 60);
    }
    t.cd = Math.max(2, Math.floor(rate));

    if (t.id === 'glow') return;
    const tx = t.x * TILE + TILE / 2, ty = t.y * TILE + TILE / 2;

    if (t.id === 'ink') {
      // area slow: everything in radius
      const r2 = (t.radius * TILE) ** 2;
      for (const en of this.enemies) {
        if (en.dead || en.leaked) continue;
        const dx = en.x - tx, dy = en.y - ty;
        if (dx * dx + dy * dy > r2) continue;
        if (en.stealth && !revealsGhost(t)) continue;
        en.slow = 0.4; en.slowTick = 90;
        if (t.level === 2 && this.rng.next() < 0.25) en.freeze = 30;
      }
      return;
    }

    if (def.radius) {
      this.projectiles.push({
        x: tx, y: ty, tx: e.x, ty: e.y, speed: 10, dmg: t.dmg * boost.dmg,
        radius: def.radius * TILE, kind: t.id, lvl: t.level, life: 150
      });
    } else if (t.id === 'eel') {
      this.chainLightning(t, e, boost.dmg);
    } else if (t.id === 'harpoon' && t.pierce) {
      this.harpoonPierce(t, e, t.dmg * boost.dmg);
    } else {
      this.applyDmg(e, t.dmg * boost.dmg, t);
    }
  }

  harpoonPierce(t, primary, dmg) {
    const tx = t.x * TILE + TILE / 2, ty = t.y * TILE + TILE / 2;
    const hits = [];
    for (const e of this.enemies) {
      if (e.dead || e.leaked) continue;
      if (e.stealth && !revealsGhost(t)) continue;
      // perpendicular distance to line tower->primary
      const px = e.x - tx, py = e.y - ty;
      const dx = primary.x - tx, dy = primary.y - ty;
      const len = Math.hypot(dx, dy) || 1;
      const perp = Math.abs(px * dy - py * dx) / len;
      const along = (px * dx + py * dy) / len;
      if (along < 0 || perp > 0.8 * TILE) continue;
      const d2 = px * px + py * py;
      const r = (t.range + boostFor(t, this.towers).range) * TILE;
      if (d2 > r * r) continue;
      hits.push(e);
    }
    hits.sort((a, b) => (b.seg * 1000 + b.dist) - (a.seg * 1000 + a.dist));
    for (let i = 0; i < Math.min(hits.length, t.pierce); i++) this.applyDmg(hits[i], dmg, t);
    if (t.spotter && primary) { primary.mark = 1; primary.markTick = 100; }
  }

  chainLightning(t, primary, dmgMult) {
    const def = towerDef(t.id);
    const dmg = t.dmg * dmgMult * (t.surge ? 1.5 : 1);
    const hits = [primary];
    let cur = primary, jumps = t.chains;
    while (jumps-- > 0) {
      let next = null, best = 1e18;
      for (const e of this.enemies) {
        if (e.dead || e.leaked || hits.includes(e)) continue;
        if (e.stealth && !revealsGhost(t)) continue;
        const dx = e.x - cur.x, dy = e.y - cur.y;
        const d = Math.hypot(dx, dy);
        if (d <= def.chainRadius * TILE && d < best) { next = e; best = d; }
      }
      if (!next) break;
      hits.push(next);
      cur = next;
    }
    for (const e of hits) this.applyDmg(e, dmg, t);
  }

  updateProjectiles() {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const dx = p.tx - p.x, dy = p.ty - p.y;
      const d = Math.hypot(dx, dy);
      if (d < 2) {
        const targets = [];
        for (const e of this.enemies) {
          if (e.dead || e.leaked) continue;
          const edx = e.x - p.x, edy = e.y - p.y;
          if (Math.hypot(edx, edy) <= p.radius) targets.push(e);
        }
        if (p.lvl >= 1 && targets.length > 1) {
          const used = new Set(targets);
          for (let b = 0; b < 4; b++) {
            const cands = this.enemies.filter(e => !e.dead && !e.leaked && !used.has(e));
            if (!cands.length) break;
            const e = cands[this.rng.int(cands.length)];
            used.add(e);
            this.projectiles.push({
              x: p.x, y: p.y, tx: e.x, ty: e.y, speed: 12, dmg: p.dmg * 0.5,
              radius: 0.7 * TILE, kind: p.kind, lvl: 0, life: 60
            });
          }
        }
        for (const e of targets) this.applyDmg(e, p.dmg, null, p);
        if (p.lvl === 2) {
          this.patches.push({ x: p.x, y: p.y, r: 1.6 * TILE, life: 6 * TPS, dmg: 4, color: '#ff9f1c' });
        }
        this.projectiles.splice(i, 1);
        continue;
      }
      const step = 8;
      const move = Math.min(p.speed, d) / step;
      for (let s = 0; s < step; s++) { p.x += (dx / d) * move; p.y += (dy / d) * move; }
      p.life--;
      if (p.life <= 0) this.projectiles.splice(i, 1);
    }
  }

  updatePatches() {
    for (let i = this.patches.length - 1; i >= 0; i--) {
      const p = this.patches[i];
      p.life--;
      for (const e of this.enemies) {
        if (e.dead || e.leaked) continue;
        const dx = e.x - p.x, dy = e.y - p.y;
        if (dx * dx + dy * dy <= p.r * p.r) {
          e.hp -= p.dmg / TPS;
          e.burn = Math.max(e.burn, 2);
          e.burnDmg = p.dmg / TPS;
        }
        if (e.hp <= 0) this.killEnemy(e);
      }
      if (p.life <= 0) this.patches.splice(i, 1);
    }
  }

  killEnemy(e) {
    e.dead = true;
    this.money += e.reward;
    this.totalKills++;
    this.floats.push({ x: e.x, y: e.y, text: `+$${e.reward}`, life: 30, color: '#ccff00' });
  }

  applyDmg(e, amount, tower) {
    if (e.dead || e.leaked) return;
    if (e.phase && e.phaseOn) return;
    let dmg = amount;
    const ap = tower && tower.armorPierce;
    if (e.armor > 0 && !ap) dmg = Math.max(1, dmg - e.armor);
    if (e.mark > 0) dmg *= 1.2;
    if (e.slow < 1 && e.slowTick > 0) dmg *= 1.3;

    if (e.shield > 0) {
      const absorb = Math.min(e.shield, dmg);
      e.shield -= absorb;
      dmg -= absorb;
      if (absorb > 0) this.floats.push({ x: e.x, y: e.y - 14, text: 'SHIELD', life: 20, color: '#bfdbfe' });
    }
    e.hp -= dmg;
    e.hitRecently = true;
    e.shieldRegen = 0;
    if (tower && tower.id === 'harpoon' && tower.spotter) { e.mark = 1; e.markTick = 100; }
    if (e.hp <= 0) this.killEnemy(e);
  }
}

const API = { play: Sim.play, towers: TOWERS.map(t => ({ id: t.id, name: t.name, cost: t.cost })), spots: SPOTS };
if (typeof window !== 'undefined') {
  window.__td = API;
  window.Sim = Sim;
  window.play = Sim.play;
  window.TOWERS = TOWERS;
  window.ENEMIES = ENEMIES;
  window.waveDef = waveDef;
  window.PATH = PATH;
  window.SPOTS = SPOTS;
  window.TILE = TILE;
  window.TPS = TPS;
  window.createRNG = createRNG;
  window.towerDef = towerDef;
  window.mkTower = mkTower;
  window.applyUpgrade = applyUpgrade;
  window.upgradeCost = upgradeCost;
  window.boostFor = boostFor;
  window.revealsGhost = revealsGhost;
}
if (typeof module !== 'undefined' && module.exports) module.exports = { Sim, play: Sim.play, TOWERS, ENEMIES, waveDef, PATH, SPOTS, TILE, TPS, createRNG, towerDef, mkTower, applyUpgrade, upgradeCost, boostFor, revealsGhost };
