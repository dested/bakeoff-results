// node tools/look.mjs --bin models.bin --out sheet.png [--views 0,40,180] [--size 1600x1000] [name ...]
import { build } from 'esbuild'; import http from 'node:http'; import { readFileSync } from 'node:fs'; import { launch } from './browser.mjs';
const a = process.argv.slice(2), o = { bin: '/tmp/w/models.bin', out: '/tmp/w/look.png', views: '35', size: '1600x1000', bg: '' }, names = [];
for (let i = 0; i < a.length; i++) a[i].startsWith('--') ? (o[a[i].slice(2)] = a[++i]) : names.push(a[i]);
const js = (await build({ entryPoints: [new URL('./look-entry.js', import.meta.url).pathname], bundle: true, write: false, format: 'iife' })).outputFiles[0].text;
const srv = http.createServer((q, r) => { if (q.url === '/models.bin') r.end(readFileSync(o.bin)); else if (q.url === '/l.js') r.end(js); else { r.setHeader('content-type', 'text/html'); r.end('<body><script src="/l.js"></script>'); } }).listen(0);
const [W, H] = o.size.split('x').map(Number), b = await launch();
try {
  const p = await b.newPage({ viewport: { width: W, height: H } }); p.on('console', (m) => console.log(m.text())); p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto(`http://127.0.0.1:${srv.address().port}/`);
  console.log(JSON.stringify(await p.evaluate(([n, v, W, H, bg]) => window.look(n, v, W, H, bg), [names, o.views.split(',').map(Number), W, H, o.bg])));
  await p.screenshot({ path: o.out });
} finally { await b.close(); srv.close(); }
