import { CLASSES, getClass, xpToNext } from '../shared/classes.js';
import { itemScore, RARITY_INDEX } from '../shared/items.js';
import { ZONES, collideCircle, distToSegment } from '../shared/zones.js';

function dst(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
function angleTo(ax, ay, bx, by) { return Math.atan2(by - ay, bx - ax); }

export class Bot {
  constructor(opts) {
    this.index = opts.index;
    this.name = opts.name;
    this.cls = opts.cls;
    this.port = opts.port;
    this.host = opts.host || '127.0.0.1';
    this.deadline = opts.deadline;
    this.startTime = opts.startTime;
    this.seconds = opts.seconds;
    this.returnBy = this.deadline - Math.min(3800, Math.max(1500, this.seconds * 220));
    this.ws = null;
    this.joined = false;
    this.finished = false;
    this.errors = 0;
    this.kills = 0;
    this.loot = 0;
    this.deaths = 0;
    this.gold = 0;
    this.you = null;
    this.char = null;
    this.zone = 'town';
    this.ents = [];
    this.lootList = [];
    this.teles = [];
    this.pools = [];
    this.prevKills = 0;
    this.prevDeaths = 0;
    this.prevAlive = true;
    this.px = 0; this.py = 0;
    this.seq = 0;
    this.castLock = [0, 0, 0, 0, 0, 0];
    this.pickLock = 0;
    this.useLock = 0;
    this.forceReturn = false;
    this.tripKills = 0;
    this.tripLoot = 0;
    this.tripStart = 0;
    this.tripGoal = 2 + (this.index % 3);
    this.tripMax = Math.max(3800, Math.min(9000, this.seconds * 270));
    this.sellSent = new Set();
    this.campIdx = this.index % 7;
    this.lastThink = 0;
    this.lastInputSent = 0;
    this.lastDir = [0, 0];
    this.closedNormally = false;
  }

  start() {
    try {
      const ws = new WebSocket(`ws://${this.host}:${this.port}/ws`);
      this.ws = ws;
      ws.onopen = () => {
        try {
          ws.send(JSON.stringify({ t: 'join', name: this.name, cls: this.cls, bot: true }));
        } catch (e) { this.errors++; }
      };
      ws.onmessage = (ev) => {
        try { this.onMessage(JSON.parse(ev.data)); } catch (e) { this.errors++; }
      };
      ws.onerror = () => { if (!this.closedNormally) this.errors++; };
      ws.onclose = () => {
        if (!this.closedNormally && !this.finished) this.errors++;
      };
    } catch (e) { this.errors++; }
  }

  finish() {
    this.finished = true;
    this.closedNormally = true;
    try { if (this.ws && this.ws.readyState <= 1) this.ws.close(1000, 'done'); } catch {}
  }

  send(msg) {
    if (!this.ws || this.ws.readyState !== 1) return;
    try { this.ws.send(JSON.stringify(msg)); } catch (e) { this.errors++; }
  }

  onMessage(m) {
    if (!m || typeof m !== 'object') { this.errors++; return; }
    switch (m.t) {
      case 'welcome':
        this.joined = true;
        this.char = this.char || {};
        this.char.cid = m.cid; this.char.cls = m.cls || this.cls;
        this.zone = m.zone; this.px = m.x; this.py = m.y;
        this.tripStart = Date.now();
        break;
      case 'joinerr':
        this.errors++;
        break;
      case 'st':
        this.char = m.char;
        this.onState();
        break;
      case 'zone':
        this.prevZone = this.zone;
        this.zone = m.zone; this.px = m.x; this.py = m.y;
        if (this.prevZone !== 'town' && m.zone === 'town') {
          this.tripKills = 0; this.tripLoot = 0; this.tripStart = Date.now();
          // Do not leave again if the run is almost over.
          this.forceReturn = false;
        }
        if (this.prevZone === 'town' && m.zone !== 'town') {
          this.tripStart = Date.now();
          this.forceReturn = false;
          this.sellSent.clear();
        }
        break;
      case 'looted':
        if (m.kind === 'item') { this.loot++; this.tripLoot++; }
        else if (m.kind === 'gold') this.gold += m.amt || 0;
        break;
      case 's':
        if (m.you) this.onSnap(m);
        break;
      default: break;
    }
  }

  onState() {
    const c = this.char;
    if (!c) return;
    if (Array.isArray(c.pendingChoices) && c.pendingChoices.length) {
      this.send({ t: 'choose_talent', idx: (this.index + c.pendingChoices.length) % 2 });
      return;
    }
    this.tryEquip();
  }

  tryEquip() {
    const c = this.char;
    if (!c || !Array.isArray(c.inventory)) return;
    const cls = c.cls || this.cls;
    for (const item of c.inventory) {
      if (!item) continue;
      if (item.slot === 'weapon' && item.cls && item.cls !== cls) continue;
      const cur = c.equipment ? c.equipment[item.slot] : null;
      const curScore = cur ? itemScore(cur, cls) : 0;
      if (itemScore(item, cls) > curScore + 0.5) {
        this.send({ t: 'equip', itemId: item.id });
        return;
      }
    }
  }

  onSnap(m) {
    const me = m.you;
    this.you = me;
    this.zone = m.zn;
    this.ents = m.ents || [];
    this.lootList = m.lt || [];
    this.teles = m.tel || [];
    this.pools = m.pl || [];
    this.px = me.x; this.py = me.y;
    const k = me.k || 0;
    if (k > this.prevKills) {
      const d = k - this.prevKills;
      this.kills += d;
      if (this.zone !== 'town') this.tripKills += d;
    }
    this.prevKills = k;
    const dth = me.d || 0;
    if (dth > this.prevDeaths) this.deaths += dth - this.prevDeaths;
    this.prevDeaths = dth;
    if (!me.alive) { this.prevAlive = false; this.sendInput(0, 0); return; }
    this.prevAlive = true;
    const now = Date.now();
    if (now - this.lastThink < 45) return;
    this.lastThink = now;
    if (now >= this.deadline - 60) { this.sendInput(0, 0); return; }
    if (this.zone === 'town') this.thinkTown(now, me);
    else this.thinkWild(now, me, m);
  }

  sendInput(dx, dy) {
    const mag = Math.hypot(dx, dy);
    if (mag > 1) { dx /= mag; dy /= mag; }
    if (mag < 0.03) { dx = 0; dy = 0; }
    this.lastDir = [dx, dy];
    this.seq++;
    this.send({ t: 'in', seq: this.seq, x: Math.round(dx * 1000) / 1000, y: Math.round(dy * 1000) / 1000 });
  }

  steer(tx, ty) {
    const z = ZONES[this.zone];
    const me = this.you;
    const dx = tx - me.x, dy = ty - me.y;
    const d = Math.hypot(dx, dy);
    if (d < 5) { this.sendInput(0, 0); return; }
    const base = Math.atan2(dy, dx);
    const angles = [0, 0.45, -0.45, 0.9, -0.9, 1.35, -1.35, 1.9, -1.9, 2.4, -2.4];
    for (const off of angles) {
      const a = base + off;
      const ux = Math.cos(a), uy = Math.sin(a);
      // simulate a step with world collision
      let sx = me.x, sy = me.y;
      for (let s = 0; s < 2; s++) [sx, sy] = collideCircle(this.zone, sx + ux * 20, sy + uy * 20, 16);
      const moved = dst(sx, sy, me.x, me.y);
      if (moved > 23) { this.sendInput(ux, uy); return; }
    }
    this.sendInput(Math.cos(base), Math.sin(base));
  }

  sellableItems() {
    const c = this.char;
    if (!c || !Array.isArray(c.inventory)) return [];
    const cls = c.cls || this.cls;
    const out = [];
    for (const item of c.inventory) {
      if (!item) continue;
      if (item.slot === 'weapon' && item.cls && item.cls !== cls) { out.push(item); continue; }
      const cur = c.equipment ? c.equipment[item.slot] : null;
      if (!cur || itemScore(item, cls) <= itemScore(cur, cls) + 0.5) out.push(item);
    }
    return out;
  }

  thinkTown(now, me) {
    const z = ZONES.town;
    const rem = this.deadline - now;
    if (rem < 2200) { this.sendInput(0, 0); return; }
    const sellable = this.sellableItems();
    const vendor = z.npcs.find(n => n.role === 'vendor');
    const gate = z.gates[0];
    const dv = dst(me.x, me.y, vendor.x, vendor.y);
    const shouldSell = sellable.length >= 5 || (sellable.length >= 2 && rem > 12000 && this.index % 3 === 0);
    if (shouldSell) {
      if (dv > 225) { this.steer(vendor.x, vendor.y); return; }
      // sell one at a time to avoid stale item ids
      const item = sellable[0];
      if (item && !this.sellSent.has(item.id)) {
        this.sellSent.add(item.id);
        this.send({ t: 'sell', itemId: item.id });
        setTimeout(() => this.sellSent.delete(item.id), 1500);
      }
      if (this.char.potions < 2 && this.char.gold >= 18) this.send({ t: 'buy', what: 'potion' });
      // move slightly toward gate while waiting for state
      this.steer(gate.x, gate.y);
      return;
    }
    this.steer(gate.x, gate.y);
  }

  thinkWild(now, me, snap) {
    const z = ZONES[this.zone];
    if (!z) return;
    const retGate = z.gates.find(g => g.to === 'town') || z.gates[0];
    const tripElapsed = now - this.tripStart;
    const remaining = this.deadline - now;
    if (now >= this.returnBy || remaining < 3200) this.forceReturn = true;
    if (!this.forceReturn && this.tripKills >= this.tripGoal) this.forceReturn = true;
    if (!this.forceReturn && this.tripKills > 0 && this.tripLoot >= 2 && tripElapsed > 2500) this.forceReturn = true;
    if (!this.forceReturn && tripElapsed > this.tripMax) this.forceReturn = true;

    // Potion
    if (me.hp < me.mhp * 0.42 && me.pt <= 0 && now > this.useLock && this.char && this.char.potions > 0) {
      this.useLock = now + 900;
      this.send({ t: 'use' });
    }

    if (this.forceReturn) {
      this.steer(retGate.x, retGate.y);
      return;
    }

    // danger avoidance
    let escX = 0, escY = 0, danger = false;
    for (const t of this.teles) {
      if (t.pl) continue;
      if (t.t > t.dur + 0.1) continue;
      if (t.k === 'circle') {
        const d = dst(me.x, me.y, t.x, t.y);
        if (d < t.r + 26) {
          const ux = d > 1 ? (me.x - t.x) / d : 1, uy = d > 1 ? (me.y - t.y) / d : 0;
          escX += ux; escY += uy; danger = true;
        }
      } else if (t.k === 'line') {
        const ex = t.x + Math.cos(t.d) * t.l, ey = t.y + Math.sin(t.d) * t.l;
        const d = distToSegment(me.x, me.y, t.x, t.y, ex, ey);
        if (d < t.w / 2 + 24) {
          // move perpendicular away from the line
          const nx = -Math.sin(t.d), ny = Math.cos(t.d);
          const side = (me.x - t.x) * nx + (me.y - t.y) * ny;
          const s = side >= 0 ? 1 : -1;
          escX += nx * s; escY += ny * s; danger = true;
        }
      } else if (t.k === 'cone') {
        const d = dst(me.x, me.y, t.x, t.y);
        const ex = t.x + Math.cos(t.d) * t.l, ey = t.y + Math.sin(t.d) * t.l;
        if (d < t.l + 30) {
          const side = (me.x - t.x) * -Math.sin(t.d) + (me.y - t.y) * Math.cos(t.d);
          const s = side >= 0 ? 1 : -1;
          escX += -Math.sin(t.d) * s + (me.x - t.x) / Math.max(1, d) * 0.5;
          escY += Math.cos(t.d) * s + (me.y - t.y) / Math.max(1, d) * 0.5;
          danger = true;
        }
      }
    }
    for (const p of this.pools) {
      if (p.o !== 'm') continue;
      const d = dst(me.x, me.y, p.x, p.y);
      if (d < p.r + 18) {
        const ux = d > 1 ? (me.x - p.x) / d : 1, uy = d > 1 ? (me.y - p.y) / d : 0;
        escX += ux * 1.2; escY += uy * 1.2; danger = true;
      }
    }
    if (danger) {
      const m = Math.hypot(escX, escY) || 1;
      const tx = me.x + (escX / m) * 150, ty = me.y + (escY / m) * 150;
      this.steer(tx, ty);
      // still fire instant skills while escaping
      const target = this.pickTarget(me);
      if (target && this.zoneMonsterCount() <= 6) this.castRotation(target, me, true);
      return;
    }

    const target = this.pickTarget(me);
    const loot = this.pickLoot(me);
    const tDist = target ? dst(me.x, me.y, target.x, target.y) : 1e9;

    // Loot handling: pick up nearby drops when not being attacked in melee
    if (loot) {
      const ld = dst(me.x, me.y, loot.x, loot.y);
      const reach = loot.k === 'g' ? 84 : 112;
      if (ld <= reach) {
        if (now > this.pickLock) {
          this.pickLock = now + 260;
          this.send({ t: 'pickup', id: loot.id });
        }
        if (!target || tDist > 190) { this.sendInput(0, 0); return; }
      } else if (!target || tDist > 150 || ld < 80) {
        this.steer(loot.x, loot.y);
        // ranged classes can fire on the move
        if (target && this.cls === 'embercaller') this.castRotation(target, me, false);
        return;
      }
    }

    if (!target) {
      // patrol to nearest camp center
      const camps = z.camps;
      if (camps && camps.length) {
        let best = camps[0], bd = 1e9;
        for (const cp of camps) {
          const d = dst(me.x, me.y, cp.x, cp.y);
          if (d < bd) { bd = d; best = cp; }
        }
        // jitter target so bots spread around the pack
        const a = (this.index * 2.399);
        const tx = best.x + Math.cos(a) * 36, ty = best.y + Math.sin(a) * 36;
        this.steer(tx, ty);
      } else this.steer(z.spawn[0], z.spawn[1]);
      return;
    }

    // Combat movement
    const cls = this.cls;
    let desired = 74;
    if (cls === 'embercaller') desired = 250;
    else if (cls === 'nightblade') desired = 68;
    if (cls === 'embercaller') {
      if (tDist < 165) {
        // kite away
        const a = angleTo(target.x, target.y, me.x, me.y) + 0.25 * Math.sin(now * 0.003 + this.index);
        this.steer(me.x + Math.cos(a) * 160, me.y + Math.sin(a) * 160);
      } else if (tDist > 400) this.steer(target.x, target.y);
      else {
        // strafe slowly
        const a = angleTo(target.x, target.y, me.x, me.y) + (this.index % 2 ? 1 : -1) * 1.45;
        this.steer(me.x + Math.cos(a) * 120, me.y + Math.sin(a) * 120);
      }
    } else {
      if (tDist > desired) this.steer(target.x, target.y);
      else {
        // hold a small orbit in melee range
        const around = Math.atan2(me.y - target.y, me.x - target.x) + (this.index % 2 ? 1 : -1) * 0.1;
        this.steer(target.x + Math.cos(around) * 58, target.y + Math.sin(around) * 58);
      }
    }
    this.castRotation(target, me, false);
  }

  zoneMonsterCount() {
    let n = 0;
    for (const e of this.ents) if (e.k === 'm' && e.hp > 0) n++;
    return n;
  }

  pickTarget(me) {
    let best = null, bd = 1e9;
    for (const e of this.ents) {
      if (e.k !== 'm' || e.hp <= 0) continue;
      if (e.ty === 'blight_bloom') continue;
      const d = dst(me.x, me.y, e.x, e.y);
      // Prefer whoever is already close, avoid chasing boss adds far away
      if (d < bd && d < 780) { bd = d; best = e; }
    }
    return best;
  }

  pickLoot(me) {
    let best = null, bd = 430;
    for (const l of this.lootList) {
      if (!l) continue;
      const d = dst(me.x, me.y, l.x, l.y);
      if (d < bd) { bd = d; best = l; }
    }
    return best;
  }

  unlocked(level, idx) {
    const sk = getClass(this.cls).skills[idx];
    return sk && level >= (sk.unlock || 1);
  }

  cast(idx, target, me, dirx, diry, tx, ty) {
    const skill = getClass(this.cls).skills[idx];
    if (!skill) return false;
    if (!this.unlocked(me.lv, idx)) return false;
    if ((me.cds[idx] || 0) > 0.1) return false;
    if (me.res + 0.5 < (skill.cost || 0)) return false;
    const now = Date.now();
    if (now < this.castLock[idx]) return false;
    this.castLock[idx] = now + Math.min(450, Math.max(120, (skill.cd || 0.4) * 650));
    let dx = dirx, dy = diry;
    if (dx === undefined) {
      dx = target.x - me.x; dy = target.y - me.y;
      const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    }
    const m = { t: 'cast', skill: idx, dx: Math.round(dx * 1000) / 1000, dy: Math.round(dy * 1000) / 1000, tx: tx !== undefined ? tx : target.x, ty: ty !== undefined ? ty : target.y };
    this.send(m);
    return true;
  }

  castRotation(target, me, whileMoving) {
    const cls = this.cls;
    const d = dst(me.x, me.y, target.x, target.y);
    const tx = target.x, ty = target.y;
    if (cls === 'warden') {
      if (d <= 112) {
        this.cast(0, target, me);
        if (d <= 145 && (target.el === 1 || d > 85 || target.hp > target.mhp * 0.5)) this.cast(2, target, me);
        if (me.hp < me.mhp * 0.78 || target.el === 1) this.cast(3, target, me);
        if ((target.el === 1 || target.lv >= 5) && d <= 150) this.cast(1, target, me);
        if (this.zoneMonsterCount() >= 2 || target.el === 1) this.cast(4, target, me);
        if (d <= 300) this.cast(5, target, me, undefined, undefined, tx, ty);
      } else if (d <= 165) {
        this.cast(1, target, me);
        if (d <= 300) this.cast(5, target, me, undefined, undefined, tx, ty);
      }
    } else if (cls === 'embercaller') {
      if (d <= 540) this.cast(0, target, me);
      if (d <= 545) this.cast(1, target, me);
      if (d <= 165) this.cast(2, target, me);
      if (d <= 150 && me.res >= 20 && (me.cds[3] || 0) <= 0.1) {
        // retreat blink, away from target (biased sideways)
        const a = angleTo(target.x, target.y, me.x, me.y) + 0.5;
        this.cast(3, target, me, Math.cos(a), Math.sin(a), me.x + Math.cos(a) * 260, me.y + Math.sin(a) * 260);
      }
      if (d <= 495 && (target.hp > 120 || target.el === 1)) this.cast(4, target, me, undefined, undefined, tx, ty);
      if (d <= 450) this.cast(5, target, me, undefined, undefined, tx, ty);
    } else if (cls === 'nightblade') {
      if (d <= 92) this.cast(0, target, me);
      if (d >= 90 && d <= 465) this.cast(1, target, me);
      if (d <= 265) this.cast(2, target, me);
      if (d >= 140 && d <= 420 && (me.cds[3] || 0) <= 0.12) this.cast(3, target, me, undefined, undefined, tx, ty);
      if (d <= 122) this.cast(4, target, me);
      if (d <= 255) this.cast(5, target, me);
    }
  }
}
