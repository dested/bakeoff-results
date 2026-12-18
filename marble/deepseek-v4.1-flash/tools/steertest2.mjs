import { chromium } from 'playwright-core';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const browser = await chromium.launch({ executablePath: exe, headless: true, env: { ...process.env, DISPLAY: ':61' }, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--ignore-gpu-blocklist', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.log('ERR', e.message));
await page.goto('http://127.0.0.1:8123/?seed=12345', { waitUntil: 'load' });
await page.evaluate(() => { window.__pd = []; window.addEventListener('pointerdown', (e) => window.__pd.push({ x: e.clientX, pt: e.pointerType, t: Math.round(performance.now()), tgt: e.target && e.target.id }), true); window.__frames = []; const r = __marble.renderer; const ou = r.update.bind(r); window.__dbg = { hold: __marble.dbg }; });
const r2 = await page.evaluate(() => __marble.renderer.sim.gen.getRow(2).route);
const cx2 = ((r2 - 2) * 0.8 / 2.15 + 1) * 0.5 * 1280;
await page.mouse.click(cx2, 420);
console.log('after click', JSON.stringify(await page.evaluate(() => ({ dbg: __marble.dbg, pd: window.__pd }))));
for (let i = 0; i < 6; i++) {
  await page.waitForTimeout(60);
  console.log('poll', i, JSON.stringify(await page.evaluate(() => ({ d: __marble.dbg, state: __marble.state, frames: __marble.frames, t: Math.round(performance.now()) }))));
}
await browser.close();
