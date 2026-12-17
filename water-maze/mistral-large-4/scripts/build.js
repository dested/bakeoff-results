#!/usr/bin/env node
// Bundles src/ -> dist/ with esbuild (no runtime deps, everything local).
const path = require('path');
const fs = require('fs');
const esbuild = require('esbuild');

const root = path.join(__dirname, '..');
const dist = path.join(root, 'dist');
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });

esbuild.buildSync({
  entryPoints: [path.join(root, 'src', 'main.jsx')],
  bundle: true,
  outfile: path.join(dist, 'app.js'),
  minify: true,
  format: 'iife',
  target: 'es2020',
  define: { 'process.env.NODE_ENV': '"production"' },
  loader: { '.js': 'jsx', '.jsx': 'jsx' },
  logLevel: 'info',
});

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Maze//Flow</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="data:,">
<link rel="stylesheet" href="app.css">
</head>
<body>
<div id="root"></div>
<script src="app.js"></script>
</body>
</html>
`;
fs.writeFileSync(path.join(dist, 'index.html'), html);
console.log('build ok -> dist/ (app.js, app.css, index.html)');
