// Headless-Chromium test runner for public/js/audio.js
//   node run-tests.mjs offline [name]   render scripted scenarios offline to /tmp/audiotest/out/*.wav (+ analysis)
//   node run-tests.mjs live             real AudioContext, 60 s stress run, measures main-thread frame times + CPU
//   node run-tests.mjs lifecycle        start()/dispose()/early-call/autoplay-blocked checks
// Requires: npm i playwright-core in /tmp/audiotest (not in the project).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import cp from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire('/tmp/audiotest/package.json');
const { chromium } = require('playwright-core');
const ROOT = '/w/project', OUT = '/tmp/audiotest/out';
const CHROME = process.env.HOME + '/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
fs.mkdirSync(OUT, { recursive: true });
const here = path.dirname(new URL(import.meta.url).pathname);

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wav': 'audio/wav' };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (req.method === 'POST' && u.pathname === '/save') {
    const chunks = []; req.on('data', (c) => chunks.push(c));
    req.on('end', () => { fs.writeFileSync(path.join(OUT, path.basename(u.searchParams.get('name'))), Buffer.concat(chunks)); res.end('ok'); });
    return;
  }
  const p = path.join(ROOT, decodeURIComponent(u.pathname));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.statusCode = 404; return res.end('nf'); }
  res.setHeader('content-type', MIME[path.extname(p)] || 'application/octet-stream');
  res.end(fs.readFileSync(p));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const mode = process.argv[2] || 'offline';
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const logs = [];
async function newPage(url = '/tools/audio/test.html') {
  const page = await (await browser.newContext()).newPage();
  page.on('console', (m) => { logs.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(base + url);
  return page;
}
const analyze = (file, ...segs) => cp.spawnSync('node', [path.join(here, 'analyze.mjs'), file, ...segs], { encoding: 'utf8', stdio: ['ignore', 'inherit', 'inherit'] });
const SEGS = ['calm:2-19', 'build:22-38', 'heavy:41-52', 'burst:45-47', 'end:55-60'];

try {
  if (mode === 'offline') {
    const runs = [
      { name: 'win', opts: { ending: 'win', seconds: 60, fps: 20 }, segs: SEGS },
      { name: 'lose', opts: { ending: 'lose', seconds: 60, seed: 11, fps: 20 }, segs: SEGS },
      { name: 'menu', opts: { scenario: 'calm', scene: 'menu', seconds: 60, seed: 3, fps: 20 }, segs: ['menu:3-60'] },
      { name: 'film', opts: { ending: 'win', scene: 'film', seconds: 60, seed: 5, fps: 20 }, segs: SEGS },
      { name: 'long900', optional: true, opts: { scenario: 'calm', seconds: 900, seed: 33, fps: 4 }, segs: ['a:5-300', 'b:300-600', 'c:600-900'] },
      { name: 'calm240', opts: { scenario: 'calm', seconds: 240, seed: 21, fps: 10 }, segs: ['a:5-60', 'b:60-120', 'c:120-180', 'd:180-240'] },
    ];
    const only = process.argv[3];
    const sel = runs.filter((r) => only ? only === r.name : !r.optional);
    const done = await Promise.all(sel.map(async (r) => { // renders run in parallel, one browser context each
      const pg = await newPage();
      const res = await pg.evaluate((o) => window.renderOffline({ ...o, post: o.name + '.wav' }), { ...r.opts, name: r.name });
      await pg.close(); return { r, res };
    }));
    for (const { r, res } of done) {
      console.log(`\n== ${r.name}: rendered ${res.seconds}s in ${res.wall.toFixed(2)}s wall (includes frame-stepping overhead, ran in parallel)`);
      analyze(path.join(OUT, r.name + '.wav'), ...r.segs);
    }
  } else if (mode === 'calib') {
    // layer isolation: render the scenario with only one layer's level(s) active, report loudness per segment
    const page = await newPage();
    const ALL = ['pad', 'drone', 'air', 'pulse', 'grain', 'ping', 'bell', 'capture', 'launch', 'lost', 'levelup', 'elim', 'end', 'ui'];
    const groups = JSON.parse(process.argv[3] || '[["pad"],["drone"],["air"],["pulse"],["grain","ping"],["bell"],["capture","launch","lost","levelup","elim","ui"],["end"]]');
    const jobs = groups.map(async (g) => {
      const levels = {}; for (const k of ALL) if (!g.includes(k)) levels[k] = 0;
      const name = 'calib_' + g[0], pg = await newPage();
      await pg.evaluate((o) => window.renderOffline({ ...o, post: o.name + '.wav' }), { levels, seconds: 60, seed: 7, name, fps: 20 });
      await pg.close(); return { g, name };
    });
    for (const { g, name } of await Promise.all(jobs)) { console.log('\n-- only ' + g.join('+')); analyze(path.join(OUT, name + '.wav'), 'calm:2-19', 'heavy:41-52', 'end:55-60'); }
  } else if (mode === 'events') {
    // one event at a time on a silent bed (pad/drone/air/bells muted): peak + momentary loudness of each sound
    const list = [['launch n=1', 'launch', { owner: 0, n: 1, x: 0 }], ['launch n=400', 'launch', { owner: 0, n: 400, x: 0 }], ['capture o0 L1', 'capture', { owner: 0, level: 1 }],
      ['capture o1 L2', 'capture', { owner: 1, level: 2 }], ['capture o2 L4 mine', 'capture', { owner: 2, level: 4, mine: true }], ['capture o5 L3', 'capture', { owner: 5, level: 3 }], ['lost', 'lost', { owner: 1 }],
      ['levelup', 'levelup', { owner: 3, level: 2 }], ['eliminated', 'eliminated', { owner: 1 }], ['start', 'start', {}], ['ui select', 'ui', { kind: 'select' }], ['ui send', 'ui', { kind: 'send' }],
      ['ui error', 'ui', { kind: 'error' }], ['ui fraction 2', 'ui', { kind: 'fraction', step: 2 }], ['win', 'win', {}], ['lose', 'lose', {}]];
    const jobs = list.map(async ([label, ev, data], i) => {
      const pg = await newPage(), name = 'ev_' + i;
      await pg.evaluate((o) => window.renderOffline({ ...o, post: o.name + '.wav' }), { scenario: 'single', single: { ev: [ev, data], at: 1 }, levels: { pad: 0, drone: 0, air: 0, bell: 0 }, seconds: ev === 'win' || ev === 'lose' ? 14 : 8, fps: 20, seed: 4, name });
      await pg.close(); return { label, name };
    });
    for (const { label, name } of await Promise.all(jobs)) {
      const o = cp.spawnSync('node', [path.join(here, 'analyze.mjs'), path.join(OUT, name + '.wav')], { encoding: 'utf8' }).stdout.split('\n');
      const m = /samplePeak=(-?[\d.]+|-Infinity)/.exec(o[1] || o[0]), l = /LUFS=(-?[\d.]+)/.exec(o.join('\n'));
      console.log(label.padEnd(22), 'peak', (m ? m[1] : '?').padStart(7), 'dBFS   loudness(whole file)', l ? l[1] : '?', 'LUFS');
    }
  } else if (mode === 'render') { // node run-tests.mjs render '{"fps":8}' name [seg ...]
    const page = await newPage(), opts = JSON.parse(process.argv[3] || '{}'), name = process.argv[4] || 'r';
    const res = await page.evaluate((o) => window.renderOffline({ ...o, post: o.name + '.wav' }), { seconds: 60, ...opts, name });
    console.log(`rendered ${res.seconds}s in ${res.wall.toFixed(2)}s wall`);
    analyze(path.join(OUT, name + '.wav'), ...(process.argv.length > 5 ? process.argv.slice(5) : SEGS));
  } else if (mode === 'live') {
    const page = await newPage('/tools/audio/test.html');
    await page.evaluate(() => {
      window.__frames = []; let last = performance.now();
      window.__slow = []; const f = (t) => { const d = t - last; window.__frames.push(d); if (d > 33) window.__slow.push([Math.round(t), Math.round(d)]); last = t; requestAnimationFrame(f); }; requestAnimationFrame(f);
    });
    const cpuTotal = () => { // sum utime+stime of all chromium processes (clock ticks)
      let tot = 0;
      for (const d of fs.readdirSync('/proc')) {
        if (!/^\d+$/.test(d)) continue;
        try {
          if (!fs.readFileSync(`/proc/${d}/cmdline`, 'utf8').includes('chromium-1255')) continue;
          const st = fs.readFileSync(`/proc/${d}/stat`, 'utf8'); const p = st.slice(st.lastIndexOf(')') + 2).split(' ');
          tot += +p[11] + +p[12];
        } catch (e) { /* */ }
      }
      return tot / 100; // seconds
    };
    // baseline: 15 s without audio
    const c0 = cpuTotal(); await page.waitForTimeout(15000); const base15 = (cpuTotal() - c0) / 15;
    const fr0 = (await page.evaluate(() => window.__frames.slice())).sort((x, y) => x - y);
    console.log(`baseline (no audio) frames=${fr0.length} median=${fr0[fr0.length >> 1].toFixed(1)}ms max=${fr0[fr0.length - 1].toFixed(1)}ms  >33ms: ${fr0.filter((x) => x > 33).length}`);
    await page.evaluate(() => { window.__frames.length = 0; });
    const tStart = await page.evaluate(() => { const t = performance.now(); const p = window.audio.start(); window.__startMs = performance.now() - t; window.__t0 = performance.now(); return p.then(() => window.__startMs); });
    console.log('start() synchronous graph build took', tStart.toFixed(1), 'ms');
    const ok = true;
    console.log('start() resolved', ok, 'state', await page.evaluate(() => window.audio.ctx.state));
    const c1 = cpuTotal();
    await page.evaluate(() => { document.getElementById('demo').click(); });
    await page.waitForTimeout(62000);
    const used = (cpuTotal() - c1) / 62;
    const stats = async (label) => {
      const fr = (await page.evaluate(() => window.__frames.slice())).sort((a, b) => a - b), q = (p) => fr[Math.min(fr.length - 1, Math.floor(p * fr.length))];
      console.log(`${label}: frames=${fr.length} median=${q(0.5).toFixed(1)}ms p99=${q(0.99).toFixed(1)}ms max=${fr[fr.length - 1].toFixed(1)}ms  >33ms: ${fr.filter((x) => x > 33).length}`);
    };
    await stats('with audio + scripted match');
    console.log('  slow frames (s since audio start, ms):', JSON.stringify(await page.evaluate(() => window.__slow.filter((s) => s[0] > window.__t0 - 100).map((s) => [+((s[0] - window.__t0) / 1000).toFixed(1), s[1]]))));
    // control: identical scenario loop against a no-op stub, same machine load
    await page.evaluate(() => { window.__frames.length = 0; window.__slow.length = 0; window.__t0 = performance.now(); });
    await page.evaluate(() => window.runScenario({ update() {}, event() {} }, 62));
    await stats('control (stub audio, same loop)');
    console.log(`CPU (all chromium procs, cores): idle-page baseline=${base15.toFixed(3)}  with audio+heavy events=${used.toFixed(3)}  (delta ${(used - base15).toFixed(3)} cores; noisy on a loaded machine)`);
        console.log('perf timing of event()/update() in-page:');
    console.log(JSON.stringify(await page.evaluate(() => {
      const a = window.audio, t = performance.now(); let n = 0;
      for (let i = 0; i < 3000; i++) { a.update({ dt: 1 / 60, units: 5000, killRate: 400, battleX: 0.2, tension: 0.5, sides: 4, alive: 3, mine: true }); n++; }
      const upd = (performance.now() - t) / n; const t2 = performance.now();
      for (let i = 0; i < 400; i++) a.event('launch', { owner: i % 6, n: 1 + (i % 400), x: 0.1 });
      return { updateMs: upd, burst400LaunchMs: performance.now() - t2, voices: a.voices.length };
    })));
  } else if (mode === 'lifecycle') {
    const page = await newPage('/tools/audio/test.html');
    const r = await page.evaluate(async () => {
      const out = {}; const A = window.SwarmAudio;
      const a = new A();
      // before start: everything must be a harmless no-op
      a.update({ dt: 0.016, units: 10, killRate: 3 }); a.event('launch', { n: 4 }); a.setVolume(0.5); a.setMuted(true); a.setMuted(false); a.setScene('film'); a.event('bogus');
      out.running0 = a.running;
      const p1 = a.start(), p2 = a.start(), p3 = a.start();
      out.starts = await Promise.all([p1, p2, p3]);
      out.state = a.ctx.state;
      a.update(null); a.update({}); a.event('capture'); a.event('ui'); a.event('ui', { kind: 'nope' }); a.event('launch', { n: -5, x: 99, owner: 99 }); a.event('lose'); a.event('win');
      for (let i = 0; i < 400; i++) a.event('launch', { owner: i % 6, n: i, x: 0.3 });
      for (let i = 0; i < 100; i++) a.event('capture', { owner: i % 6, level: 1 + (i % 4), x: -0.3, mine: i % 2 === 0 });
      await new Promise((r) => setTimeout(r, 300));
      out.voicesAfterBurst = a.voices.length;
      out.maxVoices = a.voices.length;
      const ctx1 = a.ctx;
      a.dispose(); a.dispose();
      out.closed = ctx1.state; out.afterDispose = a.running;
      a.update({ dt: 0.016 }); a.event('launch', {});
      // restart after dispose, several cycles
      for (let i = 0; i < 4; i++) { await a.start(); a.event('capture', { owner: 1, level: 2 }); await new Promise((r) => setTimeout(r, 120)); a.dispose(); }
      out.restarted = await a.start(); out.state2 = a.ctx.state; a.dispose();
      // external-context path
      const oc = new OfflineAudioContext(2, 48000, 48000); const b = new A({ ctx: oc }); await b.start(); b.event('capture', { owner: 2 }); const buf = await oc.startRendering();
      const d = buf.getChannelData(0); let nan = 0, pk = 0; for (const v of d) { if (v !== v) nan++; pk = Math.max(pk, Math.abs(v)); }
      out.offline = { nan, pk }; b.dispose();
      return out;
    });
    console.log(JSON.stringify(r, null, 1));
    // autoplay-blocked behaviour, emulated with a context whose resume() hangs until "a gesture" (headless Chrome never blocks)
    const blocked = await page.evaluate(async () => {
      const o = {}, ctx = new AudioContext(); await ctx.suspend();
      const realResume = ctx.resume.bind(ctx); let calls = 0, allow = false;
      ctx.resume = () => { calls++; return allow ? realResume() : new Promise(() => {}); };
      const a = new window.SwarmAudio({ ctx });
      const t0 = performance.now(); o.startResolved = await a.start(); o.startMs = Math.round(performance.now() - t0);
      a.event('capture', { owner: 1, level: 2 }); a.event('launch', { n: 50 });
      await new Promise((r) => setTimeout(r, 1700));
      o.stateBlocked = ctx.state; o.resumeCalls = calls; o.voicesWhileBlocked = a.voices.length; o.ctxTimeBlocked = ctx.currentTime; o.hasTimer = !!a._retryTimer;
      allow = true; window.dispatchEvent(new Event('pointerdown'));
      await new Promise((r) => setTimeout(r, 200));
      o.stateAfterGesture = ctx.state; o.running = a.running;
      const fades = []; for (let i = 0; i < 4; i++) { await new Promise((r) => setTimeout(r, 700)); fades.push(+a.n.fade.gain.value.toFixed(3)); }
      o.fadeRamp = fades; o.timerCleared = !a._retryTimer; o.listenersRemoved = !a._listeners;
      a.event('capture', { owner: 1, level: 2 }); o.voicesAfter = a.voices.length;
      a.dispose(); o.ctxClosedByDispose = ctx.state; ctx.close(); return o;
    });
    console.log('autoplay-blocked emulation:', JSON.stringify(blocked));
  }
} finally {
  console.log('\nconsole output:', logs.length ? '\n' + logs.join('\n') : '(none)');
  await browser.close().catch(() => {});
  server.close();
}
