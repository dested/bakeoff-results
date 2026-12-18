import { mkdir, copyFile, readFile, rm } from 'node:fs/promises';

const files = ['index.html', 'main.js', 'audio.js', 'scene.glsl'];
await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
for (const file of files) {
  const source = await readFile(file, 'utf8');
  if (!source.trim()) throw new Error(`${file} is empty`);
  await copyFile(file, `dist/${file}`);
}
const shader = await readFile('scene.glsl', 'utf8');
if (!shader.includes('#version 300 es') || !shader.includes('void main()')) {
  throw new Error('scene.glsl is not a WebGL2 fragment shader');
}
console.log(`Built ${files.length} files into dist/ (no external runtime dependencies).`);
