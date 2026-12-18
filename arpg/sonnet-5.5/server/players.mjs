// A connected player: character state, input queue, movement, inventory & progression.
import { TICK_DT, PLAYER_RADIUS, MAX_LEVEL, INV_SIZE, STASH_SIZE, xpToNext, SLOTS, ZONE } from '../shared/consts.js';
import { moveCircle, nearestOpen } from '../shared/physics.js';
import { CLASSES, SKILLS, TALENTS, TALENT_LEVELS, talentById } from '../shared/game/classes.js';
import { BASES, genItem, visualOf, equipSlotsFor, newUid } from '../shared/game/items.js';
import { computeStats, unspentPoints, talentSlotsFor, EQUIP_SLOTS, potionHeal, potionRes } from '../shared/stats.js';
import { inTown } from '../shared/map.js';
import * as Skills from './skills.mjs';
import * as Combat from './combat.mjs';
import * as Social from './social.mjs';

export const F_DEAD = 1, F_STUN = 2, F_ROOT = 4, F_FORCED = 8, F_CHANNEL = 16, F_INVULN = 32, F_SLOW = 64, F_BARRIER = 128;

export function newCharacter(name, cls, tokenHash) {
  const C = CLASSES[cls];
  const rng = Math.random;
  const eq = {};
  for (const [slot, def] of Object.entries(C.start)) {
    if (!def) continue;
    const it = genItem(rng, 1, { rarity: 0, base: def[0] });
    eq[slot] = it;
  }
  return {
    v: 1, name, cls, th: tokenHash, level: 1, xp: 0, gold: 40, ranks: { [C.skills[0]]: 1 }, mods: {}, talents: [], bar: [...C.bar].map((s, i) => (i === 0 ? s : null)),
    inv: new Array(INV_SIZE).fill(null), eq, stash: new Array(STASH_SIZE).fill(null), pots: { hp: 4, mp: 3 }, wps: ['wp_town'],
    kills: 0, deaths: 0, bossKills: 0, created: Date.now(), seen: Date.now(), playSec: 0,
  };
}

export class Player {
  constructor(ws, ch, key, world) {
    this.ws = ws; this.ch = ch; this.key = key; this.world = world;
    this.joined = false; this.id = 0;
    this.type = 'p';
    this.x = 0; this.y = 0; this.f = Math.PI / 2; this.r = PLAYER_RADIUS;
    this.inq = []; this.credit = 3; this.ack = 0;
    this.known = new Set(); this.evq = [];
    this.cd = {}; this.castLock = 0;
    this.slowAmt = 0; this.slowUntil = 0; this.stunUntil = 0; this.rootUntil = 0; this.invulnUntil = 0;
    this.buffs = []; // {k:'dr'|'dmg'|'haste'|'regen'|'reflect', v, until}
    this.barrier = 0; this.barrierUntil = 0;
    this.dash = null; this.channel = null; this.recall = null; this.rv = null;
    this.lastCombat = -99; this.lastHurt = -99; this.dead = false; this.deadAt = 0;
    this.loot = new Map(); this.potCd = 0;
    this.dirty = new Set();
    this.msgTimes = []; this.chatTimes = [];
    this.partyId = 0; this.trade = null;
    this.marks = new Map();
    this.lastSave = 0; this.dt = 0;
    this.lastSeenPos = 0;
    this.immortalAt = -999; this.unyieldAt = -999;
    this.invites = new Map();
    this.sessionStart = Date.now();
    this.dmgBy = 0;
  }
  // ---------------- net ----------------
  sendRaw(s) { try { if (this.ws && this.ws.readyState === 1) { if (this.ws.bufferedAmount > 4e6) { this.needResync = true; return; } this.ws.send(s); } } catch {} }
  sendObj(o) { this.sendRaw(JSON.stringify(o)); }
  msg(text, c) { this.sendObj({ k: 'msg', t: text, c }); }
  err(code, text) { this.sendObj({ k: 'err', c: code, t: text }); }
  save(now) { if (this.world.persist) { if (now) this.world.store.saveNow(this.key, this.ch); else this.world.store.mark(this.key, this.ch); } }

  // ---------------- lifecycle ----------------
  enter(x, y) {
    const w = this.world, ch = this.ch;
    this.sanitizeChar();
    this.refreshStats();
    this.hp = this.S.maxHp; this.res = CLASSES[ch.cls].startRes ? Math.min(this.S.maxRes, CLASSES[ch.cls].startRes) : 0;
    const [nx, ny] = nearestOpen(w.map, w.map.solid, x, y, this.r);
    this.x = nx; this.y = ny;
    this.dead = false; this.joined = true;
    this.lastCombat = -99;
    w.stats.joins++;
  }
  sanitizeChar() {
    const ch = this.ch;
    ch.level = Math.max(1, Math.min(MAX_LEVEL, ch.level | 0));
    if (!Number.isFinite(ch.gold) || ch.gold < 0) ch.gold = 0; if (!Number.isFinite(ch.xp) || ch.xp < 0) ch.xp = 0;
    ch.inv = Array.isArray(ch.inv) ? ch.inv.slice(0, INV_SIZE) : []; while (ch.inv.length < INV_SIZE) ch.inv.push(null);
    ch.stash = Array.isArray(ch.stash) ? ch.stash.slice(0, STASH_SIZE) : []; while (ch.stash.length < STASH_SIZE) ch.stash.push(null);
    ch.eq ||= {}; ch.pots ||= { hp: 0, mp: 0 }; ch.wps ||= ['wp_town']; ch.talents ||= []; ch.mods ||= {};
    ch.bar = Array.isArray(ch.bar) ? ch.bar.slice(0, 6) : []; while (ch.bar.length < 6) ch.bar.push(null);
    if (!ch.ranks || !Object.keys(ch.ranks).length) ch.ranks = { [CLASSES[ch.cls].skills[0]]: 1 };
  }
  refreshStats() {
    const ch = this.ch;
    this.S = computeStats(ch);
    if (this.hp > this.S.maxHp) this.hp = this.S.maxHp;
    if (this.res > this.S.maxRes) this.res = this.S.maxRes;
    this.dirty.add('stats');
  }
  vis() {
    const e = this.ch.eq, v = {};
    for (const s of ['weapon', 'offhand', 'head', 'chest', 'hands', 'feet']) v[s] = visualOf(e[s]);
    return v;
  }
  desc() {
    return { id: this.id, k: 'p', n: this.ch.name, c: this.ch.cls, lv: this.ch.level, x: +this.x.toFixed(2), y: +this.y.toFixed(2), f: +this.f.toFixed(2), hp: Math.round(this.hp), mh: this.S.maxHp, eq: this.vis(), fl: this.flags(), pt: this.partyId, dead: this.dead ? 1 : 0, sl: (this.ch.bossKills || 0) > 0 ? 1 : 0 };
  }
  get tup() { return [this.id, +this.x.toFixed(2), +this.y.toFixed(2), +this.f.toFixed(2), Math.round(this.hp), this.flags()]; }
  flags() {
    const t = this.world.time;
    let f = 0;
    if (this.dead) f |= F_DEAD;
    if (this.stunUntil > t) f |= F_STUN;
    if (this.rootUntil > t) f |= F_ROOT;
    if (this.dash) f |= F_FORCED;
    if (this.channel) f |= F_CHANNEL;
    if (this.invulnUntil > t) f |= F_INVULN;
    if (this.slowUntil > t) f |= F_SLOW;
    if (this.barrier > 0) f |= F_BARRIER;
    return f;
  }
  speed() {
    const t = this.world.time;
    let s = this.S.moveSpeed;
    if (this.slowUntil > t) s *= 1 - this.slowAmt;
    for (const b of this.buffs) if (b.k === 'haste' && b.until > t) s *= 1 + b.v;
    if (this.channel) s *= this.channel.moveMul;
    return s;
  }
  meTuple() {
    return [+this.x.toFixed(2), +this.y.toFixed(2), Math.round(this.hp), this.S.maxHp, Math.round(this.res), this.S.maxRes, +this.speed().toFixed(2), this.flags(), Math.round(this.barrier)];
  }
  // ---------------- per tick ----------------
  update(t) {
    const w = this.world;
    this.inTown = inTown(this.x, this.y);
    // movement inputs
    this.credit = Math.min(3, this.credit + 1);
    let moved = false;
    // de-jitter buffer: while a movement stream is active keep one input in reserve for a tick, so that other players
    // see an even 1 step per tick instead of 0,2,1,... when client and server timers drift against each other
    while (this.inq.length && this.credit >= 1) {
      if (this.inq.length === 1 && this.streaming && !this.held) { this.held = true; break; }
      this.held = false;
      const inp = this.inq.shift(); this.credit -= 1; this.ack = inp.q;
      this.streaming = Math.hypot(inp.x, inp.y) > 0.01;
      if (this.canMove()) moved = this.applyInput(inp) || moved;
    }
    this.dash && Skills.updateDash(w, this, t);
    Skills.updatePlayer(w, this, t);
    this.buffs = this.buffs.filter((b) => b.until > t);
    if (this.barrier > 0 && t > this.barrierUntil) this.barrier = 0;
    // regen
    const C = CLASSES[this.ch.cls];
    if (!this.dead) {
      const oc = t - this.lastCombat > 4;
      if (this.hp < this.S.maxHp) { this.hp = Math.min(this.S.maxHp, this.hp + (this.inTown ? this.S.maxHp * 0.1 : this.S.hpRegenTotal * (oc ? 1.6 : 0.6)) * TICK_DT); }
      for (const b of this.buffs) if (b.k === 'regen' && this.hp < this.S.maxHp) this.hp = Math.min(this.S.maxHp, this.hp + this.S.maxHp * b.v * TICK_DT);
      if (C.resRegen) this.res = Math.min(this.S.maxRes, this.res + this.S.resRegen * (oc ? 1.8 : 1) * TICK_DT);
      if (C.resDecay && oc) this.res = Math.max(C.resFloor || 0, this.res - C.resDecay * TICK_DT);
      if (this.recall && t >= this.recall.at) { this.recall = null; this.teleport(w.map.spawn.x + (Math.random() - 0.5) * 3, w.map.spawn.y + (Math.random() - 0.5) * 2); w.emit('port', this.x, this.y, this.id); this.msg('You return to Candlewick.', 'sys'); }
      if (this.rv) Social.updateRevive(w, this, t);
      // waypoint touch + gold pickup (cheap checks at 4Hz)
      if ((w.tick & 4) === 0) this.touchStuff(t);
    }
    // loot expiry
    if (this.loot.size && (w.tick % 20) === 0) for (const [id, d] of this.loot) if (d.exp < t) { this.loot.delete(id); this.sendObj({ k: 'dg', id }); }
    // movement dirty tracking
    if (moved || this.dirtyForce || this.lx !== this.x || this.ly !== this.y || this.lhp !== Math.round(this.hp) || this.lfl !== this.flags() || this.lf !== this.f) {
      this.dt = w.tick; this.lx = this.x; this.ly = this.y; this.lhp = Math.round(this.hp); this.lfl = this.flags(); this.lf = this.f; this.dirtyForce = false;
    }
    // flush char dirties
    if (this.dirty.size) this.flushDirty();
    if (t - this.lastSave > 30) { this.lastSave = t; this.ch.seen = Date.now(); this.save(false); }
  }
  canMove() {
    const t = this.world.time;
    return !this.dead && !this.dash && this.stunUntil <= t && this.rootUntil <= t;
  }
  applyInput(inp) {
    let dx = +inp.x || 0, dy = +inp.y || 0;
    const len = Math.hypot(dx, dy);
    if (len < 0.01) return false;
    if (len > 1) { dx /= len; dy /= len; }
    const sp = this.speed() * TICK_DT * Math.min(1, len);
    const w = this.world;
    const o = moveCircle(w.map, w.map.solid, this.x, this.y, dx * sp, dy * sp, this.r);
    this.x = o[0]; this.y = o[1];
    if (!this.faceLock || this.faceLock < w.time) this.f = Math.atan2(dy, dx);
    return true;
  }
  teleport(x, y) {
    const w = this.world;
    const [nx, ny] = nearestOpen(w.map, w.map.solid, x, y, this.r);
    this.x = nx; this.y = ny; this.dash = null; this.inq.length = 0; this.dirtyForce = true;
    this.evq.push(['tp', this.x, this.y]);
  }
  touchStuff(t) {
    const w = this.world;
    for (const wp of w.map.waypoints) {
      if (Math.abs(wp.x - this.x) < 3.5 && Math.abs(wp.y - this.y) < 3.5 && !this.ch.wps.includes(wp.id)) {
        this.ch.wps.push(wp.id); this.dirty.add('wps'); this.msg(`Waypoint discovered: ${wp.name}`, 'good'); this.evq.push(['wpu', wp.id]); this.save(false);
      }
    }
    // auto-pickup gold and potions
    for (const [id, d] of this.loot) {
      if (d.item) continue;
      const dx = d.x - this.x, dy = d.y - this.y;
      if (dx * dx + dy * dy < 9) { this.pickup(id); }
    }
  }
  // ---------------- progression ----------------
  gainXp(n, srcLvl) {
    const ch = this.ch;
    if (ch.level >= MAX_LEVEL) return;
    n = Math.max(1, Math.round(n * (1 + this.S.xpP / 100)));
    ch.xp += n;
    let leveled = false;
    while (ch.level < MAX_LEVEL && ch.xp >= xpToNext(ch.level)) {
      ch.xp -= xpToNext(ch.level); ch.level++; leveled = true;
    }
    if (ch.level >= MAX_LEVEL) ch.xp = 0;
    this.dirty.add('xp');
    if (leveled) {
      this.refreshStats();
      this.hp = this.S.maxHp; this.res = Math.max(this.res, Math.min(this.S.maxRes, this.S.maxRes * 0.5));
      this.world.emit('lvl', this.x, this.y, this.id, ch.level);
      this.msg(`You reached level ${ch.level}!`, 'good');
      if (this.world.persist) this.world.store.updateTop(ch);
      this.dirty.add('skills'); this.dirtyForce = true; this.save(false);
      this.world.broadcastUpd?.(this);
      this.updDesc();
    }
    this.evq.push(['xp', n]);
  }
  updDesc() { // tell everyone who sees me that my descriptor changed
    const w = this.world;
    w.playersNear(this.x, this.y, 60).forEach((o) => { if (o !== this) o.known?.delete(this.id); });
  }
  addGold(n) { this.ch.gold += Math.round(n); if (!Number.isFinite(this.ch.gold) || this.ch.gold < 0) this.ch.gold = 0; this.dirty.add('gold'); }
  // ---------------- inventory ----------------
  freeSlot() { return this.ch.inv.indexOf(null); }
  giveItem(it) { const i = this.freeSlot(); if (i < 0) return false; this.ch.inv[i] = it; this.dirty.add('inv'); return true; }
  canEquip(it) {
    const B = BASES[it.b]; if (!B) return false;
    if (B.cls && B.cls !== this.ch.cls) return false;
    if (it.rq > this.ch.level) return false;
    return true;
  }
  equip(i, slotHint) {
    const ch = this.ch, it = ch.inv[i];
    if (!it) return false;
    if (!this.canEquip(it)) { this.err('equip', it.rq > ch.level ? `Requires level ${it.rq}` : 'Your class cannot use that'); return false; }
    const B = BASES[it.b];
    let slots = equipSlotsFor(it);
    let slot = slots[0];
    if (slots.length > 1) slot = slotHint && slots.includes(slotHint) ? slotHint : (!ch.eq[slots[0]] ? slots[0] : !ch.eq[slots[1]] ? slots[1] : slots[0]);
    // two-handed weapons clear the offhand; offhand with 2H weapon is refused
    const wp = ch.eq.weapon && BASES[ch.eq.weapon.b];
    if (slot === 'offhand' && wp && wp.hands === 2 && ch.eq.weapon.b !== 'bow' && ch.eq.weapon.b !== 'longbow' && ch.eq.weapon.b !== 'crossbow' && ch.eq.weapon.b !== 'staff') { this.err('equip', 'Two-handed weapon equipped'); return false; }
    if (slot === 'weapon' && B.hands === 2 && ch.eq.offhand && !['quiver', 'orb', 'tome'].includes(ch.eq.offhand.b)) {
      const fs = ch.inv.indexOf(null);              // a free pack slot other than the one holding the new weapon
      if (fs < 0) { this.err('equip', 'Inventory full — no room for your offhand'); return false; }
      ch.inv[fs] = ch.eq.offhand; ch.eq.offhand = null;
    }
    const old = ch.eq[slot] || null;
    ch.eq[slot] = it; ch.inv[i] = old;
    this.dirty.add('inv'); this.dirty.add('eq');
    this.refreshStats(); this.updDesc(); this.dirtyForce = true; this.save(false);
    return true;
  }
  unequip(slot) {
    const ch = this.ch; const it = ch.eq[slot];
    if (!it) return false;
    const i = this.freeSlot(); if (i < 0) { this.err('inv', 'Inventory full'); return false; }
    ch.inv[i] = it; ch.eq[slot] = null;
    this.dirty.add('inv'); this.dirty.add('eq');
    this.refreshStats(); this.updDesc(); this.save(false);
    return true;
  }
  usePotion(kind) {
    const w = this.world, t = w.time;
    if (this.dead || this.potCd > t) return;
    if (!['hp', 'mp'].includes(kind)) return;
    if (this.ch.pots[kind] <= 0) { this.err('pot', 'No potions left'); return; }
    if (kind === 'hp' && this.hp >= this.S.maxHp - 1) return;
    if (kind === 'mp' && this.res >= this.S.maxRes - 1) return;
    this.ch.pots[kind]--; this.potCd = t + 2.5; this.dirty.add('pots');
    if (kind === 'hp') { const h = potionHeal(this.S); Combat.healPlayer(w, this, h); if (this.S.pw.hushbarrier) Combat.addBarrier(this, h * 0.5, 8); w.emit('pot', this.x, this.y, this.id, 0); }
    else { const r = potionRes(this.S); this.res = Math.min(this.S.maxRes, this.res + r); w.emit('pot', this.x, this.y, this.id, 1); }
  }
  // choose skill/talent/etc.
  learnSkill(id) {
    const ch = this.ch, def = Object.hasOwn(SKILLS, id) ? SKILLS[id] : null;
    if (!def || def.cls !== ch.cls) return;
    if (def.unlock > ch.level) { this.err('skill', `Unlocks at level ${def.unlock}`); return; }
    const cur = ch.ranks[id] || 0;
    if (cur >= 5) return;
    if (unspentPoints(ch) <= 0) { this.err('skill', 'No skill points'); return; }
    ch.ranks[id] = cur + 1;
    // first time learning: put on the bar in a free slot
    if (cur === 0 && !ch.bar.includes(id)) { const fi = ch.bar.indexOf(null); if (fi >= 0) ch.bar[fi] = id; }
    this.dirty.add('skills'); this.refreshStats(); this.save(false);
    this.world.emit('sk', this.x, this.y, this.id);
  }
  setMod(id, modId) {
    const def = Object.hasOwn(SKILLS, id) ? SKILLS[id] : null, ch = this.ch;
    if (!def || def.cls !== ch.cls || (ch.ranks[id] || 0) < 3) return;
    if (modId !== null && !def.mods.find((m) => m.id === modId)) return;
    ch.mods[id] = modId; this.dirty.add('skills'); this.save(false);
  }
  setTalent(id) {
    const ch = this.ch;
    const tiers = TALENTS[ch.cls];
    for (let ti = 0; ti < tiers.length; ti++) {
      const opt = tiers[ti].find((t) => t.id === id); if (!opt) continue;
      if (ch.level < TALENT_LEVELS[ti]) { this.err('talent', `Requires level ${TALENT_LEVELS[ti]}`); return; }
      // remove other choice in this tier
      ch.talents = ch.talents.filter((t) => !tiers[ti].some((o) => o.id === t));
      ch.talents.push(id);
      this.dirty.add('skills'); this.refreshStats(); this.save(false);
      return;
    }
  }
  setBar(i, id) {
    const ch = this.ch;
    if (!(i >= 0 && i < 6)) return;
    if (id !== null && !(Object.hasOwn(ch.ranks, id) && ch.ranks[id] > 0)) return;
    if (id) for (let k = 0; k < 6; k++) if (ch.bar[k] === id) ch.bar[k] = ch.bar[i];
    ch.bar[i] = id; this.dirty.add('skills'); this.save(false);
  }
  respec() {
    const ch = this.ch, cost = ch.level * 40;
    if (inTown(this.x, this.y) === false) { this.err('respec', 'Visit the shrine in town'); return; }
    if (ch.gold < cost) { this.err('respec', `Costs ${cost} gold`); return; }
    ch.gold -= cost; ch.ranks = { [CLASSES[ch.cls].skills[0]]: 1 }; ch.mods = {}; ch.talents = [];
    ch.bar = [...CLASSES[ch.cls].bar].map((s, i) => (i === 0 ? s : null));
    this.dirty.add('skills'); this.dirty.add('gold'); this.refreshStats(); this.save(false);
    this.msg('Your path is unwritten. Choose again.', 'sys');
  }
  // ---------------- loot ----------------
  addDrop(d) { // d: {item|gold|pot, x, y}
    const w = this.world;
    if (this.loot.size > 80) { const first = this.loot.keys().next().value; this.loot.delete(first); this.sendObj({ k: 'dg', id: first }); }
    d.id = w.newId(); d.exp = w.time + 120;
    this.loot.set(d.id, d);
    if (d.item && d.item.r === 3 && w.persist) w.broadcast({ k: 'chat', ch: 'announce', from: this.ch.name, fid: this.id, text: `${this.ch.name} found [[${d.item.u}]]!`, cls: this.ch.cls, links: { [d.item.u]: d.item } });
    this.sendObj({ k: 'dr', id: d.id, x: +d.x.toFixed(2), y: +d.y.toFixed(2), it: d.item || undefined, g: d.gold || undefined, p: d.pot || undefined, from: d.from });
  }
  pickup(id) {
    const d = this.loot.get(id); if (!d || this.dead) return false;
    const dx = d.x - this.x, dy = d.y - this.y;
    if (dx * dx + dy * dy > 6.5 * 6.5) return false;
    if (d.item) {
      if (!this.giveItem(d.item)) { this.err('inv', 'Inventory full'); return false; }
      this.world.stats.loot++;
      this.sendObj({ k: 'pk', id, r: d.item.r });
    } else if (d.gold) { this.addGold(d.gold); this.sendObj({ k: 'pk', id, g: d.gold }); }
    else if (d.pot) { this.ch.pots[d.pot] = Math.min(25, this.ch.pots[d.pot] + 1); this.dirty.add('pots'); this.sendObj({ k: 'pk', id, p: d.pot }); }
    this.loot.delete(id);
    return true;
  }
  // ---------------- char sync ----------------
  fullChar() {
    const ch = this.ch;
    return { name: ch.name, cls: ch.cls, level: ch.level, xp: ch.xp, gold: ch.gold, ranks: ch.ranks, mods: ch.mods, talents: ch.talents, bar: ch.bar, inv: ch.inv, eq: ch.eq, stash: ch.stash, pots: ch.pots, wps: ch.wps, kills: ch.kills, deaths: ch.deaths, bossKills: ch.bossKills };
  }
  flushDirty() {
    const ch = this.ch, d = this.dirty, o = { k: 'ch' };
    if (d.has('inv')) o.inv = ch.inv;
    if (d.has('eq')) o.eq = ch.eq;
    if (d.has('stash')) o.stash = ch.stash;
    if (d.has('gold')) o.gold = ch.gold;
    if (d.has('pots')) o.pots = ch.pots;
    if (d.has('xp') || d.has('skills')) { o.level = ch.level; o.xp = ch.xp; }
    if (d.has('skills')) { o.ranks = ch.ranks; o.mods = ch.mods; o.talents = ch.talents; o.bar = ch.bar; }
    if (d.has('wps')) o.wps = ch.wps;
    this.save(false);
    d.clear();
    this.sendObj(o);
  }
}
