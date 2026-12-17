// Builds the pages into dist/: one script, one stylesheet, two fonts. Nothing is fetched at run time.
import { copyFileSync, mkdirSync, rmSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const root = join(import.meta.dir, '..')
const dist = join(root, 'dist')
rmSync(dist, { recursive: true, force: true })
mkdirSync(join(dist, 'assets'), { recursive: true })
const out = await Bun.build({ entrypoints: [join(root, 'web', 'main.tsx')], outdir: join(dist, 'assets'), naming: 'app.[ext]', minify: true, target: 'browser', sourcemap: 'none' })
if (!out.success) {
  for (const l of out.logs) console.error(l)
  process.exit(1)
}
const fonts = join(root, 'node_modules', '@fontsource-variable')
copyFileSync(join(fonts, 'inter', 'files', 'inter-latin-wght-normal.woff2'), join(dist, 'assets', 'inter.woff2'))
copyFileSync(join(fonts, 'fraunces', 'files', 'fraunces-latin-full-normal.woff2'), join(dist, 'assets', 'fraunces.woff2'))
copyFileSync(join(root, 'web', 'style.css'), join(dist, 'assets', 'style.css'))
const v = Date.now().toString(36)
writeFileSync(join(dist, 'index.html'), readFileSync(join(root, 'web', 'index.html'), 'utf8').replaceAll('%v%', v))
console.log('built dist/')
