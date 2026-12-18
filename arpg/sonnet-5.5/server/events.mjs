// World events: periodically a named "Hollow Hunt" champion appears somewhere in the wilds. It is tough, drops excellent loot,
// and is announced to everyone (minimap star + chat), so the whole server has a reason to meet in the field.
import { ZONE, ZONE_NAMES } from '../shared/consts.js';
import { ELITE_AFFIXES, CHAMP_FIRST } from '../shared/game/monsters.js';
import { levelAt } from '../shared/map.js';
import { circleBlocked } from '../shared/physics.js';
import * as Mon from './monsters.mjs';

const KINDS = { [ZONE.GLOAM]: ['moss_troll', 'jackal_alpha'], [ZONE.REACH]: ['drowned_knight', 'tide_caller'], [ZONE.VAULTS]: ['ash_sentinel', 'cinder_hound', 'lampless_priest'] };
const TITLES = ['the Dread', 'the Gloam-Touched', 'Lampbane', 'the Unlit', 'Wickeater', 'the Hollow'];
export function init(w) { w.hunt = null; w.huntNext = w.time + (w.opts.huntFirst ?? 150); }
export function update(w) {
  if (w.opts.noEvents || w.film || w.tick % 20 !== 7) return;
  const t = w.time, h = w.hunt;
  if (h) {
    if (h.m.dead) { end(w, true); return; }
    if (t > h.until) { w.monsters.delete(h.m.id); end(w, false); return; }
    return;
  }
  if (t < w.huntNext) return;
  const players = [...w.players.values()].filter((p) => p.joined && !p.dead && !p.inTown);
  if (!players.length) { w.huntNext = t + 20; return; }
  const lv = players.map((p) => p.ch.level).sort((a, b) => a - b)[Math.floor(players.length / 2)];
  const zone = lv <= 5 ? ZONE.GLOAM : lv <= 11 ? ZONE.REACH : ZONE.VAULTS;
  // pick an open spot in the zone, away from town, along the explored part
  const map = w.map; let spot = null;
  for (let i = 0; i < 400 && !spot; i++) {
    const x = 20 + w.rng() * (map.W - 40), y = 20 + w.rng() * (map.H - 40), ci = Math.floor(y) * map.W + Math.floor(x);
    if (map.zone[ci] !== zone || map.msolid[ci] || circleBlocked(map, map.msolid, x, y, 2.2)) continue;
    if (zone === ZONE.GLOAM && (y > 405 || y < 335)) continue;
    spot = [x, y];
  }
  if (!spot) { w.huntNext = t + 30; return; }
  const kinds = KINDS[zone]; const kind = kinds[Math.floor(w.rng() * kinds.length)];
  const aff = ['hasted', 'vampiric', 'molten', 'shielded', 'thorned'][Math.floor(w.rng() * 5)];
  const elite = { id: aff, ...ELITE_AFFIXES[aff] };
  const name = `${CHAMP_FIRST[Math.floor(w.rng() * CHAMP_FIRST.length)]} ${TITLES[Math.floor(w.rng() * TITLES.length)]}`;
  const lvl = levelAt(zone, spot[1]) + 1;
  const m = new Mon.Monster(w, kind, spot[0], spot[1], lvl, { elite, leader: true, name, scale: 1.75, hpMul: 2.2 });
  m.event = true; m.home = { x: spot[0], y: spot[1] };
  w.monsters.set(m.id, m);
  w.hunt = { m, zone, x: spot[0], y: spot[1], until: t + 600, name, kind, lvl: Math.round(lvl) };
  w.huntNext = t + 420 + w.rng() * 120;
  w.broadcast({ k: 'msg', t: `A Hollow Hunt begins! ${name} prowls ${ZONE_NAMES[zone]} (level ${Math.round(lvl)}). Look for the star on your map.`, c: 'warn' });
  w.broadcast({ k: 'hunt', x: spot[0], y: spot[1], name, zone, until: 600, lvl: Math.round(lvl) });
}
function end(w, slain) {
  const h = w.hunt; if (!h) return;
  w.hunt = null;
  w.broadcast({ k: 'hunt', end: 1 });
  w.broadcast({ k: 'msg', t: slain ? `${h.name} has been slain. The wilds are quiet — for now.` : `${h.name} slinks back into the dusk.`, c: slain ? 'good' : 'sys' });
}
export function huntFor(w) { const h = w.hunt; return h ? { x: h.x, y: h.y, name: h.name, zone: h.zone, until: Math.max(0, Math.round(h.until - w.time)), lvl: h.lvl } : null; }
