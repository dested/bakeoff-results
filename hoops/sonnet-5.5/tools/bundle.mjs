// Dev bundler for test pages: node tools/bundle.mjs <entry.js> <outdir> [--title T] [--min]
// Produces <outdir>/app.js and <outdir>/index.html (a black full-window page with <canvas id="gl"> and <div id="ui">).
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [entry, outdir, ...rest] = process.argv.slice(2);
if (!entry || !outdir) { console.error('usage: bundle.mjs <entry> <outdir>'); process.exit(2); }
fs.mkdirSync(outdir, { recursive: true });
await build({
  entryPoints: [entry], bundle: true, format: 'esm', outfile: path.join(outdir, 'app.js'),
  nodePaths: [path.join(ROOT, 'node_modules')], sourcemap: 'inline', target: 'es2022', minify: rest.includes('--min'), logLevel: 'warning',
});
const title = rest.includes('--title') ? rest[rest.indexOf('--title') + 1] : 'dev';
fs.writeFileSync(path.join(outdir, 'index.html'), `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title>
<style>html,body{margin:0;height:100%;background:#000;overflow:hidden}canvas{display:block}#ui{position:fixed;inset:0;pointer-events:none}</style></head>
<body><canvas id="gl"></canvas><div id="ui"></div><script type="module" src="app.js"></script></body></html>`);
console.log('bundled', entry, '->', outdir);
