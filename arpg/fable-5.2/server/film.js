// Film realms: private throw-away copies of the world used by /?film=1. A director stages scenes for the camera.
import { CLASSES, SKILLS, SLOTS, INV_SIZE } from '../shared/defs.js';
import { genItem, makeUnique } from './items.js';
import { spawnMonster, spawnBoss, startEclipse } from './monsters.js';

export function filmCharData(name, cls, role) {
  const skills = {}; for (const id of CLASSES[cls].skills) skills[id] = 4;
  const equip = {};
  for (const slot of SLOTS) equip[slot] = genItem(13, slot === 'weapon' || slot === 'chest' || slot === 'helm' ? 2 : 1, { slot, cls });
  for (const slot of ['weapon', 'offhand']) { if (equip[slot].cls && equip[slot].cls !== cls) { let it, n = 0; do { it = genItem(13, 2, { slot, cls }); } while (it.cls !== cls && ++n < 60); if (it.cls === cls) equip[slot] = it; else delete equip[slot]; } }
  if (cls !== 'warden' && equip.offhand && equip.offhand.cls !== cls) delete equip.offhand;
  const inv = new Array(INV_SIZE).fill(null);
  if (role === 'hero') { for (let i = 0; i < 9; i++) inv[i] = genItem(11 + (i % 3), i % 4 === 0 ? 2 : i % 2, { cls }); }
  const prim = CLASSES[cls].primary;
  return { name, cls, level: 14, xp: 0, gold: 1840, flasks: 8, alloc: { str: 0, dex: 0, vit: 18, wil: 0, [prim]: 21 }, attrPts: 0, skillPts: 0,
    skills, talents: [0, 0, 0], wps: ['town', 'bridge', 'abbey', 'altar'], quest: { i: 6, n: 0 }, inv, equip, created: Date.now(), kills: 0, deaths: 0 };
}

export class Director {
  constructor(realm) { this.R = realm; this.scene = 0; this.t0 = 0; this.beat = 0; }
  heroOf() { for (const p of this.R.players.values()) if (p.filmRole === 'hero') return p; return null; }
  moveParty(x, y, spread = 2.2) {
    let i = 0; const n = this.R.players.size;
    for (const p of this.R.players.values()) {
      if (p.dead) p.revived(1);
      p.hp = p.stats.hp; p.mp = p.stats.mp;
      const a = (i++ / Math.max(1, n)) * 6.28;
      if (p.filmRole === 'hero') p.teleportTo(x, y); else p.teleportTo(x + Math.cos(a) * spread, y + Math.sin(a) * spread + 1.5);
    }
  }
  clearMonsters() { for (const m of this.R.monsters.values()) if (!m.dead) { m.dead = true; m.removeAt = 0; m.ver++; } this.R.loot.clear(); }
  pack(type, n, x, y, lvl, elite) {
    const R = this.R, out = [];
    const camp = { c: { x, y }, mobs: [], respawnAt: -1 };
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = i ? 1 + Math.random() * 3 : 0; out.push(spawnMonster(R, type, lvl, x + Math.cos(a) * r, y + Math.sin(a) * r, elite ? (i === 0 ? 2 : 1) : 0, camp)); }
    return out;
  }
  stage(n) {
    const R = this.R, w = R.world;
    if (!Number.isInteger(n) || n < 0 || n > 4) return;
    this.scene = n; this.t0 = R.time; this.beat = 0;
    if (n === 0) return R.sendAll(['film', n]);
    this.clearMonsters();
    // packs are staged in a ring around the party so the fight converges on the camera
    const at = (cx, cy, deg, r) => [cx + Math.sin(deg * Math.PI / 180) * r, cy - Math.cos(deg * Math.PI / 180) * r]; // 0 = north
    if (n === 1) {
      const o = w.pois.outside, cx = o.x, cy = o.y - 8; this.moveParty(cx, cy);
      this.pack('husk', 7, ...at(cx, cy, -15, 12), 9); this.pack('hound', 4, ...at(cx, cy, 55, 12), 9); this.pack('ashwing', 5, ...at(cx, cy, -70, 11), 9);
      this.pack('bloat', 3, ...at(cx, cy, 15, 16), 9); this.pack('husk', 5, ...at(cx, cy, 105, 11), 9, true); this.pack('husk', 6, ...at(cx, cy, -115, 11), 9);
      this.pack('hound', 3, ...at(cx, cy, 165, 9), 9);
    } else if (n === 2) {
      const cy = 240, cx = Math.round(w.roadX(cy)) + 0.5; this.moveParty(cx, cy);
      this.pack('brute', 1, ...at(cx, cy, 0, 10), 10, true); this.pack('thorn', 5, ...at(cx, cy, 50, 12), 10); this.pack('rootling', 10, ...at(cx, cy, -60, 10), 10);
      this.pack('witch', 2, ...at(cx, cy, -20, 15), 10); this.pack('hound', 4, ...at(cx, cy, 120, 10), 10); this.pack('brute', 2, ...at(cx, cy, -125, 11), 10);
      this.pack('rootling', 8, ...at(cx, cy, 180, 10), 10);
    } else if (n === 3) {
      const b = w.pois.waypoints[2]; this.moveParty(b.x, b.y - 3);
      this.pack('knight', 5, b.x - 1, b.y - 14, 11, true); this.pack('wraith', 4, b.x + 7, b.y - 12, 11); this.pack('chanter', 1, b.x - 6, b.y - 17, 11); this.pack('eye', 2, b.x + 5, b.y - 19, 11); this.pack('husk', 6, b.x - 8, b.y - 9, 11);
    } else if (n === 4) {
      const a = w.pois.arena; this.moveParty(a.x, a.y + 9.5, 2.6);
      const boss = spawnBoss(R); boss.mhp = boss.hp = Math.round(boss.mhp * 0.55);
      boss.awake = true; R.awake.push(boss);
    }
    R.sendAll(['film', n]);
  }
  tick() {
    const R = this.R, dt = R.time - this.t0;
    if (this.scene === 4 && R.boss && !R.boss.dead && R.boss.phase > 0) {
      const b = R.boss;
      if (this.beat === 0 && dt > 6.5) { this.beat = 1; b.hp = Math.min(b.hp, b.mhp * 0.6); b.phase = 2; R.emitAll(['boss', 'phase', 2]); startEclipse(R, b, 5); }
      else if (this.beat === 1 && dt > 12.5) { this.beat = 2; b.hp = Math.min(b.hp, b.mhp * 0.3); b.phase = 3; b.enraged = true; b.ver++; R.emitAll(['boss', 'phase', 3]); }
      else if (this.beat === 2 && dt > 17.5) { this.beat = 3; b.hp = Math.min(b.hp, b.mhp * 0.04); b.ver++; }
      else if (this.beat === 3 && dt > 20) { this.beat = 4; R.killMonster(b, this.heroOf()); }
    }
  }
}
