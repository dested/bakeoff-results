import { build } from 'esbuild'
import { rmSync, cpSync } from 'node:fs'
rmSync('dist', { recursive: true, force: true })
cpSync('public', 'dist', { recursive: true })
await build({
  external: ['/*.svg'],
  entryPoints: ['web/main.tsx'],
  outdir: 'dist',
  bundle: true,
  minify: true,
  target: 'chrome110',
  loader: { '.woff2': 'file' },
  assetNames: '[name]',
  define: { 'process.env.NODE_ENV': '"production"' },
})
