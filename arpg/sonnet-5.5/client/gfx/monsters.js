// Candlewick monster models (procedural). See docs/ART_CONTRACT.md
import { Monster } from './mon/core.js';
import { gloam1 } from './mon/gloam.js';
import { gloam2 } from './mon/gloam2.js';
import { sunken } from './mon/sunken.js';
import { cinder } from './mon/cinder.js';
import { bossAndAdds } from './mon/boss.js';

const ALL = [...gloam1, ...gloam2, ...sunken, ...cinder, ...bossAndAdds];
const DEFS = {};
for (const d of ALL) DEFS[d.id] = d;

export const MONSTER_IDS = ALL.map((d) => d.id);
export const MONSTER_INFO = {};
for (const d of ALL) MONSTER_INFO[d.id] = { name: d.name, radius: d.radius, height: d.height, flying: !!d.flying, family: d.family };

export function createMonsterModel(kind, opts = {}) {
  let def = DEFS[kind];
  if (!def) { console.warn('[monsters] unknown kind', kind); def = DEFS.jackal; kind = def.id; }
  return new Monster(def, kind, opts);
}
