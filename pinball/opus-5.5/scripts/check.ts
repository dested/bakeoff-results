import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Game, Table } from '../src/engine/game';
import { flapGame } from '../src/engine/sim';
import { compile as compileMusic } from '../src/audio/score';
import { validate } from '../src/engine/validate';
import { drawMap, shotMap } from './map';

const args = process.argv.slice(2).filter((a) => !a.startsWith('--')), games = Number(process.argv.find((a) => a.startsWith('--games='))?.slice(8) ?? 40); const files = args.length ? args : readdirSync('tables').filter((f) => f.endsWith('.json')).map((f) => join('tables', f)); let bad = 0;
for (const file of files) {
  console.log(`\n=== ${file}`); let def; try { def = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { console.log(`ERROR  not valid JSON: ${(e as Error).message}`); bad++; continue; }
  const ps = validate(def); for (const p of ps) console.log(`${p.level === 'error' ? 'ERROR ' : 'warn  '} ${p.where}: ${p.message}`); if (ps.some((p) => p.level === 'error')) { bad++; continue; }
  if (def.music) try { for (const w of compileMusic(def.music).warnings ?? []) console.log(`warn   music: ${w}`); } catch (e) { console.log(`warn   music: ${(e as Error).message}`); }
  const T = new Table(def); const sc: number[] = [], per: number[] = [], hits: Record<string, number> = {}; let esc = 0, search = 0, lost = 0, slow = 0, dr = 0; const stuck: Record<string, number> = {};
  for (let i = 0; i < games; i++) { let was = 0; const r = flapGame(T, i, 3, (g) => { if (g.searches > was) for (const b of g.world.balls) if (b.mode === 0 && !b.locked) { const k = `[${Math.round(b.x / 10) * 10}, ${Math.round(b.y / 10) * 10}]`; stuck[k] = (stuck[k] ?? 0) + 1; } was = g.searches; }); sc.push(r.score); per.push(...r.perBall); esc += r.escaped; lost += r.lost; slow += +r.timedOut; dr += r.drained; for (const k in r.hits) hits[k] = (hits[k] ?? 0) + r.hits[k]; } search = Object.values(stuck).reduce((a, b) => a + b, 0); sc.sort((a, b) => a - b); per.sort((a, b) => a - b);
  console.log(`played ${games} games with flapping flippers: median score ${sc[games >> 1]}, median ball ${per[per.length >> 1].toFixed(0)} s (aim for 15-35), escaped ${esc}, drained ${dr}/${games * 3}, stuck ${search}x, given up ${lost + slow}`); if (esc || lost || slow) bad++;
  if (search) console.log(`  balls came to rest near ${Object.entries(stuck).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k} x${v}`).join(', ')}. Open the gap there, or tilt the surface.`);
  const live = ['bumper', 'target', 'lane', 'spinner', 'hole', 'ramp', 'sling', 'kickback', 'zone']; const parts = T.parts.filter((p) => live.includes(p.type)); console.log('hits per game: ' + parts.map((p) => [p.id, (hits[p.id!] ?? 0) / games] as const).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v < 1 ? v.toFixed(2) : v.toFixed(1)}`).join(', ')); const never = parts.filter((p) => !hits[p.id!]); if (never.length) console.log(`NEVER HIT: ${never.map((p) => p.id).join(', ')}`);
  const shots = shotMap(T); for (const s of ['left', 'right'] as const) console.log(`clean shots from the ${s} flipper (timings out of 60 that get there first): ${Object.entries(shots.hits[s]).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'}`);
  const out = join(tmpdir(), `${def.id}-map.svg`); writeFileSync(out, drawMap(T, shots.paths)); console.log(`map with every shot drawn: ${out}`); void Game;
}
process.exitCode = bad ? 1 : 0;
