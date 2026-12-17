// Builds the server and the pages into dist/, and reads seed/ into data/.
import { build } from 'esbuild';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const t0 = Date.now();
rmSync('dist', { recursive: true, force: true });
mkdirSync('dist/public/a', { recursive: true });

const node = { bundle: true, platform: 'node', format: 'esm', target: 'node22', external: ['node:*'], logLevel: 'warning' };
await build({ ...node, entryPoints: ['server/main.ts'], outfile: 'dist/server.mjs' });
await build({ ...node, entryPoints: ['server/seed.ts'], outfile: 'dist/seed.mjs' });

if (existsSync('web/main.tsx')) {
  const out = await build({
    entryPoints: { app: 'web/main.tsx' }, bundle: true, splitting: true, format: 'esm', target: 'chrome120', minify: true, sourcemap: false,
    jsx: 'automatic', jsxImportSource: 'preact', outdir: 'dist/public/a', publicPath: '/a', entryNames: '[name]-[hash]', chunkNames: '[name]-[hash]', assetNames: '[name]-[hash]',
    loader: { '.woff2': 'file', '.svg': 'file' }, metafile: true, logLevel: 'warning', define: { 'process.env.NODE_ENV': '"production"' },
  });
  const files = Object.keys(out.metafile.outputs).map(f => f.replace('dist/public', ''));
  const js = files.find(f => /\/app-[^/]+\.js$/.test(f)), css = files.find(f => /\/app-[^/]+\.css$/.test(f));
  const fonts = files.filter(f => /latin-w[a-z]+-normal-[^/]+\.woff2$/.test(f) && !/ext|viet|cyr/.test(f));
  writeFileSync('dist/public/index.html', readFileSync('web/index.html', 'utf8')
    .replace('<!--head-->', [...fonts.map(f => `<link rel="preload" href="${f}" as="font" type="font/woff2" crossorigin>`), `<link rel="stylesheet" href="${css}">`].join('\n'))
    .replace('<!--app-->', `<script type="module" src="${js}"></script>`));
  if (existsSync('web/static')) cpSync('web/static', 'dist/public', { recursive: true });
}
if (process.argv.includes('--no-seed')) { console.log(`Built in ${Date.now() - t0} ms`); process.exit(0); }
const r = spawnSync(process.execPath, ['dist/seed.mjs'], { stdio: 'inherit' });
if (r.status !== 0) process.exit(r.status ?? 1);
console.log(`Built in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
