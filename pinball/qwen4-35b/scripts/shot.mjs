import { chromium } from 'playwright';

const url = process.argv[2] ?? 'http://127.0.0.1:8123/?film=1';
const out = process.argv[3] ?? '/tmp/shot.png';
const waitMs = parseInt(process.argv[4] ?? '4000', 10);
const w = parseInt(process.argv[5] ?? '1920', 10);
const h = parseInt(process.argv[6] ?? '1080', 10);

const browser = await chromium.launch({ args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: w, height: h } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(url, { waitUntil: 'load' });
await page.waitForTimeout(waitMs);
await page.screenshot({ path: out });
const state = await page.evaluate(() => {
  const g = window.__pinball?.state?.();
  return g ?? null;
});
console.log('state:', JSON.stringify(state));
if (errors.length) console.log('page errors:', errors.slice(0, 5).join(' | '));
await browser.close();