// Player: authoritative character state, input handlers, skills.
import {
  CLASSES, SKILLS, SLOTS, ATTRS, ST, HF, DT, PLAYER_R, BASE_MOVE, INV_SIZE, MAX_LEVEL, MAX_RANK, MAX_FLASKS, PICKUP_R, INTERACT_R,
  ATTR_PER_LEVEL, TALENT_LEVELS, QUESTS, NPCS, FLASK_PRICE, FLASK_CD, FLASK_HEAL, FLASK_DUR, RECALL_TIME, REVIVE_TIME, GAMBLE_SLOTS,
  xpToNext, gamblePrice, skillLock, skillCast,
} from '../shared/defs.js';
import { followPath, dashStep, blinkDest, dist, angDiff, clamp, solidAt, nearestOpen } from '../shared/util.js';
import { lookOf } from '../shared/items.js';
import { genItem, reforge, starterGear } from './items.js';
import * as social from './social.js';

const r2 = (v) => Math.round(v * 100) / 100;
const fin = (v) => typeof v === 'number' && Number.isFinite(v);
const isInt = (v) => Number.isInteger(v);

export function newCharData(name, cls) {
  const c = CLASSES[cls];
  const skills = {};
  for (const id of c.skills) if (SKILLS[id].lvl <= 1) skills[id] = 1;
  return {
    name, cls, level: 1, xp: 0, gold: 25, flasks: 3, alloc: { str: 0, dex: 0, vit: 0, wil: 0 }, attrPts: 0, skillPts: 0,
    skills, talents: [-1, -1, -1], wps: ['town'], quest: { i: 0, n: 0 }, inv: new Array(INV_SIZE).fill(null), equip: starterGear(cls),
    created: Date.now(), kills: 0, deaths: 0,
  };
}

export class Player {
  constructor(realm, conn, data) {
    this.realm = realm; this.conn = conn; this.k = 'p';
    this.id = realm.id(); this.ver = 1; this.r = PLAYER_R;
    Object.assign(this, {
      name: data.name, cls: data.cls, level: data.level, xp: data.xp, gold: data.gold, flasks: data.flasks, alloc: data.alloc,
      attrPts: data.attrPts, skillPts: data.skillPts, skills: data.skills, talents: data.talents, wps: data.wps, quest: data.quest,
      inv: data.inv, equip: data.equip, created: data.created, kills: data.kills || 0, deaths: data.deaths || 0, tokenHash: data.tokenHash,
    });
    const sp = realm.world.pois.spawn;
    this.x = sp.x + (Math.random() - 0.5) * 5; this.y = sp.y + (Math.random() - 0.5) * 4; this.f = -Math.PI / 2;
    this.path = null; this.pi = 0; this.pending = null; this.dash = null;
    this.lockUntil = 0; this.stunUntil = 0; this.slowUntil = 0; this.rootUntil = 0; this.evadeUntil = 0; this.rallyUntil = 0; this.rallyDr = 0;
    this.critNext = 0; this.hasteUntil = 0; this.glUntil = 0; this.phoenixAt = 0; this.lastHurt = -99; this.combatAt = -99;
    this.cds = {}; this.whirl = null; this.flaskHeal = null; this.recallAt = 0; this.reviving = null;
    this.dead = false; this.gone = false; this.safe = true; this.st = 0; this.ack = 0; this.ackT = 0; this.curSpeed = BASE_MOVE;
    this.known = new Map(); this.seen = new Map(); this.evq = [];
    this.partyId = 0; this.trade = null; this.invitesFrom = new Map(); this.tradeReqFrom = new Map();
    this.charDirty = true; this.invDirty = true; this.gxDirty = false; this.dirty = false;
    this.chatTimes = []; this.lastSig = ''; this.trailNext = 0; this.zone = 0; this.lastWarn = 0;
    this.tal = {}; this.stats = null;
    this.recalc();
    this.hp = this.stats.hp; this.mp = this.stats.mp;
  }

  send(msg) { this.conn.send(JSON.stringify(msg)); }
  sendRaw(s) { this.conn.send(s); }
  warn(text) { if (this.realm.time - this.lastWarn > 0.4) { this.lastWarn = this.realm.time; this.send(['sys', text, 'warn']); } }

  addMsg() {
    return { id: this.id, k: 'p', n: this.name, c: this.cls, l: this.level, x: r2(this.x), y: r2(this.y), f: r2(this.f), hp: Math.ceil(this.hp), mhp: this.stats.hp, st: this.st, pid: this.partyId, look: lookOf(this.equip) };
  }

  saveData() {
    return { name: this.name, cls: this.cls, level: this.level, xp: this.xp, gold: this.gold, flasks: this.flasks, alloc: this.alloc, attrPts: this.attrPts, skillPts: this.skillPts,
      skills: this.skills, talents: this.talents, wps: this.wps, quest: this.quest, inv: this.inv, equip: this.equip, created: this.created, kills: this.kills, deaths: this.deaths, tokenHash: this.tokenHash, saved: Date.now() };
  }

  // ------------------------------------------------------------------ stats
  recalc() {
    const c = CLASSES[this.cls], L = this.level;
    const mods = {}, u = {}, skillBonus = {};
    let arm = 0, wdmg = [2, 4], wspd = 1.2;
    for (const slot of SLOTS) {
      const it = this.equip[slot]; if (!it) continue;
      if (it.arm) arm += it.arm;
      if (it.dmg) { wdmg = it.dmg; wspd = it.spd; }
      if (it.u) u[it.u] = 1;
      for (const m of it.mods) { if (m[0] === 'skill') skillBonus[m[2]] = (skillBonus[m[2]] || 0) + m[1]; else mods[m[0]] = (mods[m[0]] || 0) + m[1]; }
    }
    const A = {};
    for (const k of ATTRS) A[k] = c.attrs[k] + this.alloc[k] + (mods[k] || 0);
    const tal = {};
    this.talents.forEach((ch, tier) => { if (ch === 0 || ch === 1) tal[c.talents[tier][ch]] = 1; });
    let hp = c.hp + c.hpLvl * (L - 1) + A.vit * 6 + (mods.hp || 0); if (tal.ironhide) hp *= 1.1;
    let mp = c.mp + c.mpLvl * (L - 1) + A.wil * 2 + (mods.mp || 0); if (tal.warmblood) mp *= 1.2;
    const flat = mods.flatDmg || 0;
    let armor = arm + (mods.armor || 0) + A.str; if (tal.ironhide) armor *= 1.25;
    const ranks = {};
    for (const id of c.skills) { const b = this.skills[id] || 0; ranks[id] = b > 0 ? Math.min(MAX_RANK + 4, b + (skillBonus[id] || 0) + (u.deadsuncrown ? 1 : 0)) : 0; }
    this.tal = tal;
    this.stats = {
      hp: Math.round(hp), mp: Math.round(mp),
      dmg: [wdmg[0] + flat, wdmg[1] + flat],
      dmgMul: 1 + A[c.primary] * 0.01 + (mods.dmgPct || 0) / 100,
      aps: r2(wspd * (1 + (mods.aspd || 0) / 100)),
      crit: Math.min(75, r2(5 + A.dex * 0.15 + (mods.crit || 0) + (tal.bloodletter ? 8 : 0) + (tal.deadeye ? 12 : 0))),
      critDmg: 150 + (mods.critDmg || 0) + (tal.deadeye ? 35 : 0),
      armor: Math.round(armor), dr: Math.round((armor / (armor + 60 + 14 * L)) * 100),
      dodge: Math.min(60, r2(A.dex * 0.2 + (mods.dodge || 0) + (tal.fleetfoot ? 10 : 0))),
      block: Math.min(50, mods.block || 0),
      move: r2(BASE_MOVE * Math.min(1.5, 1 + (mods.move || 0) / 100 + (tal.fleetfoot ? 0.12 : 0))),
      regen: r2(0.6 + L * 0.12 + (mods.regen || 0)),
      mpRegen: r2(c.mpRegen * (1 + (mods.mpRegen || 0) / 100 + (tal.warmblood ? 0.4 : 0)) + A.wil * 0.03),
      cdr: Math.min(50, mods.cdr || 0), mf: mods.mf || 0, gf: mods.gf || 0, aoe: mods.aoe || 0, loh: mods.loh || 0, thorns: mods.thorns || 0, mpk: mods.mpk || 0,
      ranks, u, attrs: A,
    };
    if (this.hp > this.stats.hp) this.hp = this.stats.hp;
    if (this.mp > this.stats.mp) this.mp = this.stats.mp;
    this.charDirty = true; this.ver++;
  }

  charMsg() {
    const c = CLASSES[this.cls];
    const attrs = {}; for (const k of ATTRS) attrs[k] = c.attrs[k] + this.alloc[k];
    const s = this.stats;
    return { name: this.name, cls: this.cls, level: this.level, xp: this.xp, xpNext: xpToNext(this.level), gold: this.gold, flasks: this.flasks, attrs, attrPts: this.attrPts, skillPts: this.skillPts,
      skills: this.skills, talents: this.talents, wps: this.wps, quest: this.quest && this.quest.i < QUESTS.length ? this.quest : null,
      stats: { hp: s.hp, mp: s.mp, dmg: [Math.round(s.dmg[0] * s.dmgMul), Math.round(s.dmg[1] * s.dmgMul)], aps: s.aps, crit: s.crit, critDmg: s.critDmg, armor: s.armor, dr: s.dr, dodge: s.dodge, block: s.block,
        move: s.move, regen: s.regen, mpRegen: s.mpRegen, cdr: s.cdr, mf: s.mf, gf: s.gf, aoe: s.aoe, loh: s.loh, thorns: s.thorns, ranks: s.ranks, attrs: s.attrs } };
  }

  heal(n, quiet) {
    if (this.dead || n <= 0) return;
    const before = this.hp; this.hp = Math.min(this.stats.hp, this.hp + n);
    if (!quiet && this.hp - before >= 1) this.realm.emit(this.x, this.y, ['hit', this.id, Math.round(this.hp - before), HF.HEAL, 0]);
  }
  gainMp(n) { this.mp = Math.min(this.stats.mp, this.mp + n); }

  addXp(n) {
    if (this.level >= MAX_LEVEL) return;
    this.xp += n; this.gxDirty = true; this.dirty = true;
    while (this.level < MAX_LEVEL && this.xp >= xpToNext(this.level)) {
      this.xp -= xpToNext(this.level); this.level++;
      this.attrPts += ATTR_PER_LEVEL; this.skillPts += 1;
      for (const id of CLASSES[this.cls].skills) if (SKILLS[id].lvl <= this.level && !this.skills[id]) { this.skills[id] = 1; this.send(['sys', `New skill: ${SKILLS[id].name}`, 'quest']); }
      this.recalc();
      this.hp = this.stats.hp; this.mp = this.stats.mp;
      this.realm.emit(this.x, this.y, ['lvl', this.id, this.level]);
      if (TALENT_LEVELS.includes(this.level)) this.send(['sys', 'A talent choice is open (K).', 'quest']);
    }
  }
  addGold(n) { this.gold = Math.min(2e9, this.gold + Math.max(0, Math.round(n))); this.gxDirty = true; this.dirty = true; }

  // ------------------------------------------------------------------ quests
  questDef() { return this.quest && QUESTS[this.quest.i]; }
  questKill(m) {
    const q = this.questDef(); if (!q) return;
    if (q.type === 'kill' && (q.target === 'any' || q.target === m.type)) this.questProgress(1);
    else if (q.type === 'elite' && m.el === 2) this.questProgress(1);
    else if (q.type === 'boss' && m.def.boss) this.questProgress(1);
  }
  questProgress(n) {
    const q = this.questDef(); if (!q) return;
    this.quest.n += n; this.charDirty = true; this.dirty = true;
    if (this.quest.n >= (q.n || 1)) this.questComplete();
  }
  questComplete() {
    const q = this.questDef(); if (!q) return;
    this.send(['sys', `Quest complete: ${q.title}`, 'quest']);
    this.addGold(q.gold);
    if (q.item) { const it = genItem(Math.max(this.level, 1) + 1, q.item, { cls: this.cls, slot: q.item === 3 ? undefined : Math.random() < 0.5 ? 'weapon' : undefined }); if (this.addItem(it) < 0) this.realm.dropLoot(this.x, this.y, { it }, this.id); else this.send(['sys', `Reward: ${it.name}`, 'loot']); }
    this.quest = { i: this.quest.i + 1, n: 0 };
    this.addXp(q.xp);
    this.charDirty = true;
    const nq = this.questDef();
    if (nq) { this.send(['sys', `New quest: ${nq.title}`, 'quest']); if (nq.type === 'reach' && this.wps.includes(nq.target)) this.questComplete(); }
    else this.send(['sys', 'The Hearth burns a little higher. You have done all that was asked.', 'quest']);
  }

  // ------------------------------------------------------------------ inventory
  addItem(it) {
    const i = this.inv.indexOf(null); if (i < 0) return -1;
    this.inv[i] = it; this.invDirty = true; this.dirty = true; return i;
  }
  touchInv() { this.invDirty = true; this.dirty = true; if (this.trade) social.cancelTrade(this.realm, this, 'Trade cancelled: inventory changed.'); }
  relook() { this.realm.emit(this.x, this.y, ['look', this.id, lookOf(this.equip)]); }

  // ------------------------------------------------------------------ life and death
  die(src) {
    if (this.dead) return;
    this.dead = true; this.hp = 0; this.path = null; this.pending = null; this.dash = null; this.whirl = null; this.recallAt = 0; this.reviving = null; this.flaskHeal = null;
    this.deaths++; this.diedAt = this.realm.time; this.ver++;
    this.realm.emit(this.x, this.y, ['die', this.id, src ? src.id : 0]);
    this.send(['sys', src && src.def ? `You were slain by ${src.name || src.def.name}.` : 'You have fallen.', 'warn']);
    if (this.trade) social.cancelTrade(this.realm, this, 'Trade cancelled.');
  }
  revived(frac = 0.4) {
    if (!this.dead) return;
    this.dead = false; this.hp = Math.round(this.stats.hp * frac); this.mp = Math.max(this.mp, this.stats.mp * 0.3); this.evadeUntil = this.realm.time + 2; this.ver++;
    this.realm.emit(this.x, this.y, ['rez', this.id]);
  }
  respawn() {
    if (!this.dead) return;
    const sp = this.realm.world.pois.spawn, ox = this.x, oy = this.y;
    this.x = sp.x + (Math.random() - 0.5) * 4; this.y = sp.y + (Math.random() - 0.5) * 3;
    this.dead = false; this.hp = this.stats.hp; this.mp = this.stats.mp; this.ver++;
    this.stunUntil = this.slowUntil = this.rootUntil = 0;
    this.teleported(ox, oy);
    this.realm.emit(this.x, this.y, ['rez', this.id]);
  }
  teleported(ox, oy) {
    this.path = null; this.pending = null; this.dash = null; this.ver++;
    const ev = ['tp', this.id, r2(ox), r2(oy), r2(this.x), r2(this.y)];
    this.realm.emit(ox, oy, ev);
    if (dist(ox, oy, this.x, this.y) > 30) this.realm.emit(this.x, this.y, ev);
    if (!this.evq.includes(ev)) this.evq.push(ev);
  }
  teleportTo(x, y) {
    const o = nearestOpen(this.realm.world, x, y, PLAYER_R, 6) || [x, y];
    const ox = this.x, oy = this.y; this.x = o[0]; this.y = o[1];
    this.teleported(ox, oy);
  }

  // ------------------------------------------------------------------ per tick
  tick() {
    const R = this.realm, t = R.time, w = R.world, s = this.stats;
    this.safe = w.inTown(this.x, this.y);
    const ox = this.x, oy = this.y;
    if (!this.dead) {
      let reg = s.regen * (t - this.lastHurt > 5 ? 3 : 1);
      if (this.rallyUntil > t) reg += s.hp * 0.02;
      if (this.safe) reg += s.hp * 0.1;
      if (this.flaskHeal) { if (t < this.flaskHeal.until) reg += this.flaskHeal.rate; else this.flaskHeal = null; }
      if (this.hp < s.hp) this.hp = Math.min(s.hp, this.hp + reg * DT);
      if (this.mp < s.mp) this.mp = Math.min(s.mp, this.mp + s.mpRegen * (this.safe ? 4 : 1) * DT);

      let speed = s.move;
      if (this.slowUntil > t) speed *= 0.6;
      if (this.hasteUntil > t) speed *= 1.3;
      if (this.whirl) speed *= SKILLS.whirl.moveMul;
      this.curSpeed = speed;
      const stunned = this.stunUntil > t;
      if (stunned) { /* held */ }
      else if (this.dash) {
        const going = dashStep(w, this, DT, PLAYER_R);
        if (this.dashHit) {
          R.forMonsters(this.x, this.y, this.dashHit.width, (m) => {
            if (this.dashHit.set.has(m.id)) return; this.dashHit.set.add(m.id);
            R.playerAttack(this, m, this.dashHit.mult, { stun: this.dashHit.stun, knock: this.dashHit.knock });
          });
        }
        if (!going) this.dashHit = null;
      } else if (this.lockUntil <= t) {
        if (this.pending) { this.path = this.pending; this.pi = 0; this.pending = null; }
        if (this.path && this.rootUntil <= t) followPath(w, this, speed, DT, PLAYER_R);
      }
      const mdx = this.x - ox, mdy = this.y - oy;
      if (mdx * mdx + mdy * mdy > 1e-5 && this.lockUntil <= t) this.f = Math.atan2(mdy, mdx);

      if (this.whirl) {
        const wh = this.whirl;
        if (t >= wh.until) this.whirl = null;
        else if (t >= wh.next) {
          wh.next += SKILLS.whirl.tick;
          R.emit(this.x, this.y, ['aoe', 'whirl', r2(this.x), r2(this.y), r2(wh.r), 0, 0.3, 0]);
          R.forMonsters(this.x, this.y, wh.r, (m) => R.playerAttack(this, m, wh.mult, { gain: 1 }));
        }
      }
      if (s.u.gloamstriders && t >= this.trailNext && (mdx || mdy) && !this.safe) {
        this.trailNext = t + 0.35;
        const me = this;
        R.addZone({ kind: 'molten', x: this.x, y: this.y, r: 1.3, dur: 2.5, tick: 0.5, hostile: false, owner: this, onTick(z) { R.forMonsters(z.x, z.y, z.r, (m) => R.playerAttack(me, m, 0.3, { dot: true })); } });
      }
      if (this.recallAt && t >= this.recallAt) {
        this.recallAt = 0;
        const sp = w.pois.waypoints[0];
        this.teleportTo(sp.x + (Math.random() - 0.5) * 3, sp.y + 2 + Math.random() * 2);
      }
      if (this.reviving) {
        const q = R.players.get(this.reviving.id);
        if (!q || !q.dead || dist(q.x, q.y, this.x, this.y) > 3.6 || this.path) this.reviving = null;
        else if (t >= this.reviving.until) { q.revived(0.4); this.reviving = null; this.send(['sys', `You raised ${q.name}.`, 'party']); }
      }
      if (R.tickN % 8 === this.id % 8) {
        for (const wp of w.pois.waypoints) if (!this.wps.includes(wp.id) && dist(wp.x, wp.y, this.x, this.y) < 5) {
          this.wps.push(wp.id); this.charDirty = true; this.dirty = true;
          R.emit(wp.x, wp.y, ['way', wp.id, this.id]);
          this.send(['sys', `Waystone woken: ${wp.name}`, 'quest']);
          const q = this.questDef(); if (q && q.type === 'reach' && q.target === wp.id) this.questComplete();
        }
      }
    }
    // status flags
    let st = 0;
    if (this.dead) st |= ST.DEAD;
    if (this.stunUntil > t) st |= ST.STUN;
    if (this.slowUntil > t) st |= ST.SLOW;
    if (this.rootUntil > t) st |= ST.ROOT;
    if (this.rallyUntil > t) st |= ST.BUFF;
    if (this.evadeUntil > t) st |= ST.INVULN;
    if (this.recallAt || this.whirl || this.reviving) st |= ST.CHANNEL;
    this.st = st;
    const sig = r2(this.x) + ',' + r2(this.y) + ',' + Math.ceil(this.hp) + ',' + st + ',' + r2(this.f);
    if (sig !== this.lastSig) { this.lastSig = sig; this.ver++; }
    if (this.charDirty) { this.charDirty = false; this.gxDirty = false; this.send(['char', this.charMsg()]); }
    else if (this.gxDirty) { this.gxDirty = false; this.send(['gx', this.xp, this.gold, this.flasks]); }
    if (this.invDirty) { this.invDirty = false; this.send(['inv', { items: this.inv, equip: this.equip }]); }
    if (this.partyId && R.tickN % 10 === this.id % 10) social.sendPartyPositions(R, this);
    if (this.trade && R.tickN % 20 === 0) social.checkTradeRange(R, this);
  }

  // ------------------------------------------------------------------ input
  setPath(seq, pts) {
    if (isInt(seq)) { this.ack = seq; this.ackT = this.realm.time; }
    if (this.dead) return;
    if (this.recallAt) this.recallAt = 0;
    const t = this.realm.time;
    if (this.lockUntil > t || this.dash) this.pending = pts; else { this.path = pts; this.pi = 0; this.pending = null; }
  }

  handle(type, a) {
    if (Object.hasOwn(HANDLERS, type)) HANDLERS[type](this, a);
  }

  nearNpc(key) {
    const n = this.realm.world.pois.npcs.find((x) => x.id === key);
    return n && dist(n.x, n.y, this.x, this.y) <= INTERACT_R + 2.5 && !this.dead;
  }

  // ------------------------------------------------------------------ skills
  useSkill(seq, id, tx, ty) {
    const R = this.realm, t = R.time, s = this.stats;
    const sk = Object.hasOwn(SKILLS, id) ? SKILLS[id] : null;
    if (!sk || sk.cls !== this.cls) return;
    const rank = s.ranks[id] || 0;
    if (rank <= 0 || this.dead || this.stunUntil > t || this.dash) return;
    if (this.lockUntil > t + 0.06) return;
    if ((this.cds[id] || 0) > t + 0.05) return;
    if (this.mp < sk.cost) return;
    if (this.safe && R.world.inTown(tx, ty) && !sk.kind.match(/dash|blink/)) { /* no fighting inside the walls, but allow the animation */ }
    if (isInt(seq)) { this.ack = seq; this.ackT = t; }
    this.mp -= sk.cost;
    let cd = sk.cd;
    if (id === 'rally' && this.tal.unbroken) cd -= 4;
    if (id === 'charge' && this.tal.juggernaut) cd -= 3;
    if (id === 'tumble' && this.tal.ghost) cd -= 2;
    cd *= 1 - s.cdr / 100;
    if (cd > 0) { this.cds[id] = t + cd; this.send(['cd', id, Math.round(cd * 1000)]); }
    const lock = skillLock(sk, s.aps), cast = skillCast(sk, s.aps);
    this.lockUntil = t + lock;
    if (this.path) { this.pending = this.path.slice(this.pi); this.path = null; }
    if (sk.kind !== 'channel') { /* whirl keeps walking */ } else { this.path = this.pending; this.pi = 0; this.pending = null; this.lockUntil = t; }
    this.recallAt = 0; this.reviving = null;
    let dx = tx - this.x, dy = ty - this.y;
    const d = Math.hypot(dx, dy);
    const dir = d > 0.01 ? Math.atan2(dy, dx) : this.f;
    this.f = dir; this.ver++; this.combatAt = t;
    R.emit(this.x, this.y, ['cast', this.id, id, r2(dir), r2(tx), r2(ty), r2(lock)]);
    const fire = () => { if (!this.dead && !this.gone && this.stunUntil <= R.time) SK[id](this, sk, rank, dir, tx, ty); };
    if (cast <= 0.001) fire(); else R.after(cast - 0.001, fire);
  }
}

const M = (sk, rank) => sk.mult + sk.perRank * (rank - 1);
const aoeR = (p, r) => r * (1 + p.stats.aoe / 100);
function clampPoint(p, tx, ty, range) {
  const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
  if (d <= range) return [tx, ty];
  return [p.x + (dx / d) * range, p.y + (dy / d) * range];
}
function inArc(p, m, dir, arc, d) { return d < 1.1 || Math.abs(angDiff(Math.atan2(m.y - p.y, m.x - p.x), dir)) <= arc / 2; }
function arrowOpts(p, sk, rank, mult) {
  return { gain: sk.gain || 0, bleed: p.tal.barbed ? 0.35 : 0, burn: p.stats.u.emberwraps && sk.basic ? 0.3 : 0, multi: true, mult };
}

// Skill effects, run at the moment the cast completes.
const SK = {
  cleave(p, sk, rank, dir) {
    const R = p.realm, full = !!p.stats.u.oathmaul, mult = M(sk, rank);
    R.emit(p.x, p.y, ['cone', 'cleave', r2(p.x), r2(p.y), r2(dir), full ? 6.28 : sk.arc, sk.range, 0, 0]);
    R.forMonsters(p.x, p.y, sk.range, (m, d) => {
      if (!full && !inArc(p, m, dir, sk.arc, d)) return;
      R.playerAttack(p, m, mult, { gain: sk.gain, bleed: p.tal.bloodletter ? 0.4 : 0, burn: p.stats.u.emberwraps ? 0.3 : 0, stun: full && Math.random() < 0.2 ? 0.8 : 0, multi: true });
    });
    p.critNext = 0;
  },
  bash(p, sk, rank, dir) {
    const R = p.realm, mult = M(sk, rank);
    R.emit(p.x, p.y, ['cone', 'bash', r2(p.x), r2(p.y), r2(dir), sk.arc, sk.range, 0, 0]);
    R.forMonsters(p.x, p.y, sk.range, (m, d) => { if (inArc(p, m, dir, sk.arc, d)) R.playerAttack(p, m, mult, { stun: sk.stun, knock: sk.knock, unblockable: true }); });
  },
  charge(p, sk, rank, dir, tx, ty) {
    const R = p.realm;
    const len = clamp(dist(p.x, p.y, tx, ty), 4, sk.range);
    p.dash = { dx: Math.cos(dir), dy: Math.sin(dir), left: len, speed: sk.speed };
    p.dashHit = { set: new Set(), width: sk.width, mult: M(sk, rank) * (p.tal.juggernaut ? 1.6 : 1), stun: sk.stun, knock: sk.knock };
    R.emit(p.x, p.y, ['line', 'charge', r2(p.x), r2(p.y), r2(p.x + Math.cos(dir) * len), r2(p.y + Math.sin(dir) * len), sk.width * 2, 0, 0]);
  },
  rally(p, sk, rank) {
    const R = p.realm, t = R.time, r = aoeR(p, sk.radius);
    R.emit(p.x, p.y, ['aoe', 'rally', r2(p.x), r2(p.y), r2(r), 0, 0.6, 0]);
    R.forMonsters(p.x, p.y, r, (m) => { if (m.def.boss) return; m.tauntUntil = t + sk.taunt; m.target = p; m.ver++; });
    R.forPlayers(p.x, p.y, r + 1, (q) => {
      q.rallyUntil = t + sk.dur; q.rallyDr = sk.dr + sk.perRank * (rank - 1);
      R.emit(q.x, q.y, ['buff', q.id, 'rally', sk.dur]);
      if (p.tal.unbroken) q.heal(q.stats.hp * 0.2);
    });
  },
  quake(p, sk, rank, dir, tx, ty) {
    const R = p.realm, r = aoeR(p, sk.radius), mult = M(sk, rank);
    const [x, y] = clampPoint(p, tx, ty, sk.range);
    R.emit(x, y, ['aoe', 'quake', r2(x), r2(y), r2(r), 0, 0.6, 0]);
    R.forMonsters(x, y, r, (m) => R.playerAttack(p, m, mult, { slow: sk.slow, multi: true, unblockable: true, fromX: x, fromY: y }));
    p.critNext = 0;
  },
  whirl(p, sk, rank) {
    p.whirl = { until: p.realm.time + sk.dur, next: p.realm.time, mult: M(sk, rank), r: aoeR(p, sk.radius) };
    p.realm.emit(p.x, p.y, ['buff', p.id, 'whirl', sk.dur]);
  },

  bolt(p, sk, rank, dir) {
    const R = p.realm, mult = M(sk, rank) * (p.tal.kindling ? 1.15 : 1), u = p.stats.u;
    const shoot = (x, y, d, forked) => R.spawnProj({ kind: 'ember', x, y, dir: d, speed: sk.speed, range: forked ? 8 : sk.range, r: sk.pr, team: 'p', owner: p, pierce: p.tal.kindling && !forked ? 1 : 0,
      onHit(m, pr) {
        R.playerAttack(p, m, mult * (forked ? 0.6 : 1), { burn: u.emberwraps ? 0.3 : 0 });
        if (u.lastcandle) {
          R.emit(m.x, m.y, ['aoe', 'blast', r2(m.x), r2(m.y), 2.6, 0, 0.3, 0]);
          R.forMonsters(m.x, m.y, 2.6, (o) => { if (o !== m) R.playerAttack(p, o, mult * 0.6, { burn: 0.3 }); });
        }
        if (u.stormglass && !forked) {
          let n = 0;
          R.forMonsters(m.x, m.y, 7, (o) => { if (o === m || n >= 2) return; n++; const sh = shoot(m.x, m.y, Math.atan2(o.y - m.y, o.x - m.x), true); sh.hit.add(m.id); });
        }
      } });
    shoot(p.x + Math.cos(dir) * 0.6, p.y + Math.sin(dir) * 0.6, dir, false);
  },
  flare(p, sk, rank, dir) {
    const R = p.realm, mult = M(sk, rank), range = sk.range * (1 + p.stats.aoe / 200);
    R.emit(p.x, p.y, ['cone', 'flare', r2(p.x), r2(p.y), r2(dir), sk.arc, r2(range), 0, 0]);
    R.forMonsters(p.x, p.y, range, (m, d) => { if (inArc(p, m, dir, sk.arc, d)) R.playerAttack(p, m, mult, { burn: sk.burn, burnDur: sk.burnDur, multi: true }); });
    p.critNext = 0;
  },
  step(p, sk, rank, dir, tx, ty) {
    const R = p.realm, ox = p.x, oy = p.y, r = aoeR(p, sk.radius);
    const [nx, ny] = blinkDest(R.world, p.x, p.y, tx, ty, sk.range, PLAYER_R);
    p.x = nx; p.y = ny; const pend = p.pending; p.teleported(ox, oy); p.pending = pend;
    R.emit(ox, oy, ['aoe', 'stepburst', r2(ox), r2(oy), r2(r), 0, 0.4, 0]);
    R.forMonsters(ox, oy, r, (m) => R.playerAttack(p, m, M(sk, rank), { burn: 0.3, multi: true, fromX: ox, fromY: oy }));
  },
  hearth(p, sk, rank, dir, tx, ty) {
    const R = p.realm, [x, y] = clampPoint(p, tx, ty, sk.range), mult = M(sk, rank);
    const healFrac = sk.heal * (1 + 0.08 * (rank - 1)) * (p.tal.guidinglight ? 1.5 : 1) * sk.tick;
    R.addZone({ kind: 'hearth', x, y, r: aoeR(p, sk.radius), dur: sk.dur, tick: sk.tick, first: 0.05, hostile: false, owner: p,
      onTick(z) {
        R.forPlayers(z.x, z.y, z.r, (q) => { q.heal(q.stats.hp * healFrac); if (p.tal.guidinglight) q.glUntil = R.time + 1.2; });
        R.forMonsters(z.x, z.y, z.r, (m) => R.playerAttack(p, m, mult, { burn: 0.25, multi: true, fromX: z.x, fromY: z.y }));
      } });
  },
  sunfall(p, sk, rank, dir, tx, ty) {
    const R = p.realm, [x, y] = clampPoint(p, tx, ty, sk.range), r = aoeR(p, sk.radius), mult = M(sk, rank);
    R.emit(x, y, ['aoe', 'sunfall', r2(x), r2(y), r2(r), sk.delay, 0.5, 0]);
    R.after(sk.delay, () => { if (p.gone) return; R.forMonsters(x, y, r, (m) => R.playerAttack(p, m, mult, { stun: sk.stun, burn: 0.2, multi: true, unblockable: true, fromX: x, fromY: y })); });
  },
  lance(p, sk, rank, dir) {
    const R = p.realm, w = R.world, mult = M(sk, rank);
    let len = sk.range;
    for (let l = 1; l <= sk.range; l += 0.5) if (solidAt(w, p.x + Math.cos(dir) * l, p.y + Math.sin(dir) * l) >= 2) { len = l; break; }
    const ex = p.x + Math.cos(dir) * len, ey = p.y + Math.sin(dir) * len;
    R.emit(p.x, p.y, ['line', 'sunlance', r2(p.x), r2(p.y), r2(ex), r2(ey), sk.width, 0, 0]);
    const cx = (p.x + ex) / 2, cy = (p.y + ey) / 2, ux = Math.cos(dir), uy = Math.sin(dir);
    R.forMonsters(cx, cy, len / 2 + 1, (m) => {
      const rx = m.x - p.x, ry = m.y - p.y, along = rx * ux + ry * uy, perp = Math.abs(rx * uy - ry * ux);
      if (along >= -0.5 && along <= len + 0.5 && perp <= sk.width / 2 + m.r) R.playerAttack(p, m, mult, { burn: 0.3, multi: true, unblockable: true });
    });
    p.critNext = 0;
  },

  loose(p, sk, rank, dir) {
    const R = p.realm, u = p.stats.u, o = arrowOpts(p, sk, rank, M(sk, rank));
    const dirs = u.widowwail ? [dir, dir - 0.13, dir + 0.13] : [dir];
    for (const d of dirs) R.spawnProj({ kind: 'arrow', x: p.x + Math.cos(d) * 0.5, y: p.y + Math.sin(d) * 0.5, dir: d, speed: sk.speed, range: sk.range, r: sk.pr, team: 'p', owner: p,
      pierce: u.duskfang ? 99 : p.tal.piercing ? 2 : 0, onHit(m) { R.playerAttack(p, m, o.mult * (d === dir ? 1 : 0.7), o); }, onEnd() { p.critNext = 0; } });
  },
  volley(p, sk, rank, dir) {
    const R = p.realm, o = arrowOpts(p, sk, rank, M(sk, rank));
    for (let i = 0; i < sk.count; i++) {
      const d = dir + (i / (sk.count - 1) - 0.5) * sk.arc;
      R.spawnProj({ kind: 'arrow', x: p.x + Math.cos(d) * 0.5, y: p.y + Math.sin(d) * 0.5, dir: d, speed: sk.speed, range: sk.range, r: sk.pr, team: 'p', owner: p, pierce: p.stats.u.duskfang ? 99 : 0,
        onHit(m) { R.playerAttack(p, m, o.mult, o); } });
    }
    R.after(0.5, () => { p.critNext = 0; });
  },
  tumble(p, sk, rank, dir, tx, ty) {
    const R = p.realm, t = R.time;
    const len = clamp(dist(p.x, p.y, tx, ty), 3, sk.range);
    p.dash = { dx: Math.cos(dir), dy: Math.sin(dir), left: len, speed: sk.speed }; p.dashHit = null;
    p.evadeUntil = t + len / sk.speed + 0.12; p.critNext = t + sk.critNext; p.rootUntil = 0; p.slowUntil = 0;
    if (p.tal.ghost) p.hasteUntil = t + 2.3;
    R.emit(p.x, p.y, ['line', 'tumble', r2(p.x), r2(p.y), r2(p.x + Math.cos(dir) * len), r2(p.y + Math.sin(dir) * len), 1, 0, 0]);
    R.emit(p.x, p.y, ['buff', p.id, 'critnext', sk.critNext]);
  },
  snare(p, sk, rank, dir, tx, ty) {
    const R = p.realm, [x, y] = clampPoint(p, tx, ty, sk.range), mult = M(sk, rank), caught = new Set();
    R.addZone({ kind: 'snare', x, y, r: aoeR(p, sk.radius), dur: sk.dur, tick: sk.tick, first: 0.02, arm: sk.arm, hostile: false, owner: p,
      onTick(z) {
        R.forMonsters(z.x, z.y, z.r, (m) => {
          if (!caught.has(m.id)) { caught.add(m.id); if (!m.def.boss) { m.rootUntil = R.time + (m.def.heavy ? sk.root * 0.5 : sk.root); if (m.dash) m.dash = null; } }
          m.slowUntil = Math.max(m.slowUntil, R.time + sk.slow); m.ver++;
          R.playerAttack(p, m, mult, { multi: true, bleed: p.tal.barbed ? 0.35 : 0, unblockable: true });
        });
      } });
  },
  mark(p, sk, rank, dir, tx, ty) {
    const R = p.realm, [x, y] = clampPoint(p, tx, ty, sk.range), r = aoeR(p, sk.radius);
    R.emit(x, y, ['aoe', 'mark', r2(x), r2(y), r2(r), 0, 0.8, 0]);
    R.forMonsters(x, y, r, (m) => { m.markUntil = R.time + sk.dur; m.markAmp = sk.amp + sk.perRank * (rank - 1); m.ver++; m.dmgBy.add(p.id); if (!m.target) m.target = p; });
  },
  barrage(p, sk, rank, dir, tx, ty) {
    const R = p.realm, [x, y] = clampPoint(p, tx, ty, sk.range), mult = M(sk, rank);
    R.addZone({ kind: 'barrage', x, y, r: aoeR(p, sk.radius), dur: sk.dur, tick: sk.tick, first: 0.25, hostile: false, owner: p,
      onTick(z) { R.forMonsters(z.x, z.y, z.r, (m) => R.playerAttack(p, m, mult, { multi: true, bleed: p.tal.barbed ? 0.35 : 0, unblockable: true })); } });
  },
};

// ---------------------------------------------------------------------- message handlers
const HANDLERS = {
  mv(p, a) {
    const pts = a[2];
    if (!Array.isArray(pts) || pts.length < 2 || pts.length > 40 || pts.length % 2) return;
    const W = p.realm.world.W, H = p.realm.world.H, path = [];
    for (let i = 0; i < pts.length; i += 2) { if (!fin(pts[i]) || !fin(pts[i + 1])) return; path.push([clamp(pts[i], 0, W), clamp(pts[i + 1], 0, H)]); }
    p.setPath(a[1], path);
  },
  stop(p, a) { if (isInt(a[1])) { p.ack = a[1]; p.ackT = p.realm.time; } p.path = null; p.pending = null; },
  sk(p, a) {
    if (typeof a[2] !== 'string' || !fin(a[3]) || !fin(a[4])) return;
    p.useSkill(a[1], a[2], clamp(a[3], -50, 500), clamp(a[4], -50, 700));
  },
  pick(p, a) {
    const R = p.realm, l = R.loot.get(a[1]);
    if (!l || p.dead || (l.own !== 0 && l.own !== p.id)) return;
    if (dist(l.x, l.y, p.x, p.y) > PICKUP_R + 1.2) return;
    if (l.g) p.addGold(l.g);
    else if (l.fl) { if (p.flasks >= MAX_FLASKS) return; p.flasks++; p.gxDirty = true; p.dirty = true; }
    else if (l.it) {
      if (p.inv.indexOf(null) < 0) { p.warn('Your bag is full.'); return; }
      p.inv[p.inv.indexOf(null)] = l.it; p.invDirty = true; p.dirty = true; p.lootCount = (p.lootCount || 0) + 1;
      if (l.it.rar >= 3 && l.own) R.sys(`${p.name} found ${l.it.name}!`, 'loot');
    }
    R.loot.delete(l.id);
    R.emit(l.x, l.y, ['pick', l.id, p.id]);
  },
  use(p, a) {
    const t = p.realm.time;
    if (a[1] !== 'flask' || p.dead || p.flasks <= 0 || (p.cds.flask || 0) > t || p.hp >= p.stats.hp) return;
    p.flasks--; p.gxDirty = true; p.dirty = true; p.cds.flask = t + FLASK_CD;
    p.flaskHeal = { until: t + FLASK_DUR, rate: (p.stats.hp * FLASK_HEAL) / FLASK_DUR };
    p.send(['cd', 'flask', FLASK_CD * 1000]);
    p.realm.emit(p.x, p.y, ['buff', p.id, 'flask', FLASK_DUR]);
  },
  equip(p, a) {
    const i = a[1]; if (!isInt(i) || i < 0 || i >= INV_SIZE || p.dead) return;
    const it = p.inv[i]; if (!it) return;
    if (it.req > p.level) return p.warn(`Requires level ${it.req}.`);
    if (it.cls && it.cls !== p.cls) return p.warn(`Only a ${CLASSES[it.cls].name} can use that.`);
    p.inv[i] = p.equip[it.slot] || null; p.equip[it.slot] = it;
    p.touchInv(); p.recalc(); p.relook();
  },
  unequip(p, a) {
    const slot = a[1]; if (!SLOTS.includes(slot) || !p.equip[slot] || p.dead) return;
    const i = p.inv.indexOf(null); if (i < 0) return p.warn('Your bag is full.');
    p.inv[i] = p.equip[slot]; p.equip[slot] = null;
    p.touchInv(); p.recalc(); p.relook();
  },
  dropi(p, a) {
    const i = a[1]; if (!isInt(i) || i < 0 || i >= INV_SIZE || !p.inv[i] || p.dead) return;
    const it = p.inv[i]; p.inv[i] = null; p.touchInv();
    const l = p.realm.dropLoot(p.x, p.y, { it }, 0);
    p.realm.emit(p.x, p.y, ['drop', l.id, r2(p.x), r2(p.y)]);
  },
  swap(p, a) {
    const i = a[1], j = a[2]; if (!isInt(i) || !isInt(j) || i < 0 || j < 0 || i >= INV_SIZE || j >= INV_SIZE || i === j) return;
    const tmp = p.inv[i]; p.inv[i] = p.inv[j]; p.inv[j] = tmp; p.touchInv();
  },
  sell(p, a) {
    const i = a[1]; if (!isInt(i) || i < 0 || i >= INV_SIZE || !p.inv[i]) return;
    if (!p.nearNpc('quarter') && !p.nearNpc('gambler') && !p.nearNpc('smith')) return p.warn('You must be at a merchant.');
    const it = p.inv[i]; p.inv[i] = null; p.touchInv(); p.addGold(it.val);
  },
  buy(p, a) {
    let n = a[2]; if (a[1] !== 'flask' || !isInt(n) || n < 1) return;
    if (!p.nearNpc('quarter')) return p.warn('You must be at the Quartermaster.');
    n = Math.min(n, MAX_FLASKS - p.flasks, Math.floor(p.gold / FLASK_PRICE));
    if (n <= 0) return p.warn(p.flasks >= MAX_FLASKS ? 'Your belt is full.' : 'Not enough gold.');
    p.gold -= n * FLASK_PRICE; p.flasks += n; p.gxDirty = true; p.dirty = true;
  },
  gamble(p, a) {
    const slot = a[1]; if (!GAMBLE_SLOTS.includes(slot)) return;
    if (!p.nearNpc('gambler')) return p.warn('You must be at the Ragpicker.');
    const price = gamblePrice(p.level, slot);
    if (p.gold < price) return p.warn('Not enough gold.');
    if (p.inv.indexOf(null) < 0) return p.warn('Your bag is full.');
    const r = Math.random(); const rar = r < 0.025 ? 3 : r < 0.16 ? 2 : r < 0.75 ? 1 : 0;
    const it = genItem(p.level + (Math.random() < 0.3 ? 1 : 0), rar, { slot, cls: p.cls });
    p.gold -= price; p.gxDirty = true; p.addItem(it);
    p.send(['sys', `Old Sable hands you: ${it.name}`, it.rar >= 2 ? 'loot' : 'info']);
  },
  reforge(p, a) {
    const i = a[1]; if (!isInt(i) || i < 0 || i >= INV_SIZE || !p.inv[i]) return;
    if (!p.nearNpc('smith')) return p.warn('You must be at the Bellfounder.');
    const it = p.inv[i]; const price = it.val * 4 + 50;
    if (it.rar === 0 || it.rar === 3) return p.warn('Brannoch shakes his head. That one cannot be reforged.');
    if (p.gold < price) return p.warn('Not enough gold.');
    const n = reforge(it, p.cls); if (!n) return;
    p.gold -= price; p.gxDirty = true; p.inv[i] = n; p.touchInv();
  },
  heal(p) {
    if (!p.nearNpc('keeper')) return;
    p.hp = p.stats.hp; p.mp = p.stats.mp; p.ver++;
    p.realm.emit(p.x, p.y, ['hit', p.id, 0, HF.HEAL, 0]);
    const L = NPCS.keeper.lines; p.send(['dialog', 'keeper', L[Math.floor(Math.random() * L.length)]]);
  },
  talk(p, a) {
    const n = Object.hasOwn(NPCS, String(a[1])) ? NPCS[a[1]] : null; if (!n || !p.nearNpc(a[1])) return;
    p.send(['dialog', a[1], n.lines[Math.floor(Math.random() * n.lines.length)]]);
  },
  respec(p) {
    if (!p.nearNpc('keeper')) return p.warn('You must be at the Hearthkeeper.');
    const price = 40 * p.level; if (p.gold < price) return p.warn('Not enough gold.');
    p.gold -= price;
    p.alloc = { str: 0, dex: 0, vit: 0, wil: 0 }; p.attrPts = ATTR_PER_LEVEL * (p.level - 1); p.skillPts = p.level - 1; p.talents = [-1, -1, -1];
    const sk = {}; for (const id of CLASSES[p.cls].skills) if (SKILLS[id].lvl <= p.level) sk[id] = 1; p.skills = sk;
    p.recalc(); p.dirty = true; p.send(['sys', 'The fire takes what you knew. Choose again.', 'quest']);
  },
  skillup(p, a) {
    const id = a[1], sk = Object.hasOwn(SKILLS, String(id)) ? SKILLS[id] : null; if (!sk || sk.cls !== p.cls || p.skillPts <= 0 || p.level < sk.lvl) return;
    if ((p.skills[id] || 0) >= MAX_RANK) return;
    p.skills[id] = (p.skills[id] || 0) + 1; p.skillPts--; p.recalc(); p.dirty = true;
  },
  attr(p, a) {
    const k = a[1]; let n = a[2] === undefined ? 1 : a[2];
    if (!ATTRS.includes(k) || !isInt(n) || n < 1) return; n = Math.min(n, p.attrPts); if (n <= 0) return;
    p.alloc[k] += n; p.attrPts -= n; p.recalc(); p.dirty = true;
  },
  talent(p, a) {
    const tier = a[1], ch = a[2]; if (!isInt(tier) || tier < 0 || tier > 2 || (ch !== 0 && ch !== 1)) return;
    if (p.level < TALENT_LEVELS[tier] || p.talents[tier] !== -1) return;
    p.talents[tier] = ch; p.recalc(); p.dirty = true;
  },
  wp(p, a) {
    const w = p.realm.world, id = a[1];
    const target = w.pois.waypoints.find((x) => x.id === id);
    if (!target || !p.wps.includes(id) || p.dead) return;
    const here = w.pois.waypoints.find((x) => p.wps.includes(x.id) && dist(x.x, x.y, p.x, p.y) <= INTERACT_R + 2.5);
    if (!here) return p.warn('You must stand at a waystone.');
    if (here === target) return;
    p.teleportTo(target.x + (Math.random() - 0.5) * 2, target.y + 1.8);
  },
  recall(p) {
    if (p.dead || p.safe || p.recallAt) return;
    p.path = null; p.pending = null;
    p.recallAt = p.realm.time + RECALL_TIME;
    p.realm.emit(p.x, p.y, ['buff', p.id, 'recall', RECALL_TIME]);
  },
  respawn(p) { if (p.dead && p.realm.time - (p.diedAt || 0) > 1.5) p.respawn(); },
  revive(p, a) {
    const q = p.realm.players.get(a[1]);
    if (!q || !q.dead || p.dead || dist(q.x, q.y, p.x, p.y) > 3.6) return;
    p.path = null; p.pending = null;
    p.reviving = { id: q.id, until: p.realm.time + REVIVE_TIME };
    p.realm.emit(p.x, p.y, ['buff', p.id, 'revive', REVIVE_TIME]);
  },
  inspect(p, a) {
    const q = p.realm.players.get(a[1]); if (!q) return;
    p.send(['inspect', { id: q.id, name: q.name, cls: q.cls, level: q.level, equip: q.equip }]);
  },
  chat(p, a) { social.chat(p.realm, p, a[1], a[2], a[3]); },
  party(p, a) { social.party(p.realm, p, a[1], a[2]); },
  trade(p, a) { social.trade(p.realm, p, a[1], a[2]); },
};
