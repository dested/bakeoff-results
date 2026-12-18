// Fallback build (used by ./build only if installing/bundling fails, e.g. no package registry): no bundler, no node_modules.
// Copies the sources and a vendored copy of three.js into dist/ and loads them as native ES modules through an import map.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(ROOT, 'dist');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
const skip = new Set(['dev']);
function copy(src, dst, filter) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    if (filter && !filter(src, e)) continue;
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) copy(s, d, filter); else fs.copyFileSync(s, d);
  }
}
copy(path.join(ROOT, 'src'), path.join(out, 'src'), (dir, e) => !(e.isDirectory() && skip.has(e.name) && dir.endsWith(path.join('src'))) && e.name !== 'index.html' && !e.name.endsWith('.md'));
copy(path.join(ROOT, 'vendor'), path.join(out, 'vendor'));
let html = fs.readFileSync(path.join(ROOT, 'src/index.html'), 'utf8');
html = html.replace('<script type="module" src="app.js"></script>',
  '<script type="importmap">{"imports":{"three":"./vendor/three/build/three.module.js","three/examples/jsm/":"./vendor/three/examples/jsm/"}}</script>\n<script type="module" src="./src/main.js"></script>');
fs.writeFileSync(path.join(out, 'index.html'), html);
console.log('built (no-bundle fallback)', out);
