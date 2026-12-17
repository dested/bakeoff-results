// Cinderreach server - authoritative world simulation.
import type { WebSocket } from 'ws';
import fs from 'node:fs';
import path from 'node:path';
import {
  AREAS, BOON_MAP, CLASSES, MAX_LEVEL, MONSTER_MAP, POTION, SKILLS, SKILL_MAP, SLOTS,
  type AreaId, type ClassId, type ItemInst, type MonsterDef, type Slot,
} from '../shared/config';
import { generateProps, solidsFor } from '../shared/props';
import { clamp, dist, dist2, dirIndex, mulberry32, pick } from '../shared/util';
import type { ChatMsg, GameEvent, ServerMsg, SnapEnt, ClientMsg } from '../shared/protocol';
import { computeStats, finalizeStats, itemPower, rollItem, rollRarity, setUidSeed, starterKit, xpForLevel, type Stats } from './items';

const VIEW = 34;          // snapshot radius
const EVENT_VIEW = 46;    // event broadcast radius
const RESPAWN_MS = 8000;

export interface Status { kind: string; until: number; power: number; }
export interface Buff { stat: string; pct: number; until: number; }

export interface Ent {
  id: number; kind: 'player' | 'monster' | 'npc' | 'loot' | 'proj';
  area: AreaId; x: number; y: number; dir: number;
  anim: string; animT: number; hp: number; hpMax: number; dead: boolean; deadT: number;
}

export interface PlayerEnt extends Ent {
  kind: 'player';
  conn: WebSocket | null; name: string; cls: ClassId; token: string;
  level: number; xp: number; gold: number; potions: number;
  boons: string[]; pendingBoons: number; mp: number; mpMax: number;
  inv: ItemInst[]; eq: Record<string, ItemInst | null>;
  tx: number; ty: number; moving: boolean;
  stats: Stats;
  cds: Record<string, number>; atkT: number;
  buffs: Buff[]; statuses: Status[];
  burn?: { until: number; dps: number }; poison?: { until: number; dps: number };
  partyId?: number; tradeWith?: number; invites: number[];
  lastSeq: number; msgTimes: number[];
  createdAt: number;
  attackT: number; castT: number;
}

export interface MonEnt extends Ent {
  kind: 'monster'; type: string; def: MonsterDef; level: number; name: string;
  hx: number; hy: number; state: string; targetId?: number;
  atkT: number; windupUntil: number; dashUntil: number; dashVx: number; dashVy: number;
  leader?: number; packId?: number; respawnAt: number;
  statuses: Status[]; wanderT: number; wx: number; wy: number;
  bossPhase: number; bossT: number; summoned: boolean;
  threat: Map<number, number>;
}

export interface LootEnt extends Ent {
  kind: 'loot'; item?: ItemInst; gold?: number; potion?: number;
  owner?: number; ownerT?: number; bob: number;
}

export interface ProjEnt extends Ent {
  kind: 'proj'; from: number; vx: number; vy: number; speed: number;
  dmg: number; skill?: string; pierce: number; life: number; el?: string; hitIds: number[];
}

export interface NpcEnt extends Ent {
  kind: 'npc'; npcType: string; wx: number; wy: number; wanderT: number; tx: number; ty: number;
}

export interface Party { id: number; members: number[]; leader: number; }
export interface TradeState { a: number; b: number; ga: number; gb: number; ia: number[]; ib: number[]; ra: boolean; rb: boolean; }

export interface BossMemory { name: string; kills: number; last: number; }

export class Game {
  t = 0;                       // ms since start
  nextId = 1;
  players = new Map<number, PlayerEnt>();
  byToken = new Map<string, PlayerEnt>();
  monsters = new Map<number, MonEnt>();
  loots = new Map<number, LootEnt>();
  projs = new Map<number, ProjEnt>();
  npcs = new Map<number, NpcEnt>();
  parties = new Map<number, Party>();
  trades = new Map<string, TradeState>();
  solids: Record<string, { x: number; y: number; r: number }[]> = {};
  events: (GameEvent & { pos?: { x: number; y: number }; toId?: number; area?: AreaId })[] = [];
  boss: MonEnt | null = null;
  bossMemory: BossMemory[] = [];
  bossRespawnAt = 0;
  saveTimer: any = null;
  rng = mulberry32(Date.now() & 0xffffffff);
  chatId = 1;
  version = '1.0.0';

  constructor() {
    for (const a of Object.keys(AREAS) as AreaId[]) this.solids[a] = solidsFor(a);
    this.spawnNpcs();
    for (const a of Object.keys(AREAS) as AreaId[]) {
      for (const s of AREAS[a].spawns) this.spawnPack(a, s.id, s.count, s.x, s.y, s.r);
    }
    this.spawnBoss();
  }

  // ------------------------------------------------------------------ persistence
  save() {
    try {
      const data: any = {
        v: 1, uid: 0,
        players: [...this.byToken.values()].map(p => ({
          token: p.token, name: p.name, cls: p.cls, level: p.level, xp: p.xp, gold: p.gold,
          potions: p.potions, boons: p.boons, pendingBoons: p.pendingBoons, hp: p.hp, mp: p.mp,
          area: p.area, x: p.x, y: p.y, inv: p.inv, eq: p.eq, createdAt: p.createdAt,
        })),
        boss: this.boss ? { memory: this.bossMemory, respawnAt: this.bossRespawnAt, kills: this.bossKills } : null,
      };
      const fsx = fs; const pathx = path;
      const dir = pathx.join(process.cwd(), 'data');
      fsx.mkdirSync(dir, { recursive: true });
      const tmp = pathx.join(dir, 'save.json.tmp');
      fsx.writeFileSync(tmp, JSON.stringify(data));
      fsx.renameSync(tmp, pathx.join(dir, 'save.json'));
    } catch (e) { console.error('save failed', e); }
  }

  bossKills = 0;

  load() {
    try {
      const f = path.join(process.cwd(), 'data', 'save.json');
      if (!fs.existsSync(f)) return;
      const data = JSON.parse(fs.readFileSync(f, 'utf8'));
      if (data.uid) setUidSeed(data.uid);
      for (const rec of data.players || []) {
        const p = this.createPlayer(rec.name, rec.cls, rec.token, rec);
        if (p) this.byToken.set(rec.token, p);
      }
      if (data.boss) { this.bossMemory = data.boss.memory || []; this.bossRespawnAt = data.boss.respawnAt || 0; this.bossKills = data.boss.kills || 0; }
      console.log(`[cinderreach] loaded ${this.byToken.size} saved characters`);
    } catch (e) { console.error('load failed', e); }
  }

  // ------------------------------------------------------------------ entities
  createPlayer(name: string, cls: ClassId, token: string, rec?: any): PlayerEnt | null {
    let nm = name;
    const taken = new Set([...this.players.values()].map(p => p.name.toLowerCase()));
    let i = 2;
    while (taken.has(nm.toLowerCase())) nm = `${name}${i++}`;
    const kit = starterKit(cls);
    const p: PlayerEnt = {
      id: this.nextId++, kind: 'player', conn: null, name: nm, cls, token,
      area: 'town', x: CLASSES[cls].spawn.x, y: CLASSES[cls].spawn.y, dir: 2, anim: 'idle', animT: 0,
      dead: false, deadT: 0,
      hp: 1, hpMax: 1, mp: 1, mpMax: 1,
      level: rec?.level || 1, xp: rec?.xp || 0, gold: rec?.gold ?? 50, potions: rec?.potions ?? 3,
      boons: rec?.boons || [], pendingBoons: rec?.pendingBoons || 0,
      inv: rec?.inv || kit.inv, eq: rec?.eq || kit.eq,
      tx: 0, ty: 0, moving: false, stats: {} as Stats,
      cds: {}, atkT: 0, buffs: [], statuses: [],
      lastSeq: 0, msgTimes: [], createdAt: rec?.createdAt || Date.now(), invites: [],
      attackT: 0, castT: 0,
    };
    for (const s of SLOTS) if (!p.eq[s]) p.eq[s] = null;
    if (rec) { p.area = rec.area || 'town'; p.x = rec.x ?? p.x; p.y = rec.y ?? p.y; }
    this.recompute(p);
    p.hp = clamp(rec?.hp ?? p.hpMax, 1, p.hpMax);
    p.mp = clamp(rec?.mp ?? p.mpMax, 0, p.mpMax);
    p.tx = p.x; p.ty = p.y;
    this.players.set(p.id, p);
    this.byToken.set(token, p);
    return p;
  }

  recompute(p: PlayerEnt) {
    const s = finalizeStats(p, computeStats(p));
    const wasMax = p.hpMax;
    p.stats = s;
    p.hpMax = s.hpMax; p.mpMax = s.mpMax;
    if (p.hp > p.hpMax) p.hp = p.hpMax;
    if (p.mp > p.mpMax) p.mp = p.mpMax;
    if (wasMax !== s.hpMax && p.hp < wasMax) p.hp = Math.min(p.hpMax, p.hp);
    this.send(p, { t: 'stats', stats: s, hp: Math.round(p.hp), mp: Math.round(p.mp) });
  }

  spawnPack(area: AreaId, type: string, count: number, cx: number, cy: number, r: number) {
    const def = MONSTER_MAP[type];
    if (!def) return;
    const n = def.leader ? Math.max(1, Math.round(count * 0.4)) : count;
    for (let i = 0; i < n; i++) {
      const isLeader = def.leader && i === 0;
      const m = this.spawnMonster(area, type,
        cx + (this.rng() * 2 - 1) * r, cy + (this.rng() * 2 - 1) * r, isLeader);
      if (def.packChance && !def.leader && this.rng() < def.packChance) {
        const extra = Math.floor(this.rng() * (def.packSize || 2));
        for (let k = 0; k < extra; k++) {
          const mm = this.spawnMonster(area, type, m.x + (this.rng() * 2 - 1) * 3, m.y + (this.rng() * 2 - 1) * 3, false);
          mm.packId = m.id; mm.leader = m.id;
        }
      }
    }
  }

  spawnMonster(area: AreaId, type: string, x: number, y: number, leader = false): MonEnt {
    const def = MONSTER_MAP[type];
    const half = AREAS[area].w / 2 - 4;
    const m: MonEnt = {
      id: this.nextId++, kind: 'monster', area, x: clamp(x, -half, half), y: clamp(y, -half, half),
      dir: Math.floor(this.rng() * 8), anim: 'idle', animT: 0,
      hp: 1, hpMax: 1, dead: false, deadT: 0,
      type, def, level: def.level + (leader ? 2 : 0), name: def.name,
      hx: x, hy: y, state: 'idle', atkT: 0, windupUntil: 0, dashUntil: 0, dashVx: 0, dashVy: 0,
      respawnAt: 0, statuses: [], wanderT: 0, wx: x, wy: y,
      bossPhase: 1, bossT: 0, summoned: false, threat: new Map(),
    };
    this.recomputeMonster(m);
    this.monsters.set(m.id, m);
    return m;
  }

  recomputeMonster(m: MonEnt) {
    const d = m.def;
    const scale = 1 + (this.players.size > 0 ? Math.min(0.5, this.players.size * 0.006) : 0);
    m.hpMax = Math.round(d.hp * (m.leader ? 1.7 : 1) * scale);
    m.hp = m.hpMax;
  }

  spawnBoss() {
    const def = MONSTER_MAP['hollow_king'];
    const b: MonEnt = {
      id: this.nextId++, kind: 'monster', area: 'throne', x: 0, y: -6, dir: 2, anim: 'idle', animT: 0,
      hp: def.hp, hpMax: def.hp, dead: false, deadT: 0,
      type: 'hollow_king', def, level: def.level, name: def.name,
      hx: 0, hy: -6, state: 'idle', atkT: 0, windupUntil: 0, dashUntil: 0, dashVx: 0, dashVy: 0,
      respawnAt: this.bossRespawnAt, statuses: [], wanderT: 0, wx: 0, wy: -6,
      bossPhase: 1, bossT: 0, summoned: false, threat: new Map(),
    };
    this.boss = b; this.monsters.set(b.id, b);
  }

  spawnNpcs() {
    const spots: [string, number, number][] = [
      ['smith', -8, -6], ['apothecary', 8, -6], ['broker', 0, -10],
    ];
    for (const [t, x, y] of spots) {
      const n: NpcEnt = { id: this.nextId++, kind: 'npc', area: 'town', x, y, dir: 2, anim: 'idle', animT: 0, hp: 1, hpMax: 1, dead: false, deadT: 0, npcType: t, wx: x, wy: y, wanderT: 0, tx: x, ty: y };
      this.npcs.set(n.id, n);
    }
    for (let i = 0; i < 12; i++) {
      const a = this.rng() * Math.PI * 2, r = 4 + this.rng() * 12;
      const n: NpcEnt = { id: this.nextId++, kind: 'npc', area: 'town', x: Math.cos(a) * r, y: Math.sin(a) * r, dir: 0, anim: 'idle', animT: 0, hp: 1, hpMax: 1, dead: false, deadT: 0, npcType: 'villager', wx: 0, wy: 0, wanderT: this.rng() * 4, tx: 0, ty: 0 };
      n.tx = n.x; n.ty = n.y;
      this.npcs.set(n.id, n);
    }
  }

  // ------------------------------------------------------------------ events
  ev(e: GameEvent & { pos?: { x: number; y: number }; toId?: number; area?: AreaId }) {
    this.events.push(e);
    if (this.events.length > 4000) this.events.splice(0, this.events.length - 4000);
  }
  sysMsg(text: string) {
    const msg: ChatMsg = { from: '', text, ch: 'system', id: this.chatId++, t: Date.now() };
    for (const q of this.players.values()) this.send(q, { t: 'chat', msg });
  }

  sysMsgLocal(p: PlayerEnt, text: string) {
    const msg: ChatMsg = { from: '', text, ch: 'system', id: this.chatId++, t: Date.now() };
    this.send(p, { t: 'chat', msg });
  }

  detach(p: PlayerEnt) {
    // persist current state under the token, then drop from the live world
    const rec: any = {
      token: p.token, name: p.name, cls: p.cls, level: p.level, xp: p.xp, gold: p.gold,
      potions: p.potions, boons: p.boons, pendingBoons: p.pendingBoons, hp: p.hp, mp: p.mp,
      area: p.area, x: p.x, y: p.y, inv: p.inv, eq: p.eq, createdAt: p.createdAt,
    };
    this.byToken.set(p.token, rec);
    this.players.delete(p.id);
    if (p.partyId) this.leaveParty(p);
    p.conn = null;
    this.save();
  }

  chat(p: PlayerEnt, text: string, ch: ChatMsg['ch'] = 'say', to?: string) {
    const msg: ChatMsg = { from: p.name, text, ch, to, id: this.chatId++, t: Date.now() };
    const targets = this.playersInArea(p.area);
    for (const q of targets) {
      if (ch === 'whisper' && q.name !== to && q.name !== p.name) continue;
      if (ch === 'party') { if (q.partyId !== p.partyId || !p.partyId) continue; }
      this.send(q, { t: 'chat', msg });
    }
    this.ev({ k: 'chat', from: p.name, text, ch, id: msg.id, to, area: p.area });
  }
  playersInArea(a: AreaId): PlayerEnt[] {
    return [...this.players.values()].filter(p => p.area === a && !p.dead);
  }

  send(p: PlayerEnt, m: ServerMsg) {
    if (p.conn && p.conn.readyState === 1) {
      try { p.conn.send(JSON.stringify(m)); } catch { /* drop */ }
    }
  }
  broadcast(m: ServerMsg, area?: AreaId) {
    for (const p of this.players.values()) {
      if (area && p.area !== area) continue;
      this.send(p, m);
    }
  }

  // ------------------------------------------------------------------ main loop
  tick(dt: number) {
    this.t += dt * 1000;
    const nowMs = Date.now();
    // players
    for (const p of this.players.values()) this.tickPlayer(p, dt, nowMs);
    // monsters
    for (const m of this.monsters.values()) this.tickMonster(m, dt, nowMs);
    // projectiles
    for (const pr of this.projs.values()) this.tickProj(pr, dt);
    // npcs
    for (const n of this.npcs.values()) this.tickNpc(n, dt);
    // loot bob
    for (const l of this.loots.values()) l.bob += dt;
    // boss respawn
    if (this.boss && this.boss.dead && nowMs > this.bossRespawnAt) this.respawnBoss();
  }

  tickPlayer(p: PlayerEnt, dt: number, nowMs: number) {
    // movement
    if (p.moving && !p.dead) {
      const spd = this.playerSpeed(p);
      const dx = p.tx - p.x, dy = p.ty - p.y;
      const d = Math.hypot(dx, dy);
      if (d < 0.12) { p.moving = false; p.anim = 'idle'; }
      else {
        const step = Math.min(d, spd * dt);
        p.x += (dx / d) * step; p.y += (dy / d) * step;
        p.dir = dirIndex(dx, dy);
        if (p.anim !== 'attack' && p.castT <= 0) p.anim = 'walk';
        this.collide(p);
      }
    }
    p.animT += dt;
    if (p.castT > 0) { p.castT -= dt; }
    if (p.attackT > 0) p.attackT -= dt;
    if (p.castT > 0) p.anim = 'cast';
    else if (p.attackT > 0) p.anim = 'attack';
    else if (p.moving) p.anim = 'walk';
    else p.anim = 'idle';
    if (p.dead) p.anim = 'dead';
    // regen
    const s = p.stats;
    if (p.hp < p.hpMax) p.hp = Math.min(p.hpMax, p.hp + (2 + s.regen) * dt * 0.5 + p.hpMax * 0.004 * dt);
    if (p.mp < p.mpMax) p.mp = Math.min(p.mpMax, p.mp + (3 + p.level * 0.4) * dt);
    // dots
    if (p.burn && nowMs > p.burn.until) p.burn = undefined;
    if (p.poison && nowMs > p.poison.until) p.poison = undefined;
    if (p.burn) this.damage(p, p.burn.dps * dt, undefined, { silent: true, el: 'fire' });
    if (p.poison) this.damage(p, p.poison.dps * dt, undefined, { silent: true, el: 'shadow' });
    p.buffs = p.buffs.filter(b => b.until > nowMs);
    p.statuses = p.statuses.filter(st => st.until > nowMs);
    // level pending boons handled on gain
  }

  playerSpeed(p: PlayerEnt): number {
    let s = p.stats.moveSpeed;
    for (const b of p.buffs) if (b.stat === 'moveSpeed') s *= 1 + b.pct;
    for (const st of p.statuses) if (st.kind === 'slow') s *= (1 - st.power);
    if (p.dead) s = 0;
    return s;
  }

  collide(e: { x: number; y: number }) {
    const area = (e as any).area as AreaId;
    const solids = this.solids[area] || [];
    for (const s of solids) {
      const dx = e.x - s.x, dy = e.y - s.y;
      const d = Math.hypot(dx, dy);
      const min = s.r + 0.35;
      if (d < min && d > 0.0001) {
        e.x = s.x + (dx / d) * min; e.y = s.y + (dy / d) * min;
      }
    }
    const half = AREAS[area].w / 2 - 1.5;
    e.x = clamp(e.x, -half, half); e.y = clamp(e.y, -half, half);
  }

  tickMonster(m: MonEnt, dt: number, nowMs: number) {
    if (m.dead) {
      m.deadT += dt;
      if (m.type !== 'hollow_king' && nowMs > m.respawnAt) this.respawnMonster(m);
      return;
    }
    if (m.statuses.some(s => s.kind === 'stun' && s.until > nowMs)) { m.anim = 'hurt'; return; }
    m.animT += dt;
    if (m.atkT > 0) m.atkT -= dt;
    m.statuses = m.statuses.filter(s => s.until > nowMs);
    // dots on monsters
    if ((m as any).burn && nowMs > (m as any).burn.until) (m as any).burn = undefined;
    if ((m as any).poison && nowMs > (m as any).poison.until) (m as any).poison = undefined;
    if ((m as any).burn) this.damage(m, (m as any).burn.dps * dt, undefined, { silent: true, el: 'fire' });
    if ((m as any).poison) this.damage(m, (m as any).poison.dps * dt, undefined, { silent: true, el: 'shadow' });
    if (m.dead) return;

    const players = this.playersInArea(m.area);
    // acquire target
    let target: PlayerEnt | null = null;
    let best = 1e9;
    for (const p of players) {
      const d = dist(p.x, p.y, m.x, m.y);
      const aggro = m.def.aggro * (m.type === 'hollow_king' ? 1.4 : 1);
      if (d < aggro && d < best) { best = d; target = p; }
    }
    if (m.def.boss) { this.tickBoss(m, dt, nowMs, target, players); return; }

    // leader aura handled in damage calc
    if (target) {
      m.targetId = target.id;
      const d = best;
      if (m.state === 'windup') {
        if (nowMs >= m.windupUntil) { this.monsterAttack(m, target); m.state = 'chase'; }
      } else if (m.dashUntil > nowMs) {
        m.x += m.dashVx * dt; m.y += m.dashVy * dt; this.collide(m);
        m.anim = 'walk';
        if (dist(m.x, m.y, target.x, target.y) < m.def.atkRange + 0.4) { this.monsterAttack(m, target); m.dashUntil = 0; }
      } else if (d > m.def.atkRange) {
        m.state = 'chase'; m.anim = 'walk';
        const spd = m.def.speed * (m.statuses.some(s => s.kind === 'root') ? 0 : 1);
        const dx = target.x - m.x, dy = target.y - m.y;
        const dd = Math.hypot(dx, dy) || 1;
        m.x += (dx / dd) * spd * dt; m.y += (dy / dd) * spd * dt;
        m.dir = dirIndex(dx, dy);
        this.collide(m);
        // ranged keeps distance
        if (m.def.kind === 'ranged' && d < m.def.atkRange * 0.6) {
          m.x -= (dx / dd) * spd * dt; m.y -= (dy / dd) * spd * dt; this.collide(m);
        }
      } else {
        // in range: wind up then attack
        if (m.atkT <= 0) {
          m.state = 'windup'; m.windupUntil = nowMs + (m.def.telegraph ? m.def.telegraph * 1000 : 250);
          m.atkT = m.def.atkCd; m.anim = 'attack';
          m.dir = dirIndex(target.x - m.x, target.y - m.y);
          if (m.def.kind === 'charger') {
            const dd = Math.hypot(target.x - m.x, target.y - m.y) || 1;
            m.dashVx = ((target.x - m.x) / dd) * m.def.speed * 3.2;
            m.dashVy = ((target.y - m.y) / dd) * m.def.speed * 3.2;
            m.dashUntil = nowMs + 600;
          }
        } else { m.state = 'chase'; m.anim = 'idle'; }
      }
    } else {
      // wander near home
      m.targetId = undefined;
      m.wanderT -= dt;
      if (m.wanderT <= 0) {
        m.wanderT = 2 + this.rng() * 4;
        m.wx = m.hx + (this.rng() * 2 - 1) * 6; m.wy = m.hy + (this.rng() * 2 - 1) * 6;
      }
      const d = dist(m.x, m.y, m.wx, m.wy);
      if (d > 0.5) {
        m.anim = 'walk';
        const spd = m.def.speed * 0.5;
        const dx = m.wx - m.x, dy = m.wy - m.y; const dd = Math.hypot(dx, dy) || 1;
        m.x += (dx / dd) * spd * dt; m.y += (dy / dd) * spd * dt; m.dir = dirIndex(dx, dy);
        this.collide(m);
      } else m.anim = 'idle';
      // leash
      if (dist(m.x, m.y, m.hx, m.hy) > 26) { m.hx = m.x; m.hy = m.y; }
    }
  }

  monsterAttack(m: MonEnt, target: PlayerEnt) {
    const d = dist(m.x, m.y, target.x, target.y);
    this.ev({ k: 'fx', id: m.def.fx, x: m.x, y: m.y, tx: target.x, ty: target.y, area: m.area });
    this.ev({ k: 'sfx', id: m.def.sfx, x: m.x, y: m.y, area: m.area });
    if (m.def.kind === 'ranged') {
      const dd = Math.hypot(target.x - m.x, target.y - m.y) || 1;
      const pr: ProjEnt = {
        id: this.nextId++, kind: 'proj', area: m.area, x: m.x, y: m.y, dir: dirIndex(target.x - m.x, target.y - m.y),
        anim: 'fly', animT: 0, hp: 1, hpMax: 1, dead: false, deadT: 0,
        from: m.id, vx: (target.x - m.x) / dd, vy: (target.y - m.y) / dd, speed: 12,
        dmg: m.def.dmg, pierce: 0, life: 2, hitIds: [],
      };
      this.projs.set(pr.id, pr);
    } else {
      if (d <= m.def.atkRange + 0.6) this.hitPlayer(m, target, m.def.dmg);
    }
  }

  tickBoss(m: MonEnt, dt: number, nowMs: number, target: PlayerEnt | null, players: PlayerEnt[]) {
    if (m.dead) return;
    const frac = m.hp / m.hpMax;
    const wantPhase = frac > 0.66 ? 1 : frac > 0.33 ? 2 : 3;
    if (wantPhase !== m.bossPhase) {
      m.bossPhase = wantPhase;
      this.ev({ k: 'boss', phase: wantPhase, hp: m.hp, hpMax: m.hpMax, name: m.name, enrage: wantPhase === 3, area: m.area });
      this.broadcast({ t: 'err', code: 'boss', msg: `The Hollow King enters phase ${wantPhase}${wantPhase === 3 ? ' - enraged' : ''}.` });
      this.ev({ k: 'sfx', id: 'boss_phase', x: m.x, y: m.y, area: m.area });
      this.ev({ k: 'shake', v: 1, area: m.area });
      if (wantPhase >= 2) this.spawnAdds(m, wantPhase === 3 ? 4 : 2);
    }
    m.bossT += dt;
    if (!target) { m.anim = 'idle'; return; }
    const d = dist(m.x, m.y, target.x, target.y);
    const rage = m.bossPhase === 3 ? 1.35 : m.bossPhase === 2 ? 1.12 : 1;
    if (m.state === 'windup') {
      if (nowMs >= m.windupUntil) {
        m.state = 'chase';
        // boss slam: aoe around him
        this.ev({ k: 'fx', id: 'slam', x: m.x, y: m.y, r: 6, area: m.area });
        this.ev({ k: 'sfx', id: 'smash', x: m.x, y: m.y, area: m.area });
        this.ev({ k: 'shake', v: 0.8, area: m.area });
        for (const p of players) {
          const pd = dist(p.x, p.y, m.x, m.y);
          if (pd < 6) this.hitPlayer(m, p, m.def.dmg * (1 + (6 - pd) / 12), true);
        }
        if (m.bossPhase >= 2 && this.rng() < 0.5) this.fireNova(m);
      }
      return;
    }
    if (d > m.def.atkRange) {
      m.anim = 'walk';
      const spd = m.def.speed * rage;
      const dx = target.x - m.x, dy = target.y - m.y; const dd = Math.hypot(dx, dy) || 1;
      m.x += (dx / dd) * spd * dt; m.y += (dy / dd) * spd * dt; m.dir = dirIndex(dx, dy);
      this.collide(m);
    } else if (m.atkT <= 0) {
      m.atkT = m.def.atkCd / rage;
      m.state = 'windup';
      m.windupUntil = nowMs + (m.def.telegraph || 0.9) * 1000 * (m.bossPhase === 3 ? 0.7 : 1);
      m.anim = 'attack';
      m.dir = dirIndex(target.x - m.x, target.y - m.y);
      // phase 3: teleport toward target sometimes
      if (m.bossPhase === 3 && this.rng() < 0.25) {
        m.x = target.x + (this.rng() * 2 - 1) * 3; m.y = target.y + (this.rng() * 2 - 1) * 3;
        this.ev({ k: 'fx', id: 'nova', x: m.x, y: m.y, r: 4, area: m.area });
      }
    } else { m.anim = 'idle'; m.state = 'chase'; }
  }

  fireNova(m: MonEnt) {
    this.ev({ k: 'fx', id: 'nova', x: m.x, y: m.y, r: 9, area: m.area });
    this.ev({ k: 'sfx', id: 'nova', x: m.x, y: m.y, area: m.area });
    for (const p of this.playersInArea(m.area)) {
      if (dist(p.x, p.y, m.x, m.y) < 9) this.hitPlayer(m, p, m.def.dmg * 0.7, true);
    }
  }

  spawnAdds(m: MonEnt, n: number) {
    for (let i = 0; i < n; i++) {
      const a = this.rng() * Math.PI * 2;
      const g = this.spawnMonster('throne', 'king_guard', m.x + Math.cos(a) * 5, m.y + Math.sin(a) * 5, false);
      g.summoned = true;
      this.ev({ k: 'spawn', i: g.id, t: 'm', x: g.x, y: g.y, c: g.type, l: g.level, n: g.name, area: 'throne' });
    }
  }

  respawnBoss() {
    if (!this.boss) return;
    const b = this.boss;
    b.dead = false; b.hp = b.hpMax; b.bossPhase = 1; b.state = 'idle'; b.summoned = false;
    b.x = 0; b.y = -6; b.respawnAt = 0;
    this.ev({ k: 'spawn', i: b.id, t: 'm', x: b.x, y: b.y, c: b.type, l: b.level, n: b.name, area: 'throne' });
    this.broadcast({ t: 'err', code: 'boss', msg: 'The Hollow King rises again on his throne.' });
  }

  respawnMonster(m: MonEnt) {
    m.dead = false; m.hp = m.hpMax; m.state = 'idle'; m.x = m.hx; m.y = m.hy; m.statuses = [];
    (m as any).burn = undefined; (m as any).poison = undefined;
    this.ev({ k: 'spawn', i: m.id, t: 'm', x: m.x, y: m.y, c: m.type, l: m.level, n: m.name, area: m.area });
  }

  tickProj(pr: ProjEnt, dt: number) {
    pr.life -= dt;
    pr.x += pr.vx * pr.speed * dt; pr.y += pr.vy * pr.speed * dt;
    if (pr.life <= 0) { this.projs.delete(pr.id); return; }
    if (pr.from >= 0 && this.monsters.has(pr.from)) {
      // monster projectile -> hit players
      for (const p of this.playersInArea(pr.area)) {
        if (dist(p.x, p.y, pr.x, pr.y) < 0.8) {
          const m = this.monsters.get(pr.from)!;
          this.hitPlayer(m, p, pr.dmg);
          this.projs.delete(pr.id);
          return;
        }
      }
    } else {
      // player projectile -> hit monsters
      for (const m of this.monsters.values()) {
        if (m.area !== pr.area || m.dead) continue;
        if (pr.hitIds.includes(m.id)) continue;
        if (dist(m.x, m.y, pr.x, pr.y) < 0.9 + m.def.scale * 0.4) {
          const src = this.players.get(pr.from);
          this.hitMonster(src, m, pr.dmg, pr.skill, pr.el);
          pr.hitIds.push(m.id);
          if (pr.pierce-- <= 0) { this.projs.delete(pr.id); return; }
        }
      }
    }
    const half = AREAS[pr.area].w / 2;
    if (Math.abs(pr.x) > half || Math.abs(pr.y) > half) this.projs.delete(pr.id);
  }

  tickNpc(n: NpcEnt, dt: number) {
    n.wanderT -= dt;
    if (n.wanderT <= 0) {
      n.wanderT = 3 + this.rng() * 6;
      if (this.rng() < 0.5) { n.tx = n.x; n.ty = n.y; }
      else { n.tx = n.wx + (this.rng() * 2 - 1) * 6; n.ty = n.wy + (this.rng() * 2 - 1) * 6; }
    }
    const d = dist(n.x, n.y, n.tx, n.ty);
    if (d > 0.3) {
      n.anim = 'walk';
      const spd = 1.6;
      const dx = n.tx - n.x, dy = n.ty - n.y; const dd = Math.hypot(dx, dy) || 1;
      n.x += (dx / dd) * spd * dt; n.y += (dy / dd) * spd * dt; n.dir = dirIndex(dx, dy);
      this.collide(n);
    } else n.anim = 'idle';
    n.animT += dt;
  }

  // ------------------------------------------------------------------ combat
  armorMult(armor: number) { return 1 - armor / (armor + 70); }

  hitPlayer(m: MonEnt, p: PlayerEnt, raw: number, ignoreRange = false) {
    if (p.dead) return;
    // evasion
    const ev = p.buffs.filter(b => b.stat === 'evasion').reduce((a, b) => a + b.pct, 0) + p.stats.evasion;
    if (this.rng() < Math.min(0.75, ev)) {
      this.ev({ k: 'dmg', a: p.id, b: m.id, v: 0, kind: 'miss', area: p.area, pos: { x: p.x, y: p.y } });
      this.ev({ k: 'sfx', id: 'miss', x: p.x, y: p.y, area: p.area });
      return;
    }
    let dmg = raw * this.armorMult(p.stats.armor);
    const dr = p.buffs.filter(b => b.stat === 'dr').reduce((a, b) => a + b.pct, 0) + p.stats.dr;
    dmg *= 1 - Math.min(0.8, dr);
    // shred debuff
    const shred = p.statuses.filter(s => s.kind === 'shred').reduce((a, s) => a + s.power, 0);
    dmg *= 1 + Math.min(1, shred / 100);
    this.damage(p, dmg, m);
    // thorns reflect
    const th = p.stats.thorns + p.buffs.filter(b => b.stat === 'thorns').reduce((a, b) => a + b.pct * 30, 0);
    if (th > 0 && !m.dead) this.damage(m, th, p, { silent: true });
    // leech drain for leeches
    if (m.type === 'leech' && !m.dead) { m.hp = Math.min(m.hpMax, m.hp + dmg * 0.3); }
  }

  damage(target: Ent, amount: number, source: Ent | undefined, opts?: { silent?: boolean; el?: string; crit?: boolean }) {
    if (target.dead) return;
    amount = Math.max(0, amount);
    target.hp -= amount;
    if (!opts?.silent && source && source.kind === 'player') {
      this.ev({ k: 'dmg', a: source.id, b: target.id, v: Math.round(amount), crit: opts?.crit, el: opts?.el, area: target.area, pos: { x: target.x, y: target.y } });
    } else if (!opts?.silent) {
      this.ev({ k: 'dmg', a: -1, b: target.id, v: Math.round(amount), area: target.area, pos: { x: target.x, y: target.y } });
    }
    if (target.hp <= 0) this.kill(target, source);
  }

  kill(target: Ent, source: Ent | undefined) {
    target.dead = true; target.deadT = 0; target.hp = 0;
    if (target.kind === 'player') {
      const p = target as PlayerEnt;
      this.ev({ k: 'die', i: p.id, cls: p.cls, area: p.area, pos: { x: p.x, y: p.y } });
      this.ev({ k: 'sfx', id: 'death', x: p.x, y: p.y, area: p.area });
      const loss = Math.min(p.gold, Math.floor(5 + p.level * 2));
      p.gold -= loss;
      setTimeout(() => this.respawnPlayer(p), RESPAWN_MS);
      this.send(p, { t: 'err', code: 'dead', msg: 'You died. The ash takes a little of you.' });
      this.sysMsg(`${p.name} has fallen in the ${AREAS[p.area].name}.`);
      this.leaveParty(p);
      return;
    }
    if (target.kind === 'monster') {
      const m = target as MonEnt;
      this.ev({ k: 'die', i: m.id, area: m.area, pos: { x: m.x, y: m.y }, by: source?.id });
      this.ev({ k: 'sfx', id: 'death', x: m.x, y: m.y, area: m.area });
      if (m.type === 'hollow_king') { this.onBossDeath(m, source); return; }
      m.respawnAt = Date.now() + 45000 + this.rng() * 30000;
      // loot
      this.dropLoot(m, source);
      // xp
      const xpBase = m.def.xp * (m.leader ? 1.5 : 1);
      this.awardXp(source as PlayerEnt | undefined, xpBase, m);
      // wisp explode
      if (m.type === 'wisp') {
        this.ev({ k: 'fx', id: 'nova', x: m.x, y: m.y, r: 3, area: m.area });
        for (const p of this.playersInArea(m.area)) if (dist(p.x, p.y, m.x, m.y) < 3) this.damage(p, 6, m, { el: 'fire' });
      }
    }
  }

  onBossDeath(m: MonEnt, source: Ent | undefined) {
    this.bossRespawnAt = Date.now() + 180000;
    this.bossKills++;
    // remember the group
    const contrib = [...m.threat.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
    for (const [pid, dmg] of contrib) {
      const p = this.players.get(pid); if (!p) continue;
      let mem = this.bossMemory.find(b => b.name === p.name);
      if (!mem) { mem = { name: p.name, kills: 0, last: 0 }; this.bossMemory.push(mem); }
      mem.kills++; mem.last = Date.now();
      this.ev({ k: 'msg', text: `${p.name} is remembered by the Hollow King.`, kind: 'boss', area: m.area });
    }
    this.bossMemory.sort((a, b) => b.kills - a.kills);
    this.bossMemory = this.bossMemory.slice(0, 12);
    this.ev({ k: 'msg', text: 'The Hollow King falls. Emberhold will sing of this.', kind: 'boss', area: m.area });
    this.broadcast({ t: 'err', code: 'boss', msg: 'The Hollow King has been slain.' });
    this.ev({ k: 'sfx', id: 'boss_die', x: m.x, y: m.y, area: m.area });
    this.ev({ k: 'shake', v: 1.5, area: m.area });
    // big loot
    const drops = 3 + Math.floor(this.rng() * 3);
    for (let i = 0; i < drops; i++) {
      const it = rollItem(this.rng, 20, undefined, i === 0 ? 'legendary' : undefined);
      this.spawnLoot(m.area, m.x + (this.rng() * 2 - 1) * 3, m.y + (this.rng() * 2 - 1) * 3, { item: it });
    }
    const gl = this.spawnLoot(m.area, m.x, m.y + 2, { gold: 500 + Math.floor(this.rng() * 500) });
    gl.owner = source?.id; gl.ownerT = Date.now();
    this.save();
  }

  dropLoot(m: MonEnt, source: Ent | undefined) {
    const d = m.def.drops || { gold: [1, 3], itemChance: 0.1, potionChance: 0.1 };
    const gold = Math.round((d.gold[0] + this.rng() * (d.gold[1] - d.gold[0])) * (1 + m.level * 0.1));
    if (gold > 0) {
      const g = this.spawnLoot(m.area, m.x + (this.rng() * 2 - 1), m.y + (this.rng() * 2 - 1), { gold });
      g.owner = source?.id; g.ownerT = Date.now();
    }
    if (this.rng() < d.potionChance) {
      const po = this.spawnLoot(m.area, m.x + (this.rng() * 2 - 1), m.y + (this.rng() * 2 - 1), { potion: 1 });
      po.owner = source?.id; po.ownerT = Date.now();
    }
    if (this.rng() < d.itemChance * (m.leader ? 1 : 1)) {
      const it = rollItem(this.rng, m.level + (m.leader ? 4 : 0), undefined, m.leader ? undefined : undefined);
      const l = this.spawnLoot(m.area, m.x + (this.rng() * 2 - 1), m.y + (this.rng() * 2 - 1), { item: it });
      l.owner = source?.id; l.ownerT = Date.now();
    }
  }

  spawnLoot(area: AreaId, x: number, y: number, what: { item?: ItemInst; gold?: number; potion?: number }): LootEnt {
    const l: LootEnt = {
      id: this.nextId++, kind: 'loot', area, x, y, dir: 0, anim: 'idle', animT: 0,
      hp: 1, hpMax: 1, dead: false, deadT: 0, bob: this.rng() * 6,
      item: what.item, gold: what.gold, potion: what.potion,
    };
    this.loots.set(l.id, l);
    this.ev({ k: 'spawn', i: l.id, t: 'o', x, y, area });
    return l;
  }

  awardXp(p: PlayerEnt | undefined, base: number, m: MonEnt) {
    if (!p || p.dead) return;
    let targets: PlayerEnt[] = [p];
    if (p.partyId) {
      const party = this.parties.get(p.partyId);
      if (party) targets = party.members.map(id => this.players.get(id)).filter((q): q is PlayerEnt => !!q && q.area === m.area && !q.dead);
      if (!targets.length) targets = [p];
    }
    const share = Math.ceil(base / Math.max(1, targets.length));
    for (const q of targets) {
      const amt = Math.round(base * (q === p ? 1 : 0.8) * (1 + q.stats.xpPct));
      q.xp += amt;
      this.send(q, { t: 'you', you: { xp: q.xp } });
      this.ev({ k: 'xp', v: amt, toId: q.id });
      while (q.level < MAX_LEVEL && q.xp >= xpForLevel(q.level)) {
        q.xp -= xpForLevel(q.level);
        q.level++;
        q.pendingBoons++;
        this.recompute(q);
        q.hp = q.hpMax; q.mp = q.mpMax;
        this.ev({ k: 'lvl', lv: q.level, toId: q.id });
        this.ev({ k: 'sfx', id: 'levelup', x: q.x, y: q.y, area: q.area });
        this.ev({ k: 'fx', id: 'levelup', x: q.x, y: q.y, area: q.area });
        this.sendBoons(q);
        this.sysMsg(`${q.name} reached level ${q.level}.`);
      }
    }
  }

  sendBoons(p: PlayerEnt) {
    const pool = [...Object.values(BOON_MAP)].filter(b => b.cls === 'any' || b.cls === p.cls);
    const opts: string[] = [];
    const copy = [...pool];
    while (opts.length < 3 && copy.length) {
      const i = Math.floor(this.rng() * copy.length);
      opts.push(copy.splice(i, 1)[0].id);
    }
    this.send(p, { t: 'boons', options: opts, pending: p.pendingBoons });
  }

  // ------------------------------------------------------------------ player actions
  hitMonster(src: PlayerEnt | undefined, m: MonEnt, raw: number, skill?: string, el?: string, crit?: boolean) {
    if (m.dead || !src) return;
    m.threat.set(src.id, (m.threat.get(src.id) || 0) + raw);
    let dmg = raw * this.armorMult(m.def.armor);
    const shred = m.statuses.filter(s => s.kind === 'shred').reduce((a, s) => a + s.power, 0);
    dmg *= 1 + Math.min(1, shred / 100);
    // leader aura
    if (m.leader && this.monsters.get(m.leader) && !this.monsters.get(m.leader)!.dead) dmg *= 0.9;
    this.damage(m, dmg, src, { el, crit });
    if (src.stats.lifeSteal > 0 && !m.dead) src.hp = Math.min(src.hpMax, src.hp + dmg * src.stats.lifeSteal);
  }

  doAttack(p: PlayerEnt, targetId?: number, tx?: number, ty?: number) {
    if (p.dead || p.attackT > 0) return;
    const s = p.stats;
    p.attackT = 1 / Math.max(0.4, s.atkSpeed);
    p.anim = 'attack'; p.attackT = p.attackT; p.animT = 0;
    let target = targetId ? this.monsters.get(targetId) : undefined;
    if (target && (target.dead || target.area !== p.area || dist(p.x, p.y, target.x, target.y) > 2.6 + target.def.scale)) target = undefined;
    if (!target) {
      // find nearest in front
      const ang = p.dir * Math.PI / 4;
      let best: MonEnt | undefined; let bd = 1e9;
      for (const m of this.monsters.values()) {
        if (m.area !== p.area || m.dead) continue;
        const d = dist(p.x, p.y, m.x, m.y);
        if (d > 2.6 + m.def.scale) continue;
        const a = Math.atan2(m.y - p.y, m.x - p.x);
        let da = Math.abs(((a - ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        if (da < 1.2 && d < bd) { bd = d; best = m; }
      }
      target = best;
    }
    this.ev({ k: 'sfx', id: 'swing', x: p.x, y: p.y, area: p.area });
    if (target) {
      let dmg = s.dmgMin + this.rng() * (s.dmgMax - s.dmgMin);
      const isCrit = this.rng() < s.crit;
      if (isCrit) dmg *= s.critMult;
      const el = p.cls === 'emberwright' ? 'fire' : p.cls === 'nightblade' ? 'shadow' : undefined;
      if (el === 'fire') dmg *= 1 + s.firePct;
      if (el === 'shadow') dmg *= 1 + s.shadowPct;
      this.hitMonster(p, target, dmg, undefined, el, isCrit);
      this.ev({ k: 'fx', id: 'slash', x: target.x, y: target.y, area: p.area });
      this.ev({ k: 'sfx', id: isCrit ? 'crit' : 'hit_light', x: target.x, y: target.y, area: p.area });
      if (isCrit) this.ev({ k: 'shake', v: 0.25, area: p.area });
    } else {
      this.ev({ k: 'fx', id: 'slash', x: p.x + Math.cos(p.dir * Math.PI / 4) * 1.5, y: p.y + Math.sin(p.dir * Math.PI / 4) * 1.5, area: p.area });
    }
  }

  useSkill(p: PlayerEnt, id: string, targetId?: number, tx?: number, ty?: number) {
    const sk = SKILL_MAP[id];
    if (!sk || p.dead) return;
    if (sk.level > p.level) { this.send(p, { t: 'err', code: 'locked', msg: `${sk.name} unlocks at level ${sk.level}.` }); return; }
    const nowMs = Date.now();
    if ((p.cds[id] || 0) > nowMs) return;
    if (p.mp < sk.mana) { this.send(p, { t: 'err', code: 'mana', msg: 'Not enough focus.' }); return; }
    let target = targetId ? (this.monsters.get(targetId) || this.players.get(targetId)) : undefined;
    const tX = tx ?? (target ? target.x : p.x + Math.cos(p.dir * Math.PI / 4) * sk.range);
    const tY = ty ?? (target ? target.y : p.y + Math.sin(p.dir * Math.PI / 4) * sk.range);
    if (!sk.self && target && dist(p.x, p.y, tX, tY) > sk.range + 1.5) {
      this.send(p, { t: 'err', code: 'range', msg: 'Out of range.' }); return;
    }
    p.cds[id] = nowMs + sk.cd * 1000 * (1 - Math.min(0.6, p.stats.cdrPct));
    p.mp -= sk.mana;
    p.dir = dirIndex(tX - p.x, tY - p.y);
    if (sk.cast) { p.castT = sk.cast; p.anim = 'cast'; } else { p.anim = 'attack'; p.animT = 0; }
    this.ev({ k: 'cd', id, t: p.cds[id] - nowMs });
    this.send(p, { t: 'stats', stats: p.stats, hp: Math.round(p.hp), mp: Math.round(p.mp) });

    const el = id.startsWith('e_') ? 'fire' : (id === 'n_poison' || id === 'n_mark' || id === 'n_strike' || id === 'n_execute' || id === 'n_fan' || id === 'n_veil') ? 'shadow' : id === 'e_nova' ? 'frost' : undefined;
    const mult = el === 'fire' ? 1 + p.stats.firePct : el === 'shadow' ? 1 + p.stats.shadowPct : el === 'frost' ? 1 + p.stats.frostPct : 1;
    const base = (sk.dmg + sk.scale * p.level) * mult;

    const inRadius = (cx: number, cy: number, r: number) => [...this.monsters.values()].filter(m => m.area === p.area && !m.dead && dist(m.x, m.y, cx, cy) <= r + m.def.scale * 0.5);
    const inCone = (cx: number, cy: number, ang: number, cone: number, r: number) =>
      [...this.monsters.values()].filter(m => {
        if (m.area !== p.area || m.dead) return false;
        const d = dist(m.x, m.y, cx, cy);
        if (d > r + m.def.scale * 0.5) return false;
        const a = Math.atan2(m.y - cy, m.x - cx);
        let da = Math.abs(((a - ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        return da <= cone / 2;
      });

    switch (sk.kind) {
      case 'melee': {
        const tgt = target && target.kind === 'monster' ? target : undefined;
        const list = sk.cone ? inCone(p.x, p.y, p.dir * Math.PI / 4, sk.cone, sk.range) : (tgt ? [tgt] : inCone(p.x, p.y, p.dir * Math.PI / 4, 1.6, sk.range));
        for (const m of list) {
          let dmg = base * (sk.hits ? 1 : 1);
          if (id === 'w_verdict' && m.hp < m.hpMax * 0.5) dmg *= 1.6;
          const isCrit = this.rng() < p.stats.crit;
          if (isCrit) dmg *= p.stats.critMult;
          this.hitMonster(p, m, dmg, id, el, isCrit);
          this.applyStatus(m, sk);
        }
        this.ev({ k: 'sfx', id: sk.sfx, x: p.x, y: p.y, area: p.area });
        break;
      }
      case 'aoe': {
        const cx = sk.aoeSelf ? p.x : tX, cy = sk.aoeSelf ? p.y : tY;
        const r = sk.radius || 3;
        const ticks = sk.hits || 1;
        for (let h = 0; h < ticks; h++) {
          setTimeout(() => {
            if (p.dead) return;
            for (const m of inRadius(cx, cy, r)) {
              const isCrit = this.rng() < p.stats.crit;
              let dmg = (base / Math.max(1, ticks * 0.6)) * (isCrit ? p.stats.critMult : 1);
              this.hitMonster(p, m, dmg, id, el, isCrit);
              this.applyStatus(m, sk);
            }
          }, h * 180);
        }
        this.ev({ k: 'fx', id: sk.fx, x: cx, y: cy, r, area: p.area });
        this.ev({ k: 'sfx', id: sk.sfx, x: cx, y: cy, area: p.area });
        if (sk.status?.kind === 'knock') {
          for (const m of inRadius(cx, cy, r)) {
            const d = dist(m.x, m.y, cx, cy) || 1;
            m.x += ((m.x - cx) / d) * sk.status.power; m.y += ((m.y - cy) / d) * sk.status.power;
            this.collide(m);
          }
        }
        break;
      }
      case 'proj': {
        const d = Math.hypot(tX - p.x, tY - p.y) || 1;
        const pr: ProjEnt = {
          id: this.nextId++, kind: 'proj', area: p.area, x: p.x, y: p.y, dir: dirIndex(tX - p.x, tY - p.y),
          anim: 'fly', animT: 0, hp: 1, hpMax: 1, dead: false, deadT: 0,
          from: p.id, vx: (tX - p.x) / d, vy: (tY - p.y) / d, speed: sk.proj?.speed || 14,
          dmg: base, skill: id, pierce: sk.proj?.pierce || 0, life: sk.proj?.life || 1.2, el, hitIds: [],
        };
        this.projs.set(pr.id, pr);
        this.ev({ k: 'fx', id: sk.fx, x: p.x, y: p.y, tx: tX, ty: tY, area: p.area });
        this.ev({ k: 'sfx', id: sk.sfx, x: p.x, y: p.y, area: p.area });
        break;
      }
      case 'dash': {
        const tgt = target && target.kind === 'monster' ? target : undefined;
        const d = sk.dashDist || 6;
        if (tgt) {
          const a = Math.atan2(tgt.y - p.y, tgt.x - p.x);
          p.x = tgt.x + Math.cos(a) * -1.2; p.y = tgt.y + Math.sin(a) * -1.2;
        } else {
          p.x += Math.cos(p.dir * Math.PI / 4) * d; p.y += Math.sin(p.dir * Math.PI / 4) * d;
        }
        this.collide(p);
        for (const m of inRadius(p.x, p.y, 2.6)) {
          const isCrit = this.rng() < p.stats.crit;
          this.hitMonster(p, m, base * (isCrit ? p.stats.critMult : 1), id, el, isCrit);
        }
        this.ev({ k: 'fx', id: sk.fx, x: p.x, y: p.y, area: p.area });
        this.ev({ k: 'sfx', id: sk.sfx, x: p.x, y: p.y, area: p.area });
        break;
      }
      case 'buff': {
        if (sk.buff) p.buffs.push({ stat: sk.buff.stat, pct: sk.buff.pct, until: nowMs + sk.buff.dur * 1000 });
        if (sk.status) this.applyStatus(p, sk);
        this.ev({ k: 'fx', id: sk.fx, x: p.x, y: p.y, area: p.area });
        this.ev({ k: 'sfx', id: sk.sfx, x: p.x, y: p.y, area: p.area });
        break;
      }
      case 'heal': {
        const near = this.playersInArea(p.area).filter(q => dist(q.x, q.y, p.x, p.y) < 9);
        for (const q of near) {
          const amt = q.hpMax * (sk.healPct || 0.2);
          q.hp = Math.min(q.hpMax, q.hp + amt);
          this.ev({ k: 'heal', a: q.id, v: Math.round(amt), area: p.area, pos: { x: q.x, y: q.y } });
        }
        this.ev({ k: 'fx', id: sk.fx, x: p.x, y: p.y, r: 9, area: p.area });
        this.ev({ k: 'sfx', id: sk.sfx, x: p.x, y: p.y, area: p.area });
        break;
      }
      case 'summon': {
        if (sk.summons) for (let i = 0; i < sk.summons.count; i++) {
          const a = this.rng() * Math.PI * 2;
          const g = this.spawnMonster(p.area, sk.summons.id, p.x + Math.cos(a) * 2, p.y + Math.sin(a) * 2, false);
          this.ev({ k: 'spawn', i: g.id, t: 'm', x: g.x, y: g.y, c: g.type, l: g.level, n: g.name, area: p.area });
        }
        break;
      }
    }
    this.send(p, { t: 'stats', stats: p.stats, hp: Math.round(p.hp), mp: Math.round(p.mp) });
  }

  applyStatus(m: Ent, sk: { status?: { kind: string; dur: number; power: number }; dot?: { dps: number; dur: number } }) {
    if (sk.status) {
      const st = (m as any).statuses || [];
      st.push({ kind: sk.status.kind, until: Date.now() + sk.status.dur * 1000, power: sk.status.power });
      (m as any).statuses = st;
      if (sk.status.kind === 'burn') (m as any).burn = { until: Date.now() + sk.status.dur * 1000, dps: sk.status.power };
      if (sk.status.kind === 'poison') (m as any).poison = { until: Date.now() + sk.status.dur * 1000, dps: sk.status.power * 1.2 };
    }
    if (sk.dot && m.kind === 'monster') {
      (m as any).poison = { until: Date.now() + sk.dot.dur * 1000, dps: sk.dot.dps };
    }
  }

  respawnPlayer(p: PlayerEnt) {
    p.dead = false; p.hp = p.hpMax; p.mp = p.mpMax;
    p.area = 'town'; p.x = CLASSES[p.cls].spawn.x; p.y = CLASSES[p.cls].spawn.y;
    p.tx = p.x; p.ty = p.y; p.moving = false;
    p.buffs = []; p.statuses = []; p.burn = undefined; p.poison = undefined;
    this.ev({ k: 'res', i: p.id, x: p.x, y: p.y, area: 'town' });
    this.send(p, { t: 'area', id: 'town', name: AREAS.town.name, sub: AREAS.town.sub });
    this.send(p, { t: 'you', you: { hp: p.hp, mp: p.mp, area: 'town', x: p.x, y: p.y } });
    this.send(p, { t: 'stats', stats: p.stats, hp: p.hp, mp: p.mp });
  }

  // ------------------------------------------------------------------ inventory
  equip(p: PlayerEnt, uid: number) {
    const idx = p.inv.findIndex(i => i.uid === uid);
    if (idx < 0) return;
    const it = p.inv[idx];
    if (it.cls && it.cls !== p.cls) { this.send(p, { t: 'err', code: 'cls', msg: 'Only your class can wield that.' }); return; }
    const cur = p.eq[it.slot];
    p.inv.splice(idx, 1);
    p.eq[it.slot] = it;
    if (cur) p.inv.push(cur);
    this.recompute(p);
    this.sendInv(p);
    this.ev({ k: 'equip', toId: p.id });
  }
  unequip(p: PlayerEnt, slot: string) {
    const it = p.eq[slot]; if (!it) return;
    p.eq[slot] = null; p.inv.push(it);
    this.recompute(p); this.sendInv(p);
  }
  sendInv(p: PlayerEnt) {
    this.send(p, { t: 'inv', inv: p.inv, eq: p.eq, gold: p.gold, potions: p.potions });
  }
  sell(p: PlayerEnt, uids: number[]) {
    let gained = 0;
    for (const uid of uids) {
      const i = p.inv.findIndex(x => x.uid === uid);
      if (i >= 0) { gained += p.inv[i].gold; p.inv.splice(i, 1); }
      else {
        for (const slot of SLOTS) {
          const it = p.eq[slot];
          if (it && it.uid === uid) { p.eq[slot] = null; gained += it.gold; }
        }
      }
    }
    p.gold += gained;
    this.recompute(p); this.sendInv(p);
    this.send(p, { t: 'gold', v: gained, total: p.gold });
    this.ev({ k: 'sfx', id: 'gold', toId: p.id });
  }
  buy(p: PlayerEnt, baseName: string) {
    const cost = 20 + baseName.length * 3 + p.level * 4;
    if (p.gold < cost) { this.send(p, { t: 'err', code: 'gold', msg: 'Not enough gold.' }); return; }
    const rng = mulberry32(Date.now() & 0xffff);
    const it = rollItem(rng, Math.max(1, p.level), undefined, 'uncommon');
    it.base = baseName; it.name = baseName;
    p.gold -= cost; p.inv.push(it);
    this.sendInv(p);
    this.send(p, { t: 'gold', v: -cost, total: p.gold });
  }
  usePotion(p: PlayerEnt) {
    if (p.potions <= 0) { this.send(p, { t: 'err', code: 'potion', msg: 'No draughts left.' }); return; }
    if ((p.cds['__potion'] || 0) > Date.now()) return;
    p.potions--; p.cds['__potion'] = Date.now() + POTION.cd * 1000;
    const amt = p.hpMax * POTION.heal;
    p.hp = Math.min(p.hpMax, p.hp + amt);
    this.ev({ k: 'heal', a: p.id, v: Math.round(amt), area: p.area, pos: { x: p.x, y: p.y } });
    this.ev({ k: 'sfx', id: 'potion', toId: p.id });
    this.sendInv(p);
    this.send(p, { t: 'stats', stats: p.stats, hp: Math.round(p.hp), mp: Math.round(p.mp) });
  }

  pickup(p: PlayerEnt, id: number) {
    const l = this.loots.get(id);
    if (!l || l.area !== p.area || p.dead) return;
    if (dist(p.x, p.y, l.x, l.y) > 3.0) { this.send(p, { t: 'err', code: 'range', msg: 'Too far.' }); return; }
    if (l.owner && l.owner !== p.id && Date.now() - (l.ownerT || 0) < 8000) {
      this.send(p, { t: 'err', code: 'loot', msg: 'Someone else claimed that.' }); return;
    }
    this.loots.delete(id);
    this.ev({ k: 'despawn', i: id, area: p.area });
    if (l.item) { p.inv.push(l.item); this.sendInv(p); this.ev({ k: 'loot', item: l.item, toId: p.id }); this.ev({ k: 'sfx', id: 'loot', toId: p.id }); }
    if (l.gold) { p.gold += l.gold; this.sendInv(p); this.ev({ k: 'gold', v: l.gold, total: p.gold, toId: p.id }); }
    if (l.potion) { p.potions += l.potion; this.sendInv(p); this.ev({ k: 'loot', potion: l.potion, toId: p.id }); }
  }

  // ------------------------------------------------------------------ portals / areas
  usePortal(p: PlayerEnt, id: string) {
    const def = AREAS[p.area];
    const portal = def.portals.find(x => x.id === id);
    if (!portal) return;
    if (portal.level && p.level < portal.level) { this.send(p, { t: 'err', code: 'level', msg: `${portal.label} requires level ${portal.level}.` }); return; }
    const from = p.area;
    p.area = portal.to;
    const back = AREAS[portal.to].portals.find(x => x.to === from);
    p.x = back ? back.x + 2 : 0; p.y = back ? back.y + 2 : 0;
    // nudge out of solids
    this.collide(p);
    p.tx = p.x; p.ty = p.y; p.moving = false;
    this.send(p, { t: 'area', id: p.area, name: AREAS[p.area].name, sub: AREAS[p.area].sub });
    this.ev({ k: 'sfx', id: 'portal', toId: p.id });
    this.ev({ k: 'fx', id: 'portal', x: p.x, y: p.y, area: p.area });
    this.send(p, { t: 'stats', stats: p.stats, hp: Math.round(p.hp), mp: Math.round(p.mp) });
  }

  // ------------------------------------------------------------------ parties
  partyOp(p: PlayerEnt, op: string, name?: string, id?: number) {
    if (op === 'invite') {
      const q = [...this.players.values()].find(x => x.name.toLowerCase() === (name || '').toLowerCase());
      if (!q) { this.send(p, { t: 'err', code: 'party', msg: 'No one by that name.' }); return; }
      if (!q.invites.includes(p.id)) q.invites.push(p.id);
      this.send(q, { t: 'party', op: 'invite', text: `${p.name} invites you to a party. Type /accept to join.` });
      this.send(p, { t: 'err', code: 'party', msg: `Invited ${q.name}.` });
      return;
    }
    if (op === 'accept') {
      const inviterId = p.invites.shift();
      const src = inviterId ? this.players.get(inviterId) : undefined;
      if (!src || src.dead) { this.send(p, { t: 'err', code: 'party', msg: 'No pending invite.' }); return; }
      this.joinParty(p, src);
      this.sysMsg(`${p.name} joined ${src.name}'s party.`);
      return;
    }
    if (op === 'leave') this.leaveParty(p);
  }

  joinParty(a: PlayerEnt, b: PlayerEnt) {
    let party = this.parties.get(a.partyId || -1);
    if (!party) party = this.parties.get(b.partyId || -1);
    if (!party) {
      party = { id: this.nextId++, members: [], leader: a.id };
      this.parties.set(party.id, party);
    }
    if (!party.members.includes(a.id)) party.members.push(a.id);
    if (!party.members.includes(b.id)) party.members.push(b.id);
    a.partyId = party.id; b.partyId = party.id;
    this.sendParty(party);
  }
  leaveParty(p: PlayerEnt) {
    if (!p.partyId) return;
    const party = this.parties.get(p.partyId);
    p.partyId = undefined;
    if (party) {
      party.members = party.members.filter(id => id !== p.id);
      if (!party.members.length) this.parties.delete(party.id);
      else { if (party.leader === p.id) party.leader = party.members[0]; this.sendParty(party); }
    }
    this.send(p, { t: 'party', op: 'leave', text: 'You leave the party.', members: [] });
  }
  sendParty(party: Party) {
    for (const id of party.members) {
      const p = this.players.get(id); if (!p) continue;
      this.send(p, {
        t: 'party', op: 'state', text: '',
        members: party.members.map(mid => {
          const q = this.players.get(mid)!;
          return { id: q.id, name: q.name, level: q.level, hp: Math.round(q.hp), hpMax: q.hpMax, cls: q.cls, leader: party.leader === mid };
        }),
      });
    }
  }

  // ------------------------------------------------------------------ trading
  tradeKey(a: number, b: number) { return a < b ? `${a}:${b}` : `${b}:${a}`; }
  tradeState(p: PlayerEnt): TradeState | undefined {
    for (const [k, v] of this.trades) if (v.a === p.id || v.b === p.id) return v;
    return undefined;
  }
  tradeOp(p: PlayerEnt, op: string, targetId?: number, uid?: number, gold?: number) {
    if (op === 'request') {
      const q = this.players.get(targetId || -1);
      if (!q || q === p || q.dead) { this.send(p, { t: 'err', code: 'trade', msg: 'No such player.' }); return; }
      if (this.tradeState(p)) { this.send(p, { t: 'err', code: 'trade', msg: 'Already trading.' }); return; }
      const st: TradeState = { a: p.id, b: q.id, ga: 0, gb: 0, ia: [], ib: [], ra: false, rb: false };
      this.trades.set(this.tradeKey(p.id, q.id), st);
      this.sendTrade(st);
      this.send(q, { t: 'err', code: 'trade', msg: `${p.name} wants to trade. /trade accept to join.` });
      this.tradePending = this.tradePending || new Map();
      this.tradePending.set(q.id, p.id);
      return;
    }
    const st = this.tradeState(p);
    if (op === 'accept') {
      const pend = this.tradePending?.get(p.id);
      if (!pend) { this.send(p, { t: 'err', code: 'trade', msg: 'No trade request.' }); return; }
      const q = this.players.get(pend);
      if (!q) return;
      this.tradePending?.delete(p.id);
      const key = this.tradeKey(p.id, q.id);
      let s = this.trades.get(key);
      if (!s) { s = { a: p.id, b: q.id, ga: 0, gb: 0, ia: [], ib: [], ra: false, rb: false }; this.trades.set(key, s); }
      this.sendTrade(s);
      return;
    }
    if (!st) { this.send(p, { t: 'err', code: 'trade', msg: 'Not trading.' }); return; }
    const mine = st.a === p.id ? 'a' : 'b';
    if (op === 'add' && uid != null) {
      const i = p.inv.findIndex(x => x.uid === uid);
      if (i < 0) return;
      const it = p.inv.splice(i, 1)[0];
      (st[mine === 'a' ? 'ia' : 'ib'] as number[]).push(it.uid);
      (st as any)['item_' + mine] = (st as any)['item_' + mine] || [];
      (st as any)['item_' + mine].push(it);
      st.ra = false;
    } else if (op === 'remove' && uid != null) {
      const arr = (st as any)['item_' + mine] as ItemInst[] | undefined;
      if (arr) {
        const i = arr.findIndex(x => x.uid === uid);
        if (i >= 0) { const it = arr.splice(i, 1)[0]; p.inv.push(it); st.ra = false; }
      }
    } else if (op === 'ready') {
      if (mine === 'a') st.ra = true; else st.rb = true;
      // both ready -> complete
      if (st.ra && st.rb) this.completeTrade(st);
    } else if (op === 'gold') {
      const amt = clamp(Math.floor(gold || 0), 0, p.gold);
      if (mine === 'a') st.ga = amt; else st.gb = amt;
      st.ra = false;
    } else if (op === 'cancel') {
      this.cancelTrade(st);
      return;
    }
    this.sendTrade(st);
  }
  tradePending: Map<number, number> | null = null;

  cancelTrade(st: TradeState) {
    for (const id of [st.a, st.b]) {
      const p = this.players.get(id); if (!p) continue;
      const mine = st.a === id ? 'a' : 'b';
      const arr = (st as any)['item_' + mine] as ItemInst[] | undefined;
      if (arr) for (const it of arr) p.inv.push(it);
      p.gold += mine === 'a' ? st.ga : st.gb;
      this.sendInv(p);
      this.send(p, { t: 'trade', op: 'cancel', text: 'Trade cancelled.', state: null });
    }
    this.trades.delete(this.tradeKey(st.a, st.b));
  }

  completeTrade(st: TradeState) {
    const A = this.players.get(st.a), B = this.players.get(st.b);
    if (!A || !B) { this.trades.delete(this.tradeKey(st.a, st.b)); return; }
    const ia = (st as any).item_a as ItemInst[] | undefined || [];
    const ib = (st as any).item_b as ItemInst[] | undefined || [];
    for (const it of ia) B.inv.push(it);
    for (const it of ib) A.inv.push(it);
    A.gold -= st.ga; B.gold -= st.gb;
    A.gold += st.gb; B.gold += st.ga;
    A.tradeWith = undefined; B.tradeWith = undefined;
    this.trades.delete(this.tradeKey(st.a, st.b));
    for (const p of [A, B]) { this.sendInv(p); this.recompute(p); this.send(p, { t: 'trade', op: 'done', text: 'Trade complete.', state: null }); }
    this.sysMsg(`${A.name} and ${B.name} finished trading.`);
  }

  sendTrade(st: TradeState) {
    const pack = (st: TradeState) => ({
      a: st.a, b: st.b, ga: st.ga, gb: st.gb, ra: st.ra, rb: st.rb,
      ia: ((st as any).item_a || []).map((it: ItemInst) => it), ib: ((st as any).item_b || []).map((it: ItemInst) => it),
    });
    for (const id of [st.a, st.b]) {
      const p = this.players.get(id); if (!p) continue;
      this.send(p, { t: 'trade', op: 'state', text: '', state: pack(st) });
    }
  }

  // ------------------------------------------------------------------ snapshots
  snapshot(p: PlayerEnt): SnapEnt[] {
    const out: SnapEnt[] = [];
    const cx = p.x, cy = p.y;
    out.push({ i: p.id, x: r2(p.x), y: r2(p.y), d: p.dir, a: animCode(p), h: p.hpMax ? p.hp / p.hpMax : 1, t: 'p', c: p.cls, l: p.level, n: p.name, e: equipSig(p) });
    for (const q of this.players.values()) {
      if (q === p || q.area !== p.area) continue;
      if (dist2(q.x, q.y, cx, cy) > VIEW * VIEW) continue;
      out.push({ i: q.id, x: r2(q.x), y: r2(q.y), d: q.dir, a: animCode(q), h: q.hpMax ? q.hp / q.hpMax : 1, t: 'p', c: q.cls, l: q.level, n: q.name, e: equipSig(q) });
    }
    for (const m of this.monsters.values()) {
      if (m.area !== p.area || m.dead) continue;
      if (dist2(m.x, m.y, cx, cy) > VIEW * VIEW) continue;
      out.push({ i: m.id, x: r2(m.x), y: r2(m.y), d: m.dir, a: animCode(m), h: m.hpMax ? m.hp / m.hpMax : 1, t: 'm', c: m.type, l: m.level, n: m.name, b: m.bossPhase, s: statusBits(m) });
    }
    for (const n of this.npcs.values()) {
      if (n.area !== p.area) continue;
      if (dist2(n.x, n.y, cx, cy) > VIEW * VIEW) continue;
      out.push({ i: n.id, x: r2(n.x), y: r2(n.y), d: n.dir, a: animCode(n), h: 1, t: 'n', c: n.npcType, n: npcName(n.npcType) });
    }
    for (const l of this.loots.values()) {
      if (l.area !== p.area) continue;
      if (dist2(l.x, l.y, cx, cy) > VIEW * VIEW) continue;
      out.push({ i: l.id, x: r2(l.x), y: r2(l.y), d: 0, a: 0, h: 1, t: 'n', c: l.item ? 'drop_item' : l.gold ? 'drop_gold' : 'drop_potion', n: l.item ? l.item.name : '' });
    }
    for (const pr of this.projs.values()) {
      if (pr.area !== p.area) continue;
      out.push({ i: pr.id, x: r2(pr.x), y: r2(pr.y), d: pr.dir, a: 0, h: 1, t: 'n', c: 'proj_' + (pr.el || 'phys') });
    }
    return out;
  }

  flushEvents() {
    const evs = this.events;
    this.events = [];
    return evs;
  }
}

function r2(v: number) { return Math.round(v * 100) / 100; }

export function animCode(e: Ent): number {
  switch (e.anim) {
    case 'idle': return 0;
    case 'walk': return 1;
    case 'attack': return 2;
    case 'cast': return 3;
    case 'hurt': return 4;
    case 'dead': return 5;
    default: return 0;
  }
}

export function equipSig(p: PlayerEnt): number {
  // 0..: weapon type (0 none,1 sword,2 staff,3 dagger), 4.. armor tier, 8.. glow tier
  const w = p.eq.weapon?.weapon === 'sword' ? 1 : p.eq.weapon?.weapon === 'staff' ? 2 : p.eq.weapon?.weapon === 'dagger' ? 3 : 0;
  const armorTier = Math.min(3, Math.floor((p.eq.chest?.ilvl || 0) / 6));
  let glow = 0;
  for (const s of SLOTS) { const r = p.eq[s]?.rarity; if (r === 'epic') glow = Math.max(glow, 1); if (r === 'legendary') glow = Math.max(glow, 2); }
  return w | (armorTier << 2) | (glow << 4);
}

export function statusBits(m: MonEnt): number {
  let b = 0;
  const now = Date.now();
  for (const s of m.statuses) {
    if (s.until <= now) continue;
    if (s.kind === 'stun') b |= 1;
    if (s.kind === 'root') b |= 2;
    if (s.kind === 'burn') b |= 4;
    if (s.kind === 'poison') b |= 8;
    if (s.kind === 'shred') b |= 16;
  }
  return b;
}

export function npcName(t: string): string {
  return t === 'smith' ? 'Hask the Smith' : t === 'apothecary' ? 'Mora' : t === 'broker' ? 'Old Renn' : 'Townsfolk';
}