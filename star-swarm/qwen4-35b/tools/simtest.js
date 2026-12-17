import { createMatch, step, DT } from "../js/sim.js";
import { createAI, think } from "../js/ai.js";
import { generateMap } from "../js/maps.js";
import { makeRng } from "../js/rng.js";

export function playMatch(seed, sides, mapOverride) {
  const rng = makeRng("play:" + seed);
  const map = mapOverride || generateMap(seed, sides.length);
  const ais = sides.map((s, i) => createAI(s, i, rng));
  const st = createMatch({ map, ais, seed });
  let guard = 0;
  const maxSteps = Math.ceil(320 / DT);
  while (!st.over && guard < maxSteps) {
    for (const p of st.players) if (p.ai) think(st, p.ai, DT);
    step(st);
    guard++;
  }
  return {
    winner: st.winner,
    seconds: st.time,
    orders: st.ordersTotal,
    captures: st.capturesTotal,
    timedOut: st.time >= 319.9,
  };
}

function runSuite(name, sides, games, seedBase, mapChoice) {
  const wins = new Array(sides.length).fill(0);
  let totalSec = 0;
  let timeouts = 0;
  let totalOrders = 0;
  const t0 = Date.now();
  for (let i = 0; i < games; i++) {
    const r = playMatch(seedBase + i * 7919, sides, mapChoice ? mapChoice(seedBase + i * 7919) : null);
    wins[r.winner] = (wins[r.winner] || 0) + 1;
    totalSec += r.seconds;
    totalOrders += r.orders;
    if (r.timedOut) timeouts++;
  }
  const ms = Date.now() - t0;
  console.log(
    `${name}: wins=[${wins.map((w, i) => `${i}:${(100 * w / games).toFixed(1)}%`).join(" ")}] avgSec=${(totalSec / games).toFixed(1)} timeouts=${timeouts} orders/game=${(totalOrders / games).toFixed(0)} ${ms}ms`
  );
  return { wins, games, timeouts, avgSec: totalSec / games };
}

const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop());
const mode = process.argv[2] || "quick";

if (isMain && (mode === "quick" || mode === "full")) {
  const games = mode === "full" ? 200 : 60;
  runSuite("hard vs random", ["hard", "random"], games, 1000, null);
  runSuite("hard vs easy", ["hard", "easy"], Math.min(games, 100), 5000, null);
  runSuite("hard vs medium", ["hard", "medium"], Math.min(games, 100), 9000, null);
  runSuite("4-way hard x3 + random", ["hard", "hard", "hard", "random"], Math.min(games, 60), 13000, null);
  runSuite("3-way all hard", ["hard", "hard", "hard"], Math.min(games, 60), 17000, null);
}

if (isMain && mode === "sides") {
  for (const n of [2, 3, 4, 5, 6]) {
    runSuite(`${n}-way hard vs random x3`, Array(n).fill("hard").map((h, i) => (i === 0 ? "hard" : "random")), 40, 21000 + n, null);
  }
}

if (isMain && mode === "one") {
  const r = playMatch(parseInt(process.argv[3] || "1", 10), (process.argv[4] || "hard,random").split(","));
  console.log(JSON.stringify(r));
}