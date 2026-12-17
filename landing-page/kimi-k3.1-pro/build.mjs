import { cp, mkdir, readFile, rm, stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const output = resolve(root, 'dist');
const files = ['index.html', 'styles.css', 'app.js'];

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });

for (const file of files) {
  await cp(resolve(root, file), resolve(output, file));
}
await cp(resolve(root, 'assets'), resolve(output, 'assets'), { recursive: true });

const html = await readFile(resolve(output, 'index.html'), 'utf8');
for (const reference of ['/styles.css', '/app.js', '/assets/fonts/newsreader-latin-opsz-normal.woff2', '/assets/fonts/dm-sans-latin-opsz-normal.woff2']) {
  if (!html.includes(reference)) throw new Error(`Missing expected asset reference: ${reference}`);
  await stat(resolve(output, reference.slice(1)));
}

console.log(`Built Porchlight in ${output}`);
