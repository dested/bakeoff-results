// Parallel stochastic hill-climb over plans. usage: node tools/search.mjs <seconds> [seed] [startPlan.json] [out.json]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import fs from 'node:fs';
import { evalPlan as evalPlan1, mutate, ordersToPlan } from './plan.mjs';
const ROBUST = !!process.env.ROBUST;
function evalPlan(plan, seed) {
  const a = evalPlan1(plan, seed);
  if (!ROBUST) return a;
  const b = evalPlan1(plan, 2), c = evalPlan1(plan, 3);
  const score = a.score + 0.35 * (b.score + c.score) - (a.res.won ? 0 : 60000);
  return { score, res: { ...a.res, s2: b.res.wave + (b.res.won ? 'W' : ''), s3: c.res.wave + (c.res.won ? 'W' : '') }, orders: a.orders };
}
import { novice } from './bots.mjs';
import { runPolicy } from './lib.mjs';

function mulberry(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

if (isMainThread) {
  const secs = +process.argv[2] || 60, seed = +process.argv[3] || 1;
  const start = process.argv[4] && fs.existsSync(process.argv[4]) ? JSON.parse(fs.readFileSync(process.argv[4], 'utf8')) : null;
  const out = process.argv[5] || '/tmp/best_plan.json';
  let best = { score: -1, plan: null };
  const N = +process.env.N || 8; const workers = [];
  for (let i = 0; i < N; i++) {
    const w = new Worker(new URL(import.meta.url), { workerData: { id: i, secs, seed, start } });
    w.on('message', (m) => { if (m.score > best.score) { best = m; fs.writeFileSync(out, JSON.stringify(m.plan)); console.log(`[${((Date.now() - t0) / 1000).toFixed(0)}s] best score ${m.score} ${JSON.stringify(m.res)} planlen ${m.plan.length}`); } });
    workers.push(w);
  }
  const t0 = Date.now();
  let done = 0;
  for (const w of workers) w.on('exit', () => { if (++done === N) { console.log('final', best.score, JSON.stringify(best.res)); } });
} else {
  const { id, secs, seed, start } = workerData;
  const rnd = mulberry(1234 + id * 7919);
  const allowed = process.env.TYPES ? process.env.TYPES.split(',') : null;
  let cur = start || ordersToPlan(runPolicy(seed, novice()).orders);
  if (allowed) {
    const drop = new Set(cur.filter((x) => x.k === 'b' && !allowed.includes(x.type)).map((x) => x.id));
    cur = cur.filter((x) => !(x.k === 'b' && drop.has(x.id)) && !(x.ref && drop.has(x.ref)));
  }
  let curE = evalPlan(cur, seed), best = curE;
  parentPort.postMessage({ score: curE.score, res: curE.res, plan: cur });
  const t0 = Date.now();
  let it = 0, T = 400;
  while (Date.now() - t0 < secs * 1000) {
    it++;
    const cand = mutate(cur, rnd, allowed ? { types: allowed } : {});
    const e = evalPlan(cand, seed);
    const d = e.score - curE.score;
    if (d >= 0 || rnd() < Math.exp(d / T)) { cur = cand; curE = e; }
    T = Math.max(20, T * 0.9995);
    if (e.score > best.score) { best = e; parentPort.postMessage({ score: e.score, res: e.res, plan: cand }); }
    if (it % 3000 === 0) { cur = JSON.parse(JSON.stringify(best === curE ? cur : cur)); }
  }
}
