import { build } from 'esbuild';
await build({
  entryPoints: ['client/main.js'],
  bundle: true, format: 'esm', outfile: 'dist/app.js', minify: true, sourcemap: false, target: ['chrome110'],
  logLevel: 'warning', legalComments: 'none',
});
