// Production bundle: src/main.js -> dist/app.js (+ index.html). Uses esbuild from node_modules.
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const oi = process.argv.indexOf('--out');
const out = oi >= 0 ? path.resolve(process.argv[oi + 1]) : path.join(ROOT, 'dist');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
const dev = process.argv.includes('--dev');
await build({
  entryPoints: [path.join(ROOT, 'src/main.js')], bundle: true, format: 'esm', outfile: path.join(out, 'app.js'),
  target: 'es2022', minify: !dev, sourcemap: dev ? 'inline' : false, legalComments: 'none', logLevel: 'info',
  nodePaths: [path.join(ROOT, 'node_modules')], drop: dev ? [] : ['debugger'],
});
fs.copyFileSync(path.join(ROOT, 'src/index.html'), path.join(out, 'index.html'));
console.log('built', out);
