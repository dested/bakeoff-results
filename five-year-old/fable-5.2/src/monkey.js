// Two wild hands. Plays the real game through the same three functions real
// fingers use (touch, move, lift), without drawing or sound, as fast as it goes.
import { makeRng } from './util.js';

export function monkey(game, audio, fx, save, seed = 1, seconds = 60) {
  const r = makeRng(seed * 7919 + 13), STEP = 1 / 30, STUCK = 8; const keep = save.frozen; save.frozen = true; audio.suspendAll(true); fx.off = true; game.liftAll();
  const s0 = { ...game.stats }; game.stats = { actions: 0, reactions: 0, kinds: {} }; const t0 = game.time; let quiet = 0, longest = 0, seen = game.time, errors = 0, days = 0, day = save.day, calm = 0; const phases = {}; const fingers = [];
  let nextTap = 0, mood = 'wild', moodT = 0, id = 9000;
  const n = Math.round(seconds / STEP);
  for (let i = 0; i < n; i++) {
    const t = i * STEP; moodT -= STEP; if (moodT <= 0) { mood = r.pick(['wild', 'wild', 'taps', 'drags', 'holds', 'slow', 'corner']); moodT = r.range(4, 18); }
    try {
      if (t >= nextTap && fingers.length < 10) {
        const W = game.W, H = game.H; let x = r() * W, y = r() * H; if (mood === 'corner') { x = r() * W * 0.2; y = H * (0.8 + r() * 0.2); }
        const hold = mood === 'holds' ? r.range(0.3, 4.5) : mood === 'drags' ? r.range(0.3, 1.8) : r.chance(0.15) ? r.range(0.2, 1.5) : r.range(0.03, 0.16); const drag = mood === 'drags' ? 1 : mood === 'wild' ? (r.chance(0.35) ? 1 : 0) : r.chance(0.1) ? 1 : 0;
        const f = { id: id++, x, y, end: t + hold, vx: drag * r.range(-1, 1) * W * 1.2, vy: drag * r.range(-1, 1) * H * 1.2 }; game.touch(f.id, x, y); fingers.push(f);
        nextTap = t + (mood === 'slow' ? r.range(0.5, 2) : mood === 'wild' ? r.range(0.03, 0.22) : r.range(0.15, 0.8));
      }
      for (let k = fingers.length - 1; k >= 0; k--) { const f = fingers[k]; if (f.vx || f.vy) { f.x += f.vx * STEP; f.y += f.vy * STEP; if (f.x < 0 || f.x > game.W) f.vx *= -1; if (f.y < 0 || f.y > game.H) f.vy *= -1; game.move(f.id, f.x, f.y); } if (t >= f.end) { if (r.chance(0.97)) game.lift(f.id); fingers.splice(k, 1); } } // now and then a finger is never reported as lifted
      game.step(STEP);
    } catch (e) { errors++; if (errors < 4) console.warn('monkey', e); }
    if ((game.lastReact ?? -1) > seen) { seen = game.lastReact; quiet = 0; } else quiet += STEP; if (quiet > longest) longest = quiet; phases[game.phase] = (phases[game.phase] || 0) + STEP; if (save.day !== day) { days++; day = save.day; }
  }
  const bad = !Number.isFinite(game.time) || game.herd.some(u => !Number.isFinite(u.x + u.y + u.z)); const out = { actions: game.stats.actions, reactions: game.stats.reactions, longestQuiet: Math.round(longest * 100) / 100, stuck: longest > STUCK || errors > 0 || bad };
  window.__kid.lastMonkey = { ...out, errors, days, phases, kinds: game.stats.kinds, seconds: game.time - t0, herd: game.herd.map(u => u.name + ':' + u.state), counts: { bubbles: game.bubbles.length, queue: game.queue.length, ducks: game.ducks.length, things: game.things.length, foods: game.foods.length } };
  game.liftAll(); game.stats = s0; save.frozen = keep; audio.suspendAll(false); fx.off = false; return out;
}
