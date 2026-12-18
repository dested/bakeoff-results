// A Realm is one authoritative copy of the world: players, monsters, loot, projectiles, ground effects.
// The main realm is persistent and shared; film realms are private throw-aways.
import { getWorld } from '../shared/world.js';
import { ST, HF, VIEW_R, DT, MONSTERS, ZONES, PARTY_XP_R, QUESTS, UNIQUES } from '../shared/defs.js';
import { solidAt, moveCircle, dist, dist2, angDiff, nearestOpen, boxBlocked } from '../shared/util.js';
import { initMonsters, tickMonsters, onMonsterDeath, monsterAdd, wakeCamp } from './monsters.js';
import { genItem } from './items.js';

const CELL = 8;
const r2 = (v) => Math.round(v * 100) / 100;
export { r2 };

export class Realm {
  constructor(name, opts = {}) {
    this.name = name;
    this.film = !!opts.film;
    this.world = getWorld();
    this.time = 0;
    this.tickN = 0;
    this.nextId = 1;
    this.players = new Map();
    this.monsters = new Map();
    this.loot = new Map();
    this.statics = new Map();
    this.projs = [];
    this.zones = [];
    this.timers = [];
    this.parties = new Map();
    this.nextPartyId = 1;
    this.gw = Math.ceil(this.world.W / CELL); this.gh = Math.ceil(this.world.H / CELL);
    this.cells = Array.from({ length: this.gw * this.gh }, () => []);
    this.lastActive = 0;
    // static entities: NPCs, braziers
    for (const n of this.world.pois.npcs) this.addStatic({ k: 'n', t: n.id, x: n.x, y: n.y, f: r2(n.f) });
    this.braziers = this.world.pois.braziers.map((b) => this.addStatic({ k: 'o', t: 'brazier', x: r2(b.x), y: r2(b.y), s: 1 }));
    initMonsters(this, opts);
  }

  id() { return this.nextId++; }
  addStatic(e) { e.id = this.id(); e.ver = 1; this.statics.set(e.id, e); return e; }

  // ----------------------------------------------------------------- grid
  cellIndex(x, y) {
    let cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
    if (cx < 0) cx = 0; else if (cx >= this.gw) cx = this.gw - 1;
    if (cy < 0) cy = 0; else if (cy >= this.gh) cy = this.gh - 1;
    return cy * this.gw + cx;
  }
  gridAdd(m) { m.cell = this.cellIndex(m.x, m.y); this.cells[m.cell].push(m); }
  gridRemove(m) { const c = this.cells[m.cell]; if (!c) return; const i = c.indexOf(m); if (i >= 0) { c[i] = c[c.length - 1]; c.pop(); } m.cell = -1; }
  gridMove(m) { const ci = this.cellIndex(m.x, m.y); if (ci !== m.cell) { this.gridRemove(m); m.cell = ci; this.cells[ci].push(m); } }
  // iterate monsters (alive only unless corpses) whose centre is within r (+ their radius)
  forMonsters(x, y, r, fn, corpses = false) {
    const x0 = Math.max(0, Math.floor((x - r - 2) / CELL)), x1 = Math.min(this.gw - 1, Math.floor((x + r + 2) / CELL));
    const y0 = Math.max(0, Math.floor((y - r - 2) / CELL)), y1 = Math.min(this.gh - 1, Math.floor((y + r + 2) / CELL));
    const out = [];
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      const c = this.cells[cy * this.gw + cx];
      for (let i = 0; i < c.length; i++) {
        const m = c[i];
        if (m.dead !== corpses) continue;
        const d = Math.hypot(m.x - x, m.y - y);
        if (d <= r + m.r) out.push(m, d);
      }
    }
    // collected first: callbacks may move / kill monsters and reshuffle the grid
    for (let i = 0; i < out.length; i += 2) fn(out[i], out[i + 1]);
  }
  forPlayers(x, y, r, fn, includeDead = false) {
    for (const p of this.players.values()) {
      if (p.dead && !includeDead) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d <= r) fn(p, d);
    }
  }
  nearestPlayer(x, y, r) {
    let best = null, bd = r;
    for (const p of this.players.values()) { if (p.dead || p.safe) continue; const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = p; } }
    return best;
  }

  // ----------------------------------------------------------------- events
  emit(x, y, ev) {
    const R = (VIEW_R + 8) * (VIEW_R + 8);
    for (const p of this.players.values()) { const dx = p.x - x, dy = p.y - y; if (dx * dx + dy * dy < R) p.evq.push(ev); }
  }
  emitAll(ev) { for (const p of this.players.values()) p.evq.push(ev); }
  sendAll(msg) { const s = JSON.stringify(msg); for (const p of this.players.values()) p.sendRaw(s); }
  sys(text, kind = 'info') { this.sendAll(['sys', text, kind]); }
  after(delay, fn) { this.timers.push({ t: this.time + delay, fn }); }
  nowMs() { return Math.round(this.time * 1000 + Math.min(50, Date.now() - (this.wallTick || Date.now()))); }

  // ----------------------------------------------------------------- combat: player -> monster
  // Raw damage application. Returns damage dealt.
  hitMonster(p, m, amount, flags = 0, opts = {}) {
    if (m.dead) return 0;
    if (m.phased || m.invulnUntil > this.time) { if (!opts.dot) this.emit(m.x, m.y, ['hit', m.id, 0, HF.DODGE, p ? p.id : 0]); return 0; }
    let dmg = amount;
    if (m.def.block && !opts.dot && !opts.unblockable && m.stunUntil <= this.time && p) {
      const a = Math.atan2((opts.fromY ?? p.y) - m.y, (opts.fromX ?? p.x) - m.x);
      if (Math.abs(angDiff(a, m.f)) < 1.05) { dmg *= 1 - m.def.block; flags |= HF.BLOCK; }
    }
    if (m.wardUntil > this.time) dmg *= 0.45;
    if (m.markUntil > this.time) dmg *= 1 + m.markAmp;
    dmg = Math.max(1, Math.round(dmg));
    m.hp -= dmg; m.ver++; m.lastHit = this.time;
    if (p) {
      m.dmgBy.add(p.id);
      if (!m.target || (m.tauntUntil <= this.time && Math.random() < 0.25 && m.target !== p && dist(m.x, m.y, p.x, p.y) < dist(m.x, m.y, m.target.x, m.target.y))) m.target = p;
      wakeCamp(this, m, p);
      p.combatAt = this.time;
    }
    this.emit(m.x, m.y, ['hit', m.id, dmg, flags, p ? p.id : 0]);
    if (m.hp <= 0) { m.hp = 0; this.killMonster(m, p); }
    return dmg;
  }

  // A player's attack: rolls weapon damage, crits, conditional bonuses and on-hit effects.
  playerAttack(p, m, mult, opts = {}) {
    if (m.dead || p.safe || p.gone) return 0; // nobody fights from inside the walls
    const s = p.stats, t = this.time;
    let dmg = (s.dmg[0] + Math.random() * (s.dmg[1] - s.dmg[0])) * mult * s.dmgMul;
    let flags = opts.flags || 0;
    if (p.cls === 'kindler') flags |= HF.FIRE;
    const frac = m.hp / m.mhp;
    if (p.tal.executioner && frac < 0.35) dmg *= 1.4;
    if (p.tal.conflagrate && m.burn && m.burn.until > t) dmg *= 1.25;
    if (p.tal.predator && (m.markUntil > t || m.rootUntil > t || m.slowUntil > t)) dmg *= 1.3;
    if (s.u.vowofashes && p.hp < s.hp * 0.4) dmg *= 1.5;
    if (p.glUntil > t) dmg *= 1.15;
    let crit = false;
    if (!opts.dot) {
      if (p.critNext > t) { crit = true; if (!opts.multi) p.critNext = 0; }
      else if (s.u.duskfang && m.markUntil > t) crit = true;
      else crit = Math.random() * 100 < s.crit;
      if (crit) { dmg *= s.critDmg / 100; flags |= HF.CRIT; }
      if (crit && !m.def.heavy && !m.def.boss && !opts.multi) { opts = Object.assign({ knock: 0.45 }, opts); if (m.busyUntil < t + 0.25) m.busyUntil = t + 0.25; } // critical hits stagger
    } else flags |= HF.DOT;
    const dealt = this.hitMonster(p, m, dmg, flags, opts);
    if (dealt > 0 && !opts.dot) {
      let heal = s.loh || 0;
      if (s.u.vowofashes && p.hp < s.hp * 0.4) heal += dealt * 0.06;
      if (heal > 0 && !p.dead) p.heal(heal, true);
      if (opts.gain) p.gainMp(opts.gain);
      if (opts.bleed && !m.dead) this.applyDot(m, p, 'bleed', (dealt * opts.bleed) / 3, 3);
      if (opts.burn && !m.dead) this.applyDot(m, p, 'burn', dealt * opts.burn * (p.tal.wildfire ? 1.6 : 1), opts.burnDur || 3);
      if (opts.stun && !m.dead) this.stunMonster(m, opts.stun);
      if (opts.slow && !m.dead) { m.slowUntil = Math.max(m.slowUntil, t + opts.slow); m.ver++; }
      if (opts.knock && !m.dead && !m.def.heavy) this.knock(m, opts.kx ?? p.x, opts.ky ?? p.y, opts.knock);
    }
    return dealt;
  }
  applyDot(m, p, kind, dps, dur) {
    const cur = m[kind];
    if (cur && cur.until > this.time && cur.dps > dps) { cur.until = Math.max(cur.until, this.time + dur * 0.6); return; }
    m[kind] = { until: this.time + dur, dps, src: p, next: this.time + 0.5 };
    m.ver++;
  }
  stunMonster(m, dur) {
    if (m.def.boss) return;
    if (m.def.heavy) dur *= 0.4;
    m.stunUntil = Math.max(m.stunUntil, this.time + dur);
    if (m.atk && !m.atk.unstoppable) { m.atk = null; m.busyUntil = this.time + 0.3; }
    m.dash = null; m.ver++;
  }
  knock(e, fx, fy, d) {
    let dx = e.x - fx, dy = e.y - fy; const l = Math.hypot(dx, dy) || 1;
    moveCircle(this.world, e, (dx / l) * d, (dy / l) * d, e.r || 0.4);
    e.ver++;
    if (e.cell !== undefined) this.gridMove(e);
  }

  killMonster(m, killer) {
    if (m.dead) return;
    m.dead = true; m.hp = 0; m.deadAt = this.time; m.atk = null; m.dash = null; m.target = null; m.ver++;
    this.emit(m.x, m.y, ['die', m.id, killer ? killer.id : 0]);
    onMonsterDeath(this, m, killer);
    if (killer) this.reward(m, killer);
    const linger = m.def.boss ? 12 : 9;
    m.removeAt = this.time + linger;
  }

  // XP, quest credit and personal loot for everyone who earned it.
  reward(m, killer) {
    const elig = new Set();
    for (const id of m.dmgBy) { const p = this.players.get(id); if (p && dist(p.x, p.y, m.x, m.y) < PARTY_XP_R + 10) elig.add(p); }
    elig.add(killer);
    const party = killer.partyId ? this.parties.get(killer.partyId) : null;
    if (party) for (const id of party.members) { const p = this.players.get(id); if (p && dist(p.x, p.y, m.x, m.y) < PARTY_XP_R) elig.add(p); }
    if (m.def.boss) for (const p of this.players.values()) if (dist(p.x, p.y, this.world.pois.arena.x, this.world.pois.arena.y) < this.world.pois.arena.r + 6) elig.add(p);
    const n = elig.size;
    const share = n <= 1 ? 1 : Math.min(1.25, 0.72 + 0.1 * n);
    const baseXp = 1.3 * m.def.xp * (1 + 0.28 * (m.lvl - 1)) * (m.el === 2 ? 4 : m.el === 1 ? 1.5 : 1) * (m.raised ? 0.3 : 1);
    for (const p of elig) {
      const over = p.level - m.lvl;
      const pen = over >= 8 ? 0.08 : over >= 6 ? 0.3 : over >= 4 ? 0.6 : 1;
      p.kills++;
      p.addXp(Math.max(1, Math.round(baseXp * share * pen)));
      p.questKill(m);
      if (p.stats.mpk) p.gainMp(p.stats.mpk);
      if (!m.raised) this.dropFor(p, m, pen);
    }
  }

  dropFor(p, m, pen = 1) {
    const s = p.stats, lvl = m.lvl;
    const mf = 1 + (s.mf || 0) / 100, gf = 1 + (s.gf || 0) / 100;
    const drops = [];
    const boss = !!m.def.boss, leader = m.el === 2;
    if (boss || leader || Math.random() < 0.55) drops.push({ g: Math.max(1, Math.round((3 + lvl * 2.4) * (0.6 + Math.random() * 0.9) * gf * (boss ? 40 : leader ? 6 : 1))) });
    if (Math.random() < (boss ? 1 : leader ? 0.6 : 0.07) && pen > 0.2) drops.push({ fl: 1 });
    let nItems = 0;
    if (boss) nItems = 3; else if (leader) nItems = 1 + (Math.random() < 0.5 ? 1 : 0);
    else if (Math.random() < (m.el === 1 ? 0.24 : 0.15) * pen * (m.def.xp >= 24 ? 1.6 : m.def.xp <= 5 ? 0.35 : 1)) nItems = 1;
    for (let i = 0; i < nItems; i++) {
      const r = Math.random();
      let rar;
      if (boss) rar = r < 0.2 * mf ? 3 : 2;
      else if (leader) rar = (this.film && i === 0) || r < 0.045 * mf ? 3 : r < 0.4 * mf ? 2 : 1;
      else rar = r < 0.006 * mf ? 3 : r < 0.06 * mf ? 2 : r < 0.36 * mf ? 1 : 0;
      const it = genItem(lvl + (leader || boss ? 1 : 0) + (Math.random() < 0.2 ? 1 : 0), rar, { cls: Math.random() < 0.75 ? p.cls : undefined });
      drops.push({ it });
    }
    drops.forEach((d, i) => this.dropLoot(m.x, m.y, d, p.id, i, drops.length));
  }

  dropLoot(x, y, d, ownerId, i = 0, n = 1) {
    const a = Math.random() * 6.28 + (i / Math.max(1, n)) * 6.28, rr = 0.6 + Math.random() * 1.4 + n * 0.12;
    const e = { x, y };
    moveCircle(this.world, e, Math.cos(a) * rr, Math.sin(a) * rr, 0.3);
    const l = { id: this.id(), k: 'l', x: r2(e.x), y: r2(e.y), own: ownerId, ver: 1, expire: this.time + (d.it && d.it.rar >= 2 ? 240 : 120), fx: r2(x), fy: r2(y) };
    if (d.g) l.g = d.g; if (d.fl) l.fl = 1; if (d.it) l.it = d.it;
    this.loot.set(l.id, l);
    return l;
  }

  // ----------------------------------------------------------------- combat: monster -> player
  // opts: direct (can be dodged / blocked), flags, src monster
  hitPlayer(m, p, amount, opts = {}) {
    if (p.dead || p.safe || p.gone) return 0;
    const t = this.time, s = p.stats;
    const srcId = m ? m.id : 0;
    if (p.evadeUntil > t) { this.emit(p.x, p.y, ['hit', p.id, 0, HF.DODGE, srcId]); return 0; }
    let flags = opts.flags || 0;
    let dmg = amount;
    if (opts.direct) {
      if (Math.random() * 100 < s.dodge) {
        this.emit(p.x, p.y, ['hit', p.id, 0, HF.DODGE, srcId]);
        if (s.u.mothcoat) p.critNext = t + 4;
        return 0;
      }
      if (s.block > 0 && Math.random() * 100 < s.block) {
        flags |= HF.BLOCK; dmg *= 0.25;
        if (s.u.paleaegis && m && !m.dead) this.hitMonster(p, m, amount * 3, 0, { dot: true });
      }
    }
    const lvl = opts.lvl || (m ? m.lvl : p.level);
    if (!opts.pure) {
      dmg *= 1 - s.armor / (s.armor + 60 + 14 * lvl);
      if (p.rallyUntil > t) dmg *= 1 - p.rallyDr;
      if (p.tal.laststand && p.hp < s.hp * 0.35) dmg *= 0.6;
      if (s.u.wallguard && !p.path && !p.dash) dmg *= 0.7;
    }
    if (this.film) dmg *= 0.4;
    dmg = Math.max(1, Math.round(dmg));
    if (p.hp - dmg <= 0 && p.tal.phoenix && p.phoenixAt <= t) {
      p.phoenixAt = t + 90; p.hp = Math.round(s.hp * 0.4); p.evadeUntil = t + 1.2;
      this.emit(p.x, p.y, ['buff', p.id, 'phoenix', 1.2]);
      this.emit(p.x, p.y, ['aoe', 'stepburst', r2(p.x), r2(p.y), 3.5, 0, 0.5, 0]);
      return 0;
    }
    p.hp -= dmg; p.lastHurt = t; p.combatAt = t; p.ver++;
    if (p.recallAt) { p.recallAt = 0; p.send(['sys', 'Recall interrupted.', 'warn']); }
    if (p.reviving) p.reviving = null;
    this.emit(p.x, p.y, ['hit', p.id, dmg, flags, srcId]);
    if (m && !m.dead && opts.direct) {
      if (s.thorns) this.hitMonster(p, m, s.thorns, 0, { dot: true });
      if (m.affix && m.affix.vampiric) { m.hp = Math.min(m.mhp, m.hp + m.mhp * 0.05); m.ver++; this.emit(m.x, m.y, ['hit', m.id, Math.round(m.mhp * 0.05), HF.HEAL, m.id]); }
    }
    if (s.u.heartcoal && Math.random() < 0.25 && p.hp > 0) {
      this.emit(p.x, p.y, ['aoe', 'heartnova', r2(p.x), r2(p.y), 4.2, 0, 0.4, 0]);
      this.forMonsters(p.x, p.y, 4.2, (mm) => this.playerAttack(p, mm, 1.2, { burn: 0.3 }));
    }
    if (opts.slow) { p.slowUntil = Math.max(p.slowUntil, t + opts.slow); }
    if (opts.knock) this.knockPlayer(p, opts.kx ?? (m ? m.x : p.x), opts.ky ?? (m ? m.y : p.y), opts.knock);
    if (p.hp <= 0) { p.hp = 0; p.die(m); }
    return dmg;
  }
  knockPlayer(p, fx, fy, d) {
    if (p.dead) return;
    const ox = p.x, oy = p.y;
    let dx = p.x - fx, dy = p.y - fy; const l = Math.hypot(dx, dy) || 1;
    moveCircle(this.world, p, (dx / l) * d, (dy / l) * d, 0.4);
    p.path = null; p.dash = null; p.pending = null;
    p.teleported(ox, oy);
  }

  // ----------------------------------------------------------------- projectiles
  // o: {kind, x, y, dir, speed, range, r, team:'p'|'m', owner, onHit(target) -> bool(stop), pierce, homing}
  spawnProj(o) {
    const pr = { id: this.id(), kind: o.kind, x: o.x, y: o.y, vx: Math.cos(o.dir) * o.speed, vy: Math.sin(o.dir) * o.speed, speed: o.speed,
      ttl: o.ttl || o.range / o.speed, r: o.r || 0.4, team: o.team, owner: o.owner, onHit: o.onHit, pierce: o.pierce || 0, hit: new Set(), homing: o.homing || null, turn: o.turn || 0, onEnd: o.onEnd };
    this.projs.push(pr);
    this.emit(o.x, o.y, ['proj', pr.id, pr.kind, r2(pr.x), r2(pr.y), r2(pr.vx), r2(pr.vy), r2(pr.ttl), o.owner ? o.owner.id : 0, pr.homing ? pr.homing.id : 0]);
    return pr;
  }
  tickProjs() {
    const w = this.world;
    for (let i = this.projs.length - 1; i >= 0; i--) {
      const pr = this.projs[i];
      let end = false, hit = 0;
      if (pr.homing) {
        const h = pr.homing;
        if (h.dead || h.gone) pr.homing = null;
        else {
          const want = Math.atan2(h.y - pr.y, h.x - pr.x), cur = Math.atan2(pr.vy, pr.vx);
          const d = angDiff(want, cur), mx = pr.turn * DT;
          const na = cur + Math.max(-mx, Math.min(mx, d));
          pr.vx = Math.cos(na) * pr.speed; pr.vy = Math.sin(na) * pr.speed;
        }
      }
      const steps = Math.max(1, Math.ceil((pr.speed * DT) / 0.45));
      for (let s = 0; s < steps && !end; s++) {
        pr.x += (pr.vx * DT) / steps; pr.y += (pr.vy * DT) / steps;
        if (solidAt(w, pr.x, pr.y) >= 2) { end = true; break; }
        if (pr.team === 'p') {
          this.forMonsters(pr.x, pr.y, pr.r, (m) => {
            if (end || pr.hit.has(m.id) || m.phased) return;
            pr.hit.add(m.id); hit = 1;
            const stop = pr.onHit(m, pr);
            if (stop !== false) { if (pr.pierce > 0) pr.pierce--; else end = true; }
          });
        } else {
          for (const p of this.players.values()) {
            if (p.dead || p.safe || pr.hit.has(p.id)) continue;
            if (dist2(p.x, p.y, pr.x, pr.y) < (pr.r + 0.4) * (pr.r + 0.4)) { pr.hit.add(p.id); hit = 1; pr.onHit(p, pr); end = true; break; }
          }
        }
      }
      pr.ttl -= DT;
      if (pr.ttl <= 0) end = true;
      if (end) {
        if (pr.onEnd) pr.onEnd(pr, hit);
        this.emit(pr.x, pr.y, ['pend', pr.id, r2(pr.x), r2(pr.y), hit]);
        this.projs[i] = this.projs[this.projs.length - 1]; this.projs.pop();
      }
    }
  }

  // ----------------------------------------------------------------- ground zones
  // z: {kind, x, y, r, dur, tick, hostile, onTick(z), arm}
  addZone(z) {
    z.until = this.time + (z.arm || 0) + z.dur; z.next = this.time + (z.arm || 0) + (z.first ?? z.tick);
    this.zones.push(z);
    if (!z.silent) this.emit(z.x, z.y, ['aoe', z.kind, r2(z.x), r2(z.y), r2(z.r), z.arm || 0, z.dur, z.hostile ? 1 : 0]);
    return z;
  }
  tickZones() {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      if (this.time >= z.until || (z.owner && z.owner.gone)) { this.zones[i] = this.zones[this.zones.length - 1]; this.zones.pop(); continue; }
      if (this.time >= z.next) { z.next += z.tick; z.onTick(z); }
    }
  }

  // ----------------------------------------------------------------- tick
  tick() {
    this.time += DT; this.tickN++; this.wallTick = Date.now();
    const t = this.time;
    if (this.timers.length) {
      const due = [];
      for (let i = this.timers.length - 1; i >= 0; i--) if (this.timers[i].t <= t) { due.push(this.timers[i]); this.timers[i] = this.timers[this.timers.length - 1]; this.timers.pop(); }
      due.sort((a, b) => a.t - b.t);
      for (const d of due) { try { d.fn(); } catch (e) { console.error('timer', e); } }
    }
    for (const p of this.players.values()) { try { p.tick(); } catch (e) { console.error('player tick', e); } }
    tickMonsters(this);
    this.tickProjs();
    this.tickZones();
    if (this.tickN % 20 === 0) {
      for (const l of this.loot.values()) if (t > l.expire) this.loot.delete(l.id);
    }
    if (this.film && this.director) this.director.tick();
    for (const p of this.players.values()) { try { this.snapshot(p); } catch (e) { console.error('snapshot', e); } }
    if (this.players.size) this.lastActive = t;
  }

  entAdd(e) {
    if (e.k === 'm') return monsterAdd(e);
    if (e.k === 'l') { const o = { id: e.id, k: 'l', x: e.x, y: e.y }; if (e.g) o.g = e.g; if (e.fl) o.fl = 1; if (e.it) o.it = { name: e.it.name, rar: e.it.rar, slot: e.it.slot, base: e.it.base }; return o; }
    if (e.k === 'n') return { id: e.id, k: 'n', t: e.t, x: e.x, y: e.y, f: e.f };
    return { id: e.id, k: 'o', t: e.t, x: e.x, y: e.y, s: e.s };
  }

  snapshot(p) {
    const known = p.known, tn = this.tickN;
    const adds = [], upds = [], rems = [];
    const V2 = VIEW_R * VIEW_R;
    const see = (e, addFn) => {
      const k = known.get(e.id);
      if (k === undefined) { adds.push(addFn(e)); known.set(e.id, e.ver); }
      else if (k !== e.ver) { upds.push([e.id, r2(e.x), r2(e.y), r2(e.f || 0), Math.ceil(e.hp || 0), e.k === 'o' ? e.s : e.st || 0]); known.set(e.id, e.ver); }
      p.seen.set(e.id, tn);
    };
    for (const q of this.players.values()) {
      if (q === p || dist2(q.x, q.y, p.x, p.y) < V2) see(q, (e) => e.addMsg());
    }
    const x0 = Math.max(0, Math.floor((p.x - VIEW_R) / CELL)), x1 = Math.min(this.gw - 1, Math.floor((p.x + VIEW_R) / CELL));
    const y0 = Math.max(0, Math.floor((p.y - VIEW_R) / CELL)), y1 = Math.min(this.gh - 1, Math.floor((p.y + VIEW_R) / CELL));
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      const c = this.cells[cy * this.gw + cx];
      for (let i = 0; i < c.length; i++) { const m = c[i]; if (dist2(m.x, m.y, p.x, p.y) < V2) see(m, monsterAdd); }
    }
    for (const l of this.loot.values()) if ((l.own === 0 || l.own === p.id) && dist2(l.x, l.y, p.x, p.y) < V2) see(l, (e) => this.entAdd(e));
    for (const s of this.statics.values()) if (dist2(s.x, s.y, p.x, p.y) < V2) see(s, (e) => this.entAdd(e));
    if (tn % 4 === 0) {
      for (const [id, st] of p.seen) if (st !== tn) { p.seen.delete(id); known.delete(id); rems.push(id); }
    }
    const self = [r2(p.x), r2(p.y), Math.ceil(p.hp), Math.floor(p.mp), p.st, p.ack, Math.round((this.time - p.ackT) * 1000), r2(p.curSpeed), Math.max(0, Math.round((p.lockUntil - this.time) * 1000))];
    const evs = p.evq; p.evq = [];
    p.sendRaw(JSON.stringify(['snap', Math.round(this.time * 1000), self, adds, upds, rems, evs]));
  }
}
