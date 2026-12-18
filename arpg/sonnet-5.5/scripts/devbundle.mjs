// Dev helper: bundle any ES-module entry (that imports 'three') to a single browser script.
// usage: node scripts/devbundle.mjs <entry.js> <out.js>
import { build } from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [entry, out] = process.argv.slice(2);
if (!entry || !out) { console.error('usage: devbundle <entry> <out>'); process.exit(2); }
await build({
  entryPoints: [path.resolve(entry)], outfile: path.resolve(out), bundle: true, format: 'iife',
  sourcemap: false, target: 'chrome120', nodePaths: [path.join(root, 'node_modules')], logLevel: 'info',
});
