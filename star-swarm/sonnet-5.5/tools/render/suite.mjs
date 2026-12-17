// Broad regression run: several resolutions / qualities / side counts, resize, context loss, dispose. Screenshots in /tmp/rendertest/shots.
import { launch, savePng } from './driver.mjs';
const { page, logs, close } = await launch(1920, 1080);
const errs = [];
async function shot(name, init, { frames = 40, stress = 0, size = [1920, 1080], dpr = 1, margin, shotFrames = 2, crop } = {}) {
  const t0 = Date.now();
  await page.evaluate((o) => T.init(o), { ...init, w: 480, h: 270, preserve: true });
  if (stress) await page.evaluate((n) => T.stress(n, 0.5), stress);
  await page.evaluate((n) => T.run(n, false), frames);
  await page.evaluate(([w, h, d, m]) => T.resize(w, h, d, m), [size[0], size[1], dpr, margin]);
  const r = await page.evaluate((n) => T.run(n, true), shotFrames);
  errs.push(...r.glErrors);
  console.log(name, 'n=', r.n, 'cpu', r.cpu.toFixed(2), 'glErr', r.glErrors.length, ((Date.now() - t0) / 1000).toFixed(1) + 's');
  savePng(name, r.png);
  if (crop) { const c = await page.evaluate(([p, x, y, w, h, s]) => T.crop(p, x, y, w, h, s), [r.png, ...crop]); savePng(name + '_crop', c); }
}
const want = new Set(process.argv.slice(2));
const on = (k) => want.size === 0 || want.has(k);
try {
  if (on('two')) await shot('two', { seed: 5, sides: ['hard', 'hard'], ticks: 3200, quality: 2 }, { stress: 4000, frames: 80 });
  if (on('phone')) await shot('phone', { seed: 7, sides: ['hard', 'hard', 'hard', 'hard'], ticks: 3000, quality: 2 }, { stress: 4000, frames: 60, size: [390, 844], dpr: 2, margin: { top: 60, bottom: 120, left: 8, right: 8 } });
  if (on('q1')) await shot('q1', { seed: 7, sides: ['hard', 'hard', 'hard', 'hard'], ticks: 3000, quality: 1 }, { stress: 5000, frames: 60 });
  if (on('q0')) await shot('q0', { seed: 7, sides: ['hard', 'hard', 'hard', 'hard'], ticks: 3000, quality: 0 }, { stress: 5000, frames: 60 });
  if (on('ldr')) await shot('ldr', { seed: 7, sides: ['hard', 'hard', 'hard', 'hard'], ticks: 3000, quality: 2, ldr: true }, { stress: 5000, frames: 60 });
  if (on('film')) await shot('film', { seed: 3, sides: ['hard', 'hard', 'hard', 'hard'], ticks: 4000, quality: 2, film: true }, { stress: 5000, frames: 60 });
  if (on('ui')) {
    await page.evaluate((o) => T.init(o), { seed: 7, sides: ['hard', 'hard', 'hard', 'hard'], ticks: 3000, w: 480, h: 270, quality: 2, preserve: true });
    await page.evaluate(() => { T.ui = { hover: 3, sources: [0, 5], target: 9, player: 0, dim: 0 }; });
    await page.evaluate((n) => T.run(n, false), 30);
    await page.evaluate(([w, h, d]) => T.resize(w, h, d), [1920, 1080, 1]);
    let r = await page.evaluate((n) => T.run(n, true), 2); errs.push(...r.glErrors); savePng('ui', r.png);
    await page.evaluate(() => { T.ui.dim = 0.8; });
    r = await page.evaluate((n) => T.run(n, true), 1); savePng('dim', r.png);
    console.log('ui done');
  }
  if (on('resize')) {
    await page.evaluate((o) => T.init(o), { seed: 7, sides: ['hard', 'hard', 'hard'], ticks: 1500, w: 800, h: 450, quality: 2, preserve: true });
    for (const [w, h, d] of [[800, 450, 1], [1280, 720, 2], [390, 844, 3], [3840, 2160, 2], [320, 200, 1], [1, 1, 1], [1000, 500, 1]]) {
      const rs = await page.evaluate(([w, h, d]) => T.resize(w, h, d), [w, h, d]);
      const r = await page.evaluate(() => T.run(2, false));
      errs.push(...r.glErrors);
      console.log('resize', w, h, d, '->', rs.w, rs.h, 'scale', rs.view.scale.toFixed(3), 'err', r.glErrors.length);
    }
    const [sx, sy] = await page.evaluate(() => T.r.worldToScreen(800, 450));
    const [wx, wy] = await page.evaluate(([a, b]) => T.r.screenToWorld(a, b), [sx, sy]);
    console.log('roundtrip', sx, sy, wx, wy);
    await page.evaluate(() => { T.r.setCamera(2, 400, 300); });
    console.log('cam', await page.evaluate(() => JSON.stringify(T.r.view)), await page.evaluate(() => JSON.stringify(T.r.worldToScreen(400, 300))));
  }
  if (on('lifecycle')) {
    const res = await page.evaluate(async () => {
      const out = {};
      const gl = T.r.gl;
      const ext = gl.getExtension('WEBGL_lose_context');
      T.init({ seed: 7, sides: ['hard', 'hard'], ticks: 600, w: 480, h: 270, quality: 2, preserve: true });
      T.run(5, false);
      ext.loseContext();
      await new Promise((r) => setTimeout(r, 100));
      out.lost = T.r.lost;
      try { T.run(3, false); out.renderWhileLost = 'ok'; } catch (e) { out.renderWhileLost = 'THROW ' + e.message; }
      ext.restoreContext();
      await new Promise((r) => setTimeout(r, 300));
      out.restored = !T.r.lost;
      try { const r = T.run(5, true); out.afterRestore = 'ok n=' + r.n + ' err=' + r.glErrors.length; } catch (e) { out.afterRestore = 'THROW ' + e.message; }
      T.r.dispose();
      try { T.r.render(T.m.sim, 0.5, 1, T.ui); out.afterDispose = 'ok'; } catch (e) { out.afterDispose = 'THROW ' + e.message; }
      return out;
    });
    console.log('lifecycle', res);
  }
} catch (e) { console.error('ERR', e); }
console.log('GL errors total', errs.length, errs.slice(0, 5));
const bad = logs.filter((l) => !/404/.test(l) && !/GPU stall|swiftshader/i.test(l));
console.log('console:', bad.slice(0, 20));
await close();
