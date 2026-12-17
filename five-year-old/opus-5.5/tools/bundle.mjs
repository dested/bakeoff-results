import { build } from 'esbuild'; import { copyFileSync, mkdirSync } from 'node:fs';
mkdirSync('dist', { recursive: true });
await build({ entryPoints: { game: 'src/main.js' }, bundle: true, splitting: false, format: 'esm', outdir: 'dist', minify: !process.argv.includes('--dev'), sourcemap: process.argv.includes('--dev') ? 'inline' : false, target: ['safari15', 'chrome100'], logLevel: 'warning' });
copyFileSync('src/index.html', 'dist/index.html');
