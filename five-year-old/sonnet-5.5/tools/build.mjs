// Copy src/ to dist/, then check that every script parses and every import resolves.
import { cpSync, rmSync, readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('..', import.meta.url));
const src = join(here, 'src'), dist = join(here, 'dist');
rmSync(dist, { recursive: true, force: true });
cpSync(src, dist, { recursive: true });

const walk = (d) => readdirSync(d).flatMap((n) => {
  const p = join(d, n);
  return statSync(p).isDirectory() ? walk(p) : [p];
});
let count = 0;
for (const file of walk(dist)) {
  if (!file.endsWith('.js')) continue;
  const code = readFileSync(file, 'utf8');
  execFileSync(process.execPath, ['--input-type=module', '--check'], { input: code, stdio: ['pipe', 'inherit', 'inherit'] });
  for (const m of code.matchAll(/^\s*(?:import|export)[^'"]*?from\s+['"](\.[^'"]+)['"]/gm)) {
    const target = resolve(dirname(file), m[1]);
    if (!existsSync(target)) throw new Error(`${file} imports ${m[1]} which does not exist`);
  }
  count++;
}
console.log(`built ${count} modules into dist/`);
