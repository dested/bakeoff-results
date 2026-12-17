// Are two flavours better together than apart? Same jars, same money, same nights; only where the second one stands changes.
// Prints the damage done to pests on nights 12 to 22 with the pair sharing a stretch of trail, and with it split between two stretches.
import { Sim } from '../../src/sim/sim'; type J = [string, number, number, ('a' | 'b')?, number?];
const run = (jars: J[], night: number, seed: number) => { const s = new Sim(seed); s.sugar = 1e6; s.lives = 1e9; s.night = night - 1; for (const [k, x, y, p, l = 1] of jars) { const e = s.build(k as any, x, y); if (e) throw new Error(k + x + ',' + y + ' ' + e); for (let i = 1; i < l; i++) s.upgrade(x, y, p); } s.startNight(); while (s.phase === 'wave') s.step(); let d = 0; for (const t of s.towers) d += t.dealt + t.assist; return d; };
const P: J[] = [['pepper', 12, 6, 'a', 2], ['pepper', 4, 4, 'a', 2]];
const pairs: [string, J, J, J, J, J[]][] = [ // name, first at centre, second at centre, second moved away, first moved away
  ['Pickled  (brine + vinegar)', ['brine', 11, 5], ['vinegar', 13, 5], ['vinegar', 5, 3], ['brine', 5, 5], P],
  ['Caramel  (honey + chili)', ['honey', 13, 5], ['chili', 12, 10], ['chili', 1, 7], ['honey', 5, 3], P],
  ['Caramel  (honey + breath)', ['honey', 13, 5], ['chili', 11, 5, 'b', 2], ['chili', 5, 3, 'b', 2], ['honey', 5, 5], P],
  ['Froth    (honey + fizz)', ['honey', 13, 5], ['fizz', 11, 5], ['fizz', 5, 5], ['honey', 5, 3], P],
  ['Doused   (brine + breath)', ['brine', 11, 5], ['chili', 13, 5, 'b', 3], ['chili', 5, 3, 'b', 3], ['brine', 5, 5], []],
];
export function combos() { return pairs.map(([name, A, B, B2, A2, rest]) => { let tog = 0, apart = 0; for (let n = 12; n <= 22; n++) for (const sd of [1, 2]) { tog += run([A, B, ...rest], n, sd) + run([A2, B2, ...rest], n, sd); apart += run([A, B2, ...rest], n, sd) + run([A2, B, ...rest], n, sd); } return { name, ratio: tog / apart }; }); }
if (import.meta.main) for (const c of combos()) console.log(c.name.padEnd(30), 'together / apart =', c.ratio.toFixed(2));
