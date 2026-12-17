// Reads seed/ into data/morning.db and says what came in. ./build runs this; the portal starts from a copy of what it makes.
import { join, resolve } from 'node:path';
import { importSeed } from './import.ts';

const root = resolve(import.meta.dirname, '..');
const data = join(root, 'data');
const r = importSeed(join(root, 'seed'), join(data, 'morning.db'));
console.log('In from seed/: ' + Object.entries(r.counts).map(([k, v]) => `${v.toLocaleString('en-US')} ${k}`).join(', '));
console.log('Put right or marked: ' + Object.entries(r.issues).map(([k, v]) => `${k} ${v}`).join(', '));
