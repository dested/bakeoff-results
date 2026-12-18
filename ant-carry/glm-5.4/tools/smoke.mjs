// Headless smoke test in Chromium (used by ./build): the page loads, window.__ants advances, no errors.
const { chromium } = await import(process.env.PW_PATH || 'playwright');
import { spawn } from 'node:child_process';
const port = 8790 + (process.pid % 100);
const srv = spawn('node', ['tools/serve.mjs', '--port', String(port)], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 600));
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(`http://127.0.0.1:${port}/?seed=7&speed=max`);
  await page.waitForTimeout(3000);
  const a = await page.evaluate(() => ({ ...window.__ants }));
  console.log('smoke:', JSON.stringify(a));
  if (errs.length) throw new Error(errs.join('\n'));
  if (!(a.time > 3.5)) throw new Error('simulation did not advance');
  console.log('smoke ok');
} finally { if (browser) await browser.close(); srv.kill(); }
