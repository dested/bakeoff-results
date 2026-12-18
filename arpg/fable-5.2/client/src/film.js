// ?film=1 : the game plays itself for a minute. A hero and four companions (all real connections
// to a private, throw-away film realm, all driven by the same brain the bots use) walk out of
// Lasthearth, fight through the Ashen Fields and the Drownwood and bring down the Sun-Eater.
import { createState } from './state.js';
import { createNet } from './net.js';
import { createBrain } from '../../shared/brain.js';

const CUTS = [[0, 0], [8, 1], [22, 2], [36, 4]];          // [seconds, scene]
const EXTRAS = [['Brannet', 'warden'], ['Sorrel', 'nightjar'], ['Maudlin', 'warden'], ['Wick', 'kindler']];
const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); } }; };
const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const mix = (a, b, t) => a + (b - a) * t;

export function startFilm(G, net, helpers = {}) {
  const id = 'f' + Math.random().toString(36).slice(2, 10);
  const sfx = Math.random().toString(36).slice(2, 4);
  const url = helpers.url;
  G.film = true;
  let t0 = 0, sent = -1, inv = 0, tries = 0;
  const hero = createBrain(G, { style: 'film', seed: 5 });
  hero.autoEquip = false;                                  // the hero puts on the new gear on camera
  const extras = [];
  const invited = new Set();

  const heroName = () => (tries ? 'Ashlight' + sfx + tries : 'Ashlight');
  function joinHero() { G.act.join(heroName(), 'kindler', { film: { id, role: 'hero' }, token: id + 'hero' }); }
  G.on('reject', () => { if (!G.joined && tries < 5) { tries++; setTimeout(joinHero, 300); } });
  G.on('join', () => {
    if (!t0) t0 = performance.now() / 1000;
    for (const x of extras) x.brain.stayNear = G.myId;
    if (!extras.length) EXTRAS.forEach(([name, cls], i) => setTimeout(() => addExtra(name, cls, i), 150 + i * 120));
  });
  // the server stages each scene and tells everyone; follow it if it runs its own clock
  G.on('film', (n) => { if (typeof n === 'number' && n > sent) sent = n; });
  joinHero();

  function addExtra(name, cls, i) {
    const g = createState();
    g.film = true;
    const n = createNet(g, { url, storage: mem() });
    const brain = createBrain(g, { style: 'film', seed: 20 + i, stayNear: G.myId || null });
    const x = { g, net: n, brain, name, tries: 0 };
    const join = () => g.act.join(x.tries ? name + sfx + x.tries : name, cls, { film: { id, role: 'extra' }, token: id + 'x' + i });
    g.on('reject', () => { if (!g.joined && x.tries < 5) { x.tries++; setTimeout(join, 300); } });
    g.on('join', () => { brain.stayNear = G.myId; });
    join();
    extras.push(x);
  }

  function camera(t) {
    const c = G.cam;
    let zoom = 1, yaw = 0, ly = 0;
    if (t < 8) { const u = ease(t / 8); zoom = mix(1.28, 1.0, u); yaw = mix(-0.22, 0.0, u); ly = mix(-1.5, -3, u); }           // town: push out as they walk for the gate
    else if (t < 22) { const u = ease((t - 8) / 14); zoom = mix(0.92, 1.08, u); yaw = mix(0.1, -0.08, u); ly = -1.5; }          // the Ashen Fields
    else if (t < 36) { const u = ease((t - 22) / 14); zoom = mix(1.1, 0.95, u); yaw = mix(-0.12, 0.1, u); ly = -1; }            // the Drownwood
    else if (t < 41) { const u = ease((t - 36) / 5); zoom = mix(1.25, 0.84, u); yaw = mix(0.18, 0, u); ly = mix(-5, -2.5, u); } // reveal the altar
    else { const u = ease((t - 41) / 19); zoom = mix(0.84, 0.96, u); yaw = Math.sin((t - 41) * 0.22) * 0.1; ly = -2; }
    const k = 1 - Math.exp(-(G.dt || 0.016) * 3.5);
    c.zoom += (zoom - c.zoom) * k; c.yaw += (yaw - c.yaw) * k; c.lookY += (ly - c.lookY) * k; c.lookX += (0 - c.lookX) * k;
  }

  // scene 0: from the Hearth, past the Quartermaster's stall, out through the Cinder Gate
  const WALK = [[0.3, 107.2, 406.2], [1.5, 110.5, 399.5], [3.0, 112.5, 388.5], [4.6, 112.5, 374.5]];
  let walkI = 0;
  function townWalk(t) {
    while (walkI < WALK.length && t >= WALK[walkI][0]) { const w = WALK[walkI++]; G.act.moveTo(w[1], w[2], { force: true }); }
  }

  // put on the best-looking thing in the bag while the inventory is open
  function showpiece() {
    const c = G.char, items = (G.inv && G.inv.items) || []; if (!c) return;
    let best = -1, bs = -1;
    for (let i = 0; i < items.length; i++) {
      const it = items[i]; if (!it || (it.cls && it.cls !== c.cls) || (it.req || 1) > c.level) continue;
      const s = it.rar * 10 + (it.slot === 'weapon' ? 6 : it.slot === 'chest' ? 5 : it.slot === 'helm' ? 4 : it.slot === 'offhand' ? 3 : 0);
      if (s > bs) { bs = s; best = i; }
    }
    if (best >= 0) G.act.equip(best);
  }

  function update(now) {
    for (const x of extras) { try { x.net.frame(now); x.brain.tick(now); } catch (e) { if (!x.err) { x.err = true; console.error('[film extra]', e); } } }
    if (!G.joined || !t0) return;
    const t = now - t0;
    // party up
    for (const x of extras) if (x.g.joined && x.g.myId && !invited.has(x.g.myId)) { invited.add(x.g.myId); G.act.party('invite', x.g.myId); }
    // cuts
    for (const [at, scene] of CUTS) if (t >= at && scene > sent) { sent = scene; G.act.film(scene); }
    // show the loot once, mid-fight
    if (inv === 0 && t > 29.6) { inv = 1; G.emit('filmui', 'inv'); }
    else if (inv === 1 && t > 30.6) { inv = 2; showpiece(); }
    else if (inv === 2 && t > 33.2) { inv = 3; G.emit('filmui', 'close'); }
    camera(t);
    if (sent <= 0 && t < 8) { townWalk(t); return; }
    try { hero.tick(now); } catch (e) { if (!update.err) { update.err = true; console.error('[film hero]', e); } }
  }

  return { update, id, hero, extras };
}
