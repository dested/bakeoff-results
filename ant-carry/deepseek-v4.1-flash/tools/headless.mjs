import { Sim, WORLD, ANT, PHYS, T_GEO } from "../src/sim.mjs";

const args = process.argv.slice(2);
const opt = {};
for (let i = 0; i < args.length; i++) {
  if (args[i].startsWith("--")) { opt[args[i].slice(2)] = args[i + 1] && !args[i + 1].startsWith("--") ? args[++i] : true; }
}
const seeds = (opt.seeds ?? "1,2,3,4,5,6,7,8,9,10").toString().split(",").map(Number);
const tmax = Number(opt.tmax ?? 240);
const nAnts = Number(opt.ants ?? 28);
const trace = opt.trace ? Number(opt.trace) : 0;
const verbose = !!opt.verbose;
if (opt.set) {
  for (const kv of String(opt.set).split(",")) {
    const [k, v] = kv.split("=");
    if (k in ANT) ANT[k] = Number(v);
    else if (k in PHYS) PHYS[k] = Number(v);
    else console.log("unknown key", k);
  }
}

let passed = 0;
for (const seed of seeds) {
  const sim = new Sim({ seed, ants: nAnts });
  const dt = 1 / 120;
  let nextLog = 0, maxPen = 0, wallHitT = 0;
  while (!sim.done && sim.time < tmax) {
    for (let i = 0; i < 2; i++) sim.step(1 / 240);
    maxPen = Math.max(maxPen, sim.maxPenetration);
    if (trace && sim.time >= nextLog) {
      const L = sim.load;
      const grips = sim.ants.filter((a) => a.mode === "grip").length;
      console.log(`t=${sim.time.toFixed(1)} pos=(${L.x.toFixed(2)},${L.y.toFixed(2)}) ang=${(L.angle * 180 / Math.PI).toFixed(0)} v=${Math.hypot(L.vx, L.vy).toFixed(2)} w=${L.omega.toFixed(2)} thr=${sim.through} grip=${grips}/${sim.ants.length}`);
      nextLog += trace;
    }
  }
  const L = sim.load;
  const res = sim.done ? "PASS" : "FAIL";
  if (sim.done) passed++;
  console.log(`seed ${seed}: ${res} through=${sim.through} t=${sim.time.toFixed(1)} t1=${sim.firstThrough1?.toFixed(1) ?? "-"} pos=(${L.x.toFixed(2)},${L.y.toFixed(2)}) ang=${(L.angle * 180 / Math.PI).toFixed(0)} rel=${sim.stats.releases} maxPen=${(maxPen * 1000).toFixed(2)}mm`);
  if (verbose && !sim.done) {
    console.log("  events:", sim.stats.events.slice(-5));
  }
}
console.log(`${passed}/${seeds.length} passed`);
