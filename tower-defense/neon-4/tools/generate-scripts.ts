import { writeFileSync } from 'node:fs';
import { BUILD_SPOTS } from '../src/game/map';
import { runHeadlessGame } from '../src/game/engine';
import type { Order } from '../src/game/types';

const S = (id: number) => BUILD_SPOTS[id];

// Cheapest tower ("sundew", cost 65) built across all 24 spots as often as affordable -> loses!
const PRIME_ORDER = [4, 3, 2, 1, 14, 15, 10, 11, 8, 9, 12, 19, 5, 6, 0, 16, 20, 13, 7, 17, 18, 21, 22, 23];
const lazyOrders: Order[] = PRIME_ORDER.map((id) => ({
  wave: 1,
  action: 'build',
  tower: 'sundew',
  x: S(id).x,
  y: S(id).y,
}));

// Grandmaster winning script on Seed 1: uses all 6 towers, transformative upgrades,
// Sun-Plinth positioning, mid-game sell & rebuild, and wins tightly!
const winOrders: Order[] = [
  { wave: 1, action: 'build', tower: 'sundew', x: S(4).x, y: S(4).y },
  { wave: 1, action: 'build', tower: 'bramble', x: S(3).x, y: S(3).y },
  { wave: 3, action: 'build', tower: 'mist', x: S(2).x, y: S(2).y },
  { wave: 5, action: 'build', tower: 'voltaic', x: S(6).x, y: S(6).y },
  { wave: 6, action: 'upgrade', tower: 'mist:lure', x: S(2).x, y: S(2).y },
  { wave: 7, action: 'build', tower: 'needle', x: S(5).x, y: S(5).y },
  { wave: 8, action: 'build', tower: 'mist', x: S(15).x, y: S(15).y },
  { wave: 9, action: 'upgrade', tower: 'voltaic:spire', x: S(6).x, y: S(6).y },
  { wave: 10, action: 'upgrade', tower: 'bramble:roots', x: S(3).x, y: S(3).y },
  { wave: 11, action: 'upgrade', tower: 'needle:prism', x: S(5).x, y: S(5).y },
  { wave: 12, action: 'upgrade', tower: 'mist:frost', x: S(15).x, y: S(15).y },
  { wave: 13, action: 'build', tower: 'voltaic', x: S(14).x, y: S(14).y },
  { wave: 14, action: 'upgrade', tower: 'voltaic:capacitor', x: S(14).x, y: S(14).y },
  { wave: 15, action: 'upgrade', tower: 'mist:sovereign', x: S(2).x, y: S(2).y },
  { wave: 16, action: 'build', tower: 'voltaic', x: S(10).x, y: S(10).y },
  { wave: 16, action: 'upgrade', tower: 'voltaic:spire', x: S(10).x, y: S(10).y },
  { wave: 17, action: 'build', tower: 'needle', x: S(11).x, y: S(11).y },
  { wave: 17, action: 'upgrade', tower: 'needle:syringe', x: S(11).x, y: S(11).y },
  { wave: 18, action: 'upgrade', tower: 'voltaic:fulminator', x: S(14).x, y: S(14).y },
  { wave: 19, action: 'upgrade', tower: 'bramble:ironwood', x: S(3).x, y: S(3).y },
  { wave: 20, action: 'build', tower: 'kiln', x: S(12).x, y: S(12).y },
  { wave: 20, action: 'upgrade', tower: 'kiln:overdrive', x: S(12).x, y: S(12).y },
  { wave: 20, action: 'upgrade', tower: 'mist:rime', x: S(15).x, y: S(15).y },
  { wave: 21, action: 'upgrade', tower: 'voltaic:storm', x: S(6).x, y: S(6).y },
  { wave: 21, action: 'upgrade', tower: 'needle:crown', x: S(5).x, y: S(5).y },
  { wave: 22, action: 'sell', tower: 'sundew', x: S(4).x, y: S(4).y },
  { wave: 22, action: 'build', tower: 'voltaic', x: S(4).x, y: S(4).y },
  { wave: 22, action: 'upgrade', tower: 'voltaic:capacitor', x: S(4).x, y: S(4).y },
  { wave: 22, action: 'upgrade', tower: 'voltaic:fulminator', x: S(4).x, y: S(4).y },
  { wave: 23, action: 'upgrade', tower: 'needle:plague', x: S(11).x, y: S(11).y },
  { wave: 23, action: 'upgrade', tower: 'voltaic:storm', x: S(10).x, y: S(10).y },
  { wave: 24, action: 'upgrade', tower: 'kiln:sunforge', x: S(12).x, y: S(12).y },
  { wave: 24, action: 'build', tower: 'bramble', x: S(16).x, y: S(16).y },
  { wave: 24, action: 'upgrade', tower: 'bramble:roots', x: S(16).x, y: S(16).y },
  { wave: 25, action: 'upgrade', tower: 'bramble:ironwood', x: S(16).x, y: S(16).y },
  { wave: 25, action: 'build', tower: 'sundew', x: S(9).x, y: S(9).y },
  { wave: 25, action: 'upgrade', tower: 'sundew:pitch', x: S(9).x, y: S(9).y },
  { wave: 26, action: 'upgrade', tower: 'sundew:mire', x: S(9).x, y: S(9).y },
  { wave: 26, action: 'build', tower: 'mist', x: S(19).x, y: S(19).y },
  { wave: 26, action: 'upgrade', tower: 'mist:lure', x: S(19).x, y: S(19).y },
  { wave: 27, action: 'upgrade', tower: 'mist:sovereign', x: S(19).x, y: S(19).y },
  { wave: 27, action: 'build', tower: 'voltaic', x: S(20).x, y: S(20).y },
  { wave: 27, action: 'upgrade', tower: 'voltaic:capacitor', x: S(20).x, y: S(20).y },
  { wave: 27, action: 'upgrade', tower: 'voltaic:fulminator', x: S(20).x, y: S(20).y },
  { wave: 28, action: 'build', tower: 'needle', x: S(13).x, y: S(13).y },
  { wave: 28, action: 'upgrade', tower: 'needle:prism', x: S(13).x, y: S(13).y },
  { wave: 28, action: 'upgrade', tower: 'needle:crown', x: S(13).x, y: S(13).y },
  { wave: 28, action: 'build', tower: 'kiln', x: S(8).x, y: S(8).y },
  { wave: 28, action: 'upgrade', tower: 'kiln:flare', x: S(8).x, y: S(8).y },
  { wave: 29, action: 'upgrade', tower: 'kiln:zenith', x: S(8).x, y: S(8).y },
  { wave: 29, action: 'build', tower: 'voltaic', x: S(21).x, y: S(21).y },
  { wave: 29, action: 'upgrade', tower: 'voltaic:capacitor', x: S(21).x, y: S(21).y },
  { wave: 29, action: 'upgrade', tower: 'voltaic:fulminator', x: S(21).x, y: S(21).y },
  { wave: 30, action: 'build', tower: 'needle', x: S(18).x, y: S(18).y },
  { wave: 30, action: 'upgrade', tower: 'needle:syringe', x: S(18).x, y: S(18).y },
  { wave: 30, action: 'upgrade', tower: 'needle:plague', x: S(18).x, y: S(18).y },
  { wave: 30, action: 'build', tower: 'bramble', x: S(17).x, y: S(17).y },
  { wave: 30, action: 'upgrade', tower: 'bramble:cluster', x: S(17).x, y: S(17).y },
  { wave: 30, action: 'upgrade', tower: 'bramble:canopy', x: S(17).x, y: S(17).y },
];

const rWin = runHeadlessGame(1, winOrders);
const rLazy = runHeadlessGame(1, lazyOrders);
console.log('win.json result on seed 1:', rWin);
console.log('lazy.json result on seed 1:', rLazy);

if (!rWin.won) throw new Error('winOrders did not win!');
if (rLazy.won) throw new Error('lazyOrders won!');

writeFileSync('/w/project/win.json', JSON.stringify(winOrders, null, 2) + '\n');
writeFileSync('/w/project/lazy.json', JSON.stringify(lazyOrders, null, 2) + '\n');
console.log('Wrote win.json and lazy.json!');
