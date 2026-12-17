// ?film=1: the game plays itself for a minute. Every move goes through the same finger
// functions as a real touch; the queen's glove shows where the fingers are.
import * as THREE from 'three';
import { Rng, clamp, lerp, smooth } from './core/util.js';
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function film(G) {
  G.rng = new Rng(20); G.sound.volume = .95; G.sound.musicVolume = .7; G.sound.unlock?.(); G.save = { herd: [{ look: 0, hats: [] }, { look: 6, hats: [] }, { look: 4, hats: [] }, { look: 2, hats: [] }], seen: {}, fav: {}, days: 1, set: { volume: .95, music: .7, day: 1 } }; G.family = null; for (const u of G.actors.slice()) G.removeActor(u);
  let id = 1; const glove = G.glove, hand = { p: V3(6, -4, 4), to: V3(6, -4, 4), dip: 0, dipTo: 0, on: 0, onTo: 0 };
  const px = (p) => { const q = G.project(p, V3()); return [clamp(q.x, 4, G.w - 4), clamp(q.y, 4, G.h - 4)]; };
  const S = { *tap(get, pre = .34, hold = .09) { const g = typeof get === 'function' ? get : () => get; const p = g(); if (!p) return; aim(px(p)); yield pre; const q = g() || p, xy = px(q); aim(xy); hand.dipTo = 1; yield .05; const i = id++; G.down(i, ...xy); yield hold; G.up(i); hand.dipTo = 0; },
    *hold(get, secs) { const p = get(); aim(px(p)); yield .34; const xy = px(get()); hand.dipTo = 1; const i = id++; G.down(i, ...xy); yield secs; G.up(i); hand.dipTo = 0; },
    *drag(fn, secs, pre = .3) { aim(fn(0)); yield pre; hand.dipTo = 1; const i = id++; G.down(i, ...fn(0)); let t = 0; while (t < 1) { t = Math.min(1, t + G.dt / secs); const q = fn(t); aim(q, true); G.move(i, ...q); yield 0.0001; } G.up(i); hand.dipTo = 0; } };
  const aim = ([x, y], now) => { G.unproject(x / G.w * 2 - 1, 1 - y / G.h * 2, G.camera.position.z - 7.2, hand.to); if (now) hand.p.copy(hand.to); hand.onTo = 1; }; const away = () => { hand.onTo = 0; }; const at = (nx, ny) => [(nx * .5 + .5) * G.w, (.5 - ny * .5) * G.h];
  const food = (n) => { const m = G.places.meadow; const b = m.foods.find((f) => f && f.food === n); return b ? b.pos : null; };
  const step0 = G.step.bind(G); G.step = (dt) => { step0(dt); const h = hand, k = 1 - Math.exp(-dt * 13); h.p.lerp(h.to, k); h.dip += (h.dipTo - h.dip) * (1 - Math.exp(-dt * 26)); h.on += (h.onTo - h.on) * (1 - Math.exp(-dt * 9)); const g = G.glove; g.visible = h.on > .02 && !G.travelling; const s = .62 * h.on, off = (1 - h.dip) * .30; g.position.set(h.p.x + off * .5, h.p.y - off * .8 - (1 - h.on) * 1.2, h.p.z); g.rotation.set(-.25 - h.dip * .25, -.35, .42); g.scale.setScalar(Math.max(s, .001)); };
  const until = function* (f, max) { let t = 0; yield () => (t += G.dt) > max || f(); };

  function* show() {
    const M = G.places.meadow; G.splatOnly = true; M.filmFoods = ['donut', 'chilli', 'strawberry']; G.enter('meadow', { first: true }); M.day.t = 0; const u = M.star, fam = G.actors;
    yield 1.1; yield S.tap(() => u.belly(V3()), .5); yield 1.7; // wakes with a toot
    yield S.drag((t) => at(lerp(-.80, .62, t), .10 + Math.sin(t * Math.PI) * .52 - t * .22), 1.05, .25); // draws a rainbow; a little one slides down it
    yield .25; yield S.hold(() => u.belly(V3()), 2.0); away(); yield 2.9; yield 3.5; // the balloon, the splat
    yield S.tap(() => V3(M.trumpet.position.x, M.trumpet.position.y, M.trumpet.position.z), .3); away(); yield 2.6; M.placeBubbles.bath || 0; G.travel('bath', u.belly(V3())); yield until(() => G.place === G.places.bath, 3); yield .95;
    const T = G.places.bath, b = T.star; yield S.drag((t) => { const p = px(b.headAt(V3())); return [p[0] + Math.sin(t * 19) * G.h * .10, p[1] + Math.cos(t * 12) * G.h * .085]; }, 1.5, .1); const bom = T.bombs.find(Boolean); if (bom) yield S.tap(() => bom.pos, .28); yield .55; if (fam[1]) yield S.tap(() => fam[1]?.belly(V3()), .3); yield .75; yield S.hold(() => b.belly(V3()), .05); for (let i = 0; i < 5; i++) { yield S.tap(() => b.belly(V3()), .07, .05); } T.launch(b); away(); yield 2.75;
    G.travel('sky', b.belly(V3())); yield until(() => G.place === G.places.sky, 3); yield .6; const K = G.places.sky; yield S.drag((t) => { const s = K.obs.find((o) => o.k === 'star' && !o.gone && o.x > K.star.pos.x + .8); const p = s ? px(V3(s.x, s.y, 0)) : at(.2, Math.sin(t * 8) * .5); film.y = lerp(film.y ?? p[1], p[1], .12); return [G.w * .60, film.y]; }, 5.6, .2); yield S.tap(() => { const o = K.obs.find((q) => !q.gone && (q.k === 'whale' || q.k === 'balloon' || q.k === 'cloud') && q.x < G.view.x1 * .85); return o ? V3(o.x, o.y, o.z) : V3(2, 1, 0); }, .25); away(); yield 1.5;
    G.travel('concert', K.star.belly(V3())); yield until(() => G.place === G.places.concert, 3); yield 1.35; const O = G.places.concert; yield S.drag((t) => { const i = clamp(t * 6, 0, 6), a = Math.floor(i), c = Math.min(a + 1, 6), p = px(O.band[a].belly(V3())), q = px(O.band[c].belly(V3())); return [lerp(p[0], q[0], i - a), lerp(p[1], q[1], i - a)]; }, .95, .15); yield .1; O.tuneN = -1; yield S.tap(() => O.drum.m.position.clone().setY(1), .3); away(); yield .4; const d = O.drum; yield until(() => O.shows > 0, 11.5); yield 1.0;
    G.travel('bed', O.band[3].belly(V3())); yield until(() => G.place === G.places.bed, 3); const B = G.places.bed; B.kids.slice(1).forEach((v) => { v.stage = 2; v.bed.q.up.set(1); B.layout(); v.sp.lie.set(1); v.mood('sleepy'); }); yield .8; const s = B.star = B.kids[0]; yield S.tap(() => s.belly(V3()), .3); yield .75; yield S.tap(() => s.belly(V3()), .2); yield .7; yield S.tap(() => s.headAt(V3()), .25); for (const v of B.kids.slice(1)) B.tuck(v); yield .5; yield S.drag((t) => at(lerp(.02, .52, t), .66 + Math.sin(t * 6) * .12), .9, .25); B.under(s); yield .3; yield S.tap(() => B.lamps[1].m.position.clone().setY(B.lamps[1].m.position.y - .35), .3); yield .25; yield S.tap(() => B.lamps[0].m.position.clone().setY(B.lamps[0].m.position.y - .35), .4); away(); yield 1.5; s.pokes = 0; B.under(s); yield 12.5; G.dimTo = 1; yield 3; G.dimTo = 0;
  }
  (function go() { G.scripts.run((function* () { while (true) yield show(); })(), 'film'); })();
}
