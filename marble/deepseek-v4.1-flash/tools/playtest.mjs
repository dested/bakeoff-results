import { chromium } from 'playwright-core';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const base = process.argv[2] || 'http://127.0.0.1:8123';
const browser = await chromium.launch({ executablePath: exe, headless: true, env: { ...process.env, DISPLAY: ':61' }, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--ignore-gpu-blocklist', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
const info = () => page.evaluate(() => ({
  state: __marble.state, bounces: __marble.bounces, seed: __marble.seed, best: __marble.best, audio: __marble.audioState,
  simTime: __marble.simTime, q: __marble.quality, intro: document.getElementById('intro-title').classList.contains('show'),
  hint: document.getElementById('hint').classList.contains('show'), death: document.getElementById('death').classList.contains('show'),
  score: document.getElementById('score').textContent, pearls: document.getElementById('pearls').textContent,
  ls: localStorage.getItem('zellige.best.v1'), x: +__marble.dbg.x.toFixed(2), row: __marble.dbg.row,
}));

await page.goto(base + '/?seed=12345', { waitUntil: 'load' });
const r2 = await page.evaluate(() => __marble.renderer.sim.gen.getRow(2).route);
const cx2 = ((r2 - 2) * 0.8 / 2.15 + 1) * 0.5 * 1280;
await page.mouse.click(cx2, 420);
await page.mouse.move(cx2, 420);
console.log('started with click', JSON.stringify(await info()));

// steer along the generator route through genuine pointer input
const endSteer = Date.now() + 8500;
while (Date.now() < endSteer) {
  const s = await page.evaluate(() => {
    if (__marble.state !== 'playing') return null;
    const sim = __marble.renderer.sim;
    const row = sim.gen.getRow(sim.row + 1);
    return { x: (row.route - 2) * 0.8 };
  });
  if (!s) break;
  await page.mouse.move((s.x / 2.15 + 1) * 0.5 * 1280, 420);
  await page.waitForTimeout(55);
}
let a = await info();
console.log('after 8.5s human steering', JSON.stringify(a));
await page.screenshot({ path: '/tmp/pt_playing.png' });

// deliberately park the marble on the centre lane to verify the death overlay
await page.mouse.move(640, 420);
let dead = null;
for (let i = 0; i < 160; i++) {
  const s = await info();
  if (s.state === 'dead' && s.death) { dead = s; break; }
  if (i === 70 && s.state === 'playing') await page.mouse.move(110, 420);
  if (i === 110 && s.state === 'playing') await page.mouse.move(1170, 420);
  await page.waitForTimeout(80);
}
console.log('death', JSON.stringify(dead));
if (dead) {
  await page.screenshot({ path: '/tmp/pt_death.png' });
  const seedBefore = dead.seed;
  await page.click('#again');
  await page.waitForTimeout(350);
  let re = await info();
  console.log('after fixed-seed retry', JSON.stringify(re), 'sameSeed', re.seed === seedBefore);
  await page.screenshot({ path: '/tmp/pt_retry.png' });
}

// solver API from page context
const solver = await page.evaluate(() => {
  const t = performance.now(); let ok = 0; const fails = [];
  for (let i = 0; i < 100; i++) { const r = __marble.solve(5000 + i, 300); if (r.survived && r.bounces >= 300) ok++; else fails.push({ seed: 5000 + i, r }); }
  const big = __marble.solve(424242, 1000);
  return { ok, fails: fails.slice(0, 3), ms: Math.round(performance.now() - t), big };
});
console.log('solver in page', JSON.stringify(solver));

// non-fixed seed: new world on retry
await page.goto(base + '/', { waitUntil: 'load' });
const s0 = await info();
await page.keyboard.press('ArrowLeft');
let dead2 = null;
for (let i = 0; i < 160; i++) {
  const s = await info();
  if (s.state === 'dead' && s.death) { dead2 = s; break; }
  await page.waitForTimeout(100);
}
console.log('nonfixed first run', JSON.stringify({ seed0: s0.seed, dead: dead2 && { seed: dead2.seed, bounces: dead2.bounces, best: dead2.best, ls: dead2.ls } }));
if (dead2) {
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  const s2 = await info();
  console.log('nonfixed retry', JSON.stringify({ seed: s2.seed, changed: s2.seed !== dead2.seed, state: s2.state, bounces: s2.bounces, best: s2.best }));
}
console.log('errors', JSON.stringify(errors));
await browser.close();
