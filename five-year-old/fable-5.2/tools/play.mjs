// dev: node tools/play.mjs <scenario.mjs> — opens the built game (real GPU if there is one) and hands it to the scenario.
// needs Playwright: PW=<a folder with it in node_modules/>  CHROME=<browser>  OUT=<where pictures go>
// export default async ({ page, shot, step, tap, errors }) => {...};  export const opts = { path, w, h }
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const PW = process.env.PW || process.cwd() + '/'; const pw = createRequire(PW)('playwright');
const out = process.env.OUT || '/tmp/'; const mod = await import(path.resolve(process.argv[2])); const o = { path: '', w: 1180, h: 820, engine: 'chromium', ...mod.opts };
const dist = new URL('../dist/', import.meta.url).pathname, types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
const srv = http.createServer((q, s) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f === '/') f = '/index.html'; fs.readFile(path.join(dist, f), (e, d) => { if (e) { s.statusCode = 404; return s.end(); } s.setHeader('content-type', types[path.extname(f)] || 'application/octet-stream'); s.end(d); }); }).listen(0);
const env = process.env.HW ? { ...process.env, LD_LIBRARY_PATH: '/usr/lib/wsl/lib', GALLIUM_DRIVER: 'd3d12', MESA_D3D12_DEFAULT_ADAPTER_NAME: 'NVIDIA' } : { ...process.env, LIBGL_ALWAYS_SOFTWARE: '1', GALLIUM_DRIVER: 'llvmpipe', LP_NUM_THREADS: '6' };
const launch = () => pw.chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), headless: true, env, timeout: 60000, args: ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu', '--mine', ...(o.noauto ? [] : ['--autoplay-policy=no-user-gesture-required'])] });
let b, page, errors = []; const kill = setTimeout(() => { console.log('TIMEOUT'); process.exit(1); }, (o.limit ?? 280) * 1000);
// the driver on this machine sometimes deadlocks at start-up: try again when it does
for (let i = 0; i < 6; i++) {
  b = await launch(); const ctx = await b.newContext({ viewport: { width: o.w, height: o.h }, hasTouch: true, deviceScaleFactor: o.dpr ?? 1 }); page = await ctx.newPage(); page.setDefaultTimeout(200000); errors = [];
  page.on('console', m => { const t = m.text(); if (!/404|GPU stall/.test(t)) console.log('[' + m.type() + ']', t.slice(0, 600)); }); page.on('pageerror', e => { errors.push(e.message); console.log('PAGEERROR', (e.stack || e.message).slice(0, 800)); });
  const ok = await (async () => { try { await page.goto(`http://127.0.0.1:${srv.address().port}/${o.path}`, { waitUntil: 'commit', timeout: 30000 }); await page.waitForFunction(() => window.__kid?.ready, null, { timeout: process.env.HW ? 75000 : 120000, polling: 200 }); return true; } catch { return false; } })();
  if (ok || errors.length) break; console.log('  (stuck, retrying)'); const pr = b; await Promise.race([pr.close(), new Promise(r => setTimeout(r, 1500))]); try { process.kill(-pr.process?.().pid); } catch { }
}
try {
  if (!o.live) await page.evaluate(() => { __kid.pause(true); document.getElementById('load')?.remove(); });
  const step = (s) => page.evaluate((s) => __kid.step(s), s), shot = (n) => page.screenshot({ path: out + n + '.png', timeout: 100000 });
  const down = (x, y, id = 1) => page.evaluate(([i, x, y]) => __kid.game.touch(i, x, y), [id, x, y]), up = (id = 1) => page.evaluate((i) => __kid.game.lift(i), id), move = (x, y, id = 1) => page.evaluate(([i, x, y]) => __kid.game.move(i, x, y), [id, x, y]);
  const tap = async (x, y) => { await down(x, y); await step(0.1); await up(); }; const at = (expr) => page.evaluate(`(()=>{const g=__kid.game,o=${expr};return g.project(o.cx??o.x,o.cy??o.y,o.cz??o.z).slice(0,2)})()`);
  await mod.default({ page, shot, step, tap, down, up, move, at, errors, ev: (f, a) => page.evaluate(f, a) }); const e = await page.evaluate(() => __kid.error); if (e) console.log('GAME ERROR', e.slice(0, 900));
} catch (e) { console.log('FAIL', e.message.slice(0, 500)); }
clearTimeout(kill); await Promise.race([b.close(), new Promise(r => setTimeout(r, 4000))]); srv.close(); process.exit(0);
