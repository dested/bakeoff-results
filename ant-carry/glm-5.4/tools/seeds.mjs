// Runs seeds in Chromium at speed=max and reports window.__ants. node tools/seeds.mjs [first] [count] [maxSeconds]
const { chromium } = await import(process.env.PW_PATH || 'playwright');
import { spawn } from 'node:child_process';
const first = +(process.argv[2] || 1), count = +(process.argv[3] || 10), cap = +(process.argv[4] || 600);
const port = 8800 + (process.pid % 100);
const srv = spawn('node', ['tools/serve.mjs', '--port', String(port)], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 600));
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
const results = [];
try {
  for (let s = first; s < first + count; s += 4) {
    const pages = [];
    for (let k = 0; k < 4 && s + k < first + count; k++) { const p = await browser.newPage({ viewport: { width: 960, height: 540 } }); await p.goto(`http://127.0.0.1:${port}/?seed=${s + k}&speed=max`); pages.push([s + k, p]); }
    const t0 = Date.now();
    while (Date.now() - t0 < cap * 1000 / 8 + 20000) {
      let all = true;
      for (const [seed, p] of pages) {
        const a = await p.evaluate(() => ({ ...window.__ants }));
        if (!a.done && a.time < cap) all = false; else if (!results.find(r => r.seed === seed)) results.push({ seed, through: a.through, done: a.done, time: a.time, slitTimes: a.slitTimes });
      }
      if (all) break;
      await new Promise(r => setTimeout(r, 500));
    }
    for (const [seed, p] of pages) { const a = await p.evaluate(() => ({ ...window.__ants })); if (!results.find(r => r.seed === seed)) results.push({ seed, through: a.through, done: a.done, time: a.time, slitTimes: a.slitTimes }); await p.close(); }
  }
} finally { await browser.close(); srv.kill(); }
results.sort((a, b) => a.seed - b.seed);
let ok = 0;
for (const r of results) { if (r.done) ok++; console.log(`seed ${r.seed}: through ${r.through}${r.done ? ' (both)' : ''}  slit1 at ${r.slitTimes[0] ? r.slitTimes[0].toFixed(1) + 's' : '-'}  slit2 at ${r.slitTimes[1] ? r.slitTimes[1].toFixed(1) + 's' : '-'}  simulated ${r.time.toFixed(0)}s`); }
console.log(`${ok}/${results.length} seeds got through both slits`);
