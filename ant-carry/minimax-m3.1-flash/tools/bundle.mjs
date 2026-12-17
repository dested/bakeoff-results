// Bundles the ES modules into one self-contained HTML file.
// The sources use a deliberately plain module style (named exports only, no
// default exports, no circular imports) so a small concatenating bundler is
// enough and we do not need a third-party toolchain.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');

const ORDER = [
  'src/sim/config.js',
  'src/sim/rng.js',
  'src/sim/shapes.js',
  'src/sim/body.js',
  'src/sim/ants.js',
  'src/sim/world.js',
  'src/web/render.js',
  'src/web/audio.js',
  'src/web/app.js',
];

function strip(src) {
  let out = src.replace(/^[ \t]*import[\s\S]*?from\s*['"][^'"]+['"];?[ \t]*$/gm, '');
  out = out.replace(/^[ \t]*import\s+['"][^'"]+['"];?[ \t]*$/gm, '');
  out = out.replace(/^[ \t]*export\s*\{[^}]*\}\s*;?[ \t]*$/gm, '');
  out = out.replace(/^[ \t]*export\s+(?=(const|let|var|function|class|async))/gm, '');
  return out;
}

const chunks = ORDER.map((rel) => {
  const src = readFileSync(join(root, rel), 'utf8');
  return `// ---- ${rel} ${'-'.repeat(Math.max(0, 60 - rel.length))}\n${strip(src)}`;
});

const bundle = `(function () {\n'use strict';\n${chunks.join('\n')}\n})();\n`;

const html = readFileSync(join(root, 'src/web/index.html'), 'utf8');
const single = html.replace(
  /<script type="module" src="\.\/app\.js"><\/script>/,
  `<script>\n${bundle}</script>`,
);
if (single === html) {
  console.error('build: could not find the script tag in index.html');
  process.exit(1);
}

mkdirSync(join(root, 'dist'), { recursive: true });
writeFileSync(join(root, 'dist/ants.html'), single);
console.log(`build: dist/ants.html (${(single.length / 1024).toFixed(0)} kB, self contained)`);
