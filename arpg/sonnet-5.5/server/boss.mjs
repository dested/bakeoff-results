// Orvane, the Unlit King — a three-phase boss that remembers wipes, snuffs the braziers and demands teamwork.
import { MONSTERS, monsterDmg } from '../shared/game/monsters.js';
import { LAIR } from '../shared/map.js';
import { circleBlocked } from '../shared/physics.js';
import { MS } from '../shared/consts.js';
import * as Mon from './monsters.mjs';
import * as Combat from './combat.mjs';
import * as Skills from './skills.mjs';

const P1 = [
  { type: 'cone', id: 'cleave', cd: 4.2, range: 5.5, arc: 130, windup: 1.1, dmg: 1.6, knock: 2 },
  { type: 'nova', id: 'slam', cd: 10, range: 6, windup: 1.4, dmg: 1.9, radius: 7, knock: 4 },
  { type: 'charge', id: 'charge', cd: 13, range: 16, minRange: 7, windup: 1.0, speed: 19, dmg: 1.8, width: 3, stun: 1.0 },
  { type: 'summon', id: 'sentries', cd: 28, windup: 1.3, kind: 'unlit_sentry', count: 2, max: 4 },
  { type: 'melee', id: 'swing', cd: 1.8, range: 2.6, windup: 0.6, dmg: 1.0, arc: 120 },
];
const P2 = [
  { type: 'cone', id: 'cleave', cd: 3.8, range: 5.5, arc: 130, windup: 1.0, dmg: 1.7, knock: 2 },
  { type: 'nova', id: 'slam', cd: 9, range: 6, windup: 1.3, dmg: 2.0, radius: 7, knock: 4 },
  { type: 'charge', id: 'charge', cd: 12, range: 16, minRange: 7, windup: 0.9, speed: 20, dmg: 1.9, width: 3, stun: 1.0 },
  { type: 'summon', id: 'shades', cd: 17, windup: 1.2, kind: 'shade', count: 3, max: 9 },
  { type: 'melee', id: 'swing', cd: 1.6, range: 2.6, windup: 0.55, dmg: 1.1, arc: 120 },
];
const P3 = [
  { type: 'cone', id: 'cleave', cd: 3.2, range: 5.8, arc: 140, windup: 0.9, dmg: 1.9, knock: 2 },
  { type: 'nova', id: 'slam', cd: 8, range: 6, windup: 1.2, dmg: 2.2, radius: 7.5, knock: 4 },
  { type: 'charge', id: 'charge', cd: 10, range: 16, minRange: 7, windup: 0.8, speed: 22, dmg: 2.0, width: 3, stun: 1.0 },
  { type: 'summon', id: 'shades', cd: 20, windup: 1.1, kind: 'shade', count: 2, max: 6 },
  { type: 'melee', id: 'swing', cd: 1.4, range: 2.8, windup: 0.5, dmg: 1.2, arc: 130 },
];
const PH = [null, P1, P2, P3];

export function init(w) {
  w.bossState = { phase: 1, engaged: false, respawnAt: 0, dark: false, br: w.map.braziers.map((b) => ({ x: b.x, y: b.y, lit: true, prog: 0 })), timers: {}, lastWipe: 0, engagedAt: 0, spiral: null };
  spawnBoss(w);
}
function spawnBoss(w) {
  const S = w.bossState;
  S.phase = 1; S.engaged = false; S.dark = false; S.timers = {}; S.spiral = null; S.trans = null;
  for (const b of S.br) { b.lit = true; b.prog = 0; }
  const def = { ...MONSTERS.orvane, abilities: P1 };
  const m = new Mon.Monster(w, 'orvane', LAIR.cx, LAIR.cy - 9, 20, { name: 'Orvane, the Unlit King', scale: 1, hpMul: w.opts.bossHpMul ?? 1 });
  m.def = def; m.home = { x: LAIR.cx, y: LAIR.cy - 9 }; m.f = Math.PI / 2;
  w.monsters.set(m.id, m); w.boss = m;
  w.emit('bz', LAIR.cx, LAIR.cy, JSON.stringify(S.br.map((b) => (b.lit ? 1 : 0))));
}
export const hpScale = (w, m) => { let n = 0; for (const p of w.playersNear(m.x, m.y, 45)) if (!p.dead) n++; return 1 + 0.55 * (Math.min(6, Math.max(1, n)) - 1); };
export function hpFloor(m) { const ph = m.world.bossState?.phase || 1; return ph === 1 ? m.maxHp * 0.66 : ph === 2 ? m.maxHp * 0.33 : 0; }

function arenaPlayers(w) { return w.playersNear(LAIR.cx, LAIR.cy, LAIR.r + 2).filter((p) => !p.dead); }
function say(w, text) { for (const p of arenaPlayers(w)) p.sendObj({ k: 'msg', t: text, c: 'boss' }); w.emit('bossmsg', LAIR.cx, LAIR.cy, text); }

export function update(w) {
  const S = w.bossState, b = w.boss, t = w.time;
  if (!b) return;
  if (b.dead) { if (S.respawnAt && t >= S.respawnAt) { S.respawnAt = 0; spawnBoss(w); } return; }
  const inArena = arenaPlayers(w);
  const dtT = (key, every) => { if (t >= (S.timers[key] || 0)) { S.timers[key] = t + every; return true; } return false; };
  // engagement
  if (!S.engaged) {
    if (b.target && inArena.length) { S.engaged = true; S.engagedAt = t; S.noPlayers = 0; w.emit('bossintro', b.x, b.y, b.id); say(w, S.phase > 1 || b.hp < b.maxHp * 0.98 ? 'Orvane remembers you...' : 'Orvane, the Unlit King, rises from his throne.'); }
  } else {
    if (!inArena.length) { S.noPlayers = (S.noPlayers || 0) + 0.05; if (S.noPlayers > 8) disengage(w); } else S.noPlayers = 0;
  }
  if (!S.engaged) { // slow memory regen only
    if (b.hp < b.maxHp && !b.dead) b.hp = Math.min(b.maxHp, b.hp + b.maxHp * 0.0012 * 0.05);
    return;
  }
  const dt = 0.05;
  // phase transitions
  if (S.trans) {
    if (t >= S.trans.end) { b.untargetable = false; S.trans = null; }
    else { b.untargetable = true; if (S.trans.snuffNext !== undefined && t >= S.trans.snuffNext) { snuffNext(w, S); } return; }
  }
  if (S.phase === 1 && b.hp <= b.maxHp * 0.66 + 1) startTransition(w, 2);
  else if (S.phase === 2 && b.hp <= b.maxHp * 0.33 + 1) startTransition(w, 3);
  // brazier kindling
  for (let i = 0; i < S.br.length; i++) {
    const br = S.br[i];
    if (br.lit) continue;
    let n = 0; for (const p of inArena) if (Math.hypot(p.x - br.x, p.y - br.y) < 3.2) n++;
    if (n) { br.prog += dt * Math.min(2, Math.sqrt(n)); if (dtT('bzp' + i, 0.25)) w.emit('bzp', br.x, br.y, i, +(br.prog / 2.2).toFixed(2)); if (br.prog >= 2.2) { br.lit = true; br.prog = 0; w.emit('bz', LAIR.cx, LAIR.cy, JSON.stringify(S.br.map((x) => (x.lit ? 1 : 0))), 1); w.emit('bzl', br.x, br.y, i); } }
    else if (br.prog > 0) br.prog = Math.max(0, br.prog - dt * 0.5);
  }
  // darkness damage
  if (S.dark && dtT('dark', 0.5)) {
    for (const p of inArena) {
      let safe = false; for (const br of S.br) if (br.lit && Math.hypot(p.x - br.x, p.y - br.y) < 7.5) { safe = true; break; }
      if (!safe) { Combat.hurtPlayer(w, p, p.S.maxHp * 0.02, 'shadow', { lvl: 20, type: 'z', def: { name: 'the Dark' } }, { aoe: true }); p.evq.push(['dark']); }
    }
  }
  const lvl = b.lvl;
  const mdmg = monsterDmg(b.def, lvl) * (w.opts.dmgMul ?? 1);
  // phase 2+: void pools
  if (S.phase >= 2 && dtT('void', S.phase === 2 ? 6 : 5) && inArena.length) {
    const picks = inArena.slice().sort(() => w.rng() - 0.5).slice(0, Math.min(3, 1 + Math.floor(inArena.length / 2)));
    for (const p of picks) {
      const x = p.x, y = p.y;
      w.emit('tel', x, y, 3.8, 1.6, 'shadow', 'void');
      w.after(1.6, () => {
        w.emit('bm', x, y, 3.8, 'void', 1, 'shadow');
        for (const q of w.playersNear(x, y, 4.2)) if (!q.dead) Combat.hurtPlayer(w, q, mdmg * 1.5, 'shadow', b, { aoe: true });
        Skills.hostileZone(w, b, x, y, 3.2, 5, 0.5, 'shadow', lvl, 'void');
      });
    }
  }
  // phase 3: spiral volley + unlight
  if (S.phase === 3) {
    if (dtT('spiral', 15) && inArena.length) { S.spiral = { until: t + 4.2, next: t + 0.2, ang: w.rng() * 6.28 }; w.emit('bossmsg', b.x, b.y, 'spiral'); }
    if (S.spiral) {
      if (t >= S.spiral.until) S.spiral = null;
      else if (t >= S.spiral.next) {
        S.spiral.next = t + 0.2; S.spiral.ang += 0.4;
        for (let k = 0; k < 3; k++) { const a = S.spiral.ang + k * Math.PI * 2 / 3; Skills.spawnProj(w, { owner: b.id, hostile: true, x: b.x + Math.cos(a) * 2.2, y: b.y + Math.sin(a) * 2.2, ang: a, speed: 9, range: 30, rad: 0.45, el: 'shadow', fx: 'voidorb', dmg: mdmg * 0.55, lvl, src: b, noWall: true }); }
      }
    }
    if (dtT('unlight', 22) && inArena.length) {
      const lit = S.br.filter((x) => x.lit);
      say(w, 'Orvane draws in the light... stand within a lit brazier!');
      w.emit('tel', b.x, b.y, 28, 3.2, 'shadow', 'unlight');
      w.emit('unl', b.x, b.y, JSON.stringify(S.br.map((x) => (x.lit ? 1 : 0))), 3.2);
      w.after(3.2, () => {
        w.emit('bm', b.x, b.y, 28, 'unlight', 1, 'shadow');
        for (const p of arenaPlayers(w)) {
          let safe = false; for (const br of S.br) if (br.lit && Math.hypot(p.x - br.x, p.y - br.y) < 5.5) safe = true;
          if (!safe) Combat.hurtPlayer(w, p, (p.S.maxHp * 0.85 + mdmg) * (w.opts.unlightMul ?? 1), 'shadow', b, { aoe: true });
        }
        void lit;
      });
    }
  }
  // sentries/shades: shades seek braziers
  for (const m of w.monsters.values()) if (m.kind === 'shade' && !m.dead) m.brazierMode = S.phase >= 2;
}
export function shadeThink(w, m) {
  const S = w.bossState, t = w.time;
  if (m.stunUntil > t) return false;
  let best = null, bd = 1e9;
  for (const br of S.br) { if (!br.lit) continue; const d = Math.hypot(br.x - m.x, br.y - m.y); if (d < bd) { bd = d; best = br; } }
  if (!best) return false;
  // fight players that are close, otherwise race to the brazier
  for (const p of w.playersNear(m.x, m.y, 2.5)) if (!p.dead) return false;
  if (bd < 1.8) {
    best.lit = false; best.prog = 0;
    w.emit('bz', LAIR.cx, LAIR.cy, JSON.stringify(S.br.map((x) => (x.lit ? 1 : 0))), 0);
    w.emit('bzs', best.x, best.y, S.br.indexOf(best));
    m.dead = true; m.state = 7; m.diedAt = t; m.hp = 0; m.dt = w.tick; m.suicide = true; w.emit('d', m.x, m.y, m.id, 'spirit');
    return true;
  }
  Mon.stepMoveExt(w, m, best.x - m.x, best.y - m.y, m.speed());
  return true;
}
function snuffNext(w, S) {
  const t = w.time;
  const lit = S.br.filter((b) => b.lit);
  if (lit.length) { const br = lit[0]; br.lit = false; br.prog = 0; w.emit('bz', LAIR.cx, LAIR.cy, JSON.stringify(S.br.map((x) => (x.lit ? 1 : 0))), 0); w.emit('bzs', br.x, br.y, S.br.indexOf(br)); }
  S.trans.snuffNext = lit.length > 1 ? t + 1.1 : undefined;
}
function startTransition(w, to) {
  const S = w.bossState, b = w.boss, t = w.time;
  S.phase = to;
  b.def = { ...b.def, abilities: PH[to], speed: MONSTERS.orvane.speed * (to === 3 ? 1.22 : 1) };
  b.act = null; b.state = MS.SPECIAL; b.dt = w.tick;
  b.untargetable = true; b.cds = {};
  S.trans = { end: t + (to === 2 ? 6 : 4.5), snuffNext: to === 2 ? t + 0.8 : undefined };
  S.timers = { void: t + 8, spiral: t + 6, unlight: t + 12 };
  if (to === 2) S.dark = true;
  w.emit('bossph', b.x, b.y, to);
  w.emit('ma', b.x, b.y, b.id, 'phase', 'roar', S.trans.end - t, b.x, b.y, b.f, 'null');
  say(w, to === 2 ? 'ORVANE: "Let the last light go out."  The braziers gutter! Re-kindle them by standing close.' : 'ORVANE: "I am the dark between lamps."  He is Hollow now — stay in the light!');
  // everyone near is knocked back a little
  for (const p of arenaPlayers(w)) Combat.knock(w, p, b.x, b.y, 3);
}
function disengage(w) {
  const S = w.bossState, b = w.boss;
  S.engaged = false; S.lastWipe = w.time; b.target = 0; b.threat.clear(); b.act = null; b.hitBy.clear(); S.spiral = null; S.trans = null; b.untargetable = false;
  for (const m of w.monsters.values()) if ((m.kind === 'shade' || m.kind === 'unlit_sentry') && !m.dead) { m.dead = true; m.state = 7; m.diedAt = w.time; m.dt = w.tick; }
  for (const br of S.br) { br.lit = S.dark ? br.lit : true; }
  w.emit('bossmsg', b.x, b.y, 'forget');
  for (const p of w.playersNear(LAIR.cx, LAIR.cy, 60)) p.sendObj({ k: 'msg', t: `Orvane withdraws to his throne at ${Math.round(100 * b.hp / b.maxHp)}% life — and he remembers.`, c: 'boss' });
}
export function onDeath(w, m, contributors) {
  const S = w.bossState;
  S.respawnAt = w.time + 420; S.engaged = false; S.dark = false;
  w.emit('bossdead', m.x, m.y, m.id);
  const names = contributors.map((p) => p.ch.name);
  const dur = Math.round(w.time - (S.engagedAt || w.time));
  for (const p of contributors) { p.ch.bossKills = (p.ch.bossKills || 0) + 1; p.save(false); if (w.persist) w.store.updateTop(p.ch); p.updDesc(); }
  const text = `${names.join(', ')} slew Orvane, the Unlit King! The First Flame burns again.`;
  w.broadcast({ k: 'msg', t: text, c: 'boss' });
  if (w.persist) {
    w.store.world.boss.kills++;
    w.store.addHall({ at: Date.now(), names, lvl: Math.round(contributors.reduce((a, p) => a + p.ch.level, 0) / Math.max(1, contributors.length)), dur });
  }
  for (const b of S.br) b.lit = true;
  w.emit('bz', LAIR.cx, LAIR.cy, JSON.stringify([1, 1, 1, 1]), 1);
  for (const o of w.monsters.values()) if ((o.kind === 'shade' || o.kind === 'unlit_sentry') && !o.dead) { o.dead = true; o.state = 7; o.diedAt = w.time; o.dt = w.tick; }
}
