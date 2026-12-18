// The authoritative game world: entities, tick loop, interest management and snapshots.
import { TICK_DT, TICK_HZ, VIEW_RADIUS, K, ZONE } from '../shared/consts.js';
import { getMap, zoneAtPos } from '../shared/map.js';
import { Player } from './players.mjs';
import * as Mon from './monsters.mjs';
import * as Skills from './skills.mjs';
import * as Combat from './combat.mjs';
import * as Social from './social.mjs';
import * as Boss from './boss.mjs';
import * as Events from './events.mjs';

const CELL = 16;

export class World {
  constructor(store, opts = {}) {
    this.store = store;
    this.name = opts.name || 'main';
    this.opts = opts;
    this.persist = opts.persist !== false;
    this.map = getMap();
    this.tick = 0;
    this.time = 0;
    this.nextId = 1;
    this.players = new Map();     // id -> Player
    this.byName = new Map();      // lower name -> Player
    this.monsters = new Map();    // id -> monster
    this.projs = [];              // projectiles
    this.zones = [];              // ground effects
    this.traps = [];
    this.events = [];
    this.sched = [];              // scheduled callbacks {at, fn}
    this.grid = new Map();        // cell -> {p:[], m:[]}
    this.parties = new Map();
    this.trades = new Map();
    this.nextParty = 1;
    this.rngState = (Math.random() * 2 ** 32) >>> 0;
    this.active = new Set();      // awake monsters
    this.stats = { kills: 0, loot: 0, deaths: 0, joins: 0 };
    this.hooks = [];
    this.lastSnapMs = 0;
    Mon.initSpawns(this);
    Boss.init(this);
    Events.init(this);
  }
  rng() { let t = (this.rngState += 0x6D2B79F5) >>> 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); this.rngState = this.rngState >>> 0; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  newId() { return this.nextId++; }
  zoneAt(x, y) { return zoneAtPos(this.map, x, y); }

  // ---- events (broadcast to clients that can see the position) ----
  emit(t, x, y, a, b, c, d, e) { this.events.push([t, x, y, a, b, c, d, e]); }
  after(sec, fn) { this.sched.push({ at: this.time + sec, fn }); }

  // ---- spatial hash ----
  rebuildGrid() {
    this.grid.clear();
    const put = (e, kind) => { const k = ((e.x / CELL) | 0) * 4096 + ((e.y / CELL) | 0); let c = this.grid.get(k); if (!c) this.grid.set(k, c = { p: [], m: [] }); c[kind].push(e); };
    for (const p of this.players.values()) if (p.joined) put(p, 'p');
    for (const m of this.monsters.values()) put(m, 'm');
  }
  forCells(x, y, r, fn) {
    const x0 = Math.max(0, ((x - r) / CELL) | 0), x1 = ((x + r) / CELL) | 0, y0 = Math.max(0, ((y - r) / CELL) | 0), y1 = ((y + r) / CELL) | 0;
    for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) { const c = this.grid.get(cx * 4096 + cy); if (c) fn(c); }
  }
  playersNear(x, y, r, out = []) {
    const r2 = r * r;
    this.forCells(x, y, r, (c) => { for (const p of c.p) { const dx = p.x - x, dy = p.y - y; if (dx * dx + dy * dy <= r2) out.push(p); } });
    return out;
  }
  monstersNear(x, y, r, out = []) {
    this.forCells(x, y, r, (c) => { for (const m of c.m) { if (m.dead) continue; const dx = m.x - x, dy = m.y - y; const rr = r + m.r; if (dx * dx + dy * dy <= rr * rr) out.push(m); } });
    return out;
  }
  monstersNearRaw(x, y, r, out = []) { // center distance only
    const r2 = r * r;
    this.forCells(x, y, r, (c) => { for (const m of c.m) { if (m.dead) continue; const dx = m.x - x, dy = m.y - y; if (dx * dx + dy * dy <= r2) out.push(m); } });
    return out;
  }

  // ---- players ----
  addPlayer(pl) {
    pl.id = this.newId();
    pl.world = this;
    this.players.set(pl.id, pl);
    this.byName.set(pl.ch.name.toLowerCase(), pl);
  }
  removePlayer(pl) {
    if (!this.players.has(pl.id)) return;
    Social.onLeave(this, pl);
    this.players.delete(pl.id);
    if (this.byName.get(pl.ch.name.toLowerCase()) === pl) this.byName.delete(pl.ch.name.toLowerCase());
    pl.save(true);
    // forget aggro on this player
    for (const m of this.monsters.values()) { m.threat.delete(pl.id); if (m.target === pl.id) m.target = 0; }
  }
  broadcast(msg) { const s = JSON.stringify(msg); for (const p of this.players.values()) if (p.joined) p.sendRaw(s); }

  // ---- main tick ----
  step() {
    this.tick++;
    this.time = this.tick * TICK_DT;
    const t = this.time;
    // scheduled callbacks
    if (this.sched.length) {
      const due = [], rest = [];
      for (const s of this.sched) (s.at <= t ? due : rest).push(s);
      this.sched = rest;
      for (const s of due) { try { s.fn(); } catch (e) { console.error('sched error', e); } }
    }
    for (const h of this.hooks) h();
    for (const p of this.players.values()) if (p.joined) p.update(t);
    this.rebuildGrid();
    // awake monsters = those near players
    this.active.clear();
    for (const p of this.players.values()) {
      if (!p.joined) continue;
      this.forCells(p.x, p.y, 56, (c) => { for (const m of c.m) this.active.add(m); });
    }
    Skills.updateProjectiles(this);
    Skills.updateZones(this);
    Mon.update(this);
    Boss.update(this);
    Combat.updateStatuses(this);
    Mon.updateSpawns(this);
    Events.update(this);
    Social.update(this);
    this.sendSnapshots();
    this.events.length = 0;
  }

  sendSnapshots() {
    const evs = this.events;
    for (const p of this.players.values()) {
      if (!p.joined || !p.ws) continue;
      p.known ??= new Set();
      if (p.needResync) { if (p.ws.bufferedAmount > 3e5) continue; p.needResync = false; p.known = new Set(); p.sendObj({ k: 'rs' }); }
      const add = [], u = [], rm = [];
      const seen = new Set();
      this.forCells(p.x, p.y, VIEW_RADIUS, (c) => {
        for (const e of c.p) { if (e === p) continue; this.visit(p, e, seen, add, u); }
        for (const e of c.m) this.visit(p, e, seen, add, u);
      });
      for (const id of p.known) if (!seen.has(id)) rm.push(id);
      p.known = seen;
      const ev = [];
      const R2 = (VIEW_RADIUS + 6) * (VIEW_RADIUS + 6);
      for (const e of evs) { const dx = e[1] - p.x, dy = e[2] - p.y; if (dx * dx + dy * dy <= R2 || e[0] === 'zz') ev.push(e); }
      if (p.evq.length) { for (const e of p.evq) ev.push(e); p.evq.length = 0; }
      const msg = { k: 's', T: this.tick, a: p.ack, me: p.meTuple(), };
      if (add.length) msg.add = add;
      if (u.length) msg.u = u;
      if (rm.length) msg.rm = rm;
      if (ev.length) msg.ev = ev;
      p.sendObj(msg);
    }
  }
  visit(p, e, seen, add, u) {
    seen.add(e.id);
    if (!p.known.has(e.id)) { add.push(e.desc()); return; }
    if (e.dt === this.tick) u.push(e.tup);
  }
}
