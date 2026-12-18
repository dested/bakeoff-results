import { chromium } from 'playwright-core';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const browser = await chromium.launch({ executablePath: exe, headless: true, env: { ...process.env, DISPLAY: ':61' }, args: ['--no-sandbox','--ignore-gpu-blocklist','--use-angle=vulkan','--enable-features=Vulkan'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 1 });
await page.goto(process.argv[2] || 'http://127.0.0.1:8123/?film=1&quality=high', { waitUntil: 'load' });
await page.waitForTimeout(2500);
console.log(await page.evaluate(() => JSON.stringify({ sky: window.__marble.skyDbg, theme: window.__marble.renderer.mixInfo, q: window.__marble.quality })));
await browser.close();
