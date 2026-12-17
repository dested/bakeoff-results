import { HANDMADE } from "../js/maps.js";
import { playMatch } from "./simtest.js";

const configs = [
  { name: "gen4", sides: ["hard", "hard", "medium", "hard"], map: null },
  { name: "gen3", sides: ["hard", "hard", "hard"], map: null },
  { name: "cross", sides: ["hard", "medium", "hard", "medium"], map: HANDMADE[0] },
  { name: "ring", sides: ["hard", "hard", "medium", "medium", "hard", "hard"], map: HANDMADE[2] },
  { name: "anvil", sides: ["hard", "medium", "hard"], map: HANDMADE[3] },
];

const results = [];
for (const cfg of configs) {
  for (let seed = 1; seed <= 300; seed++) {
    const r = playMatch(seed * 31 + cfg.name.length, cfg.sides, cfg.map);
    if (r.timedOut) continue;
    if (r.seconds < 40 || r.seconds > 72) continue;
    if (r.captures < 5) continue;
    if (r.orders < 70) continue;
    results.push({ cfg: cfg.name, sides: cfg.sides, map: cfg.map ? cfg.map.name : null, seed: seed * 31 + cfg.name.length, sec: r.seconds, cap: r.captures, ord: r.orders, win: r.winner });
  }
}
results.sort((a, b) => b.cap - a.cap || Math.abs(a.sec - 55) - Math.abs(b.sec - 55));
for (const r of results.slice(0, 24)) {
  console.log(`${r.cfg.padEnd(6)} seed=${String(r.seed).padEnd(5)} sec=${r.sec.toFixed(0).padStart(2)} cap=${r.cap} ord=${r.orders ?? r.ord} win=p${r.win}`);
}
console.log("total candidates:", results.length);