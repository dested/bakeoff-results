// Scenario shots for contested stars, dive/drain, capture, level-up, eliminated, neutral dimming.
// node tools/render/polish.mjs [storm|dive|events|neutral]   -> /tmp/rendertest/shots/pol_*.png
import { launch, savePng } from './driver.mjs';
const { page, logs, close } = await launch(1280, 720);
const want = new Set(process.argv.slice(2));
const on = (k) => want.size === 0 || want.has(k);
const errs = [];
async function setup(seed, sides, ticks) {
  await page.evaluate((o) => T.init(o), { seed, sides, ticks, w: 320, h: 180, quality: 2, preserve: true, ldr: false });
}
async function grab(name, w, h, frames, crop) {
  await page.evaluate(([w, h]) => T.resize(w, h, 1), [w, h]);
  const r = await page.evaluate((n) => T.run(n, true), frames);
  errs.push(...r.glErrors);
  savePng(name, r.png);
  if (crop) { const c = await page.evaluate(([p, x, y, w, h, s]) => T.crop(p, x, y, w, h, s), [r.png, ...crop]); savePng(name + '_crop', c); }
  return r;
}
try {
  if (on('storm')) {
    await setup(5, ['hard', 'hard'], 400);
    const info = await page.evaluate(() => {
      const s = T.m.sim; let A = -1;
      for (let i = 0; i < s.ns; i++) if (s.sOwner[i] === 0) { A = i; break; }
      for (let k = 0; k < 60; k++) s.spawnOrbit(1, A, true);
      return { A, x: s.sx[A], y: s.sy[A] };
    });
    await page.evaluate(() => { T.m.ais.length = 0; T.m.ais.push(null, null); });
    await page.evaluate((n) => T.run(n, false), 8);
    const r = await grab('pol_storm', 1280, 720, 3);
    const [sx, sy] = [info.x * 0.8, info.y * 0.8];
    const c = await page.evaluate(([p, x, y, w, h, s]) => T.crop(p, x, y, w, h, s), [r.png, Math.max(0, sx - 160), Math.max(0, sy - 110), 320, 220, 3]);
    savePng('pol_storm_crop', c);
    console.log('storm', info, 'con', await page.evaluate((A) => T.m.sim.con[A], info.A));
  }
  if (on('dive')) {
    await setup(5, ['hard', 'hard'], 300);
    const info = await page.evaluate(() => {
      const s = T.m.sim; let C = -1;
      for (let i = 0; i < s.ns; i++) if (s.sOwner[i] < 0) { C = i; break; }
      for (let k = 0; k < 26; k++) s.spawnOrbit(0, C, true);
      return { C, x: s.sx[C], y: s.sy[C], hp: s.sHp[C] };
    });
    await page.evaluate(() => { T.m.ais.length = 0; T.m.ais.push(null, null); });
    await page.evaluate((n) => T.run(n, false), 4);
    await page.evaluate(([w, h]) => T.resize(w, h, 1), [960, 540]);
    const sc = 0.6, sx = info.x * sc, sy = info.y * sc;
    for (let k = 0; k < 6; k++) {
      const r = await page.evaluate((n) => T.run(n, true), 2);
      errs.push(...r.glErrors);
      const c = await page.evaluate(([p, x, y, w, h, s]) => T.crop(p, x, y, w, h, s), [r.png, Math.max(0, sx - 90), Math.max(0, sy - 65), 180, 130, 4]);
      savePng('pol_dive_' + k, c);
      console.log('dive', k, await page.evaluate((C) => ({ hp: +T.m.sim.sHp[C].toFixed(2), dive: T.m.sim.dive[C], con: T.m.sim.con[C], owner: T.m.sim.sOwner[C] }), info.C));
    }
  }
  if (on('events')) {
    await setup(7, ['hard', 'hard', 'hard', 'hard'], 1500);
    const st = await page.evaluate(() => {
      const s = T.m.sim; const own = [];
      for (let i = 0; i < s.ns; i++) own.push(s.sOwner[i]);
      return { own, sx: Array.from(s.sx), sy: Array.from(s.sy) };
    });
    const s1 = st.own.findIndex((o) => o === 1), s2 = st.own.findIndex((o) => o === 2), s3 = st.own.findIndex((o) => o === 0);
    console.log('stars', s1, s2, s3);
    await page.evaluate(() => { T.m.ais.length = 0; T.m.ais.push(null, null, null, null); });
    await page.evaluate((n) => T.run(n, false, { freeze: true }), 10);
    // capture at s1 (new owner 3), levelup at s2, eliminated owner 2
    await page.evaluate(([a, b]) => {
      T.r.fx([{ t: 'capture', star: a, owner: 3, from: 1, level: 2 }, { t: 'levelup', star: b, owner: 2, level: 3 }]);
    }, [s1, s2]);
    for (const [name, fr] of [['pol_ev_a', 14], ['pol_ev_b', 22], ['pol_ev_c', 28]]) {
      await page.evaluate(() => { }); // keep order
      const r = await grab(name, 1280, 720, name === 'pol_ev_a' ? 14 : 22, null);
      if (name === 'pol_ev_b') await page.evaluate(() => { T.r.fx([{ t: 'eliminated', owner: 2 }]); });
    }
    for (const [name, fr] of [['pol_elim_a', 30], ['pol_elim_b', 40]]) await grab(name, 1280, 720, fr, null);
  }
  if (on('neutral')) {
    await setup(7, ['hard', 'hard', 'hard', 'hard'], 600);
    const r = await grab('pol_neutral', 1280, 720, 4, [0, 0, 1280, 720, 1]);
  }
} catch (e) { console.error('ERR', e); }
console.log('GL errors', errs.length, errs.slice(0, 5));
console.log('console:', logs.filter((l) => !/404/.test(l)).slice(0, 10));
await close();
