import {
  clamp, lerp, smooth, R, GRAV, JUMP, APEX, BEAT, VMAX, ACC, DRAG, LAND_TOL, PLAT_TH, makeRng, hashSeed,
} from './core.js';
import { createWorld } from './world.js';

export const DEATH_Y = 800;
export const RESTART_DELAY = 0.72;

export function createGame(seed, opts = {}) {
  const g = {
    seed: seed >>> 0,
    world: createWorld(seed),
    viewW: 1450,
    viewH: 820,
    headless: !!opts.headless,
    time: 0,
    m: { x: 0, y: 0, vx: 0, vy: 0, rot: 0, sq: 0, sqv: 0 },
    alive: true,
    reason: '',
    deadT: 0,
    bounces: 0,
    gems: 0,
    near: 0,
    score: 0,
    best: 0,
    lastPlat: 0,
    scan: 0,
    camX: 0,
    camY: 0,
    shake: 0,
    collapseX: -1700,
    platY: 0,
    parts: [],
    trail: [],
    events: [],
    rng: makeRng(hashSeed(seed) ^ 0x2c1b04d1),
    flow: 0,
    intro: 0,
  };
  reset(g, seed);
  return g;
}

export function reset(g, seed) {
  if (seed !== undefined) {
    g.seed = seed >>> 0;
    g.world.reset();
    g.world.ensure(2400);
  }
  g.rng = makeRng(hashSeed(g.seed) ^ 0x2c1b04d1);
  g.time = 0;
  g.alive = true;
  g.reason = '';
  g.deadT = 0;
  g.bounces = 0;
  g.gems = 0;
  g.near = 0;
  g.score = 0;
  g.lastPlat = 0;
  g.scan = 0;
  g.shake = 0;
  g.flow = 0;
  g.intro = 0;
  g.parts.length = 0;
  g.trail.length = 0;
  g.events.length = 0;
  g.collapseX = -1700;
  g.platY = 0;
  const m = g.m;
  const p0 = g.world.plats[0];
  m.vx = 300;
  m.x = (p0 ? p0.sweet : -100) - 99;
  m.y = (p0 ? p0.y : 0) - R - APEX;
  m.vy = 0;
  m.rot = 0;
  m.sq = 0;
  m.sqv = 0;
  g.camX = m.x - g.viewW * 0.34;
  g.camY = m.y - g.viewH * 0.56;
  for (const b of g.world.beads) b.got = false;
}

function emit(g, e) {
  if (!g.headless) g.events.push(e);
}

function spawn(g, x, y, vx, vy, life, size, kind) {
  if (g.headless || g.parts.length > 460) return;
  g.parts.push({ x, y, vx, vy, life, max: life, size, kind, rot: g.rng.next() * 6.28, vr: g.rng.range(-6, 6) });
}

function dust(g, x, y, n, power) {
  for (let i = 0; i < n; i++) {
    const a = g.rng.range(-Math.PI, 0);
    const s = g.rng.range(40, 190) * power;
    spawn(g, x + g.rng.range(-14, 14), y, Math.cos(a) * s, Math.sin(a) * s * 0.5, g.rng.range(0.35, 0.8), g.rng.range(2.5, 7), 'dust');
  }
}

function nearby(g) {
  const ps = g.world.plats;
  const m = g.m;
  let i = g.scan;
  while (i > 0 && ps[i - 1].x + ps[i - 1].w > m.x - 340) i--;
  const out = [];
  for (; i < ps.length; i++) {
    if (ps[i].x > m.x + 340) break;
    out.push(ps[i]);
  }
  g.scan = i;
  return out;
}

function land(g, p, top) {
  const m = g.m;
  m.y = top - R;
  m.vy = -JUMP;
  m.sq = 1;
  m.sqv = 0;
  g.bounces++;
  g.score++;
  g.lastPlat = p.i;
  g.platY = top;
  g.scan = Math.max(0, p.i - 1);
  const power = clamp(Math.abs(m.vy) / JUMP, 0.6, 1.4);
  g.shake = Math.min(1.1, g.shake + 0.22 * power);
  if (!g.headless) dust(g, m.x, top, 7 + Math.floor(power * 5), power);
  emit(g, { t: 'bounce', power, x: m.x, y: top });

  // edge save: landing right on the lip
  const dl = m.x - p.x, dr = p.x + p.w - m.x;
  if (Math.min(dl, dr) < 26) {
    g.near++;
    g.score += 1;
    g.flow = Math.min(1, g.flow + 0.5);
    emit(g, { t: 'edge', x: m.x, y: top });
    if (!g.headless) for (let i = 0; i < 8; i++) spawn(g, m.x, top - 4, g.rng.range(-160, 160), g.rng.range(-260, -60), 0.5, 3, 'spark');
  }
}

function side(g, p, top) {
  const m = g.m;
  const dLeft = p.x - (m.x - R);
  const dRight = (m.x + R) - (p.x + p.w);
  if (dLeft < dRight) m.x = p.x - R - 0.2;
  else m.x = p.x + p.w + R + 0.2;
  if (Math.abs(m.vx) > 120) {
    emit(g, { t: 'scrape', power: clamp(Math.abs(m.vx) / VMAX, 0.2, 1) });
    g.shake = Math.min(1, g.shake + 0.2);
    if (!g.headless) for (let i = 0; i < 6; i++) spawn(g, m.x, m.y, g.rng.range(-90, 90), g.rng.range(-160, 40), 0.4, 3, 'spark');
  }
  m.vx *= 0.05;
}

function die(g, reason) {
  if (!g.alive) return;
  g.alive = false;
  g.reason = reason;
  g.deadT = 0;
  emit(g, { t: 'death', reason, x: g.m.x, y: g.m.y });
  if (g.headless) return;
  const m = g.m;
  for (let i = 0; i < 26; i++) {
    const a = g.rng.range(0, Math.PI * 2);
    const s = g.rng.range(80, 460);
    spawn(g, m.x, m.y, Math.cos(a) * s, Math.sin(a) * s - 120, g.rng.range(0.5, 1.3), g.rng.range(3, 9), 'shard');
  }
  g.shake = 1.2;
}

function collect(g) {
  const m = g.m;
  for (const b of g.world.beads) {
    if (b.got) continue;
    if (Math.abs(b.x - m.x) > 90) continue;
    const dx = b.x - m.x, dy = b.y - m.y;
    if (dx * dx + dy * dy < (b.r + R * 0.85) * (b.r + R * 0.85)) {
      b.got = true;
      g.gems++;
      g.score += 2;
      g.flow = Math.min(1, g.flow + 0.34);
      emit(g, { t: 'bead', n: g.gems, x: b.x, y: b.y });
      if (!g.headless) for (let i = 0; i < 10; i++) {
        const a = g.rng.range(0, Math.PI * 2), s = g.rng.range(60, 240);
        spawn(g, b.x, b.y, Math.cos(a) * s, Math.sin(a) * s, 0.5, g.rng.range(2, 5), 'spark');
      }
    }
  }
}

function nearMiss(g, list) {
  const m = g.m;
  for (const p of list) {
    if (!p.spikes.length) continue;
    const top = g.world.topOf(p, g.time);
    for (const s of p.spikes) {
      if (s.hit) continue;
      const dx = Math.max(0, Math.max(s.x0 - m.x, m.x - s.x1));
      const dy = Math.max(0, (top - s.h) - m.y);
      const d = Math.hypot(dx, dy);
      if (d < R + 26) {
        s.hit = true;
        g.near++;
        g.score += 1;
        g.flow = Math.min(1, g.flow + 0.3);
        emit(g, { t: 'near', x: m.x, y: m.y });
      }
    }
  }
}

export function step(g, input, dt) {
  if (!g.alive) {
    g.deadT += dt;
    g.time += dt;
    updateParts(g, dt);
    g.shake *= Math.exp(-dt * 6);
    g.camY = smooth(g.camY, g.platY - Math.min(g.viewH, 980) * 0.62, dt, 0.3);
    return;
  }
  const m = g.m;
  const prevY = m.y;
  g.time += dt;
  g.intro = Math.min(1, g.intro + dt * 1.6);

  m.vx += input * ACC * dt;
  if (m.vx > VMAX) m.vx = VMAX;
  else if (m.vx < -VMAX) m.vx = -VMAX;
  m.vx -= m.vx * DRAG * dt;

  m.vy += GRAV * dt;
  m.y += m.vy * dt;
  m.x += m.vx * dt;
  m.rot += (m.vx / R) * dt * 0.5;

  m.sq += m.sqv * dt;
  m.sqv += (-m.sq * 240 - m.sqv * 17) * dt;
  m.sq *= Math.exp(-dt * 3.2);

  g.world.ensure(m.x + 2400);

  const ramp = clamp(g.bounces / 260, 0, 1);
  g.collapseX += (238 + 118 * ramp) * dt;
  if (m.x < g.collapseX) { die(g, 'lost'); return; }

  const list = nearby(g);
  for (const p of list) {
    const top = g.world.topOf(p, g.time);
    const L = p.x - LAND_TOL, Rt = p.x + p.w + LAND_TOL;
    if (m.vy > 0 && prevY + R <= top + 1.5 && m.y + R >= top && m.x >= L && m.x <= Rt) {
      land(g, p, top);
      break;
    }
  }
  if (g.alive) {
    for (const p of list) {
      const top = g.world.topOf(p, g.time);
      if (m.y + R > top + 4 && m.y - R < top + p.th && m.x + R > p.x + 1 && m.x - R < p.x + p.w - 1) {
        side(g, p, top);
        break;
      }
    }
  }
  if (g.alive) {
    for (const p of list) {
      const top = g.world.topOf(p, g.time);
      for (const s of p.spikes) {
        if (m.x > s.x0 + 3 && m.x < s.x1 - 3 && m.y + R > top - s.h + 9) { die(g, 'spike'); break; }
      }
      if (!g.alive) break;
    }
  }
  if (g.alive) { collect(g); nearMiss(g, list); }

  if (g.alive && m.y > DEATH_Y) die(g, 'fell');

  if (!g.headless) {
    g.trail.push({ x: m.x, y: m.y, a: 1 });
    if (g.trail.length > 26) g.trail.shift();
    for (const t of g.trail) t.a -= dt * 2.6;
    updateParts(g, dt);
    g.shake *= Math.exp(-dt * 5.2);
    g.flow = Math.max(0, g.flow - dt * 0.16);
    const tx = m.x - g.viewW * 0.34;
    const anchorH = Math.min(g.viewH, 980);
    const ty = g.platY - anchorH * 0.68;
    g.camX = smooth(g.camX, tx, dt, 0.075);
    g.camY = smooth(g.camY, Math.min(ty, DEATH_Y - g.viewH * 0.72), dt, 0.2);
  }
}

function updateParts(g, dt) {
  const ps = g.parts;
  for (let i = ps.length - 1; i >= 0; i--) {
    const p = ps[i];
    p.life -= dt;
    if (p.life <= 0) { ps.splice(i, 1); continue; }
    p.vy += (p.kind === 'dust' ? 420 : 1500) * dt;
    p.vx -= p.vx * 1.6 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
  }
}

export function getScore(g) {
  return g.score;
}