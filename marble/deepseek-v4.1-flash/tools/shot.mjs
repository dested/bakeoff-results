import { chromium } from 'playwright-core';
import path from 'node:path';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const url = process.argv[2] || 'http://127.0.0.1:8123/?film=1';
const waitMs = Number(process.argv[3] || 3000);
const out = process.argv[4] || '/tmp/shot.png';
const vw = Number(process.argv[5] || 1920), vh = Number(process.argv[6] || 1080);
const glMode = process.env.GLMODE || 'swift';
const browser = await chromium.launch({ executablePath: exe, headless: true, env: { ...process.env, DISPLAY: process.env.DISPLAY || ':61' }, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--ignore-gpu-blocklist', ...(glMode === 'llvm' ? ['--use-angle=vulkan', '--enable-features=Vulkan'] : ['--enable-unsafe-swiftshader'])] });
const page = await browser.newPage({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1 });
const logs = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${(e.stack||'').split('\n').slice(0,4).join('\n')}`));
await page.goto(url, { waitUntil: 'load', timeout: 60000 });
const t0 = Date.now();
await page.waitForTimeout(waitMs);
const info = await page.evaluate(() => ({
  state: window.__marble?.state,
  bounces: window.__marble?.bounces,
  seed: window.__marble?.seed,
  audio: window.__marble?.audioState,
  best: window.__marble?.best,
  fps: window.__marble?.fps, gpu: window.__marble?.gpu, quality: window.__marble?.quality, frames: window.__marble?.frames, simTime: window.__marble?.simTime,
}));
await page.screenshot({ path: out });
console.log('waited', Date.now() - t0, 'ms', JSON.stringify(info));
if (logs.length) console.log('LOGS:\n' + logs.slice(0, 20).join('\n'));
else console.log('No console errors.');
await browser.close();
