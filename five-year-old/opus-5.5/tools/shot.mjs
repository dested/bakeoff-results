// node tools/shot.mjs [--size 1180x820] [--q "place=bath"] [--gpu Intel] step step ...
// steps: wait:2  tap:x,y  hold:x,y,secs  drag:x1,y1,x2,y2  shot:/path.png  eval:js  fast:secs (advance game time without drawing)
import { launch } from './browser.mjs'; import { spawn } from 'node:child_process';
const a = process.argv.slice(2), o = { size: '1180x820', q: '', gpu: 'soft', port: String(9100 + Math.floor(Math.random() * 800)), dpr: '1' }, steps = []; for (let i = 0; i < a.length; i++) a[i].startsWith('--') ? (o[a[i].slice(2)] = a[++i]) : steps.push(a[i]);
const srv = spawn('node', [new URL('../server.mjs', import.meta.url).pathname, '--port', o.port], { stdio: 'ignore' }); for (let i = 0; i < 60; i++) { await new Promise((r) => setTimeout(r, 150)); try { if ((await fetch(`http://127.0.0.1:${o.port}/`)).ok) break; } catch { } }
const [W, H] = o.size.split('x').map(Number), b = await launch({ gpu: o.gpu });
const kill = setTimeout(() => { console.log('TIMEOUT'); b.close(); srv.kill(); process.exit(1); }, +(o.max || 110) * 1000);
try {
  const c = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: +o.dpr, hasTouch: true }), p = await c.newPage(); const seen = {}; const say = (t) => { seen[t] = (seen[t] || 0) + 1; if (seen[t] < 3) console.log(t.slice(0, 700)); }; p.on('console', (m) => say(m.type() + ': ' + m.text())); p.on('pageerror', (e) => say('ERR ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 5).join('\n').replace(/data:[^)]*/g, '')));
  await p.goto(`http://127.0.0.1:${o.port}/?${o.q}`, { waitUntil: 'commit', timeout: 60000 }); await p.waitForFunction(() => window.__game?.ready && !document.getElementById('load'), null, { timeout: 60000 });
  const soft = o.gpu === 'soft'; if (soft) await p.evaluate(() => { window.__frozen = true; });
  const run = (n) => p.evaluate((n) => { const g = window.__game; g.byHand = false; for (let t = 0; t < n; t += 1 / 30) g.tick(1 / 30); }, n);
  const xy = (s) => s.split(',').map(Number).map((v, i) => (Math.abs(v) <= 1 ? v * (i % 2 ? H : W) : v)); let id = 50;
  for (const s of steps) { const k = s.slice(0, s.indexOf(':')), v = s.slice(s.indexOf(':') + 1);
    if (k === 'wait') { if (soft) await run(+v); else await p.waitForTimeout(+v * 1000); } else if (k === 'shot') { if (soft) await p.evaluate(() => { const g = window.__game; g.beginHair(); for (const u of g.actors) u.hairStep(0); g.endHair(); g.draw(); }); await p.screenshot({ path: v }); } else if (k === 'eval') console.log('=>', JSON.stringify(await p.evaluate(v)));
    else if (k === 'fast') await p.evaluate((n) => { const g = window.__game; for (let t = 0; t < n; t += 1 / 30) g.tick(1 / 30); }, +v);
    else if (k === 'tap') { const [x, y] = xy(v); await p.evaluate(([i, x, y]) => { __game.down(i, x, y); if (!window.__frozen) setTimeout(() => __game.up(i), 70); else { __game.tick(.07); __game.up(i); } }, [id++, x, y]); }
    else if (k === 'hold') { const [x, y] = xy(v), t = +v.split(',')[2]; const i = id++; await p.evaluate(([i, x, y]) => __game.down(i, x, y), [i, x, y]); if (soft) await run(t); else await p.waitForTimeout(t * 1000); await p.evaluate((i) => __game.up(i), i); }
    else if (k === 'drag') { const [x, y, x2, y2] = xy(v), i = id++; await p.evaluate(([i, x, y]) => __game.down(i, x, y), [i, x, y]); for (let t = 1; t <= 24; t++) { await p.evaluate(([i, x, y]) => __game.move(i, x, y), [i, x + (x2 - x) * t / 24, y + (y2 - y) * t / 24]); if (soft) await run(.02); else await p.waitForTimeout(16); } await p.evaluate((i) => __game.up(i), i); } }
} catch (e) { console.log('FAIL', e.message.slice(0, 600)); } finally { clearTimeout(kill); await b.close(); srv.kill(); }
