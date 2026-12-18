// Verifies the autoplay-unlock logic: Chromium WITHOUT --autoplay-policy flag must start suspended (audio.running=false),
// then become running after the first pointer / key event. Usage: node src/audio/tools/unlock-test.mjs (needs the dev bundle at
// /tmp/audio/dev, created by render.mjs, and a server on port 8911 or this script starts one).
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execSync, spawn } from 'node:child_process';

const BUNDLE = '/tmp/audio/dev', PORT = 8912 + 90; // 9002: avoid clashing with other agents' ports
const server = http.createServer((req, res) => {
  const p = new URL(req.url, 'http://x').pathname;
  const f = path.join(BUNDLE, p === '/' ? 'index.html' : p);
  fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html' }); res.end(d); });
});
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
process.env.DISPLAY = process.env.SHOT_DISPLAY || ':77';
try { execSync(`xdpyinfo -display ${process.env.DISPLAY}`, { stdio: 'ignore' }); } catch { spawn('Xvfb', [process.env.DISPLAY, '-screen', '0', '1920x1080x24'], { detached: true, stdio: 'ignore' }).unref(); await new Promise((r) => setTimeout(r, 1200)); }
const pwPath = fs.existsSync('/tmp/work/pw/node_modules/playwright-core/index.mjs') ? '/tmp/work/pw/node_modules/playwright-core/index.mjs' : 'playwright-core';
const { chromium } = await import(pwPath);
const exe = `${os.homedir()}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const browser = await chromium.launch({ executablePath: exe, headless: false, ignoreDefaultArgs: ['--enable-automation'], args: ['--no-sandbox', '--mute-audio', '--autoplay-policy=document-user-activation-required', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=700,500'] });
const page = await (await browser.newContext({ viewport: { width: 600, height: 400 } })).newPage();
const st = () => page.evaluate(() => ({ running: window.audio.running, state: window.audio.ctx.state, t: +window.audio.ctx.currentTime.toFixed(2) }));
await page.goto(`http://127.0.0.1:${PORT}/`);
await page.waitForFunction('window.__ready === true');
await page.waitForTimeout(1200);
console.log('raw new AudioContext().state:', await page.evaluate(() => new AudioContext().state));
console.log('before any gesture:', JSON.stringify(await st()));
// This Chromium build allows autoplay even with the policy flag, so emulate a blocked context by suspending it by hand:
await page.evaluate(() => window.audio.ctx.suspend());
console.log('after ctx.suspend():', JSON.stringify(await st()), 'sfx ->', await page.evaluate(() => window.audio.sfx('bounce')));
await page.waitForTimeout(900);
console.log('after 0.9 s (timer retry):', JSON.stringify(await st()));
await page.evaluate(() => window.audio.ctx.suspend());
await page.evaluate(() => { window.__origResume = AudioContext.prototype.resume; AudioContext.prototype.resume = () => Promise.resolve(); });   // block the timer retries
await page.waitForTimeout(800);
console.log('blocked resume:', JSON.stringify(await st()));
await page.evaluate(() => { AudioContext.prototype.resume = window.__origResume; });
await page.keyboard.press('Space');
await page.waitForTimeout(500);
console.log('after keypress:    ', JSON.stringify(await st()));
await browser.close();
server.close();
