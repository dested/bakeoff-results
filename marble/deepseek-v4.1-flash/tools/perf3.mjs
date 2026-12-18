import { chromium } from 'playwright-core';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const mode = process.argv[2] || 'llvm';
const browser = await chromium.launch({ executablePath: exe, headless: true, env: { ...process.env, DISPLAY: ':61' }, args: ['--no-sandbox', ...(mode === 'llvm' ? ['--ignore-gpu-blocklist','--use-angle=vulkan','--enable-features=Vulkan'] : ['--enable-unsafe-swiftshader'])] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.log('ERR', e.message));
await page.goto('http://127.0.0.1:8123/?film=1', { waitUntil: 'load' });
await page.waitForTimeout(2000);
await page.evaluate(() => {
  const r = __marble.renderer;
  window.__pm = { u: 0, r: 0, n: 0, maxU: 0, maxR: 0, last: performance.now(), gaps: [] };
  const ou = r.update.bind(r), or = r.render.bind(r);
  r.update = (...a) => { const t = performance.now(); ou(...a); const d = performance.now() - t; __pm.u += d; __pm.maxU = Math.max(__pm.maxU, d); };
  r.render = (...a) => { const t = performance.now(); or(...a); const d = performance.now() - t; __pm.r += d; __pm.maxR = Math.max(__pm.maxR, d); __pm.n++; };
});
const t0 = Date.now();
await page.waitForTimeout(4000);
console.log(JSON.stringify(await page.evaluate(() => { const p = __pm; return { n: p.n, avgU: +(p.u/p.n).toFixed(1), avgR: +(p.r/p.n).toFixed(1), maxU: +p.maxU.toFixed(0), maxR: +p.maxR.toFixed(0), calls: __marble.renderInfo.calls, frames: __marble.frames }; })));
await browser.close();
