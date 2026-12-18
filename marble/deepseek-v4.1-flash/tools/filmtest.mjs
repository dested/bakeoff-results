import { chromium } from 'playwright-core';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const url = process.argv[2] || 'http://127.0.0.1:8123/?film=1';
const browser = await chromium.launch({ executablePath: exe, headless: true, env: { ...process.env, DISPLAY: ':61' }, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--ignore-gpu-blocklist', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
const t0 = Date.now();
await page.goto(url, { waitUntil: 'load' });
const info = () => page.evaluate(() => ({ t: Math.round(performance.now()), wall: 0, state: __marble.state, bounces: __marble.bounces, simTime: __marble.simTime, seed: __marble.seed, audio: __marble.audioState, q: __marble.quality, best: __marble.best, score: document.getElementById('score').textContent, pearls: document.getElementById('pearls').textContent, actKicker: document.getElementById('act-kicker').textContent, actName: document.getElementById('act-name').textContent, actCard: document.getElementById('act-card').classList.contains('show') }));
console.log('start', JSON.stringify(await info()));
const marks = [15, 32, 50, 59];
let mi = 0;
let last = 0;
for (let i = 0; i < 400; i++) {
  await page.waitForTimeout(500);
  const s = await info();
  if (s.simTime >= marks[mi] && mi < marks.length) {
    const wall = ((Date.now() - t0) / 1000).toFixed(1);
    console.log('mark', marks[mi], 'wall', wall, JSON.stringify({ ...s, wall }));
    await page.screenshot({ path: `/tmp/film_${marks[mi]}.png` });
    mi++;
  }
  if (Math.floor(s.simTime / 10) !== last) { last = Math.floor(s.simTime / 10); console.log('tick', JSON.stringify({ sim: s.simTime, b: s.bounces, state: s.state, act: s.actName, wall: ((Date.now() - t0) / 1000).toFixed(1) })); }
  if (s.simTime >= 61 || mi >= marks.length && s.simTime >= 60) { console.log('end', JSON.stringify({ ...s, wall: ((Date.now() - t0) / 1000).toFixed(1) })); break; }
  if (s.state === 'dead') { console.log('DEAD', JSON.stringify(s)); await page.screenshot({ path: '/tmp/film_dead.png' }); break; }
}
console.log('errors', JSON.stringify(errors));
await browser.close();
