// HADAL BREACH - deterministic simulation core.
// Pure logic: no DOM, no timers. The browser game and the headless script player
// both run THIS file, so a JSON order list means the same thing in both places.

import { mulberry32, hashSeed } from './rng.js';
import {
  GRID, CELL, PATH, SPOTS, SPOT_AT, TOWERS, ENEMIES, WAVES, TOTAL_WAVES,
  START_GOLD, START_LIVES, ARMOR_FACTOR, hpMul, gx, gy, TUNING,
} from './data.js';

export const DT = 1 / 60;

// Armour can never absorb more than 90% of a hit - big hits still land.
const ARMOR_FLOOR = 0.1;
const IMMUNE_FACTOR = 0.15;

export class Sim {
  constructor(seed = 1, opts = {}) {
    this.seed = seed;
    this.rng = mulberry32(hashSeed(seed));
    this.path = PATH;
    this.total = PATH.total;

    this.gold = opts.startGold ?? START_GOLD;
    this.lives = opts.lives ?? START_LIVES;
    this.maxWave = opts.maxWave ?? TOTAL_WAVES;
    this.prepTime = opts.prepTime ?? 0;
    this.difficulty = opts.difficulty ?? 1;

    this.wave = 0;
    this.state = 'prep';        // prep | wave | won | lost
    this.prepTimer = 0;

    this.towers = [];
    this.enemies = [];
    this.projectiles = [];
    this.zones = [];            // scalding pools
    this.pending = [];          // scheduled spawns
    this.spawnClock = 0;
    this.events = [];           // log of what happened and why
    this.fx = [];               // transient visual events, drained by the renderer
    this.orders = [];
    this.queue = [];
    this.orderCursor = 0;

    this.stats = { kills: 0, leaked: 0, goldEarned: 0, damage: 0, built: 0, upgraded: 0 };
    this.lastWaveTime = 0;
    this.time = 0;
    this.bossAlive = false;

    // path segment vectors for smooth movement
    this.segs = [];
    for (let i = 1; i < PATH.pts.length; i++) {
      const a = PATH.pts[i - 1], b = PATH.pts[i];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      this.segs.push({ a, b, len, ux: (b.x - a.x) / len, uy: (b.y - a.y) / len, start: PATH.cum[i - 1] });
    }
    this.refreshBuffs();
  }

  // ---------------------------------------------------------------- geometry
  posAt(dist) {
    if (dist <= 0) {
      const s = this.segs[0];
      return { x: s.a.x + s.ux * dist, y: s.a.y + s.uy * dist, ux: s.ux, uy: s.uy };
    }
    for (let i = 0; i < this.segs.length; i++) {
      const s = this.segs[i];
      if (dist <= s.start + s.len) {
        const d = dist - s.start;
        return { x: s.a.x + s.ux * d, y: s.a.y + s.uy * d, ux: s.ux, uy: s.uy };
      }
    }
    const s = this.segs[this.segs.length - 1];
    const d = this.total - s.start;
    return { x: s.a.x + s.ux * d, y: s.a.y + s.uy * d, ux: s.ux, uy: s.uy };
  }

  spotAt(x, y) { return SPOT_AT.get(x + ',' + y); }
  towerAt(x, y) { return this.towers.find(t => t.x === x && t.y === y) || null; }

  // ------------------------------------------------------------- tower buffs
  // Support auras are recomputed whenever the tower set changes.
  refreshBuffs() {
    for (const t of this.towers) { t.buffRate = 0; t.buffDmg = 0; t.buffCrit = 0; t.buffed = false; }
    for (const c of this.towers) {
      if (c.type !== 'censer') continue;
      const L = TOWERS.censer.levels[c.lvl];
      const r = L.range * CELL;
      for (const t of this.towers) {
        const d = Math.hypot(t.sx - c.sx, t.sy - c.sy);
        if (d > r) continue;
        t.buffRate = Math.max(t.buffRate, L.rateBoost || 0);
        t.buffDmg = Math.max(t.buffDmg, L.dmgBoost || 0);
        t.buffCrit = Math.max(t.buffCrit, L.critBoost || 0);
        t.buffed = true;
      }
    }
  }

  stats4(t) {
    const L = TOWERS[t.type].levels[t.lvl];
    return {
      L,
      dmg: (L.dmg || 0) * (1 + t.buffDmg),
      rate: (L.rate || 0) * (1 + t.buffRate),
      range: ((L.range || 0) + (t.buffed ? 0.3 : 0)) * (TUNING.rangeK || 1),
      crit: t.buffCrit,
    };
  }

  // ------------------------------------------------------------------ orders
  setOrders(orders) {
    this.orders = (orders || []).slice();
    this.queue = [];
    this.orderCursor = 0;
  }

  // Orders become active when their wave starts, then wait in a build queue
  // until they are affordable. That makes a script express intent, not timing.
  activateOrdersForWave(w) {
    while (this.orderCursor < this.orders.length && (this.orders[this.orderCursor].wave || 0) <= w) {
      const o = this.orders[this.orderCursor++];
      if (o && o.action) this.queue.push({ o, expireWave: w + 2 });
    }
  }

  processQueue() {
    if (!this.queue.length) return;
    for (let i = 0; i < this.queue.length; i++) {
      const item = this.queue[i];
      const st = this.applyOrder(item.o);
      if (st === 'ok') { this.queue.splice(i, 1); i--; continue; }
      if (st === 'fail' || (item.expireWave != null && item.expireWave < this.wave)) {
        this.queue.splice(i, 1); i--;
      }
    }
  }

  applyOrder(o) {
    if (!o) return 'fail';
    const x = o.x | 0, y = o.y | 0;
    const spot = this.spotAt(x, y);
    if (!spot) { this.log('bad-order', `no build site at ${x},${y}`); return 'fail'; }
    const existing = this.towerAt(x, y);

    if (o.action === 'build') {
      const def = TOWERS[o.tower];
      if (!def) return 'fail';
      if (existing) return 'fail';
      if (this.gold < def.cost) return 'wait';
      this.gold -= def.cost;
      this.towers.push({
        id: this.towers.length, type: def.id, x, y, sx: spot.sx, sy: spot.sy,
        lvl: 0, cd: 0, angle: -Math.PI / 2, spent: def.cost, kills: 0, dealt: 0,
        target: null, anim: 0, priority: 'first', buffRate: 0, buffDmg: 0, buffCrit: 0, buffed: false,
        born: this.time,
      });
      this.stats.built++;
      this.refreshBuffs();
      this.fx.push({ kind: 'build', x: spot.sx, y: spot.sy, type: def.id });
      this.log('build', `built ${def.name} at ${x},${y}`);
      return 'ok';
    }

    if (o.action === 'upgrade') {
      if (!existing) return 'wait';
      if (o.tower && o.tower !== existing.type) return 'fail';
      if (existing.lvl >= 2) return 'fail';
      const L = TOWERS[existing.type].levels[existing.lvl];
      const cost = L.upCost || 0;
      if (this.gold < cost) return 'wait';
      this.gold -= cost;
      existing.spent += cost;
      existing.lvl++;
      existing.anim = 1;
      this.stats.upgraded++;
      this.refreshBuffs();
      this.fx.push({ kind: 'upgrade', x: existing.sx, y: existing.sy, type: existing.type });
      this.log('upgrade', `upgraded ${TOWERS[existing.type].name} at ${x},${y}`);
      return 'ok';
    }

    if (o.action === 'sell') {
      if (!existing) return 'fail';
      const refund = Math.floor(existing.spent * 0.6);
      this.gold += refund;
      this.towers = this.towers.filter(t => t !== existing);
      this.refreshBuffs();
      this.fx.push({ kind: 'sell', x: existing.sx, y: existing.sy });
      this.log('sell', `sold tower at ${x},${y} for ${refund}`);
      return 'ok';
    }
    return 'fail';
  }

  log(type, text) {
    this.events.push({ type, text, wave: this.wave, t: this.time });
    if (this.events.length > 120) this.events.shift();
  }

  // ------------------------------------------------------------------- waves
  startWave(w) {
    if (w > this.maxWave) { this.state = 'won'; this.won = true; return; }
    this.wave = w;
    this.state = 'wave';
    this.spawnClock = 0;
    this.activateOrdersForWave(w);
    this.pending = [];
    const def = WAVES[w - 1];
    if (!def) { this.state = 'won'; this.won = true; return; }
    const mul = hpMul(w);
    for (const g of def.groups) {
      for (let i = 0; i < g.count; i++) {
        this.pending.push({ at: (g.delay || 0) + i * (g.gap ?? 1), type: g.type, hpMul: g.hp != null ? (g.hp / ENEMIES[g.type].hp) : mul, leak: g.leak });
      }
    }
    this.pending.sort((a, b) => a.at - b.at);
    this.fx.push({ kind: 'wave', wave: w });
    this.log('wave', `wave ${w} incoming`);
  }

  spawnEnemy(type, hpMul) {
    const def = ENEMIES[type];
    if (!def) return null;
    const hp = Math.round(def.hp * hpMul * this.difficulty);
    const e = {
      id: this.enemies.length + Math.floor(this.time * 1000),
      type, name: def.name,
      hp, maxHp: hp,
      baseHp: hp,
      armor: def.armor || 0,
      effArmor: def.armor || 0,
      speed: def.speed,
      baseSpeed: def.speed,
      r: def.r,
      dist: -this.rng() * 40,
      x: 0, y: 0, ux: 1, uy: 0,
      bounty: def.bounty,
      leak: def.leak,
      bountyMul: hpMul,
      immune: def.immune || [],
      slowResist: def.slowResist || 0,
      phase: 0, phaseTimer: def.phase ? this.rng() * 2 : 0,
      shield: def.shield ? def.shield * hpMul : 0,
      shieldMax: def.shield ? def.shield * hpMul : 0,
      shieldRegen: def.shieldRegen || 0,
      heal: def.heal || 0,
      healRadius: def.healRadius || 0,
      split: def.split || null,
      spawns: def.spawns ? { ...def.spawns, count: 0, timer: 0 } : null,
      summons: def.summons ? { ...def.summons, count: 0, timer: 0 } : null,
      slow: 0, slowTimer: 0, brittle: 0, corrode: 0, root: 0, burn: 0, burnTimer: 0, burnDps: 0,
      vuln: 0, mark: 0, stunned: false,
      lastHitBy: null, lastHitAt: -99, slowedBy: 0,
      dead: false, born: this.time, anim: this.rng() * 6.28,
      elite: false,
    };
    this.enemies.push(e);
    return e;
  }

  // ------------------------------------------------------------------- steps
  step(dt = DT) {
    this.time += dt;
    if (this.state === 'prep') {
      this.prepTimer -= dt;
      if (this.prepTimer <= 0) this.startWave(this.wave + 1);
      return;
    }
    if (this.state !== 'wave') return;

    // spawns
    this.spawnClock += dt;
    while (this.pending.length && this.pending[0].at <= this.spawnClock) {
      const s = this.pending.shift();
      const e = this.spawnEnemy(s.type, s.hpMul);
      if (e && s.leak != null) e.leak = s.leak;
    }

    this.updateEnemies(dt);
    this.processQueue();
    this.updateTowers(dt);
    this.updateProjectiles(dt);
    this.updateZones(dt);
    this.cleanup();

    if (this.state === 'wave' && this.pending.length === 0 && this.enemies.length === 0) {
      this.completeWave();
    }
  }

  completeWave() {
    const bonus = 20 + this.wave * 4;
    this.gold += bonus;
    this.stats.goldEarned += bonus;
    this.log('clear', `wave ${this.wave} cleared (+${bonus} gold)`);
    this.fx.push({ kind: 'clear', wave: this.wave });
    if (this.wave >= this.maxWave) {
      this.state = 'won'; this.won = true;
    } else {
      this.state = 'prep';
      this.prepTimer = this.prepTime;
    }
  }

  updateEnemies(dt) {
    const enemies = this.enemies;
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      e.anim += dt;

      // statuses
      if (e.slowTimer > 0) { e.slowTimer -= dt; if (e.slowTimer <= 0) e.slow = 0; }
      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        this.damage(e, e.burnDps * dt, 'thermal', { silent: true, source: 'burn' });
        if (e.dead) continue;
        if (e.burnTimer <= 0) { e.burn = 0; e.burnDps = 0; }
      }
      if (e.corrodeTimer > 0) { e.corrodeTimer -= dt; if (e.corrodeTimer <= 0) e.corrode = 0; }
      e.effArmor = Math.max(0, e.armor * (1 - e.corrode));

      // phase (ghost ray): untargetable part of the time
      if (e.phase > 0) {
        e.phaseTimer -= dt;
        if (e.phaseTimer <= 0) { e.phase = e.phase > 0 ? 0 : 1; e.phaseTimer = e.phase ? 2.4 : 1.6; }
      }
      const untargetable = e.phase > 0;

      // movement (speed is in cells per second, dist is in pixels)
      let sp = e.speed * CELL;
      if (e.root > 0) sp = 0;
      else if (e.slow > 0) sp *= (1 - e.slow * (1 - e.slowResist));
      if (e.stunned) sp = 0;
      e.dist += sp * dt;
      const p = this.posAt(e.dist);
      e.x = p.x; e.y = p.y; e.ux = p.ux; e.uy = p.uy;
      if (e.erratic) {
        const wob = Math.sin(e.anim * 5.5 + e.id) * 0.34;
        e.x += -p.uy * wob * CELL * 0.5;
        e.y += p.ux * wob * CELL * 0.5;
      }

      // leech behaviours
      if (e.heal > 0) {
        for (const o of enemies) {
          if (o === e || o.dead) continue;
          if (Math.hypot(o.x - e.x, o.y - e.y) < e.healRadius * CELL) {
            if (o.hp < o.maxHp) {
              const amt = e.heal * dt;
              o.hp = Math.min(o.maxHp, o.hp + amt);
              this.fx.push({ kind: 'heal', x: o.x, y: o.y, amt });
            }
          }
        }
      }
      if (e.spawns) {
        e.spawns.timer += dt;
        if (e.spawns.timer >= e.spawns.every && e.spawns.count < e.spawns.max) {
          e.spawns.timer = 0; e.spawns.count++;
          const c = this.spawnEnemy(e.spawns.type, e.bountyMul * 0.8);
          if (c) { c.dist = Math.max(0, e.dist - 12); }
        }
      }
      if (e.summons) {
        e.summons.timer += dt;
        if (e.summons.timer >= e.summons.every && e.summons.count < e.summons.max) {
          e.summons.timer = 0; e.summons.count++;
          const c = this.spawnEnemy(e.summons.type, e.bountyMul * 0.6);
          if (c) { c.dist = Math.max(0, e.dist - 30); }
        }
      }

      if (e.dist >= this.total) {
        this.leak(e);
      }
    }
  }

  leak(e) {
    e.dead = true;
    this.lives -= e.leak;
    this.stats.leaked++;
    const dist = (this.time - e.lastHitAt).toFixed(1);
    const reason = e.lastHitBy
      ? `${e.name} leaked (${e.hp} hp left, armour ${Math.round(e.armor)}). Last hit by ${e.lastHitBy} ${dist}s ago.`
      : `${e.name} leaked untouched (${e.hp} hp, armour ${Math.round(e.armor)}). Nothing was in range.`;
    this.log('leak', reason);
    this.fx.push({ kind: 'leak', x: e.x, y: e.y, name: e.name, reason });
    if (this.lives <= 0) {
      this.lives = 0;
      this.state = 'lost';
      this.won = false;
      this.log('lost', `the hatchery was breached on wave ${this.wave}`);
      this.fx.push({ kind: 'lost' });
    }
  }

  updateTowers(dt) {
    for (const t of this.towers) {
      const def = TOWERS[t.type];
      const L = def.levels[t.lvl];
      if (t.anim > 0) t.anim = Math.max(0, t.anim - dt * 2);
      t.cd -= dt;

      if (L.behavior === 'economy') {
        if (t.cd <= 0) {
          t.cd = L.interval;
          const income = Math.round((L.income || 0) * (1 + this.vaultCount() * 0.04));
          this.gold += income;
          this.stats.goldEarned += income;
          this.fx.push({ kind: 'income', x: t.sx, y: t.sy, amt: income });
        }
        continue;
      }
      if (L.behavior === 'snare') {
        this.applySnare(t, L, dt);
        continue;
      }
      if (L.behavior === 'censer') {
        t.angle += dt * 0.6;
        continue;
      }
      if (L.behavior === 'chillaura') {
        this.applyChillAura(t, L, dt);
        continue;
      }

      const st = this.stats4(t);
      const target = this.findTarget(t, st.range * CELL);
      t.target = target ? target.id : null;
      if (target) {
        const ang = Math.atan2(target.y - t.sy, target.x - t.sx);
        let d = ang - t.angle;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        t.angle += d * Math.min(1, dt * 14);
      }
      if (target && t.cd <= 0) {
        this.fire(t, L, st, target);
        t.cd = 1 / Math.max(0.05, st.rate);
        t.anim = 1;
      }
    }
  }

  vaultCount() {
    let n = 0;
    for (const t of this.towers) if (t.type === 'pearl') n++;
    return n;
  }

  applySnare(t, L, dt) {
    const r = L.range * CELL;
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (Math.hypot(e.x - t.sx, e.y - t.sy) > r) continue;
      if (e.phaseSlowImmune && e.phase > 0) continue;
      const slow = Math.min(L.slow, 1 - e.slowResist * 0.5);
      if (slow > e.slow) { e.slow = slow; e.slowTimer = 0.35; e.slowedBy = t.id; }
      if (L.corrode > e.corrode) { e.corrode = L.corrode; e.corrodeTimer = 0.4; }
      if (L.root) { e.root = 0.2; }
      if (L.dot) {
        this.damage(e, L.dot * dt, 'physical', { silent: true, source: 'snare', bypassArmor: true });
        e.burn = 1; e.burnDps = L.dot; e.burnTimer = 0.3;
      }
    }
  }

  applyChillAura(t, L, dt) {
    const r = L.range * CELL;
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (Math.hypot(e.x - t.sx, e.y - t.sy) > r) continue;
      if (e.phaseSlowImmune && e.phase > 0) continue;
      const slow = Math.min(L.slow, 1 - e.slowResist * 0.5);
      if (slow > e.slow) { e.slow = slow; e.slowTimer = 0.4; e.slowedBy = t.id; }
      if (L.brittle > e.brittle) e.brittle = L.brittle;
    }
  }

  findTarget(t, range) {
    let best = null, bestVal = -Infinity;
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (e.phase > 0) continue;
      const d = Math.hypot(e.x - t.sx, e.y - t.sy);
      if (d > range) continue;
      let val;
      switch (t.priority) {
        case 'last': val = -e.dist; break;
        case 'strong': val = e.hp + e.shield; break;
        case 'close': val = -d; break;
        default: val = e.dist;
      }
      if (val > bestVal) { bestVal = val; best = e; }
    }
    return best;
  }

  // ------------------------------------------------------------------ firing
  fire(t, L, st, target) {
    const def = TOWERS[t.type];
    const crit = this.rng() < st.crit;
    const dmg = st.dmg * (crit ? 2 : 1);

    if (L.behavior === 'bolt') {
      const shots = L.targets || 1;
      let tg = target;
      for (let i = 0; i < shots; i++) {
        if (i > 0) {
          const alt = this.findTarget(t, st.range * CELL, tg);
          if (!alt) break;
          tg = alt;
        }
        this.projectiles.push({
          kind: 'bolt', x: t.sx, y: t.sy, target: tg, speed: 520, dmg, crit,
          dmgType: L.dmgType, bypass: L.bypass || 0, tower: t.id, ttype: t.type, life: 3,
          ang: Math.atan2(tg.y - t.sy, tg.x - t.sx), color: def.color,
        });
      }
      this.fx.push({ kind: 'shot', x: t.sx, y: t.sy, ttype: t.type, ang: t.angle });
      return;
    }

    if (L.behavior === 'dart') {
      this.projectiles.push({
        kind: 'dart', x: t.sx, y: t.sy, target, speed: 430, dmg, crit,
        dmgType: L.dmgType, slow: L.slow, slowTime: L.slowTime, brittle: L.brittle || 0,
        tower: t.id, ttype: t.type, life: 3, ang: Math.atan2(target.y - t.sy, target.x - t.sx), color: def.color,
      });
      this.fx.push({ kind: 'shot', x: t.sx, y: t.sy, ttype: t.type, ang: t.angle });
      return;
    }

    if (L.behavior === 'burst') {
      this.projectiles.push({
        kind: 'burst', x: t.sx, y: t.sy, tx: target.x, ty: target.y, speed: 330, dmg, crit,
        dmgType: L.dmgType, radius: L.radius, pool: L.pool, tower: t.id, ttype: t.type, life: 4,
        color: def.color,
      });
      this.fx.push({ kind: 'shot', x: t.sx, y: t.sy, ttype: t.type, ang: t.angle });
      return;
    }

    if (L.behavior === 'zap') {
      const chain = [];
      let cur = target;
      let dmgLeft = dmg;
      const hit = new Set();
      let maxChain = L.chains + (L.conduct ? 2 : 0);
      while (cur && chain.length < maxChain) {
        hit.add(cur.id);
        chain.push(cur);
        const wasCrit = crit;
        this.damage(cur, dmgLeft, L.dmgType, { crit: wasCrit, source: TOWERS[t.type].name, bypass: L.bypass || 0, shockMark: L.conduct });
        this.fx.push({ kind: 'zap', x1: chain.length > 1 ? chain[chain.length - 2].x : t.sx, y1: chain.length > 1 ? chain[chain.length - 2].y : t.sy, x2: cur.x, y2: cur.y });
        dmgLeft *= L.falloff;
        // next link
        let next = null, nd = 2.6 * CELL;
        for (const e of this.enemies) {
          if (e.dead || hit.has(e.id)) continue;
          const d = Math.hypot(e.x - cur.x, e.y - cur.y);
          if (d < nd) { nd = d; next = e; }
        }
        cur = next;
      }
      this.fx.push({ kind: 'shot', x: t.sx, y: t.sy, ttype: t.type, ang: t.angle });
      return;
    }

    if (L.behavior === 'harpoon') {
      const shots = L.shots || 1;
      const ang = Math.atan2(target.y - t.sy, target.x - t.sx);
      const targets = [target];
      if (shots > 1) {
        const alt = this.findTargetOther(t, st.range * CELL, target);
        if (alt) targets.push(alt);
      }
      for (const tg of targets) {
        const a = Math.atan2(tg.y - t.sy, tg.x - t.sx);
        const pierceList = [];
        if (L.pierce > 1) {
          // bodies roughly along the line
          const ux = Math.cos(a), uy = Math.sin(a);
          const cands = this.enemies.filter(e => !e.dead && e !== tg &&
            Math.abs((e.x - t.sx) * -uy + (e.y - t.sy) * ux) < 26 &&
            (e.x - t.sx) * ux + (e.y - t.sy) * uy > 0);
          cands.sort((p, q) => Math.hypot(p.x - t.sx, p.y - t.sy) - Math.hypot(q.x - t.sx, q.y - t.sy));
          for (const c of cands.slice(0, L.pierce - 1)) pierceList.push(c);
        }
        this.damage(tg, dmg, L.dmgType, { crit, source: TOWERS[t.type].name });
        for (const c of pierceList) {
          this.damage(c, dmg * 0.75, L.dmgType, { crit: false, source: TOWERS[t.type].name });
          this.fx.push({ kind: 'zap', x1: t.sx, y1: t.sy, x2: c.x, y2: c.y, color: def.color });
        }
        this.fx.push({ kind: 'harpoon', x1: t.sx, y1: t.sy, x2: tg.x, y2: tg.y, ang: a });
      }
      this.fx.push({ kind: 'shot', x: t.sx, y: t.sy, ttype: t.type, ang });
      return;
    }
  }

  findTargetOther(t, range, exclude) {
    let best = null, bestVal = -Infinity;
    for (const e of this.enemies) {
      if (e.dead || e === exclude || e.phase > 0) continue;
      const d = Math.hypot(e.x - t.sx, e.y - t.sy);
      if (d > range) continue;
      if (e.dist > bestVal) { bestVal = e.dist; best = e; }
    }
    return best;
  }

  // ------------------------------------------------------------- projectiles
  updateProjectiles(dt) {
    const ps = this.projectiles;
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      p.life -= dt;
      if (p.life <= 0) { ps.splice(i, 1); continue; }

      if (p.kind === 'bolt' || p.kind === 'dart') {
        const tgt = p.target;
        if (tgt && !tgt.dead) {
          p.ang = Math.atan2(tgt.y - p.y, tgt.x - p.x);
          const speed = p.speed * (p.kind === 'dart' ? (tgt.slow > 0 ? 1.15 : 1) : 1);
          p.x += Math.cos(p.ang) * speed * dt;
          p.y += Math.sin(p.ang) * speed * dt;
          const d = Math.hypot(tgt.x - p.x, tgt.y - p.y);
          if (d < tgt.r + 7) {
            this.hitProjectile(p, tgt);
            ps.splice(i, 1);
            continue;
          }
        } else {
          p.x += Math.cos(p.ang) * p.speed * dt;
          p.y += Math.sin(p.ang) * p.speed * dt;
          if (Math.hypot(p.x - gx(0), p.y - gy(0)) > 4000) ps.splice(i, 1);
        }
        continue;
      }

      if (p.kind === 'burst') {
        const dx = p.tx - p.x, dy = p.ty - p.y;
        const d = Math.hypot(dx, dy);
        const step = p.speed * dt;
        if (d <= step || d < 6) {
          this.explode(p);
          ps.splice(i, 1);
          continue;
        }
        p.x += dx / d * step;
        p.y += dy / d * step;
        continue;
      }
    }
  }

  hitProjectile(p, e) {
    this.damage(e, p.dmg, p.dmgType, { crit: p.crit, source: TOWERS[p.ttype] ? TOWERS[p.ttype].name : '', bypass: p.bypass || 0 });
    if (p.slow) {
      if (!(e.phaseSlowImmune && e.phase > 0)) {
        const s = Math.min(p.slow, 1 - e.slowResist * 0.5);
        if (s > e.slow) { e.slow = s; e.slowTimer = p.slowTime || 1.5; e.slowedBy = p.tower; }
      }
    }
    if (p.brittle) e.brittle = Math.max(e.brittle, p.brittle);
    this.fx.push({ kind: 'impact', x: e.x, y: e.y, ttype: p.ttype, crit: p.crit, dmg: p.dmg });
  }

  explode(p) {
    this.fx.push({ kind: 'boom', x: p.x, y: p.y, r: p.radius * CELL, color: p.color });
    for (const e of this.enemies) {
      if (e.dead) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d <= p.radius * CELL + e.r * 0.5) {
        this.damage(e, p.dmg, p.dmgType, { crit: p.crit, source: TOWERS[p.ttype].name });
      }
    }
    if (p.pool) {
      this.zones.push({
        x: p.x, y: p.y, radius: p.pool.radius * CELL, dps: p.pool.dps, time: p.pool.time,
        left: p.pool.time, slow: p.pool.slow || 0, color: p.color,
      });
    }
  }

  updateZones(dt) {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      z.left -= dt;
      if (z.left <= 0) { this.zones.splice(i, 1); continue; }
      for (const e of this.enemies) {
        if (e.dead) continue;
        if (Math.hypot(e.x - z.x, e.y - z.y) > z.radius) continue;
        this.damage(e, z.dps * dt, 'thermal', { silent: true, source: 'pool' });
        if (z.slow && !(e.phaseSlowImmune && e.phase > 0)) {
          const s = Math.min(z.slow, 1 - e.slowResist * 0.5);
          if (s > e.slow) { e.slow = s; e.slowTimer = 0.3; }
        }
      }
    }
  }

  // ------------------------------------------------------------------ damage
  damage(e, raw, type = 'physical', opts = {}) {
    if (e.dead) return 0;
    let dmg = raw;
    if (type !== 'pierce' && !opts.bypassArmor) {
      const factor = ARMOR_FACTOR[type] ?? 1;
      const bypass = opts.bypass || 0;
      const red = Math.max(0, e.effArmor - bypass) * factor;
      dmg = Math.max(raw * ARMOR_FLOOR, raw - red);
    }
    if (e.immune.includes(type)) dmg *= IMMUNE_FACTOR;
    if (e.shield > 0 && type !== 'pierce') {
      const absorbed = Math.min(e.shield, dmg);
      e.shield -= absorbed;
      dmg -= absorbed;
      if (e.shield <= 0) e.shield = 0;
      if (dmg <= 0.01) { this.fx.push({ kind: 'shieldhit', x: e.x, y: e.y }); return 0; }
    }
    dmg *= (1 + e.brittle) * (1 + e.vuln);
    if (opts.crit) dmg *= 2;
    dmg = Math.max(0, dmg);
    e.hp -= dmg;
    this.stats.damage += dmg;
    if (!opts.silent) {
      e.lastHitBy = opts.source || null;
      e.lastHitAt = this.time;
      const t = this.towers.find(tt => tt.id === opts.towerId);
      if (t) { t.dealt += dmg; }
    }
    if (!opts.silent) {
      this.fx.push({ kind: 'dmg', x: e.x, y: e.y, v: Math.round(dmg), crit: opts.crit, ttype: opts.source });
    }
    if (opts.shockMark) e.vuln = Math.max(e.vuln, 0.12);
    if (e.hp <= 0) this.kill(e);
    return dmg;
  }

  kill(e) {
    if (e.dead) return;
    e.dead = true;
    this.stats.kills++;
    const bounty = Math.round(e.bounty * (1 + (e.bountyMul - 1) * 0.15));
    this.gold += bounty;
    this.stats.goldEarned += bounty;
    this.fx.push({ kind: 'kill', x: e.x, y: e.y, name: e.name, big: e.r > 16 });
    // tithe from pearl vaults
    for (const t of this.towers) {
      if (t.type !== 'pearl') continue;
      const L = TOWERS.pearl.levels[t.lvl];
      if (!L.tithe) continue;
      if (Math.hypot(e.x - t.sx, e.y - t.sy) <= L.range * CELL) {
        this.gold += L.tithe;
        this.fx.push({ kind: 'income', x: t.sx, y: t.sy, amt: L.tithe });
      }
    }
    if (e.split) {
      for (let i = 0; i < e.split.count; i++) {
        const c = this.spawnEnemy(e.split.type, e.bountyMul * 0.6);
        if (c) c.dist = Math.max(0, e.dist - 8 - i * 6);
      }
      this.fx.push({ kind: 'split', x: e.x, y: e.y });
    }
  }

  cleanup() {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      if (this.enemies[i].dead) this.enemies.splice(i, 1);
    }
  }

  // --------------------------------------------------------------- gameplay
  canAfford(cost) { return this.gold >= cost; }

  // Interest: only if you built the upgrade that grants it.
  interestRate() {
    let r = 0;
    for (const t of this.towers) {
      if (t.type === 'pearl') {
        const L = TOWERS.pearl.levels[t.lvl];
        if (L.interest) r = Math.max(r, L.interest);
      }
    }
    return r;
  }

  dump() {
    return {
      wave: this.wave, lives: this.lives, gold: this.gold, state: this.state,
      towers: this.towers.map(t => ({ type: t.type, x: t.x, y: t.y, lvl: t.lvl })),
      enemies: this.enemies.length, stats: this.stats,
    };
  }
}

// ---------------------------------------------------------------------------
// Headless player. Runs the whole game as fast as possible and returns the
// same shape the browser exposes on window.__td.play().
export function play(seed, orders, opts = {}) {
  const sim = new Sim(seed, { prepTime: 0, ...opts });
  sim.setOrders(orders);
  const maxTicks = 60 * 60 * 40; // 40 simulated minutes is plenty for 30 waves
  let ticks = 0;
  for (let w = 1; w <= sim.maxWave; w++) {
    if (sim.state === 'lost' || sim.state === 'won') break;
    sim.startWave(w);
    while (sim.state === 'wave' && ticks < maxTicks) {
      sim.step(DT);
      ticks++;
    }
    if (sim.state === 'lost') break;
    if (ticks >= maxTicks) break;
  }
  return {
    wave: sim.wave,
    lives: sim.lives,
    won: sim.state === 'won' && sim.lives > 0,
    gold: sim.gold,
    stats: sim.stats,
  };
}
