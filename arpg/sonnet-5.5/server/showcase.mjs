// The "film" showcase: a private, non-persistent instance of the real game where a pre-geared party takes on the Unlit King.
// Nothing here touches the real world, saved characters or the economy; it exists so ?film=1 can show the finished game at its best.
import { Brain } from '../shared/brain.js';
import { CLASSES, SKILLS, TALENTS, TALENT_LEVELS } from '../shared/game/classes.js';
import { genItem, genRelic, BASES } from '../shared/game/items.js';
import { getMap } from '../shared/map.js';
import { World } from './world.mjs';
import { Player, newCharacter } from './players.mjs';

const RELIC = { warden: 'wickbreaker', stalker: 'gloamfang', emberist: 'emberheart' };
const SLOTS = ['offhand', 'head', 'chest', 'hands', 'feet', 'amulet', 'ring', 'ring'];

function makeHeroChar(name, cls, level, rng) {
  const ch = newCharacter(name, cls, 'film');
  ch.level = level; ch.gold = 0;
  const C = CLASSES[cls];
  ch.ranks = {}; ch.mods = {};
  for (const id of C.skills) { ch.ranks[id] = id === C.skills[0] ? 5 : 4; ch.mods[id] = SKILLS[id].mods[(name.length + id.length) % 2].id; }
  ch.talents = TALENTS[cls].map((tier, i) => tier[(i + name.length) % 2].id);
  ch.bar = [...C.bar];
  const eq = {};
  eq.weapon = genRelic(rng, RELIC[cls], level);
  let ringN = 0;
  for (const slot of SLOTS) {
    let it = null;
    for (let tries = 0; tries < 40 && !it; tries++) {
      const cand = genItem(rng, level, { rarity: 2 + (rng() < 0.3 ? 1 : 0), slot, cls });
      const B = BASES[cand.b]; if (B.cls && B.cls !== cls) continue;
      if (slot === 'offhand' && cls === 'warden' && !['shield', 'buckler'].includes(cand.b)) continue;
      if (slot === 'offhand' && BASES[eq.weapon.b].hands === 2 && !['quiver', 'orb', 'tome', 'shield', 'buckler'].includes(cand.b)) continue;
      it = cand;
    }
    const key = slot === 'ring' ? (ringN++ ? 'ring2' : 'ring1') : slot;
    if (it) eq[key] = it;
  }
  ch.eq = eq; ch.pots = { hp: 12, mp: 8 };
  const map = getMap(); ch.wps = map.waypoints.map((w) => w.id);
  ch.rq = 0;
  return ch;
}
class FakeSocket { constructor(fn) { this.readyState = 1; this.bufferedAmount = 0; this.fn = fn; } send(s) { try { this.fn(JSON.parse(s)); } catch {} } close() {} }

export function createFilmSession({ store, dispatch, ws, heroName, heroCls = 'emberist' }) {
  const world = new World(store, { name: 'film', persist: false, bossHpMul: 0.36, dmgMul: 0.55, unlightMul: 0.4, hpMul: 1, noPacks: true });
  world.film = true; world.hooks = [];
  const rng = () => world.rng();
  const level = 24;
  const heroCh = makeHeroChar(heroName, heroCls, level, rng);
  const hero = new Player(ws, heroCh, 'film_' + heroName, world);
  world.addPlayer(hero); hero.filmSafe = true;
  const sp = world.map.spawn;
  hero.enter(sp.x - 2, sp.y + 7);
  const comps = [];
  const defs = [['Aldric', 'warden'], ['Sable', 'stalker'], ['Wren', 'emberist']];
  const party = { id: world.nextParty++, leader: hero.id, members: [hero.id] };
  world.parties.set(party.id, party); hero.partyId = party.id;
  defs.forEach(([name, cls], i) => {
    const ch = makeHeroChar(name, cls, level - (i % 2), rng);
    const fake = new FakeSocket(null);
    const p = new Player(fake, ch, 'film_' + name, world);
    world.addPlayer(p); p.filmSafe = true;
    p.enter(sp.x - 5 + i * 4.5, sp.y + 5 + (i % 2) * 2.5);
    p.partyId = party.id; party.members.push(p.id);
    const brain = new Brain({ escort: true, boss: true, leaderId: hero.id, kindler: cls === 'warden', seed: 4141 + i * 17, aggro: 24 });
    fake.fn = (m) => brain.onMessage(m);
    const c = { p, brain, seq: 0 };
    comps.push(c);
    brain.onMessage({ k: 'welcome', id: p.id, ch: JSON.parse(JSON.stringify(p.fullChar())), x: p.x, y: p.y, hp: p.hp });
  });
  world.hooks.push(() => {
    const t = world.time;
    for (const c of comps) {
      const p = c.p; if (!p.joined) continue;
      // keep up with the hero: step through the waypoint when far away
      if (!hero.dead && !p.dead && Math.hypot(hero.x - p.x, hero.y - p.y) > 32 && t - (c.lastPort || -9) > 2) {
        c.lastPort = t; world.emit('port', p.x, p.y, p.id); p.teleport(hero.x + (c.p.id % 3) * 2 - 2, hero.y + 2 + (c.p.id % 2)); world.emit('port', p.x, p.y, p.id);
      }
      let out; try { out = c.brain.tick(t); } catch (e) { console.error('companion brain', e); out = { dx: 0, dy: 0 }; }
      if (p.inq.length < 6) p.inq.push({ q: ++c.seq, x: out.dx || 0, y: out.dy || 0 });
      for (const m of c.brain.msgs) { try { dispatch(p, m); } catch (e) { console.error('companion dispatch', e); } }
      c.brain.msgs = [];
    }
  });
  // scripted banter and emotes (real chat messages, real emotes)
  const lines = [[1.8, 0, 'Lamps are guttering all across the Reach. Let us end this.'], [3.8, 1, 'Orvane sits past the Ashen Stair. Stay close, and mind the braziers.'], [5.6, 2, 'I will keep the light burning. Someone watch my back!']];
  for (const [t, who, text] of lines) world.after(t, () => { const c = comps[who]; if (c?.p.joined) chatAs(world, c.p, text); });
  world.after(0.8, () => world.emit('em', comps[0].p.x, comps[0].p.y, comps[0].p.id, 'emote_cheer'));
  world.after(2.8, () => world.emit('em', comps[1].p.x, comps[1].p.y, comps[1].p.id, 'emote_wave'));
  world.after(4.4, () => world.emit('em', comps[2].p.x, comps[2].p.y, comps[2].p.id, 'emote_dance'));
  return { world, hero, comps, party };
}
function chatAs(world, p, text) {
  const out = { k: 'chat', ch: 'say', from: p.ch.name, fid: p.id, text, cls: p.ch.cls };
  world.broadcast(out);
}
