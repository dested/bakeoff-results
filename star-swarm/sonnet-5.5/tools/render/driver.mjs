// Test driver: node tools/render/driver.mjs <scenario...>
// Needs playwright-core in /tmp/rendertest (npm i playwright-core there). Screenshots go to /tmp/rendertest/shots.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire('/tmp/rendertest/');
const { chromium } = require('playwright-core');

const ROOT = '/w/project';
const OUT = '/tmp/rendertest/shots';
fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.png': 'image/png' };

export function serve(port = 0) {
  return new Promise((res) => {
    const srv = http.createServer((req, rsp) => {
      let p = decodeURIComponent(req.url.split('?')[0]);
      if (p.endsWith('/')) p += 'index.html';
      const f = path.join(ROOT, p);
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rsp.writeHead(404); rsp.end('nf'); return; }
      rsp.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
      fs.createReadStream(f).pipe(rsp);
    });
    srv.listen(port, '127.0.0.1', () => res({ srv, port: srv.address().port }));
  });
}

export async function launch(w = 1920, h = 1080) {
  const { srv, port } = await serve();
  const browser = await chromium.launch({
    executablePath: process.env.HOME + '/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',
    headless: true,
    args: ['--no-sandbox', '--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'],
  });
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const logs = [];
  page.on('console', (m) => { logs.push(m.type() + ': ' + m.text()); });
  page.on('crash', () => logs.push('PAGE CRASH')); page.on('pageerror', (e) => { logs.push('PAGEERROR: ' + e.message); });
  await page.goto(`http://127.0.0.1:${port}/tools/render/test.html`);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 20000 });
  const close = async () => { await browser.close(); srv.close(); };
  return { page, logs, close };
}

export function savePng(name, dataUrl) {
  const b = Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ''), 'base64');
  const f = path.join(OUT, name + '.png');
  fs.writeFileSync(f, b);
  return f;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const scen = process.argv[2] || 'basic';
  const { page, logs, close } = await launch();
  const t0 = Date.now();
  try {
    if (scen === 'basic') {
      let info = await page.evaluate(() => T.init({ seed: 7, sides: ['hard', 'hard', 'hard', 'hard'], ticks: 2400, w: 640, h: 360, quality: 2, preserve: true }));
      console.log('init', info);
      let r = await page.evaluate(() => T.run(40, false));
      console.log('warm', { ...r, glErrors: r.glErrors.length });
      await page.evaluate(() => T.resize(1920, 1080, 1));
      r = await page.evaluate(() => T.run(3, true));
      console.log('shot', { ...r, png: undefined });
      console.log(savePng('basic', r.png));
    }
  } catch (e) { console.error('ERR', e); }
  console.log('time', (Date.now() - t0) / 1000);
  console.log(logs.slice(0, 40).join('\n'));
  await close();
}
