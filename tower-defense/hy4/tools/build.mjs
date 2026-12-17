import { readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { play, Game } from '../src/engine.js';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const dist = join(root, 'dist');
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

const read = (p) => readFileSync(join(root, p), 'utf8');
const banner = '/* Hothouse: Night Bloom — deterministic tower defense. Built from src/. */\n';
const engine = read('src/engine.js').replace(/^export /gm, '');
const parts = [engine, read('src/audio.js'), read('src/render.js'), read('src/game.js')];
writeFileSync(join(dist, 'game.js'), banner + '(function(){\n"use strict";\n' + parts.join('\n\n') + '\n})();\n');

const win = JSON.parse(read('win.json'));
const lazy = JSON.parse(read('lazy.json'));
const t0 = Date.now();
const result = play(1, win);
const total = Game.last.t;
const speed = Math.round((total / 54) * 100) / 100;
writeFileSync(join(dist, 'film.js'),
  'window.__FILM_ORDERS = ' + JSON.stringify(win) + ';\n' +
  'window.__FILM_SPEED = ' + speed + ';\n');
console.log('film: seed 1 win script ->', JSON.stringify(result), 'game seconds', total.toFixed(1), 'film speed', speed + 'x', '(computed in ' + (Date.now() - t0) + 'ms)');

for (const [from, to] of [
  ['index.html', 'index.html'], ['src/style.css', 'style.css'],
  ['win.json', 'win.json'], ['lazy.json', 'lazy.json'],
]) copyFileSync(join(root, from), join(dist, to));
if (existsSync(join(root, 'README.md'))) copyFileSync(join(root, 'README.md'), join(dist, 'README.md'));
console.log('build ok ->', dist);
