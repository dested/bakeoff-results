const esbuild = require('esbuild');
const fs = require('fs');
const path = require('path');

const DIST = path.join(__dirname, 'dist');
fs.mkdirSync(DIST, { recursive: true });

// Copy static HTML into dist.
fs.copyFileSync(path.join(__dirname, 'src', 'index.html'), path.join(DIST, 'index.html'));

esbuild.buildSync({
  entryPoints: [path.join(__dirname, 'src', 'main.tsx')],
  bundle: true,
  minify: true,
  outdir: DIST,
  jsx: 'automatic',
  jsxImportSource: 'react',
  define: {
    'process.env.NODE_ENV': '"production"',
  },
  loader: { '.wasm': 'file' },
  logLevel: 'info',
});

console.log('esbuild done');
