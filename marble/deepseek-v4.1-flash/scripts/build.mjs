import { build } from 'esbuild';
import { cp, mkdir, rm, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const nm = path.join(root, 'node_modules');

await rm(dist, { recursive: true, force: true });
await mkdir(path.join(dist, 'fonts'), { recursive: true });

await build({
  entryPoints: [path.join(root, 'src/main.js')],
  bundle: true,
  format: 'iife',
  target: ['es2020'],
  minify: true,
  legalComments: 'none',
  sourcemap: false,
  outfile: path.join(dist, 'bundle.js'),
  logLevel: 'info',
});

await cp(path.join(root, 'index.html'), path.join(dist, 'index.html'));
await cp(path.join(root, 'style.css'), path.join(dist, 'style.css'));

const fonts = [
  ['@fontsource-variable/fraunces/files/fraunces-latin-wght-normal.woff2', 'fraunces-latin-wght-normal.woff2'],
  ['@fontsource-variable/fraunces/files/fraunces-latin-wght-italic.woff2', 'fraunces-latin-wght-italic.woff2'],
  ['@fontsource-variable/outfit/files/outfit-latin-wght-normal.woff2', 'outfit-latin-wght-normal.woff2'],
];
for (const [src, name] of fonts) {
  const from = path.join(nm, src);
  if (!existsSync(from)) throw new Error(`Missing font file: ${from}`);
  await cp(from, path.join(dist, 'fonts', name));
}

const bundle = await stat(path.join(dist, 'bundle.js'));
console.log(`Built dist/bundle.js (${(bundle.size / 1024).toFixed(0)} KB) + static assets.`);
