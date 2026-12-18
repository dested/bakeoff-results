import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(root, 'dist');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'porchlight-build-'));

function log(message) {
  process.stdout.write(`[porchlight] ${message}\n`);
}

try {
  log('Installing build dependencies in a temporary directory');
  for (const file of ['package.json', 'package-lock.json']) {
    fs.copyFileSync(path.join(root, file), path.join(temp, file));
  }
  execFileSync('npm', ['ci', '--no-audit', '--no-fund', '--loglevel=error'], {
    cwd: temp,
    stdio: 'inherit',
    env: { ...process.env, npm_config_update_notifier: 'false' },
  });

  const { createRequire } = await import('node:module');
  const requireFromTemp = createRequire(path.join(temp, 'package.json'));
  const esbuild = requireFromTemp('esbuild');

  fs.rmSync(dist, { recursive: true, force: true });
  fs.mkdirSync(path.join(dist, 'assets'), { recursive: true });
  fs.mkdirSync(path.join(dist, 'fonts'), { recursive: true });

  log('Bundling scripts and styles');
  await esbuild.build({
    entryPoints: [path.join(root, 'src', 'main.js')],
    bundle: true,
    minify: true,
    format: 'esm',
    target: ['es2020'],
    legalComments: 'none',
    nodePaths: [path.join(temp, 'node_modules')],
    splitting: true,
    outdir: path.join(dist, 'assets'),
    entryNames: '[name]',
    chunkNames: 'chunks/[name]-[hash]',
  });
  await esbuild.build({
    entryPoints: [path.join(root, 'src', 'styles.css')],
    bundle: true,
    minify: true,
    target: ['es2020'],
    external: ['/fonts/*', '/assets/*', '/favicon.svg'],
    outfile: path.join(dist, 'assets', 'styles.css'),
  });

  log('Copying fonts and static assets');
  const fonts = [
    ['@fontsource-variable/fraunces/files/fraunces-latin-full-normal.woff2', 'fraunces-normal.woff2'],
    ['@fontsource-variable/fraunces/files/fraunces-latin-full-italic.woff2', 'fraunces-italic.woff2'],
    ['@fontsource-variable/instrument-sans/files/instrument-sans-latin-wght-normal.woff2', 'instrument-sans.woff2'],
  ];
  for (const [source, name] of fonts) {
    fs.copyFileSync(path.join(temp, 'node_modules', source), path.join(dist, 'fonts', name));
  }

  for (const entry of fs.readdirSync(path.join(root, 'public'))) {
    const from = path.join(root, 'public', entry);
    const to = path.join(dist, entry);
    if (fs.statSync(from).isDirectory()) {
      fs.cpSync(from, to, { recursive: true });
    } else {
      fs.copyFileSync(from, to);
    }
  }

  fs.copyFileSync(path.join(root, 'src', 'index.html'), path.join(dist, 'index.html'));

  const sizes = [];
  const walk = (dir) => {
    for (const name of fs.readdirSync(dir)) {
      const full = path.join(dir, name);
      if (fs.statSync(full).isDirectory()) walk(full);
      else sizes.push([path.relative(dist, full), fs.statSync(full).size]);
    }
  };
  walk(dist);
  const total = sizes.reduce((sum, [, size]) => sum + size, 0);
  log(`Built ${sizes.length} files, ${(total / 1024).toFixed(0)} KB total`);
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
