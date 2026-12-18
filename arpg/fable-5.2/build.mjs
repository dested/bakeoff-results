// Bundles everything into dist/: the browser client (game.js + index.html), the server (server.cjs) and the bots (bots.cjs).
// Usage: node build.mjs [--dev] [--entry file --html file --out dir]   (with --entry only that browser bundle is built)
import { build } from 'esbuild';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const root = path.dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const dev = process.argv.includes('--dev');
const out = path.resolve(arg('--out', path.join(root, 'dist')));
const custom = process.argv.includes('--entry');
const entry = path.resolve(arg('--entry', path.join(root, 'client/src/main.js')));
const html = path.resolve(arg('--html', path.join(root, 'client/index.html')));
fs.mkdirSync(out, { recursive: true });
await build({
  entryPoints: [entry], bundle: true, format: 'esm', outfile: path.join(out, 'game.js'),
  minify: !dev, sourcemap: dev ? 'inline' : false, target: ['chrome120'], logLevel: 'warning', legalComments: 'none',
});
fs.copyFileSync(html, path.join(out, 'index.html'));
if (!custom) {
  const node = { bundle: true, platform: 'node', format: 'cjs', target: ['node18'], logLevel: 'warning', legalComments: 'none', minify: false,
    define: { 'import.meta.url': '__filename_url' }, banner: { js: "const __filename_url = require('url').pathToFileURL(__filename).href;" } };
  await build({ ...node, entryPoints: [path.join(root, 'server/main.js')], outfile: path.join(out, 'server.cjs') });
  if (fs.existsSync(path.join(root, 'bots.mjs'))) await build({ ...node, entryPoints: [path.join(root, 'bots.mjs')], outfile: path.join(out, 'bots.cjs') });
}
console.log('built', out);
