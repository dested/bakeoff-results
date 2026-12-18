// Screenshot / probe tool (software WebGL via Xvfb). Usage:
//   node tools/shot.mjs --url http://127.0.0.1:8123/ --out /tmp/x.png [--w 1280 --h 720] [--wait 1500]
//        [--eval "js to run before each shot"] [--shots 3 --interval 1000] [--waitFor "window.__ready"] [--logs]
//        [--result "js expr whose JSON value is printed after the last shot"] [--angle swiftshader|llvmpipe]
import { spawn, execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
const args = process.argv.slice(2);
const get = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const has = (k) => args.includes(k);
const url = get('--url', 'http://127.0.0.1:8123/');
const out = get('--out', '/tmp/shot.png');
const W = +get('--w', 1280), H = +get('--h', 720);
const wait = +get('--wait', 1500);
const shots = +get('--shots', 1), interval = +get('--interval', 1000);
const angle = get('--angle', 'swiftshader');
const DISPLAY = process.env.SHOT_DISPLAY || ':77';
process.env.DISPLAY = DISPLAY;
try { execSync(`xdpyinfo -display ${DISPLAY}`, { stdio: 'ignore' }); } catch {
  spawn('Xvfb', [DISPLAY, '-screen', '0', '1920x1080x24'], { detached: true, stdio: 'ignore' }).unref();
  await new Promise((r) => setTimeout(r, 1200));
}
const pwPath = fs.existsSync('/tmp/work/pw/node_modules/playwright-core/index.mjs') ? '/tmp/work/pw/node_modules/playwright-core/index.mjs' : 'playwright-core';
const { chromium } = await import(pwPath);
const exe = `${os.homedir()}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const chromeArgs = ['--no-sandbox', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--mute-audio',
  ...(angle === 'llvmpipe' ? ['--use-gl=angle', '--use-angle=vulkan', '--enable-features=Vulkan,VulkanFromANGLE'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']),
  `--window-size=${W},${H + 100}`, ...(get('--chrome-args', '') ? get('--chrome-args').split(' ') : [])];
const browser = await chromium.launch({ executablePath: exe, headless: false, args: chromeArgs });
const ctx = await browser.newContext({ viewport: { width: W, height: H } });
const page = await ctx.newPage();
if (has('--logs')) {
  page.on('console', (m) => console.log('[console]', m.type(), m.text()));
}
page.on('pageerror', (e) => console.log('[pageerror]', e.message, (e.stack || '').split('\n').slice(0, 4).join(' | ')));
await page.goto(url, { waitUntil: 'load' });
if (get('--waitFor')) await page.waitForFunction(get('--waitFor'), null, { timeout: +get('--timeout', 60000) });
await page.waitForTimeout(wait);
for (let i = 0; i < shots; i++) {
  if (get('--eval')) { const r = await page.evaluate(get('--eval')); if (r !== undefined) console.log('[eval]', JSON.stringify(r)); }
  const f = shots > 1 ? out.replace(/(\.\w+)$/, `-${String(i + 1).padStart(2, '0')}$1`) : out;
  await page.screenshot({ path: f });
  console.log('saved', f);
  if (i < shots - 1) await page.waitForTimeout(interval);
}
if (get('--result')) console.log('[result]', JSON.stringify(await page.evaluate(get('--result'))));
await browser.close();
