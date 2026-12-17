// Finds good stretches of autopilot play for the attract film.
//   tsx scripts/film.ts scan <table> <firstSeed> <lastSeed> <seconds>   record games to /tmp/film
//   tsx scripts/film.ts best <table> <windowSeconds>                    rank stretches
//   tsx scripts/film.ts log  <table> <seed> <from> <to>                 what happens when
//   tsx scripts/film.ts cut  <table>:<seed>:<from>:<to> ...             write src/app/film.json
import fs from 'node:fs';
import { compileLayout } from '../src/sim/layout';
import { Game, Program } from '../src/sim/game';
import { Autopilot } from '../src/sim/autopilot';
import { recordTick, type Press } from '../src/app/pilot.worker';

const [cmd, ...a] = process.argv.slice(2), DIR = '/tmp/film'; fs.mkdirSync(DIR, { recursive: true });
const load = (id: string) => { const raw = fs.readFileSync(`tables/${id}.json`, 'utf8'); return { raw, P: new Program(compileLayout(JSON.parse(raw))) }; };
type E = [number, string];
interface Rec { table: string; seed: string; presses: Press[]; events: E[]; score: number; end: number }
const file = (t: string, s: string) => `${DIR}/${t}-${s}.json`;

if (cmd === 'scan') {
  const [id, s0, s1, secs] = a, { P } = load(id);
  for (let s = +s0; s <= +s1; s++) {
    const g = new Game(P, s, { balls: 3 }), ap = new Autopilot(g, { sloppy: 3 }), presses: Press[] = [], events: E[] = [];
    while (g.phase !== 'over' && g.seconds < +secs) {
      recordTick(g, ap, presses); const t = g.world.tick;
      for (const f of g.fx!) { if (f.k === 'hit' && f.main) { const e = P.L.els[f.el]; if (['ramp', 'kicker', 'drops', 'target', 'spinner', 'bumper', 'sling', 'rollover'].includes(e.type)) events.push([t, `${e.type}:${e.id}`]); } else if (f.k === 'say') events.push([t, `say:${f.text}|${f.sub ?? ''}|${f.big ? 1 : 0}`]); else if (['multiball', 'drain', 'saved', 'launch', 'prop', 'flash', 'ballStart', 'serve'].includes(f.k)) events.push([t, f.k + (f.k === 'multiball' ? ':' + f.on : '')]); }
      g.fx!.length = 0;
    }
    fs.writeFileSync(file(id, String(s)), JSON.stringify({ table: id, seed: String(s), presses, events, score: g.score, end: g.world.tick } satisfies Rec)); console.log(id, s, 'score', g.score, 'secs', g.seconds, 'escaped', g.world.escaped);
  }
} else if (cmd === 'best') {
  const [id, win] = a, W = +win * 1000, out: [number, string, number, number][] = [];
  for (const f of fs.readdirSync(DIR).filter((f) => f.startsWith(id + '-'))) {
    const r: Rec = JSON.parse(fs.readFileSync(`${DIR}/${f}`, 'utf8'));
    for (let t = 0; t + W <= r.end; t += 1000) {
      let v = 0; const seen = new Map<string, number>(); let drains = 0;
      for (const [k, e] of r.events) if (k >= t && k < t + W) { const n = seen.get(e) ?? 0; seen.set(e, n + 1); const d = 1 / (1 + n * 0.5); if (e.startsWith('ramp:')) v += 3 * d; else if (e.startsWith('kicker:')) v += 3 * d; else if (e.startsWith('drops:')) v += 1.2 * d; else if (e.startsWith('target:')) v += 0.8 * d; else if (e.startsWith('say:') && e.endsWith('|1')) v += 8 * d; else if (e.startsWith('say:')) v += 2 * d; else if (e === 'multiball:true') v += k < t + W * 0.6 ? 14 : 4; else if (e === 'drain') drains++; else if (e.startsWith('bumper:')) v += 0.15 * d; }
      v -= drains * 14; out.push([v, r.seed, t / 1000, t / 1000 + +win]);
    }
  }
  out.sort((p, q) => q[0] - p[0]); const shown: typeof out = []; for (const o of out) { if (shown.some((s) => s[1] === o[1] && Math.abs(s[2] - o[2]) < 8)) continue; shown.push(o); if (shown.length >= 12) break; }
  for (const o of shown) console.log(o[0].toFixed(1), 'seed', o[1], 'from', o[2], 'to', o[3]);
} else if (cmd === 'log') {
  const [id, seed, from, to] = a, r: Rec = JSON.parse(fs.readFileSync(file(id, seed), 'utf8'));
  for (const [t, e] of r.events) if (t >= +from * 1000 && t < +to * 1000 && !e.startsWith('bumper') && !e.startsWith('spinner') && !e.startsWith('rollover:lane')) console.log((t / 1000 - +from).toFixed(2).padStart(6), e);
} else if (cmd === 'cut') {
  const segs = a.map((q) => { const [table, seed, from, to] = q.split(':'), r: Rec = JSON.parse(fs.readFileSync(file(table, seed), 'utf8')), { raw } = load(table); return { table, seed: Number.isNaN(+seed) ? seed : +seed, from: Math.round(+from * 1000), to: Math.round(+to * 1000), sum: sum(JSON.stringify(JSON.parse(raw))), presses: r.presses.filter((p) => p.t <= +to * 1000 + 45000).map((p) => [p.t, p.b]) }; });
  fs.writeFileSync('src/app/film.json', JSON.stringify(segs)); console.log('src/app/film.json', fs.statSync('src/app/film.json').size, 'bytes');
}
export function sum(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
