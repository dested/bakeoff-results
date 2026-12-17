// Bundles src/main.ts into dist/. Everything (three.js, fonts) ends up local.
import { build } from 'esbuild';
import { rmSync, mkdirSync, cpSync, existsSync } from 'node:fs';
const out = process.env.OUT || 'dist';
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
await build({
  entryPoints: { app: process.env.ENTRY || 'src/main.ts' },
  bundle: true, format: 'esm', target: 'es2022', minify: !process.env.DEV,
  outdir: out, loader: { '.woff2': 'file', '.woff': 'file', '.glsl': 'text' },
  assetNames: 'assets/[name]-[hash]', legalComments: 'none', logLevel: 'info',
});
if (existsSync('public')) cpSync('public', out, { recursive: true });
