// Casual first-timer strategy. Waves 1-10 mirror a well-played opening (they
// kill the first lord). Waves 11-15 they keep building what the previews say
// (lantern for burrowers, snare, extra thorns/frost) — but they never learn
// the optimized synergies: no venom/jelly economy, no CC chain, no buff
// lanterns, no rear poison network, no sell-swap plays. The gap opens at
// wave 16+ and the second lord finishes them. Target: loses ~wave 20.
import { SPOTS } from '../js/data.js';
const S = (i) => ({ x: SPOTS[i].x, y: SPOTS[i].y });
const B = (w, type, i) => ({ wave: w, action: 'build', tower: type, ...S(i) });
const U = (w, type, i, upgrade) => ({ wave: w, action: 'upgrade', tower: type, ...S(i), upgrade });
export const orders = [
  // --- waves 1-10: solid opening, first lord dies ---
  B(1, 'thorn', 0), B(1, 'thorn', 1), B(1, 'frost', 2),
  B(2, 'acid', 8),
  B(3, 'hive', 10),
  U(4, 'acid', 8, 'corrosive'),
  B(5, 'thorn', 9), U(5, 'thorn', 0, 'poison'),
  B(6, 'mortar', 19), U(6, 'thorn', 1, 'pierce'),
  B(7, 'hive', 14), U(7, 'hive', 10, 'twin'),
  B(8, 'arc', 17), U(8, 'acid', 8, 'caustic'),
  B(9, 'frost', 11), U(9, 'mortar', 19, 'shrapnel'),
  B(10, 'hive', 20), B(10, 'snare', 12), B(10, 'thorn', 30), B(10, 'thorn', 32),
  U(10, 'frost', 2, 'rime'), U(10, 'mortar', 19, 'siege'),
  // --- waves 11-15: reactive building, no economy ---
  B(11, 'lantern', 26), B(11, 'hive', 25), B(11, 'snare', 29),
  U(12, 'lantern', 26, 'warding'), B(12, 'arc', 13), B(12, 'thorn', 33),
  U(13, 'arc', 17, 'fork'), B(13, 'thorn', 21), U(13, 'snare', 29, 'entangle'), B(13, 'frost', 27),
  B(14, 'frost', 18), U(14, 'thorn', 21, 'poison'),
  B(15, 'thorn', 16),
  // --- wave 16+: the divergence. Good player buys jelly/cluster/whiteout/
  // overcharge here; casual keeps piling basic towers instead. ---
  B(17, 'arc', 22),
  B(18, 'hive', 24),
  U(20, 'frost', 11, 'whiteout'),                 // second lord — it leaks
  U(21, 'thorn', 30, 'pierce'),
  U(22, 'thorn', 9, 'volley'),
];
export default orders;
