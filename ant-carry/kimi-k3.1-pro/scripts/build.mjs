import { copyFile, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const rootDir = fileURLToPath(new URL('../', import.meta.url));
const distDir = path.join(rootDir, 'dist');

await rm(distDir, { recursive: true, force: true });
await mkdir(distDir, { recursive: true });

await build({
  entryPoints: [path.join(rootDir, 'src/main.js')],
  outfile: path.join(distDir, 'app.js'),
  bundle: true,
  minify: true,
  platform: 'browser',
  format: 'iife',
  logLevel: 'info',
});

await Promise.all([
  copyFile(path.join(rootDir, 'src/style.css'), path.join(distDir, 'style.css')),
  copyFile(path.join(rootDir, 'index.html'), path.join(distDir, 'index.html')),
]);
