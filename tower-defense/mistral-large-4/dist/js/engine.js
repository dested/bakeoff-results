/* REEFKEEP — deterministic simulation engine. No DOM. UMD. */
(function (root, factory) {
  const D = (typeof module !== 'undefined' && module.exports) ? require('./data.js') : root.TD_DATA;
  const E = factory(D);
  if (typeof module !== 'undefined' && module.exports) module.exports = E;
  else root.TD_ENGINE = E;
})(typeof self !== 'undefined' ? self : this, function (D) {
  'use strict';

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const CFG = D.CONFIG;
  const DT = CFG.dt;

  let NEXT_ID = 1;

  class Game {
    constructor(seed) {
      this.seed = seed >>> 0;
      this.rng = mulberry32(this.seed);
      this.gold = CFG.startGold;
      this.lives = CFG.startLives;
      this.wave = 1;                 // next wave to start
      this.phase = 'build';          // build | wave | won | lost
      this.time = 0;
      this.waveTime = 0;
      this.towers = new Map();       // "x,y" -> tower
      this.enemies = [];
      this.projectiles = [];
      this.events = [];              // drained by renderer/audio
      this.spawnQueue = [];          // {t, id, mul}
      this.kills = 0;
      this.leaks = [];
      this.won = false;
      this.over = false;
      this.stats = { dmgByTower: {} };
    }

    spotKey(x, y) { return x + ',' + y; }
    towerAt(x, y) { return this.towers.get(this.spotKey(x, y)) || null; }

    // ---- orders ----
    applyOrder(o) {
      if (this.over) return false;
      const x = o.x | 0, y = o.y | 0;
      if (o.action === 'build') {
        const def = D.TOWERS[o.tower];
        if (!def) return false;
        if (this.towerAt(x, y)) return false;
        if (!D.SPOTS.some(s => s.x === x && s.y === y)) return false;
        if (this.gold < def.cost) return false;
        this.gold -= def.cost;
        const t = {
          id: NEXT_ID++, type: o.tower, tier: 0, x, y,
          px: D.tileCenter(x, y).x, py: D.tileCenter(x, y).y,
          cd: 0, invested: def.cost, stun: 0, pulse: 0, targetMode: 'first', flash: 0, dmgDealt: 0, currentTarget: null,
        };
        this.towers.set(this.spotKey(x, y), t);
        this.events.push({ t: 'build', tower: o.tower, x, y, px: t.px, py: t.py });
        return true;
      }
      const t = this.towerAt(x, y);
      if (!t) return false;
      const def = D.TOWERS[t.type];
      if (o.action === 'upgrade') {
        if (t.tier >= 2) return false;
        const cost = def.tiers[t.tier + 1].cost;
        if (this.gold < cost) return false;
        this.gold -= cost;
        t.invested += cost;
        t.tier++;
        this.events.push({ t: 'upgrade', tower: t.type, x, y, tier: t.tier, px: t.px, py: t.py });
        return true;
      }
      if (o.action === 'sell') {
        const refund = Math.floor(t.invested * CFG.sellRate);
        this.gold += refund;
        this.towers.delete(this.spotKey(x, y));
        this.events.push({ t: 'sell', x, y, px: t.px, py: t.py, refund });
        return true;
      }
      return false;
    }

    // Apply all orders whose wave <= current wave (called at each build phase, in list order).
    applyOrders(orders, fromIdx) {
      let i = fromIdx;
      while (i < orders.length && (orders[i].wave | 0) <= this.wave) { this.applyOrder(orders[i]); i++; }
      return i;
    }

    // ---- waves ----
    startNextWave() {
      if (this.wave > CFG.maxWaves) { this.phase = 'won'; this.won = true; this.over = true; return; }
      const w = D.WAVES[this.wave - 1];
      this.phase = 'wave';
      this.waveTime = 0;
      this.spawnQueue = [];
      for (const g of w.groups) {
        for (let i = 0; i < g.n; i++) {
          this.spawnQueue.push({ t: g.delay + i * g.iv, id: g.id, mul: g.mul });
        }
      }
      this.spawnQueue.sort((a, b) => a.t - b.t);
      this.events.push({ t: 'waveStart', wave: this.wave, boss: w.groups.some(g => D.ENEMIES[g.id].boss) });
    }

    spawnEnemy(id, mul) {
      const def = D.ENEMIES[id];
      const hp = Math.round(def.hp * mul);
      const jitter = (this.rng() - 0.5) * 6;
      const e = {
        id: NEXT_ID++, type: id, def,
        dist: -8 - this.rng() * 10, jitter,
        x: 0, y: 0, ang: 0,
        hp, maxHp: hp,
        speed: def.speed * (0.96 + this.rng() * 0.08),
        slow: 1, root: 0, poison: 0, poisonDps: 0,
        alive: true, leaked: false,
      };
      const p = D.posAt(Math.max(0, e.dist));
      e.x = p.x; e.y = p.y; e.ang = p.ang;
      this.enemies.push(e);
      this.events.push({ t: 'spawn', type: id, x: e.x, y: e.y });
      return e;
    }

    // ---- combat helpers ----
    damage(e, amount, src) {
      if (!e.alive) return 0;
      let dmg = amount;
      if (e.def.armor) dmg = Math.max(1, dmg - e.def.armor);
      e.hp -= dmg;
      if (src) {
        this.stats.dmgByTower[src.type] = (this.stats.dmgByTower[src.type] || 0) + dmg;
        if (src.dmgDealt !== undefined) src.dmgDealt += dmg;
      }
      if (e.hp <= 0) this.kill(e, src);
      return dmg;
    }

    kill(e, src) {
      if (!e.alive) return;
      e.alive = false;
      this.gold += e.def.bounty;
      this.kills++;
      this.events.push({ t: 'die', type: e.type, x: e.x, y: e.y, bounty: e.def.bounty, boss: !!e.def.boss });
      if (e.def.splits) {
        for (let i = 0; i < e.def.splitCount; i++) {
          const s = this.spawnEnemy(e.def.splits, e.maxHp / D.ENEMIES[e.type].hp * 0.5);
          s.dist = e.dist + (this.rng() - 0.5) * 10;
        }
      }
      if (e.def.deathStun) {
        const ds = e.def.deathStun;
        for (const tw of this.towers.values()) {
          const d = Math.hypot(tw.px - e.x, tw.py - e.y);
          if (d <= ds.r) tw.stun = Math.max(tw.stun, ds.t);
        }
        this.events.push({ t: 'stunBlast', x: e.x, y: e.y, r: ds.r });
      }
    }

    // ---- targeting ----
    acquire(tw, tier) {
      let best = null, bestKey = -Infinity;
      for (const e of this.enemies) {
        if (!e.alive) continue;
        const d = Math.hypot(e.x - tw.px, e.y - tw.py);
        if (d > tier.range) continue;
        let k;
        switch (tw.targetMode) {
          case 'last': k = -e.dist; break;
          case 'strong': k = e.hp; break;
          case 'close': k = -d; break;
          default: k = e.dist; // first
        }
        if (k > bestKey) { bestKey = k; best = e; }
      }
      return best;
    }

    // ---- tower fire behaviors ----
    fire(tw, tier) {
      const t = tw.type;
      const target = this.acquire(tw, tier);
      if (!target) return;
      if (t === 'bubbler') {
        const n = tier.triple ? 3 : 1;
        const targets = [target];
        if (n > 1) {
          for (const e of this.enemies) {
            if (targets.length >= n) break;
            if (!e.alive || targets.includes(e)) continue;
            if (Math.hypot(e.x - tw.px, e.y - tw.py) <= tier.range) targets.push(e);
          }
        }
        for (const tg of targets) {
          this.projectiles.push({ x: tw.px, y: tw.py - 10, target: tg, speed: tier.projSpeed, dmg: tier.dmg, kind: 'bubble', src: tw });
        }
        this.events.push({ t: 'shoot', kind: 'bubble', x: tw.px, y: tw.py, n: targets.length });
      } else if (t === 'clam') {
        this.projectiles.push({ x: tw.px, y: tw.py, target: tg => tg, speed: tier.projSpeed, dmg: tier.dmg, kind: 'shell', splash: tier.splash, stun: tier.stun || 0, tx: target.x, ty: target.y, src: tw, target });
        this.events.push({ t: 'shoot', kind: 'shell', x: tw.px, y: tw.py });
      } else if (t === 'eel') {
        // instant chain lightning
        let cur = target, dmg = tier.dmg, hit = new Set();
        const pts = [{ x: tw.px, y: tw.py - 12 }];
        for (let i = 0; i < tier.chains && cur; i++) {
          if (hit.has(cur)) break;
          hit.add(cur);
          this.damage(cur, dmg, tw);
          pts.push({ x: cur.x, y: cur.y });
          dmg *= 0.78;
          let next = null, bd = tier.chainRange;
          for (const e of this.enemies) {
            if (!e.alive || hit.has(e)) continue;
            const d = Math.hypot(e.x - cur.x, e.y - cur.y);
            if (d < bd) { bd = d; next = e; }
          }
          cur = next;
        }
        this.events.push({ t: 'zap', pts });
      } else if (t === 'spire') {
        if (tier.beam) {
          // piercing beam toward target: all enemies in a narrow cone, up to pierce count, sorted by dist from tower
          const ang = Math.atan2(target.y - tw.py, target.x - tw.px);
          const cand = [];
          for (const e of this.enemies) {
            if (!e.alive) continue;
            const d = Math.hypot(e.x - tw.px, e.y - tw.py);
            if (d > tier.range) continue;
            const a = Math.atan2(e.y - tw.py, e.x - tw.px);
            let da = Math.abs(a - ang); if (da > Math.PI) da = 2 * Math.PI - da;
            const perp = d * Math.sin(da);
            if (Math.abs(perp) < 26 && d * Math.cos(da) > 0) cand.push({ e, d });
          }
          cand.sort((a, b) => a.d - b.d);
          const end = { x: tw.px + Math.cos(ang) * tier.range, y: tw.py + Math.sin(ang) * tier.range };
          const pts = [{ x: tw.px, y: tw.py }, { x: cand.length ? cand[Math.min(cand.length, tier.pierce) - 1].e.x : end.x, y: cand.length ? cand[Math.min(cand.length, tier.pierce) - 1].e.y : end.y }, end];
          let n = 0;
          for (const c of cand) {
            if (n >= tier.pierce) break;
            const crit = this.rng() < tier.crit;
            this.damage(c.e, tier.dmg * (crit ? 3 : 1), tw);
            if (crit) this.events.push({ t: 'crit', x: c.e.x, y: c.e.y });
            n++;
          }
          this.events.push({ t: 'beam', pts, x: tw.px, y: tw.py });
        } else {
          this.projectiles.push({ x: tw.px, y: tw.py - 14, target, speed: tier.projSpeed, dmg: tier.dmg, kind: 'lance', src: tw });
          this.events.push({ t: 'shoot', kind: 'lance', x: tw.px, y: tw.py });
        }
      } else if (t === 'puffer') {
        const n = tier.volley || 1;
        const baseAng = Math.atan2(target.y - tw.py, target.x - tw.px);
        for (let i = 0; i < n; i++) {
          const off = n > 1 ? (i / (n - 1) - 0.5) * tier.spread : 0;
          const ang = baseAng + off;
          this.projectiles.push({
            x: tw.px, y: tw.py, target, speed: tier.projSpeed, dmg: tier.dmg, kind: 'spike',
            pierce: tier.pierce || 0, splash: tier.splash || 0, ang, src: tw,
          });
        }
        this.events.push({ t: 'shoot', kind: 'spike', x: tw.px, y: tw.py, n });
      }
    }

    // ---- main step ----
    step(dt) {
      if (this.over) return;
      dt = dt || DT;
      this.time += dt;
      if (this.phase !== 'wave') return;
      this.waveTime += dt;

      // spawn
      while (this.spawnQueue.length && this.spawnQueue[0].t <= this.waveTime) {
        const s = this.spawnQueue.shift();
        this.spawnEnemy(s.id, s.mul);
      }

      // anemone auras: reset slow, apply
      for (const e of this.enemies) { if (e.alive) { e.slow = 1; e.poisonDps = 0; } }
      for (const tw of this.towers.values()) {
        if (tw.type !== 'anemone' || tw.stun > 0) continue;
        const tier = D.TOWERS.anemone.tiers[tw.tier];
        for (const e of this.enemies) {
          if (!e.alive) continue;
          if (Math.hypot(e.x - tw.px, e.y - tw.py) <= tier.range) {
            if (!e.def.slowImmune) e.slow = Math.min(e.slow, 1 - tier.slow);
            if (tier.dot) { e.poisonDps = Math.max(e.poisonDps, tier.dot); }
          }
        }
      }

      // towers
      for (const tw of this.towers.values()) {
        const def = D.TOWERS[tw.type];
        const tier = def.tiers[tw.tier];
        if (tw.stun > 0) { tw.stun -= dt; continue; }
        if (tw.type === 'kelp') {
          tw.pulse -= dt;
          if (tw.pulse <= 0) {
            tw.pulse = tier.every;
            const cand = this.enemies.filter(e => e.alive && e.root <= 0 && Math.hypot(e.x - tw.px, e.y - tw.py) <= tier.range)
              .sort((a, b) => b.dist - a.dist).slice(0, tier.targets);
            for (const e of cand) {
              let r = tier.root;
              if (e.def.boss) r *= CFG.rootBossFactor;
              e.root = Math.max(e.root, r);
              if (tier.pull && !e.def.boss) e.dist = Math.max(0, e.dist - tier.pull);
            }
            if (cand.length) this.events.push({ t: 'root', x: tw.px, y: tw.py, n: cand.length, r: tier.range });
          }
          continue;
        }
        tw.cd -= dt;
        if (tw.cd <= 0) {
          // only reset cooldown when there is a target (fire rate honored)
          const target = this.acquire(tw, tier);
          tw.currentTarget = target || null;
          if (target) {
            tw.cd = 1 / tier.rate;
            this.fire(tw, tier);
          }
        }
      }

      // enemies
      for (const e of this.enemies) {
        if (!e.alive) continue;
        if (e.def.regen) e.hp = Math.min(e.maxHp, e.hp + e.def.regen * dt);
        if (e.poisonDps > 0) { e.hp -= e.poisonDps * dt; if (e.hp <= 0) { this.kill(e); continue; } }
        // starfish healing
        if (e.def.heal) {
          for (const o of this.enemies) {
            if (o === e || !o.alive) continue;
            if (Math.hypot(o.x - e.x, o.y - e.y) <= e.def.heal.r) {
              o.hp = Math.min(o.maxHp, o.hp + e.def.heal.amt * dt);
            }
          }
        }
        if (e.root > 0) { e.root -= dt; }
        else {
          let sp = e.speed * e.slow;
          if (e.def.enrage && e.hp < e.maxHp * e.def.enrageAt) sp *= e.def.enrage;
          e.dist += sp * dt;
          const p = D.posAt(e.dist);
          e.x = p.x + Math.cos(p.ang + Math.PI / 2) * e.jitter * 0.4;
          e.y = p.y + Math.sin(p.ang + Math.PI / 2) * e.jitter * 0.4;
          e.ang = p.ang;
          if (e.dist >= D.PATH_LEN) {
            e.alive = false; e.leaked = true;
            this.lives -= e.def.leak;
            this.leaks.push({ wave: this.wave, type: e.type, lives: this.lives });
            this.events.push({ t: 'leak', type: e.type, x: e.x, y: e.y, lives: this.lives, leak: e.def.leak });
            if (this.lives <= 0) { this.lives = 0; this.phase = 'lost'; this.over = true; this.won = false; this.events.push({ t: 'lose' }); return; }
          }
        }
        const p = D.posAt(Math.min(e.dist, D.PATH_LEN));
        if (e.root <= 0) { e.x = p.x + Math.cos(p.ang + Math.PI / 2) * e.jitter * 0.4; e.y = p.y + Math.sin(p.ang + Math.PI / 2) * e.jitter * 0.4; }
      }

      // projectiles
      for (const p of this.projectiles) {
        if (p.dead) continue;
        if (p.kind === 'shell') {
          // lobbed: fly toward fixed point
          const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy);
          const stepLen = p.speed * dt;
          if (d <= stepLen + 4) {
            p.dead = true;
            this.events.push({ t: 'burst', x: p.tx, y: p.ty, r: p.splash });
            for (const e of this.enemies) {
              if (!e.alive) continue;
              if (Math.hypot(e.x - p.tx, e.y - p.ty) <= p.splash + e.def.r) {
                this.damage(e, p.dmg, p.src);
                if (p.stun && !e.def.boss) e.root = Math.max(e.root, p.stun);
                else if (p.stun) e.root = Math.max(e.root, p.stun * CFG.rootBossFactor);
              }
            }
          } else { p.x += dx / d * stepLen; p.y += dy / d * stepLen; }
        } else if (p.kind === 'spike' && p.pierce > 0) {
          const stepLen = p.speed * dt;
          p.x += Math.cos(p.ang) * stepLen; p.y += Math.sin(p.ang) * stepLen;
          p.left = (p.left === undefined ? p.pierce : p.left);
          for (const e of this.enemies) {
            if (!e.alive || p.hitSet && p.hitSet.has(e)) continue;
            if (Math.hypot(e.x - p.x, e.y - p.y) <= e.def.r + 5) {
              this.damage(e, p.dmg, p.src);
              (p.hitSet = p.hitSet || new Set()).add(e);
              p.left--;
              if (p.left <= 0) { p.dead = true; break; }
            }
          }
          if (p.x < -50 || p.x > D.BOARD_W + 50 || p.y < -50 || p.y > D.BOARD_H + 50) p.dead = true;
        } else {
          // homing
          const t = p.target;
          if (!t || !t.alive) { p.dead = true; continue; }
          const dx = t.x - p.x, dy = t.y - p.y, d = Math.hypot(dx, dy);
          const stepLen = p.speed * dt;
          if (d <= stepLen + t.def.r) {
            p.dead = true;
            if (p.splash) {
              this.events.push({ t: 'burst', x: t.x, y: t.y, r: p.splash, small: true });
              for (const e of this.enemies) {
                if (!e.alive) continue;
                if (Math.hypot(e.x - t.x, e.y - t.y) <= p.splash + e.def.r) this.damage(e, p.dmg, p.src);
              }
            } else {
              this.damage(t, p.dmg, p.src);
              this.events.push({ t: 'hit', x: t.x, y: t.y, kind: p.kind });
            }
          } else { p.x += dx / d * stepLen; p.y += dy / d * stepLen; }
        }
      }
      this.projectiles = this.projectiles.filter(p => !p.dead);
      this.enemies = this.enemies.filter(e => e.alive);

      // wave end?
      if (this.spawnQueue.length === 0 && this.enemies.length === 0) {
        const bonus = Math.round(CFG.waveBonus(this.wave));
        this.gold += bonus;
        this.events.push({ t: 'waveClear', wave: this.wave, bonus });
        this.wave++;
        if (this.wave > CFG.maxWaves) { this.phase = 'won'; this.won = true; this.over = true; this.events.push({ t: 'win' }); }
        else this.phase = 'build';
      }
    }

    runWave() { let guard = 60 * 60 * 24; while (this.phase === 'wave' && guard-- > 0) this.step(DT); }
  }

  // Full scripted run.
  function play(seed, orders) {
    const g = new Game(seed);
    orders = (orders || []).slice().sort((a, b) => (a.wave - b.wave));
    let oi = 0;
    let guard = 2000000;
    while (!g.over && guard-- > 0) {
      if (g.phase === 'build') {
        oi = g.applyOrders(orders, oi);
        g.startNextWave();
      } else {
        g.step(DT);
      }
    }
    return { wave: g.wave, lives: g.lives, won: g.won };
  }

  return { Game, play, mulberry32, DT };
});
