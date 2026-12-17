import { build } from 'esbuild';
import { mkdir, copyFile, readdir, rm, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
const out = await build({
  entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'esm', target: ['es2021', 'safari15'],
  outdir: 'dist', entryNames: 'ting', legalComments: 'none', metafile: true, loader: { '.glsl': 'text' },
});
const js = await readFile('dist/ting.js');
const tag = createHash('sha1').update(js).digest('hex').slice(0, 8);
const html = (await readFile('src/index.html', 'utf8')).replaceAll('%TAG%', tag);
await writeFile('dist/index.html', html);
for (const f of await readdir('src/static').catch(() => [])) await copyFile(`src/static/${f}`, `dist/${f}`);
console.log(`built dist/  ting.js ${(js.length / 1024).toFixed(0)} kB`);
