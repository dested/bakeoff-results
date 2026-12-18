// Headless audio renderer / calibrator. Bundles src/dev/audio.js, opens it in Chromium (same setup as tools/shot.mjs) and
// renders sounds through OfflineAudioContext, saving WAV files that can be analysed with tools/analyze.py.
//
//   node src/audio/tools/render.mjs --sfx all|name,name  [--out /tmp/audio/wav]      one WAV per SFX through the real mixer
//   node src/audio/tools/render.mjs --calibrate [--sfx names]                         peak stats per recipe -> prints TRIM table
//   node src/audio/tools/render.mjs --scene file.json --name x                        scripted scene (see window.__render in src/dev/audio.js)
//   node src/audio/tools/render.mjs --music game --secs 24 [--intensity 0.6]           a music track through the mixer
//   node src/audio/tools/render.mjs --crowd cheer,roar,boo                              crowd one-shots
//   node src/audio/tools/render.mjs --voice all|key,key                                 announcer lines (pure-JS synth, no mixer)
import { build } from 'esbuild';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const args = process.argv.slice(2);
const get = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const has = (k) => args.includes(k);
const OUT = get('--out', '/tmp/audio/wav');
const PORT = +get('--port', '8911');
const BUNDLE = '/tmp/audio/dev';
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(BUNDLE, { recursive: true });

await build({ entryPoints: [path.join(ROOT, 'src/dev/audio.js')], bundle: true, format: 'esm', outfile: path.join(BUNDLE, 'app.js'),
  nodePaths: [path.join(ROOT, 'node_modules')], sourcemap: 'inline', target: 'es2022', logLevel: 'warning' });
fs.writeFileSync(path.join(BUNDLE, 'index.html'), '<!doctype html><html><head><meta charset="utf-8"><title>audio dev</title></head><body><script type="module" src="app.js"></script></body></html>');

// tiny static server (only started if the port is free)
const server = http.createServer((req, res) => {
  const p = new URL(req.url, 'http://x').pathname;
  const f = path.join(BUNDLE, p === '/' ? 'index.html' : p);
  fs.readFile(f, (e, d) => {
    if (e) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html', 'cache-control': 'no-cache' });
    res.end(d);
  });
});
let ownServer = true;
await new Promise((r) => { server.once('error', () => { ownServer = false; r(); }); server.listen(PORT, '127.0.0.1', r); });

const DISPLAY = process.env.SHOT_DISPLAY || ':77';
process.env.DISPLAY = DISPLAY;
try { execSync(`xdpyinfo -display ${DISPLAY}`, { stdio: 'ignore' }); } catch {
  spawn('Xvfb', [DISPLAY, '-screen', '0', '1920x1080x24'], { detached: true, stdio: 'ignore' }).unref();
  await new Promise((r) => setTimeout(r, 1200));
}
const pwPath = fs.existsSync('/tmp/work/pw/node_modules/playwright-core/index.mjs') ? '/tmp/work/pw/node_modules/playwright-core/index.mjs' : 'playwright-core';
const { chromium } = await import(pwPath);
const exe = `${os.homedir()}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const browser = await chromium.launch({ executablePath: exe, headless: false,
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=900,700'] });
const page = await (await browser.newContext({ viewport: { width: 800, height: 600 } })).newPage();
page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning' || has('--logs')) && !m.text().includes('404')) console.log('[console]', m.type(), m.text()); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message, (e.stack || '').split('\n').slice(0, 4).join(' | ')));
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction('window.__ready === true', null, { timeout: 30000 });

const save = (name, b64) => { const f = path.join(OUT, name + '.wav'); fs.writeFileSync(f, Buffer.from(b64, 'base64')); return f; };
const names = async (which, listExpr) => {
  const all = await page.evaluate(listExpr);
  const w = get(which);
  return !w || w === 'all' ? all : w.split(',');
};
const SFX = 'window.audio.names.sfx', LINES = 'window.audio.names.lines';

try {
  if (has('--calibrate')) {
    const list = await names('--sfx', SFX);
    const trims = {};
    const lv = await page.evaluate('window.__levels');
    for (const n of list) {
      const r = await page.evaluate(([n]) => window.__calibrate(n, 8, 3), [n]);
      const sorted = r.peaks.slice().sort((a, b) => a - b);
      const p90 = sorted[Math.floor(sorted.length * 0.85)];
      console.log(n.padEnd(14), 'peak p90', (20 * Math.log10(p90)).toFixed(1).padStart(6), 'dBFS  min', (20 * Math.log10(sorted[0])).toFixed(1), 'max', (20 * Math.log10(sorted[sorted.length - 1])).toFixed(1));
      const target = lv.TARGET_DB[n] ?? lv.DEFAULT_TARGET_DB;
      trims[n] = +Math.pow(10, (target - 20 * Math.log10(p90)) / 20).toFixed(3);
      if (has('--wav')) save('cal_' + n, r.wav);
    }
    // rewrite the generated TRIM table in sfx/levels.js (only when calibrating everything)
    if (!get('--sfx') || get('--sfx') === 'all') {
      const f = path.join(ROOT, 'src/audio/sfx/levels.js');
      const txt = fs.readFileSync(f, 'utf8').replace(/export const TRIM = [\s\S]*$/, 'export const TRIM = ' + JSON.stringify(trims).replace(/,/g, ', ').replace(/"(\w+)":/g, '$1: ').replace(/\{/, '{ ').replace(/\}/, ' }') + ';\n');
      fs.writeFileSync(f, txt);
      console.log('wrote TRIM table to', f);
    }
  } else if (get('--sfx')) {
    const list = await names('--sfx', SFX);
    for (const n of list) {
      const r = await page.evaluate(([n, o]) => window.__render({ seconds: 3.2, volumes: { crowd: 0, music: 0 }, script: [[0.05, 'sfx', n, o]] }), [n, JSON.parse(get('--opts', '{}'))]);
      console.log(save('sfx_' + n, r.wav), 'peak', (20 * Math.log10(r.peak + 1e-9)).toFixed(1), 'dBFS rms', (20 * Math.log10(r.rms + 1e-9)).toFixed(1));
    }
  } else if (get('--crowd')) {
    for (const k of get('--crowd').split(',')) {
      const r = await page.evaluate(([k]) => window.__render({ seconds: 5, script: [[0, 'level', 0], [0.2, 'crowd', k]] }), [k]);
      console.log(save('crowd_' + k, r.wav), 'peak', (20 * Math.log10(r.peak + 1e-9)).toFixed(1));
    }
  } else if (get('--music')) {
    const secs = +get('--secs', '24');
    const vols = get('--volumes') ? JSON.parse(get('--volumes')) : { crowd: 0 };
    const r = await page.evaluate(([t, secs, inten, vols, solo]) => window.__render({ seconds: secs, volumes: vols, solo: solo, script: [[0, 'music', t], [0, 'intensity', inten]] }), [get('--music'), secs, +get('--intensity', '0.5'), vols, get('--solo') ? get('--solo').split(',') : null]);
    console.log(save('music_' + get('--music') + (get('--intensity') ? '_i' + get('--intensity') : '') + (get('--solo') ? '_' + get('--solo').replace(/,/g, '+') : ''), r.wav), 'peak', (20 * Math.log10(r.peak + 1e-9)).toFixed(1), 'rms', (20 * Math.log10(r.rms + 1e-9)).toFixed(1));
  } else if (get('--scene')) {
    const spec = JSON.parse(fs.readFileSync(get('--scene'), 'utf8'));
    if (get('--volumes')) spec.volumes = JSON.parse(get('--volumes'));
    const r = await page.evaluate((s) => window.__render(s), spec);
    console.log(save(get('--name', 'scene'), r.wav), 'peak', (20 * Math.log10(r.peak + 1e-9)).toFixed(1), 'rms', (20 * Math.log10(r.rms + 1e-9)).toFixed(1));
  } else if (get('--voice')) {
    const list = await names('--voice', LINES);
    for (const k of list) {
      const r = await page.evaluate((k) => window.__voice(k), k);
      console.log(save('voice_' + k, r.wav));
    }
  } else {
    console.log('nothing to do; see header of this file');
  }
} finally {
  await browser.close();
  if (ownServer) server.close();
}
