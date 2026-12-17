// bun dev/balance/opt.ts <seed> <seconds> <out.json> [start.json]
// Annealed search over build orders. Environment:
//   WT  eight weights, how often each kind is picked (pepper,honey,brine,candle,fizz,koji,vinegar,chili); 0 bans it
//   BAN comma list of upgrade ids never taken   SEEDS comma list of game seeds   TARGET stop once this fitness is reached
import { rng } from './lib'; import { runGame, type Order, type Sim } from '../../src/sim/sim'; import { SPOTS, TOWERS, TOWER, ENEMY, hpMul } from '../../src/sim/data';
import { writeFileSync, readFileSync } from 'fs';
const [, , sd, secs, out, start] = process.argv; const r = rng(Number(sd) * 7919 + 13); const K = TOWERS.map(t => t.id) as string[]; const pick = <T,>(a: T[]) => a[(r() * a.length) | 0];
const seeds = (process.env.SEEDS || '1').split(',').map(Number), target = Number(process.env.TARGET || 99), ban = new Set((process.env.BAN || '').split(','));
const W = (process.env.WT || '10,7,8,5,9,4,8,8').split(',').map(Number); const tot = W.reduce((a, b) => a + b); const wk = () => { let z = r() * tot; for (let i = 0; i < K.length; i++) { z -= W[i]; if (z < 0) return K[i]; } return K[W.findIndex(w => w > 0)]; };
/** nights survived, plus how much of the last night was chewed through, plus a little for lives */
export function score(g: Sim): number {
  if (g.phase === 'won') return 30 + g.lives * 0.05; let left = 0, all = 0; const m = hpMul(g.night); for (const s of g.spawns) all += ENEMY[s.kind].hp * m; for (let i = g.spawnI; i < g.spawns.length; i++) left += ENEMY[g.spawns[i].kind].hp * m; for (const e of g.enemies) if (e.gone !== 1) left += Math.max(0, e.hp); return g.night - 1 + 0.98 * Math.max(0, 1 - left / all);
}
const fit = (o: Order[]) => { let f = 0; for (const s of seeds) f += score(runGame(s, o)); return f / seeds.length; };
const pa = (k: string): 'a' | 'b' => { const d = TOWER[k as 'pepper']; const a = !ban.has(d.a[0].id), b = !ban.has(d.b[0].id); return a && b ? (r() < .5 ? 'a' : 'b') : a ? 'a' : 'b'; };
function clean(o: Order[]): Order[] { // drop senseless orders, keep names right
  const at = new Map<string, { k: string; l: number; p: any }>(); const res: Order[] = [];
  for (const q of o) { const key = q.x + ',' + q.y, t = at.get(key);
    if (q.action === 'build') { if (t) continue; at.set(key, { k: q.tower, l: 1, p: null }); res.push(q); }
    else if (q.action === 'upgrade') { if (!t || t.l >= 3) continue; const p = t.p || q.path || 'a'; if (ban.has(TOWER[t.k as 'pepper'][p as 'a'][t.l - 1].id)) continue; t.l++; t.p = p; res.push({ wave: 1, action: 'upgrade', tower: t.k, x: q.x, y: q.y, path: p }); }
    else if (q.action === 'sell') { if (!t) continue; at.delete(key); res.push({ ...q, tower: t.k }); } }
  return res; }
function rnd(): Order[] { const o: Order[] = []; const used = new Set<number>(); for (let i = 0; i < 24; i++) { const s = (r() * SPOTS.length) | 0; if (used.has(s)) continue; used.add(s); o.push({ wave: 1, action: 'build', tower: wk(), x: SPOTS[s].x, y: SPOTS[s].y }); const q = pick(o.filter(z => z.action === 'build')); for (let k = 0; k < 2; k++) if (r() < .7) o.push({ wave: 1, action: 'upgrade', tower: q.tower, x: q.x, y: q.y, path: pa(q.tower) }); } return o; }
function mut(o: Order[]): Order[] { o = o.map(q => ({ ...q })); const n = 1 + (r() * 3 | 0); for (let i = 0; i < n; i++) { const z = r();
  if (z < .17) { const s = pick(SPOTS); o.splice(r() * (o.length + 1) | 0, 0, { wave: 1, action: 'build', tower: wk(), x: s.x, y: s.y }); }
  else if (z < .40) { const b = o.filter(q => q.action === 'build'); if (!b.length) continue; const q = pick(b), j = o.indexOf(q), p = pa(q.tower); o.splice(j + 1 + (r() * (o.length - j) | 0), 0, { wave: 1, action: 'upgrade', tower: q.tower, x: q.x, y: q.y, path: p }); if (r() < .4) o.splice(j + 2 + (r() * (o.length - j - 1) | 0), 0, { wave: 1, action: 'upgrade', tower: q.tower, x: q.x, y: q.y, path: p }); }
  else if (z < .53) { if (o.length > 3) o.splice(r() * o.length | 0, 1); }
  else if (z < .72) { const a = r() * o.length | 0, q = o.splice(a, 1)[0], b = Math.max(0, Math.min(o.length, a + ((r() * 2 - 1) * (r() < .5 ? 4 : 20)) | 0)); o.splice(b, 0, q); }
  else if (z < .82) { const q = pick(o); if (q.action === 'build') { q.tower = wk(); const p = pa(q.tower); for (const w of o) if (w.action === 'upgrade' && w.x === q.x && w.y === q.y) w.path = p; } }
  else if (z < .92) { const b = o.filter(q => q.action === 'build'); if (!b.length) continue; const q = pick(b), s = pick(SPOTS), x = q.x, y = q.y; for (const w of o) { if (w.x === x && w.y === y) { w.x = s.x; w.y = s.y; } else if (w.x === s.x && w.y === s.y) { w.x = x; w.y = y; } } }
  else { const u = o.filter(q => q.action === 'upgrade'); if (u.length) { const q = pick(u), p = q.path === 'a' ? 'b' : 'a'; for (const w of o) if (w.x === q.x && w.y === q.y && w.action === 'upgrade') w.path = p; } } } return clean(o); }
let cur: Order[] | null = start && start !== '-' ? clean(JSON.parse(readFileSync(start, 'utf8')).map((q: any) => ({ ...q, wave: 1, path: q.path }))) : null, fc = 0;
if (!cur) { for (let i = 0; i < 30; i++) { const c = clean(rnd()), f = fit(c); if (f >= fc) { fc = f; cur = c; } } } else fc = fit(cur);
let best = cur!, fb = fc, it = 0; const T0 = performance.now(), D = Number(secs) * 1000;
while (performance.now() - T0 < D && fb < target) { const T = 0.5 * (1 - (performance.now() - T0) / D) + 0.015; const c = mut(cur!), f = fit(c); it++; if (f >= fc || r() < Math.exp((f - fc) / T)) { cur = c; fc = f; } if (f > fb) { fb = f; best = c; } if (it % 250 === 0 && fc < fb - 1) { cur = best; fc = fb; } }
writeFileSync(out, JSON.stringify(best));
const g = runGame(1, best); const cnt: any = {}; for (const t of g.towers) { const n = t.kind + (t.branch ? '.' + t.branch + t.level : ''); cnt[n] = (cnt[n] || 0) + 1; }
console.log(`#${sd} fit ${fb.toFixed(2)} it ${it} ${g.phase} n${g.night} L${g.lives} sugar ${g.sugar | 0}`, JSON.stringify(cnt));
