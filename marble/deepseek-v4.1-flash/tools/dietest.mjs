import { chromium } from 'playwright-core';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const browser = await chromium.launch({ executablePath: exe, headless: true, env: { ...process.env, DISPLAY: ':61' }, args: ['--no-sandbox','--autoplay-policy=no-user-gesture-required','--ignore-gpu-blocklist','--use-angle=vulkan','--enable-features=Vulkan'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.log('ERR', e.message));
await page.goto('http://127.0.0.1:8123/?seed=12345', { waitUntil: 'load' });
const r2 = await page.evaluate(() => __marble.renderer.sim.gen.getRow(2).route);
await page.mouse.click(((r2 - 2) * 0.8 / 2.15 + 1) * 0.5 * 1280, 420);
for (let i = 0; i < 60; i++) {
  const s = await page.evaluate(() => { if (__marble.state !== 'playing') return null; const sim = __marble.renderer.sim; const row = sim.gen.getRow(sim.row + 1); return { x: (row.route - 2) * 0.8 }; });
  if (!s) break;
  await page.mouse.move((s.x / 2.15 + 1) * 0.5 * 1280, 420);
  await page.waitForTimeout(45);
}
console.log('steered', JSON.stringify(await page.evaluate(() => ({ state: __marble.state, b: __marble.bounces, x: __marble.dbg.x, t: __marble.simTime }))));
await page.mouse.move(640, 420);
for (let i = 0; i < 30; i++) {
  await page.waitForTimeout(250);
  const s = await page.evaluate(() => { const sim = __marble.renderer.sim; const st=__marble.state; if (!sim || st!=='playing') return { st, dead: true }; const row=sim.gen.getRow(sim.row); const nxt=sim.gen.getRow(sim.row+1); return { st, b:__marble.bounces, t:+sim.time.toFixed(2), x:+sim.x.toFixed(2), target:+__marble.dbg.targetX.toFixed(2), vx:+sim.vx.toFixed(2), tiles:row.tiles.toString(2), nextTiles:nxt.tiles.toString(2) }; });
  console.log(i, JSON.stringify(s));
  if (s.dead) break;
}
await browser.close();
