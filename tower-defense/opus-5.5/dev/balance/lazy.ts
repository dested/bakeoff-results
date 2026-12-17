// Writes lazy.json: the cheapest tower on every spot, as soon as it can be paid for, nothing else.
import { writeFileSync } from 'fs'; import { TOWERS } from '../../src/sim/data'; import { play } from '../../src/sim/sim'; import { spotsBy } from './lib';
const cheap = [...TOWERS].sort((a, b) => a.cost - b.cost)[0]; const o = spotsBy(cheap.id, 0.6).map(s => ({ wave: 1, action: 'build' as const, tower: cheap.id, x: s.x, y: s.y })); console.log(cheap.id, play(1, o)); writeFileSync(new URL('../../lazy.json', import.meta.url), '[\n' + o.map(q => ' ' + JSON.stringify(q)).join(',\n') + '\n]\n');
