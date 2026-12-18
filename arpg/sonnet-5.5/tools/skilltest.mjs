import { World } from '../server/world.mjs';
import { Player, newCharacter } from '../server/players.mjs';
import { CLASSES, SKILLS } from '../shared/game/classes.js';
import * as Skills from '../server/skills.mjs';
import * as Mon from '../server/monsters.mjs';
import { genItem } from '../shared/game/items.js';
const store = { world: { hall: [], boss: { kills: 0 } }, mark() {}, saveNow() {}, addHall() {}, flush() {} };
let errors = 0; const origErr = console.error; console.error = (...a) => { errors++; origErr(...a); };
const w = new World(store, { name: 'test', persist: false, noPacks: true });
const fake = { readyState: 1, bufferedAmount: 0, send() {}, close() {} };
let tested = 0;
for (const cls of Object.keys(CLASSES)) for (let rank = 1; rank <= 5; rank += 2) for (const id of CLASSES[cls].skills) for (const mod of [null, ...SKILLS[id].mods.map((m) => m.id)]) {
  const ch = newCharacter('T' + cls + id + rank + (mod || 'n'), cls, 'x'); ch.level = 25; ch.ranks = { [id]: rank, [CLASSES[cls].skills[0]]: 3 }; ch.mods = { [id]: mod };
  const rng = () => Math.random();
  for (const slot of ['weapon', 'chest', 'head']) { const it = genItem(rng, 25, { rarity: 3, slot, cls }); ch.eq[slot === 'weapon' ? 'weapon' : slot] = it; }
  const p = new Player(fake, ch, 'k', w); w.addPlayer(p); p.enter(160, 440); p.res = 100; p.hp = p.S.maxHp;
  // monsters around
  for (let i = 0; i < 5; i++) { const m = new Mon.Monster(w, ['jackal', 'scarecrow', 'moss_troll'][i % 3], 160 + (i - 2) * 1.5, 436 - i * 0.5, 10); w.monsters.set(m.id, m); }
  p.ch.bar[0] = id;
  for (let k = 0; k < 4; k++) { p.cd = {}; p.castLock = 0; p.res = 100; Skills.cast(w, p, { s: id, x: 160 + k, y: 436, t: [...w.monsters.keys()][0] }); for (let s = 0; s < 30; s++) w.step(); }
  tested++;
  w.removePlayer(p);
  for (const m of [...w.monsters.values()]) w.monsters.delete(m.id);
  w.projs = []; w.zones = []; w.traps = [];
}
console.log('skill combos tested', tested, 'errors', errors);
process.exit(errors ? 1 : 0);
