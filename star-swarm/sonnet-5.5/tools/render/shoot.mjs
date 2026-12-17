// node tools/render/shoot.mjs name=foo seed=7 sides=hard,hard,hard,hard ticks=2400 q=2 w=1920 h=1080 dpr=1 stress=0 frames=30 film=0
//   crop=x,y,w,h,scale (optional extra png of a magnified region)
import { launch, savePng } from './driver.mjs';
const a = Object.fromEntries(process.argv.slice(2).map((s) => { const i = s.indexOf('='); return [s.slice(0, i), s.slice(i + 1)]; }));
const W = +(a.w || 1920), H = +(a.h || 1080);
const { page, logs, close } = await launch(W, H);
const t0 = Date.now();
try {
  const init = await page.evaluate((o) => T.init(o), {
    seed: +(a.seed || 7), sides: (a.sides || 'hard,hard,hard,hard').split(','), ticks: +(a.ticks || 2400), w: 480, h: 270, quality: +(a.q ?? 2), film: a.film === '1', preserve: true, profile: a.profile === '1',
  });
  console.log('init', init);
  if (a.stress) console.log('stress n=', await page.evaluate((n) => T.stress(n, 0.5), +a.stress));
  const frames = +(a.frames || 30);
  let r = await page.evaluate((n) => T.run(n, false), frames);
  console.log('warm', { cpu: r.cpu, n: r.n, kills: r.kills, err: r.glErrors.length });
  const rs = await page.evaluate(([w, h, d, m]) => T.resize(w, h, d, m), [W, H, +(a.dpr || 1), a.margin ? JSON.parse(a.margin) : undefined]);
  console.log('resized', rs);
  r = await page.evaluate((n) => T.run(n, true), +(a.shotframes || 2));
  console.log('shot', { cpu: r.cpu, n: r.n, err: r.glErrors });
  if (a.profile) console.log('passMs', await page.evaluate(() => T.r.passMs));
  console.log(savePng(a.name || 'shot', r.png));
  console.log('contested', await page.evaluate(() => { const s = T.m.sim, o = []; for (let i = 0; i < s.ns; i++) if (s.con[i]) o.push([Math.round(s.sx[i] * T.r.view.scale + T.r.view.ox), Math.round(s.sy[i] * T.r.view.scale + T.r.view.oy), s.dive[i]]); return JSON.stringify(o); }));
  if (a.crop) {
    const [x, y, w, h, s] = a.crop.split(',').map(Number);
    const c = await page.evaluate(([p, x, y, w, h, s]) => T.crop(p, x, y, w, h, s), [r.png, x, y, w, h, s]);
    console.log(savePng((a.name || 'shot') + '_crop', c));
  }
} catch (e) { console.error('ERR', e); }
console.log('time', (Date.now() - t0) / 1000);
const bad = logs.filter((l) => !/404/.test(l));
if (bad.length) console.log(bad.slice(0, 30).join('\n'));
await close();
