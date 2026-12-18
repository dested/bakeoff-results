import { getClass, xpToNext, LEVEL_CAP, rollTalentChoice } from '../shared/classes.js';
import { generateItem, computeStats, RARITIES } from '../shared/items.js';
import { MONSTERS, ELITE_PREFIXES } from '../shared/monsters.js';
import { getZone, collideCircle, hitsObstacle, inGate, distToSegment } from '../shared/zones.js';
import { clamp, rand, randInt, pick, angleDiff, r1, r2, dist } from './util.js';

export const BUFF_NAMES = {
  iron_skin: 'Iron Skin', warhorn: 'Hearth Horn', empower: 'Empowered', evade: 'Smoke Veil',
  dance: 'Nightfall', brace: 'Bracing', burn: 'Burning', poison: 'Poisoned', bleed: 'Bleeding',
  slow: 'Slowed', stun: 'Stunned', weaken: 'Weakened', res_up: 'Aether Surge'
};

export function hasBuff(p, id) {
  for (const b of p.buffs) if (b.id === id) return true;
  return false;
}

export function getBuff(p, id) {
  for (const b of p.buffs) if (b.id === id) return b;
  return null;
}

export function addBuff(g, p, buff) {
  if (!p.alive) return;
  const existing = p.buffs.find(b => b.id === buff.id);
  if (existing) Object.assign(existing, buff, { t: Math.max(existing.t || 0, buff.t) });
  else p.buffs.push(Object.assign({}, buff));
  if (p.buffs.length > 24) p.buffs.splice(0, p.buffs.length - 24);
}

export function removeBuff(p, id) {
  const i = p.buffs.findIndex(b => b.id === id);
  if (i >= 0) p.buffs.splice(i, 1);
}

export function buffDmg(p) {
  let v = 0;
  for (const b of p.buffs) { if (b.dmgPct) v += b.dmgPct; if (b.powerPct) v += b.powerPct; }
  return v;
}

export function buffMove(p) {
  let v = 0;
  for (const b of p.buffs) if (b.movePct) v += b.movePct;
  return v;
}

export function buffSlow(p) {
  let v = 0;
  for (const b of p.buffs) if (b.slow) v += b.slow;
  return Math.min(0.8, v);
}

export function playerSpeed(p) {
  const st = p.stats;
  const mul = 1 + (st.movePct || 0) + buffMove(p);
  return st.speedBase * mul * Math.max(0.2, 1 - buffSlow(p));
}

export function addRes(p, amt) {
  p.res = Math.min(p.maxRes, p.res + amt);
}

function monBuff(m, id) {
  for (const b of m.buffs) if (b.id === id) return b;
  return null;
}

export function addMonsterBuff(g, m, buff) {
  if (m.dead) return;
  const ex = m.buffs.find(b => b.id === buff.id);
  if (ex) Object.assign(ex, buff, { t: Math.max(ex.t, buff.t) });
  else m.buffs.push(Object.assign({}, buff));
}

export function applyMonsterDot(g, zs, m, kind, total, dur, srcCid) {
  if (m.dead || total <= 0) return;
  const dps = total / dur;
  const ex = m.buffs.find(b => b.id === kind);
  if (ex) {
    ex.dps = Math.max(ex.dps, dps);
    ex.t = Math.max(ex.t, dur);
    if (srcCid) ex.srcCid = srcCid;
  } else {
    m.buffs.push({ id: kind, name: BUFF_NAMES[kind], t: dur, dps, srcCid, col: kind === 'burn' ? '#ff9a4a' : kind === 'poison' ? '#7be06a' : '#ff5a5a' });
  }
}

export function applyPlayerDot(g, p, kind, total, dur, srcM) {
  if (!p.alive || total <= 0) return;
  const dps = total / dur;
  const ex = p.buffs.find(b => b.id === kind);
  if (ex) { ex.dps = Math.max(ex.dps, dps); ex.t = Math.max(ex.t, dur); }
  else p.buffs.push({ id: kind, name: BUFF_NAMES[kind], t: dur, dps, srcMid: srcM ? srcM.id : null, srcName: srcM ? srcM.name : '', col: kind === 'burn' ? '#ff9a4a' : kind === 'poison' ? '#7be06a' : '#ff5a5a' });
}

export function applyPlayerSlow(g, p, amt, dur) {
  if (!p.alive) return;
  const ex = p.buffs.find(b => b.id === 'slow');
  if (ex) { ex.slow = Math.max(ex.slow, amt); ex.t = Math.max(ex.t, dur); }
  else p.buffs.push({ id: 'slow', name: 'Slowed', t: dur, slow: amt, col: '#7fc8ff' });
}

export function addMonsterSlow(g, m, amt, dur) {
  if (m.def.boss) { amt *= 0.4; dur *= 0.6; }
  if (m.def.add) return;
  const ex = m.buffs.find(b => b.id === 'slow');
  if (ex) { ex.slow = Math.max(ex.slow, amt); ex.t = Math.max(ex.t, dur); }
  else m.buffs.push({ id: 'slow', name: 'Slowed', t: dur, slow: amt, col: '#7fc8ff' });
}

export function addMonsterWeaken(g, m, amt, dur) {
  const ex = m.buffs.find(b => b.id === 'weaken');
  if (ex) { ex.weaken = Math.max(ex.weaken, amt); ex.t = Math.max(ex.t, dur); }
  else m.buffs.push({ id: 'weaken', name: 'Weakened', t: dur, weaken: amt, col: '#c9a6ff' });
}

export function stunMonster(g, zs, m, dur) {
  if (m.dead || m.def.add) return;
  if (m.def.boss) {
    if (m.bt && m.bt.trans > 0) return;
    dur = Math.min(dur, 0.25);
  } else {
    m.act = null;
    clearTelegraphsByOwner(g, zs, m.id);
    m.atkTimer = Math.max(m.atkTimer || 0, 0.35);
  }
  addMonsterBuff(g, m, { id: 'stun', name: 'Stunned', t: dur, col: '#ffe08a' });
}

export function clearTelegraphsByOwner(g, zs, ownerId) {
  for (const [id, t] of zs.telegraphs) if (t.owner === ownerId && t.cancelable !== false) zs.telegraphs.delete(id);
}

export function emitFx(g, zoneId, e, opts = {}) {
  const zs = g.zones[zoneId];
  if (!zs) return;
  const srcBot = !!opts.srcBot;
  const s = JSON.stringify({ t: 'fx', e });
  for (const p of zs.players.values()) {
    if (!p.online || p.bot || !p.ws) continue;
    if (srcBot && e.ty !== 'lvl' && e.ty !== 'bossPhase' && e.ty !== 'bossDie') {
      const ex = e.x ?? e.x1 ?? 0, ey = e.y ?? e.y1 ?? 0;
      if (Math.hypot(p.x - ex, p.y - ey) > 900) continue;
    }
    try { p.ws.send(s); } catch {}
  }
}

export function fxTo(g, p, e) {
  if (!p || !p.online || p.bot || !p.ws) return;
  try { p.ws.send(JSON.stringify({ t: 'fx', e })); } catch {}
}

function getPlayer(g, cid) {
  const p = g.players.get(cid);
  return p && p.online ? p : null;
}

export function rollHit(p, ratio, m, opts = {}) {
  const st = p.stats;
  let mult = ratio * (1 + (st.damagePct || 0) + (st.powerPct || 0) + buffDmg(p));
  const emp = hasBuff(p, 'empower') && !opts.dot;
  if (emp) mult *= 1.7;
  if (m.def.elite || m.def.boss) mult *= 1 + (st.eliteDmg || 0);
  let dmg = st.power * mult;
  if (opts.projectile && m.def.projResist) dmg *= 1 - m.def.projResist;
  const dr = m.dr || 0;
  if (dr < 0) dmg *= 1 - dr; else dmg *= 1 - Math.min(0.82, dr);
  const crit = emp || Math.random() < (st.crit || 0);
  if (crit) dmg *= 1.65 + (st.critDmg || 0);
  return { amt: Math.max(1, Math.round(dmg)), crit, empowered: emp };
}

export function damageMonster(g, zs, m, amt, p, opts = {}) {
  if (m.dead || !m) return 0;
  const now = Date.now();
  if (m.invuln > 0) return 0;
  if (m.def.boss && m.bt && m.bt.trans > 0) {
    if (!opts.silentFx && Math.random() < 0.2) emitFx(g, zs.id, { ty: 'immune', x: m.x, y: m.y - 150, tgt: m.id });
    return 0;
  }
  if (amt <= 0) return 0;
  let warded = false;
  if (m.def.boss && m.phase === 2) {
    for (const o of zs.monsters.values()) {
      if (!o.dead && o.ty === 'blight_bloom') { warded = true; break; }
    }
    if (warded) amt = Math.max(1, Math.round(amt * 0.2));
  }
  m.hp -= amt;
  if (opts.silentFx) m.dotAcc = (m.dotAcc || 0) + amt;
  else {
    emitFx(g, zs.id, {
      ty: 'hit', x: r1(m.x), y: r1(m.y - 16 * (m.scale || 1)), amt, crit: !!opts.crit,
      tgt: m.id, k: 'm', col: opts.col || '#ffe9c4', dot: !!opts.dot, ward: warded, kind: opts.kind || ''
    }, { srcBot: p ? p.bot : false });
  }
  if (p) {
    m.lastHitBy = p.cid;
    m.lastHitAt = now;
    if (!opts.dot) {
      if (opts.empowered) removeBuff(p, 'empower');
      const ls = p.stats.lifeSteal || 0;
      if (ls > 0 && p.alive && p.zone === zs.id) healPlayer(g, p, Math.max(1, Math.round(amt * ls)), true);
      if ((p.stats.uniques || []).includes('emberbrand') && opts.skill && !opts.noUnique) {
        applyMonsterDot(g, zs, m, 'burn', amt * 0.2, 3, p.cid);
      }
    }
    if (m.def.boss && m.contributors) m.contributors.add(p.cid);
  }
  if (p && !m.def.boss && !m.def.add && m.def.aggro > 0) aggroMonster(g, zs, m, p, true);
  if (m.hp <= 0) {
    if (m.def.boss) handleBossKill(g, zs, m, p);
    else killMonster(g, zs, m, p);
    return amt;
  }
  if (!opts.dot) checkEnrage(g, zs, m);
  return amt;
}

export function healPlayer(g, p, amt, silent) {
  if (!p.alive || amt <= 0) return 0;
  const before = p.hp;
  p.hp = Math.min(p.maxHp, p.hp + amt);
  const healed = Math.round(p.hp - before);
  if (!silent && healed > 0 && p.ws) emitFx(g, p.zone, { ty: 'heal', x: r1(p.x), y: r1(p.y), amt: healed, tgt: p.cid });
  return healed;
}

export function applyDamageToPlayer(g, p, raw, srcM, opts = {}) {
  if (!p.alive || !p.online) return 0;
  const now = Date.now();
  if (p.invuln > 0 || hasBuff(p, 'dance')) {
    if (!opts.silent && Math.random() < 0.25) emitFx(g, p.zone, { ty: 'evade', x: r1(p.x), y: r1(p.y - 40), tgt: p.cid, text: 'Evaded' });
    return 0;
  }
  let st = p.stats;
  // Evasion
  let evade = st.evade || 0;
  for (const b of p.buffs) if (b.evade) evade += b.evade;
  if (!opts.dot && Math.random() < Math.min(0.55, evade)) {
    emitFx(g, p.zone, { ty: 'evade', x: r1(p.x), y: r1(p.y - 40), tgt: p.cid, text: 'Evade' }, { srcBot: p.bot });
    return 0;
  }
  let dmg = raw;
  if (!opts.raw) {
    let armor = st.armor || 0;
    let dr = 0;
    for (const b of p.buffs) { if (b.armorPct) armor *= 1 + b.armorPct; if (b.dr) dr += b.dr; }
    const armorRed = armor / (armor + 110 + 18 * p.level);
    dmg *= 1 - armorRed * (opts.dot ? 0.5 : 1);
    if (opts.melee) dmg *= 1 - Math.min(0.7, dr); else dmg *= 1 - Math.min(0.7, dr * 0.5);
    if (srcM && monBuff(srcM, 'weaken')) dmg *= 1 - Math.min(0.6, monBuff(srcM, 'weaken').weaken);
  }
  dmg = Math.max(1, Math.round(dmg));
  if (p.shield && p.shield.amt > 0) {
    const absorbed = Math.min(p.shield.amt, dmg);
    p.shield.amt -= absorbed;
    dmg -= absorbed;
    if (p.shield.amt <= 0) p.shield = null;
    if (dmg <= 0) {
      if (!opts.silent) emitFx(g, p.zone, { ty: 'shieldHit', x: r1(p.x), y: r1(p.y - 30), tgt: p.cid, amt: absorbed });
      return 0;
    }
  }
  p.hp -= dmg;
  p.lastHurtAt = now;
  p.lastCombatAt = now;
  if (opts.dot) p.dotAcc = (p.dotAcc || 0) + dmg;
  if (!opts.silentFx) {
    const col = opts.col || (opts.dot ? '#ff7a6a' : '#ff5c5c');
    emitFx(g, p.zone, { ty: 'hit', x: r1(p.x), y: r1(p.y - 42), amt: dmg, crit: false, tgt: p.cid, k: 'p', col, dot: !!opts.dot }, { srcBot: p.bot });
  }
  // Thorns
  if (opts.melee && srcM && !srcM.dead) {
    let thorns = st.thorns || 0;
    for (const b of p.buffs) if (b.thorns) thorns += b.thorns;
    if (thorns > 0) damageMonster(g, zsOfPlayer(g, p), srcM, Math.round(thorns), p, { col: '#ffd27a', kind: 'thorns' });
  }
  if (p.hp <= 0) killPlayer(g, p, srcM);
  return dmg;
}

function zsOfPlayer(g, p) { return g.zones[p.zone]; }

export function killPlayer(g, p, srcM) {
  if (!p.alive) return;
  const now = Date.now();
  p.hp = 0;
  p.alive = false;
  p.deathAt = now;
  p.respawnAt = now + 3800;
  p.buffs = [];
  p.shield = null;
  p.dance = null;
  p.input.dx = 0; p.input.dy = 0;
  p.flags.deaths = (p.flags.deaths || 0) + 1;
  p.flags.lastDeath = now;
  g.cancelTrade(p, 'A wayfarer has fallen.');
  const zs = g.zones[p.zone];
  if (zs) {
    emitFx(g, zs.id, { ty: 'die', k: 'p', id: p.cid, x: r1(p.x), y: r1(p.y), name: p.name, cls: p.cls, by: srcM ? srcM.name : 'the dark' });
    const killerName = srcM ? srcM.name : 'the dark';
    g.sendZoneChat(zs.id, { ch: 'sys', from: '', text: `${p.name} was slain by ${killerName}.`, tm: now, pos: { x: r1(p.x), y: r1(p.y) } });
  }
  g.send(p, { t: 'toast', kind: 'death', text: `You were slain by ${srcM ? srcM.name : 'the dark'}.` });
  g.sendState(p);
  g.markDirty();
}

export function respawnPlayer(g, p) {
  const now = Date.now();
  const oldZone = p.zone;
  const oldZs = g.zones[oldZone];
  if (oldZs) oldZs.players.delete(p.cid);
  p.alive = true;
  p.hp = Math.round(p.maxHp * 0.7);
  p.res = p.maxRes;
  p.buffs = [];
  p.shield = null;
  p.dance = null;
  p.zone = 'town';
  p.x = g.zones.town.def.spawn[0];
  p.y = g.zones.town.def.spawn[1];
  p.gateCooldown = 1200;
  p.input.dx = 0; p.input.dy = 0;
  p.ackSeq = p.input.seq;
  p.arriveGrace = now + 3500;
  p.invuln = 1.5;
  p.lastHurtAt = now;
  p.cdReady = {};
  g.zones.town.players.set(p.cid, p);
  emitFx(g, 'town', { ty: 'respawn', id: p.cid, x: p.x, y: p.y });
  g.send(p, { t: 'zone', zone: 'town', x: r1(p.x), y: r1(p.y), why: 'respawn' });
  g.sendState(p);
  g.markDirty();
}

function checkEnrage(g, zs, m) {
  if (m.enraged || m.def.boss || m.def.add) return;
  const pct = m.hp / m.maxHp;
  if (m.ty === 'mire_thrall' && pct <= 0.35) {
    m.enraged = true; m.speed = m.baseSpeed * 1.35; m.dmg = m.baseDmg * 1.22;
    emitFx(g, zs.id, { ty: 'enrage', x: r1(m.x), y: r1(m.y), id: m.id });
  } else if (m.ty === 'hollow_reaver' && pct <= 0.4) {
    m.enraged = true; m.speed = m.baseSpeed * 1.25; m.dmg = m.baseDmg * 1.15;
    emitFx(g, zs.id, { ty: 'enrage', x: r1(m.x), y: r1(m.y), id: m.id });
  }
}

export function gainXp(g, p, amt) {
  if (!p || !(amt > 0)) return;
  if (p.level >= LEVEL_CAP) { p.xp = 0; return; }
  p.xp += Math.round(amt);
  let leveled = false;
  while (p.level < LEVEL_CAP && p.xp >= xpToNext(p.level)) {
    p.xp -= xpToNext(p.level);
    p.level++;
    leveled = true;
    p.pending.push(rollTalentChoice(p.cls, Math.random));
  }
  if (p.level >= LEVEL_CAP) p.xp = 0;
  if (leveled) {
    g.recalc(p);
    if (p.alive) {
      p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.35));
      p.res = p.maxRes;
    }
    const zs = g.zones[p.zone];
    if (zs) emitFx(g, zs.id, { ty: 'lvl', id: p.cid, name: p.name, level: p.level, x: r1(p.x), y: r1(p.y), cls: p.cls });
    g.sendState(p);
    if (!p.bot) g.send(p, { t: 'toast', kind: 'level', text: `You have reached level ${p.level}!` });
    g.markDirty();
  }
}

export function aggroMonster(g, zs, m, p, share = true) {
  if (!p || !p.alive || m.def.add) return;
  if (!m.targetId) m.targetId = p.cid;
  if (share && !m.def.boss && m.campId) {
    for (const o of zs.monsters.values()) {
      if (o !== m && !o.dead && o.campId === m.campId && !o.targetId && dist(o.x, o.y, m.x, m.y) < 420) o.targetId = p.cid;
    }
  }
}

export function spawnMonster(g, zs, ty, x, y, opts = {}) {
  const def = MONSTERS[ty];
  if (!def) return null;
  const elite = opts.elite ? 1 : 0;
  let hp = def.hp;
  let dmg = def.dmg;
  let speed = def.speed;
  let dr = def.dr || 0;
  let scale = def.scale || 1;
  let xp = def.xp;
  let level = def.level;
  let name = def.name;
  if (elite) {
    const prefixes = ELITE_PREFIXES[opts.zoneId || zs.id] || ['Elder'];
    name = `${pick(prefixes)} ${def.name}`;
    hp = Math.round(hp * 2.3); dmg = Math.round(dmg * 1.32); speed = speed * 1.05; dr += 0.06; scale *= 1.24; xp = Math.round(xp * 2.6); level += 1;
  }
  if (opts.hpMul) hp = Math.round(hp * opts.hpMul);
  if (opts.dmgMul) dmg = Math.round(dmg * opts.dmgMul);
  if (opts.xpMul) xp = Math.round(xp * opts.xpMul);
  if (opts.level) level = opts.level;
  if (opts.name) name = opts.name;
  let px = x, py = y;
  if (opts.collide !== false) {
    [px, py] = collideCircle(zs.id, x, y, def.radius * 0.7);
  }
  const m = {
    id: g.nextId('m'), ty, def, name, level, x: px, y: py, homeX: px, homeY: py, dir: 0,
    hp, maxHp: hp, dmg, baseDmg: dmg, speed, baseSpeed: speed, radius: def.radius, scale,
    elite, dr, xp, campId: opts.campId || null, targetId: null, act: null, atkTimer: rand(0.4, 1.3),
    buffs: [], dotAcc: 0, dotFxT: 0.4, invuln: 0, enraged: false, summoned: !!opts.summoned,
    summonedByBoss: !!opts.summonedByBoss, dead: false, phase: 1, bt: null, seed: rand(0, 100),
    orbitDir: Math.random() < 0.5 ? -1 : 1, lastHitBy: null, lastHitAt: 0, contributors: new Set(),
    chargeTimer: rand(0.8, 2.0), beamTimer: rand(0.8, 1.8), healFlip: false, special: 0
  };
  zs.monsters.set(m.id, m);
  return m;
}

export function spawnCamp(g, zs, camp) {
  const now = Date.now();
  const positions = [];
  for (const [ty, count] of camp.members) {
    for (let i = 0; i < count; i++) positions.push(ty);
  }
  let leaderIndex = -1;
  if (positions.length && Math.random() < camp.leaderChance) {
    // Prefer a meaty leader: first type in the member list, or a random one
    leaderIndex = 0;
    if (camp.leaderType) leaderIndex = positions.indexOf(camp.leaderType);
    if (leaderIndex < 0) leaderIndex = 0;
  }
  for (let i = 0; i < positions.length; i++) {
    const ty = positions[i];
    const a = (i / positions.length) * Math.PI * 2 + rand(-0.35, 0.35);
    const rad = rand(35, Math.min(88, camp.radius * 0.7));
    const x = camp.x + Math.cos(a) * rad;
    const y = camp.y + Math.sin(a) * rad;
    const m = spawnMonster(g, zs, ty, x, y, { campId: camp.id, elite: i === leaderIndex, zoneId: zs.id });
    if (m) {
      m.homeX = camp.x + Math.cos(a) * rad;
      m.homeY = camp.y + Math.sin(a) * rad;
      m.spawnAt = now;
    }
  }
}

export function spawnBoss(g, zs) {
  const sp = zs.def.bossSpawn;
  if (!sp) return null;
  const m = spawnMonster(g, zs, 'gloamroot', sp[0], sp[1], { collide: false });
  if (!m) return null;
  m.homeX = sp[0]; m.homeY = sp[1];
  m.elite = 0;
  m.phase = 1;
  m.invuln = 0;
  m.bt = {
    trans: 0, slam: 2.4, volley: 4.2, pools: 3.0, beams: 5.5, adds: 8.0, beamAngle: rand(0, 1.5),
    noPlayer: 0, bloom70: false, addsP3: false, threatT: 0
  };
  m.name = 'The Gloamroot';
  zs.bossId = m.id;
  return m;
}

export function initZoneCombat(g, zs) {
  zs.campDefs = new Map();
  for (const camp of zs.def.camps) {
    zs.campDefs.set(camp.id, camp);
    spawnCamp(g, zs, camp);
  }
  if (zs.def.bossSpawn) {
    spawnBoss(g, zs);
  }
}

function lootOffset(zs, cx, cy, i = 0) {
  for (let tries = 0; tries < 10; tries++) {
    const a = rand(0, Math.PI * 2);
    const rad = rand(22, 58);
    const [x, y] = collideCircle(zs.id, cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, 8);
    if (dist(x, y, cx, cy) < 95) return [x, y];
  }
  return collideCircle(zs.id, cx + rand(-40, 40), cy + rand(-40, 40), 8);
}

export function spawnLoot(g, zs, loot) {
  const now = Date.now();
  const id = g.nextId('l');
  let [x, y] = collideCircle(zs.id, loot.x + rand(-30, 30), loot.y + rand(-30, 30), 8);
  const obj = Object.assign({ id, x, y, born: now, expires: now + 90000, publicAt: now + 40000, ownerCid: null, k: 'i' }, loot, { id, x, y, born: now, expires: now + 90000, publicAt: now + 40000 });
  zs.loot.set(id, obj);
  if (zs.loot.size > 260) {
    const firstKey = zs.loot.keys().next().value;
    zs.loot.delete(firstKey);
  }
  return obj;
}

export function dropItemForPlayer(g, zs, p, item, cx, cy) {
  const loot = spawnLoot(g, zs, { k: 'i', x: cx, y: cy, ownerCid: p.cid, item, rar: item.rarity, name: item.name, slot: item.slot, art: item.art });
  fxTo(g, p, { ty: 'drop', x: r1(loot.x), y: r1(loot.y), rar: item.rarity });
  return loot;
}

export function spawnLootForKill(g, zs, m, killer) {
  const def = m.def;
  const inZone = killer && killer.online && killer.zone === zs.id;
  const ownerCid = inZone && killer.alive ? killer.cid : null;
  const st = killer ? killer.stats : null;
  const cx = m.x, cy = m.y;
  // gold
  const goldBase = rand(def.gold[0], def.gold[1]) * (m.elite ? 2.2 : 1) * (1 + (st?.goldPct || 0));
  const amt = Math.max(1, Math.round(goldBase));
  if (amt > 0) spawnLoot(g, zs, { k: 'g', x: cx, y: cy, ownerCid, amt });
  // items
  let drops = 0;
  let chance = (def.drop ?? 0.55) + (m.elite ? 0.4 : 0);
  if (killer && killer.dryKills >= 2) chance = 1;
  if (Math.random() < chance) drops++;
  if (m.elite && Math.random() < 0.4) drops++;
  for (let i = 0; i < drops; i++) {
    const item = generateItem(Math.random, clamp(m.level + (m.elite ? 1 : 0), 1, 13), killer ? killer.cls : pick(['warden', 'embercaller', 'nightblade']), {
      luck: (m.elite ? 40 : 0) + m.level * 1.5,
      magicFind: st?.magicFind || 0
    });
    const loot = spawnLoot(g, zs, { k: 'i', x: cx, y: cy, ownerCid, item, rar: item.rarity, name: item.name, slot: item.slot, art: item.art });
    if (killer && inZone) fxTo(g, killer, { ty: 'drop', x: r1(loot.x), y: r1(loot.y), rar: item.rarity });
  }
  if (killer && inZone) {
    killer.dryKills = drops > 0 ? 0 : (killer.dryKills || 0) + 1;
  }
  // potion
  if (Math.random() < (m.elite ? 0.32 : 0.07)) {
    spawnLoot(g, zs, { k: 'p', x: cx, y: cy, ownerCid });
  }
}

export function killMonster(g, zs, m, killer) {
  if (m.dead) return;
  m.dead = true;
  m.hp = 0;
  zs.monsters.delete(m.id);
  const now = Date.now();
  emitFx(g, zs.id, { ty: 'die', k: 'm', id: m.id, x: r1(m.x), y: r1(m.y), ty2: m.ty, elite: m.elite, name: m.name, boss: false });
  if (killer) killer.flags.kills = (killer.flags.kills || 0) + 1;

  if (m.ty === 'blight_bloom') {
    emitFx(g, zs.id, { ty: 'bloomPop', x: r1(m.x), y: r1(m.y) });
    if (killer && killer.alive && killer.zone === zs.id) gainXp(g, killer, m.xp);
    // check ward broken
    let left = 0;
    for (const o of zs.monsters.values()) if (!o.dead && o.ty === 'blight_bloom') left++;
    if (left === 0) {
      const boss = zs.bossId ? zs.monsters.get(zs.bossId) : null;
      if (boss && !boss.dead && boss.phase === 2) {
        emitFx(g, zs.id, { ty: 'wardBreak', x: r1(boss.x), y: r1(boss.y - 100) });
        g.sendZoneChat(zs.id, { ch: 'sys', from: '', text: 'The Gloamroot\'s blight ward shatters! Strike now!', tm: now });
      }
    }
    return;
  }

  // XP
  const baseXp = m.xp;
  if (killer) {
    const party = killer.partyId ? g.parties.get(killer.partyId) : null;
    gainXp(g, killer, baseXp * (party ? 1.1 : 1));
    if (party) {
      for (const cid of party.members) {
        if (cid === killer.cid) continue;
        const p2 = g.players.get(cid);
        if (p2 && p2.online && p2.zone === zs.id && p2.alive) gainXp(g, p2, baseXp * 0.65);
      }
    }
    for (const p2 of zs.players.values()) {
      if (p2 === killer || !p2.alive || !p2.online) continue;
      if (party && party.members.includes(p2.cid)) continue;
      if (dist(p2.x, p2.y, m.x, m.y) <= 430) gainXp(g, p2, Math.round(baseXp * 0.2));
    }
  }
  // loot
  if (killer && killer.online) spawnLootForKill(g, zs, m, killer);
  else {
    // public small drop
    const fake = { online: false, alive: false, stats: null, cls: 'warden', cid: null, dryKills: 0 };
    spawnLootForKill(g, zs, m, fake);
  }
  // camp respawn
  if (m.campId) {
    let aliveInCamp = 0;
    for (const o of zs.monsters.values()) if (!o.dead && o.campId === m.campId) aliveInCamp++;
    if (aliveInCamp === 0) {
      const camp = zs.campDefs.get(m.campId);
      if (camp && !zs.respawns.some(r => r.campId === m.campId)) {
        zs.respawns.push({ campId: m.campId, at: now + camp.respawn * 1000 });
      }
    }
  }
  if (m.elite && killer) emitFx(g, zs.id, { ty: 'slayElite', name: m.name, by: killer.name, x: r1(m.x), y: r1(m.y) });
  g.markDirty();
}

// ---------------------------------------------------------------------------
// Loot pickup
// ---------------------------------------------------------------------------

export function pickupLoot(g, p, lootId, explicit) {
  const zs = g.zones[p.zone];
  if (!zs || !p.alive) return false;
  const loot = zs.loot.get(lootId);
  if (!loot) return false;
  const now = Date.now();
  if (now < loot.born + 250) return false;
  if (loot.ownerCid && loot.ownerCid !== p.cid && now < loot.publicAt) {
    if (explicit) g.send(p, { t: 'toast', kind: 'warn', text: 'That belongs to another wayfarer.', throttle: 'lootowner' });
    return false;
  }
  const reach = loot.k === 'g' ? 96 : 130;
  if (dist(p.x, p.y, loot.x, loot.y) > reach + (loot.k === 'g' ? (p.stats.pickup || 0) : 0)) {
    if (explicit) g.send(p, { t: 'toast', kind: 'warn', text: 'Too far away.', throttle: 'lootfar' });
    return false;
  }
  if (loot.k === 'g') {
    const amt = loot.amt || 1;
    p.gold += amt;
    zs.loot.delete(lootId);
    g.send(p, { t: 'looted', id: lootId, kind: 'gold', amt });
    emitFx(g, zs.id, { ty: 'gold', x: r1(loot.x), y: r1(loot.y), amt, tgt: p.cid }, { srcBot: p.bot });
    g.sendState(p); g.markDirty();
    return true;
  }
  if (loot.k === 'p') {
    if (p.potions < 5) {
      p.potions++;
      zs.loot.delete(lootId);
      g.send(p, { t: 'looted', id: lootId, kind: 'potion' });
      g.send(p, { t: 'toast', kind: 'loot', text: 'Found a Hearth Elixir.' });
      g.sendState(p); g.markDirty();
      return true;
    }
    if (explicit) g.send(p, { t: 'toast', kind: 'warn', text: 'Your elixir pouch is full.', throttle: 'potionfull' });
    return false;
  }
  // item
  if (p.inventory.length >= 24) {
    if (explicit) g.send(p, { t: 'toast', kind: 'warn', text: 'Your satchel is full. Sell something in Lanternrest.', throttle: 'bagfull' });
    return false;
  }
  const item = loot.item;
  p.inventory.push(item);
  p.dryKills = 0;
  zs.loot.delete(lootId);
  g.send(p, { t: 'looted', id: lootId, kind: 'item', item });
  emitFx(g, zs.id, { ty: 'pick', x: r1(p.x), y: r1(p.y), rar: item.rarity, name: item.name, tgt: p.cid }, { srcBot: p.bot });
  if (!p.bot) fxTo(g, p, { ty: 'pickup', rar: item.rarity, item });
  g.sendState(p); g.markDirty();
  return true;
}

// ---------------------------------------------------------------------------
// Player tick
// ---------------------------------------------------------------------------

function performDanceStrike(g, zs, p, now) {
  const st = p.stats;
  if (!p.dance) p.dance = { next: 0, count: 0, max: 9 };
  p.dance.next = now + 225;
  if (p.dance.count >= 9) return;
  let best = null, bestD = 1e9;
  for (const m of zs.monsters.values()) {
    if (m.dead) continue;
    const d = dist(p.x, p.y, m.x, m.y);
    if (d <= 330 + m.radius && d < bestD) { best = m; bestD = d; }
  }
  if (!best) return;
  const ox = p.x, oy = p.y;
  const a = rand(0, Math.PI * 2);
  const off = best.radius + 34;
  let [nx, ny] = collideCircle(zs.id, best.x + Math.cos(a) * off, best.y + Math.sin(a) * off, 16);
  if (dist(nx, ny, best.x, best.y) > best.radius + 90) { const [sx2, sy2] = collideCircle(zs.id, best.x + Math.cos(a) * (best.radius + 36), best.y + Math.sin(a) * (best.radius + 36), 16); nx = sx2; ny = sy2; }
  p.x = nx; p.y = ny;
  p.dir = Math.atan2(best.y - ny, best.x - nx);
  p.dance.count++;
  const hit = rollHit(p, 1.5, best, {});
  emitFx(g, zs.id, { ty: 'danceHit', id: p.cid, x0: r1(ox), y0: r1(oy), x1: r1(p.x), y1: r1(p.y), tx: r1(best.x), ty: r1(best.y), crit: hit.crit, amt: hit.amt });
  const dealt = damageMonster(g, zs, best, hit.amt, p, { crit: hit.crit, empowered: hit.empowered, col: '#9ff7dd', skill: 'nightfall', kind: 'dance' });
  if (dealt > 0) applyMonsterDot(g, zs, best, 'bleed', hit.amt * 0.3, 4, p.cid);
}

export function travelPlayer(g, p, gate) {
  const now = Date.now();
  const from = g.zones[p.zone];
  const to = g.zones[gate.to];
  if (!to) return;
  if (from) {
    from.players.delete(p.cid);
    for (const [id, pr] of from.projectiles) if (pr.ownerType === 'p' && pr.ownerId === p.cid) from.projectiles.delete(id);
  }
  g.cancelTrade(p, 'Your trade partner left the area.');
  p.zone = gate.to;
  const sp = gate.spawn || to.def.spawn;
  const [x, y] = collideCircle(gate.to, sp[0], sp[1], 16);
  p.x = x; p.y = y;
  p.gateCooldown = 1600;
  p.input.dx = 0; p.input.dy = 0;
  p.ackSeq = p.input.seq;
  p.arriveGrace = Date.now() + 3500;
  p.invuln = Math.max(p.invuln || 0, 0.35);
  to.players.set(p.cid, p);
  emitFx(g, from.id, { ty: 'gate', id: p.cid, x: r1(p.x), y: r1(p.y) });
  if (!p.bot) emitFx(g, to.id, { ty: 'gate', id: p.cid, x: r1(x), y: r1(y) });
  g.send(p, { t: 'zone', zone: gate.to, x: r1(x), y: r1(y), why: 'gate' });
  g.markDirty();
}

export function tickPlayers(g, zs, dt, now) {
  for (const p of Array.from(zs.players.values())) {
    if (!p.online || p.zone !== zs.id) continue;
    if (!p.alive) {
      if (now >= p.respawnAt) respawnPlayer(g, p);
      continue;
    }
    const st = p.stats;
    // buffs
    let died = false;
    for (let i = p.buffs.length - 1; i >= 0; i--) {
      const b = p.buffs[i];
      b.t -= dt;
      if (b.dps) {
        const raw = b.dps * dt;
        applyDamageToPlayer(g, p, raw, null, { dot: true, silent: true, silentFx: true, raw: false });
        p.dotFx = (p.dotFx ?? 0.35) - dt;
        if (!p.alive) { died = true; break; }
        if (p.dotFx <= 0) {
          emitFx(g, zs.id, { ty: 'hit', x: r1(p.x), y: r1(p.y - 42), amt: Math.max(1, Math.round(p.dotAcc || 1)), tgt: p.cid, k: 'p', col: b.col || '#ff8a6a', dot: true }, { srcBot: p.bot });
          p.dotAcc = 0; p.dotFx = 0.5;
        }
      }
      if (b.regen) p.hp = Math.min(p.maxHp, p.hp + b.regen * dt);
      if (b.t <= 0) p.buffs.splice(i, 1);
    }
    if (died) continue;
    if (p.shield) { p.shield.t -= dt; if (p.shield.t <= 0) p.shield = null; }
    if (p.invuln > 0) p.invuln -= dt;
    // regen
    p.hp = Math.min(p.maxHp, p.hp + (st.hpRegen || 0) * dt);
    if (now - p.lastHurtAt > 5000) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.025 * dt);
    const resMul = now - p.lastCombatAt > 5000 ? 1.7 : 1;
    p.res = Math.min(p.maxRes, p.res + (st.resRegen || 0) * resMul * dt);
    // movement
    if (hasBuff(p, 'stun')) {
      p.ackSeq = p.input.seq;
      p.moving = false;
    } else {
      let dx = p.input.dx || 0, dy = p.input.dy || 0;
      const mag = Math.hypot(dx, dy);
      if (mag > 0.03) {
        if (mag > 1) { dx /= mag; dy /= mag; }
        const sp = playerSpeed(p);
        const [nx, ny] = collideCircle(zs.id, p.x + dx * sp * dt, p.y + dy * sp * dt, 16);
        p.x = nx; p.y = ny;
        p.moving = true;
        p.lastMoveAt = now;
        if (now - (p.lastCastAt || 0) > 380) p.dir = Math.atan2(dy, dx);
      } else p.moving = false;
      p.ackSeq = p.input.seq;
    }
    // gate
    p.gateCooldown -= dt * 1000;
    if (p.gateCooldown <= 0) {
      const gate = inGate(zs.id, p.x, p.y);
      if (gate && gate.to) {
        travelPlayer(g, p, gate);
        if (p.zone !== zs.id) continue;
      }
    }
    // dance strikes
    if (hasBuff(p, 'dance') && p.dance && now >= p.dance.next) performDanceStrike(g, zs, p, now);
    // auto pickup loot near
    if (zs.loot.size) {
      const pickupR = 54 + (st.pickup || 0);
      for (const loot of Array.from(zs.loot.values())) {
        if (now < loot.born + 350) continue;
        if (loot.ownerCid && loot.ownerCid !== p.cid && now < loot.publicAt) continue;
        if (loot.k === 'g') {
          if (dist(p.x, p.y, loot.x, loot.y) <= 98 + (st.pickup || 0)) pickupLoot(g, p, loot.id, false);
        } else if (dist(p.x, p.y, loot.x, loot.y) <= pickupR) {
          pickupLoot(g, p, loot.id, false);
        }
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Player skill casting
// ---------------------------------------------------------------------------

function clampAimTarget(p, msg, maxRange) {
  let tx = Number(msg.tx), ty = Number(msg.ty);
  if (!Number.isFinite(tx) || !Number.isFinite(ty)) {
    tx = p.x + Math.cos(p.dir) * Math.min(maxRange, 220);
    ty = p.y + Math.sin(p.dir) * Math.min(maxRange, 220);
  }
  let dx = tx - p.x, dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d > maxRange) { tx = p.x + dx / d * maxRange; ty = p.y + dy / d * maxRange; }
  return [tx, ty];
}

function playerDir(p, msg) {
  let dx = Number(msg.dx), dy = Number(msg.dy);
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || (dx === 0 && dy === 0)) {
    dx = Math.cos(p.dir); dy = Math.sin(p.dir);
  }
  const m = Math.hypot(dx, dy) || 1;
  return [dx / m, dy / m];
}

function arcTargets(zs, p, dir, range, arc) {
  const out = [];
  for (const m of zs.monsters.values()) {
    if (m.dead) continue;
    const d = dist(p.x, p.y, m.x, m.y);
    if (d > range + m.radius * 0.6) continue;
    const ang = Math.atan2(m.y - p.y, m.x - p.x);
    const tol = arc / 2 + Math.atan2(m.radius, Math.max(24, d));
    if (Math.abs(angleDiff(ang, dir)) <= tol) out.push(m);
  }
  return out;
}

function monstersInRadius(zs, x, y, radius) {
  const out = [];
  for (const m of zs.monsters.values()) {
    if (m.dead) continue;
    if (dist(x, y, m.x, m.y) <= radius + m.radius * 0.5) out.push(m);
  }
  return out;
}

function playersInRadius(zs, x, y, radius, includeDead = false) {
  const out = [];
  for (const p of zs.players.values()) {
    if (!p.online || (!includeDead && !p.alive)) continue;
    if (dist(x, y, p.x, p.y) <= radius + 12) out.push(p);
  }
  return out;
}

function addProjectile(g, zs, pr) {
  const id = g.nextId('pr');
  zs.projectiles.set(id, Object.assign({ id, life: 1, radius: 10, pierce: false, hitSet: new Set() }, pr, { id }));
  return id;
}

function tele(g, zs, t) {
  const id = g.nextId('t');
  const obj = Object.assign({
    id, kind: 'circle', x: 0, y: 0, dir: 0, r: 0, len: 0, w: 0, arc: 0, t: 1, dur: 1, dmg: 0,
    owner: null, col: '#ff5a4a', src: 'm', pool: null, cancelable: true
  }, t, { id });
  zs.telegraphs.set(id, obj);
  return obj;
}

export function createPool(g, zs, pool) {
  const id = g.nextId('pl');
  const obj = Object.assign({ id, k: 'fire', x: 0, y: 0, r: 80, dur: 3, dps: 0, srcCid: null, owner: 'p', col: '#ff8a3a', fxT: 0, acc: 0 }, pool, { id, t: pool.dur || 3 });
  zs.pools.set(id, obj);
  if (zs.pools.size > 56) { const k = zs.pools.keys().next().value; zs.pools.delete(k); }
  return obj;
}

function schedule(g, zs, delayMs, fn) {
  zs.delayed.push({ at: Date.now() + delayMs, fn });
}

export function castSkill(g, p, msg) {
  if (!p || !p.online || !p.alive) return;
  const skillIdx = Number(msg.skill);
  if (!Number.isInteger(skillIdx) || skillIdx < 0 || skillIdx > 5) return;
  const cls = getClass(p.cls);
  const skill = cls.skills[skillIdx];
  if (!skill) return;
  if (p.level < (skill.unlock || 1)) { g.send(p, { t: 'toast', kind: 'warn', text: 'That skill is not yet unlocked.', throttle: 'locked' }); return; }
  const now = Date.now();
  if (hasBuff(p, 'stun')) return;
  if ((p.cdReady[skill.id] || 0) > now + 8) return;
  const st = p.stats;
  if (p.res + 0.5 < (skill.cost || 0)) {
    g.send(p, { t: 'toast', kind: 'warn', text: `Not enough ${cls.resName}.`, throttle: 'resource' });
    return;
  }
  const zs = g.zones[p.zone];
  if (!zs) return;
  const [dx, dy] = playerDir(p, msg);
  p.dir = Math.atan2(dy, dx);
  const isMove = skill.id === 'shield_bash' || skill.id === 'blink' || skill.id === 'shadowstep';
  const cdr = clamp((st.cdr || 0) + (isMove ? (st.moveSkillCdr || 0) : 0), 0, 0.55);
  p.cdReady[skill.id] = now + Math.max(140, skill.cd * 1000 * (1 - cdr));
  p.res = Math.max(0, p.res - (skill.cost || 0));
  if (skill.gain) p.res = Math.min(p.maxRes, p.res + skill.gain * (1 + 0));
  p.lastCastAt = now;
  p.lastCombatAt = now;
  if (!p.bot) emitFx(g, zs.id, { ty: 'cast', id: p.cid, sk: skill.id, x: r1(p.x), y: r1(p.y), dx: r2(dx), dy: r2(dy), cls: p.cls }, { srcBot: false });
  const areaMul = 1 + (st.areaPct || 0);
  const fxOpts = (e) => emitFx(g, zs.id, e, { srcBot: p.bot });

  switch (skill.id) {
    case 'cleave': case 'quick_cut': {
      const range = skill.range * (skill.id === 'cleave' ? 1 + (st.areaPct || 0) * 0.5 : 1);
      fxOpts({ ty: 'slash', id: p.cid, x: r1(p.x), y: r1(p.y), d: r2(p.dir), arc: skill.arc, range: r1(range), sk: skill.id, col: skill.col, big: skill.id === 'cleave' });
      for (const m of arcTargets(zs, p, p.dir, range, skill.arc)) {
        const hit = rollHit(p, skill.ratio, m, {});
        damageMonster(g, zs, m, hit.amt, p, { crit: hit.crit, empowered: hit.empowered, col: skill.col, skill: skill.id, kind: 'melee' });
      }
      break;
    }
    case 'shield_bash': {
      const distMax = skill.dist;
      let cx = p.x, cy = p.y, hitM = null;
      let [lx, ly] = [p.x, p.y];
      for (let s = 0; s < distMax; s += 10) {
        const tx = cx + dx * 10, ty = cy + dy * 10;
        const [nx, ny] = collideCircle(zs.id, tx, ty, 16);
        if (Math.hypot(nx - tx, ny - ty) > 1.5) break;
        lx = nx; ly = ny;
        let found = null;
        for (const m of zs.monsters.values()) {
          if (m.dead) continue;
          if (dist(lx, ly, m.x, m.y) <= 46 + m.radius) { found = m; break; }
        }
        if (found) { hitM = found; break; }
      }
      p.x = lx; p.y = ly;
      fxOpts({ ty: 'dash', id: p.cid, sk: 'shield_bash', x0: r1(cx), y0: r1(cy), x1: r1(lx), y1: r1(ly), col: skill.col });
      const targets = hitM ? [hitM] : monstersInRadius(zs, lx, ly, 50).slice(0, 2);
      for (const m of targets) {
        const hit = rollHit(p, skill.ratio, m, {});
        damageMonster(g, zs, m, hit.amt, p, { crit: hit.crit, empowered: hit.empowered, col: skill.col, skill: skill.id, kind: 'dash' });
        if (!m.dead) stunMonster(g, zs, m, skill.stun);
      }
      p.shield = { amt: Math.round(p.maxHp * 0.12), t: 4 };
      fxOpts({ ty: 'boom', x: r1(lx), y: r1(ly), r: 62, col: skill.col, sk: 'shield_bash' });
      break;
    }
    case 'whirlwind': {
      const radius = skill.radius * areaMul;
      fxOpts({ ty: 'nova', id: p.cid, x: r1(p.x), y: r1(p.y), r: r1(radius), col: skill.col, sk: 'whirlwind' });
      for (const m of monstersInRadius(zs, p.x, p.y, radius)) {
        const hit = rollHit(p, skill.ratio, m, {});
        damageMonster(g, zs, m, hit.amt, p, { crit: hit.crit, empowered: hit.empowered, col: skill.col, skill: skill.id, kind: 'aoe' });
        if (!m.dead && !m.def.boss && !m.def.add) {
          const d = Math.max(1, dist(p.x, p.y, m.x, m.y));
          const [kx, ky] = collideCircle(zs.id, m.x + (m.x - p.x) / d * 26, m.y + (m.y - p.y) / d * 26, m.radius * 0.7);
          m.x = kx; m.y = ky;
        }
      }
      addBuff(g, p, { id: 'brace', t: 0.8, name: 'Bracing', dr: skill.dr, col: '#ffd27a' });
      break;
    }
    case 'iron_skin': {
      addBuff(g, p, { id: 'iron_skin', t: skill.dur, name: 'Iron Skin', armorPct: 0.6, dr: 0.25, thorns: Math.round(10 + st.power * 0.3), col: skill.col });
      fxOpts({ ty: 'buff', id: p.cid, x: r1(p.x), y: r1(p.y), col: skill.col, sk: 'iron_skin' });
      break;
    }
    case 'warhorn': {
      const radius = skill.radius * areaMul;
      fxOpts({ ty: 'ring', id: p.cid, x: r1(p.x), y: r1(p.y), r: r1(radius), col: skill.col });
      for (const m of monstersInRadius(zs, p.x, p.y, radius)) {
        const hit = rollHit(p, skill.ratio, m, {});
        damageMonster(g, zs, m, hit.amt, p, { crit: hit.crit, empowered: hit.empowered, col: skill.col, skill: skill.id, kind: 'shout' });
        if (!m.dead) stunMonster(g, zs, m, skill.stun);
      }
      for (const a of playersInRadius(zs, p.x, p.y, radius)) {
        addBuff(g, a, { id: 'warhorn', t: 6, name: 'Hearth Horn', dmgPct: 0.25, movePct: 0.2, col: skill.col });
        emitFx(g, zs.id, { ty: 'buff', id: a.cid, x: r1(a.x), y: r1(a.y), col: skill.col, sk: 'warhorn' }, { srcBot: p.bot });
      }
      break;
    }
    case 'dawnbreaker': {
      const [tx, ty] = clampAimTarget(p, msg, skill.range);
      const radius = skill.radius * areaMul;
      fxOpts({ ty: 'slam', id: p.cid, x: r1(tx), y: r1(ty), r: r1(radius), col: skill.col, sk: 'dawnbreaker' });
      for (const m of monstersInRadius(zs, tx, ty, radius)) {
        const hit = rollHit(p, skill.ratio, m, {});
        damageMonster(g, zs, m, hit.amt, p, { crit: hit.crit, empowered: hit.empowered, col: skill.col, skill: skill.id, kind: 'aoe' });
      }
      for (const a of playersInRadius(zs, tx, ty, radius + 20)) healPlayer(g, a, Math.round(a.maxHp * 0.15), false);
      createPool(g, zs, { k: 'holy', x: tx, y: ty, r: radius, dur: 4, dps: st.power * 0.4, srcCid: p.cid, owner: 'p', col: '#ffe08c' });
      break;
    }
    case 'ember_bolt': {
      addProjectile(g, zs, {
        ownerType: 'p', ownerId: p.cid, skill: 'ember_bolt', x: p.x + dx * 22, y: p.y + dy * 22,
        vx: dx * skill.speed, vy: dy * skill.speed, life: skill.range / skill.speed, radius: skill.radius,
        ratio: skill.ratio, col: skill.col, cls: p.cls
      });
      break;
    }
    case 'cinder_lance': {
      const len = skill.range;
      const ex = p.x + dx * len, ey = p.y + dy * len;
      fxOpts({ ty: 'beam', id: p.cid, x: r1(p.x), y: r1(p.y), ex: r1(ex), ey: r1(ey), w: skill.width, col: skill.col, sk: 'cinder_lance' });
      for (const m of zs.monsters.values()) {
        if (m.dead) continue;
        if (distToSegment(m.x, m.y, p.x, p.y, ex, ey) <= skill.width / 2 + m.radius) {
          const hit = rollHit(p, skill.ratio, m, {});
          damageMonster(g, zs, m, hit.amt, p, { crit: hit.crit, empowered: hit.empowered, col: skill.col, skill: skill.id, kind: 'beam' });
          if (!m.dead) applyMonsterDot(g, zs, m, 'burn', hit.amt * skill.burn, 3, p.cid);
        }
      }
      break;
    }
    case 'flame_nova': {
      const radius = skill.radius * areaMul;
      fxOpts({ ty: 'nova', id: p.cid, x: r1(p.x), y: r1(p.y), r: r1(radius), col: skill.col, sk: 'flame_nova' });
      for (const m of monstersInRadius(zs, p.x, p.y, radius)) {
        const hit = rollHit(p, skill.ratio, m, {});
        damageMonster(g, zs, m, hit.amt, p, { crit: hit.crit, empowered: hit.empowered, col: skill.col, skill: skill.id, kind: 'aoe' });
        if (!m.dead) {
          if (!m.def.boss && !m.def.add) {
            const d = Math.max(1, dist(p.x, p.y, m.x, m.y));
            const [kx, ky] = collideCircle(zs.id, m.x + (m.x - p.x) / d * skill.knockback, m.y + (m.y - p.y) / d * skill.knockback, m.radius * 0.7);
            m.x = kx; m.y = ky;
          }
          applyMonsterDot(g, zs, m, 'burn', hit.amt * skill.burn, 3, p.cid);
        }
      }
      fxOpts({ ty: 'boom', x: r1(p.x), y: r1(p.y), r: r1(radius), col: skill.col, sk: 'flame_nova' });
      break;
    }
    case 'blink': {
      const ox = p.x, oy = p.y;
      let lx = ox, ly = oy;
      for (let s = 0; s < skill.dist; s += 12) {
        const tx = lx + dx * 12, ty = ly + dy * 12;
        const [nx, ny] = collideCircle(zs.id, tx, ty, 16);
        if (Math.hypot(nx - tx, ny - ty) > 1.5) break;
        lx = nx; ly = ny;
      }
      p.x = lx; p.y = ly;
      p.buffs = p.buffs.filter(b => b.id !== 'slow');
      fxOpts({ ty: 'blink', id: p.cid, x0: r1(ox), y0: r1(oy), x1: r1(lx), y1: r1(ly), col: skill.col });
      const radius = skill.radius * areaMul;
      for (const m of monstersInRadius(zs, ox, oy, radius)) {
        const hit = rollHit(p, skill.ratio, m, {});
        damageMonster(g, zs, m, hit.amt, p, { crit: hit.crit, empowered: hit.empowered, col: skill.col, skill: skill.id, kind: 'aoe' });
      }
      fxOpts({ ty: 'boom', x: r1(ox), y: r1(oy), r: r1(radius), col: skill.col, sk: 'blink' });
      break;
    }
    case 'meteor': {
      const [tx, ty] = clampAimTarget(p, msg, skill.range);
      const radius = skill.radius * areaMul;
      const delay = skill.delay * 1000;
      tele(g, zs, { kind: 'circle', x: tx, y: ty, r: radius, dur: skill.delay, t: skill.delay, dmg: 0, owner: p.cid, col: '#ffb35c', src: 'p' });
      fxOpts({ ty: 'meteorCast', id: p.cid, x: r1(tx), y: r1(ty), r: r1(radius), col: skill.col, dur: skill.delay });
      const zoneId = zs.id;
      schedule(g, zs, delay, () => {
        const z2 = g.zones[zoneId];
        if (!z2 || !p.online || p.zone !== zoneId) return;
        fxOpts({ ty: 'meteorHit', x: r1(tx), y: r1(ty), r: r1(radius), col: skill.col });
        for (const m of monstersInRadius(z2, tx, ty, radius)) {
          const hit = rollHit(p, skill.ratio, m, {});
          damageMonster(g, z2, m, hit.amt, p, { crit: hit.crit, empowered: hit.empowered, col: skill.col, skill: skill.id, kind: 'aoe' });
          if (!m.dead) applyMonsterDot(g, z2, m, 'burn', hit.amt * skill.burn, 4, p.cid);
        }
        createPool(g, z2, { k: 'fire', x: tx, y: ty, r: radius * 0.82, dur: 4, dps: st.power * 0.35, srcCid: p.cid, owner: 'p', col: '#ff8a3d' });
      });
      break;
    }
    case 'dawnfall': {
      const [tx, ty] = clampAimTarget(p, msg, skill.range);
      const radius = skill.radius * areaMul;
      fxOpts({ ty: 'dawnCast', id: p.cid, x: r1(tx), y: r1(ty), r: 290, col: skill.col });
      const pts = [{ x: tx, y: ty }];
      for (let i = 0; i < 4; i++) {
        const a = p.dir + i * Math.PI / 2 + 0.35;
        let [px, py] = collideCircle(zs.id, tx + Math.cos(a) * 108, ty + Math.sin(a) * 108, 10);
        pts.push({ x: px, y: py });
      }
      const zoneId = zs.id;
      pts.forEach((pt, i) => {
        const d = 0.32 + i * 0.14;
        tele(g, zs, { kind: 'circle', x: pt.x, y: pt.y, r: radius, dur: d, t: d, dmg: 0, owner: p.cid, col: '#ffe08c', src: 'p' });
        schedule(g, zs, d * 1000, () => {
          const z2 = g.zones[zoneId];
          if (!z2 || !p.online || p.zone !== zoneId) return;
          fxOpts({ ty: 'dawnHit', x: r1(pt.x), y: r1(pt.y), r: r1(radius), col: skill.col, idx: i });
          for (const m of monstersInRadius(z2, pt.x, pt.y, radius)) {
            const hit = rollHit(p, skill.ratio, m, {});
            damageMonster(g, z2, m, hit.amt, p, { crit: hit.crit, empowered: hit.empowered, col: skill.col, skill: skill.id, kind: 'aoe' });
            if (!m.dead) applyMonsterDot(g, z2, m, 'burn', hit.amt * 0.25, 3, p.cid);
          }
        });
      });
      break;
    }
    case 'venom_edge': {
      addProjectile(g, zs, {
        ownerType: 'p', ownerId: p.cid, skill: 'venom_edge', x: p.x + dx * 20, y: p.y + dy * 20,
        vx: dx * skill.speed, vy: dy * skill.speed, life: skill.range / skill.speed, radius: 13,
        ratio: skill.ratio, col: skill.col, cls: p.cls, onHit: 'venomBurst'
      });
      break;
    }
    case 'fan_of_knives': {
      fxOpts({ ty: 'fan', id: p.cid, x: r1(p.x), y: r1(p.y), d: r2(p.dir), arc: skill.arc, range: skill.range, col: skill.col });
      for (const m of arcTargets(zs, p, p.dir, skill.range, skill.arc)) {
        const hit = rollHit(p, skill.ratio, m, {});
        damageMonster(g, zs, m, hit.amt, p, { crit: hit.crit, empowered: hit.empowered, col: skill.col, skill: skill.id, kind: 'cone' });
        if (!m.dead) applyMonsterDot(g, zs, m, 'bleed', hit.amt * skill.bleed, 4, p.cid);
      }
      break;
    }
    case 'shadowstep': {
      const ox = p.x, oy = p.y;
      let lx = ox, ly = oy;
      for (let s = 0; s < skill.dist; s += 12) {
        const tx = lx + dx * 12, ty = ly + dy * 12;
        const [nx, ny] = collideCircle(zs.id, tx, ty, 16);
        if (Math.hypot(nx - tx, ny - ty) > 1.5) break;
        lx = nx; ly = ny;
      }
      p.x = lx; p.y = ly;
      p.buffs = p.buffs.filter(b => b.id !== 'slow');
      p.invuln = Math.max(p.invuln || 0, 0.48);
      addBuff(g, p, { id: 'empower', t: 3.2, name: 'Empowered', dmgPct: 0.7, col: skill.col });
      fxOpts({ ty: 'shadowstep', id: p.cid, x0: r1(ox), y0: r1(oy), x1: r1(lx), y1: r1(ly), col: skill.col });
      break;
    }
    case 'smoke_veil': {
      const radius = skill.radius * areaMul;
      createPool(g, zs, { k: 'smoke', x: p.x, y: p.y, r: radius, dur: skill.dur, dps: 0, srcCid: p.cid, owner: 'p', col: '#b9a6ff' });
      for (const a of playersInRadius(zs, p.x, p.y, radius + 24)) {
        addBuff(g, a, { id: 'evade', t: 4.6, name: 'Smoke Veil', evade: 0.3, movePct: 0.2, col: skill.col });
        emitFx(g, zs.id, { ty: 'buff', id: a.cid, x: r1(a.x), y: r1(a.y), col: skill.col, sk: 'smoke_veil' }, { srcBot: p.bot });
      }
      fxOpts({ ty: 'smoke', id: p.cid, x: r1(p.x), y: r1(p.y), r: r1(radius), col: skill.col });
      break;
    }
    case 'nightfall': {
      addBuff(g, p, { id: 'dance', t: skill.dur, name: 'Nightfall', col: skill.col });
      p.dance = { next: now + 60, count: 0, max: 9 };
      removeBuff(p, 'stun');
      // immediate first strike
      performDanceStrike(g, zs, p, now);
      fxOpts({ ty: 'nightfall', id: p.cid, x: r1(p.x), y: r1(p.y), col: skill.col });
      break;
    }
    default:
      break;
  }
  g.markDirty();
}

// ---------------------------------------------------------------------------
// Monster AI
// ---------------------------------------------------------------------------

function rageMul(m) { return m.enraged ? 1.2 : 1; }

function beginAct(m, act) {
  m.act = act;
  m.atkTimer = (act.t || 0.4) + (act.cd || 1.0);
}

function moveMonster(g, zs, m, dirx, diry, speed, dt) {
  // separation
  let sx = 0, sy = 0;
  for (const o of zs.monsters.values()) {
    if (o === m || o.dead) continue;
    const dx = m.x - o.x, dy = m.y - o.y;
    const d2 = dx * dx + dy * dy;
    const min = (m.radius + o.radius) * 0.85;
    if (d2 < min * min && d2 > 0.01) {
      const d = Math.sqrt(d2);
      sx += dx / d * (min - d) * 0.5; sy += dy / d * (min - d) * 0.5;
    }
  }
  const [nx, ny] = collideCircle(zs.id, m.x + dirx * speed * dt + sx * 0.5, m.y + diry * speed * dt + sy * 0.5, m.radius * 0.72);
  m.x = nx; m.y = ny;
}

function moveAway(g, zs, m, tx, ty, speed, dt, dirx, diry) {
  moveMonster(g, zs, m, dirx, diry, speed, dt);
}

function mStun(m) { return monBuff(m, 'stun') ? 1 : 0; }
function mSlow(m) { return monBuff(m, 'slow') ? monBuff(m, 'slow').slow : 0; }

function getTarget(zs, m) {
  if (!m.targetId) return null;
  const p = zs.players.get(m.targetId);
  if (!p || !p.online || !p.alive) return null;
  return p;
}

function findNearestPlayer(zs, m, range) {
  let best = null, bd = 1e9;
  const wall = Date.now();
  for (const p of zs.players.values()) {
    if (!p.online || !p.alive) continue;
    if (p.arriveGrace && wall < p.arriveGrace) continue;
    const d = dist(m.x, m.y, p.x, p.y);
    if (d < bd && d <= range) { bd = d; best = p; }
  }
  return best;
}

function resolveMonsterAct(g, zs, m, act, now) {
  const def = m.def;
  const target = getTarget(zs, m);
  const rage = rageMul(m);
  switch (act.ty) {
    case 'strike': {
      if (target && dist(m.x, m.y, target.x, target.y) <= (act.range || 64) + 14) {
        const d = Math.max(1, dist(m.x, m.y, target.x, target.y));
        const [nx, ny] = collideCircle(zs.id, m.x + (target.x - m.x) / d * 16, m.y + (target.y - m.y) / d * 16, m.radius * 0.7);
        m.x = nx; m.y = ny;
        applyDamageToPlayer(g, target, m.dmg * (act.mult || 1) * rage, m, { melee: true, col: '#ffb08a' });
        emitFx(g, zs.id, { ty: 'mSlash', x: r1(m.x), y: r1(m.y), d: r2(m.dir), range: 64, col: '#ff8a6a' }, { srcBot: m.id ? true : false });
      }
      break;
    }
    case 'slam': {
      const r = act.r || 84;
      emitFx(g, zs.id, { ty: 'boom', x: r1(act.tx), y: r1(act.ty), r, col: '#ff8a5a', enemy: true });
      for (const p of zs.players.values()) {
        if (p.online && p.alive && dist(p.x, p.y, act.tx, act.ty) <= r) applyDamageToPlayer(g, p, m.dmg * 1.15 * rage, m, { melee: false, col: '#ff8a6a' });
      }
      break;
    }
    case 'spore': {
      const fromX = m.x, fromY = m.y;
      const dx = act.tx - fromX, dy = act.ty - fromY;
      const d = Math.hypot(dx, dy) || 1;
      addProjectile(g, zs, {
        ownerType: 'm', ownerId: m.id, skill: 'spore', x: fromX, y: fromY, vx: dx / d * 330, vy: dy / d * 330,
        life: 1.9, radius: 11, dmg: m.dmg * 0.95 * rage, col: '#9be86a', ownerMonsterId: m.id,
        poolOnHit: { k: 'poison', r: 74, dur: 3, dps: 5.5 }
      });
      break;
    }
    case 'pounce': {
      const x0 = m.x, y0 = m.y;
      let lx = x0, ly = y0;
      for (let s = 0; s < (act.len || 240); s += 14) {
        const nx0 = lx + Math.cos(act.dir) * 14, ny0 = ly + Math.sin(act.dir) * 14;
        const [nx, ny] = collideCircle(zs.id, nx0, ny0, m.radius * 0.72);
        if (Math.hypot(nx - nx0, ny - ny0) > 1.5) break;
        lx = nx; ly = ny;
      }
      m.x = lx; m.y = ly;
      for (const p of zs.players.values()) {
        if (p.online && p.alive && distToSegment(p.x, p.y, x0, y0, lx, ly) <= 46 + 6) {
          applyDamageToPlayer(g, p, m.dmg * 1.05 * rage, m, { melee: true, col: '#ff8a6a' });
          if (p.alive) applyPlayerDot(g, p, 'bleed', m.dmg * 0.42 * rage, 3, m);
        }
      }
      emitFx(g, zs.id, { ty: 'enemyDash', x0: r1(x0), y0: r1(y0), x1: r1(lx), y1: r1(ly), col: '#9be86a' });
      break;
    }
    case 'leap': {
      let [lx, ly] = collideCircle(zs.id, act.tx, act.ty, m.radius * 0.72);
      m.x = lx; m.y = ly;
      for (const p of zs.players.values()) {
        if (p.online && p.alive && dist(p.x, p.y, lx, ly) <= 74) {
          applyDamageToPlayer(g, p, m.dmg * 0.85 * rage, m, { melee: true, col: '#ff8a6a' });
          if (p.alive) applyPlayerDot(g, p, 'bleed', m.dmg * 0.4 * rage, 3, m);
        }
      }
      emitFx(g, zs.id, { ty: 'boom', x: r1(lx), y: r1(ly), r: 68, col: '#ff8a5a', enemy: true });
      break;
    }
    case 'charge': {
      const x0 = m.x, y0 = m.y;
      let lx = x0, ly = y0;
      for (let s = 0; s < (act.len || 430); s += 16) {
        const nx0 = lx + Math.cos(act.dir) * 16, ny0 = ly + Math.sin(act.dir) * 16;
        const [nx, ny] = collideCircle(zs.id, nx0, ny0, m.radius * 0.72);
        if (Math.hypot(nx - nx0, ny - ny0) > 1.5) break;
        lx = nx; ly = ny;
      }
      m.x = lx; m.y = ly;
      for (const p of zs.players.values()) {
        if (p.online && p.alive && distToSegment(p.x, p.y, x0, y0, lx, ly) <= 56) {
          applyDamageToPlayer(g, p, m.dmg * 1.0 * rage, m, { melee: true, col: '#ff8a4a' });
        }
      }
      for (let i = 0; i < 3; i++) {
        const f = (i + 0.6) / 3;
        createPool(g, zs, { k: 'fire', x: x0 + (lx - x0) * f, y: y0 + (ly - y0) * f, r: 42, dur: 2.6, dps: 6, srcCid: null, owner: 'm', col: '#ff7b3a' });
      }
      emitFx(g, zs.id, { ty: 'enemyDash', x0: r1(x0), y0: r1(y0), x1: r1(lx), y1: r1(ly), col: '#ff8a4a' });
      break;
    }
    case 'swipe': {
      for (const p of zs.players.values()) {
        if (!p.online || !p.alive) continue;
        const d = dist(m.x, m.y, p.x, p.y);
        if (d <= 92 && Math.abs(angleDiff(Math.atan2(p.y - m.y, p.x - m.x), act.dir)) <= 1.15) {
          applyDamageToPlayer(g, p, m.dmg * 0.82 * rage, m, { melee: true, col: '#ff8a4a' });
        }
      }
      emitFx(g, zs.id, { ty: 'mSlash', x: r1(m.x), y: r1(m.y), d: r2(act.dir), range: 92, col: '#ff8a4a' });
      break;
    }
    case 'cleave': {
      for (const p of zs.players.values()) {
        if (!p.online || !p.alive) continue;
        const d = dist(m.x, m.y, p.x, p.y);
        const tol = (act.arc || 2.1) / 2 + Math.atan2(12, Math.max(20, d));
        if (d <= (act.len || 128) + 10 && Math.abs(angleDiff(Math.atan2(p.y - m.y, p.x - m.x), act.dir)) <= tol) {
          applyDamageToPlayer(g, p, m.dmg * 1.25 * rage, m, { melee: true, col: '#ff7a5a' });
        }
      }
      emitFx(g, zs.id, { ty: 'mSlash', x: r1(m.x), y: r1(m.y), d: r2(act.dir), range: 132, col: '#ff7a5a', big: true });
      break;
    }
    case 'volley': {
      const dx = act.tx - m.x, dy = act.ty - m.y;
      const base = Math.atan2(dy, dx);
      for (const off of [-0.24, 0, 0.24]) {
        addProjectile(g, zs, {
          ownerType: 'm', ownerId: m.id, skill: 'feather', x: m.x, y: m.y,
          vx: Math.cos(base + off) * 410, vy: Math.sin(base + off) * 410, life: 1.15, radius: 9,
          dmg: m.dmg * 0.62 * rage, col: '#d8d2e0', ownerMonsterId: m.id
        });
      }
      break;
    }
    case 'wraithVolley': {
      for (const off of [-0.4, -0.2, 0, 0.2, 0.4]) {
        const a = act.dir + off;
        addProjectile(g, zs, {
          ownerType: 'm', ownerId: m.id, skill: 'wraithbolt', x: m.x, y: m.y,
          vx: Math.cos(a) * 370, vy: Math.sin(a) * 370, life: 1.15, radius: 10,
          dmg: m.dmg * 0.5 * rage, col: '#ff5d7a', ownerMonsterId: m.id
        });
      }
      break;
    }
    case 'heal': {
      const a = act.targetMid ? zs.monsters.get(act.targetMid) : null;
      if (a && !a.dead && a !== m && dist(a.x, a.y, m.x, m.y) <= 480) {
        const amt = Math.round(a.maxHp * 0.14);
        a.hp = Math.min(a.maxHp, a.hp + amt);
        emitFx(g, zs.id, { ty: 'healBeam', x0: r1(m.x), y0: r1(m.y), x1: r1(a.x), y1: r1(a.y), id: a.id, amt, col: '#ffb35c' });
      }
      break;
    }
    case 'pillar': {
      emitFx(g, zs.id, { ty: 'boom', x: r1(act.tx), y: r1(act.ty), r: 84, col: '#ff7b3a', enemy: true });
      for (const p of zs.players.values()) {
        if (p.online && p.alive && dist(p.x, p.y, act.tx, act.ty) <= 84) applyDamageToPlayer(g, p, m.dmg * 0.95 * rage, m, { col: '#ff7b3a' });
      }
      createPool(g, zs, { k: 'fire', x: act.tx, y: act.ty, r: 70, dur: 2.2, dps: 6, srcCid: null, owner: 'm', col: '#ff7b3a' });
      break;
    }
    case 'beam': {
      const ex = m.x + Math.cos(act.dir) * (act.len || 560), ey = m.y + Math.sin(act.dir) * (act.len || 560);
      for (const p of zs.players.values()) {
        if (p.online && p.alive && distToSegment(p.x, p.y, m.x, m.y, ex, ey) <= 30) applyDamageToPlayer(g, p, m.dmg * 1.0 * rage, m, { col: '#ff9a6a' });
      }
      emitFx(g, zs.id, { ty: 'beamEnemy', x0: r1(m.x), y0: r1(m.y), x1: r1(ex), y1: r1(ey), w: 48, col: '#ff9a6a' });
      break;
    }
    case 'chop': {
      const cx = m.x + Math.cos(act.dir) * 52, cy = m.y + Math.sin(act.dir) * 52;
      for (const p of zs.players.values()) {
        if (p.online && p.alive && dist(p.x, p.y, cx, cy) <= 76) applyDamageToPlayer(g, p, m.dmg * 0.8 * rage, m, { melee: true, col: '#ff9a6a' });
      }
      emitFx(g, zs.id, { ty: 'boom', x: r1(cx), y: r1(cy), r: 62, col: '#ff9a6a', enemy: true });
      break;
    }
    case 'golemSlam': {
      emitFx(g, zs.id, { ty: 'boom', x: r1(act.tx), y: r1(act.ty), r: 122, col: '#ff7b3a', enemy: true });
      for (const p of zs.players.values()) {
        if (p.online && p.alive && dist(p.x, p.y, act.tx, act.ty) <= 124) applyDamageToPlayer(g, p, m.dmg * 1.0 * rage, m, { col: '#ff7b3a' });
      }
      createPool(g, zs, { k: 'molten', x: act.tx, y: act.ty, r: 86, dur: 3.2, dps: 9, srcCid: null, owner: 'm', col: '#ff6a2a' });
      break;
    }
    default: break;
  }
}

function updateMonsterAI(g, zs, m, dt, now) {
  const def = m.def;
  if (mStun(m)) return;
  const target = getTarget(zs, m);
  if (!target) {
    // acquire new target
    const aggroR = def.add ? 900 : def.aggro * (m.elite ? 1.15 : 1);
    const found = findNearestPlayer(zs, m, aggroR);
    if (!found) {
      m.act = null;
      goHome(g, zs, m, dt);
      return;
    }
    m.targetId = found.cid;
  }
  const tgt = getTarget(zs, m);
  if (!tgt) { m.targetId = null; return; }
  // leash
  if (dist(tgt.x, tgt.y, m.homeX, m.homeY) > 1050 || dist(m.x, m.y, tgt.x, tgt.y) > 980) {
    m.targetId = null; m.act = null; clearTelegraphsByOwner(g, zs, m.id);
    return;
  }
  const slow = mSlow(m);
  const slowMul = Math.max(0.3, 1 - slow);
  const rage = rageMul(m);
  // resolve active windup
  if (m.act) {
    m.act.t -= dt;
    if (m.act.t <= 0) {
      const act = m.act;
      m.act = null;
      resolveMonsterAct(g, zs, m, act, now);
      m.atkTimer = Math.max(0.25, (act.cd || 1.0) * (m.enraged ? 0.8 : 1) * rand(0.9, 1.12));
    }
    return;
  }
  m.atkTimer -= dt * (1 - slow * 0.35);
  const dx = tgt.x - m.x, dy = tgt.y - m.y;
  const d = Math.max(1, Math.hypot(dx, dy));
  const ux = dx / d, uy = dy / d;
  m.dir = Math.atan2(uy, ux);
  const sp = m.speed * slowMul;
  const zsId = zs.id;

  switch (def.ai) {
    case 'skitter': {
      if (d > def.attackRange + 2) {
        const orbit = Math.sin(now * 0.0055 + m.seed) * 0.6;
        const ca = Math.cos(orbit), sa = Math.sin(orbit);
        moveMonster(g, zs, m, ux * ca - uy * sa, ux * sa + uy * ca, sp, dt);
      } else if (m.atkTimer <= 0) {
        beginAct(m, { ty: 'strike', t: 0.18, cd: def.attackCd, range: 60, mult: 0.9 });
      }
      break;
    }
    case 'thrall': {
      if (m.atkTimer <= 0 && d <= 130) {
        const r = 84;
        tele(g, zs, { kind: 'circle', x: tgt.x, y: tgt.y, r, dur: 0.8, t: 0.8, dmg: 0, owner: m.id, col: '#ff7a4a' });
        beginAct(m, { ty: 'slam', t: 0.8, cd: def.attackCd, tx: tgt.x, ty: tgt.y, r });
      } else if (d > 62) moveMonster(g, zs, m, ux, uy, sp, dt);
      break;
    }
    case 'sporeling': {
      if (m.atkTimer <= 0 && d <= 380) {
        tele(g, zs, { kind: 'circle', x: tgt.x, y: tgt.y, r: 46, dur: 0.45, t: 0.45, dmg: 0, owner: m.id, col: '#e8c85a' });
        beginAct(m, { ty: 'spore', t: 0.5, cd: def.attackCd, tx: tgt.x, ty: tgt.y });
      } else if (d < 195) moveMonster(g, zs, m, -ux, -uy, sp * 1.1, dt);
      else if (d > 350) moveMonster(g, zs, m, ux, uy, sp, dt);
      else moveMonster(g, zs, m, -uy * m.orbitDir, ux * m.orbitDir, sp * 0.55, dt);
      break;
    }
    case 'stalker': {
      if (m.atkTimer <= 0 && d <= 360 && d >= 55) {
        const dir = Math.atan2(dy, dx);
        tele(g, zs, { kind: 'line', x: m.x, y: m.y, dir, len: 240, w: 44, dur: 0.5, t: 0.5, dmg: 0, owner: m.id, col: '#ff8a6a' });
        beginAct(m, { ty: 'pounce', t: 0.5, cd: def.attackCd, dir, len: 240 });
      } else if (d > 210) moveMonster(g, zs, m, ux, uy, sp, dt);
      else {
        // circle target
        const ca = Math.cos(m.orbitDir * 1.35), sa = Math.sin(m.orbitDir * 1.35);
        moveMonster(g, zs, m, ux * ca - uy * sa, ux * sa + uy * ca, sp * 0.9, dt);
      }
      break;
    }
    case 'hound': {
      if (m.atkTimer <= 0 && d <= 285 && d >= 55) {
        tele(g, zs, { kind: 'circle', x: tgt.x, y: tgt.y, r: 62, dur: 0.5, t: 0.5, dmg: 0, owner: m.id, col: '#ff7a4a' });
        beginAct(m, { ty: 'leap', t: 0.5, cd: def.attackCd, tx: tgt.x, ty: tgt.y });
      } else if (d > def.attackRange) moveMonster(g, zs, m, ux, uy, sp, dt);
      else if (m.atkTimer <= 0) beginAct(m, { ty: 'strike', t: 0.22, cd: def.attackCd, range: 64, mult: 0.85 });
      break;
    }
    case 'wickerman': {
      m.chargeTimer -= dt;
      if (m.atkTimer <= 0 && m.chargeTimer <= 0 && d >= 115 && d <= 430) {
        const dir = Math.atan2(dy, dx);
        tele(g, zs, { kind: 'line', x: m.x, y: m.y, dir, len: 430, w: 58, dur: 0.75, t: 0.75, dmg: 0, owner: m.id, col: '#ff8a4a' });
        beginAct(m, { ty: 'charge', t: 0.75, cd: def.attackCd * 0.85, dir, len: 430 });
        m.chargeTimer = 4.2;
      } else if (d > 78) moveMonster(g, zs, m, ux, uy, sp, dt);
      else if (m.atkTimer <= 0) {
        tele(g, zs, { kind: 'circle', x: m.x + ux * 46, y: m.y + uy * 46, r: 58, dur: 0.4, t: 0.4, dmg: 0, owner: m.id, col: '#ff8a4a' });
        beginAct(m, { ty: 'swipe', t: 0.42, cd: def.attackCd, dir: Math.atan2(dy, dx) });
      }
      break;
    }
    case 'reaver': {
      if (m.atkTimer <= 0 && d <= 150) {
        const dir = Math.atan2(dy, dx);
        tele(g, zs, { kind: 'cone', x: m.x, y: m.y, dir, arc: 2.1, len: 132, dur: 0.65, t: 0.65, dmg: 0, owner: m.id, col: '#ff6a5a' });
        beginAct(m, { ty: 'cleave', t: 0.65, cd: def.attackCd, dir, arc: 2.1, len: 128 });
      } else if (d > 82) moveMonster(g, zs, m, ux, uy, sp, dt);
      break;
    }
    case 'rook': {
      if (m.atkTimer <= 0 && d <= 420) {
        beginAct(m, { ty: 'volley', t: 0.45, cd: def.attackCd, tx: tgt.x, ty: tgt.y });
      } else if (d < 170) moveMonster(g, zs, m, -ux, -uy, sp * 1.3, dt);
      else if (d > 355) moveMonster(g, zs, m, ux, uy, sp, dt);
      else moveMonster(g, zs, m, -uy * m.orbitDir, ux * m.orbitDir, sp * 0.6, dt);
      break;
    }
    case 'wraith': {
      if (m.atkTimer <= 0) {
        const a = rand(0, Math.PI * 2), rad = rand(205, 270);
        const [nx, ny] = collideCircle(zsId, tgt.x + Math.cos(a) * rad, tgt.y + Math.sin(a) * rad, 20);
        emitFx(g, zsId, { ty: 'wraithBlink', x0: r1(m.x), y0: r1(m.y), x1: r1(nx), y1: r1(ny), col: '#ff6a8a' });
        m.x = nx; m.y = ny;
        m.invuln = 0.35;
        const dir = Math.atan2(tgt.y - ny, tgt.x - nx);
        m.dir = dir;
        beginAct(m, { ty: 'wraithVolley', t: 0.55, cd: def.attackCd, dir });
      } else if (d > 330) moveMonster(g, zs, m, ux, uy, sp, dt);
      else if (d < 150) moveMonster(g, zs, m, -ux, -uy, sp * 1.1, dt);
      else moveMonster(g, zs, m, -uy * m.orbitDir, ux * m.orbitDir, sp * 0.6, dt);
      break;
    }
    case 'acolyte': {
      if (m.atkTimer <= 0) {
        let injured = null, low = 0.72;
        for (const o of zs.monsters.values()) {
          if (o === m || o.dead || o.def.boss || o.def.add || o.hp <= 0) continue;
          const d2 = dist(o.x, o.y, m.x, m.y);
          if (d2 > 440) continue;
          const ratio = o.hp / o.maxHp;
          if (ratio < low) { low = ratio; injured = o; }
        }
        m.healFlip = !m.healFlip;
        if (injured && (m.healFlip || low < 0.4)) {
          emitFx(g, zsId, { ty: 'castBeam', x0: r1(m.x), y0: r1(m.y), x1: r1(injured.x), y1: r1(injured.y), col: '#ffb35c' });
          beginAct(m, { ty: 'heal', t: 0.45, cd: def.attackCd * 0.8, targetMid: injured.id });
        } else {
          tele(g, zs, { kind: 'circle', x: tgt.x, y: tgt.y, r: 82, dur: 0.8, t: 0.8, dmg: 0, owner: m.id, col: '#ff7a4a' });
          beginAct(m, { ty: 'pillar', t: 0.8, cd: def.attackCd, tx: tgt.x, ty: tgt.y });
        }
      } else if (d < 215) moveMonster(g, zs, m, -ux, -uy, sp * 1.05, dt);
      else if (d > 400) moveMonster(g, zs, m, ux, uy, sp, dt);
      else moveMonster(g, zs, m, -uy * m.orbitDir, ux * m.orbitDir, sp * 0.5, dt);
      break;
    }
    case 'sentinel': {
      m.beamTimer -= dt;
      if (m.atkTimer <= 0 && m.beamTimer <= 0 && d <= 540) {
        const dir = Math.atan2(dy, dx);
        tele(g, zs, { kind: 'line', x: m.x, y: m.y, dir, len: 560, w: 48, dur: 0.95, t: 0.95, dmg: 0, owner: m.id, col: '#ff9a6a' });
        beginAct(m, { ty: 'beam', t: 0.95, cd: 1.1, dir, len: 560 });
        m.beamTimer = 4.7;
      } else if (m.atkTimer <= 0 && d <= 125) {
        const dir = Math.atan2(dy, dx);
        tele(g, zs, { kind: 'circle', x: m.x + ux * 50, y: m.y + uy * 50, r: 58, dur: 0.45, t: 0.45, dmg: 0, owner: m.id, col: '#ff9a6a' });
        beginAct(m, { ty: 'chop', t: 0.47, cd: def.attackCd, dir });
      } else if (d > 88) moveMonster(g, zs, m, ux, uy, sp, dt);
      break;
    }
    case 'golem': {
      if (m.atkTimer <= 0 && d <= 155) {
        tele(g, zs, { kind: 'circle', x: tgt.x, y: tgt.y, r: 120, dur: 0.95, t: 0.95, dmg: 0, owner: m.id, col: '#ff6a3a' });
        beginAct(m, { ty: 'golemSlam', t: 0.95, cd: def.attackCd, tx: tgt.x, ty: tgt.y });
      } else if (d > 76) moveMonster(g, zs, m, ux, uy, sp, dt);
      break;
    }
    default: break;
  }
}

function goHome(g, zs, m, dt) {
  const d = dist(m.x, m.y, m.homeX, m.homeY);
  if (d > 26) {
    const ux = (m.homeX - m.x) / d, uy = (m.homeY - m.y) / d;
    moveMonster(g, zs, m, ux, uy, m.speed * 0.65, dt);
    m.dir = Math.atan2(uy, ux);
  }
  if (m.hp < m.maxHp) m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.12 * dt);
  m.targetId = null;
}

// ---------------------------------------------------------------------------
// Boss
// ---------------------------------------------------------------------------

function zoneAlivePlayers(zs) {
  const out = [];
  for (const p of zs.players.values()) if (p.online && p.alive) out.push(p);
  return out;
}

function startBossPhase(g, zs, m, phase, now) {
  m.phase = phase;
  m.bt.trans = 2.2;
  m.bt.slam = 1.4; m.bt.volley = 2.8; m.bt.pools = 2.4; m.bt.beams = 4.2; m.bt.adds = 8.0;
  m.bt.immuneFlash = 0;
  clearTelegraphsByOwner(g, zs, m.id);
  m.act = null;
  // remove remaining blooms at phase 3
  if (phase === 3) {
    for (const [id, o] of Array.from(zs.monsters.entries())) {
      if (!o.dead && o.ty === 'blight_bloom') {
        o.dead = true; zs.monsters.delete(id);
        emitFx(g, zs.id, { ty: 'bloomPop', x: r1(o.x), y: r1(o.y) });
      }
    }
  }
  if (phase === 2) {
    const pts = [[360, 330], [740, 330], [550, 235]];
    for (const [x, y] of pts) {
      const [bx, by] = collideCircle(zs.id, x, y, 30);
      const b = spawnMonster(g, zs, 'blight_bloom', bx, by, { collide: false, summonedByBoss: true, name: 'Blight Bloom' });
      if (b) { b.homeX = bx; b.homeY = by; b.targetId = null; b.campId = null; b.level = 8 + Math.max(0, zs.players.size - 3); }
    }
    emitFx(g, zs.id, { ty: 'bossPhase', ph: 2, x: r1(m.x), y: r1(m.y), name: m.name });
    g.broadcastWorld({ ch: 'sys', from: '', text: 'The Gloamroot blooms with blight! Destroy the Blight Blooms to break its ward.', tm: now, zone: zs.id });
  } else if (phase === 3) {
    emitFx(g, zs.id, { ty: 'bossPhase', ph: 3, x: r1(m.x), y: r1(m.y), name: m.name });
    g.broadcastWorld({ ch: 'sys', from: '', text: 'The Withering Crown awakens! The Gloamroot is enraged!', tm: now, zone: zs.id });
    // spawn adds
    for (let i = 0; i < 3; i++) {
      const a = i / 3 * Math.PI * 2 + 0.4;
      const [sx, sy] = collideCircle(zs.id, m.x + Math.cos(a) * 180, m.y + Math.sin(a) * 180, 20);
      const add = spawnMonster(g, zs, 'bog_skitter', sx, sy, { collide: false, summonedByBoss: true, hpMul: 2.4, dmgMul: 1.25, xpMul: 0.3, level: 9, name: 'Gloam Broodling' });
      if (add) add.targetId = null;
    }
  }
}

function bossSlam(g, zs, m, now, count, radius, delay, dmg) {
  const players = zoneAlivePlayers(zs);
  if (!players.length) return;
  const pts = [];
  const primary = pick(players);
  pts.push({ x: primary.x, y: primary.y });
  const others = players.filter(p => p !== primary);
  for (let i = 0; i < count - 1; i++) {
    if (others.length) pts.push({ x: others[i % others.length].x + rand(-22, 22), y: others[i % others.length].y + rand(-22, 22) });
    else pts.push({ x: primary.x + rand(-130, 130), y: primary.y + rand(-130, 130) });
  }
  for (const pt of pts) {
    const [x, y] = collideCircle(zs.id, pt.x, pt.y, 4);
    tele(g, zs, { kind: 'circle', x, y, r: radius, dur: delay, t: delay, dmg, owner: m.id, col: '#ff6a5a', cancelable: false });
  }
  emitFx(g, zs.id, { ty: 'bossSlamCast', x: r1(m.x), y: r1(m.y), col: '#ff6a5a' });
}

function bossVolley(g, zs, m, phase, now) {
  const count = phase === 3 ? 16 : phase === 2 ? 14 : 12;
  const base = rand(0, Math.PI * 2);
  const dmg = Math.round(14 * (1 + (phase - 1) * 0.25));
  for (let i = 0; i < count; i++) {
    const a = base + i / count * Math.PI * 2;
    addProjectile(g, zs, {
      ownerType: 'm', ownerId: m.id, skill: 'boss_spore', x: m.x + Math.cos(a) * 64, y: m.y + Math.sin(a) * 64,
      vx: Math.cos(a) * 258, vy: Math.sin(a) * 258, life: 4.1, radius: 13, dmg,
      col: phase === 3 ? '#ff9a4a' : '#8be36a', ownerMonsterId: m.id
    });
  }
  emitFx(g, zs.id, { ty: 'bossVolley', x: r1(m.x), y: r1(m.y), col: phase === 3 ? '#ff9a4a' : '#8be36a' });
}

function bossPools(g, zs, m, phase, now) {
  const count = phase === 3 ? 4 : 3;
  const players = zoneAlivePlayers(zs);
  const pts = [];
  if (players.length) {
    const p0 = pick(players);
    pts.push({ x: p0.x, y: p0.y });
    for (let i = 1; i < count; i++) {
      if (i < players.length && Math.random() < 0.6) pts.push({ x: players[i].x, y: players[i].y });
      else {
        const a = rand(0, Math.PI * 2), r = rand(80, 360);
        pts.push({ x: clamp(m.homeX + Math.cos(a) * r, 170, 930), y: clamp(m.homeY + Math.sin(a) * r, 170, 860) });
      }
    }
  }
  const dmg = Math.round(19 * (1 + (phase - 1) * 0.22));
  for (const pt of pts) {
    tele(g, zs, {
      kind: 'circle', x: pt.x, y: pt.y, r: 92, dur: phase === 3 ? 0.8 : 0.9, t: phase === 3 ? 0.8 : 0.9,
      dmg, owner: m.id, col: '#9be86a', cancelable: false, boss: true, pool: { k: 'poison', r: 82, dur: 3.0, dps: 7 * (1 + (phase - 1) * 0.2), boss: true }
    });
  }
}

function bossBeams(g, zs, m, phase, now) {
  const base = m.bt.beamAngle;
  const len = 560, w = 62;
  const dmg = Math.round(24 * (1 + (phase - 1) * 0.24));
  for (let k = 0; k < 4; k++) {
    const a = base + k * Math.PI / 2;
    tele(g, zs, { kind: 'line', x: m.x, y: m.y, dir: a, len, w, dur: phase === 3 ? 1.0 : 1.15, t: phase === 3 ? 1.0 : 1.15, dmg, owner: m.id, col: '#ff6a9a', cancelable: false });
  }
  m.bt.beamAngle = base + (phase === 3 ? 0.66 : 0.44);
  if (phase === 3) {
    // falling embers
    for (let i = 0; i < 5; i++) {
      const a = rand(0, Math.PI * 2), r = rand(90, 360);
      const x = clamp(m.homeX + Math.cos(a) * r, 170, 930), y = clamp(m.homeY + Math.sin(a) * r, 170, 880);
      tele(g, zs, { kind: 'circle', x, y, r: 72, dur: 0.92, t: 0.92, dmg: Math.round(22 * 1.3), owner: m.id, col: '#ff9a4a', cancelable: false });
    }
  }
  emitFx(g, zs.id, { ty: 'bossBeams', x: r1(m.x), y: r1(m.y), col: '#ff6a9a' });
}

function spawnBossAdds(g, zs, m, count, ty, boosted = 1.8) {
  let alive = 0;
  for (const o of zs.monsters.values()) if (!o.dead && o.summonedByBoss && o.ty === 'bog_skitter') alive++;
  if (alive >= 6) return;
  for (let i = 0; i < count; i++) {
    const a = rand(0, Math.PI * 2), r = rand(150, 210);
    const [sx, sy] = collideCircle(zs.id, m.x + Math.cos(a) * r, m.y + Math.sin(a) * r, 20);
    const add = spawnMonster(g, zs, ty, sx, sy, { collide: false, summonedByBoss: true, hpMul: boosted, dmgMul: 1.15, xpMul: 0.3, level: 9, name: ty === 'bog_skitter' ? 'Gloam Broodling' : 'Gloam Stalker', campId: null });
    if (add) add.targetId = null;
  }
  emitFx(g, zs.id, { ty: 'bossAdds', x: r1(m.x), y: r1(m.y), col: '#9be86a' });
  g.sendZoneChat(zs.id, { ch: 'sys', from: '', text: 'The Gloamroot calls its brood!', tm: Date.now() });
}

function updateBoss(g, zs, m, dt, now) {
  const bt = m.bt;
  if (!bt) return;
  if (m.buffs.some(b => b.id === 'stun') && bt.trans > 0) return;
  if (bt.trans > 0) {
    bt.trans -= dt;
    return;
  }
  const alive = zoneAlivePlayers(zs);
  if (!alive.length) {
    bt.noPlayer += dt;
    if (m.hp < m.maxHp) m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.05 * dt);
    if (bt.noPlayer > 2.5) {
      // full reset
      m.hp = m.maxHp;
      if (m.phase !== 1) {
        m.phase = 1;
        clearTelegraphsByOwner(g, zs, m.id);
        for (const [id, o] of Array.from(zs.monsters.entries())) {
          if (!o.dead && o.summonedByBoss) { o.dead = true; zs.monsters.delete(id); emitFx(g, zs.id, { ty: 'die', k: 'm', id, x: r1(o.x), y: r1(o.y), ty2: o.ty, elite: 0, name: o.name }); }
        }
        for (const [id, p2] of Array.from(zs.pools.entries())) if (p2.owner === 'm' || p2.boss) zs.pools.delete(id);
      }
      m.x = m.homeX; m.y = m.homeY; m.buffs = []; m.targetId = null; m.dotAcc = 0;
      bt.slam = 2.4; bt.volley = 4.2; bt.pools = 3.0; bt.beams = 5.5; bt.adds = 8.0; bt.bloom70 = false; bt.addsP3 = false;
      bt.noPlayer = 0;
      emitFx(g, zs.id, { ty: 'bossReset', x: r1(m.x), y: r1(m.y) });
    }
    return;
  }
  bt.noPlayer = 0;
  // phase transitions
  const pct = m.hp / m.maxHp;
  if (m.phase === 1 && pct <= 0.66) { startBossPhase(g, zs, m, 2, now); return; }
  if (m.phase === 2 && pct <= 0.33) { startBossPhase(g, zs, m, 3, now); return; }
  // target
  let tgt = getTarget(zs, m);
  if (!tgt) {
    tgt = findNearestPlayer(zs, m, 1200);
    if (tgt) m.targetId = tgt.cid;
  }
  const phase = m.phase;
  const dmgMul = 1 + (phase - 1) * 0.25;
  // timers
  bt.slam -= dt; bt.volley -= dt; bt.pools -= dt; bt.beams -= dt; bt.adds -= dt;
  // movement
  if (tgt) {
    const dx = tgt.x - m.x, dy = tgt.y - m.y, d = Math.max(1, Math.hypot(dx, dy));
    m.dir = Math.atan2(dy, dx);
    const maxR = 210;
    if (d > maxR) {
      const sp = m.speed * (phase === 3 ? 1.4 : 1) * Math.max(0.35, 1 - mSlow(m));
      const [nx, ny] = collideCircle(zs.id, m.x + dx / d * sp * dt, m.y + dy / d * sp * dt, 58);
      // stay within 260 of home
      if (dist(nx, ny, m.homeX, m.homeY) <= 260) { m.x = nx; m.y = ny; }
    }
  }
  // phase 1 add trigger at 80%
  if (phase === 1 && !bt.bloom70 && pct <= 0.8) {
    bt.bloom70 = true;
    spawnBossAdds(g, zs, m, 3, 'bog_skitter', 1.8);
  }
  if (bt.slam <= 0) {
    const count = phase === 3 ? 4 : phase === 2 ? 3 : 2;
    const radius = phase === 3 ? 108 : 112;
    const delay = phase === 3 ? 0.86 : 0.96;
    bossSlam(g, zs, m, now, count, radius, delay, Math.round(m.dmg * dmgMul * 1.0));
    bt.slam = phase === 3 ? 2.05 : phase === 2 ? 2.75 : 3.35;
  }
  if (bt.volley <= 0) {
    bossVolley(g, zs, m, phase, now);
    bt.volley = phase === 3 ? 5.4 : phase === 2 ? 6.6 : 7.8;
  }
  if (phase >= 2 && bt.pools <= 0) {
    bossPools(g, zs, m, phase, now);
    bt.pools = phase === 3 ? 3.3 : 4.3;
  }
  if (phase >= 2 && bt.beams <= 0) {
    bossBeams(g, zs, m, phase, now);
    bt.beams = phase === 3 ? 4.7 : 6.6;
  }
  if (bt.adds <= 0) {
    if (phase === 1) { spawnBossAdds(g, zs, m, 1, 'bog_skitter', 1.8); bt.adds = 13; }
    else if (phase === 2) { spawnBossAdds(g, zs, m, 2, 'bog_skitter', 1.9); bt.adds = 13; }
    else { spawnBossAdds(g, zs, m, 2, 'bog_skitter', 2.2); bt.adds = 11; }
  }
}

export function handleBossKill(g, zs, m, killer) {
  if (m.dead) return;
  m.dead = true; m.hp = 0;
  const now = Date.now();
  zs.monsters.delete(m.id);
  zs.bossId = null;
  clearTelegraphsByOwner(g, zs, m.id);
  for (const [id, p2] of Array.from(zs.pools.entries())) if (p2.boss) zs.pools.delete(id);
  for (const [id, o] of Array.from(zs.monsters.entries())) {
    if (!o.dead && o.summonedByBoss) {
      o.dead = true; zs.monsters.delete(id);
      emitFx(g, zs.id, { ty: 'die', k: 'm', id: o.id, x: r1(o.x), y: r1(o.y), ty2: o.ty, elite: 0, name: o.name });
    }
  }
  emitFx(g, zs.id, { ty: 'bossDie', x: r1(m.x), y: r1(m.y), name: m.name });
  const participants = zoneAlivePlayers(zs);
  // Include online contributors who are alive in zone (same as participants) - party members in zone too
  for (const cid of m.contributors || []) {
    const p = g.players.get(cid);
    if (p && p.online && p.zone === zs.id && p.alive && !participants.includes(p)) participants.push(p);
  }
  const names = [];
  for (const p of participants) {
    names.push(p.name);
    p.flags.bossKills = (p.flags.bossKills || 0) + 1;
    p.flags.kills = (p.flags.kills || 0) + 1;
    gainXp(g, p, 1100 * (p.partyId ? 1.1 : 1));
    if (p.alive && p.zone === zs.id) {
      // loot explosion
      const st = p.stats;
      const drops = [
        { minRarity: 4, luck: 140 },
        { minRarity: 3, luck: 120 },
        { minRarity: 2, luck: 80 }
      ];
      drops.forEach((d, i) => {
        const item = generateItem(Math.random, 11, p.cls, { minRarity: d.minRarity, luck: d.luck, magicFind: st.magicFind || 0 });
        const ang = (i / 3) * Math.PI * 2 + rand(-0.4, 0.4);
        const [lx, ly] = collideCircle(zs.id, m.x + Math.cos(ang) * rand(55, 115), m.y + Math.sin(ang) * rand(55, 115), 8);
        const loot = spawnLoot(g, zs, { k: 'i', x: lx, y: ly, ownerCid: p.cid, item, rar: item.rarity, name: item.name, slot: item.slot, art: item.art });
        fxTo(g, p, { ty: 'drop', x: r1(loot.x), y: r1(loot.y), rar: item.rarity });
      });
      // gold piles
      for (let i = 0; i < 3; i++) {
        const ang = rand(0, Math.PI * 2);
        const [lx, ly] = collideCircle(zs.id, m.x + Math.cos(ang) * rand(40, 100), m.y + Math.sin(ang) * rand(40, 100), 8);
        spawnLoot(g, zs, { k: 'g', x: lx, y: ly, ownerCid: p.cid, amt: Math.round(rand(70, 115) * (1 + (st.goldPct || 0))) });
      }
      spawnLoot(g, zs, { k: 'p', x: m.x + rand(-40, 40), y: m.y + rand(-40, 40), ownerCid: p.cid });
    }
    if (!p.bot) g.send(p, { t: 'victory', boss: 'The Gloamroot', loot: 3 });
  }
  g.broadcastWorld({ ch: 'sys', from: '', text: `The Gloamroot has fallen! ${names.join(', ') || 'A lone wayfarer'} brought the ancient root low.`, tm: now });
  g.markDirty();
  zs.respawns.push({ boss: true, at: now + (zs.def.bossRespawn || 75) * 1000 });
}

// ---------------------------------------------------------------------------
// Projectiles, telegraphs, pools, delayed, respawns, zone tick
// ---------------------------------------------------------------------------

function explodeVenom(g, zs, p, skill, cx, cy) {
  const radius = (skill.radius || 90) * (1 + (p.stats.areaPct || 0));
  emitFx(g, zs.id, { ty: 'boom', x: r1(cx), y: r1(cy), r: r1(radius), col: skill.col, sk: 'venom_edge' }, { srcBot: p.bot });
  for (const m of monstersInRadius(zs, cx, cy, radius)) {
    const hit = rollHit(p, skill.ratio, m, {});
    damageMonster(g, zs, m, hit.amt, p, { crit: hit.crit, empowered: hit.empowered, col: skill.col, skill: 'venom_edge', kind: 'aoe' });
    if (!m.dead) {
      applyMonsterDot(g, zs, m, 'poison', hit.amt * (skill.poison || 0.5), 5, p.cid);
      addMonsterSlow(g, m, 0.25, 3);
    }
  }
}

function tickProjectiles(g, zs, dt, now) {
  for (const pr of Array.from(zs.projectiles.values())) {
    const speed = Math.hypot(pr.vx, pr.vy);
    const steps = Math.max(1, Math.ceil(speed * dt / 16));
    const sdt = dt / steps;
    let remove = false;
    for (let s = 0; s < steps && !remove; s++) {
      const ox = pr.x, oy = pr.y;
      pr.x += pr.vx * sdt; pr.y += pr.vy * sdt;
      pr.life -= sdt;
      if (pr.life <= 0) { remove = true; break; }
      if (hitsObstacle(zs.id, pr.x, pr.y, 4)) {
        emitFx(g, zs.id, { ty: 'fizzle', x: r1(pr.x), y: r1(pr.y), col: pr.col });
        remove = true; break;
      }
      if (pr.ownerType === 'p') {
        const p = g.players.get(pr.ownerId);
        if (!p || !p.online || p.zone !== zs.id) { remove = true; break; }
        for (const m of zs.monsters.values()) {
          if (m.dead || pr.hitSet.has(m.id)) continue;
          if (dist(pr.x, pr.y, m.x, m.y) <= pr.radius + m.radius * 0.85) {
            if (pr.onHit === 'venomBurst') {
              const cls = getClass(p.cls);
              const skill = cls.skills.find(s => s.id === 'venom_edge');
              explodeVenom(g, zs, p, skill, pr.x, pr.y);
              pr.hitSet.add(m.id);
              remove = true; break;
            } else {
              const cls = getClass(p.cls);
              const skill = cls.skills.find(s => s.id === pr.skill);
              const ratio = pr.ratio || (skill ? skill.ratio : 1);
              const hit = rollHit(p, ratio, m, { projectile: true });
              damageMonster(g, zs, m, hit.amt, p, { crit: hit.crit, empowered: hit.empowered, col: pr.col, skill: pr.skill, kind: 'projectile' });
              pr.hitSet.add(m.id);
              if (!pr.pierce) { remove = true; break; }
            }
          }
        }
      } else {
        for (const p of Array.from(zs.players.values())) {
          if (!p.online || !p.alive) continue;
          if (dist(pr.x, pr.y, p.x, p.y) <= pr.radius + 15) {
            const srcM = pr.ownerMonsterId ? (zs.monsters.get(pr.ownerMonsterId) || { name: pr.ownerName || 'a monster', buffs: [], dead: true, def: {} }) : null;
            applyDamageToPlayer(g, p, pr.dmg, srcM, { col: pr.col });
            if (pr.poolOnHit && p.alive) {
              createPool(g, zs, Object.assign({ x: pr.x, y: pr.y, srcCid: null, owner: 'm' }, pr.poolOnHit));
            } else if (pr.poolOnHit) {
              createPool(g, zs, Object.assign({ x: pr.x, y: pr.y, srcCid: null, owner: 'm' }, pr.poolOnHit));
            }
            emitFx(g, zs.id, { ty: 'fizzle', x: r1(pr.x), y: r1(pr.y), col: pr.col });
            remove = true; break;
          }
        }
      }
    }
    if (remove) zs.projectiles.delete(pr.id);
  }
}

function tickTelegraphs(g, zs, dt, now) {
  for (const t of Array.from(zs.telegraphs.values())) {
    t.t -= dt;
    if (t.t > 0) continue;
    zs.telegraphs.delete(t.id);
    if (t.src === 'p') continue;
    // damage players
    if (t.dmg > 0) {
      for (const p of Array.from(zs.players.values())) {
        if (!p.online || !p.alive) continue;
        let hit = false;
        if (t.kind === 'circle') hit = dist(p.x, p.y, t.x, t.y) <= t.r + 4;
        else if (t.kind === 'line') {
          const ex = t.x + Math.cos(t.dir) * t.len, ey = t.y + Math.sin(t.dir) * t.len;
          hit = distToSegment(p.x, p.y, t.x, t.y, ex, ey) <= t.w / 2 + 6;
        } else if (t.kind === 'cone') {
          const d = dist(p.x, p.y, t.x, t.y);
          hit = d <= t.len + 10 && Math.abs(angleDiff(Math.atan2(p.y - t.y, p.x - t.x), t.dir)) <= t.arc / 2 + 0.06;
        }
        if (hit) applyDamageToPlayer(g, p, t.dmg, null, { col: t.col });
      }
    }
    if (t.pool) createPool(g, zs, Object.assign({ x: t.x, y: t.y, srcCid: null, owner: 'm', col: t.col }, t.pool));
  }
}

function tickPools(g, zs, dt, now) {
  for (const pool of Array.from(zs.pools.values())) {
    pool.t -= dt;
    if (pool.t <= 0) { zs.pools.delete(pool.id); continue; }
    const src = pool.srcCid ? getPlayer(g, pool.srcCid) : null;
    if (pool.k === 'fire' || pool.k === 'holy') {
      if (pool.dps > 0) {
        for (const m of Array.from(zs.monsters.values())) {
          if (m.dead) continue;
          if (dist(m.x, m.y, pool.x, pool.y) <= pool.r + m.radius * 0.5) {
            if (pool.k === 'holy' && (m.def.boss && m.bt && m.bt.trans > 0)) continue;
            damageMonster(g, zs, m, pool.dps * dt, src, { dot: true, silentFx: true, col: pool.col });
          }
        }
      }
      if (pool.k === 'holy') {
        for (const p of zs.players.values()) {
          if (p.online && p.alive && dist(p.x, p.y, pool.x, pool.y) <= pool.r) {
            p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.022 * dt);
          }
        }
      }
    } else if (pool.k === 'poison' || pool.k === 'molten') {
      for (const p of Array.from(zs.players.values())) {
        if (!p.online || !p.alive) continue;
        if (dist(p.x, p.y, pool.x, pool.y) <= pool.r) {
          const raw = pool.dps * dt;
          applyDamageToPlayer(g, p, raw, null, { dot: true, silent: true, silentFx: true, col: pool.col });
          if (p.alive) {
            p.poolAcc = (p.poolAcc || 0) + raw;
            p.poolFx = (p.poolFx ?? 0.3) - dt;
            if (p.poolFx <= 0) {
              emitFx(g, zs.id, { ty: 'hit', x: r1(p.x), y: r1(p.y - 42), amt: Math.max(1, Math.round(p.poolAcc)), tgt: p.cid, k: 'p', col: pool.col, dot: true }, { srcBot: p.bot });
              p.poolAcc = 0; p.poolFx = 0.5;
            }
          }
        }
      }
    } else if (pool.k === 'smoke') {
      for (const m of zs.monsters.values()) {
        if (m.dead || m.def.add) continue;
        if (dist(m.x, m.y, pool.x, pool.y) <= pool.r + m.radius * 0.4) {
          addMonsterSlow(g, m, 0.35, 0.35);
          addMonsterWeaken(g, m, 0.25, 0.35);
        }
      }
    }
  }
}

function tickDelayed(g, zs, now) {
  if (!zs.delayed.length) return;
  const due = zs.delayed.filter(d => d.at <= now);
  if (!due.length) return;
  zs.delayed = zs.delayed.filter(d => d.at > now);
  for (const d of due) { try { d.fn(); } catch (e) { console.error('delayed error', e); } }
}

function tickRespawns(g, zs, now) {
  for (let i = zs.respawns.length - 1; i >= 0; i--) {
    const r = zs.respawns[i];
    if (r.at > now) continue;
    if (r.boss) {
      zs.respawns.splice(i, 1);
      const boss = spawnBoss(g, zs);
      if (boss) g.broadcastWorld({ ch: 'sys', from: '', text: 'The Gloamroot stirs once more beneath the Cinder Reach. The Sanctum is open.', tm: now });
    } else if (r.campId) {
      let alive = 0;
      for (const o of zs.monsters.values()) if (!o.dead && o.campId === r.campId) alive++;
      if (alive > 0) { zs.respawns.splice(i, 1); continue; }
      const camp = zs.campDefs.get(r.campId);
      if (!camp) { zs.respawns.splice(i, 1); continue; }
      // delay if players are standing on the camp
      let blocked = false;
      for (const p of zs.players.values()) if (p.online && p.alive && dist(p.x, p.y, camp.x, camp.y) < 150) { blocked = true; break; }
      if (blocked) { r.at = now + 1500; continue; }
      zs.respawns.splice(i, 1);
      spawnCamp(g, zs, camp);
    }
  }
  // cleanup expired loot
  for (const l of Array.from(zs.loot.values())) if (l.expires <= now) zs.loot.delete(l.id);
  // cleanup very old telegraphs safety
  for (const t of Array.from(zs.telegraphs.values())) if (t.t < -2) zs.telegraphs.delete(t.id);
}

export function tickZoneCombat(g, zs, dt, now) {
  tickPlayers(g, zs, dt, now);
  // monsters
  for (const m of Array.from(zs.monsters.values())) {
    if (m.dead) continue;
    if (m.invuln > 0) m.invuln -= dt;
    // buffs
    let deadNow = false;
    for (let i = m.buffs.length - 1; i >= 0; i--) {
      const b = m.buffs[i];
      b.t -= dt;
      if (b.dps) {
        const src = b.srcCid ? getPlayer(g, b.srcCid) : getPlayer(g, m.lastHitBy);
        damageMonster(g, zs, m, b.dps * dt, src, { dot: true, silentFx: true, col: b.col });
        if (m.dead) { deadNow = true; break; }
      }
      if (b.t <= 0) m.buffs.splice(i, 1);
    }
    if (deadNow || m.dead) continue;
    if (m.dotAcc > 0.5) {
      m.dotFxT -= dt;
      if (m.dotFxT <= 0) {
        emitFx(g, zs.id, { ty: 'hit', x: r1(m.x), y: r1(m.y - 14 * m.scale), amt: Math.round(m.dotAcc), crit: false, tgt: m.id, k: 'm', dot: true, col: '#ffb070' });
        m.dotAcc = 0; m.dotFxT = 0.5;
      }
    }
    if (m.def.boss) updateBoss(g, zs, m, dt, now);
    else if (m.def.ai === 'bloom') { /* stationary */ }
    else updateMonsterAI(g, zs, m, dt, now);
  }
  tickProjectiles(g, zs, dt, now);
  tickTelegraphs(g, zs, dt, now);
  tickPools(g, zs, dt, now);
  tickDelayed(g, zs, now);
  tickRespawns(g, zs, now);
}

export { monBuff, getPlayer };
