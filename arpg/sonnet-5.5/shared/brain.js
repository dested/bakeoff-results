// An autonomous player brain. It consumes the same server messages a human client does and emits the same
// protocol messages. Used by the load-test bots (./bots) and by the browser film mode.
import { getMap, inTown, SPAWN, GATE, LAIR } from './map.js';
import { findPath } from './physics.js';
import { SKILLS, CLASSES, TALENTS, TALENT_LEVELS, skillParams } from './game/classes.js';
import { BASES } from './game/items.js';
import { unspentPoints, effRank, computeStats } from './stats.js';
const SQ2 = Math.SQRT1_2;

const TRAIL = [[158, 428], [128, 402], [168, 372], [206, 346], [214, 318], [196, 292], [188, 270], [150, 258], [186, 232], [128, 214], [112, 186], [118, 162], [150, 142], [196, 118], [140, 96], [160, 70]];
const NPC = { smith: [133, 486], alch: [184, 486], gamb: [178, 497], stash: [146, 505] };

export class Brain {
  constructor(opts = {}) {
    this.map = getMap();
    this.opts = { huntSecs: 70, mode: 'farm', ...opts };
    this.seq = 1;
    this.me = { x: SPAWN.x, y: SPAWN.y, hp: 100, maxHp: 100, res: 0, maxRes: 100, spd: 6.4, fl: 0 };
    this.ents = new Map();
    this.drops = new Map();
    this.ch = null; this.id = 0;
    this.state = 'town'; this.stateT = 0;
    this.path = null; this.pathGoal = null; this.pathT = -9; this.lastPos = null; this.stuckT = 0;
    this.cd = {}; this.msgs = [];
    this.stats = { kills: 0, loot: 0, deaths: 0, items: 0 };
    this.huntUntil = 0; this.target = null; this.depth = 0; this.townTasks = null; this.lastAct = 0;
    this.deadAt = 0; this.joinedAt = 0; this.lastPot = 0; this.waveT = 0; this.cycle = 0;
    this.rngv = opts.seed || (Math.random() * 1e9) | 0;
    this.tele = []; this.bz = [1, 1, 1, 1]; this.phase = 1; this.unlightUntil = 0; this.leaderId = opts.leaderId || 0;
  }
  rnd() { this.rngv = (this.rngv * 1664525 + 1013904223) >>> 0; return this.rngv / 4294967296; }
  send(m) { this.msgs.push(m); }

  // ---------------------------------------------------------------- inbound
  onMessage(m) {
    switch (m.k) {
      case 'welcome': this.id = m.id; this.ch = m.ch; this.me.x = m.x; this.me.y = m.y; this.me.hp = m.hp; this.joinedAt = this.now || 0; this.townTasks = null; break;
      case 's': {
        const me = m.me; this.me.x = me[0]; this.me.y = me[1]; this.me.hp = me[2]; this.me.maxHp = me[3]; this.me.res = me[4]; this.me.maxRes = me[5]; this.me.spd = me[6]; this.me.fl = me[7];
        if (m.add) for (const e of m.add) this.ents.set(e.id, { ...e, tx: e.x, ty: e.y });
        if (m.u) for (const u of m.u) { const e = this.ents.get(u[0]); if (e) { e.x = u[1]; e.y = u[2]; e.f = u[3]; e.hp = u[4]; e.st = u[5]; } }
        if (m.rm) for (const id of m.rm) this.ents.delete(id);
        if (m.ev) for (const ev of m.ev) this.onEvent(ev);
        break;
      }
      case 'ch': this.ch = { ...this.ch, ...m }; delete this.ch.k; if (m.inv || m.level) this.townTasks = this.townTasks && inTown(this.me.x, this.me.y) ? null : this.townTasks; this.invDirty = true; break;
      case 'dr': this.drops.set(m.id, { id: m.id, x: m.x, y: m.y, it: m.it, g: m.g, p: m.p }); break;
      case 'dg': this.drops.delete(m.id); break;
      case 'pk': this.drops.delete(m.id); if (m.r !== undefined) { this.stats.loot++; } break;
      case 'kill': this.stats.kills++; break;
      case 'dead': this.stats.deaths++; this.state = 'dead'; this.deadAt = this.now || 0; this.path = null; break;
    }
  }

  onEvent(ev) {
    const t = this.now || 0, k = ev[0];
    if (k === 'cd') this.cd[ev[1]] = t + ev[2];
    else if (k === 'tel') this.tele.push({ k: 'c', x: ev[1], y: ev[2], r: ev[3], until: t + ev[4] + 0.25 });
    else if (k === 'ma') {
      const type = ev[4], mx = ev[1], my = ev[2], dur = ev[6], tx = ev[7], ty = ev[8]; let shape = null; try { shape = JSON.parse(ev[9]); } catch {}
      const me = this.ents.get(ev[3]); const f = me ? me.f : Math.atan2(ty - my, tx - mx);
      if (type === 'cone' && shape) this.tele.push({ k: 'cone', x: mx, y: my, f, arc: shape[0] * Math.PI / 180, range: shape[1] + (me ? me.sc * 1.2 : 1), until: t + dur + 0.3 });
      else if (type === 'melee' && shape) this.tele.push({ k: 'cone', x: mx, y: my, f, arc: shape[0] * Math.PI / 180, range: shape[1] + 1, until: t + dur + 0.2 });
      else if (type === 'nova' && shape) this.tele.push({ k: 'c', x: mx, y: my, r: shape[0], until: t + dur + 0.3 });
      else if ((type === 'lob') && shape) this.tele.push({ k: 'c', x: tx, y: ty, r: shape[0], until: t + dur + 0.4 });
      else if (type === 'explode' && shape) this.tele.push({ k: 'c', x: mx, y: my, r: shape[0], until: t + dur + 0.3 });
      else if (type === 'charge' && shape) this.tele.push({ k: 'line', x: mx, y: my, f: Math.atan2(ty - my, tx - mx), len: shape[1], w: shape[0], until: t + dur + 0.6 });
    }
    else if (k === 'bz') { try { this.bz = JSON.parse(ev[3]); } catch {} }
    else if (k === 'bossph') this.phase = ev[3];
    else if (k === 'unl') this.unlightUntil = t + ev[4] + 0.2;
  }
  // direction away from active telegraphs (or null)
  dodge() {
    const t = this.now, me = this.me; let fx = 0, fy = 0, any = false;
    this.tele = this.tele.filter((e) => e.until > t);
    for (const e of this.tele) {
      if (e.k === 'c') { const dx = me.x - e.x, dy = me.y - e.y, d = Math.hypot(dx, dy); if (d < e.r + 0.9) { const w = (e.r + 0.9 - d) + 0.5; if (d < 0.05) { fx += w; } else { fx += dx / d * w; fy += dy / d * w; } any = true; } }
      else if (e.k === 'cone') {
        const dx = me.x - e.x, dy = me.y - e.y, d = Math.hypot(dx, dy); if (d > e.range + 1.0) continue;
        let da = Math.atan2(dy, dx) - e.f; while (da > Math.PI) da -= 6.283; while (da < -Math.PI) da += 6.283;
        if (Math.abs(da) < e.arc / 2 + 0.25) { const side = da >= 0 ? 1 : -1; const a = e.f + side * (Math.PI / 2); fx += Math.cos(a) * 2; fy += Math.sin(a) * 2; any = true; }
      } else if (e.k === 'line') {
        const ux = Math.cos(e.f), uy = Math.sin(e.f); const rx = me.x - e.x, ry = me.y - e.y; const along = rx * ux + ry * uy, perp = -rx * uy + ry * ux;
        if (along > -1 && along < e.len + 1 && Math.abs(perp) < e.w / 2 + 1.0) { const sgn = perp >= 0 ? 1 : -1; fx += -uy * sgn * 2; fy += ux * sgn * 2; any = true; }
      }
    }
    if (!any) return null; const l = Math.hypot(fx, fy) || 1; return { dx: fx / l, dy: fy / l };
  }
  bossBrain() { // kindle braziers / shelter from the Unlight
    const bz = getMap().braziers; const t = this.now, me = this.me;
    if (t < this.unlightUntil) {
      let best = null, bd = 1e9; bz.forEach((b, i) => { if (!this.bz[i]) return; const d = Math.hypot(b.x - me.x, b.y - me.y); if (d < bd) { bd = d; best = b; } });
      if (best) return bd < 3 ? { dx: 0, dy: 0, hold: true } : this.goto(best.x, best.y, 2.5);
    }
    if (this.phase >= 2) {
      let best = null, bd = 1e9;
      bz.forEach((b, i) => { if (this.bz[i]) return; const d = Math.hypot(b.x - me.x, b.y - me.y); const mine = this.opts.kindler || (this.id + i) % 4 === 0; if (mine && d < bd) { bd = d; best = b; } });
      if (best && me.hp > me.maxHp * 0.3) return bd < 2.2 ? { dx: 0, dy: 0, hold: true } : this.goto(best.x, best.y, 1.8);
    }
    return null;
  }

  // ---------------------------------------------------------------- helpers
  goto(x, y, near = 0.8) {
    const dx = x - this.me.x, dy = y - this.me.y, d = Math.hypot(dx, dy);
    if (d < near) return { arrived: true, dx: 0, dy: 0 };
    const t = this.now;
    // direct if close & clear
    if (!this.path || !this.pathGoal || Math.hypot(this.pathGoal[0] - x, this.pathGoal[1] - y) > 2.5 || t - this.pathT > (d > 40 ? 6 : 1.6) || this.stuckT > 0.8) {
      this.path = findPath(this.map, this.map.solid, this.me.x, this.me.y, x, y, 0.42, 60000);
      this.pathGoal = [x, y]; this.pathT = t; this.stuckT = 0;
    }
    if (!this.path || !this.path.length) return { arrived: false, dx: dx / d, dy: dy / d, nopath: true };
    while (this.path.length > 1 && Math.hypot(this.path[0][0] - this.me.x, this.path[0][1] - this.me.y) < 0.9) this.path.shift();
    const wp = this.path[0], wx = wp[0] - this.me.x, wy = wp[1] - this.me.y, wd = Math.hypot(wx, wy) || 1;
    return { arrived: false, dx: wx / wd, dy: wy / wd };
  }
  monsters() {
    const out = [];
    for (const e of this.ents.values()) if (e.k === 'm' && e.hp > 0 && e.st !== 7 && e.st !== 10 && e.st !== 8) out.push(e);
    return out;
  }
  nearestMonster(maxD = 30) {
    let best = null, bd = maxD;
    for (const e of this.ents.values()) {
      if (e.k !== 'm' || e.hp <= 0 || e.st === 7 || e.st === 10) continue;
      const d = Math.hypot(e.x - this.me.x, e.y - this.me.y);
      // prefer supporters/leaders slightly
      const score = d - (e.ld ? 2 : 0) - (e.d === 'wick_witch' || e.d === 'dusk_moth' || e.d === 'lampless_priest' ? 3 : 0);
      if (score < bd) { bd = score; best = e; }
    }
    return best;
  }
  canCast(id) { return (this.cd[id] || 0) <= this.now + 0.05 && (this.ch.ranks[id] > 0); }
  cast(id, x, y, tid) {
    if (!this.canCast(id)) return false;
    const P = skillParams(id, this.ch.ranks[id], null, null);
    if (P && P.cost > this.me.res) return false;
    this.send({ k: 'c', s: id, x, y, t: tid || 0 });
    this.cd[id] = this.now + Math.max(0.3, (P?.cd || 0.5) * 0.9);
    return true;
  }

  // ---------------------------------------------------------------- progression chores
  chores() {
    const ch = this.ch; if (!ch) return;
    // skills
    const pts = unspentPoints(ch);
    if (pts > 0) {
      const C = CLASSES[ch.cls];
      let pick = null, low = 9;
      for (const id of C.skills) { const d = SKILLS[id]; if (d.unlock > ch.level) continue; const r = ch.ranks[id] || 0; if (r >= 5) continue; const score = r === 0 ? -1 : r; if (score < low) { low = score; pick = id; } }
      if (pick) this.send({ k: 'sk', id: pick });
    }
    for (const id in ch.ranks) { const def = SKILLS[id]; if (def && ch.ranks[id] >= 3 && !ch.mods[id]) this.send({ k: 'mod', id, mod: def.mods[(this.rngv >> 3) & 1].id }); }
    const tiers = TALENTS[ch.cls];
    for (let i = 0; i < tiers.length; i++) { if (ch.level >= TALENT_LEVELS[i] && !tiers[i].some((t) => ch.talents.includes(t.id))) this.send({ k: 'tal', id: tiers[i][(this.rngv >> 5) & 1].id }); }
    // equipment upgrades
    if (this.invDirty) {
      this.invDirty = false;
      const sc = (it) => it ? ((it.dm ? (it.dm[0] + it.dm[1]) / 2 : it.ar || 0) + it.a.length * 4 + it.r * 6 + it.l * 0.3) : -1;
      const eq = ch.eq || {};
      for (let i = 0; i < ch.inv.length; i++) {
        const it = ch.inv[i]; if (!it) continue;
        const B = BASES[it.b]; if (!B) continue;
        if (B.cls && B.cls !== ch.cls) continue;
        if (it.rq > ch.level) continue;
        const slots = B.slot === 'ring' ? ['ring1', 'ring2'] : [B.slot];
        let worst = slots[0], ws = 1e9;
        for (const s of slots) { const v = sc(eq[s]); if (v < ws) { ws = v; worst = s; } }
        if (sc(it) > ws + 0.5) { this.send({ k: 'eq', i, slot: worst }); this.invDirty = true; break; }
      }
    }
  }
  sellAll() {
    const ch = this.ch; const eq = ch.eq || {};
    for (let i = 0; i < ch.inv.length; i++) { const it = ch.inv[i]; if (it) this.send({ k: 'shop', op: 'sell', i }); }
  }
  potions() {
    const t = this.now; if (t - this.lastPot < 2.6) return;
    const me = this.me, ch = this.ch;
    if (me.hp < me.maxHp * 0.45 && ch.pots?.hp > 0) { this.send({ k: 'use', w: 'hp' }); this.lastPot = t; }
    else if (ch.cls === 'emberist' && me.res < me.maxRes * 0.15 && ch.pots?.mp > 0) { this.send({ k: 'use', w: 'mp' }); this.lastPot = t; }
  }

  // ---------------------------------------------------------------- main step: returns {dx,dy}
  tick(now) {
    this.now = now;
    const ch = this.ch, me = this.me;
    if (!ch) return { dx: 0, dy: 0 };
    if (!this.huntUntil) this.huntUntil = now + this.opts.huntSecs;
    // stuck detection
    if (this.lastPos && Math.hypot(this.lastPos[0] - me.x, this.lastPos[1] - me.y) < 0.02 && this.wantMove) this.stuckT += 0.05; else this.stuckT = 0;
    this.lastPos = [me.x, me.y]; this.wantMove = false;
    if (this.opts.escort && !((me.fl & 1) || me.hp <= 0)) { this.potions(); const dg = this.dodge(); if (dg) { this.wantMove = true; return dg; } if (this.opts.boss && me.y < 60) { const bb = this.bossBrain(); if (bb) { this.keepFight(); return bb; } } return this.tickEscort(); }
    const dead = (me.fl & 1) || me.hp <= 0;
    if (dead) {
      if (this.state !== 'dead') { this.state = 'dead'; this.deadAt = now; }
      if (now - this.deadAt > 2.6 && now - (this.lastRespawn || -9) > 1.5) { this.send({ k: 'respawn' }); this.lastRespawn = now; }
      return { dx: 0, dy: 0 };
    }
    if (this.state === 'dead') { this.state = 'town'; this.townTasks = null; this.path = null; }
    this.potions();
    let mv = { dx: 0, dy: 0 };
    const town = inTown(me.x, me.y);
    if (!town && this.state !== 'return') {
      const dg = this.dodge(); if (dg) { this.wantMove = true; return dg; }
      if (this.opts.boss && me.y < 60) { const bb = this.bossBrain(); if (bb) { this.keepFight(); this.wantMove = !!(bb.dx || bb.dy); return bb; } }
    }
    switch (this.state) {
      case 'town': mv = this.doTown(); break;
      case 'out': mv = this.doOut(); break;
      case 'fight': mv = this.doFight(); break;
      case 'loot': mv = this.doLoot(); break;
      case 'return': mv = this.doReturn(); break;
      default: this.state = 'town';
    }
    // always: when in trouble go home
    if (this.state !== 'town' && this.state !== 'return' && !town && me.hp < me.maxHp * 0.3 && !(ch.pots?.hp > 0)) { this.state = 'return'; this.path = null; }
    if (mv.dx || mv.dy) this.wantMove = true;
    return mv;
  }
  tickEscort() {
    const me = this.me; const L = this.ents.get(this.leaderId);
    const m = this.nearestMonster(this.opts.aggro || 26);
    if (m) { this.state = 'fight'; this.target = m.id; this.huntUntil = 1e9; return this.doFight(); }
    if (L && Math.hypot(L.x - me.x, L.y - me.y) > 6.5) return this.goto(L.x + ((this.id % 5) - 2) * 2.6, L.y + ((this.id % 3) - 1) * 2.4 + 1.5, 1.6);
    return { dx: 0, dy: 0 };
  }
  keepFight() { // keep attacking while doing a boss chore
    const m = this.nearestMonster(14); if (!m) return;
    const me = this.me, cls = this.ch.cls; const c = (id) => this.cast(id, m.x, m.y, m.id);
    if (cls === 'warden') { if (Math.hypot(m.x - me.x, m.y - me.y) < 3.2) c('cleave'); } else if (cls === 'stalker') c('shot'); else c('firebolt');
  }
  doTown() {
    const me = this.me, ch = this.ch;
    if (!inTown(me.x, me.y)) { this.state = 'return'; return { dx: 0, dy: 0 }; }
    if (!this.townTasks) { this.townTasks = ['chores', 'sell', 'pots', 'go']; this.invDirty = true; }
    const task = this.townTasks[0];
    if (task === 'chores') { this.chores(); if (this.now - (this.taskT || 0) > 0.4) { this.taskT = this.now; this.townTasks.shift(); this.taskT = this.now; } return { dx: 0, dy: 0 }; }
    if (task === 'sell') {
      const items = ch.inv.filter(Boolean).length;
      if (items < 3) { this.townTasks.shift(); return { dx: 0, dy: 0 }; }
      const [nx, ny] = NPC.smith; const g = this.goto(nx + 2, ny, 3.2);
      if (g.arrived) { this.chores(); this.sellAll(); this.townTasks.shift(); this.invDirty = true; return { dx: 0, dy: 0 }; }
      return g;
    }
    if (task === 'pots') {
      const need = Math.max(0, 6 - (ch.pots?.hp || 0));
      if (need <= 0 || ch.gold < 25) { this.townTasks.shift(); return { dx: 0, dy: 0 }; }
      const [nx, ny] = NPC.alch; const g = this.goto(nx - 2, ny, 3.2);
      if (g.arrived) { this.send({ k: 'shop', op: 'pot', t: 'hp', n: Math.min(need, 8) }); if (ch.cls === 'emberist') this.send({ k: 'shop', op: 'pot', t: 'mp', n: 3 }); this.townTasks.shift(); return { dx: 0, dy: 0 }; }
      return g;
    }
    // go
    this.state = 'out'; this.stateT = this.now; this.cycle++;
    this.huntUntil = this.now + this.opts.huntSecs;
    this.path = null;
    return { dx: 0, dy: 0 };
  }
  trailTarget() {
    if (this.opts.target) return this.opts.target;
    const lvl = this.ch.level;
    const idx = Math.min(TRAIL.length - 1, lvl < 3 ? 0 : lvl < 5 ? 1 : lvl < 7 ? 2 : lvl < 9 ? 3 : lvl < 11 ? 5 : lvl < 13 ? 7 : lvl < 15 ? 9 : lvl < 17 ? 11 : lvl < 19 ? 13 : 15);
    return TRAIL[Math.max(0, Math.min(idx, this.opts.maxDepth ?? 99))];
  }
  doOut() {
    const me = this.me;
    if (this.now > this.huntUntil) { this.state = 'return'; this.path = null; return { dx: 0, dy: 0 }; }
    const m = this.nearestMonster(this.opts.aggro || 22);
    if (m && !inTown(me.x, me.y)) { this.state = 'fight'; this.target = m.id; return { dx: 0, dy: 0 }; }
    if (this.drops.size && !inTown(me.x, me.y)) { this.state = 'loot'; return { dx: 0, dy: 0 }; }
    const [tx, ty] = this.trailTarget();
    const jx = ((this.id * 7) % 11) - 5, jy = ((this.id * 13) % 9) - 4;
    const g = this.goto(tx + jx * 0.6, ty + jy * 0.4, 2.5);
    if (g.arrived) { // wander along the trail near the hunting spot
      const a = this.now * 0.2 + this.id; return this.goto(tx + Math.cos(a) * 14, ty + Math.sin(a) * 7, 1.5);
    }
    return g;
  }
  doFight() {
    const me = this.me, ch = this.ch;
    let m = this.ents.get(this.target);
    if (!m || m.hp <= 0 || m.st === 7 || m.st === 10 || Math.hypot(m.x - me.x, m.y - me.y) > 45) { m = this.nearestMonster(24); if (!m) { this.state = this.drops.size ? 'loot' : (this.now > this.huntUntil ? 'return' : 'out'); this.path = null; return { dx: 0, dy: 0 }; } this.target = m.id; }
    if (this.now > this.huntUntil + 25) { this.state = 'return'; this.path = null; return { dx: 0, dy: 0 }; }
    const d = Math.hypot(m.x - me.x, m.y - me.y);
    const near = this.monsters().filter((e) => Math.hypot(e.x - me.x, e.y - me.y) < 7);
    const ux = (m.x - me.x) / (d || 1), uy = (m.y - me.y) / (d || 1);
    const cls = ch.cls;
    let mv = { dx: 0, dy: 0 };
    if (cls === 'warden') {
      if (d > 2.4) mv = this.goto(m.x, m.y, 2.2);
      const c = (id, x = m.x, y = m.y) => this.cast(id, x, y, m.id);
      if (near.length >= 3 && me.res >= 38 && d < 3.5 && c('whirl')) { }
      else if (d > 5 && d < 10.5 && me.res >= 25 && c('leap')) { }
      else if (near.length >= 2 && (me.hp < me.maxHp * 0.7) && c('aegis', me.x, me.y)) { }
      else if (near.length >= 3 && c('rally', me.x, me.y)) { }
      else if (d < 2.8 && me.res >= 22 && c('bash')) { }
      else if (d < 3.0) c('cleave');
    } else if (cls === 'stalker') {
      if (d < 5.5 && near.length) mv = this.kite(m, 8.5);
      else if (d > 12) mv = this.goto(m.x, m.y, 10);
      const c = (id, x = m.x, y = m.y) => this.cast(id, x, y, m.id);
      if (d < 3 && me.hp < me.maxHp * 0.6 && c('roll', me.x - ux * 6, me.y - uy * 6)) { }
      else if (near.length >= 3 && d > 5 && c('rain')) { }
      else if (d < 7 && c('snare')) { }
      else if (m.ld && c('mark')) { }
      else if (near.length >= 2 && d < 10 && c('volley')) { }
      else c('shot');
    } else {
      if (d < 5 && near.length) mv = this.kite(m, 9);
      else if (d > 13) mv = this.goto(m.x, m.y, 11);
      const c = (id, x = m.x, y = m.y) => this.cast(id, x, y, m.id);
      if (me.hp < me.maxHp * 0.6 && c('ward', me.x, me.y)) { }
      else if (d < 2.5 && c('blink', me.x - ux * 9, me.y - uy * 9)) { }
      else if (near.length >= 2 && d < 5.5 && c('frost_nova', me.x, me.y)) { }
      else if (near.length >= 3 && d > 4 && c('meteor')) { }
      else if (near.length >= 2 && c('chain')) { }
      else c('firebolt');
    }
    return mv;
  }
  kite(m, want) {
    const me = this.me; const dx = me.x - m.x, dy = me.y - m.y, d = Math.hypot(dx, dy) || 1;
    // try the away direction; pick a clear cell
    for (const ang of [0, 0.7, -0.7, 1.4, -1.4]) {
      const a = Math.atan2(dy, dx) + ang; const tx = me.x + Math.cos(a) * 4, ty = me.y + Math.sin(a) * 4;
      const ci = Math.floor(ty) * this.map.W + Math.floor(tx);
      if (!this.map.solid[ci]) return { dx: Math.cos(a), dy: Math.sin(a) };
    }
    return { dx: 0, dy: 0 };
  }
  doLoot() {
    const me = this.me;
    if (this.now > this.huntUntil + 15) { this.state = 'return'; return { dx: 0, dy: 0 }; }
    const mon = this.nearestMonster(5.5);
    if (mon) { this.state = 'fight'; this.target = mon.id; return { dx: 0, dy: 0 }; }
    let best = null, bd = 28;
    for (const d of this.drops.values()) { const dd = Math.hypot(d.x - me.x, d.y - me.y); if (dd < bd) { bd = dd; best = d; } }
    if (!best) { this.state = this.now > this.huntUntil ? 'return' : 'out'; this.path = null; return { dx: 0, dy: 0 }; }
    if (this.lootId !== best.id) { this.lootId = best.id; this.lootT = this.now; }
    else if (this.now - this.lootT > 7) { this.drops.delete(best.id); this.lootId = 0; return { dx: 0, dy: 0 }; }
    if (bd < 3.0) { this.send({ k: 'pk', id: best.id }); if (!best.tries) best.tries = 0; best.tries++; if (best.tries > 4) this.drops.delete(best.id); return { dx: 0, dy: 0 }; }
    return this.goto(best.x, best.y, 1.2);
  }
  doReturn() {
    const me = this.me;
    if (inTown(me.x, me.y) && me.y > 458) { this.state = 'town'; this.townTasks = null; this.path = null; return { dx: 0, dy: 0 }; }
    // use a nearby monster fight if blocked? just run home
    const g = this.goto(SPAWN.x + (this.id % 7) - 3, SPAWN.y + 6, 2);
    // quick-fix: if monsters hit us hard and we have a cast ready, defend
    return g;
  }
}
