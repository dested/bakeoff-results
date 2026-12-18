// A zone: map, monsters, items, projectiles, effects. Simulated at 20Hz by the world.
import { generateZone, ZONES } from './mapgen.js';
import { encodeTiles } from '../shared/grid.js';
import { MONSTERS, ZONE_ROSTER, LEADER_MODS, LEADER_NAMES_A, LEADER_NAMES_B, monsterHp, monsterDmg, monsterXp } from '../shared/data/monsters.js';
import { armorReduction } from '../shared/stats.js';
import { rnd } from '../shared/rng.js';
import { makeItem, rollRarity, makeUnique } from './loot.js';
import { UNIQUES, POTION_MAX } from '../shared/data/items.js';
import { runAI } from './ai.js';

// named guardians at the far end of each wild zone
const GUARDIANS = {
  fields: { kind: 'harvester', name: 'Old Gristle, the Last Reaper', mods: ['fiery', 'aura'], minions: ['strawman', 'strawman', 'husk', 'husk', 'husk'] },
  mire: { kind: 'hag', name: 'Mother Sallow of the Drowned', mods: ['frost', 'vamp'], minions: ['bloater', 'bloater', 'wisp', 'wisp', 'lurker'] },
  vaults: { kind: 'golem', name: 'The Kiln-King', mods: ['fiery', 'stone'], minions: ['knight', 'imp', 'imp', 'imp'] },
};

export const F = { dead: 1, stun: 2, hidden: 4, slow: 8, burn: 16, poison: 32, root: 64, warcry: 128, shield: 256, air: 512, mark: 1024, invuln: 2048, channel: 4096, sleep: 8192 };

const VIEW = 34;

export class Zone {
  constructor(world, id) {
    this.world = world;
    this.id = id;
    this.def = ZONES[id];
    const m = generateZone(id);
    this.map = m;
    this.grid = m.grid;
    this.players = new Set();
    this.monsters = new Map();
    this.items = new Map();
    this.npcs = new Map();
    this.summons = new Map();
    this.objects = new Map();
    this.projs = [];
    this.timers = [];
    this.events = [];
    this.areas = []; // lingering ground effects: {x,y,r,until,tick,next,fn}
    this.lastActive = 0;
    this.event = null;
    this.nextEventAt = process.env.WICK_EVENT_SOON ? 15 : 150 + rnd.range(0, 150);
    this.packs = [];
    for (const n of m.npcs) {
      const id = world.nextId();
      const npc = { id, k: 'n', kind: n.kind, name: n.name, role: n.role, x: n.x, y: n.y, facing: Math.PI / 2, ver: 1 };
      if (n.route) {
        npc.route = n.route; npc.ri = 0; npc.waitUntil = 0; npc.cls = n.cls;
        const tier = rnd.int(0, 1);
        npc.app = { cls: n.cls, chest: { base: n.cls === 'warden' ? 'mail' : n.cls === 'stalker' ? 'leather' : 'robe', rarity: 0, tier }, helm: rnd.chance(0.5) ? { base: n.cls === 'lampwright' ? 'hood' : 'cap', rarity: 0, tier: 0 } : null,
          weapon: { base: n.cls === 'lampwright' ? 'staff' : n.cls === 'warden' ? 'mace' : 'bow', rarity: 0, tier: 0 }, boots: { base: 'boots', rarity: 0, tier: 0 } };
      }
      this.npcs.set(id, npc);
    }
    for (const b of m.braziers) {
      const id = world.nextId();
      this.objects.set(id, { id, k: 'o', kind: 'brazier', x: b.x, y: b.y, lit: true, progress: 0, ver: 1 });
    }
    for (const pk of m.packs) this.packs.push({ ...pk, members: [], deadAt: -1, spawned: false });
    if (m.boss) this.boss = { ...m.boss, mon: null, deadAt: -999 };
    this.buildZoneMsg();
  }

  buildZoneMsg() {
    const m = this.map;
    this.zoneMsg = JSON.stringify({
      t: 'zone', id: this.id, name: this.def.name, theme: this.def.theme, music: this.def.music, level: this.def.level, safe: !!this.def.safe,
      w: m.w, h: m.h, tiles: encodeTiles(m.grid.t), props: m.props.map(p => [p[0], p[1], +p[2].toFixed(2), +p[3].toFixed(2), +p[4].toFixed(2), +p[5].toFixed(2), p[6] || 0]),
      lights: m.lights, exits: m.exits, waypoint: m.waypoint, stash: m.stash || null, arena: m.arena || null, path: m.pathPts || null,
    });
  }

  now() { return this.world.now; }
  emit(x, y, ev) { this.events.push({ x, y, ev }); }
  after(delay, fn) { this.timers.push({ at: this.world.now + delay, fn }); }

  // ---------------- spawning ----------------
  spawnPack(pk) {
    const roster = ZONE_ROSTER[this.id];
    pk.members = [];
    pk.deadAt = -1;
    pk.spawned = true;
    let kinds = [];
    if (pk.kinds) kinds = pk.kinds;
    else {
      const main = pk.early && this.id === 'fields' ? rnd.pick(['husk', 'husk', 'husk', 'crow', 'strawman']) : rnd.weighted(roster.packs);
      for (let i = 0; i < pk.size; i++) kinds.push(i > 0 && !pk.early && rnd.chance(this.id === 'fields' ? 0.1 : 0.25) && roster.extra.length ? rnd.weighted(roster.extra) : main);
      if (main === 'cocoon') kinds = ['cocoon', 'cocoon', 'moth', 'moth', 'moth'];
      if (main === 'golem') kinds = ['golem', 'imp', 'imp', ...kinds.slice(3).map(() => 'imp')];
    }
    if (pk.guardian) {
      const G = GUARDIANS[pk.guardian];
      const m = this.spawnMonster(G.kind, pk.x, pk.y, pk.level, pk, true);
      if (m) {
        m.guardian = true; m.name = G.name; m.mods = G.mods.slice();
        m.maxHp = Math.round(m.maxHp * 2.2); m.hp = m.maxHp; m.dmg *= 1.25;
        if (m.mods.includes('swift')) m.speed = m.def.speed * 1.35;
        if (m.mods.includes('stone')) m.dmgTakenMul = 0.6;
        pk.members.push(m);
      }
      kinds = G.minions;
    } else if (pk.leader) {
      const lk = rnd.pick(roster.leader);
      const m = this.spawnMonster(lk, pk.x, pk.y, pk.level, pk, true);
      if (m) pk.members.push(m);
    }
    for (const k of kinds) {
      const a = rnd.range(0, Math.PI * 2), d = rnd.range(0.5, Math.max(1, pk.r - 1));
      const m = this.spawnMonster(k, pk.x + Math.cos(a) * d, pk.y + Math.sin(a) * d, pk.level, pk, false);
      if (m) pk.members.push(m);
    }
  }

  spawnMonster(kind, x, y, level, pack, leader = false) {
    const def = MONSTERS[kind];
    if (!def) return null;
    [x, y] = this.grid.nearestFree(x, y, def.radius);
    const id = this.world.nextId();
    const m = {
      id, k: 'm', kind, def, level, x, y, r: def.radius * (leader ? 1.25 : 1), facing: rnd.range(0, 6.28),
      maxHp: monsterHp(def, level), dmg: monsterDmg(def, level), speed: def.speed, leader, mods: [], name: def.name,
      pack, home: { x, y }, target: null, act: null, cdAtk: 0, cdSp: this.now() + rnd.range(1, 3), stunUntil: 0, rootUntil: 0, slowUntil: 0, slowAmt: 0,
      dots: [], dotAcc: 0, dotNext: 0, markUntil: 0, hidden: false, path: null, pathT: 0, dead: false, deadAt: 0, ver: 1, tauntUntil: 0,
      state: def.ai === 'leaper' ? 'dormant' : def.ai === 'burrower' ? 'burrowed' : 'idle', st: 0, wanderAt: this.now() + rnd.range(2, 6),
      atkMul: 1, dmgTakenMul: 1, spawnedBy: null, born: this.now(),
    };
    if (m.state === 'burrowed') m.hidden = true;
    if (leader) {
      m.maxHp = Math.round(m.maxHp * 3.2); m.dmg *= 1.35;
      const nm = 1 + (level >= 6 ? 1 : 0);
      const mk = Object.keys(LEADER_MODS);
      while (m.mods.length < nm) { const k = rnd.pick(mk); if (!m.mods.includes(k)) m.mods.push(k); }
      m.name = `${rnd.pick(LEADER_NAMES_A)}${rnd.pick(LEADER_NAMES_B)} the ${def.name.replace(/^The /, '')}`;
      if (m.mods.includes('swift')) m.speed *= 1.35;
      if (m.mods.includes('stone')) m.dmgTakenMul = 0.6;
    }
    m.hp = m.maxHp;
    this.monsters.set(id, m);
    return m;
  }

  spawnBoss() {
    const b = this.boss;
    const m = this.spawnMonster(b.kind, b.x, b.y, b.level, null, false);
    m.boss = true;
    m.state = 'sleep';
    m.phase = 1;
    m.name = MONSTERS[b.kind].name;
    b.mon = m;
    b.baseHp = m.maxHp;
    for (const o of this.objects.values()) if (o.kind === 'brazier') { o.lit = true; o.progress = 0; o.ver++; }
  }

  // ---------------- queries ----------------
  dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  monstersInCircle(x, y, r, out = []) {
    for (const m of this.monsters.values()) if (!m.dead && !m.hidden && (m.x - x) ** 2 + (m.y - y) ** 2 <= (r + m.r) ** 2) out.push(m);
    return out;
  }
  monstersInCone(x, y, a, arc, r) {
    const out = [];
    for (const m of this.monsters.values()) {
      if (m.dead || m.hidden) continue;
      const dx = m.x - x, dy = m.y - y, d = Math.hypot(dx, dy);
      if (d > r + m.r) continue;
      if (d < m.r + 0.4) { out.push(m); continue; }
      let da = Math.atan2(dy, dx) - a; da = Math.atan2(Math.sin(da), Math.cos(da));
      if (Math.abs(da) <= arc / 2 + Math.atan2(m.r, d)) out.push(m);
    }
    return out;
  }
  playersInCircle(x, y, r) {
    const out = [];
    for (const p of this.players) if (!p.dead && (p.x - x) ** 2 + (p.y - y) ** 2 <= (r + 0.4) ** 2) out.push(p);
    return out;
  }
  playersInCone(x, y, a, arc, r) {
    const out = [];
    for (const p of this.players) {
      if (p.dead) continue;
      const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy);
      if (d > r + 0.4) continue;
      let da = Math.atan2(dy, dx) - a; da = Math.atan2(Math.sin(da), Math.cos(da));
      if (d < 1 || Math.abs(da) <= arc / 2) out.push(p);
    }
    return out;
  }
  playersInLine(x, y, a, len, w) {
    const out = [];
    const cx = Math.cos(a), cy = Math.sin(a);
    for (const p of this.players) {
      if (p.dead) continue;
      const dx = p.x - x, dy = p.y - y;
      const along = dx * cx + dy * cy, perp = Math.abs(-dx * cy + dy * cx);
      if (along >= -0.5 && along <= len + 0.5 && perp <= w / 2 + 0.4) out.push(p);
    }
    return out;
  }
  nearestPlayer(x, y, maxD, needLos = true) {
    let best = null, bd = maxD;
    for (const p of this.players) {
      if (p.dead || p.invisible) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bd && (!needLos || this.grid.los(x, y, p.x, p.y))) { bd = d; best = p; }
    }
    return best;
  }
  nearestMonster(x, y, maxD, exclude) {
    let best = null, bd = maxD;
    for (const m of this.monsters.values()) {
      if (m.dead || m.hidden || (exclude && exclude.has(m.id))) continue;
      const d = Math.hypot(m.x - x, m.y - y);
      if (d < bd) { bd = d; best = m; }
    }
    return best;
  }

  // ---------------- combat ----------------
  // Player (or summon) deals damage to monster
  hitMonster(m, amount, type, src, opts = {}) {
    if (m.dead || m.hidden) return 0;
    const def = m.def;
    let dmg = amount;
    const res = (def.resist && def.resist[type]) || 0;
    dmg *= 1 - res;
    if (type === 'phys' && def.armor) dmg *= 1 - def.armor;
    if (type === 'light' && def.gloam) dmg *= 2;
    dmg *= m.dmgTakenMul;
    if (m.markUntil > this.now()) dmg *= 1.25;
    let blocked = false;
    if (def.frontBlock && !opts.pierce && type !== 'gloom' && m.stunUntil < this.now() && src) {
      let da = Math.atan2(src.y - m.y, src.x - m.x) - m.facing; da = Math.atan2(Math.sin(da), Math.cos(da));
      if (Math.abs(da) < 1.0) { dmg *= 1 - def.frontBlock; blocked = true; }
    }
    if (m.boss && m.untargetable) dmg = 0;
    dmg = Math.max(dmg > 0 ? 1 : 0, Math.round(dmg));
    m.hp -= dmg;
    if (m.boss && m.phase) {
      // each phase lasts a minimum time, so a burst can't skip the parts a group should see
      const floor = m.phase === 1 ? 0.66 : m.phase === 2 ? 0.33 : 0;
      const minT = [0, 5, 7, 4][m.phase];
      if (this.now() - (m.phaseT || 0) < minT && m.hp < m.maxHp * floor + 1) m.hp = m.maxHp * floor + 1;
    }
    this.emit(m.x, m.y, ['hit', m.id, dmg, (opts.crit ? 1 : 0) | (blocked ? 2 : 0) | (opts.dot ? 8 : 0), type]);
    if (src && src.k === 'p') {
      src.dmgDealt = (src.dmgDealt || 0) + dmg;
      if (src.film) m.filmTouched = true;
      if (!opts.dot) {
        if (src.stats.lifeSteal > 0) this.healPlayer(src, dmg * src.stats.lifeSteal / 100, true);
        if (src.stats.mpOnHit && opts.melee) src.mp = Math.min(src.stats.maxMp, src.mp + src.stats.mpOnHit);
        if (src.stats.powers.has('burn') || (src.stats.talents.has('pyromancer') && type === 'fire')) this.addDot(m, dmg * 0.5 / 3, 3, 'fire', src);
        if (src.stats.talents.has('barbed') && opts.arrow) this.addDot(m, dmg * 0.6 / 3, 3, 'phys', src);
        if (src.stats.powers.has('frostbite')) { m.slowUntil = this.now() + 2; m.slowAmt = 0.3; }
        if (opts.crit && src.stats.talents.has('mark')) m.markUntil = this.now() + 4;
      }
      // aggro
      if (!m.target || m.tauntUntil < this.now()) { if (!m.target || rnd.chance(0.3)) m.target = src; }
      if (m.state === 'dormant') m.state = 'idle';
      if (m.state === 'sleep') m.wakeup = true;
      if (m.pack) for (const o of m.pack.members) if (!o.dead && !o.target) o.target = src;
    } else if (src && src.k === 's' && src.owner) {
      if (!m.target) m.target = src.owner;
    }
    if (m.boss) this.world.ai_bossHit?.(this, m);
    if (m.hp <= 0) this.killMonster(m, src && src.k === 's' ? src.owner : src);
    return dmg;
  }

  addDot(m, dps, dur, type, src) {
    const now = this.now();
    const ex = m.dots.find(d => d.type === type && d.src === src);
    if (ex) { ex.dps = Math.max(ex.dps, dps); ex.until = now + dur; }
    else m.dots.push({ dps, until: now + dur, type, src });
  }

  killMonster(m, killer) {
    if (m.dead) return;
    m.dead = true; m.deadAt = this.now(); m.hp = 0; m.act = null;
    this.emit(m.x, m.y, ['die', m.id, killer ? killer.id : 0]);
    if (m.def.ai === 'bloater') {
      const b = m.def.burst;
      this.emit(m.x, m.y, ['tele', 'circle', +m.x.toFixed(1), +m.y.toFixed(1), b.radius, 0, 0, b.delay]);
      const x = m.x, y = m.y, dmg = m.dmg * b.dmg;
      this.after(b.delay, () => {
        this.emit(x, y, ['fx', 'm_explode', +x.toFixed(1), +y.toFixed(1), b.radius]);
        for (const p of this.playersInCircle(x, y, b.radius)) this.hitPlayer(p, dmg, 'poison', null);
        for (const o of this.monstersInCircle(x, y, b.radius)) if (o !== m) this.hitMonster(o, dmg * 0.5, 'poison', null);
        this.addArea({ x, y, r: b.radius * 0.8, dur: b.pool, kind: 'poison_pool', every: 0.5, fn: (a) => { for (const p of this.playersInCircle(a.x, a.y, a.r)) this.hitPlayer(p, dmg * 0.12, 'poison', null, { dot: true }); } });
      });
    }
    // rewards (monsters a film character has touched only reward film characters)
    if (killer && killer.k === 'p' && (!m.filmTouched || killer.film)) {
      const xp = monsterXp(m.def, m.level) * (m.leader ? 4 : 1) * (m.boss ? 1 : 1);
      const sharers = this.world.partyMembersNear(killer, this, 32).filter(o => !!o.film === !!killer.film);
      const mult = 1 + 0.12 * (sharers.length - 1);
      for (const p of sharers) {
        const lvDiff = p.level - m.level;
        const pen = lvDiff > 3 ? Math.max(0.1, 1 - (lvDiff - 3) * 0.2) : 1;
        this.world.giveXp(p, Math.round(xp * mult * pen));
        p.kills = (p.kills || 0) + 1;
      }
      if (killer.stats.powers.has('vampiric')) this.healPlayer(killer, killer.stats.maxHp * 0.01 + 2);
      if (killer.stats.powers.has('sprint')) killer.buffs.sprint = this.now() + 2;
      if (killer.stats.powers.has('novaOnKill')) {
        this.emit(m.x, m.y, ['fx', 'flare', +m.x.toFixed(1), +m.y.toFixed(1), 3, 1]);
        const d = (killer.stats.dmg[0] + killer.stats.dmg[1]) / 2 * 1.2;
        for (const o of this.monstersInCircle(m.x, m.y, 3)) if (o !== m) this.hitMonster(o, d, 'fire', killer);
      }
      if (killer.stats.talents.has('avenger') && killer.lastBash && this.now() - killer.lastBash < 1.5) killer.cds.bash = 0;
      this.dropLoot(m, killer, sharers.length);
    }
    if (m.boss) this.world.onBossKilled(this, m, killer);
    if (m.guardian && killer && killer.k === 'p') this.world.broadcastChat(null, `${killer.name}${killer.party ? ' and party' : ''} slew ${m.name} in ${this.def.name}!`, 'boss');
  }

  dropLoot(m, killer, nPlayers) {
    const mf = killer.stats.magicFind;
    const gf = killer.stats.goldFind;
    const lvl = m.level;
    const near = Math.max(1, nPlayers);
    let nItems = 0;
    let bonus = 1;
    if (m.boss) { nItems = 5 + near; bonus = 4; }
    else if (m.guardian) { nItems = 3 + Math.min(3, near); bonus = 3.2; }
    else if (m.leader) { nItems = 1 + (rnd.chance(0.6) ? 1 : 0) + (rnd.chance(0.25 * near) ? 1 : 0); bonus = 2.2; }
    else nItems = rnd.chance(0.17 * (1 + (near - 1) * 0.35)) ? 1 : 0;
    if (m.def.ai === 'swarm' && !m.leader) nItems = rnd.chance(0.05) ? 1 : 0;
    if (m.spawnedBy) nItems = 0;
    for (let i = 0; i < nItems; i++) {
      let rar = rollRarity(mf, bonus);
      if ((m.boss || m.guardian) && rar < 2) rar = 2;
      let it;
      if (m.boss && i === 0 && rnd.chance(0.5)) it = makeUnique(UNIQUES.find(u => u.uid === 'matriarchseye'), lvl);
      else it = makeItem({ ilvl: lvl + (m.leader ? 1 : 0), rarity: rar, cls: rnd.chance(0.7) ? killer.cls : null });
      const g = this.dropItem({ item: it }, m.x, m.y, m.boss ? 4.5 : m.leader ? 2.2 : 1.6);
      if (killer.film) g.filmOnly = true;
    }
    if (!m.spawnedBy && rnd.chance(m.boss ? 1 : m.leader ? 0.9 : 0.35)) {
      const amt = Math.round(lvl * rnd.range(2, 6) * (m.leader ? 3 : 1) * (m.boss ? 20 : 1) * (1 + gf / 100));
      const g = this.dropItem({ gold: amt }, m.x, m.y);
      if (killer.film) g.filmOnly = true;
    }
    if (!m.spawnedBy && rnd.chance(m.leader ? 0.5 : 0.1)) { const g = this.dropItem({ potion: rnd.chance(0.65) ? 'hp' : 'mp' }, m.x, m.y); if (killer.film) g.filmOnly = true; }
  }

  dropItem(payload, x, y, spread = 1.6) {
    let px = x, py = y;
    for (let t = 0; t < 8; t++) {
      const a = rnd.range(0, 6.28), d = rnd.range(0.3, spread);
      px = x + Math.cos(a) * d; py = y + Math.sin(a) * d;
      if (this.grid.walkable(px, py)) break;
      px = x; py = y;
    }
    const id = this.world.nextId();
    const g = { id, k: 'i', x: px, y: py, ...payload, born: this.now(), ver: 1 };
    this.items.set(id, g);
    return g;
  }

  healPlayer(p, amt, silent = false) {
    if (p.dead) return;
    const before = p.hp;
    p.hp = Math.min(p.stats.maxHp, p.hp + amt);
    if (!silent && p.hp - before >= 1) this.emit(p.x, p.y, ['heal', p.id, Math.round(p.hp - before)]);
  }

  hitPlayer(p, amount, type, srcMon, opts = {}) {
    if (p.dead || p.invulnUntil > this.now() || p.inTown) return 0;
    const s = p.stats;
    let dmg = amount;
    if (srcMon && srcMon.mods) {
      if (srcMon.mods.includes('fiery') && !opts.dot) { dmg *= 1.15; p.burnUntil = this.now() + 2; }
      if (srcMon.mods.includes('frost') && !opts.dot) { p.slowUntil = this.now() + 2; p.slowAmt = Math.max(p.slowAmt || 0, 0.35); }
      if (srcMon.pack && srcMon.pack.members.some(o => o.leader && !o.dead && o.mods.includes('aura'))) dmg *= 1.2;
    }
    if (!opts.dot && !opts.unavoidable) {
      if (s.powers.has('dodge') && rnd.chance(0.15)) { this.emit(p.x, p.y, ['hit', p.id, 0, 4, type]); return 0; }
      if (s.block > 0 && rnd.chance(s.block / 100)) { dmg *= 0.3; this.emit(p.x, p.y, ['fx', 'block', +p.x.toFixed(1), +p.y.toFixed(1)]); }
    }
    if (type === 'phys') dmg *= 1 - armorReduction(s.armor, srcMon ? srcMon.level : this.def.level || 1);
    else if (s.res[type] !== undefined) dmg *= 1 - s.res[type] / 100;
    const now = this.now();
    if (p.buffs.warcry > now) dmg *= 1 - 0.15;
    if (s.talents.has('laststand') && p.hp < s.maxHp * 0.35) dmg *= 0.6;
    if (this.world.lightbearerNear(p, this)) dmg *= 0.88;
    dmg = Math.max(1, Math.round(dmg));
    // shield absorbs
    if (p.shieldAmt > 0 && p.shieldUntil > now) {
      const ab = Math.min(p.shieldAmt, dmg);
      p.shieldAmt -= ab; dmg -= ab;
    }
    p.hp -= dmg;
    p.lastHurt = now;
    this.emit(p.x, p.y, ['hit', p.id, dmg, opts.dot ? 8 : 0, type]);
    if (srcMon && !opts.dot) {
      if (s.thorns > 0) this.hitMonster(srcMon, s.thorns, 'phys', p);
      if (s.powers.has('thornburst') && rnd.chance(0.15)) {
        this.emit(p.x, p.y, ['fx', 'whirl', +p.x.toFixed(1), +p.y.toFixed(1), 3]);
        for (const m of this.monstersInCircle(p.x, p.y, 3)) this.hitMonster(m, s.thorns + s.armor * 0.4 + 5, 'phys', p);
      }
      if (srcMon.mods && srcMon.mods.includes('vamp')) srcMon.hp = Math.min(srcMon.maxHp, srcMon.hp + dmg);
    }
    if (p.hp <= 0) {
      if (s.powers.has('phoenix') && (p.phoenixAt ?? -1e9) < now - 60) {
        p.phoenixAt = now; p.hp = s.maxHp * 0.4;
        this.emit(p.x, p.y, ['fx', 'revive', +p.x.toFixed(1), +p.y.toFixed(1)]);
      } else this.world.killPlayer(p, srcMon);
    }
    return dmg;
  }

  knockPlayer(p, fromX, fromY, dist) {
    const a = Math.atan2(p.y - fromY, p.x - fromX);
    const [nx, ny] = this.grid.moveCircle(p.x, p.y, Math.cos(a) * dist, Math.sin(a) * dist, 0.4);
    p.x = nx; p.y = ny;
    p.stunUntil = Math.max(p.stunUntil, this.now() + 0.35);
    this.world.forcePos(p);
  }

  addArea(a) {
    a.until = this.now() + a.dur; a.next = this.now() + (a.delay || 0);
    this.areas.push(a);
    if (a.kind) this.emit(a.x, a.y, ['fx', a.kind, +a.x.toFixed(1), +a.y.toFixed(1), a.r, a.dur]);
  }

  // ---------------- projectiles ----------------
  // team: 'p' (hits monsters) or 'm' (hits players)
  addProj(o) {
    o.id = this.world.nextId();
    o.dist = 0; o.hit = new Set(); o.dx = Math.cos(o.a); o.dy = Math.sin(o.a);
    o.born = this.now();
    this.projs.push(o);
    this.emit(o.x, o.y, ['proj', o.id, o.kind, +o.x.toFixed(2), +o.y.toFixed(2), +o.a.toFixed(3), o.speed, o.max, o.homing ? o.homing.id : 0]);
    return o;
  }

  updateProjs(dt) {
    const out = [];
    for (const pr of this.projs) {
      let alive = true;
      if (pr.homing && !pr.homing.dead) {
        const ta = Math.atan2(pr.homing.y - pr.y, pr.homing.x - pr.x);
        let da = ta - pr.a; da = Math.atan2(Math.sin(da), Math.cos(da));
        pr.a += Math.max(-pr.turn * dt, Math.min(pr.turn * dt, da));
        pr.dx = Math.cos(pr.a); pr.dy = Math.sin(pr.a);
      }
      const step = pr.speed * dt;
      const n = Math.max(1, Math.ceil(step / 0.4));
      for (let i = 0; i < n && alive; i++) {
        pr.x += pr.dx * step / n; pr.y += pr.dy * step / n; pr.dist += step / n;
        if (this.grid.get(Math.floor(pr.x), Math.floor(pr.y)) === 1 || this.grid.get(Math.floor(pr.x), Math.floor(pr.y)) === 4) { alive = false; this.projEnd(pr, true); break; }
        if (pr.team === 'p') {
          for (const m of this.monsters.values()) {
            if (m.dead || m.hidden || pr.hit.has(m.id)) continue;
            const rr = m.r + (pr.rad || 0.3);
            if ((m.x - pr.x) ** 2 + (m.y - pr.y) ** 2 > rr * rr) continue;
            pr.hit.add(m.id);
            pr.onHit(m, pr);
            if (!pr.pierce) { alive = false; this.projEnd(pr, true); break; }
          }
        } else {
          for (const p of this.players) {
            if (p.dead) continue;
            const rr = 0.45 + (pr.rad || 0.3);
            if ((p.x - pr.x) ** 2 + (p.y - pr.y) ** 2 > rr * rr) continue;
            pr.onHit(p, pr);
            alive = false; this.projEnd(pr, true); break;
          }
        }
        if (alive && pr.dist >= pr.max) { alive = false; this.projEnd(pr, !!pr.burstAtEnd); if (pr.onEnd) pr.onEnd(pr); }
      }
      if (alive) out.push(pr);
    }
    this.projs = out;
  }
  projEnd(pr, impact) { this.emit(pr.x, pr.y, ['px', pr.id, impact ? 1 : 0, +pr.x.toFixed(1), +pr.y.toFixed(1)]); }

  // ---------------- tick ----------------
  update(dt) {
    const now = this.now();
    // timers
    if (this.timers.length) {
      const due = [];
      this.timers = this.timers.filter(t => { if (t.at <= now) { due.push(t); return false; } return true; });
      for (const t of due) { try { t.fn(); } catch (e) { console.error('timer error', e); } }
    }
    // areas
    if (this.areas.length) {
      this.areas = this.areas.filter(a => {
        if (now >= a.next) { a.next += a.every; try { a.fn(a); } catch (e) { console.error(e); } }
        return now < a.until;
      });
    }
    // packs spawn / respawn
    for (const pk of this.packs) {
      if (!pk.spawned) { if (this.players.size) this.spawnPack(pk); continue; }
      const alive = pk.members.some(m => !m.dead);
      if (!alive && pk.deadAt < 0) pk.deadAt = now;
      if (!alive && pk.deadAt > 0 && now - pk.deadAt > (pk.guardian ? 150 : Math.max(22, 70 - 4 * this.players.size))) {
        let near = false;
        for (const p of this.players) if (Math.hypot(p.x - pk.x, p.y - pk.y) < 20) { near = true; break; }
        if (!near) { for (const m of pk.members) this.monsters.delete(m.id); this.spawnPack(pk); }
      }
    }
    if (this.boss) {
      const b = this.boss;
      if (!b.mon && now - b.deadAt > 75 && this.players.size) {
        let inArena = false;
        for (const p of this.players) if (Math.hypot(p.x - b.x, p.y - b.y) < 20) inArena = true;
        if (!inArena || b.deadAt < -900) this.spawnBoss();
      }
    }
    // monsters
    const activeR = 42;
    for (const m of this.monsters.values()) {
      if (m.dead) {
        if (now - m.deadAt > 12 && (m.spawnedBy || !m.pack)) { if (!m.boss) this.monsters.delete(m.id); }
        continue;
      }
      // dots
      if (m.dots.length) {
        for (const d of m.dots) m.dotAcc += d.dps * dt;
        m.dots = m.dots.filter(d => d.until > now);
        if (now >= m.dotNext && m.dotAcc >= 1) {
          const src = m.dots[0] ? m.dots[0].src : null;
          const amt = m.dotAcc; m.dotAcc = 0; m.dotNext = now + 0.5;
          this.hitMonster(m, amt, m.dots[0] ? m.dots[0].type : 'fire', src, { dot: true });
          if (m.dead) continue;
        }
      }
      if ((m.activeCheck || 0) < now) {
        m.activeCheck = now + 0.5;
        m.active = false;
        for (const p of this.players) if (Math.abs(p.x - m.x) < activeR && Math.abs(p.y - m.y) < activeR) { m.active = true; break; }
      }
      if (m.boss) m.active = true;
      if (!m.active) continue;
      runAI(this, m, dt);
    }
    this.separate();
    this.updateProjs(dt);
    // summons
    for (const s of this.summons.values()) {
      if (now > s.until || !s.owner || s.owner.zone !== this || s.owner.dead) { this.summons.delete(s.id); this.emit(s.x, s.y, ['fx', 'spawn', +s.x.toFixed(1), +s.y.toFixed(1)]); continue; }
      if (now >= s.next) {
        const t = this.nearestMonster(s.x, s.y, 11);
        if (t && this.grid.los(s.x, s.y, t.x, t.y)) {
          s.next = now + 0.7;
          const a = Math.atan2(t.y - s.y, t.x - s.x);
          s.facing = a;
          const owner = s.owner;
          const dmg = s.dmg;
          this.addProj({ team: 'p', kind: 'ember', x: s.x, y: s.y, a, speed: 16, max: 13, owner: s, onHit: (m) => { this.hitMonster(m, dmg * rnd.range(owner.stats.spell[0], owner.stats.spell[1]), 'fire', s); } });
        } else s.next = now + 0.25;
      }
    }
    // traps
    for (const o of this.objects.values()) {
      if (o.kind !== 'trap') continue;
      if (now > o.until) { this.objects.delete(o.id); continue; }
      if (now < o.armAt) continue;
      const trig = this.monstersInCircle(o.x, o.y, 1.3);
      if (trig.length) {
        this.objects.delete(o.id);
        this.emit(o.x, o.y, ['fx', 'trap', +o.x.toFixed(1), +o.y.toFixed(1), o.r]);
        this.emit(o.x, o.y, ['snd', 'trap_trigger', +o.x.toFixed(1), +o.y.toFixed(1)]);
        for (const m of this.monstersInCircle(o.x, o.y, o.r)) {
          m.rootUntil = now + o.root;
          this.hitMonster(m, o.dmg, 'phys', o.owner);
          this.addDot(m, o.dmg * 0.8 / 3, 3, 'phys', o.owner);
        }
      }
    }
    // townsfolk walk their rounds, stopping at each lamp to tend it
    for (const n of this.npcs.values()) {
      if (!n.route || !this.players.size) continue;
      if (now < n.waitUntil) continue;
      const [tx, ty] = n.route[n.ri];
      const dx = tx - n.x, dy = ty - n.y, d = Math.hypot(dx, dy);
      if (d < 0.3) {
        n.waitUntil = now + rnd.range(2.5, 5);
        n.ri = (n.ri + 1) % n.route.length;
        this.emit(n.x, n.y, ['mcast', n.id, rnd.chance(0.6) ? 'cast' : 'emote', 1.4]);
        continue;
      }
      if (!n.path || n.pathFor !== n.ri) { n.path = this.grid.findPath(n.x, n.y, tx, ty, 4000, 0.4) || [[tx, ty]]; n.pathFor = n.ri; }
      const [px, py] = n.path[0];
      const ddx = px - n.x, ddy = py - n.y, dd = Math.hypot(ddx, ddy);
      if (dd < 0.2) { n.path.shift(); if (!n.path.length) { n.x = tx; n.y = ty; } continue; }
      const step = Math.min(dd, 1.7 * dt);
      n.x += ddx / dd * step; n.y += ddy / dd * step;
      n.facing = Math.atan2(ddy, ddx);
    }
    if (!this.def.safe && this.id !== 'cathedral') { try { this.updateEvent(dt); } catch (e) { console.error('event', e); } }
    // items expire
    if ((this.itemSweep || 0) < now) {
      this.itemSweep = now + 5;
      for (const [id, it] of this.items) if (now - it.born > (it.item && it.item.rarity >= 2 ? 300 : 150)) this.items.delete(id);
    }
  }

  // ---------------- Gloam Surge: defend a lantern shrine from waves ----------------
  updateEvent(dt) {
    const now = this.now();
    const ev = this.event;
    if (!ev) {
      if (!this.players.size || now < this.nextEventAt) return;
      // only for people who have been out here a while, and not for brand-new characters
      const live = [...this.players].filter(p => !p.dead && p.level >= 3 && now - (p.zoneEnterT || 0) > 90);
      if (!live.length) return;
      const anchor = rnd.pick(live);
      // a clearing near that player, ahead of them if possible
      let best = null, bd = 1e9;
      for (const pk of this.packs) {
        const d = Math.hypot(pk.x - anchor.x, pk.y - anchor.y);
        if (d > 8 && d < 30 && Math.abs(d - 16) < bd) { bd = Math.abs(d - 16); best = pk; }
      }
      const [x, y] = best ? this.grid.nearestFree(best.x, best.y, 1.2) : this.grid.nearestFree(anchor.x + 6, anchor.y + 6, 1.2);
      const id = this.world.nextId();
      const shrine = { id, k: 'o', kind: 'shrine', x, y, lit: true, progress: 1, hp: 100, ver: 1 };
      this.objects.set(id, shrine);
      const level = Math.max(...live.map(p => p.level), this.def.level + 1);
      this.event = { shrine, start: now, dur: 45, nextWave: now + 4, wave: 0, level: Math.min(level, (this.def.level || 1) + 5), mons: [] };
      for (const p of this.players) {
        this.world.sendTo(p, { t: 'announce', text: 'The Gloam surges! A lantern shrine is guttering nearby — defend it!' });
        this.world.sendTo(p, { t: 'snd', name: 'boss_phase' });
      }
      this.emit(x, y, ['fx', 'b_phase', +x.toFixed(1), +y.toFixed(1)]);
      return;
    }
    const sh = ev.shrine;
    const t = now - ev.start;
    // waves from the dark
    if (now >= ev.nextWave && t < ev.dur - 6) {
      ev.nextWave = now + 8; ev.wave++;
      const roster = ZONE_ROSTER[this.id];
      const near = [...this.players].filter(p => Math.hypot(p.x - sh.x, p.y - sh.y) < 30).length;
      const n = near <= 1 ? Math.min(5, 1 + ev.wave) : Math.min(9, 2 + ev.wave + near);
      const kind = rnd.weighted(roster.packs);
      const a0 = rnd.range(0, Math.PI * 2);
      for (let i = 0; i < n; i++) {
        const a = a0 + rnd.range(-0.7, 0.7);
        const m = this.spawnMonster(i === 0 && ev.wave === 3 ? rnd.pick(roster.leader) : (kind === 'cocoon' ? 'moth' : kind), sh.x + Math.cos(a) * 11, sh.y + Math.sin(a) * 11, ev.level, null, i === 0 && ev.wave === 3);
        if (!m) continue;
        m.home = { x: sh.x, y: sh.y }; m.spawnedBy = sh; m.surge = true; m.state = m.state === 'dormant' ? 'idle' : m.state; m.wanderAt = 0;
        this.emit(m.x, m.y, ['fx', 'spawn', +m.x.toFixed(1), +m.y.toFixed(1)]);
        ev.mons.push(m);
      }
    }
    // the dark drains the shrine
    let drain = 0;
    for (const m of ev.mons) {
      if (m.dead) continue;
      if (!m.target) { m.wx = sh.x + rnd.range(-1, 1); m.wy = sh.y + rnd.range(-1, 1); m.wanderAt = now + 1; }
      if (Math.hypot(m.x - sh.x, m.y - sh.y) < 4) drain += m.leader ? 2.5 : 0.9;
    }
    const before = Math.ceil(sh.hp);
    sh.hp -= drain * dt;
    if (Math.ceil(sh.hp) !== before) { sh.progress = Math.max(0, sh.hp) / 100; if (before % 4 === 0) sh.ver++; }
    if ((ev.msgT || 0) < now) {
      ev.msgT = now + 0.5;
      const msg = { t: 'event', name: 'Defend the Lantern Shrine', left: Math.max(0, ev.dur - t), hp: Math.max(0, Math.round(sh.hp)), x: sh.x, y: sh.y };
      for (const p of this.players) this.world.sendTo(p, msg);
    }
    if (sh.hp <= 0) return this.endEvent(false);
    if (t >= ev.dur) return this.endEvent(true);
  }

  endEvent(won) {
    const ev = this.event; if (!ev) return;
    const sh = ev.shrine;
    this.event = null;
    this.nextEventAt = this.now() + rnd.range(300, 480);
    sh.lit = won; sh.progress = won ? 1 : 0; sh.ver++;
    setTimeout(() => this.objects.delete(sh.id), 20000);
    const near = [...this.players].filter(p => Math.hypot(p.x - sh.x, p.y - sh.y) < 28);
    for (const p of this.players) this.world.sendTo(p, { t: 'event', done: 1, won: won ? 1 : 0 });
    if (!won) {
      for (const p of this.players) this.world.sendTo(p, { t: 'announce', text: 'The shrine gutters out. The Gloam takes the ground.' });
      for (const m of ev.mons) if (!m.dead) { m.home = { x: m.x, y: m.y }; }
      return;
    }
    for (const m of ev.mons) if (!m.dead) this.killMonster(m, null);
    this.emit(sh.x, sh.y, ['fx', 'levelup', +sh.x.toFixed(1), +sh.y.toFixed(1)]);
    this.emit(sh.x, sh.y, ['snd', 'drop_4', +sh.x.toFixed(1), +sh.y.toFixed(1)]);
    const names = near.map(p => p.name);
    for (const p of this.players) this.world.sendTo(p, { t: 'announce', text: `The shrine holds! ${names.join(', ') || 'Someone'} drove back the Gloam.` });
    const lvl = ev.level;
    for (const p of near) { this.world.giveXp(p, monsterXp(MONSTERS.husk, lvl) * 12); }
    const nItems = 2 + near.length;
    const killer = near[0];
    for (let i = 0; i < nItems; i++) {
      const it = makeItem({ ilvl: lvl + 1, rarity: Math.max(1, rollRarity(killer ? killer.stats.magicFind : 0, 2.5)), cls: killer && rnd.chance(0.6) ? rnd.pick(near).cls : null });
      const g = this.dropItem({ item: it }, sh.x, sh.y, 3.2);
      if (near.some(p => p.film)) g.filmOnly = true;
    }
    const g = this.dropItem({ gold: Math.round(lvl * 30 * (1 + near.length * 0.5)) }, sh.x, sh.y, 2);
    if (near.some(p => p.film)) g.filmOnly = true;
  }

  separate() {
    const cell = 2;
    const buckets = new Map();
    for (const m of this.monsters.values()) {
      if (m.dead || !m.active || m.hidden || m.def.speed === 0) continue;
      const k = (Math.floor(m.x / cell) << 16) | Math.floor(m.y / cell);
      let b = buckets.get(k); if (!b) buckets.set(k, b = []); b.push(m);
    }
    for (const m of this.monsters.values()) {
      if (m.dead || !m.active || m.hidden || m.def.speed === 0 || m.boss) continue;
      const cx = Math.floor(m.x / cell), cy = Math.floor(m.y / cell);
      let px = 0, py = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const b = buckets.get(((cx + dx) << 16) | (cy + dy)); if (!b) continue;
        for (const o of b) {
          if (o === m) continue;
          const ddx = m.x - o.x, ddy = m.y - o.y, d2 = ddx * ddx + ddy * ddy, rr = (m.r + o.r) * 0.85;
          if (d2 < rr * rr && d2 > 1e-6) { const d = Math.sqrt(d2); const push = (rr - d) / d * 0.5; px += ddx * push; py += ddy * push; }
        }
      }
      if (px || py) {
        const l = Math.hypot(px, py), mx = Math.min(l, 0.15);
        [m.x, m.y] = this.grid.moveCircle(m.x, m.y, px / l * mx, py / l * mx, m.r * 0.8);
      }
    }
  }

  // ---------------- interest / snapshots ----------------
  entityState(e) {
    if (e._stN === this.world.tickN) return e._st;
    e._stN = this.world.tickN;
    return (e._st = this.entityStateRaw(e));
  }
  entityStateRaw(e) {
    const now = this.now();
    let f = 0, hp = 100;
    if (e.k === 'm') {
      if (e.dead) f |= F.dead;
      if (e.stunUntil > now) f |= F.stun;
      if (e.hidden) f |= F.hidden;
      if (e.slowUntil > now) f |= F.slow;
      if (e.rootUntil > now) f |= F.root;
      if (e.markUntil > now) f |= F.mark;
      if (e.state === 'dormant' || e.state === 'sleep') f |= F.sleep;
      if (e.untargetable) f |= F.air;
      for (const d of e.dots) { if (d.type === 'fire') f |= F.burn; if (d.type === 'poison') f |= F.poison; }
      hp = Math.ceil(e.hp / e.maxHp * 100);
    } else if (e.k === 'p') {
      if (e.dead) f |= F.dead;
      if (e.stunUntil > now) f |= F.stun;
      if (e.slowUntil > now) f |= F.slow;
      if (e.buffs.warcry > now) f |= F.warcry;
      if (e.shieldUntil > now && e.shieldAmt > 0) f |= F.shield;
      if (e.invulnUntil > now) f |= F.invuln;
      if (e.recallAt) f |= F.channel;
      if (e.burnUntil > now) f |= F.burn;
      hp = Math.ceil(Math.max(0, e.hp) / e.stats.maxHp * 100);
    }
    return [e.id, Math.round(e.x * 100) / 100, Math.round(e.y * 100) / 100, Math.round((e.facing || 0) * 100) / 100, hp, f];
  }

  addInfo(e) {
    switch (e.k) {
      case 'p': return { id: e.id, k: 'p', name: e.name, cls: e.cls, lvl: e.level, app: e.appearance, party: e.party ? e.party.id : 0, x: e.x, y: e.y, film: e.film ? 1 : 0, bk: e.bossKills || 0 };
      case 'm': return { id: e.id, k: 'm', kind: e.kind, lvl: e.level, name: e.name, leader: e.leader ? 1 : 0, mods: e.mods, boss: e.boss ? 1 : 0, guardian: e.guardian ? 1 : 0, x: e.x, y: e.y, dead: e.dead ? 1 : 0, phase: e.phase || 0 };
      case 'n': return { id: e.id, k: 'n', kind: e.kind, name: e.name, role: e.role, x: e.x, y: e.y, app: e.app || null };
      case 's': return { id: e.id, k: 's', kind: e.kind, owner: e.owner ? e.owner.id : 0, x: e.x, y: e.y };
      case 'o': return { id: e.id, k: 'o', kind: e.kind, x: e.x, y: e.y, lit: e.lit ? 1 : 0, progress: e.progress || 0, owner: e.owner ? e.owner.id : 0, hp: e.hp !== undefined ? Math.max(0, Math.round(e.hp)) : undefined };
      case 'i': {
        const o = { id: e.id, k: 'i', x: +e.x.toFixed(2), y: +e.y.toFixed(2) };
        if (e.item) o.item = { name: e.item.name || null, base: e.item.base, tier: e.item.tier, rarity: e.item.rarity };
        if (e.gold) o.gold = e.gold;
        if (e.potion) o.potion = e.potion;
        return o;
      }
    }
  }

  snapshotFor(p) {
    const known = p.known;
    const seen = new Set();
    const adds = [], ents = [];
    const R2 = VIEW * VIEW;
    const consider = (e, dyn) => {
      if ((e.x - p.x) ** 2 + (e.y - p.y) ** 2 > R2 && e !== p) return;
      seen.add(e.id);
      const kv = known.get(e.id);
      if (kv === undefined || kv !== e.ver) { adds.push(this.addInfo(e)); known.set(e.id, e.ver); }
      if (dyn) ents.push(this.entityState(e));
    };
    for (const o of this.players) consider(o, true);
    for (const m of this.monsters.values()) consider(m, true);
    for (const s of this.summons.values()) consider(s, true);
    for (const n of this.npcs.values()) consider(n, !!n.route);
    for (const it of this.items.values()) consider(it, false);
    for (const o of this.objects.values()) consider(o, false);
    const rems = [];
    for (const id of known.keys()) if (!seen.has(id)) { rems.push(id); }
    for (const id of rems) known.delete(id);
    const ev = [];
    for (const e of this.events) if (e.global || (e.x - p.x) ** 2 + (e.y - p.y) ** 2 < 46 * 46) ev.push(e.ev);
    return { adds, rems, ents, ev };
  }
}
