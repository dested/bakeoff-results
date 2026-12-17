// Playwright smoke test: loads the game, checks the API, takes screenshots.
import { chromium } from 'playwright';

const URL = process.env.URL || 'http://127.0.0.1:8099/';
const out = process.env.OUT || '/tmp/opencode/shots';

const browser = await chromium.launch({
  args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = [];
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));

await page.goto(URL, { waitUntil: 'networkidle' });
await page.waitForTimeout(1200);
await page.screenshot({ path: `${out}/menu.png` });

// play
await page.getByText(/^PLAY /).click().catch(() => {});
await page.waitForTimeout(2500);
await page.screenshot({ path: `${out}/game.png` });

// API
const api = await page.evaluate(async () => {
  const p = window.__pinball;
  if (!p) return { error: 'no api' };
  p.newGame(4242);
  const a = await p.play(4242, 3);
  const b = await p.play(4242, 3);
  const c = await p.play(99, 3);
  return { a, b, c, tables: p.tables(), state: p.state };
});
console.log('API:', JSON.stringify(api, null, 2));

// film mode
const p2 = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
p2.on('pageerror', (e) => errors.push('FILM PAGEERROR ' + e.message));
await p2.goto(URL + '?film=1', { waitUntil: 'networkidle' });
await p2.waitForTimeout(4000);
await p2.screenshot({ path: `${out}/film1.png` });
await p2.waitForTimeout(6000);
await p2.screenshot({ path: `${out}/film2.png` });
const filmState = await p2.evaluate(() => window.__pinball?.state);
console.log('film state', JSON.stringify(filmState));

console.log('errors:', errors.slice(0, 12));
await browser.close();
