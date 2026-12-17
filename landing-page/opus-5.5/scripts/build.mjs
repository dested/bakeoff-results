// Builds dist/ from src/: inlines CSS + JS into the page, copies fonts, precompresses.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { lamp, defs, favicon, BUTTON_X, BUTTON_Y, VIEW } from './lamp.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.join(here, '..', 'src');
const dist = path.join(here, '..', 'dist');
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(path.join(dist, 'fonts'), { recursive: true });

const minCss = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*([{}:;,>])\s*/g, '$1').replace(/;}/g, '}').trim();
const css = minCss(fs.readFileSync(path.join(src, 'styles.css'), 'utf8'));
const js = fs.readFileSync(path.join(src, 'app.js'), 'utf8');
let html = fs.readFileSync(path.join(src, 'index.html'), 'utf8');
html = html.replace('<link rel="stylesheet" href="styles.css">', () => `<style>${css}</style>`);
html = html.replace('<script src="app.js" defer></script>', () => `<script>${js}</script>`);
const NAMES = ['Mom', 'Dad', 'Ada', 'Leo', 'Kai', 'Bea'];
const pos = i => `left:${(BUTTON_X[i] / VIEW.w * 100).toFixed(3)}%;top:${(BUTTON_Y / VIEW.h * 100).toFixed(3)}%`;
html = html.replace('<!--DEFS-->', () => defs());
html = html.replace(/<!--LAMP (.*?)-->/g, (_, json) => lamp(JSON.parse(json)));
html = html.replace(/<!--SWITCHES (\w+)-->/g, (_, who) => NAMES.map((n, i) =>
  `<button type="button" class="sw" data-i="${i}" aria-pressed="false" style="${pos(i)}"><span class="sr">${n}${who === 'hero' ? '' : ' (home lamp)'}</span></button>`).join(''));
html = html.replace('<!--NAMES-->', () => NAMES.map((n, i) => `<span style="left:${(BUTTON_X[i] / VIEW.w * 100).toFixed(3)}%">${n}</span>`).join(''));
fs.writeFileSync(path.join(dist, 'favicon.svg'), favicon());
html = html.replace(/<!--(?!\[)[\s\S]*?-->/g, '').replace(/\n\s+/g, '\n');
fs.writeFileSync(path.join(dist, 'index.html'), html);

for (const f of fs.readdirSync(path.join(src, 'fonts'))) fs.copyFileSync(path.join(src, 'fonts', f), path.join(dist, 'fonts', f));
for (const f of ['favicon.svg', 'robots.txt']) if (fs.existsSync(path.join(src, f))) fs.copyFileSync(path.join(src, f), path.join(dist, f));

const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
for (const f of walk(dist)) {
  if (!/\.(html|css|js|svg|txt)$/.test(f)) continue;
  const buf = fs.readFileSync(f);
  fs.writeFileSync(f + '.gz', zlib.gzipSync(buf, { level: 9 }));
  fs.writeFileSync(f + '.br', zlib.brotliCompressSync(buf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } }));
}
const size = fs.statSync(path.join(dist, 'index.html.br')).size;
console.log(`built dist/ — index.html ${fs.statSync(path.join(dist, 'index.html')).size} bytes, ${size} brotli`);
