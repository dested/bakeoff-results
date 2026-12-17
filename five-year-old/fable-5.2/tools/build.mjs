import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import { bake } from './bake.mjs';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
fs.mkdirSync(dist, { recursive: true }); // --nobake keeps the models from last time, --dev skips minifying
if (!process.argv.includes('--nobake')) await bake(path.join(dist, 'models.bin'), path.join(dist, 'models-lo.bin'));
await esbuild.build({ entryPoints: [path.join(root, 'src/main.js')], bundle: true, format: 'esm', target: ['safari15', 'chrome100'], minify: !process.argv.includes('--dev'), outdir: dist, logLevel: 'warning' });
fs.cpSync(path.join(root, 'public'), dist, { recursive: true });
console.log('built', dist);
