// Pure-JS cost of render(): every GL call replaced by a no-op, so only our own CPU work is timed.
import { launch } from './driver.mjs';
const { page, logs, close } = await launch(640, 360);
const res = await page.evaluate(async () => {
  T.init({ seed: 7, sides: ['hard', 'hard', 'hard', 'hard'], ticks: 3000, w: 64, h: 36, quality: 2 });
  const sim = T.m.sim, r = T.r;
  T.stress(10000, 0.6); T.run(20, false);
  const real = r.gl, stub = {};
  for (const k in real) { const v = real[k]; stub[k] = typeof v === 'function' ? (k === 'getError' ? () => 0 : () => null) : v; }
  r.gl = stub;
  const KN = 200, out = {};
  const loop = (frames) => {
    const times = [];
    for (let f = 0; f < frames; f++) {
      T.t += 1 / 60;
      sim.kn = KN;
      for (let i = 0; i < KN; i++) { sim.kx[i] = 100 + Math.random() * 1400; sim.ky[i] = 100 + Math.random() * 700; sim.ko[i] = i % 5 === 0 ? -2 - (i % 4) : i % 4; }
      const t0 = performance.now();
      r.render(sim, (f % 2) * 0.5, T.t, T.ui);
      times.push(performance.now() - t0);
    }
    return times;
  };
  loop(200);
  const times = loop(600).sort((a, b) => a - b);
  const h0 = performance.memory.usedJSHeapSize; loop(600); const h1 = performance.memory.usedJSHeapSize;
  out.n = sim.n; out.med = +times[300].toFixed(3); out.p95 = +times[570].toFixed(3); out.max = +times[599].toFixed(3);
  out.heapGrowthKBper600frames = Math.round((h1 - h0) / 1024);
  // without kills
  const t2 = []; for (let f = 0; f < 400; f++) { T.t += 1 / 60; sim.kn = 0; const a = performance.now(); r.render(sim, 0.5, T.t, T.ui); t2.push(performance.now() - a); } t2.sort((a, b) => a - b);
  out.noKillsMed = +t2[200].toFixed(3);
  { const a = performance.now(); for (let f = 0; f < 2000; f++) { T.t += 1 / 60; sim.kn = 0; r.render(sim, 0.5, T.t, T.ui); } out.avgNoKillsMs = +((performance.now() - a) / 2000).toFixed(4); }
  { const a = performance.now(); for (let f = 0; f < 2000; f++) { T.t += 1 / 60; sim.kn = KN; r.render(sim, 0.5, T.t, T.ui); } out.avgWith200KillsMs = +((performance.now() - a) / 2000).toFixed(4); }
  { const h0 = performance.memory.usedJSHeapSize; for (let f = 0; f < 3000; f++) { T.t += 1 / 60; sim.kn = KN; r.render(sim, 0.5, T.t, T.ui); } out.heapKBper3000 = Math.round((performance.memory.usedJSHeapSize - h0) / 1024); }
  r.gl = real;
  return out;
});
console.log(res);
console.log(logs.filter((l) => !/404/.test(l)).slice(0, 10));
await close();
