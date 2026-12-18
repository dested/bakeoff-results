// A bot that plays through the same network protocol as a person.
// Used by the ./bots CLI (Node) and by film mode in the browser (companions + autopilot).
import { Grid, decodeTiles } from './grid.js';
import { SKILLS, CLASSES, TALENTS, TALENT_LEVELS } from './data/classes.js';
import { BASES } from './data/items.js';

const ZONE_FOR_LEVEL = (l) => (l < 4 ? 'fields' : l < 8 ? 'mire' : l < 12 ? 'vaults' : 'vaults');

export class BotBrain {
  constructor(send, opts = {}) {
    this.send = send;
    this.opts = opts;
    this.zones = {};
    this.zoneId = null;
    this.grid = null;
    this.ents = new Map();
    this.x = 0; this.y = 0; this.facing = 0;
    this.me = null; this.char = null; this.id = 0;
    this.stats = { joined: 0, kills: 0, loot: 0, deaths: 0, errors: 0 };
    this.state = 'wait';
    this.path = null; this.pathGoal = null; this.pathT = 0;
    this.t = 0; this.mvT = 0; this.seq = 0;
    this.busyUntil = 0; this.cds = {};
    this.killsThisTrip = 0;
    this.tripGoal = opts.tripKills || 18 + Math.floor(Math.random() * 10);
    this.dead = false; this.deadAt = 0;
    this.stuckT = 0; this.lastPos = [0, 0];
    this.exploreIdx = 0; this.exploreDir = 1;
    this.lootIgnore = new Set();
    this.speed = 5;
    this.targetZone = opts.targetZone || null;
    this.log = opts.log || (() => {});
    this.wanted = null; // externally forced goal {zone}
    this.moving = false;
    this.recalling = false;
  }

  // ---------------- network in ----------------
  onMessage(m) {
    switch (m.t) {
      case 'welcome': this.id = m.id; this.stats.joined = 1; this.state = 'town'; break;
      case 'loginErr': this.stats.errors++; this.log('loginErr ' + m.text); break;
      case 'char': this.char = m; this.onChar(); break;
      case 'zone': this.zones[m.id] = { ...m, grid: new Grid(m.w, m.h, decodeTiles(m.tiles, m.w * m.h)) }; break;
      case 'enter': {
        this.zoneId = m.zone; const z = this.zones[m.zone];
        this.grid = z.grid; this.zone = z;
        this.x = m.x; this.y = m.y; this.ents.clear(); this.path = null; this.recalling = false; this.dead = false;
        this.state = z.safe ? 'town' : 'hunt';
        this.exploreIdx = 0; this.exploreDir = 1; this.lootIgnore.clear();
        if (z.path) { let bi = 0, bd = 1e9; z.path.forEach((p, i) => { const d = Math.hypot(p[0] - this.x, p[1] - this.y); if (d < bd) { bd = d; bi = i; } }); this.exploreIdx = bi; }
        this.enteredAt = this.t;
        break;
      }
      case 'pos': this.x = m.x; this.y = m.y; this.path = null; break;
      case 's': this.onSnap(m); break;
      case 'got': this.stats.loot++; break;
      case 'dead': this.dead = true; this.deadAt = this.t; this.stats.deaths++; this.path = null; break;
      case 'revived': this.dead = false; break;
      case 'nope': if (m.why === 'busy') this.busyUntil = this.t + 0.2; if (m.id) this.cds[m.id] = this.t + 0.5; break;
      case 'partyInv': if (this.opts.acceptParty) this.send({ t: 'party', op: 'join', id: m.from }); break;
      case 'recall': if (m.state === 'cancel') this.recalling = false; break;
    }
  }

  onSnap(m) {
    if (m.a) for (const a of m.a) { const e = this.ents.get(a.id) || {}; Object.assign(e, a); this.ents.set(a.id, e); }
    if (m.r) for (const id of m.r) this.ents.delete(id);
    if (m.e) for (const s of m.e) { const e = this.ents.get(s[0]); if (e) { e.x = s[1]; e.y = s[2]; e.hp = s[4]; e.f = s[5]; } }
    if (m.me) { this.me = m.me; this.speed = m.me[4]; }
    if (m.ev) for (const ev of m.ev) {
      if (ev[0] === 'die') { if (ev[2] === this.id) { this.stats.kills++; this.killsThisTrip++; } const e = this.ents.get(ev[1]); if (e) e.dead = 1; }
    }
  }

  onChar() {
    const c = this.char;
    if (!c) return;
    // spend skill points: next unlocked unlearned skill first, else rank up random
    if (c.skillPoints > 0) {
      const sk = CLASSES[c.cls].skills;
      let pick = sk.find(id => !(c.skills[id] > 0) && SKILLS[id].unlock <= c.level);
      if (!pick) { const learned = sk.filter(id => c.skills[id] > 0 && c.skills[id] < 10); pick = learned[Math.floor(Math.random() * learned.length)]; }
      if (pick) this.send({ t: 'learn', id: pick });
    }
    const tier = c.talents.length;
    if (TALENT_LEVELS[tier] !== undefined && c.level >= TALENT_LEVELS[tier]) this.send({ t: 'talent', tier, pick: Math.random() < 0.5 ? 0 : 1 });
    // equip upgrades (simple: better rarity or tier in an empty/worse slot)
    if (this.zone && !this.equipT || this.t - (this.equipT || 0) > 1) {
      for (let i = 0; i < c.inv.length; i++) {
        const it = c.inv[i]; if (!it || (it.req || 1) > c.level) continue;
        const slot = BASES[it.base].slot === 'ring' ? (!c.equip.ring1 ? 'ring1' : 'ring2') : BASES[it.base].slot;
        const cur = c.equip[slot];
        if (!this.suits(it, c.cls)) continue;
        if (!cur || (it.rarity * 2 + (it.tier || 0) * 3 + (it.ilvl || 0) * 0.3) > (cur.rarity * 2 + (cur.tier || 0) * 3 + (cur.ilvl || 0) * 0.3) + 1) {
          if (BASES[it.base].twoHand) continue;
          this.send({ t: 'equip', idx: i, slot }); this.equipT = this.t; break;
        }
      }
    }
  }
  suits(it, cls) {
    const b = BASES[it.base];
    if (b.slot !== 'weapon' && b.slot !== 'offhand') return true;
    if (cls === 'warden') return ['sword', 'axe', 'mace', 'shield'].includes(it.base);
    if (cls === 'stalker') return ['bow', 'crossbow', 'quiver'].includes(it.base);
    return ['wand', 'orb'].includes(it.base);
  }

  // ---------------- decisions ----------------
  hpFrac() { return this.me ? this.me[0] / this.me[2] : 1; }
  mpNow() { return this.me ? this.me[1] : 0; }

  skillReady(id) {
    if (!this.char) return false;
    const sk = SKILLS[id];
    if (!(this.char.skills[id] > 0)) return false;
    if (this.t < (this.cds[id] || 0)) return false;
    if (this.mpNow() < sk.cost) return false;
    return true;
  }
  cast(id, tx, ty) {
    const sk = SKILLS[id];
    this.send({ t: 'sk', id, x: +tx.toFixed(2), y: +ty.toFixed(2) });
    const as = this.char && this.char.stats ? this.char.stats.atkSpeed : 0;
    const ct = sk.cast / (1 + as / 100);
    this.busyUntil = this.t + ct + 0.03;
    this.cds[id] = this.t + sk.cd * (1 - (this.char.stats.cdr || 0) / 100) + 0.05;
    this.facing = Math.atan2(ty - this.y, tx - this.x);
    if (id === 'leap' || id === 'roll' || id === 'blink') {
      const r = sk.range;
      let dx = tx - this.x, dy = ty - this.y; const d = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, r / d);
      [this.x, this.y] = this.grid.castFree(this.x, this.y, this.x + dx * k, this.y + dy * k, 0.42);
    }
    this.path = null;
    this.lastCast = { id, t: this.t, tx, ty, ct };
    if (this.onCast) this.onCast(id, tx, ty, ct);
  }

  goTo(x, y) {
    if (this.pathGoal && Math.hypot(this.pathGoal[0] - x, this.pathGoal[1] - y) < 1 && this.path && this.t < this.pathT) return;
    this.path = this.grid.findPath(this.x, this.y, x, y, 8000) || null;
    this.pathGoal = [x, y]; this.pathT = this.t + 1.0;
  }

  stepMove(dt) {
    this.moving = false;
    if (!this.path || !this.path.length || this.t < this.busyUntil || this.dead) return;
    if (this.me && (this.me[5] & (2 | 64))) return; // stunned/rooted
    let [tx, ty] = this.path[0];
    let dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy);
    if (d < 0.2) { this.path.shift(); if (!this.path.length) return; [tx, ty] = this.path[0]; dx = tx - this.x; dy = ty - this.y; d = Math.hypot(dx, dy); }
    const step = Math.min(d, this.speed * dt);
    const [nx, ny] = this.grid.moveCircle(this.x, this.y, dx / d * step, dy / d * step, 0.4);
    if (Math.abs(nx - this.x) + Math.abs(ny - this.y) > 1e-4) { this.facing = Math.atan2(ny - this.y, nx - this.x); this.moving = true; }
    this.x = nx; this.y = ny;
  }

  monsters() {
    const out = [];
    for (const e of this.ents.values()) if (e.k === 'm' && !e.dead && !(e.f & 1) && !(e.f & 4) && !(e.f & 512) && e.hp > 0) out.push(e);
    return out;
  }

  update(dt) {
    this.t += dt;
    if (!this.grid || !this.char || !this.me) return;
    if (this.dead) {
      if (this.t - this.deadAt > 2.5) { this.send({ t: 'respawn' }); this.deadAt = this.t + 3; }
      return;
    }
    // potions
    if (this.hpFrac() < 0.45 && this.me[8] > 0 && this.t > (this.potT || 0)) { this.send({ t: 'pot', k: 'hp' }); this.potT = this.t + 1.5; }
    if (this.mpNow() < this.me[3] * 0.15 && this.me[9] > 0 && this.t > (this.potMT || 0)) { this.send({ t: 'pot', k: 'mp' }); this.potMT = this.t + 3; }
    if (this.state === 'film_hold') { /* scripted: just follow path */ }
    else if (this.state === 'town') this.thinkTown();
    else this.thinkHunt();
    this.stepMove(dt);
    // stuck detection
    if (this.path && this.path.length) {
      if (Math.hypot(this.x - this.lastPos[0], this.y - this.lastPos[1]) < 0.05) { this.stuckT += dt; if (this.stuckT > 1.5) { this.path = null; this.stuckT = 0; this.exploreIdx += this.exploreDir * 3; } }
      else this.stuckT = 0;
    }
    this.lastPos = [this.x, this.y];
    // send position
    if (this.t - this.mvT > 0.066 && (Math.hypot(this.x - (this.sentX || 0), this.y - (this.sentY || 0)) > 0.01)) {
      this.mvT = this.t;
      this.sentX = this.x; this.sentY = this.y;
      this.send({ t: 'mv', x: +this.x.toFixed(3), y: +this.y.toFixed(3), s: ++this.seq });
    }
  }

  thinkTown() {
    const z = this.zone;
    if (this.t - this.enteredAt < 0.6) return;
    const c = this.char;
    // sell junk if pack is getting full
    const n = c.inv.filter(Boolean).length;
    if (n > 24 && !this.sold) {
      const npc = [...this.ents.values()].find(e => e.k === 'n' && e.role === 'merchant');
      if (npc) {
        if (Math.hypot(npc.x - this.x, npc.y - this.y) > 3) { this.goTo(npc.x, npc.y + 1.5); return; }
        c.inv.forEach((it, i) => { if (it && it.rarity < 3) this.send({ t: 'sell', idx: i }); });
        if (c.potions.hp < 6) this.send({ t: 'buy', what: 'hp', n: 6 });
        this.sold = true;
        return;
      }
    }
    const want = this.targetZone || ZONE_FOR_LEVEL(c.level);
    const wps = c.waypoints || [];
    const useWp = (c.ret && this.opts.useReturn !== false) || (want !== 'fields' && wps.includes(want));
    if (useWp) {
      const wp = z.waypoint;
      if (Math.hypot(wp.x - this.x, wp.y - this.y) > 2.5) { this.goTo(wp.x, wp.y + 1); return; }
      if (this.t > (this.wpT || 0)) { this.wpT = this.t + 2; this.send({ t: 'wp', to: c.ret && this.opts.useReturn !== false ? 'return' : want }); }
      return;
    }
    const gate = z.exits[0];
    if (Math.hypot(gate.x - this.x, gate.y - this.y) > gate.r + 1.5) { this.goTo(gate.x, gate.y - 1); return; }
    if (this.t > (this.exitT || 0)) { this.exitT = this.t + 2; this.send({ t: 'exit' }); }
  }

  thinkHunt() {
    const c = this.char;
    this.sold = false;
    if (this.recalling) return;
    const lowHp = this.hpFrac() < 0.25 && this.me[8] === 0;
    const full = c.inv.filter(Boolean).length >= 36;
    if ((this.killsThisTrip >= this.tripGoal && !this.opts.noRecall) || lowHp || full) {
      this.killsThisTrip = 0; this.tripGoal = 18 + Math.floor(Math.random() * 10);
      this.send({ t: 'recall' }); this.recalling = true; this.path = null;
      this.recallT = this.t;
      return;
    }
    if (this.t < this.busyUntil) return;
    const mons = this.monsters();
    if (this.override) {
      const o = this.override;
      if (Math.hypot(o.x - this.x, o.y - this.y) > 1.2) { this.goTo(o.x, o.y); return; }
      this.path = null;
      const near = mons.filter(m => Math.hypot(m.x - this.x, m.y - this.y) < 12).sort((a, b) => Math.hypot(a.x - this.x, a.y - this.y) - Math.hypot(b.x - this.x, b.y - this.y));
      if (near[0]) this.fight(near[0], mons, true);
      return;
    }
    let best = null, bd = 1e9;
    for (const m of mons) {
      const d = Math.hypot(m.x - this.x, m.y - this.y);
      const w = d - (m.kind === 'hag' || m.kind === 'cocoon' ? 4 : 0) + (m.f & 8192 && !m.boss ? 6 : 0) - (m.boss ? 3 : 0);
      if (w < bd && d < 22) { bd = w; best = m; }
    }
    // loot first if calm
    const nearM = best ? Math.hypot(best.x - this.x, best.y - this.y) : 99;
    if (nearM > 7) {
      let loot = null, ld = 10;
      for (const e of this.ents.values()) if (e.k === 'i' && !this.lootIgnore.has(e.id)) { const d = Math.hypot(e.x - this.x, e.y - this.y); if (d < ld) { ld = d; loot = e; } }
      if (loot) {
        if (ld < 1.4) { this.send({ t: 'pick', id: loot.id }); this.lootIgnore.add(loot.id); }
        else this.goTo(loot.x, loot.y);
        return;
      }
    }
    if (best) { this.fight(best, mons); return; }
    this.explore();
  }

  fight(m, mons, stay = false) {
    const c = this.char;
    if (stay) { const go = this.goTo; this.goTo = () => {}; try { return this.fight(m, mons, false); } finally { this.goTo = go; } }
    const cls = c.cls;
    const d = Math.hypot(m.x - this.x, m.y - this.y);
    const near = mons.filter(o => Math.hypot(o.x - this.x, o.y - this.y) < 4.5).length;
    const nearT = mons.filter(o => Math.hypot(o.x - m.x, o.y - m.y) < 3.5).length;
    const hp = this.hpFrac();
    if (cls === 'warden') {
      if (hp < 0.6 && this.skillReady('warcry') && near > 0) return this.cast('warcry', this.x, this.y);
      if (d > 4 && d < 9 && this.skillReady('leap') && nearT >= 2) return this.cast('leap', m.x, m.y);
      if (d > 2.6) return this.goTo(m.x, m.y);
      if (near >= 3 && this.skillReady('whirl')) return this.cast('whirl', this.x, this.y);
      if (this.skillReady('quake') && nearT >= 2) return this.cast('quake', m.x, m.y);
      if (this.skillReady('bash') && (m.leader || m.kind === 'golem' || m.kind === 'knight' || Math.random() < 0.3)) return this.cast('bash', m.x, m.y);
      return this.cast('strike', m.x, m.y);
    }
    if (cls === 'stalker') {
      if (d < 2.2 && this.skillReady('roll')) { const a = Math.atan2(this.y - m.y, this.x - m.x); return this.cast('roll', this.x + Math.cos(a) * 5, this.y + Math.sin(a) * 5); }
      if (d > 12 || !this.grid.los(this.x, this.y, m.x, m.y)) return this.goTo(m.x, m.y);
      if (nearT >= 3 && this.skillReady('rain')) return this.cast('rain', m.x, m.y);
      if (this.skillReady('trap') && d < 6 && nearT >= 2) return this.cast('trap', m.x, m.y);
      if (this.skillReady('pierce') && (m.kind === 'knight' || nearT >= 2 || m.leader)) return this.cast('pierce', m.x, m.y);
      if (nearT >= 2 && d < 8 && this.skillReady('multi')) return this.cast('multi', m.x, m.y);
      return this.cast('shot', m.x, m.y);
    }
    // lampwright
    if (hp < 0.55 && this.skillReady('mend')) return this.cast('mend', this.x, this.y);
    if (d < 2.5 && this.skillReady('flare')) return this.cast('flare', this.x, this.y);
    if (d < 2 && this.skillReady('blink')) { const a = Math.atan2(this.y - m.y, this.x - m.x); return this.cast('blink', this.x + Math.cos(a) * 7, this.y + Math.sin(a) * 7); }
    if (d > 12 || !this.grid.los(this.x, this.y, m.x, m.y)) return this.goTo(m.x, m.y);
    if (this.skillReady('sentinel') && nearT >= 2) return this.cast('sentinel', (this.x + m.x) / 2, (this.y + m.y) / 2);
    if (this.skillReady('pillar') && (nearT >= 2 || m.leader || m.boss)) return this.cast('pillar', m.x, m.y);
    if (this.mpNow() >= 4) return this.cast('ember', m.x, m.y);
    if (d > 3) return; // wait for mana
    return this.cast('ember', m.x, m.y);
  }

  explore() {
    const z = this.zone;
    const pts = z.path;
    if (z.arena) { this.goTo(z.arena.x, z.arena.y + 4); return; }
    if (!pts || !pts.length) return;
    if (this.exploreIdx >= pts.length - 1) { this.exploreDir = -1; }
    if (this.exploreIdx <= 0) this.exploreDir = 1;
    this.exploreIdx = Math.max(0, Math.min(pts.length - 1, this.exploreIdx));
    const p = pts[this.exploreIdx];
    if (Math.hypot(p[0] - this.x, p[1] - this.y) < 3) { this.exploreIdx += this.exploreDir; return; }
    this.goTo(p[0], p[1]);
  }
}
