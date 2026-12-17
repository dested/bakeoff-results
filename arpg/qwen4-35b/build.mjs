// Build script: bundles server, client and bots with esbuild. No network needed beyond npm install.
import { build } from 'esbuild';
import { mkdirSync, copyFileSync, existsSync } from 'node:fs';

const common = {
  bundle: true,
  platform: 'neutral',
  format: 'esm',
  target: 'es2022',
  logLevel: 'info',
};

mkdirSync('dist', { recursive: true });

await build({
  ...common,
  platform: 'node',
  format: 'esm',
  entryPoints: ['src/server/index.ts'],
  outfile: 'dist/server.js',
  external: ['ws'],
  banner: { js: '#!/usr/bin/env node' },
});

await build({
  ...common,
  platform: 'node',
  format: 'esm',
  entryPoints: ['src/bots/index.ts'],
  outfile: 'dist/bots.js',
  external: ['ws'],
  banner: { js: '#!/usr/bin/env node' },
});

await build({
  ...common,
  platform: 'browser',
  format: 'esm',
  entryPoints: ['src/client/index.ts'],
  outfile: 'dist/client.js',
  minify: true,
  define: { 'process.env.NODE_ENV': '"production"' },
});

if (existsSync('src/client/index.html')) copyFileSync('src/client/index.html', 'dist/index.html');
console.log('build ok');