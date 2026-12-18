// Server-side director for the auto-playing 60 second film (?film=1).
// A film viewer joins as a real (non-bot) player; the director drives the lead
// and two companion bots through town, three hunting zones and the boss fight,
// sending {t:'film', ev} cues to the viewer's client.
import { getClass, rollTalentChoice } from '../shared/classes.js';
import { collideCircle } from '../shared/zones.js';
import { castSkill, spawnMonster, emitFx, damageMonster } from './combat.js';

const sleepcap = (v, a, b) => Math.max(a, Math.min(b, v));
const TAU = Math.PI * 2;

const BOSS_MAX_HP = 17000;

// skill priority per class (flashy first), plus max useful distance
const CLASS_PLAN = {
  warden: { dist: 58, order: [2, 5, 4, 3, 1, 0] },
  embercaller: { dist: 84, order: [2, 4, 5, 1, 0] },
  nightblade: { dist: 50, order: [2, 1, 5, 4, 0] },
};

function skillMaxDist(sk) {
  switch (sk.kind) {
    case 'arc': return 138;
    case 'nova': return (sk.radius || 120) * 0.92;
    case 'dance': return Math.min(260, (sk.radius || 260) * 0.85);
    case 'smoke': return 140;
    case 'slam': return Math.min(320, sk.range || 310);
    case 'shout': return 250;
    case 'dash': return 150;
    case 'buff': return 999;
    default: return Math.min(560, (sk.range || 400) + 40);
  }
}

export function createFilmDirector(game) {
  let run = null;
  const director = {
    get running() { return !!run; },
    start(lead) {
      if (run) run.cancel();
      run = new FilmRun(game, lead);
      run.go();
    },
    cancel() { if (run) { run.cancel(); run = null; } },
  };
  game.onFilmJoin = (p) => director.start(p);
  return director;
}

class FilmRun {
  constructor(game, lead) {
    this.g = game;
    this.lead = lead;
    this.canceled = false;
    this.actors = [];
    this.fighters = [lead];
    this.scene = null;
    this.waits = new Set();
    this.pumpT = 0;
    this.castNext = new Map();
    this.cleaned = false;
  }

  // ------------------------------------------------------------ plumbing
  send(ev, data) {
    if (this.canceled) return;
    try { this.g.send(this.lead, Object.assign({ t: 'film', ev }, data || {})); } catch {}
  }

  wait(ms) {
    return new Promise((resolve) => {
      if (this.canceled) return resolve(false);
      const w = { t: 0, resolve };
      w.t = setTimeout(() => { this.waits.delete(w); resolve(!this.canceled); }, ms);
      this.waits.add(w);
    });
  }

  cancel() {
    if (this.canceled) return;
    this.canceled = true;
    for (const w of this.waits) { clearTimeout(w.t); w.resolve(false); }
    this.waits.clear();
    this.endScene();
    this.cleanup();
  }

  cleanup() {
    if (this.cleaned) return;
    this.cleaned = true;
    if (this.pumpT) { clearInterval(this.pumpT); this.pumpT = 0; }
    for (const a of this.actors) {
      try { if (a.online) this.g.detachPlayer(a); } catch {}
    }
    this.actors = [];
  }

  // ------------------------------------------------------------ actors
  ensureActor(name, cls) {
    const g = this.g;
    let p = null;
    for (const q of g.players.values()) if (q.name === name) { p = q; break; }
    if (p && p.online && !p.bot) {
      // a real player already uses this name: pick a variant
      const alt = name + ' ' + Math.floor(10 + Math.random() * 89);
      return this.ensureActor(alt, cls);
    }
    if (p && p.online) g.detachPlayer(p);
    const ws = { data: {}, send() {}, close() {}, readyState: 1 };
    g.onMessage(ws, JSON.stringify({ t: 'join', name, cls, bot: true }));
    p = g.players.get(ws.data.cid);
    if (p) this.actors.push(p);
    return p;
  }

  prep(p, level) {
    const g = this.g;
    p.level = 1; p.xp = 0; p.talents = {}; p.pending = [];
    for (let l = 1; l < level; l++) {
      const pair = rollTalentChoice(p.cls, Math.random);
      const tid = pair[Math.random() < 0.5 ? 0 : 1];
      if (tid) p.talents[tid] = (p.talents[tid] || 0) + 1;
    }
    p.level = level; p.xp = 0; p.pending = [];
    p.gold = 260; p.potions = 3;
    g.recalc(p);
    p.hp = p.maxHp; p.res = p.maxRes;
    p.alive = true; p.buffs = []; p.shield = null; p.dance = null; p.cdReady = {};
    p.invuln = 0; p.arriveGrace = 0; p.gateCooldown = 2600;
    p.input = { dx: 0, dy: 0, seq: (p.input && p.input.seq) || 0 };
    if (p.flags) { p.flags.deaths = 0; }
  }

  placeZone(zoneId, pts) {
    const g = this.g;
    const zs = g.zones[zoneId];
    if (!zs) return;
    for (let i = 0; i < this.fighters.length; i++) {
      const p = this.fighters[i];
      const pt = pts[i] || pts[pts.length - 1];
      const from = g.zones[p.zone];
      if (from && from !== zs) from.players.delete(p.cid);
      const [x, y] = collideCircle(zoneId, pt[0], pt[1], 16);
      p.zone = zoneId; p.x = x; p.y = y;
      p.alive = true; p.hp = p.maxHp; p.res = p.maxRes;
      p.buffs = []; p.shield = null; p.cdReady = {};
      p.input = { dx: 0, dy: 0, seq: ((p.input && p.input.seq) || 0) + 1 };
      p.gateCooldown = 2600; p.invuln = 0; p.arriveGrace = 0;
      p.dir = 0.6;
      zs.players.set(p.cid, p);
      if (!p.bot) {
        g.send(p, { t: 'zone', zone: zoneId, x: Math.round(x), y: Math.round(y), why: 'gate' });
        g.sendState(p);
      }
    }
    this.castNext.clear();
  }

  setInput(p, dx, dy) {
    if (!p.input) p.input = { dx: 0, dy: 0, seq: 0 };
    p.input.dx = dx; p.input.dy = dy;
  }

  // ------------------------------------------------------------ scenes
  startScene(sc) {
    const now = Date.now();
    this.scene = Object.assign({ t0: now, lastSpawn: now }, sc);
    // stagger the opening salvo so the party never unloads its whole kit on one tick
    this.fighters.forEach((p, i) => {
      this.castNext.set(p.cid, now + (sc.warm || 0) * 1000 + 120 + i * 420 + Math.random() * 220);
    });
  }

  endScene() { this.scene = null; }

  // ------------------------------------------------------------ per-tick driver (50ms)
  pump() {
    const sc = this.scene;
    const g = this.g;
    if (!sc || this.canceled) return;
    if (!this.lead.online) { this.cancel(); return; }
    const zs = g.zones[this.lead.zone];
    if (!zs) return;
    const now = Date.now();

    // keep the film party alive and fuelled
    for (const p of this.fighters) {
      if (!p.online) continue;
      if (!p.alive) {
        p.alive = true; p.hp = p.maxHp * 0.8; p.res = p.maxRes; p.buffs = [];
      }
      if (p.hp < p.maxHp * 0.52) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.085);
      p.res = Math.min(p.maxRes, p.res + 2.6);
    }

    if (sc.kind === 'walk') {
      for (let i = 0; i < this.fighters.length; i++) {
        const p = this.fighters[i];
        const pt = sc.pts[i] || sc.pts[sc.pts.length - 1];
        if (!pt) continue;
        const dx = pt[0] - p.x, dy = pt[1] - p.y;
        const d = Math.hypot(dx, dy);
        if (d < 7) { this.setInput(p, 0, 0); continue; }
        const m = sc.mag || 1;
        this.setInput(p, dx / d * m, dy / d * m);
      }
      return;
    }

    const isBoss = sc.kind === 'boss';
    const boss = isBoss ? this.bossRef(zs) : null;
    if (isBoss && boss) this.bossScript(sc, zs, boss, now);

    // keep field scenes populated
    if (!isBoss && sc.spawn) {
      let alive = 0;
      for (const m of zs.monsters.values()) {
        if (m.dead) continue;
        if (Math.hypot(m.x - sc.home.x, m.y - sc.home.y) < 360) alive++;
      }
      if (alive < 4 && now - sc.lastSpawn > 650) {
        sc.lastSpawn = now;
        const ty = sc.spawn[Math.floor(Math.random() * sc.spawn.length)];
        const a = Math.random() * TAU, r = 175 + Math.random() * 95;
        const [sx, sy] = collideCircle(zs.id, sc.home.x + Math.cos(a) * r, sc.home.y + Math.sin(a) * r, 24);
        const mm = spawnMonster(g, zs, ty, sx, sy, {
          collide: false, hpMul: sc.hpMul || 2.6, dmgMul: sc.dmgMul || 0.5, xpMul: 0.4, level: sc.level || 7, campId: null,
        });
        if (mm) { mm.targetId = this.lead.cid; }
      }
    }

    // tidy the field: every fighter grabs their own spoils as they walk past
    if (now - (this.pickAt || 0) > 280) {
      this.pickAt = now;
      for (const l of Array.from(zs.loot.values())) {
        if (!l.ownerCid) continue;
        const p = this.fighters.find((f) => f.cid === l.ownerCid && f.online && f.alive);
        if (!p || Math.hypot(p.x - l.x, p.y - l.y) > 124) continue;
        try { this.g.onMessage(p.ws, JSON.stringify({ t: 'pickup', id: l.id })); } catch {}
      }
    }

    const t = (now - sc.t0) / 1000;
    const warming = sc.warm && (now - sc.t0) < sc.warm * 1000;
    const tgt = this.pickSharedTarget(sc, zs, boss);
    for (let i = 0; i < this.fighters.length; i++) {
      const p = this.fighters[i];
      if (!p.online || !p.alive) continue;
      if (!tgt) { this.setInput(p, 0, 0); continue; }
      const cls = getClass(p.cls);
      const plan = CLASS_PLAN[p.cls] || CLASS_PLAN.warden;
      const want = (tgt.radius || 20) * 0.7 + plan.dist;
      const ang = (sc.slotAng || 0) + i * 2.1 + Math.sin(t * 0.62 + i * 1.7) * 0.42;
      const wx = tgt.x + Math.cos(ang) * want, wy = tgt.y + Math.sin(ang) * want;
      const dx = wx - p.x, dy = wy - p.y;
      const d = Math.hypot(dx, dy);
      if (d > 13) this.setInput(p, dx / d, dy / d); else this.setInput(p, 0, 0);

      // keep the heroes on their feet: drink when low
      if (p.hp < p.maxHp * 0.52) {
        if (p.potions <= 0) p.potions = 1;
        this.g.usePotion(p);
      }
      if (warming) continue;
      if (now < (this.castNext.get(p.cid) || 0)) continue;
      const adx = tgt.x - p.x, ady = tgt.y - p.y;
      const td = Math.hypot(adx, ady);
      const idx = this.pickSkill(p, cls, plan, td, now);
      if (idx < 0) continue;
      const sk = cls.skills[idx];
      const jx = (Math.random() - 0.5) * 16, jy = (Math.random() - 0.5) * 16;
      const tx = tgt.x + jx, ty = tgt.y + jy;
      const ux = (tx - p.x) / (Math.hypot(tx - p.x, ty - p.y) || 1), uy = (ty - p.y) / (Math.hypot(tx - p.x, ty - p.y) || 1);
      castSkill(g, p, { skill: idx, dx: Math.round(ux * 1000) / 1000, dy: Math.round(uy * 1000) / 1000, tx: Math.round(tx), ty: Math.round(ty) });
      const base = sk.kind === 'arc' ? 300 : 430;
      this.castNext.set(p.cid, now + base + Math.random() * 190);
    }
  }

  pickSkill(p, cls, plan, td, now) {
    for (const idx of plan.order) {
      const sk = cls.skills[idx];
      if (!sk) continue;
      if (p.level < (sk.unlock || 1)) continue;
      if ((p.cdReady[sk.id] || 0) > now) continue;
      if ((p.res + 0.5) < (sk.cost || 0)) continue;
      if (td > skillMaxDist(sk)) continue;
      return idx;
    }
    return -1;
  }

  pickSharedTarget(sc, zs, boss) {
    if (sc.kind === 'boss') {
      if (!boss) return null;
      if (boss.phase === 2) {
        // burn the Blight Blooms first
        let best = null, bd = 1e9;
        for (const m of zs.monsters.values()) {
          if (m.dead || m.ty !== 'blight_bloom') continue;
          const d = Math.hypot(m.x - this.lead.x, m.y - this.lead.y);
          if (d < bd) { bd = d; best = m; }
        }
        if (best) return best;
      }
      return boss;
    }
    // field scene: focus one target at a time and stay near the camp
    const lead = this.lead;
    const leadD = Math.hypot(lead.x - sc.home.x, lead.y - sc.home.y);
    let best = null, bd = 1e9;
    for (const m of zs.monsters.values()) {
      if (m.dead || m.ty === 'blight_bloom') continue;
      const hd = Math.hypot(m.x - sc.home.x, m.y - sc.home.y);
      if (hd > sc.radius) continue;
      // if the lead strayed from the camp, prefer prey close to home so the party regroups
      const score = leadD > 280 ? hd : Math.hypot(m.x - lead.x, m.y - lead.y) + hd * 0.4;
      if (score < bd) { bd = score; best = m; }
    }
    return best;
  }

  // ------------------------------------------------------------ boss helpers
  bossRef(zs) {
    if (!zs.bossId) return null;
    const m = zs.monsters.get(zs.bossId);
    return m && !m.dead ? m : null;
  }

  resetBoss(zs) {
    const g = this.g;
    const now = Date.now();
    // clear old adds / blooms / telegraphs / pools
    for (const [id, o] of Array.from(zs.monsters.entries())) {
      if (o.summonedByBoss || o.ty === 'blight_bloom') { o.dead = true; zs.monsters.delete(id); }
    }
    zs.telegraphs.clear();
    for (const [id, po] of Array.from(zs.pools.entries())) if (po.owner === 'm' || po.boss) zs.pools.delete(id);
    let m = zs.bossId ? zs.monsters.get(zs.bossId) : null;
    if (!m) {
      // drop any pending respawn and spawn a fresh one now
      zs.respawns = zs.respawns.filter((r) => !r.boss);
      const sp = zs.def.bossSpawn;
      m = spawnMonster(g, zs, 'gloamroot', sp[0], sp[1], { collide: false });
      if (!m) return null;
      m.homeX = sp[0]; m.homeY = sp[1]; m.elite = 0; m.name = 'The Gloamroot';
      zs.bossId = m.id;
    }
    m.dead = false; m.level = 10; m.phase = 1;
    m.maxHp = BOSS_MAX_HP; m.hp = BOSS_MAX_HP;
    m.dmg = 23; m.buffs = []; m.dotAcc = 0; m.invuln = 0; m.enraged = false;
    m.act = null; m.targetId = null; m.lastHitBy = null; m.lastHitAt = 0;
    m.x = m.homeX; m.y = m.homeY; m.dir = Math.PI / 2;
    if (m.contributors) m.contributors.clear();
    m.bt = {
      trans: 0, slam: 2.3, volley: 3.4, pools: 3.0, beams: 5.5, adds: 7.2,
      beamAngle: 0.5, noPlayer: 0, bloom70: false, addsP3: false, threatT: 0,
    };
    zs.monsters.set(m.id, m);
    zs.bossId = m.id;
    return m;
  }

  bossScript(sc, zs, boss, now) {
    const el = (now - sc.t0) / 1000;
    const bt = boss.bt || {};
    const idle = (bt.trans || 0) <= 0;
    const mx = boss.maxHp;
    if (sc.phase2At === undefined && el >= 4.4) sc.phase2At = el;
    if (boss.phase === 1) {
      if (sc.phase2At === undefined) {
        // hold the gate: the opening salvo must not skip the phase-1 beat
        if (boss.hp < mx * 0.72) boss.hp = mx * 0.72;
      } else if (idle && boss.hp > mx * 0.66) {
        boss.hp = mx * 0.655;
      }
    } else if (boss.phase === 2) {
      // tougher blooms so the ward actually holds for a beat
      for (const o of zs.monsters.values()) {
        if (!o.dead && o.ty === 'blight_bloom' && !o._filmBloom) { o._filmBloom = true; o.maxHp = 900; o.hp = 900; }
      }
      if (el < 10.8) {
        const floor = mx * 0.36;
        if (boss.hp < floor) boss.hp = floor;
      } else if (idle && boss.hp > mx * 0.33) {
        boss.hp = mx * 0.325;
      }
    } else if (boss.phase === 3) {
      if (el < 15.2) {
        const floor = mx * 0.20;
        if (boss.hp < floor) boss.hp = floor;
      } else if (el < 17.4) {
        // final stretch: drop it to a sliver, but never below the scripted kill
        if (sc.p3Dropped === undefined) {
          sc.p3Dropped = el;
          if (boss.hp > mx * 0.155) boss.hp = mx * 0.155;
        }
        const floor = mx * 0.08;
        if (boss.hp < floor) boss.hp = floor;
      } else if (idle && !sc.killed) {
        sc.killed = true;
        damageMonster(this.g, zs, boss, boss.hp + 10, this.lead, { col: '#ffe6a8', crit: true });
      }
    }
  }

  // ------------------------------------------------------------ the film
  async go() {
    const g = this.g;
    const lead = this.lead;
    try {
      this.prep(lead, 12);
      const mateA = this.ensureActor('Kael', 'warden');
      const mateB = this.ensureActor('Ysolde', 'nightblade');
      if (mateA) this.prep(mateA, 12);
      if (mateB) this.prep(mateB, 12);
      this.fighters = [lead, mateA, mateB].filter(Boolean);
      this.pumpT = setInterval(() => { if (!this.canceled) this.pump(); }, 50);

      // ---------------- 0.0 – 6.2 : Lanternrest
      this.placeZone('town', [[692, 622], [664, 644], [716, 648]]);
      this.send('zoom', { z: 1.17 });
      await this.wait(250);
      this.send('title', { main: 'BRIMHOLT', sub: 'The Last Lantern', dur: 4.3 });
      await this.wait(650);
      this.send('caption', { text: 'Lanternrest — the last hearth of a drowning vale.', dur: 4.4 });
      await this.wait(150);
      this.startScene({ kind: 'walk', mag: 0.42, pts: [[868, 644], [824, 672], [886, 672]] });
      if (!(await this.wait(4500))) return;
      this.endScene();

      // ---------------- 6.2 – 16.6 : Mirefen
      this.placeZone('mirefen', [[900, 902], [862, 920], [938, 922]]);
      this.send('zoom', { z: 1.08 });
      await this.wait(280);
      this.send('caption', { text: 'Beyond the gate, the Mirefen teems with blight.', dur: 3.4 });
      this.startScene({
        kind: 'fight', home: { x: 900, y: 680 }, radius: 350, slotAng: 1.1,
        spawn: ['sporeling', 'mire_thrall', 'bog_skitter', 'sporeling', 'fen_stalker'],
        hpMul: 2.7, dmgMul: 0.5, level: 6,
      });
      if (!(await this.wait(4100))) return;
      this.send('caption', { text: 'Three classes. Six skills each — every one earns its place.', dur: 4.3 });
      if (!(await this.wait(1900))) return;
      this.send('zoom', { z: 1.17, shake: 4 });
      if (!(await this.wait(4100))) return;
      this.endScene();

      // ---------------- 16.6 – 26.5 : Ashen Wolds
      this.placeZone('wolds', [[1030, 802], [995, 822], [1065, 824]]);
      this.send('zoom', { z: 1.07 });
      await this.wait(280);
      this.send('caption', { text: 'The Ashen Wolds — hounds, reavers and rooks hunt as a pack.', dur: 4.0 });
      this.startScene({
        kind: 'fight', home: { x: 1030, y: 560 }, radius: 350, slotAng: 0.4,
        spawn: ['hollow_reaver', 'ashen_hound', 'carrion_rook', 'wickerman', 'hollow_reaver'],
        hpMul: 3.1, dmgMul: 0.45, level: 8,
      });
      if (!(await this.wait(3400))) return;
      this.send('zoom', { z: 1.16, shake: 5 });
      if (!(await this.wait(1300))) return;
      this.send('caption', { text: 'Elites hit harder — and they pay better.', dur: 3.6 });
      if (!(await this.wait(4800))) return;
      this.endScene();

      // ---------------- 26.5 – 35.3 : Cinder Reach
      this.placeZone('reach', [[620, 922], [586, 942], [654, 944]]);
      this.send('zoom', { z: 1.07 });
      await this.wait(280);
      this.send('caption', { text: 'Deeper in, the Cinder Reach burns — sentinels, golems, and worse.', dur: 4.0 });
      this.startScene({
        kind: 'fight', home: { x: 620, y: 720 }, radius: 350, slotAng: 2.0,
        spawn: ['obsidian_sentinel', 'cinder_wraith', 'pyre_acolyte', 'obsidian_sentinel', 'magma_golem'],
        hpMul: 3.3, dmgMul: 0.45, level: 9,
      });
      if (!(await this.wait(3100))) return;
      this.send('zoom', { z: 1.16, shake: 5 });
      if (!(await this.wait(1400))) return;
      this.send('caption', { text: 'Every zone hits harder. Every reward is worth it.', dur: 3.5 });
      if (!(await this.wait(4500))) return;
      this.endScene();

      // ---------------- 35.3 – 55.6 : Gloamroot Sanctum
      const zs = g.zones.sanctum;
      this.resetBoss(zs);
      this.placeZone('sanctum', [[550, 700], [512, 724], [588, 724]]);
      this.send('zoom', { z: 1.1 });
      await this.wait(280);
      this.send('title', { main: 'THE GLOAMROOT', sub: 'The Root Beneath the World', dur: 3.3 });
      await this.wait(500);
      this.send('caption', { text: 'Three phases. One ancient root.', dur: 3.4 });
      await this.wait(250);
      this.startScene({ kind: 'boss', home: { x: 550, y: 395 }, radius: 700, slotAng: 1.5, warm: 1.6 });
      if (!(await this.wait(1800))) return;
      this.send('caption', { text: 'Every attack is telegraphed — read the ground, and move.', dur: 3.3 });
      if (!(await this.wait(3500))) return;
      this.send('zoom', { z: 1.17, shake: 5 });
      this.send('caption', { text: 'Blight Blooms shield it — burn them down to break the ward.', dur: 3.3 });
      if (!(await this.wait(5600))) return;
      this.send('zoom', { z: 1.21, shake: 9 });
      this.send('caption', { text: 'The Withering Crown awakens — finish it!', dur: 3.3 });
      if (!(await this.wait(4400))) return;
      // boss dies in the script around here
      let boss = this.bossRef(g.zones.sanctum);
      if (boss && !this.scene?.killed) {
        const t = Date.now();
        while (boss && !this.scene?.killed && Date.now() - t < 2500) await this.wait(60);
        boss = this.bossRef(g.zones.sanctum);
      }
      this.endScene();
      this.send('zoom', { z: 1.24, shake: 13 });
      await this.wait(450);
      this.send('caption', { text: 'Slay it — and the Sanctum’s legendary spoils are yours.', dur: 3.3 });
      // walk to the loot
      const loot = Array.from(g.zones.sanctum.loot.values());
      if (loot.length) {
        const pick = (p) => {
          let best = null, bd = 1e9;
          for (const l of loot) {
            if (l.ownerCid !== p.cid) continue;
            const d = Math.hypot(l.x - p.x, l.y - p.y);
            if (d < bd) { bd = d; best = l; }
          }
          return best;
        };
        const pts = this.fighters.map((p) => { const l = pick(p); return l ? [l.x, l.y] : [550, 600]; });
        this.startScene({ kind: 'walk', mag: 0.85, pts });
      }
      await this.wait(1500);
      this.endScene();
      this.send('zoom', { z: 1.08 });
      await this.wait(350);
      this.send('hint', { text: 'The film ends in a moment — the vale is yours to explore' });
      this.send('end', { hold: 2.4 });
      await this.wait(2500);
    } catch (e) {
      console.error('film error', e && e.stack || e);
    } finally {
      this.endScene();
      this.cleanup();
    }
  }
}
