import { chromium } from 'playwright-core';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const browser = await chromium.launch({ executablePath: exe, headless: true, env: { ...process.env, DISPLAY: ':61' }, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--ignore-gpu-blocklist', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.log('ERR', e.message));
await page.goto('http://127.0.0.1:8123/?seed=12345', { waitUntil: 'load' });
const t0 = Date.now();
const s0 = await page.evaluate(() => ({ hold: __marble.renderer.sim.time, intro: document.getElementById('intro-title').className, t: Math.round(performance.now()) }));
console.log('at load', JSON.stringify(s0), 'wall', Date.now() - t0);
const r2 = await page.evaluate(() => __marble.renderer.sim.gen.getRow(2).route);
const cx2 = ((r2 - 2) * 0.8 / 2.15 + 1) * 0.5 * 1280;
await page.mouse.click(cx2, 420);
console.log('clicked', cx2.toFixed(0), 'at wall', Date.now() - t0);
for (let i = 0; i < 80; i++) {
  const s = await page.evaluate(() => {
    if (__marble.state !== 'playing') return { state: __marble.state, b: __marble.bounces, t: __marble.simTime };
    const sim = __marble.renderer.sim;
    const row = sim.gen.getRow(sim.row + 2);
    return { x: (row.route - 2) * 0.8, state: 'playing', b: sim.row, simX: +sim.x.toFixed(2), t: +sim.time.toFixed(2), target: +__marble.renderer.sim.x.toFixed(2) };
  });
  if (s.state !== 'playing') { console.log('ended', JSON.stringify(s)); break; }
  const cx = (s.x / 2.15 + 1) * 0.5 * 1280;
  await page.mouse.move(cx, 420);
  if (i % 10 === 0) console.log(i, JSON.stringify(s), 'cx', cx.toFixed(0));
  await page.waitForTimeout(80);
}
console.log('final', JSON.stringify(await page.evaluate(() => ({ state: __marble.state, b: __marble.bounces, best: __marble.best, score: document.getElementById('score').textContent, death: document.getElementById('death').classList.contains('show') }))), 'wall', Date.now() - t0);
await browser.close();
