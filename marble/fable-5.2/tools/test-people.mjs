// How far do people get? A person is the bot with a late, shaky hand. Prints the spread of run lengths.
import { World } from '../src/world.js'; import { Sim } from '../src/sim.js'; import { plan } from '../src/planner.js'; import { DT, plateX } from '../src/rules.js'; import { Rng, clamp, lerp } from '../src/rng.js';
const g = (r) => Math.sqrt(-2 * Math.log(r.next() + 1e-9)) * Math.cos(6.28318 * r.next());
export function person(seed, skill, max = 2000) { // skill: { aim, fitts, lapse, look }
  const w = new World(seed), s = new Sim(w), r = new Rng(seed * 7 + 1); let at = -1, path = null, from, err = 0, n = 0, hand = 0, lag = [];
  while (s.alive && s.bounces < max) {
    if (n++ % 4 === 0) {
      if (at !== s.i) { at = s.i; path = plan(w.rows, s.i, s.i + skill.look - 1, s.x, s.t, { speed: 9, margin: 0.15, obsMargin: 0.12 }) || plan(w.rows, s.i, s.i, s.x, s.t, { speed: 14, margin: 0, obsMargin: 0 }); from = { t: s.t, x: s.x }; const b = w.rows[s.i], a = w.rows[s.i - 1], v = Math.abs(b.gx - s.x) / (b.t - a.t); err = g(r) * (skill.aim + skill.fitts * v) + (b.wind ? g(r) * Math.abs(b.wind) * 0.35 : 0) + (b.plates.some((p) => p.mv) ? g(r) * skill.aim * 0.8 : 0); if (r.chance(skill.lapse)) err += r.sign() * 0.9; }
      let want = s.x; if (path) { const t = s.t + 0.05; let t0 = from.t, x0 = from.x; for (let m = 0; m < path.cps.length; m++) { const c = path.cps[m]; if (t <= c.t) { want = lerp(x0, path.xs[m], clamp((t - t0) / Math.max(1e-3, c.t - t0), 0, 1)); break; } t0 = c.t; x0 = path.xs[m]; want = x0; } }
      hand += clamp(want + err - hand, -14 * DT * 4, 14 * DT * 4); s.target = hand;
    }
    s.step(DT); s.events.length = 0;
  }
  const row = w.rows[s.i]; return { n: s.bounces, t: s.t, why: s.reason, spec: s.alive ? '-' : `${row.spec.path}/${row.spec.plate}/${row.spec.air}`, score: s.score };
}
const kinds = { 'first time': { aim: 0.34, fitts: 0.065, lapse: 0.02, look: 2 }, 'after ten runs': { aim: 0.25, fitts: 0.05, lapse: 0.008, look: 3 }, good: { aim: 0.18, fitts: 0.035, lapse: 0.003, look: 4 }, expert: { aim: 0.12, fitts: 0.025, lapse: 0.0008, look: 5 } };
for (const k in kinds) { const R = []; for (let s = 0; s < 150; s++) R.push(person(s, kinds[k])); R.sort((a, b) => a.n - b.n); const q = (p) => R[Math.floor(p * (R.length - 1))]; const why = {}; for (const x of R) for (const part of x.spec.split('/')) if (part !== 'none' && part !== 'plain' && part !== '-') why[part] = (why[part] || 0) + 1; console.log(k.padEnd(15), 'bounces 10/25/50/75/90%:', [0.1, 0.25, 0.5, 0.75, 0.9].map((p) => q(p).n).join(' '), ' seconds at median:', q(0.5).t.toFixed(0), ' score', q(0.5).score, Object.entries(why).sort((a, b) => b[1] - a[1]).slice(0, 9).map((e) => e.join(':')).join(' ')); }
