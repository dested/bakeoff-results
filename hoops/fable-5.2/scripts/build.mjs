#!/usr/bin/env node
// Bundles src/ into dist/. three.js is vendored in vendor/three so no network is strictly required.
// Order of attempts: esbuild (node_modules) -> bun build -> plain copy (native ES modules + import map).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const proj = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(proj, 'dist');
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });

const alias = {
  three: path.join(proj, 'vendor/three/three.module.js'),
};
const entry = path.join(proj, 'src/main.js');
let bundled = false;

function htmlFor(scriptTag) {
  const src = fs.readFileSync(path.join(proj, 'index.html'), 'utf8');
  return src.replace(/<!--DEV-->[\s\S]*?<!--\/DEV-->/, scriptTag);
}

try {
  const esbuild = await import('esbuild');
  await esbuild.build({
    entryPoints: [entry], bundle: true, format: 'esm', outfile: path.join(dist, 'game.js'),
    minify: true, target: 'chrome110', legalComments: 'none', logLevel: 'warning',
    plugins: [{
      name: 'three-vendor',
      setup(b) {
        b.onResolve({ filter: /^three$/ }, () => ({ path: alias.three }));
        b.onResolve({ filter: /^three\/addons\// }, (a) => ({ path: path.join(proj, 'vendor/three/addons', a.path.slice('three/addons/'.length)) }));
      },
    }],
  });
  bundled = true;
  console.log('bundled with esbuild');
} catch (e) {
  console.warn('esbuild unavailable or failed:', String(e.message || e).split('\n')[0]);
}

if (!bundled) {
  try {
    // bun cannot alias bare specifiers from the CLI, so stage a tiny node_modules shim.
    const shim = path.join(proj, '.buildtmp');
    fs.rmSync(shim, { recursive: true, force: true });
    fs.mkdirSync(path.join(shim, 'node_modules/three'), { recursive: true });
    fs.cpSync(path.join(proj, 'vendor/three'), path.join(shim, 'node_modules/three'), { recursive: true });
    fs.writeFileSync(path.join(shim, 'node_modules/three/package.json'), JSON.stringify({ name: 'three', type: 'module', exports: { '.': './three.module.js', './addons/*': './addons/*' } }));
    fs.cpSync(path.join(proj, 'src'), path.join(shim, 'src'), { recursive: true });
    execFileSync('bun', ['build', path.join(shim, 'src/main.js'), '--outfile', path.join(dist, 'game.js'), '--minify', '--target', 'browser'], { stdio: 'inherit' });
    fs.rmSync(shim, { recursive: true, force: true });
    bundled = true;
    console.log('bundled with bun');
  } catch (e) {
    console.warn('bun build unavailable or failed:', String(e.message || e).split('\n')[0]);
  }
}

if (bundled) {
  fs.writeFileSync(path.join(dist, 'index.html'), htmlFor('<script type="module" src="./game.js"></script>'));
} else {
  // Fallback: ship unbundled native modules (Chrome resolves them through the import map in index.html).
  fs.cpSync(path.join(proj, 'src'), path.join(dist, 'src'), { recursive: true });
  fs.cpSync(path.join(proj, 'vendor'), path.join(dist, 'vendor'), { recursive: true });
  fs.copyFileSync(path.join(proj, 'index.html'), path.join(dist, 'index.html'));
  console.log('copied unbundled modules');
}
const size = fs.readdirSync(dist).map((f) => `${f} ${(fs.statSync(path.join(dist, f)).size / 1024).toFixed(0)}kB`).join(', ');
console.log('dist ready:', size);
