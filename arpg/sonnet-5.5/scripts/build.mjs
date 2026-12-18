// Bundles the browser client into dist/.
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const finalDist = path.join(root, 'dist');
const dist = path.join(root, 'dist.tmp');
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });
const dev = process.argv.includes('--dev');
await build({
  entryPoints: [path.join(root, 'client/main.js')], outfile: path.join(dist, 'game.js'), bundle: true, format: 'iife', target: 'chrome110',
  minify: !dev, sourcemap: false, legalComments: 'none', logLevel: 'info', nodePaths: [path.join(root, 'node_modules')],
});
for (const f of ['index.html', 'style.css']) fs.copyFileSync(path.join(root, 'client', f), path.join(dist, f));
fs.rmSync(finalDist, { recursive: true, force: true });
fs.renameSync(dist, finalDist);
console.log('client built ->', finalDist);
