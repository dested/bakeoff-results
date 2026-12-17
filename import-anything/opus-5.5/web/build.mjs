// Puts the page together: one script, one stylesheet, the letters it is set in, and the file the film uses.
import { build } from 'esbuild'
import { cpSync, mkdirSync, rmSync, readFileSync, writeFileSync } from 'node:fs'
const out = 'dist'
rmSync(out, { recursive: true, force: true })
mkdirSync(`${out}/fonts`, { recursive: true })
const font = (pkg, file) => cpSync(`node_modules/@fontsource-variable/${pkg}/files/${file}`, `${out}/fonts/${file}`)
for (const s of ['latin', 'latin-ext']) {
  font('bricolage-grotesque', `bricolage-grotesque-${s}-standard-normal.woff2`)
  font('figtree', `figtree-${s}-wght-normal.woff2`)
  font('martian-mono', `martian-mono-${s}-standard-normal.woff2`)
}
await build({
  entryPoints: { app: 'web/app.tsx', style: 'web/style.css' },
  bundle: true, minify: true, sourcemap: false, outdir: out, format: 'esm', target: 'es2022',
  jsx: 'automatic', jsxImportSource: 'preact', external: ['/fonts/*'], logLevel: 'warning',
})
cpSync('web/index.html', `${out}/index.html`)
cpSync('web/icon.svg', `${out}/icon.svg`)
mkdirSync(`${out}/film`, { recursive: true })
writeFileSync(`${out}/film/Halfmoon Yoga - Sheet1.csv`, readFileSync('seed/Halfmoon Yoga - Sheet1.csv'))
console.log('Built into dist/')
