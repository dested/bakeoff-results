// The world: sessions, characters, zones, social systems, persistence, and the 20Hz tick.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Zone } from './zone.js';
import { ZONES, ZONE_ORDER } from './mapgen.js';
import { CLASSES, SKILLS, TALENTS, TALENT_LEVELS, MAX_LEVEL, MAX_SKILL_RANK, xpToNext } from '../shared/data/classes.js';
import { BASES, SLOTS, INV_SIZE, STASH_SIZE, POTION_MAX, POTION_PRICE, itemValue, UNIQUES } from '../shared/data/items.js';
import { computeStats } from '../shared/stats.js';
import { makeItem, starterGear, rollRarity, makeUnique } from './loot.js';
import { useSkill } from './skills.js';
import { rnd } from '../shared/rng.js';

const TICK = 0.05;
const NAME_RE = /^[A-Za-z][A-Za-z0-9_\- ]{1,14}[A-Za-z0-9]$/;

export class World {
  constructor(opts = {}) {
    this.dataDir = opts.dataDir || path.resolve('data');
    this.charDir = path.join(this.dataDir, 'chars');
    fs.mkdirSync(this.charDir, { recursive: true });
    this.idc = 1;
    this.now = 0;
    this.tickN = 0;
    this.zones = {};
    for (const z of ZONE_ORDER) this.zones[z] = new Zone(this, z);
    this.players = new Map(); // id -> player
    this.byName = new Map(); // lowercase -> player
    this.parties = new Map();
    this.recentCreates = [];
    this.saveGen = new Map();
    this.partyId = 1;
    this.dirty = new Set();
    this.stats = { joins: 0 };
    this.lastT = performance.now();
    this.interval = setInterval(() => this.tick(), TICK * 1000);
    this.saveInterval = setInterval(() => this.flushSaves(), 1000);
  }

  nextId() { return this.idc++; }

  // ---------------- persistence ----------------
  keyOf(name) { return String(name).toLowerCase().replace(/[^a-z0-9_-]/g, '_'); }
  charPath(name) { return path.join(this.charDir, this.keyOf(name) + '.json'); }
  loadChar(name) {
    try { return JSON.parse(fs.readFileSync(this.charPath(name), 'utf8')); } catch { return null; }
  }
  saveData(p) {
    return {
      name: p.name, cls: p.cls, token: p.token, level: p.level, xp: p.xp, gold: p.gold, skills: p.skills, skillPoints: p.skillPoints,
      talents: p.talents, equip: p.equip, inv: p.inv, stash: p.stash, potions: p.potions, waypoints: p.waypoints, kills: p.kills || 0,
      deaths: p.deaths || 0, bossKills: p.bossKills || 0, created: p.created, played: (p.played || 0), ret: p.ret || null, bar: p.bar || null, bot: p.bot ? 1 : 0,
    };
  }
  // synchronous save (shutdown, trades, logout)
  saveNow(p) {
    if (p.film) return;
    const file = this.charPath(p.name);
    const key = this.keyOf(p.name);
    this.saveGen.set(key, (this.saveGen.get(key) || 0) + 1);
    const tmp = file + '.tmp' + process.pid;
    try { fs.writeFileSync(tmp, JSON.stringify(this.saveData(p))); fs.renameSync(tmp, file); } catch (e) { console.error('save failed', e); }
  }
  // async save for routine flushes
  saveAsync(p) {
    if (p.film || p.saving) return;
    p.saving = true;
    const file = this.charPath(p.name);
    const key = this.keyOf(p.name);
    const gen = (this.saveGen.get(key) || 0) + 1;
    this.saveGen.set(key, gen);
    const tmp = file + '.tmp' + process.pid + '_' + p.id + '_' + gen;
    const data = JSON.stringify(this.saveData(p));
    fs.promises.writeFile(tmp, data)
      .then(() => (this.saveGen.get(key) === gen ? fs.promises.rename(tmp, file) : fs.promises.unlink(tmp)))
      .catch(e => console.error('save failed', e)).finally(() => { p.saving = false; });
  }
  markDirty(p) { if (!p.film) this.dirty.add(p); }
  flushSaves() {
    // stagger: save at most 12 characters per flush (every 1s)
    let n = 0;
    for (const p of this.dirty) { if (n++ >= 12) break; if (p.saving) continue; this.dirty.delete(p); if (this.players.get(p.id) === p) this.saveAsync(p); }
  }
  shutdown() {
    clearInterval(this.interval); clearInterval(this.saveInterval);
    for (const p of this.players.values()) this.saveNow(p);
  }

  // ---------------- sessions ----------------
  sendTo(p, msg) {
    if (!p.ws || p.ws.readyState !== 1) return;
    try { p.ws.send(typeof msg === 'string' ? msg : JSON.stringify(msg)); } catch {}
  }
  sendErr(p, text) { this.sendTo(p, { t: 'msg', text, kind: 'err' }); }

  login(ws, msg) {
    let name = String(msg.name || '').trim().replace(/\s+/g, ' ');
    const film = !!msg.film;
    if (film) {
      const base = name && NAME_RE.test(name) ? name : 'Rowan';
      name = base;
      let k = 2;
      while (this.byName.has(this.keyOf(name)) || fs.existsSync(this.charPath(name))) name = base.slice(0, 13) + (k++);
    }
    if (!NAME_RE.test(name)) return { err: 'Names are 3-16 letters, digits, spaces, - or _, starting with a letter.' };
    const key = this.keyOf(name);
    const token = String(msg.token || '');
    // an existing session for this character: verify, then save and close it before loading (reconnect)
    const old = this.byName.get(key);
    if (old) {
      if (film || !token || old.token !== token) return { err: `The name "${name}" is taken. (If it is yours, use the browser you made it in.)` };
      this.removePlayer(old, 'replaced'); try { old.ws.close(4000, 'Logged in elsewhere'); } catch {}
    }
    let data = film ? null : this.loadChar(name);
    if (data) {
      if (!token || data.token !== token) return { err: `The name "${name}" is taken. (If it is yours, use the browser you made it in.)` };
      name = data.name;
    } else {
      if (this.recentCreates.filter(t => this.now - t < 60).length > 120) return { err: 'Too many new characters right now. Try again in a minute.' };
      this.recentCreates.push(this.now); if (this.recentCreates.length > 200) this.recentCreates.splice(0, 80);
      const cls = Object.hasOwn(CLASSES, msg.cls) ? msg.cls : 'warden';
      data = this.newChar(name, cls, film);
    }
    const p = this.makePlayer(ws, data, film);
    p.bot = !!(msg.bot || data.bot);
    this.players.set(p.id, p);
    this.byName.set(key, p);
    this.stats.joins++;
    this.sendTo(p, { t: 'welcome', id: p.id, token: film ? null : p.token, name: p.name, film });
    this.sendChar(p);
    const z = this.zones.town;
    this.enterZone(p, z, z.map.spawn.x + rnd.range(-2, 2), z.map.spawn.y + rnd.range(-1, 2));
    this.broadcastChat(null, `${p.name} the ${CLASSES[p.cls].name} has entered Wickhollow.`, 'sys');
    this.saveNow(p);
    if (!film && p.level === 1 && !p.kills) {
      // the Keeper greets newcomers
      setTimeout(() => {
        if (p.zone !== z) return;
        const elder = [...z.npcs.values()].find(n => n.role === 'elder');
        if (elder) z.emit(elder.x, elder.y, ['say', elder.id, `Welcome, ${p.name}. The gate lies south. Go with a lantern; come back with a story.`]);
      }, 1800);
    }
    return { p };
  }

  newChar(name, cls, film) {
    const data = {
      name, cls, token: crypto.randomBytes(12).toString('hex'), level: 1, xp: 0, gold: 20, skills: { [CLASSES[cls].skills[0]]: 1 }, skillPoints: 0,
      talents: [], equip: starterGear(cls), inv: new Array(INV_SIZE).fill(null), stash: new Array(STASH_SIZE).fill(null), potions: { hp: 4, mp: 2 },
      waypoints: ['town', 'fields'], created: Date.now(), played: 0,
    };
    if (film) this.makeFilmChar(data);
    return data;
  }

  makeFilmChar(d) {
    d.level = 14; d.xp = 0; d.gold = 2400;
    const C = CLASSES[d.cls];
    d.skills = {}; C.skills.forEach((s, i) => d.skills[s] = [8, 5, 4, 4, 6, 5][i]);
    d.talents = TALENTS[d.cls].map((pair, i) => pair[[0, 0, 0][i]].id);
    if (d.cls === 'warden') d.talents = ['bulwark', 'earthshaker', 'warlord'];
    if (d.cls === 'stalker') d.talents = ['deadeye', 'splinter', 'stormquiver'];
    if (d.cls === 'lampwright') d.talents = ['pyromancer', 'twinember', 'supernova'];
    const want = { warden: { weapon: 'axe', offhand: 'shield', helm: 'greathelm', chest: 'plate', gloves: 'gauntlets', boots: 'greaves' },
      stalker: { weapon: 'bow', offhand: 'quiver', helm: 'hood', chest: 'leather', gloves: 'gloves', boots: 'boots' },
      lampwright: { weapon: 'staff', helm: 'circlet', chest: 'robe', gloves: 'gloves', boots: 'boots' } }[d.cls];
    d.equip = {};
    const uq = { warden: { weapon: 'gristlemaw', offhand: 'ironvow' }, stalker: { weapon: 'widowstring', chest: 'mothwing' }, lampwright: { weapon: 'kindlewood', helm: 'wickcrown' } }[d.cls];
    for (const [slot, base] of Object.entries(want)) {
      if (uq[slot]) { d.equip[slot] = makeUnique(UNIQUES.find(u => u.uid === uq[slot]), 14); continue; }
      d.equip[slot] = makeItem({ ilvl: 14, rarity: rnd.pick([2, 3, 3]), base, cls: d.cls });
      d.equip[slot].tier = 2;
    }
    d.equip.amulet = makeItem({ ilvl: 14, rarity: 3, base: 'amulet', cls: d.cls });
    d.equip.ring1 = makeItem({ ilvl: 14, rarity: 2, base: 'ring', cls: d.cls });
    d.potions = { hp: 12, mp: 12 };
    d.waypoints = [...ZONE_ORDER];
    for (const it of Object.values(d.equip)) it.req = 1;
  }

  makePlayer(ws, d, film) {
    const p = {
      id: this.nextId(), k: 'p', ws, film, name: d.name, cls: d.cls, token: d.token, level: d.level, xp: d.xp, gold: d.gold, skills: d.skills || {},
      skillPoints: d.skillPoints || 0, talents: d.talents || [], equip: d.equip || {}, inv: d.inv || [], stash: d.stash || [], potions: d.potions || { hp: 0, mp: 0 },
      waypoints: d.waypoints || ['town', 'fields'], kills: d.kills || 0, deaths: d.deaths || 0, bossKills: d.bossKills || 0, created: d.created, played: d.played || 0,
      ret: d.ret || null, bar: d.bar || null,
      x: 0, y: 0, facing: Math.PI / 2, zone: null, hp: 1, mp: 1, dead: false, buffs: {}, cds: {}, busyUntil: 0, stunUntil: 0, slowUntil: 0, slowAmt: 0,
      invulnUntil: 0, rootUntil: 0, known: new Map(), sentZones: new Set(), budget: 2, budgetT: this.now, lastSeq: 0, party: null, trade: null, ver: 1,
      resName: CLASSES[d.cls].resource, joinedAt: this.now, msgTokens: 60, msgT: this.now, chatT: 0, vx: 0, vy: 0, regenAcc: 0,
    };
    while (p.inv.length < INV_SIZE) p.inv.push(null);
    while (p.stash.length < STASH_SIZE) p.stash.push(null);
    this.recompute(p);
    p.hp = p.stats.maxHp; p.mp = p.stats.maxMp;
    return p;
  }

  recompute(p) {
    p.stats = computeStats(p);
    p.appearance = this.appearanceOf(p);
    if (p.hp > p.stats.maxHp) p.hp = p.stats.maxHp;
    if (p.mp > p.stats.maxMp) p.mp = p.stats.maxMp;
    p.ver++;
  }
  appearanceOf(p) {
    const a = { cls: p.cls };
    for (const s of ['weapon', 'offhand', 'helm', 'chest', 'gloves', 'boots']) {
      const it = p.equip[s];
      a[s] = it ? { base: it.base, rarity: it.rarity, tier: it.tier || 0 } : null;
    }
    return a;
  }

  sendChar(p) {
    const s = p.stats;
    this.sendTo(p, {
      t: 'char', name: p.name, cls: p.cls, level: p.level, xp: p.xp, xpNext: xpToNext(p.level), gold: p.gold, skills: p.skills, skillPoints: p.skillPoints,
      talents: p.talents, equip: p.equip, inv: p.inv, stash: p.stash, potions: p.potions, waypoints: p.waypoints, kills: p.kills, deaths: p.deaths, bossKills: p.bossKills,
      ret: p.ret ? p.ret.zone : null, bar: p.bar,
      stats: { maxHp: s.maxHp, maxMp: s.maxMp, armor: s.armor, dmg: s.dmg, spell: s.spell, dmgPct: s.dmgPct, spellPct: s.spellPct, crit: s.crit, critDmg: s.critDmg,
        atkSpeed: s.atkSpeed, moveSpeed: s.moveSpeed, speed: s.speed, res: s.res, lifeSteal: s.lifeSteal, thorns: s.thorns, magicFind: s.magicFind, goldFind: s.goldFind,
        cdr: s.cdr, light: s.light, block: s.block, hpRegen: +s.hpRegen.toFixed(1), mpRegen: +s.mpRegen.toFixed(1), powers: [...s.powers], skillBonus: s.skillBonus, allSkills: s.allSkills, wkind: s.wkind },
    });
  }
  charChanged(p, appearance = false) {
    if (appearance) this.recompute(p); else { p.stats = computeStats(p); }
    this.sendChar(p);
    this.markDirty(p);
  }

  removePlayer(p, why) {
    if (!this.players.has(p.id)) return;
    if (p.trade) this.cancelTrade(p);
    this.leaveParty(p);
    if (p.zone) {
      p.zone.players.delete(p);
      for (const s of [...p.zone.summons.values()]) if (s.owner === p) p.zone.summons.delete(s.id);
      for (const m of p.zone.monsters.values()) if (m.target === p) m.target = null;
    }
    if (p.dead) { p.dead = false; p.hp = p.stats.maxHp * 0.5; p.ret = null; }
    this.saveNow(p);
    this.dirty.delete(p);
    this.players.delete(p.id);
    if (this.byName.get(this.keyOf(p.name)) === p) this.byName.delete(this.keyOf(p.name));
    p.zone = null; p.removed = true;
    if (why !== 'replaced') this.broadcastChat(null, `${p.name} has left.`, 'sys');
  }

  // ---------------- zones ----------------
  enterZone(p, z, x, y) {
    p.forced = null; p.busyUntil = 0;
    if (p.zone) { p.zone.players.delete(p); for (const s of [...p.zone.summons.values()]) if (s.owner === p) p.zone.summons.delete(s.id); if (p.trade) this.cancelTrade(p); }
    p.zone = z;
    z.players.add(p);
    [x, y] = z.grid.nearestFree(x, y, 0.45);
    p.x = x; p.y = y; p.budget = 2; p.budgetT = this.now; p.forced = null; p.recallAt = 0;
    p.inTown = !!z.def.safe;
    p.zoneEnterT = this.now;
    p.known = new Map();
    if (!p.waypoints.includes(z.id)) { p.waypoints.push(z.id); this.sendTo(p, { t: 'msg', text: `Waypoint attuned: ${z.def.name}`, kind: 'good' }); this.markDirty(p); }
    if (!p.sentZones.has(z.id)) { this.sendTo(p, z.zoneMsg); p.sentZones.add(z.id); }
    this.sendTo(p, { t: 'enter', zone: z.id, x, y, wps: p.waypoints });
    if (this.wickFlareUntil && Date.now() < this.wickFlareUntil) this.sendTo(p, { t: 'flare', secs: (this.wickFlareUntil - Date.now()) / 1000 });
    p.ver++;
  }

  forcePos(p, soft = false) { this.sendTo(p, { t: 'pos', x: +p.x.toFixed(3), y: +p.y.toFixed(3), soft: soft ? 1 : 0 }); }

  // ---------------- tick ----------------
  tick() {
    const t = performance.now();
    this._tickWork = this._tickWork || { sum: 0, n: 0, max: 0, at: t };
    if (t - this._tickWork.at > 10000 && process.env.WICK_DEBUG) {
      const w = this._tickWork;
      console.log(`[tick] players=${this.players.size} avg=${(w.sum / Math.max(1, w.n)).toFixed(2)}ms max=${w.max.toFixed(1)}ms mons=${Object.values(this.zones).map(z => z.id + ':' + z.monsters.size).join(' ')}`);
      this._tickWork = { sum: 0, n: 0, max: 0, at: t };
    }
    let dt = (t - this.lastT) / 1000;
    this.lastT = t;
    if (dt > 0.2) dt = 0.2;
    this.now += dt;
    this.tickN++;
    for (const p of this.players.values()) { try { this.updatePlayer(p, dt); } catch (e) { console.error('updatePlayer', e); } }
    for (const z of Object.values(this.zones)) if (z.players.size || this.now - z.lastActive < 30) { if (z.players.size) z.lastActive = this.now; try { z.update(dt); } catch (e) { console.error('zone update', z.id, e); } }
    // snapshots
    for (const p of this.players.values()) {
      if (!p.zone) continue;
      try { this.sendSnapshot(p); } catch (e) { console.error('snapshot', e); }
    }
    for (const z of Object.values(this.zones)) z.events.length = 0;
    if (this.tickN % 10 === 0) this.sendPartyUpdates();
    const el = performance.now() - t;
    this._tickWork.sum += el; this._tickWork.n++; if (el > this._tickWork.max) this._tickWork.max = el;
  }

  sendSnapshot(p) {
    {
      const snap = p.zone.snapshotFor(p);
      const s = p.stats;
      const me = [Math.round(p.hp), Math.round(p.mp), s.maxHp, s.maxMp, +this.curSpeed(p).toFixed(2), p.zone.entityState(p)[5], p.xp, Math.round(p.busyUntil > this.now ? (p.busyUntil - this.now) * 100 : 0), p.potions.hp, p.potions.mp,
        p.shieldUntil > this.now ? Math.round(p.shieldAmt) : 0, p.gloomStacks || 0];
      const msg = { t: 's', n: this.tickN, ack: p.lastSeq, me, e: snap.ents };
      if (snap.adds.length) msg.a = snap.adds;
      if (snap.rems.length) msg.r = snap.rems;
      if (snap.ev.length) msg.ev = snap.ev;
      this.sendTo(p, msg);
    }
  }

  curSpeed(p) {
    let sp = p.stats.speed;
    if (p.slowUntil > this.now) sp *= 1 - Math.min(0.6, p.slowAmt || 0);
    if (p.buffs.sprint > this.now) sp *= 1.3;
    if (p.inTown) sp *= 1.15;
    if (p.rootUntil > this.now || p.stunUntil > this.now) sp = 0;
    return sp;
  }

  updatePlayer(p, dt) {
    const now = this.now;
    const z = p.zone;
    if (!z) return;
    p.played = (p.played || 0) + dt;
    if (p.slowUntil < now) p.slowAmt = 0;
    if (p.dead) {
      // revive by a nearby party member
      const helpers = this.partyMembersNear(p, z, 2.6).filter(o => o !== p && !o.dead);
      if (helpers.length) {
        p.reviveProg = (p.reviveProg || 0) + dt;
        if ((p.reviveMsgT || 0) < now) { p.reviveMsgT = now + 0.25; for (const h of helpers) this.sendTo(h, { t: 'reviving', name: p.name, prog: +(p.reviveProg / 2).toFixed(2) }); }
        if (p.reviveProg >= 2) {
          p.dead = false; p.hp = p.stats.maxHp * 0.5; p.mp = p.stats.maxMp * 0.4; p.reviveProg = 0; p.invulnUntil = now + 3.5;
          for (const m of z.monsters.values()) if (m.target === p) { m.target = helpers[0]; }
          for (const h of helpers) this.sendTo(h, { t: 'reviving', name: p.name, prog: 1 });
          z.emit(p.x, p.y, ['fx', 'revive', +p.x.toFixed(1), +p.y.toFixed(1)]);
          z.emit(p.x, p.y, ['snd', 'revive', +p.x.toFixed(1), +p.y.toFixed(1)]);
          this.sendTo(p, { t: 'revived', by: helpers[0].name });
          this.broadcastChat(null, `${helpers[0].name} pulled ${p.name} back from the dark.`, 'sys', z);
        }
      } else p.reviveProg = Math.max(0, (p.reviveProg || 0) - dt);
      return;
    }
    // regen
    const s = p.stats;
    const inCombat = now - (p.lastHurt || -99) < 4;
    let hr = s.hpRegen * (inCombat ? 1 : 3) + (p.inTown ? s.maxHp * 0.1 : 0);
    if (p.hot && p.hot.until > now) hr += p.hot.per;
    p.hp = Math.min(s.maxHp, p.hp + hr * dt);
    p.mp = Math.min(s.maxMp, p.mp + (s.mpRegen + (p.inTown ? s.maxMp * 0.1 : 0)) * dt);
    if (p.burnUntil > now) {
      p.burnAcc = (p.burnAcc || 0) + (2 * Math.max(1, z.def.level) + 1) * dt;
      if (p.burnAcc >= 3 || (p.burnAcc > 0 && now >= (p.burnNext || 0))) { const a = p.burnAcc; p.burnAcc = 0; p.burnNext = now + 0.5; z.hitPlayer(p, a, 'fire', null, { dot: true }); if (p.dead) return; }
    }
    // potion effect over time
    if (p.potHp && p.potHp.until > now) p.hp = Math.min(s.maxHp, p.hp + p.potHp.per * dt);
    if (p.potMp && p.potMp.until > now) p.mp = Math.min(s.maxMp, p.mp + p.potMp.per * dt);
    // recall channel
    if (p.recallAt && now >= p.recallAt) {
      p.recallAt = 0;
      if (!p.inTown) {
        p.ret = { zone: z.id, x: p.x, y: p.y };
        const t = this.zones.town;
        z.emit(p.x, p.y, ['fx', 'waypoint', +p.x.toFixed(1), +p.y.toFixed(1)]);
        this.enterZone(p, t, t.map.waypoint.x + rnd.range(-2, 2), t.map.waypoint.y + 2.5);
        this.sendChar(p);
      }
    }
    // track velocity for monster leading
    if (p.px !== undefined) { p.vx = (p.x - p.px) / dt; p.vy = (p.y - p.py) / dt; }
    p.px = p.x; p.py = p.y;
  }

  // ---------------- messages ----------------
  handle(p, msg) {
    const now = this.now;
    // rate limit: token bucket
    p.msgTokens = Math.min(80, p.msgTokens + (now - p.msgT) * 50); p.msgT = now;
    if (p.msgTokens < 1) return;
    p.msgTokens -= 1;
    const z = p.zone;
    if (!z) return;
    switch (msg.t) {
      case 'mv': return this.onMove(p, msg);
      case 'sk': {
        if (typeof msg.id !== 'string') return;
        const why = useSkill(z, p, msg.id, +msg.x, +msg.y);
        if (why) { this.sendTo(p, { t: 'nope', id: msg.id, why }); if (why === 'busy' || why === 'Stunned') this.forcePos(p, true); }
        return;
      }
      case 'pick': return this.onPick(p, msg.id | 0);
      case 'equip': return this.onEquip(p, msg.idx | 0, msg.slot);
      case 'unequip': return this.onUnequip(p, String(msg.slot));
      case 'drop': return this.onDrop(p, msg.idx | 0);
      case 'move': return this.onInvMove(p, msg.from | 0, msg.to | 0);
      case 'sell': return this.onSell(p, msg.idx | 0);
      case 'buy': return this.onBuy(p, msg);
      case 'gamble': return this.onGamble(p, String(msg.base));
      case 'reforge': return this.onReforge(p, msg.idx | 0);
      case 'stash': return this.onStash(p, String(msg.from), msg.idx | 0);
      case 'pot': return this.onPotion(p, msg.k === 'mp' ? 'mp' : 'hp');
      case 'learn': return this.onLearn(p, String(msg.id));
      case 'talent': return this.onTalent(p, msg.tier | 0, msg.pick | 0);
      case 'bar': if (Array.isArray(msg.bar) && msg.bar.length <= 6) { p.bar = msg.bar.map(x => (typeof x === 'string' && Object.hasOwn(SKILLS, x) && SKILLS[x].cls === p.cls ? x : null)); this.markDirty(p); } return;
      case 'wp': return this.onWaypoint(p, String(msg.to));
      case 'exit': return this.onExit(p);
      case 'recall': return this.onRecall(p);
      case 'respawn': return this.onRespawn(p);
      case 'chat': return this.onChat(p, msg);
      case 'party': return this.onParty(p, msg);
      case 'trade': return this.onTrade(p, msg);
      case 'inspect': return this.onInspect(p, msg.id | 0);
      case 'npc': return this.onNpc(p, msg.id | 0);
      case 'ping': return this.sendTo(p, { t: 'pong', c: msg.c });
      case 'roll': return this.onRoll(p);
      case 'emote': if (now - (p.emoteT || 0) > 1.5) { p.emoteT = now; z.emit(p.x, p.y, ['mcast', p.id, 'emote', 1.2]); } return;
    }
  }

  onMove(p, msg) {
    const x = +msg.x, y = +msg.y;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    p.lastSeq = msg.s | 0;
    const z = p.zone;
    const now = this.now;
    if (p.dead || p.forced) return;
    if (p.stunUntil > now || p.rootUntil > now) { if (Math.hypot(x - p.x, y - p.y) > 0.05) this.forcePos(p, true); return; }
    if (now < p.busyUntil - 0.12) { if (Math.hypot(x - p.x, y - p.y) > 0.3) this.forcePos(p, true); return; }
    const sp = this.curSpeed(p);
    p.budget = Math.min(p.budget + (now - p.budgetT) * sp * 1.12, sp * 0.5 + 0.5);
    p.budgetT = now;
    let dx = x - p.x, dy = y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 1e-4) return;
    let nx = x, ny = y, corrected = false;
    if (d > p.budget + 0.05) {
      const k = Math.max(0, p.budget) / d;
      nx = p.x + dx * k; ny = p.y + dy * k; corrected = true;
      p.speedViolations = (p.speedViolations || 0) + 1;
    }
    // walls: path must be clear and destination free
    if (!z.grid.los(p.x, p.y, nx, ny, 0) || !z.grid.free(nx, ny, 0.3)) {
      const [sx, sy] = z.grid.moveCircle(p.x, p.y, nx - p.x, ny - p.y, 0.4);
      nx = sx; ny = sy; corrected = true;
    }
    const moved = Math.hypot(nx - p.x, ny - p.y);
    p.budget -= moved;
    if (moved > 0.001) p.facing = Math.atan2(ny - p.y, nx - p.x);
    p.x = nx; p.y = ny;
    if (p.recallAt && moved > 0.2) { p.recallAt = 0; this.sendTo(p, { t: 'recall', state: 'cancel' }); }
    if (corrected && Math.hypot(nx - x, ny - y) > 0.25) this.forcePos(p);
    // exits are taken explicitly; town gate auto-exits
  }

  freeSlot(arr) { return arr.findIndex(x => !x); }

  onPick(p, id) {
    const z = p.zone;
    const g = z.items.get(id);
    if (!g || p.dead) return;
    if (!!g.filmOnly !== !!p.film) return this.sendTo(p, { t: 'nope', why: 'That belongs to someone else' });
    if (Math.hypot(g.x - p.x, g.y - p.y) > 3) return this.sendTo(p, { t: 'nope', why: 'Too far away' });
    if (g.gold) { p.gold += g.gold; z.items.delete(id); this.sendTo(p, { t: 'got', gold: g.gold }); this.charChanged(p); p.lootCount = (p.lootCount || 0) + 1; return; }
    if (g.potion) {
      if (p.potions[g.potion] >= POTION_MAX) return this.sendTo(p, { t: 'nope', why: 'Your belt is full' });
      p.potions[g.potion]++; z.items.delete(id); this.sendTo(p, { t: 'got', potion: g.potion }); this.charChanged(p); p.lootCount = (p.lootCount || 0) + 1; return;
    }
    const slot = this.freeSlot(p.inv);
    if (slot < 0) return this.sendTo(p, { t: 'nope', why: 'Your pack is full' });
    p.inv[slot] = g.item;
    z.items.delete(id);
    p.lootCount = (p.lootCount || 0) + 1;
    this.sendTo(p, { t: 'got', item: g.item });
    if (g.item.rarity >= 3) this.broadcastChat(null, `${p.name} found ${g.item.name}!`, 'loot', null, g.item);
    this.charChanged(p);
  }

  canEquip(p, it, slot) {
    const b = BASES[it.base];
    if (!b) return 'Unknown item';
    if ((it.req || 1) > p.level) return `Requires level ${it.req}`;
    if (b.slot === 'ring') { if (slot !== 'ring1' && slot !== 'ring2') return 'Wrong slot'; }
    else if (b.slot !== slot) return 'Wrong slot';
    return null;
  }

  onEquip(p, idx, wantSlot) {
    const it = p.inv[idx];
    if (!it || p.trade) return;
    const b = BASES[it.base];
    let slot = b.slot === 'ring' ? (SLOTS.includes(wantSlot) && wantSlot.startsWith('ring') ? wantSlot : (!p.equip.ring1 ? 'ring1' : !p.equip.ring2 ? 'ring2' : 'ring1')) : b.slot;
    const why = this.canEquip(p, it, slot);
    if (why) return this.sendTo(p, { t: 'nope', why });
    // two-hand handling
    if (slot === 'offhand' && p.equip.weapon && BASES[p.equip.weapon.base].twoHand) return this.sendTo(p, { t: 'nope', why: 'Your weapon needs both hands' });
    const prev = p.equip[slot] || null;
    p.inv[idx] = prev;
    p.equip[slot] = it;
    if (slot === 'weapon' && b.twoHand && p.equip.offhand) {
      const f = this.freeSlot(p.inv);
      if (f < 0) { p.equip[slot] = prev; p.inv[idx] = it; return this.sendTo(p, { t: 'nope', why: 'No room for your off-hand' }); }
      p.inv[f] = p.equip.offhand; p.equip.offhand = null;
    }
    this.charChanged(p, true);
    this.sendTo(p, { t: 'snd', name: 'equip' });
  }
  onUnequip(p, slot) {
    if (!SLOTS.includes(slot) || !p.equip[slot] || p.trade) return;
    const f = this.freeSlot(p.inv);
    if (f < 0) return this.sendTo(p, { t: 'nope', why: 'Your pack is full' });
    p.inv[f] = p.equip[slot]; p.equip[slot] = null;
    this.charChanged(p, true);
  }
  onInvMove(p, from, to) {
    if (p.trade || from < 0 || to < 0 || from >= INV_SIZE || to >= INV_SIZE) return;
    [p.inv[from], p.inv[to]] = [p.inv[to], p.inv[from]];
    this.charChanged(p);
  }
  onDrop(p, idx) {
    const it = p.inv[idx];
    if (!it || p.film || p.trade) return;
    p.inv[idx] = null;
    p.zone.dropItem({ item: it }, p.x, p.y, 1);
    this.charChanged(p);
  }
  nearRole(p, role) {
    for (const n of p.zone.npcs.values()) if (n.role === role && Math.hypot(n.x - p.x, n.y - p.y) < 5) return n;
    return null;
  }
  onSell(p, idx) {
    const it = p.inv[idx];
    if (!it || p.film || p.trade) return;
    if (!this.nearRole(p, 'merchant') && !this.nearRole(p, 'smith') && !this.nearRole(p, 'curio')) return this.sendTo(p, { t: 'nope', why: 'Find a trader in town' });
    const v = itemValue(it);
    p.inv[idx] = null; p.gold += v;
    this.sendTo(p, { t: 'snd', name: 'gold_sell' });
    this.charChanged(p);
  }
  shopFor(p) {
    if (p.shop && p.shop.until > this.now && p.shop.level === p.level) return p.shop;
    const items = [];
    for (let i = 0; i < 8; i++) { const it = makeItem({ ilvl: Math.max(1, p.level), rarity: i < 5 ? 1 : 2, cls: p.cls }); it.price = itemValue(it) * 4; items.push(it); }
    p.shop = { until: this.now + 240, level: p.level, items };
    return p.shop;
  }
  onBuy(p, msg) {
    if (p.film || p.trade) return;
    if (!this.nearRole(p, 'merchant') && !this.nearRole(p, 'smith')) return this.sendTo(p, { t: 'nope', why: 'Find a trader in town' });
    if (msg.what === 'hp' || msg.what === 'mp') {
      const k = msg.what;
      const n = Math.max(1, Math.min(POTION_MAX, msg.n | 0 || 1));
      let bought = 0;
      while (bought < n && p.potions[k] < POTION_MAX && p.gold >= POTION_PRICE[k]) { p.gold -= POTION_PRICE[k]; p.potions[k]++; bought++; }
      if (!bought) return this.sendTo(p, { t: 'nope', why: p.potions[k] >= POTION_MAX ? 'Belt is full' : 'Not enough gold' });
      this.sendTo(p, { t: 'snd', name: 'gold_sell' });
      return this.charChanged(p);
    }
    const shop = this.shopFor(p);
    const i = msg.idx | 0;
    const it = shop.items[i];
    if (!it) return;
    if (p.gold < it.price) return this.sendTo(p, { t: 'nope', why: 'Not enough gold' });
    const f = this.freeSlot(p.inv);
    if (f < 0) return this.sendTo(p, { t: 'nope', why: 'Your pack is full' });
    p.gold -= it.price;
    const copy = { ...it }; delete copy.price;
    p.inv[f] = copy;
    shop.items.splice(i, 1);
    this.sendTo(p, { t: 'shop', items: shop.items });
    this.charChanged(p);
  }
  gambleCost(p) { return 100 + p.level * 45; }
  onGamble(p, base) {
    if (p.film || p.trade) return;
    if (!this.nearRole(p, 'curio')) return this.sendTo(p, { t: 'nope', why: 'Find Veiled Ysolde' });
    if (!Object.hasOwn(BASES, base)) return;
    const cost = this.gambleCost(p);
    if (p.gold < cost) return this.sendTo(p, { t: 'nope', why: 'Not enough gold' });
    const f = this.freeSlot(p.inv);
    if (f < 0) return this.sendTo(p, { t: 'nope', why: 'Your pack is full' });
    p.gold -= cost;
    const rar = rnd.weighted([[1, 60], [2, 28], [3, 9], [4, 3]]);
    const it = rar === 4 ? (() => { const u = UNIQUES.filter(u => u.base === base && !u.bossOnly && u.ilvl <= p.level + 1); return u.length ? makeUnique(rnd.pick(u), p.level) : makeItem({ ilvl: p.level + 1, rarity: 3, base, cls: p.cls }); })() : makeItem({ ilvl: p.level + 1, rarity: rar, base, cls: p.cls });
    p.inv[f] = it;
    this.sendTo(p, { t: 'got', item: it, gamble: 1 });
    if (it.rarity >= 3) this.broadcastChat(null, `${p.name} gambled a ${it.name}!`, 'loot', null, it);
    this.charChanged(p);
  }
  onReforge(p, idx) {
    if (p.film || p.trade) return;
    if (!this.nearRole(p, 'smith')) return this.sendTo(p, { t: 'nope', why: 'Find Harrow the Smith' });
    const it = p.inv[idx];
    if (!it || it.rarity < 1 || it.rarity > 3) return this.sendTo(p, { t: 'nope', why: 'Only Charmed, Rare and Fabled items can be reforged' });
    const cost = Math.round(itemValue(it) * 1.5 + 20);
    if (p.gold < cost) return this.sendTo(p, { t: 'nope', why: `Reforging costs ${cost} gold` });
    p.gold -= cost;
    const n = makeItem({ ilvl: it.ilvl, rarity: it.rarity, base: it.base, cls: p.cls });
    n.tier = it.tier; if (it.dmg) n.dmg = it.dmg; n.req = it.req;
    p.inv[idx] = n;
    this.sendTo(p, { t: 'got', item: n, reforge: 1 });
    this.charChanged(p);
  }
  onStash(p, from, idx) {
    if (p.film || p.trade) return;
    const st = p.zone.map.stash;
    if (!st || Math.hypot(st.x - p.x, st.y - p.y) > 5) return this.sendTo(p, { t: 'nope', why: 'Too far from your stash' });
    const src = from === 'stash' ? p.stash : p.inv;
    const dst = from === 'stash' ? p.inv : p.stash;
    if (!src[idx]) return;
    const f = this.freeSlot(dst);
    if (f < 0) return this.sendTo(p, { t: 'nope', why: 'No room' });
    dst[f] = src[idx]; src[idx] = null;
    this.charChanged(p);
  }
  onPotion(p, k) {
    if (p.dead || p.potions[k] <= 0) return;
    if ((p.potCd || 0) > this.now) return;
    p.potCd = this.now + 0.8;
    p.potions[k]--;
    const s = p.stats;
    if (k === 'hp') { p.hp = Math.min(s.maxHp, p.hp + s.maxHp * 0.35); p.potHp = { per: s.maxHp * 0.25 / 2, until: this.now + 2 }; }
    else { p.mp = Math.min(s.maxMp, p.mp + s.maxMp * 0.4); p.potMp = { per: s.maxMp * 0.2 / 2, until: this.now + 2 }; }
    p.zone.emit(p.x, p.y, ['fx', k === 'hp' ? 'potion_hp' : 'potion_mp', +p.x.toFixed(1), +p.y.toFixed(1)]);
    this.charChanged(p);
  }
  onLearn(p, id) {
    if (!Object.hasOwn(SKILLS, id)) return;
    const sk = SKILLS[id];
    if (!sk || sk.cls !== p.cls || p.skillPoints <= 0) return;
    if (sk.unlock > p.level) return this.sendTo(p, { t: 'nope', why: `Unlocks at level ${sk.unlock}` });
    if ((p.skills[id] || 0) >= MAX_SKILL_RANK) return;
    p.skills[id] = (p.skills[id] || 0) + 1;
    p.skillPoints--;
    this.charChanged(p);
  }
  onTalent(p, tier, pick) {
    const lv = TALENT_LEVELS[tier];
    if (lv === undefined || p.level < lv || p.talents.length !== tier || (pick !== 0 && pick !== 1)) return;
    p.talents.push(TALENTS[p.cls][tier][pick].id);
    this.charChanged(p, true);
  }
  onWaypoint(p, to) {
    const z = p.zone;
    if (p.forced) return;
    const wp = z.map.waypoint;
    if (p.dead || Math.hypot(wp.x - p.x, wp.y - p.y) > 5) return this.sendTo(p, { t: 'nope', why: 'Stand on a waypoint' });
    if (to === 'return') {
      if (!p.ret || !this.zones[p.ret.zone]) return this.sendTo(p, { t: 'nope', why: 'Nowhere to return to' });
      const r = p.ret; p.ret = null;
      this.enterZone(p, this.zones[r.zone], r.x, r.y);
      p.invulnUntil = this.now + 3; // a moment to get your bearings
      this.sendChar(p);
      return;
    }
    if (!Object.hasOwn(this.zones, to) || !p.waypoints.includes(to)) return this.sendTo(p, { t: 'nope', why: 'Not attuned to that waypoint' });
    const t = this.zones[to];
    z.emit(p.x, p.y, ['fx', 'waypoint', +p.x.toFixed(1), +p.y.toFixed(1)]);
    this.enterZone(p, t, t.map.waypoint.x + rnd.range(-1.5, 1.5), t.map.waypoint.y + 2);
  }
  onExit(p) {
    if (p.dead || p.forced) return;
    const z = p.zone;
    for (const e of z.map.exits) {
      if (Math.hypot(e.x - p.x, e.y - p.y) < e.r + 2.5) {
        const t = this.zones[e.to];
        let x, y;
        const back = t.map.exits.find(x2 => x2.to === z.id);
        if (back) { const [ax, ay] = [t.map.spawn.x, t.map.spawn.y]; const a = Math.atan2(ay - back.y, ax - back.x); x = back.x + Math.cos(a) * (back.r + 2.5); y = back.y + Math.sin(a) * (back.r + 2.5); }
        else { x = t.map.spawn.x; y = t.map.spawn.y; }
        this.enterZone(p, t, x, y);
        return;
      }
    }
  }
  onRecall(p) {
    if (p.dead || p.inTown || p.forced) return;
    p.recallAt = this.now + 1.6;
    this.sendTo(p, { t: 'recall', state: 'start', dur: 1.6 });
    p.zone.emit(p.x, p.y, ['fx', 'waypoint', +p.x.toFixed(1), +p.y.toFixed(1)]);
  }
  onRespawn(p) {
    if (!p.dead || this.now - p.deadAt < 1.5) return;
    p.dead = false; p.hp = p.stats.maxHp; p.mp = p.stats.maxMp; p.gloomStacks = 0;
    // the Keeper sends you back out with at least two draughts, and the waypoint remembers where you fell
    if (p.potions.hp < 2) { p.potions.hp = 2; this.sendTo(p, { t: 'msg', text: 'Keeper Aldous presses two healing draughts into your hands.', kind: 'good' }); }
    p.ret = p.fellAt && p.fellAt.zone !== 'town' ? p.fellAt : null;
    p.fellAt = null;
    const t = this.zones.town;
    this.enterZone(p, t, t.map.spawn.x + rnd.range(-2, 2), t.map.spawn.y + rnd.range(0, 2));
    this.sendChar(p);
  }

  giveXp(p, xp) {
    if (p.level >= MAX_LEVEL || p.dead) return;
    p.xp += xp;
    let lv = false;
    while (p.level < MAX_LEVEL && p.xp >= xpToNext(p.level)) {
      p.xp -= xpToNext(p.level); p.level++; p.skillPoints++; lv = true;
    }
    if (lv) {
      this.recompute(p);
      p.hp = p.stats.maxHp; p.mp = p.stats.maxMp;
      p.zone.emit(p.x, p.y, ['lvl', p.id, p.level]);
      this.sendChar(p);
      if (p.level % 5 === 0) this.broadcastChat(null, `${p.name} has reached level ${p.level}.`, 'sys');
    }
    this.markDirty(p);
  }

  killPlayer(p, src) {
    if (p.dead) return;
    p.dead = true; p.deadAt = this.now; p.hp = 0; p.deaths = (p.deaths || 0) + 1; p.recallAt = 0; p.reviveProg = 0; p.forced = null;
    if (p.zone && !p.zone.def.safe) p.fellAt = { zone: p.zone.id, x: p.x, y: p.y };
    const lost = Math.floor(p.gold * 0.05);
    p.gold -= lost;
    p.zone.emit(p.x, p.y, ['die', p.id, src ? src.id : 0]);
    this.sendTo(p, { t: 'dead', by: src ? src.name : 'the dark', lost });
    for (const m of p.zone.monsters.values()) if (m.target === p) m.target = null;
    this.markDirty(p);
  }

  onBossKilled(z, m, killer) {
    const names = [...z.players].filter(p => Math.hypot(p.x - m.x, p.y - m.y) < 30).map(p => { p.bossKills = (p.bossKills || 0) + 1; p.ver++; this.markDirty(p); return p.name; });
    z.emit(m.x, m.y, ['fx', 'b_death', +m.x.toFixed(1), +m.y.toFixed(1)]);
    z.emit(m.x, m.y, ['snd', 'boss_die', +m.x.toFixed(1), +m.y.toFixed(1)]);
    for (const o of z.objects.values()) if (o.kind === 'brazier') { o.lit = true; o.progress = 0; o.ver++; }
    for (const o of z.monsters.values()) if (o.spawnedBy === m && !o.dead) z.killMonster(o, null);
    this.broadcastChat(null, `The Pale Matriarch has fallen to ${names.join(', ') || 'someone'}! Light returns to the Cathedral... for now.`, 'boss');
    this.wickFlareUntil = Date.now() + 90000;
    for (const p of this.players.values()) this.sendTo(p, { t: 'flare', secs: 90 });
    z.boss.mon = null; z.boss.deadAt = this.now;
    setTimeout(() => z.monsters.delete(m.id), 15000);
  }

  announceZone(z, text) { for (const p of z.players) this.sendTo(p, { t: 'announce', text }); }

  // ---------------- chat ----------------
  broadcastChat(from, text, ch = 'all', zoneOnly = null, item = null) {
    const msg = JSON.stringify({ t: 'chat', from: from ? from.name : null, fromId: from ? from.id : 0, cls: from ? from.cls : null, text, ch, item });
    for (const p of this.players.values()) if (!zoneOnly || p.zone === zoneOnly) this.sendTo(p, msg);
  }
  onChat(p, msg) {
    let text = String(msg.text || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 200);
    if (!text) return;
    if (this.now - p.chatT < 0.6) return this.sendTo(p, { t: 'msg', text: 'You are talking too fast.', kind: 'err' });
    p.chatT = this.now;
    let item = null;
    if (msg.link !== undefined) {
      const l = msg.link;
      if (typeof l === 'string' && SLOTS.includes(l) && p.equip[l]) item = p.equip[l];
      else if (Number.isInteger(l) && p.inv[l]) item = p.inv[l];
    }
    if (process.env.WICK_DEV && text.startsWith('/dev ')) {
      // developer testing only (never enabled by ./run): /dev lvl 10 | /dev wp | /dev gold 1000 | /dev item 4
      const [, cmd, arg] = text.split(' ');
      if (cmd === 'lvl') { p.level = Math.max(1, Math.min(30, +arg || 1)); p.skillPoints += 10; this.recompute(p); }
      if (cmd === 'wp') p.waypoints = ['town', 'fields', 'mire', 'vaults', 'cathedral'];
      if (cmd === 'gold') p.gold += +arg || 0;
      if (cmd === 'item') { const f = this.freeSlot(p.inv); if (f >= 0) p.inv[f] = makeItem({ ilvl: p.level, rarity: +arg || 2, cls: p.cls }); }
      this.charChanged(p, true);
      return;
    }
    if (text.startsWith('/p ')) {
      text = text.slice(3);
      if (!p.party) return this.sendTo(p, { t: 'msg', text: 'You are not in a party.', kind: 'err' });
      const m = JSON.stringify({ t: 'chat', from: p.name, fromId: p.id, cls: p.cls, text, ch: 'party', item });
      for (const o of p.party.members) this.sendTo(o, m);
    } else {
      this.broadcastChat(p, text, 'all', null, item);
      p.zone.emit(p.x, p.y, ['say', p.id, text.slice(0, 80)]);
    }
  }

  // ---------------- parties ----------------
  partyMembersNear(p, z, r, includeSelf = true) {
    if (!p.party) return includeSelf ? [p] : [];
    return p.party.members.filter(o => o.zone === z && (o !== p || includeSelf) && Math.hypot(o.x - p.x, o.y - p.y) <= r);
  }
  lightbearerNear(p, z) {
    if (!p.party) return p.stats.powers.has('lightbearer');
    return p.party.members.some(o => o.zone === z && o.stats.powers.has('lightbearer') && Math.hypot(o.x - p.x, o.y - p.y) < 8);
  }
  onParty(p, msg) {
    const op = msg.op;
    if (op === 'invite') {
      const o = this.players.get(msg.id | 0);
      if (!o || o === p) return;
      if (!!o.film !== !!p.film) return this.sendErr(p, 'They cannot join you.');
      if (o.party && o.party === p.party) return;
      if (p.party && p.party.members.length >= 6) return this.sendErr(p, 'Your party is full.');
      o.invites = o.invites || new Set(); o.invites.add(p.id);
      this.sendTo(o, { t: 'partyInv', from: p.id, name: p.name, cls: p.cls, lvl: p.level });
      this.sendTo(p, { t: 'msg', text: `Invited ${o.name} to your party.` });
    } else if (op === 'join') {
      const o = this.players.get(msg.id | 0);
      if (!o || !p.invites || !p.invites.has(o.id)) return;
      p.invites.delete(o.id);
      if (!!o.film !== !!p.film) return;
      this.leaveParty(p);
      if (!o.party) { o.party = { id: this.partyId++, members: [o] }; this.parties.set(o.party.id, o.party); o.ver++; }
      if (o.party.members.length >= 6) return this.sendErr(p, 'That party is full.');
      o.party.members.push(p); p.party = o.party; p.ver++;
      for (const m of p.party.members) this.sendTo(m, { t: 'msg', text: `${p.name} joined the party.`, kind: 'good' });
      this.sendPartyUpdates();
    } else if (op === 'leave') {
      this.leaveParty(p);
    } else if (op === 'decline') {
      const o = this.players.get(msg.id | 0);
      if (p.invites) p.invites.delete(msg.id | 0);
      if (o) this.sendTo(o, { t: 'msg', text: `${p.name} declined.` });
    }
  }
  leaveParty(p) {
    const pt = p.party;
    if (!pt) return;
    pt.members = pt.members.filter(o => o !== p);
    p.party = null; p.ver++;
    this.sendTo(p, { t: 'party', members: [] });
    for (const m of pt.members) this.sendTo(m, { t: 'msg', text: `${p.name} left the party.` });
    if (pt.members.length <= 1) { for (const m of pt.members) { m.party = null; m.ver++; this.sendTo(m, { t: 'party', members: [] }); } this.parties.delete(pt.id); }
    this.sendPartyUpdates();
  }
  sendPartyUpdates() {
    for (const pt of this.parties.values()) {
      const members = pt.members.map(o => ({ id: o.id, name: o.name, cls: o.cls, lvl: o.level, hp: Math.max(0, Math.round(o.hp / o.stats.maxHp * 100)), mp: Math.round(o.mp / o.stats.maxMp * 100), zone: o.zone ? o.zone.id : null, dead: o.dead ? 1 : 0, x: Math.round(o.x), y: Math.round(o.y) }));
      const msg = JSON.stringify({ t: 'party', members });
      for (const o of pt.members) this.sendTo(o, msg);
    }
  }

  // ---------------- trading ----------------
  onTrade(p, msg) {
    const op = msg.op;
    if (op === 'req') {
      const o = this.players.get(msg.id | 0);
      if (!o || o === p || o.zone !== p.zone || p.film || o.film) return this.sendErr(p, 'Cannot trade with them.');
      if (Math.hypot(o.x - p.x, o.y - p.y) > 10) return this.sendErr(p, 'Get closer to trade.');
      if (o.trade || p.trade) return this.sendErr(p, 'Already trading.');
      o.tradeReqs = o.tradeReqs || new Set(); o.tradeReqs.add(p.id);
      this.sendTo(o, { t: 'tradeReq', from: p.id, name: p.name });
      this.sendTo(p, { t: 'msg', text: `Asked ${o.name} to trade.` });
    } else if (op === 'accept') {
      const o = this.players.get(msg.id | 0);
      if (!o || !p.tradeReqs || !p.tradeReqs.has(o.id) || o.trade || p.trade || o.zone !== p.zone) return;
      p.tradeReqs.delete(o.id);
      const t = { a: o, b: p, ver: 1, offer: new Map([[o, { items: [], gold: 0, ok: false }], [p, { items: [], gold: 0, ok: false }]]) };
      o.trade = t; p.trade = t;
      this.sendTradeState(t);
    } else if (op === 'offer') {
      const t = p.trade; if (!t) return;
      const uids = Array.isArray(msg.items) ? msg.items.slice(0, 12).map(String) : [];
      const valid = uids.filter(u => p.inv.some(it => it && it.uid === u));
      const gold = Math.max(0, Math.min(p.gold, Math.floor(+msg.gold || 0)));
      const mine = t.offer.get(p);
      mine.items = [...new Set(valid)]; mine.gold = gold;
      t.ver++;
      for (const v of t.offer.values()) v.ok = false;
      this.sendTradeState(t);
    } else if (op === 'ok') {
      const t = p.trade; if (!t) return;
      if ((msg.ver | 0) !== t.ver) return this.sendTradeState(t); // accepted a stale offer
      t.offer.get(p).ok = true;
      this.sendTradeState(t);
      if ([...t.offer.values()].every(v => v.ok)) this.executeTrade(t);
    } else if (op === 'cancel') {
      if (p.trade) this.cancelTrade(p);
      else if (msg.id) { const o = this.players.get(msg.id | 0); if (p.tradeReqs) p.tradeReqs.delete(msg.id | 0); if (o) this.sendTo(o, { t: 'msg', text: `${p.name} declined to trade.` }); }
    }
  }
  sendTradeState(t) {
    for (const [me, other] of [[t.a, t.b], [t.b, t.a]]) {
      const mo = t.offer.get(me), oo = t.offer.get(other);
      const items = (pl, o) => o.items.map(u => pl.inv.find(it => it && it.uid === u)).filter(Boolean);
      this.sendTo(me, { t: 'trade', state: { ver: t.ver, with: other.name, withId: other.id, mine: { items: items(me, mo), gold: mo.gold, ok: mo.ok }, theirs: { items: items(other, oo), gold: oo.gold, ok: oo.ok } } });
    }
  }
  cancelTrade(p) {
    const t = p.trade; if (!t) return;
    t.a.trade = null; t.b.trade = null;
    this.sendTo(t.a, { t: 'trade', state: null }); this.sendTo(t.b, { t: 'trade', state: null });
    this.sendTo(t.a, { t: 'msg', text: 'Trade cancelled.' }); this.sendTo(t.b, { t: 'msg', text: 'Trade cancelled.' });
  }
  executeTrade(t) {
    const { a, b } = t;
    const oa = t.offer.get(a), ob = t.offer.get(b);
    const take = (pl, o) => o.items.map(u => pl.inv.findIndex(it => it && it.uid === u));
    const ia = take(a, oa), ib = take(b, ob);
    if (ia.some(i => i < 0) || ib.some(i => i < 0) || a.gold < oa.gold || b.gold < ob.gold || a.zone !== b.zone) return this.cancelTrade(a);
    const freeA = a.inv.filter(x => !x).length + ia.length, freeB = b.inv.filter(x => !x).length + ib.length;
    if (freeA < ib.length || freeB < ia.length) { this.sendErr(a, 'Not enough room in a pack.'); this.sendErr(b, 'Not enough room in a pack.'); return this.cancelTrade(a); }
    const itemsA = ia.map(i => a.inv[i]), itemsB = ib.map(i => b.inv[i]);
    ia.forEach(i => a.inv[i] = null); ib.forEach(i => b.inv[i] = null);
    for (const it of itemsB) a.inv[this.freeSlot(a.inv)] = it;
    for (const it of itemsA) b.inv[this.freeSlot(b.inv)] = it;
    a.gold += ob.gold - oa.gold; b.gold += oa.gold - ob.gold;
    a.trade = null; b.trade = null;
    this.saveNow(a); this.saveNow(b);
    for (const pl of [a, b]) { this.sendTo(pl, { t: 'trade', state: null }); this.sendTo(pl, { t: 'msg', text: 'Trade complete.', kind: 'good' }); this.sendTo(pl, { t: 'snd', name: 'trade_done' }); this.charChanged(pl); }
  }

  onInspect(p, id) {
    const o = this.players.get(id);
    if (!o) return;
    const s = o.stats;
    this.sendTo(p, { t: 'inspect', id: o.id, name: o.name, cls: o.cls, level: o.level, equip: o.equip, kills: o.kills, bossKills: o.bossKills || 0, stats: { maxHp: s.maxHp, armor: s.armor, dmg: s.dmg, spell: s.spell, crit: s.crit } });
  }

  // The Roll of Lamplighters: who is online, and the greatest characters ever saved
  refreshHall() {
    if (this.hallBusy) return;
    this.hallBusy = true;
    fs.promises.readdir(this.charDir).then(async (files) => {
      const out = [];
      for (const f of files.filter(f => f.endsWith('.json')).slice(0, 5000)) {
        try { const c = JSON.parse(await fs.promises.readFile(path.join(this.charDir, f), 'utf8')); if (c.bot) continue; out.push({ name: c.name, cls: c.cls, level: c.level, bossKills: c.bossKills || 0, kills: c.kills || 0 }); } catch {}
      }
      out.sort((a, b) => b.level - a.level || b.bossKills - a.bossKills || b.kills - a.kills);
      this.hall = out.slice(0, 12);
    }).catch(() => {}).finally(() => { this.hallBusy = false; this.hallT = this.now; });
  }
  onRoll(p) {
    if (!this.hall || this.now - (this.hallT || -99) > 30) this.refreshHall();
    const online = [...this.players.values()].filter(o => !o.film || p.film).slice(0, 80).map(o => ({ id: o.id, name: o.name, cls: o.cls, level: o.level, zone: o.zone ? o.zone.def.name : '', party: o.party ? o.party.members.length : 0, bossKills: o.bossKills || 0 }));
    online.sort((a, b) => b.level - a.level);
    this.sendTo(p, { t: 'roll', online, hall: this.hall || [] });
  }

  onNpc(p, id) {
    const n = p.zone.npcs.get(id);
    if (!n || Math.hypot(n.x - p.x, n.y - p.y) > 5) return;
    const out = { t: 'npc', id, role: n.role, name: n.name };
    if (n.role === 'merchant' || n.role === 'smith') out.shop = this.shopFor(p).items;
    if (n.role === 'curio') out.gambleCost = this.gambleCost(p);
    this.sendTo(p, out);
  }
}
