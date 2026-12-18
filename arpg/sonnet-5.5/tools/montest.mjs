import { World } from '../server/world.mjs';
import { Player, newCharacter } from '../server/players.mjs';
import { MONSTERS } from '../shared/game/monsters.js';
import * as Mon from '../server/monsters.mjs';
const store = { world: { hall: [], boss: { kills: 0 } }, mark() {}, saveNow() {}, addHall() {}, flush() {} };
let errors = 0; const origErr = console.error; console.error = (...a) => { errors++; origErr(...a); };
const w = new World(store, { name: 'test', persist: false, noPacks: true });
for (const m of [...w.monsters.values()]) w.monsters.delete(m.id);
const evlog = []; const _emit = w.emit.bind(w); w.emit = (...a) => { evlog.push(a); _emit(...a); };
const fake = { readyState: 1, bufferedAmount: 0, send() {}, close() {} };
const ch = newCharacter('MonTester', 'warden', 'x'); ch.level = 20;
const p = new Player(fake, ch, 'k', w); w.addPlayer(p); p.enter(160, 430); p.godMode = true;
for (const kind of Object.keys(MONSTERS)) {
  if (kind === 'orvane') continue;
  const used = new Set(); let hits = 0;
  const m = new Mon.Monster(w, kind, 166, 426, kind === 'unlit_sentry' || kind === 'shade' ? 20 : 8);
  const ally = kind === 'dusk_moth' || kind === 'lampless_priest' ? new Mon.Monster(w, 'jackal', 168, 428, 8) : null;
  if (ally) { ally.hp = 5; w.monsters.set(ally.id, ally); }
  w.monsters.set(m.id, m); m.pack = null;
  p.x = 160; p.y = 430; let ticks = 0;
  for (let t = 0; t < 700; t++) {
    w.step();
    for (const e of evlog) { if (e[0] === 'ma' && e[3] === m.id) used.add(e[4] + (e[5] ? ':' + e[5] : '')); if (e[0] === 'ph') hits++; } evlog.length = 0;
    // keep the player near (simple kiting)
    if (t % 100 === 0) { p.x = 160 + (Math.random() - 0.5) * 6; p.y = 430 + (Math.random() - 0.5) * 4; }
    ticks++;
  }
  console.log(kind.padEnd(16), 'abilities used:', [...used].join(' ') || '(none)', '| player hits:', hits, '| alive', !m.dead);
  for (const x of [...w.monsters.values()]) w.monsters.delete(x.id);
  w.projs = []; w.zones = [];
}
console.log('errors', errors);
process.exit(0);
