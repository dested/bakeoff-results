// CPU-side cost of render(): tiny canvas so the (software) GPU does not back-pressure the JS thread.
import { launch } from './driver.mjs';
const { page, logs, close } = await launch(640, 360);
const N = +(process.argv[2] || 9000);
const FRARG = +(process.argv[3] || 100);
const res = await page.evaluate(async ([N, FR]) => {
  T.init({ seed: 7, sides: ['hard', 'hard', 'hard', 'hard'], ticks: 3000, w: 64, h: 36, quality: 2, preserve: false });
  const sim = T.m.sim, r = T.r;
  T.stress(N, 0.6);
  T.run(20, false);                       // real battles + warm JIT
  const out = {};
  for (const q of [2, 1, 0]) {
    r.setQuality(q); r.resize(64, 36, 1); r.fit(1600, 900, {});
    T.run(10, false, { freeze: true });
    const KN = 200;
    const times = [];
    const h0 = performance.memory ? performance.memory.usedJSHeapSize : 0;
    for (let f = 0; f < FR; f++) {
      T.t += 1 / 60;
      // synthetic heavy battle: 200 kills + 40 absorbs every frame
      sim.kn = KN;
      for (let i = 0; i < KN; i++) { sim.kx[i] = 100 + Math.random() * 1400; sim.ky[i] = 100 + Math.random() * 700; sim.ko[i] = i % 5 === 0 ? -2 - (i % 4) : i % 4; }
      const t0 = performance.now();
      r.render(sim, (f % 2) * 0.5, T.t, T.ui);
      times.push(performance.now() - t0);
    }
    const h1 = performance.memory ? performance.memory.usedJSHeapSize : 0;
    times.sort((a, b) => a - b);
    out['q' + q] = { n: sim.n, med: +times[FR>>1].toFixed(3), p90: +times[Math.floor(FR*0.9)].toFixed(3), p99: +times[FR-4].toFixed(3), max: +times[FR-1].toFixed(2), heapDeltaKB: Math.round((h1 - h0) / 1024) };
  }
  // pure JS portion: time with GL calls as no-ops would need a stub; instead report particles state
  out.particles = r.pCount;
  return out;
}, [N, FRARG]);
console.log(JSON.stringify(res, null, 1));
console.log(logs.filter((l) => !/404/.test(l)).slice(0, 10));
await close();
