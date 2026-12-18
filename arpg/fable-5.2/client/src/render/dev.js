// Renderer dev harness: fabricates a scene without a server. ?zone=0..4 or ?x=&y=, ?login=1 for the no-player orbit.
import { G } from '../state.js';
import { MONSTER_IDS, CLASS_IDS, AFFIX_IDS, ST } from '../../../shared/defs.js';
import { initRender, renderFrame, getRenderState } from './index.js';
const q = new URLSearchParams(location.search);
const zone = +(q.get('zone') || 1);
const P = [[112.5, 404], [112.5, 366], [109.5, 250], [114.5, 140], [112, 34]][zone] || [112.5, 366];
const px = +(q.get('x') || P[0]), py = +(q.get('y') || P[1]);
let nid = 1; const now = () => performance.now() / 1000;
function add(o) { const e = Object.assign({ id: nid++, f: 0, vx: 0, vy: 0, moving: false, act: null, hitT: -9, hitDir: 0, dead: false, deadT: 0, st: 0, hp: 100, mhp: 100, born: now() }, o); G.entities.set(e.id, e); G.emit('add', e); return e; }
initRender(document.getElementById('game'), G);
G.now = now();
if (!q.get('login')) {
  const looks = [['sword', 1, 2, 'helm', 0, 'plate', 1, 0, 'shield', 2, 0], ['staff', 1, 3, 'hood', 0, 'robe', 0, 0, 'lantern', 0, 0], ['bow', 2, 1, 'cowl', 0, 'hide', 1, 0, 'quiver', 0, 0]];
  G.me = add({ k: 'p', n: 'Hero', c: 'warden', l: 12, x: px, y: py, look: looks[0], me: true }); G.myId = G.me.id;
  CLASS_IDS.forEach((c, i) => { add({ k: 'p', n: 'Ally' + i, c, l: 5 + i, x: px - 3 + i * 2.5, y: py + 3, look: looks[i], f: -1.2, moving: i === 1, vx: i === 1 ? 4 : 0 }); add({ k: 'p', n: 'Plain' + i, c, l: 1, x: px - 3 + i * 2.5, y: py + 6, look: [], f: -1.6 }); });
  MONSTER_IDS.forEach((t, i) => { const a = (i / 13) * 6.28, r = t === 'suneater' ? 0 : 7 + (i % 3) * 2.2; add({ k: 'm', t, l: 3, x: px + Math.cos(a) * r, y: py - 4 + Math.sin(a) * r * 0.8 - (t === 'suneater' ? 6 : 0), f: 1.57, hp: 60, mhp: 100, el: t === 'suneater' ? 3 : i % 5 === 0 ? 2 : 0, n: i % 5 === 0 ? 'Gravemaw the Unlit' : undefined, af: [AFFIX_IDS[i % 5]], st: t === 'knight' ? ST.STUN : t === 'husk' ? ST.MARKED : 0 }); });
  [0, 1, 2, 3].forEach((r) => add({ k: 'l', x: px + 3 + r * 1.3, y: py + 1.5, it: { name: ['Hatchet', 'Stout Hood', 'Searing Longbow of Ruin', 'Widowwail'][r], rar: r } }));
  add({ k: 'l', x: px + 2, y: py + 3, g: 37 }); add({ k: 'l', x: px + 3.2, y: py + 3.2, fl: 1 });
  add({ k: 'n', t: 'keeper', x: px - 6, y: py + 2, f: 0 }); add({ k: 'o', t: 'brazier', x: px + 6, y: py + 5, s: 1 }); add({ k: 'o', t: 'brazier', x: px - 8, y: py + 5, s: 0 });
  if (q.get('crowd')) {
    const mt = MONSTER_IDS.filter((t) => t !== 'suneater');
    for (let i = 0; i < 40; i++) add({ k: 'p', n: 'P' + i, c: CLASS_IDS[i % 3], l: 1 + (i % 20), x: px + (Math.random() - 0.5) * 26, y: py + (Math.random() - 0.5) * 26, look: looks[i % 3], f: Math.random() * 6, moving: i % 2 === 0, vx: 3 });
    for (let i = 0; i < 60; i++) add({ k: 'm', t: mt[i % mt.length], l: 3, x: px + (Math.random() - 0.5) * 28, y: py + (Math.random() - 0.5) * 28, f: Math.random() * 6, hp: 60, mhp: 100, el: i % 9 === 0 ? 2 : 0, af: ['molten'], moving: i % 2 === 0, vx: 2 });
  }
  if (q.get('states')) {
    const RS = getRenderState(); window.RS = RS;
    const mk = (t, dx, dy, o) => add(Object.assign({ k: 'm', t, l: 3, x: px + dx * 1.5, y: py + dy - dx * 1.5, f: 0.8, hp: 50, mhp: 100, el: 0, __keep: true }, o));
    mk('husk', -6, 3, { st: ST.STUN }); mk('knight', -4, 3, { st: ST.SLOW }); mk('brute', -1, 4, { st: ST.BURN }); mk('wraith', 2, 3, { st: ST.PHASED });
    mk('hound', 4, 3, { el: 2, n: 'Elite Hound', af: ['swift'] }); mk('husk', 6, 3, { dead: true, deadT: now(), st: ST.DEAD }); mk('thorn', 8, 3, { st: ST.MARKED | ST.WARDED });
    mk('husk', 0, 6, { st: ST.ROOT }); add({ __keep: true, k: 'p', n: 'Fallen', c: 'nightjar', l: 4, x: px - 1, y: py + 9, look: [], dead: true, deadT: now() - 3, st: ST.DEAD, hp: 0 });
    const rz = add({ __keep: true, k: 'p', n: 'Raised', c: 'kindler', l: 4, x: px + 5, y: py + 3, look: [], dead: true, deadT: now() - 3, st: ST.DEAD, hp: 0 }); setTimeout(() => { rz.dead = false; rz.st = 0; rz.hp = 50; G.emit('ev', ['rez', rz.id]); }, 6000);
    const flash = mk('husk', -8, 3, {}); setInterval(() => { flash.hitT = G.now; }, 16);
    const far = mk('hound', 70, 0, { moving: true, vx: 3 }); window.__far = far; setTimeout(() => { far.x = px + 3; far.y = py + 5; }, 2500);
    const tmp = add({ k: 'p', n: 'Ghost', c: 'warden', l: 1, x: px + 1, y: py + 7, look: [] });
    setTimeout(() => { window.__before = RS.scene.children.length; window.__geoB = RS.renderer.info.memory.geometries; G.entities.delete(tmp.id); G.emit('remove', tmp); window.__after = RS.scene.children.length; }, 2000);
    setTimeout(() => { window.__geoA = RS.renderer.info.memory.geometries; }, 4000);
  }
  let n = 0; const ms = [...G.entities.values()].filter((e) => e.k === 'm');
  const tick = () => {
    n++; const t = now(); const m = ms[n % ms.length], ev = (e) => G.emit('ev', e);
    m.act = { type: 'matk', key: n % 2 ? 'melee' : 'slam', t0: t, dur: 0.6, dir: 0 }; m.hitT = t; m.hitDir = 1; ev(['hit', m.id, 10 + n * 3, n % 4 === 0 ? 1 : n % 4 === 1 ? 32 : 0, G.myId]);
    G.me.act = { type: 'cast', key: 'cleave', t0: t, dur: 0.5, dir: 0 };
    const k = n % 6;
    if (k === 0) { ev(['aoe', 'sunfall', px + 4, py - 4, 3.6, 0.85, 0, 0]); ev(['aoe', 'slam', px - 5, py - 3, 3.3, 1.0, 0, 1]); ev(['say', G.myId, 'Hold the line!']); }
    if (k === 1) { ev(['cone', 'flare', px, py, -1.2, 1.25, 6.8, 0.2, 0]); ev(['aoe', 'hearth', px + 1, py + 1, 4.2, 0, 7, 0]); }
    if (k === 2) { ev(['line', 'sunlance', px, py, px + 12, py - 10, 1.3, 0.45, 0]); ev(['line', 'bosslance', px - 10, py - 8, px + 4, py + 6, 2, 1, 1]); }
    if (k === 3) { ev(['aoe', 'barrage', px - 4, py - 5, 4.6, 0.3, 3, 0]); ev(['cone', 'bosscleave', px, py - 9, 1.57, 2.2, 6, 0.8, 1]); ev(['lvl', G.myId, 13]); }
    if (k === 4) { ev(['tp', G.myId, px - 6, py - 2, px, py]); ev(['aoe', 'snare', px + 5, py + 2, 3.3, 0.4, 5, 0]); ev(['buff', G.myId, 'whirl', 2]); }
    if (k === 5 && q.get('boss')) ev(['boss', q.get('boss'), 5, 0]);
    for (let i = 0; i < 3; i++) { const id = 9000 + n * 3 + i, kind = ['ember', 'arrow', 'thorn', 'hex', 'orb'][(n + i) % 5]; G.projectiles.set(id, { id, kind, x: px, y: py, vx: Math.cos(n + i * 2) * 10, vy: Math.sin(n + i * 2) * 10, die: t + 1.2 }); }
  };
  if (q.get('states') !== '2') { setInterval(tick, 1500); tick(); } else { for (const e of [...G.entities.values()]) if (e !== G.me && !e.__keep) { G.entities.delete(e.id); G.emit('remove', e); } }
}
let last = now();
function frame() { const t = now(), dt = t - last; last = t; G.now = t; G.dt = dt; for (const p of G.projectiles.values()) { p.x += p.vx * dt; p.y += p.vy * dt; if (t > p.die) G.projectiles.delete(p.id); } const R = getRenderState(); R.renderer.info.autoReset = false; R.renderer.info.reset(); const t0 = performance.now(); renderFrame(dt); window.__calls = R.renderer.info.render.calls; window.__tris = R.renderer.info.render.triangles; window.__ms = performance.now() - t0; requestAnimationFrame(frame); }
frame();
