// Zero-dependency build: src/ + assets/ -> dist/ (one inlined HTML file, fonts, precompressed copies).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { defs, lamp, hall } from './lamp.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const dist = path.join(root, 'dist');
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(path.join(dist, 'fonts'), { recursive: true });

const minCss = (s) => s
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/\s*([{};,>])\s*/g, '$1')
  .replace(/:\s+/g, ':')
  .replace(/\s+/g, ' ')
  .replace(/;}/g, '}')
  .trim();

const lamps = {
  hero: lamp({ id: 'hero', lit: [1, 4], label: 'Porchlight' }),
  pairA: lamp({ id: 'pairA', lit: [0, 3], label: 'Your hall', wall: true, shelf: true }),
  pairB: lamp({ id: 'pairB', lit: [0, 3], label: 'Grandma’s hall', wall: true, shelf: true }),
  product: lamp({ id: 'product', lit: [0, 2, 3, 5], label: 'Porchlight', wall: true, shelf: true })
};

const form = (id) => `<form class="notify" method="post" action="/api/notify" novalidate>
<label class="sr" for="email-${id}">Your email address</label>
<div class="field"><input id="email-${id}" name="email" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" placeholder="you@example.com" required aria-describedby="msg-${id}"><button class="btn" type="submit">Tell me when it opens</button></div>
<input class="hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
<p class="msg" id="msg-${id}" role="status" aria-live="polite"></p>
<p class="fine">One email, on the day orders open. Nothing else.</p>
</form>`;

const email = rd('src/email.js');
const app = rd('src/app.js');
const js = (email + '\n' + app).replace(/\n\s*\n/g, '\n').replace(/^\s*\/\*[\s\S]*?\*\/\s*/m, '').replace(/^[ \t]+/gm, '');

let html = rd('src/page.html')
  .replace('{{css}}', () => minCss(rd('src/style.css')))
  .replace('{{defs}}', () => defs())
  .replace('{{js}}', () => js)
  .replace(/\{\{lamp:(\w+)\}\}/g, (_, k) => lamps[k])
  .replace('{{hall}}', () => hall())
  .replace(/\{\{form:(\w+)\}\}/g, (_, k) => form(k));
html = html.replace(/>\s+</g, '><').replace(/\n+/g, '\n');

const out = (name, data) => {
  const p = path.join(dist, name);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, data);
  if (/\.(html|svg|txt|json|xml)$/.test(name)) {
    fs.writeFileSync(p + '.br', zlib.brotliCompressSync(Buffer.from(data), { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } }));
    fs.writeFileSync(p + '.gz', zlib.gzipSync(Buffer.from(data), { level: 9 }));
  }
};
out('index.html', html);
out('robots.txt', 'User-agent: *\nAllow: /\n');
for (const f of fs.readdirSync(path.join(root, 'assets/fonts'))) {
  if (f.endsWith('.woff2')) fs.copyFileSync(path.join(root, 'assets/fonts', f), path.join(dist, 'fonts', f));
}
const sz = fs.statSync(path.join(dist, 'index.html')).size;
const br = fs.statSync(path.join(dist, 'index.html.br')).size;
console.log(`built dist/: index.html ${(sz / 1024).toFixed(1)} KB (${(br / 1024).toFixed(1)} KB brotli)`);
