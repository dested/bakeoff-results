// Good-player strategy for seed 1. Choreographed plan: what to build/upgrade and when.
// Gold-budgeted: every wave's spend fits the income up to that point.
import { SPOTS } from '../js/data.js';

const S = (i) => ({ x: SPOTS[i].x, y: SPOTS[i].y });
const build = (w, type, i) => ({ wave: w, action: 'build', tower: type, ...S(i) });
const upg = (w, type, i, upgrade) => ({ wave: w, action: 'upgrade', tower: type, ...S(i), upgrade });
const sell = (w, type, i) => ({ wave: w, action: 'sell', tower: type, ...S(i) });

export const orders = [
  // --- opening: gate thorns + frost corner ---
  build(1, 'thorn', 0), build(1, 'thorn', 1), build(1, 'frost', 2),
  // --- husks at w4: acid corner, then melt their armor ---
  build(2, 'acid', 8),
  upg(4, 'acid', 8, 'corrosive'),
  // --- moths at w6: anti-air priority ---
  build(3, 'hive', 10),
  build(5, 'thorn', 9), upg(5, 'thorn', 0, 'poison'),
  build(6, 'mortar', 19), upg(6, 'thorn', 1, 'pierce'),
  build(7, 'hive', 14), upg(7, 'hive', 10, 'twin'),
  build(8, 'arc', 17), upg(8, 'acid', 8, 'caustic'),
  build(9, 'frost', 11), upg(9, 'mortar', 19, 'shrapnel'),
  // --- before the w10 lord: mid AA, webs, rear cover (last chance before the Heartwood), rime, siege ---
  build(10, 'hive', 20), build(10, 'snare', 12), build(10, 'thorn', 30), build(10, 'thorn', 32),
  upg(10, 'frost', 2, 'rime'), upg(10, 'mortar', 19, 'siege'),
  // --- burrowers at w12: lantern reveal; rear snare + final-approach thorn ---
  build(11, 'lantern', 26), build(11, 'hive', 25), build(11, 'snare', 29),
  upg(12, 'lantern', 26, 'warding'), build(12, 'arc', 13), build(12, 'thorn', 33), upg(12, 'hive', 25, 'venom'),
  upg(13, 'arc', 17, 'fork'), build(13, 'thorn', 21), upg(13, 'snare', 29, 'entangle'), build(13, 'frost', 27),
  upg(14, 'snare', 12, 'leech'), build(14, 'frost', 18), upg(14, 'thorn', 21, 'poison'),
  upg(15, 'thorn', 9, 'volley'), build(15, 'thorn', 16),
  upg(16, 'hive', 10, 'jelly'), upg(16, 'mortar', 19, 'cluster'), upg(16, 'frost', 18, 'whiteout'),
  upg(17, 'arc', 13, 'overcharge'), upg(17, 'thorn', 30, 'poison'), upg(17, 'hive', 14, 'jelly'),
  upg(18, 'hive', 20, 'twin'), upg(18, 'thorn', 0, 'volley'), build(18, 'arc', 31), upg(18, 'hive', 25, 'jelly'),
  upg(19, 'thorn', 1, 'poison'), upg(19, 'thorn', 16, 'poison'), upg(19, 'frost', 27, 'whiteout'), upg(19, 'arc', 31, 'static'), build(19, 'thorn', 7),
  upg(20, 'frost', 11, 'whiteout'), build(20, 'hive', 24), build(20, 'hive', 23), build(20, 'arc', 22),
  upg(20, 'thorn', 32, 'poison'), upg(20, 'thorn', 33, 'poison'),  // rear chips the lord on the last stretch
  build(21, 'hive', 28), upg(21, 'lantern', 26, 'haste'), upg(21, 'thorn', 30, 'pierce'), build(21, 'lantern', 6), upg(21, 'arc', 31, 'fork'), upg(21, 'thorn', 7, 'poison'),
  upg(22, 'arc', 17, 'static'), upg(22, 'hive', 28, 'twin'),
  upg(22, 'hive', 14, 'twin'), upg(22, 'hive', 14, 'venom'), upg(22, 'hive', 10, 'venom'), upg(22, 'arc', 13, 'fork'), upg(22, 'arc', 13, 'static'),
  build(23, 'thorn', 15), upg(23, 'thorn', 9, 'pierce'), upg(23, 'thorn', 9, 'poison'),
  upg(23, 'thorn', 16, 'pierce'), upg(23, 'thorn', 16, 'volley'), upg(23, 'frost', 18, 'deepfreeze'), upg(23, 'frost', 18, 'rime'),
  // w24: the rear thorn has served its purpose — swap it for a mortar over the last stretch
  upg(24, 'hive', 20, 'jelly'), upg(24, 'snare', 29, 'mines'),
  sell(24, 'thorn', 30), build(24, 'mortar', 30), upg(24, 'hive', 20, 'venom'), upg(24, 'thorn', 21, 'volley'),
  upg(24, 'thorn', 32, 'pierce'), upg(24, 'thorn', 32, 'volley'), upg(24, 'lantern', 26, 'sunwell'),  // rear mortar over y590 + column bottoms; thorn@32 stays for moths
  upg(25, 'acid', 8, 'sky'), upg(25, 'mortar', 30, 'shrapnel'), upg(25, 'thorn', 33, 'pierce'), upg(25, 'thorn', 33, 'volley'),
  upg(25, 'hive', 24, 'venom'), upg(25, 'frost', 27, 'deepfreeze'), upg(25, 'frost', 27, 'rime'), upg(25, 'arc', 31, 'overcharge'),
  upg(26, 'mortar', 30, 'cluster'), upg(26, 'hive', 23, 'venom'), upg(26, 'thorn', 15, 'pierce'), upg(26, 'thorn', 15, 'poison'),
  upg(26, 'hive', 23, 'twin'), upg(26, 'frost', 11, 'deepfreeze'), upg(26, 'frost', 11, 'rime'), upg(26, 'snare', 12, 'entangle'),
  upg(27, 'snare', 12, 'mines'), upg(27, 'thorn', 21, 'pierce'), upg(27, 'hive', 24, 'twin'), upg(27, 'mortar', 30, 'siege'),
  upg(27, 'thorn', 0, 'pierce'), upg(27, 'thorn', 1, 'volley'), upg(27, 'hive', 24, 'jelly'), upg(27, 'arc', 22, 'static'),
  upg(28, 'hive', 28, 'venom'), upg(28, 'hive', 28, 'jelly'), upg(28, 'arc', 22, 'overcharge'),
  upg(28, 'lantern', 6, 'warding'), upg(28, 'lantern', 6, 'haste'), upg(28, 'lantern', 6, 'sunwell'),
  upg(29, 'arc', 22, 'fork'), upg(29, 'thorn', 15, 'volley'), upg(29, 'frost', 2, 'deepfreeze'),
  upg(29, 'thorn', 7, 'pierce'), upg(29, 'thorn', 7, 'volley'), upg(29, 'snare', 29, 'leech'),
  upg(29, 'hive', 23, 'jelly'), upg(29, 'arc', 17, 'overcharge'),
  upg(30, 'hive', 25, 'twin'),
];

export default orders;