import { clamp, R, VMAX, GRAV, JUMP, BEAT } from './core.js';
import { createGame, step } from './game.js';

const GAIN = 165;

// Time from now until a body at (y, vy) is descending through targetY.
function timeToLand(y, vy, targetY) {
  const a = 0.5 * GRAV;
  const disc = vy * vy - 4 * a * (y - targetY);
  if (disc < 0) return null;
  const s = Math.sqrt(disc);
  const t1 = (-vy + s) / (2 * a);
  const t2 = (-vy - s) / (2 * a);
  let best = null;
  for (const t of [t1, t2]) {
    if (t > 0 && vy + GRAV * t > 0) best = best === null ? t : Math.max(best, t);
  }
  return best;
}

function bestPoint(p) {
  const spans = p.safe;
  if (!spans || !spans.length) return null;
  let best = null, bd = 1e9;
  for (const [a, b] of spans) {
    if (b - a < 20) continue;
    const c = clamp(p.sweet, a + 9, b - 9);
    const d = Math.abs(c - p.sweet);
    if (d < bd) { bd = d; best = c; }
  }
  if (best === null) {
    let wide = null, wb = -1;
    for (const [a, b] of spans) if (b - a > wb) { wb = b - a; wide = [a, b]; }
    if (wide) best = (wide[0] + wide[1]) * 0.5;
  }
  return best;
}

export function makeBot() {
  return { sm: 0 };
}

export function botInput(g, bot) {
  const m = g.m;
  const w = g.world;
  w.ensure(m.x + 3400);
  const ps = w.plats;

  let ti = g.lastPlat + 1;
  while (ti < ps.length && ps[ti].x + ps[ti].w < m.x - R * 0.4) ti++;

  let vxReq = null;
  for (let k = ti; k < Math.min(ps.length, ti + 5); k++) {
    const p = ps[k];
    const top = w.topOf(p, g.time);
    const t = timeToLand(m.y, m.vy, top - R);
    if (t === null || t < 0.03 || t > 1.45) continue;
    const px = bestPoint(p);
    if (px === null) continue;
    vxReq = clamp((px - m.x) / Math.max(t, 0.075), -VMAX * 0.55, VMAX);
    break;
  }

  let raw;
  if (vxReq === null) raw = clamp((VMAX * 0.5 - m.vx) / GAIN, -1, 1);
  else raw = clamp((vxReq - m.vx) / GAIN, -1, 1);

  // danger override: thorns right under the nose
  for (let k = Math.max(0, ti - 1); k < Math.min(ps.length, ti + 3); k++) {
    const p = ps[k];
    if (!p.spikes.length) continue;
    const top = w.topOf(p, g.time);
    for (const s of p.spikes) {
      const dx = m.x - (s.x0 + s.x1) * 0.5;
      if (Math.abs(dx) < 78 && m.y + R > top - s.h - 46 && m.vy > -220) {
        bot.sm = dx > 0 ? 1 : -1;
        return bot.sm;
      }
    }
  }

  bot.sm += (raw - bot.sm) * 0.5;
  return clamp(bot.sm, -1, 1);
}

export function solve(seed, bounces) {
  const g = createGame(seed >>> 0, { headless: true });
  const bot = makeBot();
  const dt = 1 / 120;
  const want = Math.max(1, bounces | 0);
  const maxSteps = want * 115 + 6000;
  let steps = 0;
  while (g.alive && g.bounces < want && steps < maxSteps) {
    step(g, botInput(g, bot), dt);
    steps++;
  }
  const survived = g.bounces >= want;
  return {
    survived,
    bounces: g.bounces,
    reason: survived ? '' : (g.alive ? 'timeout' : g.reason),
  };
}