// Drive the game in a (software-GL) browser with a script module: node tools/drive.mjs <script.mjs> [url] [--w 960 --h 540]
// The script exports default async ({ page, shot, key, wait, log }) => {}.
import { spawn, execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const args = process.argv.slice(2);
const script = path.resolve(args[0]);
const url = args[1] && !args[1].startsWith('--') ? args[1] : 'http://127.0.0.1:8920/?q=low';
const get = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const W = +get('--w', 960), H = +get('--h', 540);
const DISPLAY = process.env.SHOT_DISPLAY || ':77';
process.env.DISPLAY = DISPLAY;
try { execSync(`xdpyinfo -display ${DISPLAY}`, { stdio: 'ignore' }); } catch { spawn('Xvfb', [DISPLAY, '-screen', '0', '1920x1080x24'], { detached: true, stdio: 'ignore' }).unref(); await new Promise((r) => setTimeout(r, 1200)); }
const { chromium } = await import(fs.existsSync('/tmp/work/pw/node_modules/playwright-core/index.mjs') ? '/tmp/work/pw/node_modules/playwright-core/index.mjs' : 'playwright-core');
const exe = `${os.homedir()}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const browser = await chromium.launch({ executablePath: exe, headless: false, args: ['--no-sandbox', '--ignore-gpu-blocklist', '--mute-audio', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', `--window-size=${W},${H + 100}`, ...(process.env.CHROME_ARGS ? process.env.CHROME_ARGS.split(' ') : [])] });
const page = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage();
page.on('console', (m) => { if (!/Failed to load resource/.test(m.text())) console.log('[console]', m.type(), m.text()); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message, (e.stack || '').split('\n').slice(1, 4).join(' | ')));
const mod = await import(script);
if (mod.init) await mod.init(page);
await page.goto(url, { waitUntil: 'load' });
const helpers = {
  page,
  wait: (ms) => page.waitForTimeout(ms),
  key: async (k, hold = 60) => { await page.keyboard.down(k); await page.waitForTimeout(hold); await page.keyboard.up(k); },
  down: (k) => page.keyboard.down(k), up: (k) => page.keyboard.up(k),
  shot: async (name) => { const f = `/tmp/work/${name}.png`; await page.screenshot({ path: f }); console.log('saved', f); },
  state: () => page.evaluate(() => ({ phase: window.__hoops.phase, q: window.__hoops.quarter, clock: window.__hoops.clock, score: window.__hoops.score, done: window.__hoops.done })),
  log: console.log,
};
try { await mod.default(helpers); } finally { await browser.close(); }
