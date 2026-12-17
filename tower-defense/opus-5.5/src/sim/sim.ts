// The whole game, with no rendering in it. Same seed + same orders = same result, always.
import type { EnemyKind, TowerKind } from './kinds';
import {
  TICK, NIGHTS, START_SUGAR, START_LIVES, SELL_BACK, TOWER, ENEMY, NIGHT, PATHS, STEP, MOTHER, SPOTS, spotIndex,
  rangeOf, hitsAir, hpMul, bountyMul, nightBonus, MINRANGE, type EnemyDef, type TowerDef,
} from './data';

export type Aim = 'first' | 'strong' | 'last';
export interface Order { wave: number; action: 'build' | 'upgrade' | 'sell' | 'aim'; tower: string; x: number; y: number; path?: 'a' | 'b'; t?: number }
export interface Result { wave: number; lives: number; won: boolean }

export interface Enemy {
  id: number; kind: EnemyKind; def: EnemyDef;
  hp: number; maxHp: number; armour: number; shell: number; shellMax: number;
  route: number; d: number; lane: number; x: number; y: number; hx: number; hy: number; rem: number; walk: number; alt: number;
  // statuses: each holds the time it runs out
  salt: number; saltN: number; saltBy: Tower | null; cold: boolean; cured: boolean;
  sticky: number; jelly: boolean; stickyBy: Tower | null;
  sour: number; sourBy: Tower | null;
  burn: number; burnN: number; burnBy: Tower | null; scorpion: boolean;
  pickle: number; pickleCd: number; caramelCd: number; frothCd: number;
  stun: number; wax: number; amber: Tower | null; lit: number; litMul: number; litBy: Tower | null; seen: number; down: number;
  haste: number; t1: number; t2: number; stage: number; tx: Tower | null;
  flash: number; gone: 0 | 1 | 2; // 1 dead, 2 leaked
  // why did it leak?
  took: number; ox?: number; oy?: number; armourAte: number; shellAte: number; healed: number; dark: number; age: number; outOfReach: number; seenBy: number; resisted: number; snuffed: number;
}

export interface Tower {
  id: number; kind: TowerKind; def: TowerDef; x: number; y: number; spot: number;
  branch: '' | 'a' | 'b'; level: number; spent: number; aim: Aim;
  cd: number; cd2: number; pressure: number; maxP: number; target: Enemy | null; dir: number;
  dark: boolean; web: number; out: number; // disabled until: webbed / snuffed or licked dry
  rate: number; power: number; warm: Tower | null; redBy: Tower | null; ramp: number; red: number;
  dealt: number; assist: number; kills: number; earned: number; nightDealt: number; nightAssist: number; lastNight: number; held: number;
  range: number; air: boolean; active: number; nights: number;
  sleep: number; door: number; // nothing can be in reach before `sleep` (only saves time, never changes a result)
}

interface Shell { t: number; x: number; y: number; by: Tower; from: number }
export interface Zone { kind: 'slick' | 'fog' | 'crystal'; x: number; y: number; r: number; until: number; by: Tower; big?: boolean; born: number; id: number }
export interface Leak { kind: EnemyKind; night: number; frac: number; why: string; fix: string; bite: number; code: string; t: number }

export interface Ev { e: string; x: number; y: number; [k: string]: any }

const HIT_PEPPER = 0, HIT_SALT = 1, HIT_ACID = 2, HIT_HEAT = 3, HIT_BLAST = 4, HIT_RAW = 5;

export class Sim {
  seed: number; private rs: number;
  t = 0; tick = 0; waveTick = 0; night = 0; // night = nights begun
  phase: 'build' | 'wave' | 'won' | 'lost' = 'build';
  sugar = START_SUGAR; lives = START_LIVES;
  enemies: Enemy[] = []; towers: Tower[] = []; at: (Tower | null)[] = SPOTS.map(() => null);
  shells: Shell[] = []; zones: Zone[] = [];
  spawns: { t: number; kind: EnemyKind; route: number }[] = []; spawnI = 0;
  leaks: Leak[] = []; nightLeaks = 0; nightEarned = 0; kills = 0; bonus = 0;
  log: Order[] = []; undoStack: (() => void)[] = []; undoLog: { what: string }[] = [];
  ev: Ev[] = []; record: boolean;
  private nid = 1; private zid = 1; private supportDirty = true; private candles: Tower[] = [];

  constructor(seed = 1, record = false) { this.seed = seed | 0; this.rs = (seed | 0) ^ 0x5bd1e995; this.record = record; for (let i = 0; i < 4; i++) this.rnd(); }

  rnd(): number { // mulberry32
    let t = this.rs = (this.rs + 0x6D2B79F5) | 0;
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  private emit(e: string, x: number, y: number, more?: any) { if (this.record) this.ev.push(more ? { e, x, y, ...more } : { e, x, y }); }

  // ─────────────── player actions. Each returns '' or why it did not happen.

  private note(o: Order) { if (this.phase === 'wave') o.t = this.waveTick; this.log.push(o); }
  private get nextNight() { return this.phase === 'wave' ? this.night : this.night + 1; }

  canBuild(kind: TowerKind, x: number, y: number): '' | 'over' | 'spot' | 'taken' | 'poor' {
    if (this.phase === 'won' || this.phase === 'lost') return 'over';
    const i = spotIndex(x, y); if (i < 0) return 'spot'; if (this.at[i]) return 'taken';
    return this.sugar < TOWER[kind].cost ? 'poor' : '';
  }
  build(kind: TowerKind, x: number, y: number): string {
    const no = this.canBuild(kind, x, y); if (no) return no;
    const def = TOWER[kind], i = spotIndex(x, y);
    const t: Tower = {
      id: this.nid++, kind, def, x, y, spot: i, branch: '', level: 1, spent: def.cost, aim: 'first', cd: 0.25, cd2: 0, pressure: kind === 'fizz' ? 2 : 0, maxP: 8,
      target: null, dir: 0, dark: false, web: 0, out: 0, rate: 1, power: 1, warm: null, redBy: null, ramp: 0, red: 0, dealt: 0, assist: 0, kills: 0, earned: 0, nightDealt: 0, nightAssist: 0, lastNight: 0, held: 0,
      range: def.range, air: def.air, active: -9, nights: 0, sleep: 0, door: Math.min(...PATHS.map(p => Math.sqrt((p.x[0] - x) ** 2 + (p.y[0] - y) ** 2))) - 0.7,
    };
    this.sugar -= def.cost; this.at[i] = t; this.towers.push(t); this.supportDirty = true;
    this.note({ wave: this.nextNight, action: 'build', tower: kind, x, y });
    this.undoStack.push(() => { this.sugar += def.cost; this.drop(t); }); this.undoLog.push({ what: 'build' });
    this.record && this.emit('build', x, y, { tower: t });
    return '';
  }
  upgradeCost(t: Tower, path?: 'a' | 'b'): number { const p = t.branch || path || 'a'; return t.level >= 3 ? Infinity : t.def[p][t.level - 1].cost; }
  upgrade(x: number, y: number, path?: 'a' | 'b'): string {
    if (this.phase === 'won' || this.phase === 'lost') return 'over';
    const i = spotIndex(x, y), t = i < 0 ? null : this.at[i]; if (!t) return 'none';
    if (t.level >= 3) return 'max';
    const p = t.branch || path || 'a';
    const u = t.def[p][t.level - 1]; if (this.sugar < u.cost) return 'poor';
    const was = { ...t };
    this.sugar -= u.cost; t.spent += u.cost; t.branch = p; t.level++;
    t.sleep = 0; t.range = rangeOf(t.kind, t.branch, t.level); t.air = hitsAir(t.kind, t.branch);
    if (t.kind === 'pepper' && p === 'b' && t.level === 2) t.aim = 'strong';
    if (t.kind === 'fizz' && p === 'b') t.maxP = Math.max(t.maxP, 13);
    this.supportDirty = true;
    this.note({ wave: this.nextNight, action: 'upgrade', tower: u.id, x, y });
    this.undoStack.push(() => { this.sugar += u.cost; Object.assign(t, { branch: was.branch, level: was.level, spent: was.spent, range: was.range, sleep: 0, air: was.air, aim: was.aim, maxP: was.maxP }); this.supportDirty = true; }); this.undoLog.push({ what: 'upgrade' });
    this.record && this.emit('upgrade', x, y, { tower: t, up: u });
    return '';
  }
  sellValue(t: Tower) { return Math.floor(t.spent * SELL_BACK); }
  sell(x: number, y: number): string {
    if (this.phase === 'won' || this.phase === 'lost') return 'over';
    const i = spotIndex(x, y), t = i < 0 ? null : this.at[i]; if (!t) return 'none';
    const v = this.sellValue(t); this.sugar += v; this.drop(t);
    this.note({ wave: this.nextNight, action: 'sell', tower: t.kind, x, y });
    this.undoStack.push(() => { this.sugar -= v; this.at[i] = t; this.towers.push(t); this.towers.sort((p, q) => p.id - q.id); this.supportDirty = true; }); this.undoLog.push({ what: 'sell' });
    this.record && this.emit('sell', x, y, { tower: t });
    return '';
  }
  setAim(x: number, y: number, aim: Aim): string {
    const i = spotIndex(x, y), t = i < 0 ? null : this.at[i]; if (!t) return 'none';
    const was = t.aim; if (was === aim) return ''; t.aim = aim;
    this.note({ wave: this.nextNight, action: 'aim', tower: aim, x, y });
    this.undoStack.push(() => { t.aim = was; }); this.undoLog.push({ what: 'aim' });
    return '';
  }
  undo(): string {
    const f = this.undoStack.pop(); if (!f) return '';
    f(); this.log.pop(); return this.undoLog.pop()!.what;
  }
  private drop(t: Tower) {
    this.at[t.spot] = null; this.towers.splice(this.towers.indexOf(t), 1); this.supportDirty = true;
    if (this.zones.length) this.zones = this.zones.filter(z => z.by !== t);
  }

  startNight(): boolean {
    if (this.phase !== 'build') return false;
    this.undoStack.length = 0; this.undoLog.length = 0;
    this.night++; this.phase = 'wave'; this.waveTick = 0; this.nightLeaks = 0; this.nightEarned = 0;
    for (const t of this.towers) { t.nightDealt = 0; t.nightAssist = 0; t.nights++; t.web = 0; t.out = 0; t.sleep = 0; if (t.kind === 'fizz') t.pressure = Math.max(t.pressure, Math.min(t.maxP, 6)); }
    this.spawns = []; this.spawnI = 0;
    for (const [kind, n, gap, at, route] of NIGHT[this.night - 1].g) for (let k = 0; k < n; k++)
      this.spawns.push({ t: at + gap * (k + 0.5 * this.rnd()), kind, route: ENEMY[kind].air ? 2 : (route || 0) });
    this.spawns.sort((a, b) => a.t - b.t);
    if (this.supportDirty) this.support();
    // salt crust has the whole day to grow
    for (const t of this.towers) if (t.kind === 'brine' && t.branch === 'a') { let guard = 12; while (guard-- && this.growCrystal(t)); }
    this.record && this.emit('night', 0, 2, { night: this.night });
    return true;
  }

  // who warms whom, who lights what
  private support() {
    this.supportDirty = false; this.candles = this.towers.filter(t => t.kind === 'candle');
    for (const t of this.towers) {
      t.rate = 1; t.warm = null; t.redBy = null; let pw = 0;
      for (const c of this.towers) {
        if (c === t) continue; const d2 = (c.x - t.x) ** 2 + (c.y - t.y) ** 2;
        if (c.kind === 'candle') {
          const hearth = c.branch === 'a'; const reach = hearth ? 2.3 : 1.5, r = hearth ? 1.4 : 1.2;
          if (d2 <= reach * reach && this.t >= c.out && r > t.rate) { t.rate = r; t.warm = c; }
        } else if (c.kind === 'koji' && c.branch === 'b' && c.level === 3 && d2 <= 2.3 * 2.3 && c.red > pw) { pw = c.red; t.redBy = c; }
      }
      t.power = 1 + pw;
    }
  }

  // ─────────────── damage

  private hurt(e: Enemy, amt: number, type: number, by: Tower | null, hits = 1) {
    if (e.gone) return;
    const def = e.def;
    if (e.shell > 0) {
      e.shellAte += amt; e.resisted += amt;
      if (hits > 0) { e.shell -= hits; e.flash = 1; if (e.shell <= 0) { e.shell = 0; this.record && this.emit('shell_crack', e.x, e.y, { id: e.id }); } else this.record && this.emit('shell', e.x, e.y, { id: e.id }); }
      return;
    }
    const now = this.t; let m = by ? by.power : 1; const base = m;
    let salty = 0, pick = 0, lit = 0;
    if (e.salt > now) { salty = e.cured ? 0.12 * e.saltN : 0.15; m += salty; }
    if (e.pickle > now) { pick = 0.5; m += pick; }
    if (e.lit > now && e.litMul > 0) { lit = e.litMul; m += lit; }
    if (e.wax > now) m += 0.4;
    if (type === HIT_SALT && e.kind === 'slug') m *= 4;
    if ((type === HIT_ACID || type === HIT_HEAT) && e.kind === 'roach') { e.resisted += amt * m * 0.5; m *= 0.5; }
    if (type === HIT_HEAT && e.kind === 'slug') { e.resisted += amt * m * 0.65; m *= 0.35; }
    let dmg = amt * m;
    if (hits > 0 && type !== HIT_ACID && type !== HIT_RAW && type !== HIT_SALT && e.armour > 0) {
      const a = type === HIT_PEPPER && by!.kind === 'pepper' && by!.branch === 'b' ? e.armour * 0.5 : e.armour;
      const after = Math.max(dmg * 0.08, dmg - a); e.armourAte += dmg - after;
      if (after < dmg * 0.4) this.record && this.emit('tink', e.x, e.y, { id: e.id });
      dmg = after;
    }
    const real = Math.min(dmg, e.hp);
    e.hp -= dmg; e.took += real; if (hits > 0) e.flash = 1;
    if (by) {
      const extra = m > base ? real * (m - base) / m : 0;
      by.dealt += real - extra * 0.999; by.nightDealt += real - extra * 0.999;
      if (extra > 0) {
        if (salty && e.saltBy) { e.saltBy.assist += extra * salty / (salty + pick + lit + 1e-9); e.saltBy.nightAssist += extra * salty / (salty + pick + lit + 1e-9); }
        if (pick && e.sourBy) { e.sourBy.assist += extra * pick / (salty + pick + lit); e.sourBy.nightAssist += extra * pick / (salty + pick + lit); }
        if (lit && e.litBy) { e.litBy.assist += extra * lit / (salty + pick + lit); e.litBy.nightAssist += extra * lit / (salty + pick + lit); }
      }
      if (by.warm) { const w = real * (1 - 1 / by.rate); by.warm.assist += w; by.warm.nightAssist += w; }
    }
    if (e.hp <= 0) this.die(e, by);
  }

  private die(e: Enemy, by: Tower | null) {
    if (e.gone) return; e.gone = 1; this.kills++;
    const now = this.t;
    if (by) by.kills++;
    let b = e.def.bounty * bountyMul(this.night), tray: Tower | null = null;
    for (const k of this.towers) if (k.kind === 'koji' && now >= k.web) {
      const d2 = (k.x - e.x) ** 2 + (k.y - e.y) ** 2;
      if (d2 <= k.range * k.range) {
        if (!tray) { tray = k; const extra = b * 0.5; k.earned += extra; b += extra; k.active = now; this.record && this.emit('koji', e.x, e.y, { tower: k, n: extra }); }
        if (k.branch === 'b' && k.level === 3 && k.red < 0.5) { k.red = Math.min(0.5, k.red + (e.def.hp < 40 ? 0.002 : 0.005)); this.supportDirty = true; }
      }
    }
    this.sugar += b; this.nightEarned += b;
    this.record && this.emit('die', e.x, e.y, { id: e.id, kind: e.kind, big: !!(e.def.boss || e.def.elite), n: b, by: by?.kind, burning: e.burn > now });
    if (tray && tray.branch === 'b' ) {
      const dmg = Math.max(8, e.maxHp * 0.12); this.record && this.emit('bloom', e.x, e.y, { r: 1.3 });
      for (const o of this.enemies) if (!o.gone && o !== e && (o.x - e.x) ** 2 + (o.y - e.y) ** 2 < 1.69) this.hurt(o, dmg, HIT_RAW, tray);
    }
    if (e.burn > now && e.scorpion && e.burnBy) {
      const s = e.burnBy; this.record && this.emit('scorpion', e.x, e.y, { r: 1.15 });
      for (const o of this.enemies) if (!o.gone && o !== e && !this.flying(o) && (o.x - e.x) ** 2 + (o.y - e.y) ** 2 < 1.33) { this.hurt(o, 26, HIT_HEAT, s); this.ignite(o, 9, s); }
    }
    if (e.kind === 'puffball' && !(e.burn > now) && !(e.pickle > now)) {
      this.record && this.emit('split', e.x, e.y);
      for (let i = 0; i < 5; i++) { const s = this.spawn('spore', e.route, Math.max(0, e.d - 0.5 + i * 0.28)); s.lane = (this.rnd() - 0.5) * 0.7; this.place(s); }
    }
  }

  private flying(e: Enemy) { return e.def.air && !(e.down > this.t); }
  private ignite(e: Enemy, dps: number, by: Tower) {
    if (e.gone) return; const now = this.t;
    if (e.shell > 0) return;
    const flash = by.kind === 'chili' && by.branch === 'b' && by.level === 3;
    if (e.burn <= now) e.burnN = 0;
    e.burn = now + 3; e.burnBy = by;
    e.burnN = flash ? Math.min(dps * 6, e.burnN + dps * 0.35) : Math.max(e.burnN, dps);
    if (by.kind === 'chili' && by.branch === 'a' && by.level === 3) e.scorpion = true;
    if (e.sticky > now) this.caramel(e, by);
  }
  private inBain(e: Enemy) { for (const c of this.candles) if (c.branch === 'a' && c.level === 3 && this.t >= c.out && this.t >= c.web && (c.x - e.x) ** 2 + (c.y - e.y) ** 2 < c.range * c.range) return true; return false; }
  private caramel(e: Enemy, by: Tower) {
    const now = this.t; if (e.caramelCd > now || e.gone) return;
    const k = this.inBain(e) ? 2 : 1;
    e.caramelCd = now + 5; e.sticky = 0; const boss = e.def.boss || e.def.elite;
    e.stun = Math.max(e.stun, now + (boss ? 0.5 : 1.3) * k);
    this.record && this.emit('caramel', e.x, e.y, { id: e.id });
    const own = e.stickyBy; const d = (25 + Math.min(e.hp * 0.1, 160)) * k;
    if (own) { own.assist += Math.min(d, e.hp); own.nightAssist += Math.min(d, e.hp); }
    this.hurt(e, d, HIT_RAW, by, 0);
  }
  private tryPickle(e: Enemy) {
    const now = this.t; if (e.gone || e.pickleCd > now || e.salt <= now || e.sour <= now) return;
    const k = this.inBain(e) ? 2 : 1;
    e.pickle = now + 5 * k; e.pickleCd = now + 5 * k + 1; this.record && this.emit('pickle', e.x, e.y, { id: e.id });
  }
  private saltE(e: Enemy, by: Tower) {
    if (e.gone || e.shell > 0) return; const now = this.t;
    const cure = by.branch === 'b' && by.level === 3, cold = by.branch === 'b';
    if (e.burn > now) { e.burn = 0; e.burnN = 0; this.record && this.emit('douse', e.x, e.y, { id: e.id }); }
    if (cure) { e.cured = true; e.saltN = Math.min(5, e.saltN + 1); e.salt = 1e9; }
    else { e.salt = Math.max(e.salt, now + 4); if (!e.saltN) e.saltN = 1; }
    if (cold) e.cold = true;
    if (!e.saltBy || cure) e.saltBy = by;
    this.tryPickle(e);
  }
  private sourE(e: Enemy, by: Tower, strip: number) {
    if (e.gone || e.shell > 0) return;
    e.sour = this.t + 3; e.sourBy = by; if (e.armour > 0) e.armour = Math.max(0, e.armour - strip);
    this.tryPickle(e);
  }

  // ─────────────── pests

  spawn(kind: EnemyKind, route: number, d: number): Enemy {
    const def = ENEMY[kind], hp = def.hp * hpMul(this.night);
    const e: Enemy = {
      id: this.nid++, kind, def, hp, maxHp: hp, armour: def.armour + (def.armour > 0 && this.night > 12 ? Math.floor((this.night - 8) / 5) : 0), shell: kind === 'pillbug' ? 14 + (this.night > 20 ? 6 : 0) : 0, shellMax: kind === 'pillbug' ? 14 + (this.night > 20 ? 6 : 0) : 0,
      route, d, lane: def.boss || def.elite ? 0 : (this.rnd() - 0.5) * (def.air ? 1.2 : 0.56), x: 0, y: 0, hx: 1, hy: 0, rem: 99, walk: this.rnd() * 3, alt: def.air ? 1 : 0,
      salt: 0, saltN: 0, saltBy: null, cold: false, cured: false, sticky: 0, jelly: false, stickyBy: null, sour: 0, sourBy: null, burn: 0, burnN: 0, burnBy: null, scorpion: false,
      pickle: 0, pickleCd: 0, caramelCd: 0, frothCd: 0, stun: 0, wax: 0, amber: null, lit: 0, litMul: 0, litBy: null, seen: 0, down: 0, haste: 0, t1: this.t + 2.5, t2: 0, stage: 0, tx: null,
      flash: 0, gone: 0, took: 0, armourAte: 0, shellAte: 0, healed: 0, dark: 0, age: 0, outOfReach: 0, seenBy: 0, resisted: 0, snuffed: 0,
    };
    this.enemies.push(e); this.place(e); if (d > 0) this.wake();
    this.record && this.emit('spawn', e.x, e.y, { id: e.id, kind });
    return e;
  }
  private place(e: Enemy) {
    const p = PATHS[e.route]; const f = e.d / STEP; let i = f | 0; if (i > p.n - 2) i = p.n - 2; if (i < 0) i = 0; const u = f - i;
    const tx = p.tx[i], ty = p.ty[i];
    e.x = p.x[i] + (p.x[i + 1] - p.x[i]) * u - ty * e.lane; e.y = p.y[i] + (p.y[i + 1] - p.y[i]) * u + tx * e.lane;
    e.hx = tx; e.hy = ty; e.rem = p.len - e.d;
  }

  private moveEnemy(e: Enemy, dt: number) {
    const now = this.t, def = e.def, sup = (e.cold && e.salt > now) || e.pickle > now; // abilities suppressed
    e.age += dt; if (e.flash > 0) e.flash = Math.max(0, e.flash - dt * 6);
    // damage over time
    if (e.burn > now && e.burnN > 0) { this.hurt(e, e.burnN * dt, HIT_HEAT, e.burnBy, 0); if (e.gone) return; }
    if (e.sour > now) { this.hurt(e, 4 * dt, HIT_ACID, e.sourBy, 0); if (e.gone) return; }
    if (e.amber && e.wax <= now) { const a = e.amber; e.amber = null; this.record && this.emit('amber', e.x, e.y); this.hurt(e, 30 + Math.min(e.hp * 0.2, 400), HIT_RAW, a); if (e.gone) return; }
    if (e.kind === 'slug' && e.hp < e.maxHp && e.salt <= now && e.sour <= now && e.pickle <= now) { const h = Math.min(e.maxHp - e.hp, e.maxHp * 0.04 * dt); e.hp += h; e.healed += h; }

    let v = def.speed;
    if (e.kind === 'pillbug' && e.shell <= 0) v = 0.75;
    if (e.kind === 'roach' && e.hp < e.maxHp * 0.6 && !sup) v *= 1.6;
    if (e.haste > now && !sup) v *= 1.3;
    if (e.kind === 'rat') v *= 1 + 0.14 * e.stage;
    if (e.shell <= 0) {
      if (e.sticky > now) v *= def.boss ? 0.78 : def.air ? 0.4 : 0.6;
      if (e.cold && e.salt > now) v *= def.boss ? 0.9 : 0.8;
    }

    // what it does
    if (e.kind === 'spider') {
      if (now >= e.t1 && e.stun <= now) {
        if (e.tx) { // finish webbing
          if (!sup && this.at[e.tx.spot] === e.tx) { e.tx.web = now + 6; this.record && this.emit('webbed', e.tx.x, e.tx.y, { tower: e.tx, fx: e.x, fy: e.y }); }
          e.tx = null; e.t1 = now + 5;
        } else if (!sup) {
          let best: Tower | null = null, bd = 2.6 * 2.6;
          for (const t of this.towers) if (t.web <= now) { const q = (t.x - e.x) ** 2 + (t.y - e.y) ** 2; if (q < bd) { bd = q; best = t; } }
          if (best) { e.tx = best; e.t1 = now + 0.8; this.record && this.emit('web', e.x, e.y, { tower: best }); } else e.t1 = now + 0.4;
        } else e.t1 = now + 0.5;
      }
      if (e.tx) v = 0;
    } else if (e.kind === 'queen') {
      if (now >= e.t1) { e.t1 = now + 2.6; if (!sup && e.stun <= now) { for (let i = 0; i < 2; i++) { const a = this.spawn('ant', e.route, Math.max(0, e.d - 0.3 - i * 0.4)); a.hp = a.maxHp = a.maxHp * 0.8; } this.record && this.emit('breed', e.x, e.y); } }
      if (!sup) for (const o of this.enemies) if (o.kind === 'ant' && (o.x - e.x) ** 2 + (o.y - e.y) ** 2 < 9) o.haste = now + 0.3;
    } else if (e.kind === 'mouse' || (e.kind === 'rat' && e.stage < 2)) {
      if (e.t2 > now) v = 0;
      else if (e.kind === 'mouse') for (const t of this.towers) if (t.kind === 'honey' && t.out <= now && (t.x - e.x) ** 2 + (t.y - e.y) ** 2 < 1.5 * 1.5) {
        t.out = now + 12; e.t2 = now + 2.6; v = 0; this.record && this.emit('lick', t.x, t.y, { tower: t }); break;
      }
    }
    if (e.kind === 'rat') {
      const st = e.hp < e.maxHp * 0.33 ? 2 : e.hp < e.maxHp * 0.66 ? 1 : 0;
      if (st > e.stage) {
        e.stage = st;
        if (!sup) { this.record && this.emit('squeal', e.x, e.y, { stage: st }); for (let i = 0; i < 8; i++) this.spawn('roach', i % 2, (i >> 1) * 0.7); for (const t of this.towers) if ((t.x - e.x) ** 2 + (t.y - e.y) ** 2 < 6.25) t.web = Math.max(t.web, now + 2.5); }
        else this.record && this.emit('hush', e.x, e.y);
      }
    }

    if (e.stun > now || e.wax > now) v = 0;
    const step = v * dt;
    if (e.kind === 'moth') { this.flyMoth(e, step, dt); return; }
    e.d += step; e.walk += step;
    if (def.air) e.alt += ((e.down > now ? 0 : 1) - e.alt) * Math.min(1, dt * 6);
    this.place(e);
    if (e.rem <= 0.02) this.leak(e);
  }

  private flyMoth(e: Enemy, step: number, dt: number) {
    const now = this.t;
    let gx = MOTHER.x, gy = MOTHER.y, goal: Tower | null = null, bd = 1e9;
    if (e.stage === 0) for (const c of this.candles) if (c.out <= now) { const q = (c.x - e.x) ** 2 + (c.y - e.y) ** 2; if (q < bd) { bd = q; goal = c; } }
    if (goal) { gx = goal.x; gy = goal.y; }
    const dx = gx - e.x, dy = gy - e.y, l = Math.sqrt(dx * dx + dy * dy) || 1e-6;
    e.alt += ((e.down > now ? 0 : 1) - e.alt) * Math.min(1, dt * 6);
    if (goal && l < 0.35) {
      if (goal.branch === 'b') { e.stage = 1; this.record && this.emit('singe', e.x, e.y); this.hurt(e, 60 + e.maxHp * 0.7, HIT_HEAT, goal); goal.active = now; return; }
      goal.out = now + 9; goal.dark = true; this.supportDirty = true; e.stage = 1; e.snuffed++; e.t1 = now + 0.8; this.record && this.emit('snuff', goal.x, goal.y, { tower: goal }); return;
    }
    // turn toward the goal, a little drunkenly
    const k = Math.min(1, dt * 4); let hx = e.hx + (dx / l - e.hx) * k, hy = e.hy + (dy / l - e.hy) * k; const hl = Math.sqrt(hx * hx + hy * hy) || 1; hx /= hl; hy /= hl;
    e.hx = hx; e.hy = hy; const s = Math.min(step, l); e.x += hx * s; e.y += hy * s; e.walk += step;
    e.rem = goal ? l + Math.sqrt((goal.x - MOTHER.x) ** 2 + (goal.y - MOTHER.y) ** 2) : l;
    if (!goal && l < 0.45) this.leak(e);
  }

  private leak(e: Enemy) {
    e.gone = 2; this.lives -= e.def.bite; this.nightLeaks += e.def.bite;
    const r = this.diagnose(e); this.leaks.push(r);
    this.record && this.emit('leak', e.x, e.y, { id: e.id, kind: e.kind, leak: r });
    if (this.lives <= 0) { this.lives = 0; this.phase = 'lost'; this.record && this.emit('lost', MOTHER.x, MOTHER.y); }
  }
  private diagnose(e: Enemy): Leak {
    const frac = Math.max(0, e.hp / e.maxHp), pct = (v: number) => Math.round(v * 100) + '%';
    const n = e.def.name, tried = e.took + e.armourAte + e.resisted; let why = '', fix = '', code = '';
    const g = this.towers.filter(t => !t.air && (t.kind === 'chili' || t.kind === 'vinegar' || t.kind === 'brine')).length;
    if (e.shell > 0) { code = 'shell'; why = `Still rolled up: ${e.shellMax - Math.ceil(e.shell)} of the ${e.shellMax} hits it needs.`; fix = 'Pepper Mills on Coarse Grind crack shells fastest.'; }
    else if (e.def.air && e.took < e.maxHp * 0.6 && g > 0) { code = 'air'; why = `Flew over ${g} jar${g > 1 ? 's' : ''} that only reach the table.`; fix = 'Put Pepper, Ginger Beer or Mist under the draught.'; }
    else if (e.def.air && e.took < e.maxHp * 0.25) { code = 'draught'; why = `Nothing under the draught could reach it.`; fix = 'Put Pepper or Ginger Beer along the blue arrows.'; }
    else if (e.kind === 'roach' && e.dark > e.age * 0.55) { code = 'dark'; why = `Nothing could see it for ${pct(e.dark / e.age)} of the way.`; fix = 'Light the trail with a candle, or splash it.'; }
    else if (tried > 0 && e.armourAte > tried * 0.35) { code = 'armour'; why = `Its armour ate ${pct(e.armourAte / tried)} of what hit it.`; fix = 'Dissolve it with Vinegar, or use heavy hits.'; }
    else if (e.healed > e.maxHp * 0.3) { code = 'heal'; why = `It grew back ${Math.round(e.healed)} health on the way.`; fix = 'Salt or vinegar stops slugs healing.'; }
    else if (e.kind === 'spore' || e.kind === 'mite') { code = 'swarm'; why = e.kind === 'spore' ? 'A puffball burst and its spores outran you.' : 'Too many at once for single shots.'; fix = e.kind === 'spore' ? 'Burning or Pickled puffballs die clean.' : 'Splash: Chili, Brine, Ginger Beer, Mist.'; }
    else if (e.took < e.maxHp * 0.25) { code = 'untouched'; why = `Hardly touched: ${pct(frac)} health left.`; fix = e.route === 1 ? 'The crack in the wall skips half your trail. Guard the last bend.' : 'Too little of your damage covers its way in.'; }
    else if (e.def.boss) { code = 'boss'; why = `${pct(frac)} health left. ${Math.round(e.hp)} damage short.`; fix = 'Pickle it (Brine + Vinegar) and stall it with honey.'; }
    else { code = 'damage'; why = `${pct(frac)} health left. ${Math.round(e.hp)} damage short.`; fix = 'Hold it longer (Honey, Caramel) or add damage where it walks twice.'; }
    return { kind: e.kind, night: this.night, frac, why: `${n}: ${why}`, fix, bite: e.def.bite, code, t: this.t };
  }

  // ─────────────── jars

  private canSee(t: Tower, e: Enemy): boolean {
    if (e.gone) return false; const now = this.t;
    if (!t.air && this.flying(e)) return false;
    if (e.kind === 'roach' && e.lit <= now && e.seen <= now && e.sticky <= now && e.salt <= now && e.sour <= now && e.burn <= now) return false;
    return true;
  }
  /** `near` is the squared distance to the closest pest: nothing can walk into reach sooner than that allows */
  private doze(t: Tower, near: number) {
    let d = Math.sqrt(near); if (this.spawnI < this.spawns.length && t.door < d) d = t.door;
    if (d > t.range + 0.2) t.sleep = this.t + (d - t.range - 0.1) / 2.2;
  }
  private wake() { for (const t of this.towers) t.sleep = 0; }
  private pick(t: Tower, range: number, aim: Aim = t.aim, min = 0): Enemy | null {
    if (t.sleep > this.t) return null;
    let best: Enemy | null = null, bv = 0, near = 1e6; const r2 = range * range, m2 = min * min, es = this.enemies, tx = t.x, ty = t.y;
    for (let i = 0; i < es.length; i++) {
      const e = es[i], dx = e.x - tx, dy = e.y - ty, d2 = dx * dx + dy * dy; if (d2 < near) near = d2; if (d2 > r2 || d2 < m2 || !this.canSee(t, e)) continue;
      const v = aim === 'first' ? 1000 - e.rem : aim === 'last' ? e.rem + 1 : e.hp + (e.shell > 0 ? 0 : 1);
      if (!best || v > bv) { best = e; bv = v; }
    }
    if (best) t.dir = Math.atan2(best.y - t.y, best.x - t.x); else if (near > r2) this.doze(t, near);
    return best;
  }
  private growCrystal(t: Tower): boolean {
    const max = t.level >= 3 ? 8 : 5; let n = 0; for (const z of this.zones) if (z.by === t) n++;
    if (n >= max) return false;
    for (let k = 0; k < 14; k++) {
      const p = PATHS[this.rnd() < 0.3 ? 1 : 0], i = (this.rnd() * p.n) | 0;
      // look for a trail point in reach near a random start
      for (let j = 0; j < p.n; j += 7) {
        const q = (i + j) % p.n, dx = p.x[q] - t.x, dy = p.y[q] - t.y; if (dx * dx + dy * dy > t.range * t.range) continue;
        const l = (this.rnd() - 0.5) * 0.5, x = p.x[q] - p.ty[q] * l, y = p.y[q] + p.tx[q] * l;
        let ok = true; for (const z of this.zones) if (z.kind === 'crystal' && (z.x - x) ** 2 + (z.y - y) ** 2 < 0.2) { ok = false; break; }
        if (ok) { this.zones.push({ kind: 'crystal', x, y, r: 0.38, until: 1e9, by: t, big: t.level >= 3, born: this.t, id: this.zid++ }); this.record && this.emit('crystal', x, y, { tower: t }); return true; }
        break;
      }
    }
    return false;
  }

  private cone(t: Tower, range: number, cos: number): Enemy[] {
    const ux = Math.cos(t.dir), uy = Math.sin(t.dir), out: Enemy[] = [];
    for (const e of this.enemies) { const dx = e.x - t.x, dy = e.y - t.y, l2 = dx * dx + dy * dy; if (l2 > range * range) continue; if (!t.air && this.flying(e)) continue; if (e.gone) continue; const l = Math.sqrt(l2) || 1e-6; if ((dx * ux + dy * uy) / l >= cos || l < 0.4) out.push(e); }
    return out;
  }

  private popFizz(t: Tower, target: Enemy, chain: boolean) {
    const now = this.t, p = t.pressure; t.pressure = 0; t.active = now; t.cd = 0.5;
    const per = 9 * p;
    if (t.branch === 'a') {
      let n = 2 + Math.floor(p / 2), cur: Enemy | null = target, px = t.x, py = t.y; const hit = new Set<Enemy>(); const pts: number[] = [];
      while (n-- > 0 && cur) {
        hit.add(cur); pts.push(cur.x, cur.y); px = cur.x; py = cur.y; this.fizzHit(cur, per * 1.15, t);
        let best: Enemy | null = null, bd = 2.2 * 2.2; for (const e of this.enemies) if (!e.gone && !hit.has(e)) { const q = (e.x - px) ** 2 + (e.y - py) ** 2; if (q < bd && this.canSee(t, e)) { bd = q; best = e; } } cur = best;
      }
      this.record && this.emit('cork', t.x, t.y, { tower: t, pts, p });
      if (t.level >= 3 && !chain) for (const o of this.towers) if (o !== t && o.kind === 'fizz' && now >= o.web && o.pressure >= 1.5 && (o.x - t.x) ** 2 + (o.y - t.y) ** 2 <= 2.9 * 2.9) {
        let tg: Enemy | null = target.gone ? null : target; if (!tg) { let bd = 9; for (const e of this.enemies) if (!e.gone) { const q = (e.x - target.x) ** 2 + (e.y - target.y) ** 2; if (q < bd) { bd = q; tg = e; } } }
        if (tg) this.popFizz(o, tg, true);
      }
      return;
    }
    const big = t.branch === 'b'; const r = big ? 1.5 + Math.max(0, p - 13) * 0.05 : 0.95;
    const x = target.x, y = target.y; this.record && this.emit('pop', t.x, t.y, { tower: t, tx: x, ty: y, r, p, big });
    for (const e of this.enemies) if (!e.gone && (e.x - x) ** 2 + (e.y - y) ** 2 < r * r) {
      this.fizzHit(e, per * (big ? 1.28 : 1), t);
      if (big && !e.gone && e.kind !== 'moth' && e.shell <= 0) { e.d = Math.max(0, e.d - (e.def.boss ? 0.3 : e.def.elite ? 0.7 : 1.5)); this.place(e); this.wake(); }
    }
  }
  private fizzHit(e: Enemy, dmg: number, t: Tower) {
    const now = this.t; e.seen = now + 2;
    if (e.sticky > now && e.frothCd <= now && e.shell <= 0) {
      e.frothCd = now + 2.5; e.sticky = 0; const k = this.inBain(e) ? 2 : 1; this.record && this.emit('froth', e.x, e.y, { r: 1.1 });
      const own = e.stickyBy;
      for (const o of this.enemies) if (!o.gone && o !== e && (o.x - e.x) ** 2 + (o.y - e.y) ** 2 < 1.21) { const b = o.hp; this.hurt(o, dmg * 0.5 * k, HIT_BLAST, t); if (own) { own.assist += b - Math.max(0, o.hp); own.nightAssist += b - Math.max(0, o.hp); } }
      dmg *= 1 + 0.5 * k;
    }
    this.hurt(e, dmg, HIT_BLAST, t);
  }

  private work(t: Tower, dt: number) {
    const now = this.t, r = t.rate; const k = t.kind, B = t.branch, L = t.level;
    if (t.web > now) { t.ramp = 0; return; }
    if (k === 'candle') {
      if (t.out > now) return;
      const R2 = t.range * t.range; const mul = B === 'b' ? 0.1 : 0; if (t.sleep > now) return; let near = 1e6, d2 = 0;
      for (const e of this.enemies) if ((d2 = (e.x - t.x) ** 2 + (e.y - t.y) ** 2, near = d2 < near ? d2 : near, d2) < R2) { e.lit = now + 0.2; if (mul) { e.litMul = mul; e.litBy = t; } else if (e.litBy === null) e.litMul = 0; }
      if (near > R2) { this.doze(t, near); if (!(B === 'b' && L === 3 && t.target)) return; }
      if (B === 'b' && L === 3) {
        if (!t.target || t.target.gone || (t.target.x - t.x) ** 2 + (t.target.y - t.y) ** 2 > R2) t.target = this.pick(t, t.range, t.aim);
        const e = t.target; if (e) { t.active = now; t.dir = Math.atan2(e.y - t.y, e.x - t.x); this.hurt(e, 28 * r * dt, HIT_HEAT, t, 0); t.cd -= dt; if (t.cd <= 0) { t.cd = 0.5; this.ignite(e, 8, t); } }
      }
      return;
    }
    if (k === 'honey') {
      if (t.out > now) return;
      const R2 = t.range * t.range, jelly = B === 'b' && L === 3; let any = 0, near = 1e6, d2 = 0; if (t.sleep <= now) {
      for (const e of this.enemies) {
        d2 = (e.x - t.x) ** 2 + (e.y - t.y) ** 2; if (d2 < near) near = d2; if (e.gone || e.kind === 'slug' || e.kind === 'spider' || e.shell > 0) continue; if (e.def.air && B !== 'b') continue;
        if (d2 < R2) { any++; this.stick(e, t, jelly); }
      }
      if (near > R2) this.doze(t, near); }
      if (any) { t.active = now; t.held += any * dt; }
      if (B === 'a') {
        t.cd -= dt * r; if (t.cd <= 0) {
          let n = L >= 3 ? 3 : 1, did = false; const used: Enemy[] = [];
          while (n-- > 0) { let best: Enemy | null = null; for (const e of this.enemies) if (!e.gone && !e.def.air && e.shell <= 0 && e.wax <= now && !used.includes(e) && (e.x - t.x) ** 2 + (e.y - t.y) ** 2 < R2 && this.canSee(t, e) && (!best || e.hp > best.hp)) best = e; if (!best) break; used.push(best); best.wax = now + (best.def.boss ? 0.7 : best.def.elite ? 1.2 : 2); if (L >= 3) best.amber = t; did = true; this.record && this.emit('wax', best.x, best.y, { id: best.id, tower: t }); }
          if (did) t.cd = 3;
        }
      }
      return;
    }
    if (k === 'brine') {
      t.cd -= dt * r; const R2 = t.range * t.range;
      if (t.cd <= 0 && t.sleep <= now) {
        let any = false, near = 1e6; for (const e of this.enemies) { const d2 = (e.x - t.x) ** 2 + (e.y - t.y) ** 2; if (d2 < near) near = d2; if (d2 < R2 && !e.gone && !this.flying(e)) { any = true; break; } } if (!any && near > R2) this.doze(t, near);
        if (any) {
          t.cd = 1.5; t.active = now; this.record && this.emit('brine', t.x, t.y, { tower: t, r: t.range });
          for (const e of this.enemies) if (!e.gone && !this.flying(e) && (e.x - t.x) ** 2 + (e.y - t.y) ** 2 < R2) { this.hurt(e, 7, HIT_SALT, t); e.seen = now + 2; this.saltE(e, t); }
        }
      }
      if (B === 'a') { t.cd2 -= dt * r; if (t.cd2 <= 0) { t.cd2 = this.growCrystal(t) ? (L >= 3 ? 1.3 : 2) : 0.5; } }
      return;
    }
    if (k === 'koji') return;
    if (k === 'fizz') {
      t.pressure = Math.min(t.maxP, t.pressure + dt * r * (B === 'b' ? 1.25 * t.maxP / 13 : 1)); t.cd -= dt;
      const need = B === 'b' ? t.maxP : 2;
      if (t.cd <= 0 && t.pressure >= need) { const e = this.pick(t, t.range); if (e) this.popFizz(t, e, false); }
      return;
    }
    if (k === 'pepper') {
      t.cd -= dt * r; if (t.cd > 0) return;
      const e = this.pick(t, t.range); if (!e) { t.cd = 0; return; }
      t.active = now;
      if (B === 'b') {
        t.cd = 2.0; this.record && this.emit('longpepper', t.x, t.y, { tower: t, tx: e.x, ty: e.y, id: e.id });
        const was = e.pickle > now; this.hurt(e, L >= 3 && was ? 136 : 68, HIT_PEPPER, t);
        if (L >= 3 && !e.gone && e.shell <= 0) { e.stun = Math.max(e.stun, now + (e.def.boss ? 0.15 : e.def.elite ? 0.4 : 0.7)); if (e.tx) { e.tx = null; e.t1 = now + 3; } }
      } else if (B === 'a') {
        t.cd = 0.85; const list = this.cone(t, t.range, 0.8).filter(o => this.canSee(t, o)); list.sort((p, q) => p.rem - q.rem);
        if (!list.length) list.push(e); const pts: number[] = [];
        for (let i = 0; i < 5; i++) {
          let o = list[i % list.length]; if (o.gone) { const alt = list.find(q => !q.gone); if (!alt) break; o = alt; }
          pts.push(o.x, o.y); const ox = o.x, oy = o.y; this.hurt(o, 8, HIT_PEPPER, t);
          if (L >= 3) { let b: Enemy | null = null, bd = 2.9; for (const q of this.enemies) if (!q.gone && q !== o && this.canSee(t, q)) { const z = (q.x - ox) ** 2 + (q.y - oy) ** 2; if (z < bd) { bd = z; b = q; } } if (b) { pts.push(b.x, b.y); this.hurt(b, 8, HIT_PEPPER, t); } else pts.push(ox, oy); }
        }
        this.record && this.emit('coarse', t.x, t.y, { tower: t, pts, ric: L >= 3 });
      } else { t.cd = 0.6; this.record && this.emit('pepper', t.x, t.y, { tower: t, tx: e.x, ty: e.y, id: e.id }); this.hurt(e, 9, HIT_PEPPER, t); }
      return;
    }
    if (k === 'vinegar') {
      let e = t.target; const R2 = t.range * t.range;
      if (!e || e.gone || (e.x - t.x) ** 2 + (e.y - t.y) ** 2 > R2 || !this.canSee(t, e)) {
        const n = this.pick(t, t.range); if (n !== e && !(B === 'b' && L === 3)) t.ramp = 0; e = t.target = n;
      }
      if (!e) { if (t.ramp > 0) t.ramp = Math.max(0, t.ramp - dt * (L === 3 ? 0.25 : 1)); return; }
      t.active = now; t.dir = Math.atan2(e.y - t.y, e.x - t.x); t.cd -= dt * r;
      if (B === 'b') t.ramp = Math.min(1, t.ramp + dt * r / 4);
      if (t.cd <= 0) {
        t.cd += 0.25; if (t.cd < 0) t.cd = 0;
        if (B === 'a') {
          for (const o of this.cone(t, t.range, 0.82)) { this.hurt(o, 3.4, HIT_ACID, t); o.seen = now + 2; this.sourE(o, t, 0.5); }
          if (L === 3) { t.cd2 -= 0.25; if (t.cd2 <= 0) { t.cd2 = 1.6; this.zones.push({ kind: 'fog', x: e.x, y: e.y, r: 0.95, until: now + 3.6, by: t, born: now, id: this.zid++ }); this.record && this.emit('fog', e.x, e.y); } }
        } else {
          const base = 5 * (1 + 4 * t.ramp) * (B === 'b' ? 1.25 : 1);
          this.hurt(e, base + (B === 'b' && L === 3 ? Math.min(60, e.maxHp * 0.003) : 0), HIT_ACID, t); this.sourE(e, t, 0.75);
        }
      }
      return;
    }
    if (k === 'chili') {
      if (B === 'b') {
        const e = this.pick(t, t.range); if (!e) { t.cd = 0; return; } t.active = now; t.cd -= dt * r;
        if (t.cd <= 0) { t.cd += 0.2; for (const o of this.cone(t, t.range, 0.84)) { this.hurt(o, 5.4, HIT_HEAT, t); o.seen = now + 2; this.ignite(o, 10, t); } }
        return;
      }
      t.cd -= dt * r; if (t.cd > 0) return;
      const e = this.pick(t, t.range, t.aim, MINRANGE); if (!e) { t.cd = 0; return; }
      t.cd = 2.7; t.active = now; const fly = 0.75;
      // lead the target along its trail
      let x = e.x, y = e.y; if (e.stun <= now && e.wax <= now && !(e.t2 > now) && !e.tx) { const p = PATHS[e.route]; const v = e.def.speed * (e.sticky > now ? 0.6 : 1) * (e.kind === 'pillbug' && e.shell <= 0 ? 0.47 : 1); const i = Math.min(p.n - 1, Math.round((e.d + v * fly) / STEP)); x = p.x[i]; y = p.y[i]; }
      t.dir = Math.atan2(y - t.y, x - t.x);
      this.shells.push({ t: now + fly, x, y, by: t, from: now }); this.record && this.emit('lob', t.x, t.y, { tower: t, tx: x, ty: y, dur: fly });
    }
  }
  private stick(e: Enemy, by: Tower, jelly: boolean) {
    const now = this.t; const fresh = e.sticky <= now;
    if (e.frothCd > now + 1.2) return;
    e.sticky = Math.max(e.sticky, now + (jelly ? 4 : 0.5)); e.stickyBy = by; if (jelly) e.jelly = true;
    if (e.def.air) e.down = Math.max(e.down, now + (jelly ? 4 : 1.2));
    if (fresh && e.burn > now && e.burnBy) this.caramel(e, e.burnBy);
  }

  // ─────────────── one thirtieth of a second

  step(): void {
    if (this.phase !== 'wave') return;
    if (this.undoStack.length) { this.undoStack.length = 0; this.undoLog.length = 0; }
    const dt = TICK; this.tick++; this.waveTick++; this.t += dt; const now = this.t, wt = this.waveTick * dt;
    while (this.spawnI < this.spawns.length && this.spawns[this.spawnI].t <= wt) { const s = this.spawns[this.spawnI++]; this.spawn(s.kind, s.route, 0); }

    for (const c of this.candles) if (c.dark && c.out <= now) { c.dark = false; this.supportDirty = true; this.record && this.emit('relight', c.x, c.y, { tower: c }); }
    if (this.supportDirty) this.support();

    const es = this.enemies; const n0 = es.length;
    for (let i = 0; i < n0; i++) { const e = es[i]; if (!e.gone) { this.moveEnemy(e, dt); if ((this.phase as string) === 'lost') return; } }
    // royal jelly rubs off
    if (this.tick % 5 === 0) for (const e of es) if (!e.gone && e.jelly && e.sticky > now && e.stickyBy) for (const o of es) if (!o.gone && o.sticky <= now && o !== e && o.kind !== 'slug' && o.kind !== 'spider' && o.shell <= 0 && (!o.def.air || e.def.air) && (o.x - e.x) ** 2 + (o.y - e.y) ** 2 < 0.4) this.stick(o, e.stickyBy, true);

    for (const t of this.towers) this.work(t, dt);

    for (let i = 0; i < this.shells.length; i++) {
      const s = this.shells[i]; if (s.t > now) continue; this.shells.splice(i--, 1);
      this.record && this.emit('land', s.x, s.y, { r: 1.1, tower: s.by });
      for (const e of es) if (!e.gone && !this.flying(e) && (e.x - s.x) ** 2 + (e.y - s.y) ** 2 < 1.21) { this.hurt(e, 30, HIT_HEAT, s.by); e.seen = now + 2; this.ignite(e, 9, s.by); }
      if (s.by.branch === 'a') this.zones.push({ kind: 'slick', x: s.x, y: s.y, r: 0.9, until: now + 4, by: s.by, born: now, id: this.zid++ });
    }
    if (this.zones.length) {
      let dead = false;
      for (const z of this.zones) {
        if (z.until <= now) { dead = true; continue; }
        if (z.kind === 'crystal') {
          for (const e of es) { const dx = e.x - z.x; if (dx > 0.4 || dx < -0.4 || dx * dx + (e.y - z.y) ** 2 >= 0.16 || e.gone || this.flying(e) || e.shell > 0) continue;
            z.until = 0; dead = true; this.record && this.emit('crystal_break', z.x, z.y, { big: !!z.big });
            if (z.big) { for (const o of es) if (!o.gone && !this.flying(o) && (o.x - z.x) ** 2 + (o.y - z.y) ** 2 < 1) { this.hurt(o, 60, HIT_SALT, z.by); o.seen = now + 2; this.saltE(o, z.by); } }
            else { this.hurt(e, 60, HIT_SALT, z.by); e.seen = now + 2; this.saltE(e, z.by); }
            break;
          }
        } else if (this.tick % 6 === 0) for (const e of es) if (!e.gone && (z.kind === 'fog' || !this.flying(e)) && (e.x - z.x) ** 2 + (e.y - z.y) ** 2 < z.r * z.r) {
          e.seen = now + 2;
          if (z.kind === 'slick') { this.hurt(e, 2, HIT_HEAT, z.by, 0); this.ignite(e, 9, z.by); } else { this.hurt(e, 2.6, HIT_ACID, z.by, 0); this.sourE(e, z.by, 0.3); }
        }
      }
      if (dead) this.zones = this.zones.filter(z => z.until > now);
    }

    if (this.tick % 6 === 0) for (const e of es) if (e.kind === 'roach' && !e.gone && !this.visible(e)) e.dark += dt * 6;
    let w = 0; for (let i = 0; i < es.length; i++) if (!es[i].gone) es[w++] = es[i]; es.length = w;

    if (w === 0 && this.spawnI >= this.spawns.length) this.endNight();
  }
  visible(e: Enemy): boolean { const now = this.t; return e.kind !== 'roach' || e.lit > now || e.seen > now || e.sticky > now || e.salt > now || e.sour > now || e.burn > now; }

  private endNight() {
    let b = nightBonus(this.night), healed = false; const now = this.t;
    for (const t of this.towers) {
      t.lastNight = t.nightDealt + t.nightAssist;
      if (t.kind === 'fizz' && t.branch === 'b' && t.level === 3 && t.maxP < 27) { t.maxP++; this.record && this.emit('vintage', t.x, t.y, { tower: t }); }
      if (t.kind === 'koji' && t.branch === 'a') { const i = Math.min(45, Math.floor(this.sugar * 0.1)); t.earned += i; b += i; this.record && this.emit('interest', t.x, t.y, { tower: t, n: i }); }
      if (t.kind === 'koji' && t.branch === 'a' && t.level === 3 && this.nightLeaks === 0 && !healed && this.lives < START_LIVES) { healed = true; this.lives++; this.record && this.emit('heal', MOTHER.x, MOTHER.y); }
    }
    this.bonus = b; this.sugar += b; this.shells.length = 0; this.zones = this.zones.filter(z => z.kind === 'crystal');
    if (this.night >= NIGHTS) { this.phase = 'won'; this.record && this.emit('won', MOTHER.x, MOTHER.y); } else { this.phase = 'build'; this.record && this.emit('dawn', 0, 0, { night: this.night, bonus: b, leaks: this.nightLeaks }); }
  }
}

// ───────────────────────────── playing from a script

const UP_PATH: Record<string, 'a' | 'b'> = {};
for (const t of Object.values(TOWER)) { for (const u of t.a) UP_PATH[u.id] = 'a'; for (const u of t.b) UP_PATH[u.id] = 'b'; }

/** Feeds orders to a Sim. An order waits for its night, then for the sugar; orders never overtake each other. */
export class Script {
  q: Order[]; i = 0; skipped: { order: Order; why: string }[] = [];
  constructor(orders: Order[]) {
    this.q = (Array.isArray(orders) ? orders : []).map((o, i) => ({ o: { ...o, wave: Math.max(1, Number(o?.wave) || 1) }, i })).sort((a, b) => a.o.wave - b.o.wave || a.i - b.i).map(z => z.o);
  }
  /** run everything that can be run right now */
  pump(sim: Sim): void {
    const night = sim.phase === 'wave' ? sim.night : sim.night + 1;
    while (this.i < this.q.length) {
      const o = this.q[this.i]; if (o.wave > night) return;
      if (o.wave === night && o.t !== undefined && (sim.phase !== 'wave' || sim.waveTick < o.t)) return;
      const why = this.run(sim, o); if (why === 'poor') return;
      if (why) this.skipped.push({ order: o, why });
      this.i++;
    }
  }
  private run(sim: Sim, o: Order): string {
    const x = Number(o.x), y = Number(o.y);
    if (o.action === 'build') return TOWER[o.tower as TowerKind] ? sim.build(o.tower as TowerKind, x, y) : 'unknown tower';
    if (o.action === 'upgrade') { const tail = String(o.tower || '').split(/[:./]/)[1]; return sim.upgrade(x, y, o.path || UP_PATH[o.tower] || (tail === 'a' || tail === 'b' ? tail : UP_PATH[tail]) || undefined); }
    if (o.action === 'sell') return sim.sell(x, y);
    if (o.action === 'aim') return sim.setAim(x, y, o.tower as Aim);
    return 'unknown action';
  }
}

export function runGame(seed: number, orders: Order[], onNight?: (s: Sim) => void): Sim {
  const sim = new Sim(seed), script = new Script(orders);
  for (let guard = 0; guard < 4e6; guard++) {
    if (sim.phase === 'won' || sim.phase === 'lost') break;
    if (script.i < script.q.length) script.pump(sim);
    if (sim.phase === 'build') { onNight?.(sim); sim.startNight(); } else sim.step();
  }
  return sim;
}
export function play(seed: number, orders: Order[]): Result { const s = runGame(seed, orders); return { wave: s.night, lives: s.lives, won: s.phase === 'won' }; }
