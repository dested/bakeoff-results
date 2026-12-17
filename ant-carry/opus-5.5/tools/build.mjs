// Bundles the page into dist/. Everything it needs at run time ends up there.
import { build } from 'esbuild';
import { cp, mkdir, rm } from 'node:fs/promises';

const root = new URL('..', import.meta.url).pathname;
await rm(root + 'dist', { recursive: true, force: true });
await mkdir(root + 'dist', { recursive: true });
await build({
  entryPoints: [root + 'src/main.ts'],
  outfile: root + 'dist/main.js',
  bundle: true,
  format: 'esm',
  target: 'chrome120',
  minify: true,
  sourcemap: true,
  logLevel: 'info',
});
await cp(root + 'src/index.html', root + 'dist/index.html');
await cp(root + 'src/style.css', root + 'dist/style.css');
await cp(root + 'node_modules/@fontsource-variable/instrument-sans/files/instrument-sans-latin-wght-normal.woff2', root + 'dist/instrument-sans.woff2');
