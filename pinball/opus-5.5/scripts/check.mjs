// npm run check tables/my-table.json : validate a table, play it, and list the shots.
import { build } from 'esbuild'; import { mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join, dirname } from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), out = join(mkdtempSync(join(tmpdir(), 'pinball-')), 'check.mjs');
await build({ entryPoints: [join(here, process.env.PINBALL_SCRIPT ?? 'check.ts')], bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'error' }); await import(pathToFileURL(out).href);
