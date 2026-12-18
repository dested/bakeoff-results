import { getClass, LEVEL_CAP, xpToNext } from '../shared/classes.js';
import { ZONE_ORDER, ZONES, getZone, collideCircle } from '../shared/zones.js';
import { computeStats, emptyEquipment, RARITIES, RARITY_INDEX, EQUIP_SLOTS, itemScore } from '../shared/items.js';
import {
  tickZoneCombat, castSkill, initZoneCombat, respawnPlayer, pickupLoot, emitFx, fxTo,
  playerSpeed, hasBuff, getBuff, stunMonster
} from './combat.js';
import {
  clamp, rand, randInt, r1, r2, dist, token, sanitizeText, validName, validClass
} from './util.js';

const POTION_COST = 18;
const PARTY_MAX = 5;

function defaultVisual(cls) {
  const w = cls === 'embercaller' ? 'staff' : cls === 'nightblade' ? 'daggers' : 'sword';
  const a = cls === 'embercaller' ? 'robe' : cls === 'nightblade' ? 'light' : 'medium';
  return [w, 0, a, 0, '', 0, '', 0];
}

function makeVisual(p) {
  const eq = p.equipment || {};
  const w = eq.weapon ? eq.weapon.art : (p.cls === 'embercaller' ? 'staff' : p.cls === 'nightblade' ? 'daggers' : 'sword');
  const wr = eq.weapon ? (RARITY_INDEX[eq.weapon.rarity] ?? 0) + 1 : 0;
  const a = eq.armor ? eq.armor.art : (p.cls === 'embercaller' ? 'robe' : p.cls === 'nightblade' ? 'light' : 'medium');
  const ar = eq.armor ? (RARITY_INDEX[eq.armor.rarity] ?? 0) + 1 : 0;
  const h = eq.helm ? eq.helm.art : '';
  const hr = eq.helm ? (RARITY_INDEX[eq.helm.rarity] ?? 0) + 1 : 0;
  const t = eq.trinket ? eq.trinket.art : '';
  const tr = eq.trinket ? (RARITY_INDEX[eq.trinket.rarity] ?? 0) + 1 : 0;
  return [w, wr, a, ar, h, hr, t, tr];
}

function starterItems(cls) {
  const stamp = token(4);
  const wInfo = {
    warden: { base: 'Hearthbound Longsword', art: 'sword', power: 5.5 },
    embercaller: { base: 'Acolyte Cinderwood Staff', art: 'staff', power: 5.5 },
    nightblade: { base: 'Twin Trail Daggers', art: 'daggers', power: 5.5 }
  }[cls];
  const aArt = cls === 'embercaller' ? 'robe' : cls === 'nightblade' ? 'light' : 'medium';
  const weapon = {
    id: 'w_' + stamp, base: wInfo.base, name: wInfo.base, slot: 'weapon', rarity: 'common', ilvl: 1, cls, art: wInfo.art,
    stats: { power: wInfo.power }, value: 2, unique: null
  };
  const armor = {
    id: 'a_' + stamp, base: "Wayfarer's Jerkin", name: "Wayfarer's Jerkin", slot: 'armor', rarity: 'common', ilvl: 1, cls: null, art: aArt,
    stats: { armor: cls === 'embercaller' ? 4 : 7, maxHp: 8 }, value: 2, unique: null
  };
  return { weapon, armor };
}

export class Game {
  constructor(store) {
    this.store = store;
    this.chars = store.chars;
    this.names = new Map();
    for (const c of this.chars.values()) this.names.set(c.name.toLowerCase(), c.cid);
    this.players = new Map();
    this.seq = Math.floor(Math.random() * 100000);
    this.parties = new Map();
    this.partyByCid = new Map();
    this.invites = new Map();
    this.trades = new Map();
    this.tradeReqs = new Map();
    this.partySeq = 0;
    this.dirty = false;
    this.lastSave = Date.now();
    this.lastTick = performance.now();
    this.ticking = false;
    this.tickCount = 0;
    this.startedAt = Date.now();
    this.onFilmJoin = null;
    this.zones = {};
    for (const id of ZONE_ORDER) {
      const zs = {
        id, def: ZONES[id], players: new Map(), monsters: new Map(), projectiles: new Map(), loot: new Map(),
        telegraphs: new Map(), pools: new Map(), delayed: [], respawns: [], campDefs: new Map(), bossId: null
      };
      this.zones[id] = zs;
      initZoneCombat(this, zs);
    }
    this.timer = setInterval(() => this.tick(), 50);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  nextId(prefix) {
    this.seq++;
    return prefix + this.seq.toString(36);
  }

  markDirty() { this.dirty = true; }

  humansOnline() {
    let n = 0;
    for (const p of this.players.values()) if (!p.bot) n++;
    return n;
  }

  // ---------------------------------------------------------------- persistence
  serializeChar(p) {
    return {
      cid: p.cid, token: p.token, name: p.name, cls: p.cls, level: p.level, xp: p.xp, gold: p.gold, potions: p.potions,
      inventory: p.inventory, equipment: p.equipment, talents: p.talents, pending: p.pending, zone: p.zone,
      x: p.x, y: p.y, hp: p.alive ? Math.round(p.hp) : 0, flags: p.flags, createdAt: p.createdAt, lastSeen: Date.now(),
      playSeconds: Math.round((p.playSeconds || 0)), isBot: !!p.bot
    };
  }

  saveNow() {
    try {
      const chars = [];
      for (const p of this.chars.values()) chars.push(this.serializeChar(p));
      this.store.write({ version: 1, savedAt: Date.now(), chars });
      this.dirty = false;
      this.lastSave = Date.now();
    } catch (e) {
      console.error('save error', e);
    }
  }

  // ---------------------------------------------------------------- websocket entry points
  onConnection(ws) {
    ws.data = ws.data || {};
    ws.data.cid = null;
    ws.data.rate = { in: [], cast: [], chat: [] };
    ws.data.windowStart = Date.now();
    ws.data.msgCount = 0;
  }

  onClose(ws) {
    const cid = ws.data && ws.data.cid;
    if (!cid) return;
    const p = this.players.get(cid);
    if (p && p.ws === ws) {
      this.disconnectPlayer(p);
    }
  }

  onMessage(ws, raw) {
    try {
      if (typeof raw !== 'string') { if (raw && raw.byteLength > 8192) return; raw = raw.toString(); }
      if (raw.length > 6000) return;
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }
      if (!msg || typeof msg !== 'object' || typeof msg.t !== 'string') return;
      const now = Date.now();
      if (now - ws.data.windowStart > 1000) { ws.data.windowStart = now; ws.data.msgCount = 0; }
      ws.data.msgCount++;
      if (ws.data.msgCount > 300) return;
      if (!ws.data.cid) {
        if (msg.t === 'join') this.handleJoin(ws, msg);
        else if (msg.t === 'ping') this.sendWs(ws, { t: 'pong', t0: msg.t0, ts: now });
        return;
      }
      const p = this.players.get(ws.data.cid);
      if (!p || p.ws !== ws || !p.online) return;
      this.routeMessage(p, ws, msg, now);
    } catch (e) {
      console.error('message error', e);
    }
  }

  sendWs(ws, msg) {
    try { ws.send(JSON.stringify(msg)); } catch {}
  }

  send(p, msg) {
    if (!p || !p.online || !p.ws) return;
    try { p.ws.send(JSON.stringify(msg)); } catch {}
  }

  // ---------------------------------------------------------------- join / leave
  handleJoin(ws, msg) {
    const now = Date.now();
    let p = null;
    let created = false;
    const tok = typeof msg.token === 'string' && /^[a-f0-9]{16,64}$/i.test(msg.token) ? msg.token.toLowerCase() : null;
    if (tok) {
      for (const c of this.chars.values()) {
        if (c.token === tok) { p = c; break; }
      }
      if (!p) {
        this.sendWs(ws, { t: 'joinerr', code: 'token', text: 'That wayfarer record could not be found. Begin a new journey.' });
        return;
      }
    } else {
      const name = validName(msg.name);
      if (!name) {
        this.sendWs(ws, { t: 'joinerr', code: 'name', text: 'Names must be 2–14 letters, numbers, spaces, apostrophes or dashes, and begin with a letter.' });
        return;
      }
      const cls = validClass(msg.cls) ? msg.cls : null;
      if (!cls) {
        this.sendWs(ws, { t: 'joinerr', code: 'class', text: 'Choose a calling: Warden, Embercaller or Nightblade.' });
        return;
      }
      const lower = name.toLowerCase();
      if (this.names.has(lower)) {
        this.sendWs(ws, { t: 'joinerr', code: 'name', text: 'That name is already carried by another wayfarer. Choose another.' });
        return;
      }
      const starter = starterItems(cls);
      const cid = 'c' + token(6);
      p = {
        cid, token: token(18), name, cls, level: 1, xp: 0, gold: 12, potions: 2,
        inventory: [], equipment: { weapon: starter.weapon, armor: starter.armor, helm: null, boots: null, trinket: null },
        talents: {}, pending: [], zone: 'town', x: ZONES.town.spawn[0], y: ZONES.town.spawn[1],
        hp: 1, flags: { kills: 0, deaths: 0, bossKills: 0, created: now }, createdAt: now, playSeconds: 0,
        online: false, alive: true, partyId: null, tradeId: null, buffs: [], cdReady: {}, dryKills: 0
      };
      p.stats = computeStats(p.cls, p.level, p.equipment, p.talents);
      p.maxHp = p.stats.maxHp; p.maxRes = p.stats.maxRes; p.hp = p.maxHp; p.res = p.maxRes;
      p.vis = makeVisual(p);
      this.chars.set(cid, p);
      this.names.set(lower, cid);
      created = true;
      this.markDirty();
    }
    if (p.online && p.ws) {
      // take over an existing session
      const oldWs = p.ws;
      if (oldWs !== ws) {
        this.sendWs(oldWs, { t: 'kicked', text: 'Your wayfarer has been resumed in another window.' });
        oldWs.data.cid = null;
        try { oldWs.close(4001, 'session resumed'); } catch {}
      }
      this.detachPlayer(p);
    }
    this.bindPlayer(p, ws, !!msg.bot, !!msg.film, created);
  }

  detachPlayer(p) {
    const zs = this.zones[p.zone];
    if (zs) zs.players.delete(p.cid);
    this.removeFromParty(p, true);
    this.cancelTrade(p, 'Your partner departed.');
    this.invites.delete(p.cid);
    for (const [k, v] of Array.from(this.tradeReqs)) if (v.fromCid === p.cid || k === p.cid) this.tradeReqs.delete(k);
    p.online = false;
    p.ws = null;
    this.players.delete(p.cid);
  }

  bindPlayer(p, ws, isBot, isFilm, isNew) {
    const now = Date.now();
    ws.data.cid = p.cid;
    p.ws = ws;
    p.online = true;
    p.bot = isBot;
    p.film = isFilm;
    p.buffs = [];
    p.cdReady = {};
    p.shield = null;
    p.dance = null;
    p.invuln = 1.4;
    p.arriveGrace = Date.now() + 4000;
    p.input = { dx: 0, dy: 0, seq: 0 };
    p.ackSeq = 0;
    p.gateCooldown = 1500;
    p.lastCastAt = 0; p.lastMoveAt = 0; p.lastCombatAt = 0; p.lastHurtAt = 0;
    p.dotAcc = 0; p.poolAcc = 0; p.dotFx = 0.4; p.poolFx = 0.3;
    p.dryKills = 0; p.potionReady = 0; p.moving = false;
    p.alive = true; p.respawnAt = 0; p.deathAt = 0;
    p.partyId = null; p.tradeId = null;
    p.playSeconds = p.playSeconds || 0;
    p.flags = p.flags || { kills: 0, deaths: 0, bossKills: 0, created: now };
    p.talents = p.talents || {};
    p.pending = Array.isArray(p.pending) ? p.pending : [];
    p.inventory = Array.isArray(p.inventory) ? p.inventory : [];
    p.equipment = p.equipment || emptyEquipment();
    if (!p.token) p.token = token(18);
    // ensure equipment shape
    for (const s of EQUIP_SLOTS) if (!(s in p.equipment)) p.equipment[s] = null;
    if (!this.zones[p.zone]) p.zone = 'town';
    this.recalc(p);
    if (!(p.hp > 0)) {
      p.zone = 'town';
      p.x = ZONES.town.spawn[0]; p.y = ZONES.town.spawn[1];
      p.hp = Math.round(p.maxHp * 0.7);
    }
    p.hp = clamp(p.hp || p.maxHp, 1, p.maxHp);
    p.res = p.res === undefined || p.res === null ? p.maxRes : clamp(p.res, 0, p.maxRes);
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || p.zone === 'town' && p.x === 0) {
      p.x = ZONES.town.spawn[0]; p.y = ZONES.town.spawn[1];
    }
    [p.x, p.y] = collideCircle(p.zone, p.x, p.y, 16);
    // keep world bounds in case saved position is in an invalid spot
    const zs = this.zones[p.zone];
    zs.players.set(p.cid, p);
    this.players.set(p.cid, p);
    p.stats = computeStats(p.cls, p.level, p.equipment, p.talents);
    p.vis = makeVisual(p);
    this.send(p, {
      t: 'welcome', token: p.token, cid: p.cid, name: p.name, cls: p.cls, zone: p.zone, x: r1(p.x), y: r1(p.y),
      tm: now, online: this.players.size, humans: this.humansOnline(), version: 1, film: isFilm, created: !!isNew
    });
    this.sendState(p);
    if (!isBot) {
      this.broadcastWorld({ ch: 'sys', from: '', text: `${p.name} the ${getClass(p.cls).name} has arrived.`, tm: now, quietBots: true });
      emitFx(this, zs.id, { ty: 'join', id: p.cid, x: r1(p.x), y: r1(p.y), cls: p.cls, name: p.name });
    }
    if (isFilm && this.onFilmJoin) {
      try { this.onFilmJoin(p); } catch (e) { console.error('film join error', e); }
    }
    this.markDirty();
  }

  disconnectPlayer(p) {
    try {
      if (p.alive) { /* keep live position */ }
      this.detachPlayer(p);
      this.markDirty();
      this.saveNow();
      if (!p.bot) {
        const cls = getClass(p.cls);
        this.broadcastWorld({ ch: 'sys', from: '', text: `${p.name} the ${cls.name} has wandered on.`, tm: Date.now(), quietBots: true });
      }
    } catch (e) { console.error('disconnect error', e); }
  }

  recalc(p) {
    p.stats = computeStats(p.cls, p.level, p.equipment, p.talents);
    p.maxHp = p.stats.maxHp;
    p.maxRes = p.stats.maxRes;
    if (p.hp !== undefined) p.hp = Math.min(p.hp, p.maxHp);
    if (p.res !== undefined) p.res = Math.min(p.res, p.maxRes);
    p.vis = makeVisual(p);
  }

  sendState(p) {
    if (!p || !p.online) return;
    const cls = getClass(p.cls);
    const pendingChoices = p.pending.map(pair => pair.map(tid => {
      const t = cls.talents.find(x => x.id === tid);
      return t ? { id: t.id, name: t.name, desc: t.desc, stats: t.stats } : { id: tid, name: tid, desc: '', stats: {} };
    }));
    this.send(p, {
      t: 'st',
      char: {
        cid: p.cid, name: p.name, cls: p.cls, level: p.level, xp: p.xp, xpNext: p.level >= LEVEL_CAP ? 0 : xpToNext(p.level),
        gold: p.gold, potions: p.potions, inventory: p.inventory, equipment: p.equipment, talents: p.talents,
        pending: p.pending, pendingChoices, flags: p.flags, zone: p.zone
      },
      stats: p.stats, hp: Math.round(p.hp), res: Math.round(p.res)
    });
  }

  // ---------------------------------------------------------------- routing
  routeMessage(p, ws, msg, now) {
    const rate = ws.data.rate;
    switch (msg.t) {
      case 'in': {
        if (rate.in.length > 100 && now - rate.in[0] < 1000) return;
        rate.in.push(now); if (rate.in.length > 120) rate.in.shift();
        let dx = Number(msg.x), dy = Number(msg.y);
        if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
        const mag = Math.hypot(dx, dy);
        if (mag > 1) { dx /= mag; dy /= mag; }
        if (mag < 0.04) { dx = 0; dy = 0; }
        const seq = Number.isFinite(Number(msg.seq)) ? Number(msg.seq) : p.input.seq + 1;
        p.input.dx = dx; p.input.dy = dy; p.input.seq = seq;
        break;
      }
      case 'cast': {
        if (rate.cast.length > 20 && now - rate.cast[0] < 1000) return;
        rate.cast.push(now); if (rate.cast.length > 24) rate.cast.shift();
        castSkill(this, p, msg);
        break;
      }
      case 'pickup': {
        pickupLoot(this, p, msg.id, true);
        break;
      }
      case 'equip': this.equipItem(p, msg.itemId); break;
      case 'unequip': this.unequipItem(p, msg.slot); break;
      case 'sell': this.sellItem(p, msg.itemId); break;
      case 'sell_junk': this.sellJunk(p); break;
      case 'buy': this.buyItem(p, msg.what); break;
      case 'use': this.usePotion(p); break;
      case 'choose_talent': this.chooseTalent(p, msg.idx); break;
      case 'respawn': if (!p.alive && now - (p.deathAt || 0) >= 800) respawnPlayer(this, p); break;
      case 'heal': this.healAtNpc(p); break;
      case 'chat': this.handleChat(p, msg.text, now); break;
      case 'party': this.handleParty(p, msg); break;
      case 'trade': this.handleTrade(p, msg); break;
      case 'who': this.sendWho(p); break;
      case 'ping': this.send(p, { t: 'pong', t0: msg.t0, ts: now }); break;
      case 'leave': try { ws.close(1000, 'left'); } catch {} break;
      default: break;
    }
  }

  // ---------------------------------------------------------------- items / shop
  isNearVendor(p) {
    if (!p.alive || p.zone !== 'town') return false;
    const npc = this.zones.town.def.npcs.find(n => n.role === 'vendor');
    return npc && dist(p.x, p.y, npc.x, npc.y) <= 260;
  }

  equipItem(p, itemId) {
    if (!p.alive) return;
    const idx = p.inventory.findIndex(i => i.id === itemId);
    if (idx < 0) { this.send(p, { t: 'toast', kind: 'warn', text: 'That item is no longer in your satchel.', throttle: 'noitem' }); return; }
    const item = p.inventory[idx];
    if (!EQUIP_SLOTS.includes(item.slot)) return;
    if (item.slot === 'weapon' && item.cls && item.cls !== p.cls) {
      this.send(p, { t: 'toast', kind: 'warn', text: 'You lack the training to wield that weapon.', throttle: 'weaponclass' });
      return;
    }
    const old = p.equipment[item.slot];
    p.inventory.splice(idx, 1);
    p.equipment[item.slot] = item;
    if (old) p.inventory.splice(idx, 0, old);
    this.recalc(p);
    p.vis = makeVisual(p);
    const col = RARITIES[RARITY_INDEX[item.rarity] || 0].color;
    emitFx(this, p.zone, { ty: 'equip', id: p.cid, x: r1(p.x), y: r1(p.y), rar: item.rarity, col }, { srcBot: p.bot });
    fxTo(this, p, { ty: 'equip', id: p.cid, x: r1(p.x), y: r1(p.y), rar: item.rarity, col });
    this.send(p, { t: 'toast', kind: 'loot', text: `Equipped ${item.name}.` });
    this.sendState(p);
    this.markDirty();
  }

  unequipItem(p, slot) {
    if (!p.alive || !EQUIP_SLOTS.includes(slot)) return;
    const item = p.equipment[slot];
    if (!item) return;
    if (p.inventory.length >= 24) { this.send(p, { t: 'toast', kind: 'warn', text: 'Your satchel is full.', throttle: 'bagfull' }); return; }
    p.equipment[slot] = null;
    p.inventory.push(item);
    this.recalc(p);
    this.sendState(p);
    this.markDirty();
  }

  sellItem(p, itemId) {
    if (!this.isNearVendor(p)) { this.send(p, { t: 'toast', kind: 'warn', text: 'Brann the Quartermaster can buy that. He keeps the stall in Lanternrest.', throttle: 'vendor' }); return; }
    const idx = p.inventory.findIndex(i => i.id === itemId);
    if (idx < 0) return;
    const item = p.inventory[idx];
    p.inventory.splice(idx, 1);
    p.gold += item.value;
    this.send(p, { t: 'sold', id: item.id, amt: item.value, name: item.name });
    this.send(p, { t: 'toast', kind: 'loot', text: `Sold ${item.name} for ${item.value} gold.` });
    fxTo(this, p, { ty: 'sell', amt: item.value });
    this.sendState(p);
    this.markDirty();
  }

  sellJunk(p) {
    if (!this.isNearVendor(p)) { this.send(p, { t: 'toast', kind: 'warn', text: 'Brann the Quartermaster can buy that. He keeps the stall in Lanternrest.', throttle: 'vendor' }); return; }
    let total = 0, count = 0;
    for (let i = p.inventory.length - 1; i >= 0; i--) {
      const item = p.inventory[i];
      const ri = RARITY_INDEX[item.rarity] || 0;
      const eq = p.equipment[item.slot];
      const worse = !eq || itemScore(item, p.cls) <= itemScore(eq, p.cls) * 0.9;
      if (ri <= 1 && worse) {
        total += item.value; count++;
        p.inventory.splice(i, 1);
      }
    }
    if (count === 0) { this.send(p, { t: 'toast', kind: 'info', text: 'Nothing in your satchel is clearly outclassed.', throttle: 'nojunk' }); return; }
    p.gold += total;
    this.send(p, { t: 'toast', kind: 'loot', text: `Sold ${count} lesser item${count > 1 ? 's' : ''} for ${total} gold.` });
    fxTo(this, p, { ty: 'sell', amt: total });
    this.sendState(p);
    this.markDirty();
  }

  buyItem(p, what) {
    if (!this.isNearVendor(p)) { this.send(p, { t: 'toast', kind: 'warn', text: 'Find Brann the Quartermaster in Lanternrest.', throttle: 'vendor' }); return; }
    if (what !== 'potion') return;
    if (p.potions >= 5) { this.send(p, { t: 'toast', kind: 'warn', text: 'Your elixir pouch is full.', throttle: 'potionfull' }); return; }
    if (p.gold < POTION_COST) { this.send(p, { t: 'toast', kind: 'warn', text: `A Hearth Elixir costs ${POTION_COST} gold.`, throttle: 'nogold' }); return; }
    p.gold -= POTION_COST;
    p.potions++;
    this.send(p, { t: 'toast', kind: 'loot', text: 'Bought a Hearth Elixir.' });
    fxTo(this, p, { ty: 'buy' });
    this.sendState(p);
    this.markDirty();
  }

  usePotion(p) {
    if (!p.alive) return;
    const now = Date.now();
    if (p.potions <= 0) { this.send(p, { t: 'toast', kind: 'warn', text: 'No Hearth Elixirs left. Brann sells more.', throttle: 'nopotion' }); return; }
    if ((p.potionReady || 0) > now) return;
    if (p.hp >= p.maxHp * 0.97) { this.send(p, { t: 'toast', kind: 'info', text: 'You are already hale.', throttle: 'fullhp' }); return; }
    p.potions--;
    p.potionReady = now + 3500;
    const heal = Math.round(p.maxHp * 0.48);
    const before = p.hp;
    p.hp = Math.min(p.maxHp, p.hp + heal);
    emitFx(this, p.zone, { ty: 'heal', x: r1(p.x), y: r1(p.y), amt: Math.round(p.hp - before), tgt: p.cid, potion: true }, { srcBot: p.bot });
    fxTo(this, p, { ty: 'potion', id: p.cid });
    this.sendState(p);
    this.markDirty();
  }

  chooseTalent(p, idx) {
    const i = Number(idx);
    if (i !== 0 && i !== 1) return;
    if (!p.pending.length) return;
    const pair = p.pending[0];
    const tid = pair[i];
    if (!tid) return;
    p.pending.shift();
    p.talents[tid] = (p.talents[tid] || 0) + 1;
    this.recalc(p);
    if (p.alive) p.res = p.maxRes;
    const cls = getClass(p.cls);
    const t = cls.talents.find(x => x.id === tid);
    fxTo(this, p, { ty: 'talent', id: p.cid, name: t ? t.name : tid });
    emitFx(this, p.zone, { ty: 'buff', id: p.cid, x: r1(p.x), y: r1(p.y), col: cls.color, sk: 'talent' }, { srcBot: p.bot });
    this.sendState(p);
    this.markDirty();
  }

  healAtNpc(p) {
    if (!p.alive || p.zone !== 'town') return;
    const npc = this.zones.town.def.npcs.find(n => n.role === 'healer');
    if (!npc || dist(p.x, p.y, npc.x, npc.y) > 260) { this.send(p, { t: 'toast', kind: 'warn', text: 'Sister Elowen keeps the chapel garden in Lanternrest.', throttle: 'healer' }); return; }
    const now = Date.now();
    if ((p.healReady || 0) > now) return;
    if (p.hp >= p.maxHp && p.res >= p.maxRes - 1) { this.send(p, { t: 'toast', kind: 'info', text: 'Sister Elowen smiles: you are already whole.', throttle: 'healerfull' }); return; }
    const healed = Math.round(p.maxHp - p.hp);
    p.hp = p.maxHp; p.res = p.maxRes; p.healReady = now + 4000;
    this.send(p, { t: 'toast', kind: 'loot', text: 'Sister Elowen tends your wounds. The lantern-light steadies you.' });
    fxTo(this, p, { ty: 'heal', x: r1(p.x), y: r1(p.y), amt: healed, tgt: p.cid });
    emitFx(this, 'town', { ty: 'buff', id: p.cid, x: r1(p.x), y: r1(p.y), col: '#ffe6b8', sk: 'heal' }, { srcBot: p.bot });
    this.sendState(p);
    this.markDirty();
  }

  // ---------------------------------------------------------------- chat
  broadcastWorld(msg, except = null) {
    const s = JSON.stringify(Object.assign({ t: 'chat' }, msg));
    for (const p of this.players.values()) {
      if (!p.online || p.bot || p.ws === except) continue;
      try { p.ws.send(s); } catch {}
    }
  }

  sendZoneChat(zoneId, msg) {
    const zs = this.zones[zoneId];
    if (!zs) return;
    const s = JSON.stringify(Object.assign({ t: 'chat' }, msg));
    for (const p of zs.players.values()) {
      if (!p.online || p.bot) continue;
      try { p.ws.send(s); } catch {}
    }
  }

  findPlayerByName(name) {
    if (typeof name !== 'string') return null;
    const low = name.trim().toLowerCase();
    for (const p of this.players.values()) {
      if (p.online && p.name.toLowerCase() === low) return p;
    }
    return null;
  }

  sysTo(p, text) {
    this.send(p, { t: 'chat', ch: 'sys', from: '', text, tm: Date.now() });
  }

  handleChat(p, raw, now) {
    const ws = p.ws;
    if (!ws) return;
    const rate = ws.data.rate;
    if (rate.chat.length >= 6 && now - rate.chat[0] < 4500) { this.sysTo(p, 'You are speaking too quickly.'); return; }
    const text = sanitizeText(raw, 180);
    if (!text) return;
    rate.chat.push(now); if (rate.chat.length > 12) rate.chat.shift();
    if (text[0] === '/') {
      const sp = text.indexOf(' ');
      const cmd = (sp < 0 ? text.slice(1) : text.slice(1, sp)).toLowerCase();
      const rest = sp < 0 ? '' : text.slice(sp + 1).trim();
      if (cmd === 'p' || cmd === 'party') {
        if (!p.partyId) { this.sysTo(p, 'You are not in a party.'); return; }
        const party = this.parties.get(p.partyId);
        if (!party) return;
        for (const cid of party.members) {
          const m = this.players.get(cid);
          if (m && m.online && !m.bot) this.send(m, { t: 'chat', ch: 'party', from: p.name, cls: p.cls, text, tm: now, cid: p.cid });
        }
        return;
      }
      if (cmd === 'w' || cmd === 'whisper') {
        const sp2 = rest.indexOf(' ');
        if (sp2 < 0) { this.sysTo(p, 'Usage: /whisper Name message'); return; }
        const target = this.findPlayerByName(rest.slice(0, sp2));
        const body = rest.slice(sp2 + 1).trim();
        if (!target) { this.sysTo(p, 'No wayfarer by that name is online.'); return; }
        this.send(target, { t: 'chat', ch: 'whisper', from: p.name, to: target.name, cls: p.cls, text: body, tm: now, cid: p.cid });
        this.send(p, { t: 'chat', ch: 'whisper', from: p.name, to: target.name, cls: p.cls, text: body, tm: now, cid: p.cid, self: true });
        return;
      }
      if (cmd === 'invite') { this.inviteToParty(p, rest); return; }
      if (cmd === 'accept') { this.acceptPending(p); return; }
      if (cmd === 'decline') { this.declinePending(p); return; }
      if (cmd === 'leave') {
        if (p.partyId) this.removeFromParty(this.players.get(p.cid), false);
        else this.sysTo(p, 'You are not in a party.');
        return;
      }
      if (cmd === 'trade') { this.requestTrade(p, rest); return; }
      if (cmd === 'who') { this.sendWho(p); return; }
      if (cmd === 'help') {
        this.send(p, { t: 'chat', ch: 'sys', from: '', text: 'Chat: /p message · /w Name message · /invite Name · /accept · /leave · /trade Name · /who · /roll', tm: now });
        return;
      }
      if (cmd === 'roll') {
        const n = randInt(1, 100);
        this.broadcastWorld({ ch: 'world', from: p.name, cls: p.cls, text: `rolls ${n} (1–100)`, tm: now, roll: true, cid: p.cid });
        return;
      }
      this.sysTo(p, 'Unknown command. Try /help.');
      return;
    }
    this.broadcastWorld({ ch: 'world', from: p.name, cls: p.cls, text, tm: now, cid: p.cid, zone: p.zone, pos: { x: r1(p.x), y: r1(p.y) } });
  }

  sendWho(p) {
    const list = Array.from(this.players.values()).filter(x => x.online).map(x => ({
      cid: x.cid, name: x.name, cls: x.cls, level: x.level, zone: x.zone, party: !!x.partyId, bot: !!x.bot
    }));
    list.sort((a, b) => b.level - a.level || a.name.localeCompare(b.name));
    this.send(p, { t: 'who', players: list, online: this.players.size, humans: this.humansOnline() });
  }

  // ---------------------------------------------------------------- party
  partyView(party) {
    return {
      id: party.id, leaderCid: party.leaderCid,
      members: party.members.map(cid => {
        const m = this.chars.get(cid);
        return m ? { cid, name: m.name, cls: m.cls, level: m.level, zone: m.zone, online: !!m.online } : null;
      }).filter(Boolean)
    };
  }

  sendParty(party) {
    if (!party) return;
    const view = this.partyView(party);
    for (const cid of party.members) {
      const m = this.players.get(cid);
      if (m && m.online) this.send(m, { t: 'party', party: view });
    }
  }

  inviteToParty(p, targetName) {
    const t = this.findPlayerByName(targetName);
    if (!t) { this.sysTo(p, 'No wayfarer by that name is online.'); return; }
    if (t.cid === p.cid) { this.sysTo(p, 'You cannot invite yourself.'); return; }
    if (t.partyId) { this.sysTo(p, `${t.name} already walks with a party.`); return; }
    if (p.partyId) {
      const party = this.parties.get(p.partyId);
      if (!party || party.leaderCid !== p.cid) { this.sysTo(p, 'Only the party leader can invite.'); return; }
      if (party.members.length >= PARTY_MAX) { this.sysTo(p, 'Your party is full (5).'); return; }
    }
    this.invites.set(t.cid, { fromCid: p.cid, kind: 'party', expires: Date.now() + 30000 });
    this.send(t, { t: 'invite', kind: 'party', from: p.name, cls: p.cls, lvl: p.level });
    this.sysTo(p, `Invited ${t.name} to your party.`);
  }

  acceptPartyInvite(p) {
    const inv = this.invites.get(p.cid);
    if (!inv || inv.kind !== 'party' || inv.expires < Date.now()) { this.sysTo(p, 'That invitation has faded.'); return; }
    this.invites.delete(p.cid);
    const from = this.players.get(inv.fromCid);
    if (!from || !from.online) { this.sysTo(p, 'The inviter is no longer online.'); return; }
    if (p.partyId) { this.sysTo(p, 'You are already in a party.'); return; }
    let party = from.partyId ? this.parties.get(from.partyId) : null;
    if (party && party.members.length >= PARTY_MAX) { this.sysTo(p, 'That party is full.'); return; }
    if (!party) {
      party = { id: 'pt' + (++this.partySeq), leaderCid: from.cid, members: [from.cid], created: Date.now() };
      this.parties.set(party.id, party);
      from.partyId = party.id; this.partyByCid.set(from.cid, party.id);
    }
    party.members.push(p.cid);
    p.partyId = party.id; this.partyByCid.set(p.cid, party.id);
    this.sendParty(party);
    const sys = { ch: 'party', from: '', sys: true, text: `${p.name} joined the party.`, tm: Date.now() };
    for (const cid of party.members) { const m = this.players.get(cid); if (m && m.online) this.send(m, { t: 'chat', ...sys }); }
    this.sysTo(p, `You joined ${from.name}'s party. Party members share 10% bonus experience and each earn boss spoils.`);
  }

  declinePartyInvite(p) {
    const inv = this.invites.get(p.cid);
    if (!inv) return;
    this.invites.delete(p.cid);
    const from = this.players.get(inv.fromCid);
    if (from && from.online) this.sysTo(from, `${p.name} declined your invitation.`);
  }

  removeFromParty(p, silent) {
    if (!p) return;
    const party = p.partyId ? this.parties.get(p.partyId) : null;
    p.partyId = null;
    this.partyByCid.delete(p.cid);
    if (!party) return;
    party.members = party.members.filter(c => c !== p.cid);
    if (party.members.length === 0) {
      this.parties.delete(party.id);
      return;
    }
    if (party.leaderCid === p.cid) party.leaderCid = party.members[0];
    this.sendParty(party);
    if (!silent) {
      for (const cid of party.members) {
        const m = this.players.get(cid);
        if (m && m.online) this.send(m, { t: 'chat', ch: 'party', from: '', sys: true, text: `${p.name} left the party.`, tm: Date.now() });
      }
      this.send(p, { t: 'party', party: null });
    }
  }

  handleParty(p, msg) {
    const action = msg.action;
    if (action === 'invite') this.inviteToParty(p, msg.name || msg.cid || '');
    else if (action === 'accept') this.acceptPending(p);
    else if (action === 'decline') this.declinePending(p);
    else if (action === 'leave') { if (p.partyId) this.removeFromParty(p, false); }
    else if (action === 'kick') {
      const party = p.partyId ? this.parties.get(p.partyId) : null;
      if (!party || party.leaderCid !== p.cid) { this.sysTo(p, 'Only the party leader can dismiss someone.'); return; }
      const target = party.members.map(c => this.players.get(c)).find(m => m && m.cid === msg.cid);
      if (target && target.cid !== p.cid) {
        this.sysTo(target, 'You have been dismissed from the party.');
        this.removeFromParty(target, false);
      }
    }
  }

  acceptPending(p) {
    const inv = this.invites.get(p.cid);
    const treq = this.tradeReqs.get(p.cid);
    if (inv && inv.expires >= Date.now() && (!treq || inv.expires > treq.expires)) { this.acceptPartyInvite(p); return; }
    if (treq && treq.expires >= Date.now()) { this.acceptTrade(p); return; }
    if (inv) { this.acceptPartyInvite(p); return; }
    this.sysTo(p, 'You have no pending invitation.');
  }

  declinePending(p) {
    const inv = this.invites.get(p.cid);
    const treq = this.tradeReqs.get(p.cid);
    if (inv) this.declinePartyInvite(p);
    if (treq) {
      this.tradeReqs.delete(p.cid);
      const from = this.players.get(treq.fromCid);
      if (from && from.online) this.sysTo(from, `${p.name} declined your trade.`);
    }
    if (!inv && !treq) this.sysTo(p, 'You have no pending invitation.');
  }

  // ---------------------------------------------------------------- trade
  requestTrade(p, targetName) {
    const t = this.findPlayerByName(targetName);
    if (!t) { this.sysTo(p, 'No wayfarer by that name is online.'); return; }
    if (t.cid === p.cid) { this.sysTo(p, 'You cannot trade with yourself.'); return; }
    if (t.zone !== p.zone || dist(p.x, p.y, t.x, t.y) > 320) { this.sysTo(p, 'You must stand near them to trade.'); return; }
    if (p.tradeId || t.tradeId) { this.sysTo(p, 'One of you is already trading.'); return; }
    this.tradeReqs.set(t.cid, { fromCid: p.cid, expires: Date.now() + 25000 });
    this.send(t, { t: 'tradeReq', from: p.name, cls: p.cls, lvl: p.level });
    this.sysTo(p, `Trade request sent to ${t.name}.`);
  }

  acceptTrade(p) {
    const req = this.tradeReqs.get(p.cid);
    if (!req || req.expires < Date.now()) { this.sysTo(p, 'That trade request has faded.'); return; }
    this.tradeReqs.delete(p.cid);
    const other = this.players.get(req.fromCid);
    if (!other || !other.online) { this.sysTo(p, 'The other wayfarer is no longer online.'); return; }
    if (other.zone !== p.zone || dist(p.x, p.y, other.x, other.y) > 420) { this.sysTo(p, 'You are too far apart to trade.'); return; }
    if (p.tradeId || other.tradeId) { this.sysTo(p, 'One of you is already trading.'); return; }
    const id = this.nextId('tr');
    const tr = {
      id, a: other.cid, b: p.cid, items: { [other.cid]: [], [p.cid]: [] }, gold: { [other.cid]: 0, [p.cid]: 0 },
      lock: { [other.cid]: false, [p.cid]: false }, created: Date.now()
    };
    this.trades.set(id, tr);
    other.tradeId = id; p.tradeId = id;
    this.sendTradeState(tr);
  }

  sendTradeState(tr) {
    for (const cid of [tr.a, tr.b]) {
      const me = this.players.get(cid);
      const oid = cid === tr.a ? tr.b : tr.a;
      const other = this.chars.get(oid);
      if (!me || !me.online) continue;
      const myItems = tr.items[cid].map(iid => me.inventory.find(i => i.id === iid)).filter(Boolean);
      const theirItems = other ? tr.items[oid].map(iid => other.inventory.find(i => i.id === iid)).filter(Boolean) : [];
      this.send(me, {
        t: 'trade', trade: {
          id: tr.id, other: { cid: oid, name: other ? other.name : 'Wayfarer', cls: other ? other.cls : 'warden', level: other ? other.level : 1 },
          mine: { items: myItems, gold: tr.gold[cid], locked: tr.lock[cid] },
          theirs: { items: theirItems, gold: tr.gold[oid], locked: tr.lock[oid] }
        }
      });
    }
  }

  handleTrade(p, msg) {
    const action = msg.action;
    if (action === 'request') { this.requestTrade(p, msg.name || ''); return; }
    if (action === 'accept') { this.acceptTrade(p); return; }
    if (action === 'decline') {
      const req = this.tradeReqs.get(p.cid);
      if (req) { this.tradeReqs.delete(p.cid); const from = this.players.get(req.fromCid); if (from && from.online) this.sysTo(from, `${p.name} declined your trade.`); }
      return;
    }
    if (!p.tradeId) return;
    const tr = this.trades.get(p.tradeId);
    if (!tr) { p.tradeId = null; return; }
    const oid = p.cid === tr.a ? tr.b : tr.a;
    if (action === 'cancel') { this.cancelTrade(p, `${p.name} cancelled the trade.`); return; }
    if (action === 'offerItem') {
      const item = p.inventory.find(i => i.id === msg.itemId);
      if (!item || tr.items[p.cid].includes(item.id)) return;
      if (tr.items[p.cid].length >= 8) { this.sysTo(p, 'You can offer at most 8 items.'); return; }
      tr.items[p.cid].push(item.id);
      tr.lock[p.cid] = false; tr.lock[oid] = false;
      this.sendTradeState(tr);
    } else if (action === 'removeItem') {
      tr.items[p.cid] = tr.items[p.cid].filter(id => id !== msg.itemId);
      tr.lock[p.cid] = false; tr.lock[oid] = false;
      this.sendTradeState(tr);
    } else if (action === 'gold') {
      const g = Math.floor(Number(msg.gold));
      if (!Number.isFinite(g) || g < 0 || g > p.gold) { this.sysTo(p, 'You do not have that much gold.'); return; }
      tr.gold[p.cid] = g;
      tr.lock[p.cid] = false; tr.lock[oid] = false;
      this.sendTradeState(tr);
    } else if (action === 'lock') {
      tr.lock[p.cid] = true;
      this.sendTradeState(tr);
      if (tr.lock[tr.a] && tr.lock[tr.b]) this.executeTrade(tr);
    }
  }

  executeTrade(tr) {
    const a = this.players.get(tr.a);
    const b = this.players.get(tr.b);
    const fail = (text) => { this.cancelTrade(a || { cid: tr.a, tradeId: tr.id, online: false }, text, true); this.cancelTrade(b || { cid: tr.b, tradeId: tr.id, online: false }, text, true); };
    if (!a || !b || !a.online || !b.online) { fail('The trade has ended.'); return; }
    if (a.zone !== b.zone || dist(a.x, a.y, b.x, b.y) > 480) { fail('You moved too far apart. Trade cancelled.'); return; }
    const itemsA = tr.items[a.cid].map(id => a.inventory.find(i => i.id === id));
    const itemsB = tr.items[b.cid].map(id => b.inventory.find(i => i.id === id));
    if (itemsA.some(i => !i) || itemsB.some(i => !i)) { fail('An offered item is no longer available. Trade cancelled.'); return; }
    if (new Set(tr.items[a.cid]).size !== tr.items[a.cid].length || new Set(tr.items[b.cid]).size !== tr.items[b.cid].length) { fail('Trade cancelled.'); return; }
    // weapon class validation
    for (const it of itemsB) if (it.slot === 'weapon' && it.cls && it.cls !== a.cls) { fail(`${a.name} cannot wield that weapon. Trade cancelled.`); return; }
    for (const it of itemsA) if (it.slot === 'weapon' && it.cls && it.cls !== b.cls) { fail(`${b.name} cannot wield that weapon. Trade cancelled.`); return; }
    const goldA = tr.gold[a.cid], goldB = tr.gold[b.cid];
    if (goldA > a.gold || goldB > b.gold || goldA < 0 || goldB < 0) { fail('Not enough gold. Trade cancelled.'); return; }
    const lenA = a.inventory.length - itemsA.length + itemsB.length;
    const lenB = b.inventory.length - itemsB.length + itemsA.length;
    if (lenA > 24 || lenB > 24) { fail('A satchel is too full for the trade. Trade cancelled.'); return; }
    const idsA = new Set(itemsA.map(i => i.id)), idsB = new Set(itemsB.map(i => i.id));
    a.inventory = a.inventory.filter(i => !idsA.has(i.id)).concat(itemsB);
    b.inventory = b.inventory.filter(i => !idsB.has(i.id)).concat(itemsA);
    a.gold = a.gold - goldA + goldB;
    b.gold = b.gold - goldB + goldA;
    this.trades.delete(tr.id);
    a.tradeId = null; b.tradeId = null;
    this.recalc(a); this.recalc(b);
    this.send(a, { t: 'tradeDone', partner: b.name, text: `Trade sealed with ${b.name}.` });
    this.send(b, { t: 'tradeDone', partner: a.name, text: `Trade sealed with ${a.name}.` });
    fxTo(this, a, { ty: 'tradeDone', amt: itemsB.length + itemsA.length });
    fxTo(this, b, { ty: 'tradeDone', amt: itemsB.length + itemsA.length });
    this.sendState(a); this.sendState(b);
    this.markDirty();
  }

  cancelTrade(p, text, quiet = false) {
    if (!p) return;
    const id = p.tradeId;
    if (!id) return;
    const tr = this.trades.get(id);
    this.trades.delete(id);
    if (tr) {
      for (const cid of [tr.a, tr.b]) {
        const m = this.players.get(cid);
        const ch = this.chars.get(cid);
        if (ch) ch.tradeId = null;
        if (m && m.online) {
          this.send(m, { t: 'tradeEnd', text: text || 'Trade cancelled.' });
          if (!quiet || m.cid !== p.cid) { /* still notify */ }
        }
      }
    } else {
      const ch = this.chars.get(p.cid);
      if (ch) ch.tradeId = null;
    }
    if (p.online) this.send(p, { t: 'tradeEnd', text: text || 'Trade cancelled.' });
  }

  // ---------------------------------------------------------------- tick + snapshots
  tick() {
    if (this.ticking) return;
    this.ticking = true;
    try {
      const now = Date.now();
      const dt = 0.05;
      this.tickCount++;
      this.tickNow = now;
      for (const id of ZONE_ORDER) {
        const zs = this.zones[id];
        if (zs.players.size > 0 || zs.id === 'sanctum') tickZoneCombat(this, zs, dt, now);
        else if (zs.delayed.length || zs.respawns.length) {
          // keep respawn timers/delayed working without players only minimally
          if (zs.id === 'sanctum') { /* boss respawn handled when players enter */ }
        }
      }
      this.expireSocial(now);
      const oc = this.players.size;
      const hum = this.humansOnline();
      const aliveHuman = {};
      for (const id of ZONE_ORDER) {
        const zs = this.zones[id];
        if (zs.players.size > 0) this.broadcastSnapshots(zs, now, oc, hum);
      }
      // playtime + periodic save
      for (const p of this.players.values()) {
        if (p.online) p.playSeconds = (p.playSeconds || 0) + 0.05;
      }
      if (this.dirty && now - this.lastSave > 1800) this.saveNow();
    } catch (e) {
      console.error('tick error', e && e.stack || e);
    }
    this.ticking = false;
  }

  expireSocial(now) {
    for (const [cid, inv] of this.invites) if (inv.expires < now) this.invites.delete(cid);
    for (const [cid, req] of this.tradeReqs) if (req.expires < now) this.tradeReqs.delete(cid);
    for (const tr of Array.from(this.trades.values())) {
      const a = this.players.get(tr.a), b = this.players.get(tr.b);
      if (!a || !b || !a.online || !b.online || a.zone !== b.zone || dist(a.x, a.y, b.x, b.y) > 500) {
        this.cancelTrade(a || { cid: tr.a, tradeId: tr.id, online: false }, 'Trade cancelled: you moved too far apart.', true);
        if (b) this.cancelTrade(b, 'Trade cancelled: you moved too far apart.', true);
      }
    }
  }

  livePartyFor(p) {
    if (!p.partyId) return null;
    const party = this.parties.get(p.partyId);
    if (!party) return null;
    const out = [];
    for (const cid of party.members) {
      const m = this.chars.get(cid);
      if (!m) continue;
      out.push({
        cid, name: m.name, cls: m.cls, level: m.level, zone: m.zone,
        online: m.online ? 1 : 0, hp: m.online && m.alive ? Math.round(m.hp) : 0, mhp: m.maxHp,
        dead: m.online && !m.alive ? 1 : 0
      });
    }
    return out;
  }

  broadcastSnapshots(zs, now, oc, hum) {
    const classOf = (p) => getClass(p.cls);
    const mons = [];
    let boss = null;
    let anyBloom = false;
    if (zs.def.bossSpawn && zs.bossId) {
      for (const o of zs.monsters.values()) if (!o.dead && o.ty === 'blight_bloom') { anyBloom = true; break; }
    }
    for (const m of zs.monsters.values()) {
      if (m.dead) continue;
      const bf = [];
      for (const b of m.buffs) if (b.id !== 'weaken' && b.id !== 'brace') bf.push(b.id);
      const snap = {
        k: 'm', id: m.id, ty: m.ty, n: m.name, x: r1(m.x), y: r1(m.y), d: r2(m.dir), hp: Math.max(0, Math.round(m.hp)), mhp: m.maxHp,
        lv: m.level, el: m.elite, st: m.act ? 'act' : (m.targetId ? 'chase' : 'idle'), a: m.act ? m.act.ty : '', bf,
        sc: r2(m.scale), en: m.enraged ? 1 : 0, ph: m.phase || 0, inv: m.invuln > 0 ? 1 : 0
      };
      if (m.def.boss) {
        snap.st = (m.bt && m.bt.trans > 0) ? 'trans' : snap.st;
        snap.ph = m.phase;
        snap.bf = [];
      }
      mons.push(snap);
      if (m.def.boss) {
        boss = {
          id: m.id, n: m.name, hp: Math.max(0, Math.round(m.hp)), mhp: m.maxHp, ph: m.phase,
          tr: m.bt ? Math.max(0, r2(m.bt.trans)) : 0, w: m.phase === 2 && anyBloom ? 1 : 0, alive: 1,
          adds: 0
        };
      }
    }
    let bossNext = 0;
    if (zs.def.bossSpawn && !boss) {
      const r = zs.respawns.find(x => x.boss);
      if (r) bossNext = Math.max(0, r2((r.at - now) / 1000));
    }
    const pls = [];
    for (const p of zs.players.values()) {
      if (!p.online) continue;
      const bf = [];
      for (const b of p.buffs) {
        if (b.id === 'brace' || b.id === 'weaken') continue;
        bf.push([b.id, Math.max(0, r1(b.t))]);
      }
      pls.push({
        k: 'p', id: p.cid, n: p.name, cl: p.cls, lv: p.level, x: r1(p.x), y: r1(p.y), d: r2(p.dir),
        hp: p.alive ? Math.max(1, Math.round(p.hp)) : 0, mhp: p.maxHp, res: Math.round(p.res), mr: p.maxRes,
        st: p.alive ? (p.moving ? 'mv' : ((now - (p.lastCastAt || 0)) < 360 ? 'cast' : 'idle')) : 'dead',
        bf, vis: p.vis, sh: p.shield ? Math.round(p.shield.amt) : 0, film: p.film ? 1 : 0
      });
    }
    let projs = null, teles = null, pools = null;
    const sBase = {};
    sBase.t = 's'; sBase.tm = now; sBase.zn = zs.id; sBase.oc = oc; sBase.hum = hum;
    const eyes = { ents: null, pr: null, tel: null, pl: null, boss, bn: bossNext };

    for (const p of zs.players.values()) {
      if (!p.online || !p.ws) continue;
      if (!eyes.ents) eyes.ents = mons.concat(pls);
      if (!eyes.pr) eyes.pr = Array.from(zs.projectiles.values()).map(pr => ({
        id: pr.id, x: r1(pr.x), y: r1(pr.y), sk: pr.skill, ot: pr.ownerType, c: pr.col, vx: Math.round(pr.vx), vy: Math.round(pr.vy)
      }));
      if (!eyes.tel) eyes.tel = Array.from(zs.telegraphs.values()).map(t => ({
        id: t.id, k: t.kind, x: r1(t.x), y: r1(t.y), d: r2(t.dir), r: r1(t.r), l: r1(t.len), w: r1(t.w), a: r2(t.arc),
        t: Math.max(0, r2(t.t)), dur: r2(t.dur), c: t.col, own: t.owner, pl: t.src === 'p' ? 1 : 0
      }));
      if (!eyes.pl) eyes.pl = Array.from(zs.pools.values()).map(po => ({
        id: po.id, x: r1(po.x), y: r1(po.y), r: r1(po.r), k: po.k, t: Math.max(0, r2(po.t)), dur: r2(po.dur), c: po.col, o: po.owner
      }));
      const lt = [];
      for (const l of zs.loot.values()) {
        if (l.ownerCid && l.ownerCid !== p.cid && now < l.publicAt) continue;
        if (l.k === 'i') lt.push({ id: l.id, x: r1(l.x), y: r1(l.y), k: 'i', rar: l.rar, n: l.name, ar: l.art, sl: l.slot });
        else if (l.k === 'g') lt.push({ id: l.id, x: r1(l.x), y: r1(l.y), k: 'g' });
        else lt.push({ id: l.id, x: r1(l.x), y: r1(l.y), k: 'p' });
      }
      const cls = classOf(p);
      const cds = cls.skills.map(s => Math.max(0, r1(((p.cdReady[s.id] || 0) - now) / 1000)));
      const stunB = getBuff(p, 'stun');
      const you = {
        x: r1(p.x), y: r1(p.y), hp: p.alive ? Math.max(1, Math.round(p.hp)) : 0, mhp: p.maxHp,
        res: Math.round(p.res), mr: p.maxRes, spd: r1(playerSpeed(p)),
        cds, alive: p.alive ? 1 : 0, xp: p.xp, xn: p.level >= LEVEL_CAP ? 0 : xpToNext(p.level), lv: p.level,
        rsp: p.alive ? 0 : Math.max(0, Math.ceil((p.respawnAt - now) / 100) / 10),
        pt: p.potionReady && p.potionReady > now ? Math.max(0, r2((p.potionReady - now) / 1000)) : 0,
        stun: stunB ? Math.max(0, r1(stunB.t)) : 0,
        k: p.flags.kills || 0, d: p.flags.deaths || 0,
        inv: (p.invuln || 0) > 0 || hasBuff(p, 'dance') ? 1 : 0
      };
      const snap = {
        t: 's', tm: now, zn: zs.id, oc, hum, ack: p.ackSeq, you,
        ents: eyes.ents, pr: eyes.pr, tel: eyes.tel, pl: eyes.pl, lt, boss, bn: bossNext
      };
      if (p.partyId) {
        const pt = this.livePartyFor(p);
        if (pt) snap.pt = pt;
      }
      try { p.ws.send(JSON.stringify(snap)); } catch {}
    }
  }

  status() {
    const zones = {};
    for (const id of ZONE_ORDER) zones[id] = { players: this.zones[id].players.size, monsters: this.zones[id].monsters.size };
    return {
      ok: true, name: 'Brimholt', online: this.players.size, humans: this.humansOnline(), bots: this.players.size - this.humansOnline(),
      characters: this.chars.size, uptime: Math.round((Date.now() - this.startedAt) / 1000), zones, tick: this.tickCount
    };
  }
}
