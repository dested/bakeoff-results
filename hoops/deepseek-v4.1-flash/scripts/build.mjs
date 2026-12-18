import { build } from 'esbuild';
import { cp, mkdir, rm, readFile, writeFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
await rm(dist, { recursive: true, force: true });
await mkdir(path.join(dist, 'fonts'), { recursive: true });

await build({
  entryPoints: [path.join(root, 'src/main.js')],
  bundle: true,
  format: 'esm',
  target: ['chrome110'],
  outfile: path.join(dist, 'app.js'),
  minify: true,
  sourcemap: false,
  legalComments: 'none',
  logLevel: 'info',
});

const fonts = [
  ['@fontsource/bungee/files/bungee-latin-400-normal.woff2', 'bungee-400.woff2'],
  ['@fontsource/rajdhani/files/rajdhani-latin-500-normal.woff2', 'rajdhani-500.woff2'],
  ['@fontsource/rajdhani/files/rajdhani-latin-600-normal.woff2', 'rajdhani-600.woff2'],
  ['@fontsource/rajdhani/files/rajdhani-latin-700-normal.woff2', 'rajdhani-700.woff2'],
];
for (const [src, name] of fonts) {
  await cp(path.join(root, 'node_modules', src), path.join(dist, 'fonts', name));
}

await cp(path.join(root, 'public/index.html'), path.join(dist, 'index.html'));
await cp(path.join(root, 'src/style.css'), path.join(dist, 'style.css'));

// Report sizes
for (const f of ['app.js', 'index.html']) {
  const s = await stat(path.join(dist, f));
  console.log(`built dist/${f} (${(s.size / 1024).toFixed(1)} KB)`);
}
