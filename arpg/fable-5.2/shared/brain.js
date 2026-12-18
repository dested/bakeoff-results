// An autonomous player. Works only through G (client state) and G.act (the same actions a person's
// mouse and keyboard produce), so it runs identically in the Node bots and in the in-browser film.
import { CLASSES, SKILLS, MONSTERS, ST, PICKUP_R, INTERACT_R, INV_SIZE, MAX_FLASKS, FLASK_PRICE, MAX_RANK, TALENT_LEVELS, ZONES } from './defs.js';
import { mulberry32, losClear, boxBlocked, nearestOpen } from './util.js';
import { itemScore } from './items.js';

const RIVER_Y = 267, ABBEY_Y = 150;
const SAY = ['The fire holds.', 'Anyone for the Abbey?', 'Mind the bloats.', 'Selling. Back soon.', 'Good hunting.', 'Stay in the light.'];

export function createBrain(G, opts = {}) {
  const style = opts.style || 'bot';
  const film = style === 'film';
  const world = G.world;
  const act = G.act;
  const rnd = mulberry32((opts.seed || 1) * 7919 + 13);
  const B = { kills: 0, loot: 0, deaths: 0, trips: 0, mode: 'out', tick, stayNear: opts.stayNear || null, autoEquip: true, note: '' };

  let nextThink = 0, nextAdmin = 0, respawnAt = 0;
  let killsOut = 0, recallUntil = 0, recallTries = 0, townStep = 0, townWait = 0;
  let goal = null, lastMove = 0;                 // movement goal {x,y}
  let stuckT = 0, stuckX = 0, stuckY = 0, stuckN = 0;
  let camp = null; const visited = new Map();    // camp index -> time visited
  const badLoot = new Map();                     // loot id -> give-up time
  const dangers = [];                            // hostile telegraphs
  let eclipse = null;                            // {until, x, y}
  let invDirty = true, lastSay = 0, lootSince = 0, lootId = 0;
  let wantRevive = 0, dry = 0;
  let opener = [], openerUntil = 0;              // film: open each scene with the flashiest skills
  const OPENERS = { kindler: ['sunfall', 'lance', 'hearth', 'flare', 'sunfall'], warden: ['charge', 'quake', 'rally', 'whirl'], nightjar: ['mark', 'barrage', 'volley', 'snare'] };
  const leashA = ((opts.seed || 0) * 2.4) % 6.283;

  // ------------------------------------------------------------------ events
  G.on('ev', (ev) => {
    const now = G.now;
    switch (ev[0]) {
      case 'die':
        if (ev[2] === G.myId && ev[1] !== G.myId) { const e = G.entities.get(ev[1]); if (!e || e.k === 'm') { B.kills++; killsOut++; dry = 0; } }
        break;
      case 'pick': if (ev[2] === G.myId) B.loot++; break;
      case 'aoe': if (ev[7]) dangers.push({ s: 'c', x: ev[2], y: ev[3], r: ev[4], t0: now, hit: now + (ev[5] || 0), end: now + (ev[5] || 0) + Math.min(ev[6] || 0, 4) + 0.15 }); break;
      case 'cone': if (ev[8]) dangers.push({ s: 'k', x: ev[2], y: ev[3], dir: ev[4], arc: ev[5], r: ev[6], t0: now, hit: now + (ev[7] || 0), end: now + (ev[7] || 0) + 0.15 }); break;
      case 'line': if (ev[8]) dangers.push({ s: 'l', x: ev[2], y: ev[3], x2: ev[4], y2: ev[5], w: ev[6], t0: now, hit: now + (ev[7] || 0), end: now + (ev[7] || 0) + 0.15 }); break;
      case 'boss':
        if (ev[1] === 'eclipse') { const b = world.pois.braziers[ev[3] | 0]; if (b) eclipse = { until: now + (ev[2] || 5) + 0.3, x: b.x, y: b.y }; }
        else if (ev[1] === 'eclipse_end' || ev[1] === 'dead' || ev[1] === 'reset') eclipse = null;
        break;
      default: break;
    }
    if (dangers.length > 40) dangers.splice(0, dangers.length - 40);
  });
  G.on('dead', () => { B.deaths++; respawnAt = G.now + (film ? 7 : 3 + rnd() * 2); goal = null; });
  G.on('alive', () => { goal = null; recallUntil = 0; });
  G.on('inv', () => { invDirty = true; });
  G.on('pinv', (id) => { act.party('accept', id); });
  G.on('treq', (id) => { act.trade('decline', id); });
  G.on('join', () => { goal = null; camp = null; recallUntil = 0; townStep = 0; });
  G.on('film', (n) => { if (film && n > 0 && G.char) { opener = (OPENERS[G.char.cls] || []).slice(); openerUntil = G.now + 9; goal = null; } });

  // ------------------------------------------------------------------ helpers
  const me = () => G.me;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const hostile = (e) => e.k === 'm' && !e.dead && !(e.st & ST.DEAD);
  const mrad = (e) => (MONSTERS[e.t] ? MONSTERS[e.t].r : 0.45);
  const ready = (id) => act.canCast(id) === '';
  const hpFrac = () => { const m = me(); const mh = (G.char && G.char.stats && G.char.stats.hp) || m.mhp || 1; return m.hp / mh; };
  const bagCount = () => { let n = 0; if (G.inv && G.inv.items) for (const it of G.inv.items) if (it) n++; return n; };

  function go(x, y, now, force) {
    if (eclipse && Math.hypot(x - eclipse.x, y - eclipse.y) > 4.6) { if (Math.hypot(me().x - eclipse.x, me().y - eclipse.y) < 4.6) return; x = eclipse.x + 0.9; y = eclipse.y + 0.9; }
    const moved = !goal || Math.hypot(goal.x - x, goal.y - y) > 1.0;
    if (!force && !moved && act.isMoving() && now - lastMove < 0.9) return;
    if (!force && !moved && now - lastMove < 0.35) return;
    if (act.moveTo(x, y, { maxNodes: 2500 })) { goal = { x, y }; lastMove = now; }
  }
  function halt() { if (act.isMoving()) act.stop(); goal = null; }

  // long trips follow the road (the only way over the river and through the abbey wall)
  function roadIndex(y) { const r = world.road; let bi = 0, bd = 1e9; for (let i = 0; i < r.length; i++) { const d = Math.abs(r[i][1] - y); if (d < bd) { bd = d; bi = i; } } return bi; }
  function sideOf(y) { return y > RIVER_Y ? 0 : y > ABBEY_Y ? 1 : 2; }
  function travel(x, y, now) {
    const m = me();
    const far = Math.abs(y - m.y) > 34 || sideOf(y) !== sideOf(m.y) || (world.inTown(m.x, m.y) !== world.inTown(x, y));
    if (!far) { go(x, y, now); return; }
    const r = world.road; const i = roadIndex(m.y); const north = y < m.y;
    let j = Math.max(0, Math.min(r.length - 1, i + (north ? 3 : -3)));
    // not on the road yet: walk to it first
    if (Math.hypot(r[i][0] - m.x, r[i][1] - m.y) > 9) j = i;
    go(r[j][0], r[j][1], now);
  }

  function inDanger(d, x, y, pad) {
    if (d.s === 'c') return d.r <= 10 && Math.hypot(x - d.x, y - d.y) < d.r + pad;
    if (d.s === 'k') {
      const dx = x - d.x, dy = y - d.y, dd = Math.hypot(dx, dy); if (dd > d.r + pad) return false; if (dd < 0.8) return true;
      let a = Math.atan2(dy, dx) - d.dir; while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI;
      return Math.abs(a) < d.arc / 2 + 0.25;
    }
    const vx = d.x2 - d.x, vy = d.y2 - d.y, l2 = vx * vx + vy * vy || 1;
    let t = ((x - d.x) * vx + (y - d.y) * vy) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    return Math.hypot(x - (d.x + vx * t), y - (d.y + vy * t)) < d.w / 2 + pad;
  }
  function threatAt(x, y, now, pad) { for (const d of dangers) if (now < d.end && inDanger(d, x, y, pad)) return d; return null; }
  function escapePoint(d, now) {
    const m = me(); let base;
    if (d.s === 'c') base = Math.atan2(m.y - d.y, m.x - d.x);
    else if (d.s === 'k') { let a = Math.atan2(m.y - d.y, m.x - d.x) - d.dir; while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; base = d.dir + (a >= 0 ? 1 : -1) * Math.PI / 2; }
    else { const a = Math.atan2(d.y2 - d.y, d.x2 - d.x); const side = (m.x - d.x) * -(d.y2 - d.y) + (m.y - d.y) * (d.x2 - d.x); base = a + (side >= 0 ? 1 : -1) * Math.PI / 2; }
    if (!Number.isFinite(base)) base = rnd() * 6.283;
    let best = null, bs = 1e9;
    for (let k = 0; k < 10; k++) {
      const a = base + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.5;
      for (const len of [2.5, 4, 6, 8.5]) {
        const x = m.x + Math.cos(a) * len, y = m.y + Math.sin(a) * len;
        if (boxBlocked(world, x, y, 0.45) || threatAt(x, y, now, 0.7)) continue;
        const s = len + Math.ceil(k / 2) * 1.5;
        if (s < bs) { bs = s; best = { x, y }; }
        break;
      }
    }
    return best;
  }

  // ------------------------------------------------------------------ character upkeep
  function admin(now) {
    const c = G.char; if (!c) return;
    if (c.skillPts > 0) {
      const ids = CLASSES[c.cls].skills; let pick = null, pr = 1e9;
      for (const id of ids) { const r = (c.skills && c.skills[id]) || 0; if (SKILLS[id].lvl > c.level || r >= MAX_RANK) continue; const score = r === 0 ? -1 : r + (SKILLS[id].basic ? -0.5 : 0); if (score < pr) { pr = score; pick = id; } }
      if (pick) { act.skillUp(pick); return; }
    }
    if (c.attrPts > 0) { const prim = CLASSES[c.cls].primary; const a = c.attrs || {}; act.attr((a.vit || 0) * 1.6 < (a[prim] || 0) ? 'vit' : prim, 1); return; }
    if (c.talents) for (let t = 0; t < TALENT_LEVELS.length; t++) if (c.level >= TALENT_LEVELS[t] && c.talents[t] === -1) { act.talent(t, ((opts.seed || 0) + t) % 2); return; }
    if (invDirty && B.autoEquip && G.inv && G.inv.items) {
      const eq = G.inv.equip || {};
      for (let i = 0; i < G.inv.items.length; i++) {
        const it = G.inv.items[i]; if (!it) continue;
        if (it.cls && it.cls !== c.cls) continue; if ((it.req || 1) > c.level) continue;
        if (itemScore(it, c.cls) > itemScore(eq[it.slot], c.cls) + 0.5) { act.equip(i); return; }
      }
      invDirty = false;
    }
    if (!film && now - lastSay > 60 + rnd() * 240 && world.inTown(me().x, me().y)) { lastSay = now; if (rnd() < 0.5) act.chat('say', SAY[Math.floor(rnd() * SAY.length)]); }
  }

  // ------------------------------------------------------------------ town
  function townRun(now) {
    const m = me(); const c = G.char; const npcs = world.pois.npcs;
    const q = npcs.find((n) => n.id === 'quarter'), k = npcs.find((n) => n.id === 'keeper');
    if (now < townWait) return;
    if (townStep === 0) {
      if (Math.hypot(q.x - m.x, q.y - m.y) > INTERACT_R - 1.6) { go(q.x + 1.2, q.y + 1.5, now); return; }
      halt();
      if (invDirty) return; // equip upgrades first
      const items = (G.inv && G.inv.items) || [];
      for (let i = 0; i < items.length; i++) if (items[i]) { act.sell(i); townWait = now + 0.12; return; }
      const want = Math.min(MAX_FLASKS - (c.flasks || 0), Math.floor((c.gold || 0) / FLASK_PRICE));
      if (want > 0) act.buyFlask(want);
      townStep = 1; townWait = now + 0.3; return;
    }
    if (townStep === 1) {
      if (Math.hypot(k.x - m.x, k.y - m.y) > INTERACT_R - 1.6) { go(k.x + 1.5, k.y + 1.2, now); return; }
      halt(); act.heal(); townStep = 0; townWait = now + 0.4;
      B.mode = 'out'; B.trips++; killsOut = 0; camp = null; recallTries = 0;
    }
  }
  function goHome(now, near) {
    const m = me();
    if (world.inTown(m.x, m.y)) { recallUntil = 0; townRun(now); return true; }
    if (near && near.d < 9) return false;                       // fight first
    if (now < recallUntil) return true;                         // channelling
    if (recallTries < 4) { halt(); act.recall(); recallUntil = now + 3.7; recallTries++; return true; }
    travel(world.pois.spawn.x, world.pois.spawn.y, now);        // walk it
    return true;
  }

  // ------------------------------------------------------------------ exploring
  function wantZone() { const l = (G.char && G.char.level) || 1; return l < 5 ? 1 : l < 9 ? 2 : 3; }
  function pickCamp(now) {
    const m = me(); const lvl = (G.char && G.char.level) || 1; const wz = wantZone();
    let best = -1, bs = 1e9;
    for (let i = 0; i < world.camps.length; i++) {
      const c = world.camps[i]; const v = visited.get(i); if (v && now - v < 150) continue;
      if (c.lvl > lvl + 1 + (dry >> 1)) continue;                 // nothing left around here: range further out
      let s = Math.hypot(c.x - m.x, c.y - m.y);
      if (c.zone !== wz && dry < 4) s += 60; if (c.lvl < lvl - 3) s += 40; if (c.elite && lvl < 3) s += 80;
      s += ((i * 37 + (opts.seed || 0) * 101) % 23);              // spread bots out
      if (s < bs) { bs = s; best = i; }
    }
    return best;
  }
  function explore(now) {
    const m = me();
    if (B.stayNear) {
      const h = G.entities.get(B.stayNear) || G.partyPos.get(B.stayNear);
      if (h) { const d = Math.hypot(h.x - m.x, h.y - m.y); if (d > 5) go(h.x + (rnd() - 0.5) * 3, h.y + (rnd() - 0.5) * 3, now); else if (d < 2.5) halt(); return; }
    }
    if (film) { // stay with the action: the nearest monster anywhere in view, else the party
      let best = null, bd = 1e9;
      for (const e of G.entities.values()) if (hostile(e)) { const d = Math.hypot(e.x - m.x, e.y - m.y); if (d < bd) { bd = d; best = e; } }
      if (best) { go(best.x, best.y, now); return; }
      let px = 0, py = 0, n = 0;
      if (G.party) for (const mem of G.party.members) { if (mem.id === G.myId) continue; const e = G.entities.get(mem.id) || G.partyPos.get(mem.id); if (e) { px += e.x; py += e.y; n++; } }
      if (n && Math.hypot(px / n - m.x, py / n - m.y) > 4) { go(px / n, py / n, now); return; }
      halt(); return;
    }
    if (camp === null || camp < 0 || visited.has(camp) && now - visited.get(camp) < 150) camp = pickCamp(now);
    if (camp < 0) { const r = world.road; const j = Math.min(r.length - 1, roadIndex(m.y) + 3); go(r[j][0], r[j][1], now); return; }
    const c = world.camps[camp];
    if (Math.hypot(c.x - m.x, c.y - m.y) < 5) { visited.set(camp, now); camp = null; dry++; return; }
    travel(c.x, c.y, now);
  }

  // ------------------------------------------------------------------ combat
  function scan() {
    const m = me(); let near = null; const list = [];
    const anchor = B.stayNear ? (G.entities.get(B.stayNear) || null) : null;
    for (const e of G.entities.values()) {
      if (!hostile(e)) continue;
      const d = Math.hypot(e.x - m.x, e.y - m.y);
      if (d > 26) continue;
      if (anchor && Math.hypot(e.x - anchor.x, e.y - anchor.y) > (film ? 11 : 20)) continue;
      const o = { e, d };
      list.push(o);
      let s = d - (e.t === 'witch' || e.t === 'chanter' ? 4 : 0) - (e.el >= 2 ? 1.5 : 0) + (e.st & ST.PHASED ? 12 : 0) + (e.st & ST.INVULN ? 20 : 0);
      if (e.hp < e.mhp * 0.35) s -= 1.5;
      o.s = s;
      if (!near || s < near.s) near = o;
    }
    return { near, list };
  }
  function countNear(list, x, y, r) { let n = 0; for (const o of list) if (Math.hypot(o.e.x - x, o.e.y - y) <= r) n++; return n; }

  function fight(now, near, list) {
    const m = me(); const c = G.char; const cls = c.cls; const t = near.e; const d = near.d; const tr = mrad(t);
    const big = t.el >= 2 || !!(MONSTERS[t.t] && MONSTERS[t.t].heavy);
    const clN = countNear(list, t.x, t.y, 4.2);
    const meN = countNear(list, m.x, m.y, 3.4);
    const hp = hpFrac();
    const few = film ? 1 : 2;
    const cast = (id, x, y, tid) => (ready(id) ? act.castSkill(id, x, y, tid || 0) : false);
    if (film && opener.length && now < openerUntil && !eclipse) {
      let cl = near, cn = -1;
      for (const o of list) { if (o.d > 20) continue; const n = countNear(list, o.e.x, o.e.y, 4.2) + (o.e.el >= 2 ? 1.5 : 0); if (n > cn) { cn = n; cl = o; } }
      const id = opener[0], sk = SKILLS[id], why = act.canCast(id);
      if (why !== '' && why !== 'busy') opener.shift();
      else {
        const self = sk.kind === 'shout' || sk.kind === 'channel' || id === 'hearth';
        const need = self ? (id === 'hearth' ? 7 : 3.2) : sk.kind === 'cone' ? sk.range - 1.2 : Math.min(sk.range - 1.5, 9);
        if (cl.d > need + mrad(cl.e)) { go(cl.e.x, cl.e.y, now); return; }
        if (why === '') { if (act.isMoving()) halt(); if (act.castSkill(id, self ? m.x : cl.e.x, self ? m.y : cl.e.y, cl.e.id)) opener.shift(); }
        return;
      }
    }
    const away = (len) => {
      let ax = m.x - t.x, ay = m.y - t.y; const l = Math.hypot(ax, ay) || 1; ax /= l; ay /= l;
      for (const rot of [0, 0.7, -0.7, 1.4, -1.4]) { const cs = Math.cos(rot), sn = Math.sin(rot); const x = m.x + (ax * cs - ay * sn) * len, y = m.y + (ax * sn + ay * cs) * len; if (!boxBlocked(world, x, y, 0.45) && !threatAt(x, y, now, 0.6)) return { x, y }; }
      return null;
    };
    if (cls === 'warden') {
      const reach = SKILLS.cleave.range - 0.6 + tr;
      if ((meN >= 3 || hp < 0.6 || (big && d < 6)) && cast('rally', m.x, m.y)) return;
      if (!eclipse && d > 4.5 && d < 9 && cast('charge', t.x, t.y, t.id)) return;
      if (d < 6.5 + tr && (clN >= few || big) && cast('quake', t.x, t.y, t.id)) return;
      if (d > reach) { go(t.x, t.y, now); if (!eclipse) return; if (d > reach + 1.5) return; }
      else if (act.isMoving()) halt();
      if (meN >= few && cast('whirl', t.x, t.y, t.id)) return;
      if (cast('bash', t.x, t.y, t.id)) return;
      cast('cleave', t.x, t.y, t.id);
      return;
    }
    // ranged classes
    const basic = cls === 'kindler' ? 'bolt' : 'loose';
    const range = film ? 7.5 : SKILLS[basic].range - 3;      // on camera the hero stands in the fight
    const los = d < 2.5 || losClear(world, m.x, m.y, t.x, t.y);
    if (!film && !eclipse && d < 3.2 + tr && (hp < 0.75 || meN >= 2)) {              // something is on top of us: get out
      const p = away(cls === 'kindler' ? 8 : 6);
      if (p && cast(cls === 'kindler' ? 'step' : 'tumble', p.x, p.y)) return;
    }
    if (d > range || !los) { go(t.x, t.y, now); if (!eclipse || d > range + 3 || !los) return; }
    if (act.isMoving()) halt();
    if (cls === 'kindler') {
      if (hp < 0.65 && cast('hearth', m.x, m.y)) return;
      if ((clN >= few || big) && d < 13 && cast('sunfall', t.x, t.y, t.id)) return;
      if ((big || clN >= few + 1) && cast('lance', t.x, t.y, t.id)) return;
      if (d < 6 && cast('flare', t.x, t.y, t.id)) return;
      if (film && clN >= 2 && d < 11 && cast('hearth', (m.x + t.x) / 2, (m.y + t.y) / 2)) return;
      cast('bolt', t.x, t.y, t.id);
      return;
    }
    if ((big || clN >= 3) && cast('mark', t.x, t.y, t.id)) return;
    if ((clN >= few || big) && d < 14 && cast('barrage', t.x, t.y, t.id)) return;
    if (d < 9 && (meN >= 1 || clN >= 2) && cast('snare', t.x, t.y, t.id)) return;
    if (d < 12 && (clN >= few || big) && cast('volley', t.x, t.y, t.id)) return;
    cast('loose', t.x, t.y, t.id);
  }

  function lootRun(now, near) {
    const m = me(); const full = bagCount() >= INV_SIZE - 1; let best = null, bd = 1e9;
    const maxD = film && near ? (near.d > 20 ? 6 : 3) : 16;   // on camera: fight first, loot what is underfoot
    for (const e of G.entities.values()) {
      if (e.k !== 'l') continue;
      if (e.it && full) continue;
      const bad = badLoot.get(e.id); if (bad && now < bad) continue;
      const d = Math.hypot(e.x - m.x, e.y - m.y);
      if (d > maxD) continue;
      if (near && near.d < 7 && d > 3) continue;                  // not while something is biting
      if (d < bd) { bd = d; best = e; }
    }
    if (!best) { lootId = 0; return false; }
    if (lootId !== best.id) { lootId = best.id; lootSince = now; }
    if (now - lootSince > 6) { badLoot.set(best.id, now + 30); lootId = 0; return false; }
    if (bd <= PICKUP_R - 0.5) { act.pick(best.id); if (now - lootSince > 1.5) badLoot.set(best.id, now + 20); return true; }
    go(best.x, best.y, now);
    return true;
  }

  function reviveRun(now, near) {
    if (!G.party || (near && near.d < 5)) return false;
    const m = me();
    for (const mem of G.party.members) {
      if (mem.id === G.myId) continue; const e = G.entities.get(mem.id);
      if (!e || !(e.dead || (e.st & ST.DEAD))) continue;
      const d = Math.hypot(e.x - m.x, e.y - m.y); if (d > 16) continue;
      if (d > 2.2) { go(e.x, e.y, now); return true; }
      halt(); if (now - wantRevive > 3.4) { wantRevive = now; act.revive(e.id); }
      return true;
    }
    return false;
  }

  // ------------------------------------------------------------------ main tick
  function tick(now) {
    if (now === undefined) now = G.now;
    const m = me(); const c = G.char;
    if (!G.joined || !m || !c) return;
    if (G.dead) { if (now > respawnAt) { respawnAt = now + 2; act.respawn(); } return; }
    if (now < nextThink) return;
    nextThink = now + 0.1;
    while (dangers.length && dangers[0].end < now) dangers.shift();
    const hp = hpFrac();
    if (hp < 0.45 && c.flasks > 0) act.flask();
    if (now > nextAdmin) { nextAdmin = now + 0.4; admin(now); }

    // stuck detection: wanted to move, did not
    if (now - stuckT > 2) {
      const movedD = Math.hypot(m.x - stuckX, m.y - stuckY);
      if (goal && movedD < 0.4 && !act.locked() && now >= recallUntil) {
        stuckN++;
        const p = nearestOpen(world, m.x + (rnd() - 0.5) * 8, m.y + (rnd() - 0.5) * 8, 0.45, 5);
        if (p) { act.moveTo(p[0], p[1], { force: true }); lastMove = now + 0.6; }
        if (camp !== null && camp >= 0 && stuckN >= 2) { visited.set(camp, now); camp = null; stuckN = 0; }
        if (lootId) { badLoot.set(lootId, now + 30); lootId = 0; }
        goal = null; nextThink = now + 0.7;
      } else stuckN = 0;
      stuckT = now; stuckX = m.x; stuckY = m.y;
    }

    // 1. get out of what is about to land
    if (eclipse && now > eclipse.until) eclipse = null;
    const th = eclipse ? null : threatAt(m.x, m.y, now, 0.5);
    if (th && th.hit - now < 2.5) {
      const p = escapePoint(th, now);
      if (p) {
        const cls = c.cls;
        if (th.hit - now < 0.7 || Math.hypot(p.x - m.x, p.y - m.y) > 4) {
          if (cls === 'nightjar' && ready('tumble') && act.castSkill('tumble', p.x, p.y, 0)) return;
          if (cls === 'kindler' && ready('step') && act.castSkill('step', p.x, p.y, 0)) return;
        }
        if (!act.locked()) { go(p.x, p.y, now, !goal || Math.hypot(goal.x - p.x, goal.y - p.y) > 1.5); return; }
      }
    }
    // 2. the eclipse: only the lit brazier is safe
    if (eclipse && Math.hypot(eclipse.x - m.x, eclipse.y - m.y) > 3.6) {
      const p = { x: eclipse.x + 0.9, y: eclipse.y + 0.9 };
      if (Math.hypot(p.x - m.x, p.y - m.y) > 7) { if (c.cls === 'nightjar' && ready('tumble') && act.castSkill('tumble', p.x, p.y, 0)) return; if (c.cls === 'kindler' && ready('step') && act.castSkill('step', p.x, p.y, 0)) return; }
      go(p.x, p.y, now); return;
    }
    const { near, list } = scan();
    const inTown = world.inTown(m.x, m.y);

    // 3. town trips
    if (!film) {
      if (B.mode === 'out' && !inTown) {
        const bag = bagCount();
        if (bag >= 14 || killsOut >= 30 || ((c.flasks || 0) === 0 && (hp < 0.5 || killsOut >= 8)) || bag >= INV_SIZE - 2) { B.mode = 'home'; townStep = 0; recallTries = 0; recallUntil = 0; }
      }
      if (B.mode === 'home' && goHome(now, near)) { B.note = 'home' + townStep; return; }
    }
    if (now < recallUntil) recallUntil = 0;

    // 4. flee when it is going badly
    if (!film && near && hp < 0.25 && (c.flasks || 0) === 0 && c.cls !== 'warden' && near.d < 6) {
      const r = world.road; const j = Math.max(0, roadIndex(m.y) - 4); go(r[j][0], r[j][1], now); return;
    }
    if (reviveRun(now, near)) { B.note = 'revive'; return; }
    // film: the party stays in frame around the hero
    if (film && B.stayNear && !eclipse) {
      const h = G.entities.get(B.stayNear) || G.partyPos.get(B.stayNear);
      if (h && Math.hypot(h.x - m.x, h.y - m.y) > 8) { B.note = 'leash'; go(h.x + Math.cos(leashA) * 2.6, h.y + Math.sin(leashA) * 2.6, now); return; }
    }
    if ((!near || near.d > (film ? 9 : 7)) && lootRun(now, near)) { B.note = 'loot'; return; }
    if (near && !(B.stayNear && near.d > 22)) { B.note = 'fight'; fight(now, near, list); return; }
    if (!near && lootRun(now, null)) { B.note = 'loot2'; return; }
    B.note = 'explore' + (camp === null ? '' : camp);
    explore(now);
  }

  return B;
}
