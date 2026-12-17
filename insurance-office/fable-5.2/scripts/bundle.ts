// Turns web/ into dist/: one script, one stylesheet, the fonts next to them. Nothing is loaded from elsewhere.
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const out = join(root, 'dist');
rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'assets'), { recursive: true });

const name = (file: string, body: Buffer) => `${file.replace(/(\.\w+)$/, '')}-${createHash('sha256').update(body).digest('hex').slice(0, 10)}${file.match(/\.\w+$/)![0]}`;

let css = readFileSync(join(root, 'web', 'style.css'), 'utf8');
for (const [, rel] of css.matchAll(/url\(["']?pkg:([^"')]+)["']?\)/g)) {
  const src = join(root, 'node_modules', rel); const to = name(rel.split('/').at(-1)!, readFileSync(src));
  copyFileSync(src, join(out, 'assets', to));
  css = css.replaceAll(`pkg:${rel}`, `/assets/${to}`);
}
// The film's pointer can't make the browser hover, so every :hover also answers to a class.
css = css.replaceAll(/:hover/g, ':is(:hover,.is-hover)');
const watchMode = process.argv.includes('--dev');
const js = await build({
  entryPoints: [join(root, 'web', 'main.tsx')], bundle: true, minify: !watchMode, format: 'esm', target: 'chrome120', write: false, sourcemap: watchMode ? 'inline' : false,
  jsx: 'automatic', define: { 'process.env.NODE_ENV': watchMode ? '"development"' : '"production"' }, legalComments: 'none', logLevel: 'warning',
});
const min = await build({ stdin: { contents: css, loader: 'css' }, minify: !watchMode, write: false, logLevel: 'warning' });
const jsBody = Buffer.from(js.outputFiles[0].contents); const cssBody = Buffer.from(min.outputFiles[0].contents);
const jsName = name('portal.js', jsBody); const cssName = name('portal.css', cssBody);
writeFileSync(join(out, 'assets', jsName), jsBody);
writeFileSync(join(out, 'assets', cssName), cssBody);
for (const f of ['icon.svg', 'morning.webm', 'theme.js']) copyFileSync(join(root, 'web', f), join(out, f));
const preload = [...css.matchAll(/\/assets\/(source-(?:sans-3-latin-wght-normal|serif-4-latin-wght-normal)[^"')]*)/g)].map((m) => m[1]).filter((v, i, a) => a.indexOf(v) === i);
writeFileSync(join(out, 'index.html'), readFileSync(join(root, 'web', 'index.html'), 'utf8')
  .replace('<!--assets-->', [...preload.map((f) => `<link rel="preload" href="/assets/${f}" as="font" type="font/woff2" crossorigin>`), `<link rel="stylesheet" href="/assets/${cssName}">`, `<script type="module" src="/assets/${jsName}"></script>`].join('\n  ')));
console.log(`Pages: ${(jsBody.length / 1024).toFixed(0)} KB script, ${(cssBody.length / 1024).toFixed(0)} KB style`);
