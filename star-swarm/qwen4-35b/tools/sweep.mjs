import { LEVELS } from "../js/ai.js";
import { playMatch } from "./simtest.js";

function suite(sides, games, seedBase) {
  const wins = new Array(sides.length).fill(0);
  let sec = 0;
  for (let i = 0; i < games; i++) {
    const r = playMatch(seedBase + i * 7919, sides);
    wins[r.winner]++;
    sec += r.seconds;
  }
  return { pct: (100 * wins[0]) / games, avgSec: sec / games };
}

const variants = JSON.parse(process.argv[2] || "[]");
if (!variants.length) {
  console.log("pass a JSON array of {name, hard:{...overrides}}");
  process.exit(1);
}
for (const v of variants) {
  const snap = { ...LEVELS.hard };
  Object.assign(LEVELS.hard, v.hard || {});
  const hm = suite(["hard", "medium"], 100, 9000);
  const he = suite(["hard", "easy"], 60, 5000);
  const hr = suite(["hard", "random"], 60, 1000);
  console.log(
    `${v.name.padEnd(34)} vsMed=${hm.pct.toFixed(1)}%(${hm.avgSec.toFixed(0)}s) vsEasy=${he.pct.toFixed(1)}% vsRand=${hr.pct.toFixed(1)}%`
  );
  Object.assign(LEVELS.hard, snap);
}