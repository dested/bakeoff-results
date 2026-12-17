// Headless Chromium with the real GPU (WSL d3d12). Usage: node scripts/shot.mjs <url> <out.png> [waitMs] [w] [h] [--js "code"]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const H = process.env.HOME + '/.cache/ms-playwright/';
const dir = fs.readdirSync(H).filter((f) => f.startsWith('chromium_headless_shell-')).sort().pop();
const exe = H + dir + '/' + fs.readdirSync(H + dir).find((f) => f.startsWith('chrome')) + '/chrome-headless-shell';
process.env.GALLIUM_DRIVER = process.env.GL_SOFT ? 'llvmpipe' : 'd3d12'; process.env.MESA_D3D12_DEFAULT_ADAPTER_NAME = 'NVIDIA'; process.env.LD_LIBRARY_PATH = '/usr/lib/wsl/lib';
export const gpuArgs = ['--use-angle=gl-egl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--mute-audio', ...(process.env.CHROME_ARGS ?? '').split(' ').filter(Boolean)];
export async function open(url, w = 1920, h = 1080, args = gpuArgs) {
  const b = await chromium.launch({ executablePath: exe, headless: true, args });
  const p = await b.newPage({ viewport: { width: w, height: h } });
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) || m.text().startsWith('#')) console.log('[' + m.type() + ']', m.text().slice(0, 1200)); });
  p.on('pageerror', (e) => console.log('[pageerror]', String(e.stack || e).slice(0, 1500)));
  await p.goto(url, { waitUntil: 'load' });
  return { b, p };
}
if (process.argv[1].endsWith('shot.mjs')) {
  const [url, out, wait = '2500', w = '1920', h = '1080'] = process.argv.slice(2).filter((a, i, all) => a !== '--js' && all[i - 1] !== '--js');
  const i = process.argv.indexOf('--js');
  const { b, p } = await open(url, +w, +h);
  await p.waitForTimeout(+wait);
  if (i > 0) { console.log(JSON.stringify(await p.evaluate(process.argv[i + 1]))); await p.waitForTimeout(400); }
  await p.screenshot({ path: out, timeout: 90000 });
  await b.close();
}
