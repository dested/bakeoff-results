// bun dev/balance/arch.ts <name|all> <games> : good players who insist on one idea. Which ideas can win?
import { mkdirSync, writeFileSync } from 'fs'; import { good, type Style } from './good'; type S = Record<string, number>;
export const ARCH: Record<string, S> = {
  pickle: { brine: 2, brineb: 2, vinegar: 2, vinegarb: 2, chili: .3, fizz: .4, honey: .6 },
  caramel: { honey: 1.8, honeyb: 2, chili: 2.2, chilia: 2, vinegar: .4, brine: .5, fizz: .4 },
  breath: { chili: 2.2, chilib: 2.5, honey: 1.6, honeyb: 1.6, candle: 1.4, vinegar: .4, fizz: .4 },
  vintage: { fizz: 3, fizzb: 4, honey: 1.4, honeyb: 1.5, candle: 1.5, candlea: 2, chili: .5, pepper: .7 },
  caselot: { fizz: 3, fizza: 4, honey: 1.8, honeyb: 2, candle: 1.4, chili: .5, pepper: .7 },
  lantern: { candle: 2.5, candleb: 3, pepper: 1.3, honey: 1.2, vinegar: .8, chili: .7 },
  bloom: { koji: 60, kojib: 4, pepper: 1.2, chili: 1.3, honey: 1.2 },
  mist: { vinegar: 2.5, vinegara: 3, brine: 1.6, brinea: 1.5, chili: .6, pepper: .7 },
  grinder: { pepper: 2.5, peppera: 2.5, honey: 1.5, honeya: 2, brine: 1.2 },
  sniper: { pepper: 2.5, pepperb: 3, brine: 1.5, brineb: 2, vinegar: 1.5, honey: 1.3, honeya: 2 },
  crystal: { brine: 3, brinea: 4, honey: 1.5, chili: 1.2 },
};
for (const b of ['pepper', 'honey', 'brine', 'candle', 'fizz', 'koji', 'vinegar', 'chili']) ARCH['no-' + b] = { [b]: 0 };
const [, , who = 'all', N = '6', part = '0', parts = '1'] = process.argv; const names = Object.keys(ARCH).filter(n => who === 'all' || who.split(',').includes(n) || (who === 'ban' && n.startsWith('no-')) || (who === 'arch' && !n.startsWith('no-')));
if (import.meta.main) for (const [j, n] of names.entries()) { if (j % +parts !== +part) continue; let top = -1; const nights: number[] = [], L: number[] = [], c: any = {}; for (let i = 0; i < +N; i++) { const soft: S = {}; for (const k in ARCH[n]) soft[k] = ARCH[n][k] === 0 ? 0 : ARCH[n][k] ** .55; const st: Style = { taste: soft, noise: .25, econ: n === 'bloom' ? 1 : i % 2 }; const s = good(i + 100, 1 + i % 5, st); nights.push(s.phase === 'won' ? 31 : s.night); const v = s.night + s.lives / 20 - (s.phase === 'won' ? 0 : 1); if (v > top) { top = v; mkdirSync('/tmp/bal', { recursive: true }); writeFileSync(`/tmp/bal/arch_${n}.json`, JSON.stringify(s.log)); } if (s.phase === 'won') L.push(s.lives); for (const t of s.towers) { const k = t.kind + (t.branch ? '.' + t.branch + t.level : ''); c[k] = (c[k] || 0) + 1; } }
  nights.sort((a, b) => a - b); console.log(n.padEnd(10), 'nights', nights.join(' '), '| won', L.length, 'lives', L.join(' '), '|', Object.entries(c).sort((a: any, b: any) => b[1] - a[1]).slice(0, 8).map(([k, v]: any) => `${k}×${(v / +N).toFixed(1)}`).join(' ')); }
