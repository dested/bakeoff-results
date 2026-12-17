import * as THREE from 'three';
import { clamp, lerp, TAU } from '../core/util.js';
import { S, VIVID } from '../gfx/fx.js';
import { DYES } from '../actors/unicorn.js';
import * as acts from '../acts.js';

export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const PENTA = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84];
const A = V3();

export class Place {
  constructor(game) { this.game = game; this.group = new THREE.Group(); this.things = []; this.time = 0; this.fingerZ = 2.2; this.hintN = 0; this.frame = { at: [0, 2.5, 0], size: [10.5, 7.4], narrow: [5.6, 8.5], pitch: .1 }; }
  run(gen) { return this.game.scripts.run(gen, this); }
  thing(o) { this.things.push(o); return o; }
  unthing(o) { const i = this.things.indexOf(o); if (i >= 0) this.things.splice(i, 1); }
  enter() { } leave() { this.things = this.things.filter((t) => !t.temp); }
  at(nx, ny, z = 0) { return this.game.unproject(nx, ny, z); }

  // ---- everything a unicorn does when she touches it --------------------------------
  uniThing(u, o = {}) {
    const G = this.game, me = this; u.pump = { v: 0, t: 9, n: 0, held: 0 };
    const t = { name: 'unicorn', u, temp: true, pri: 0, on: () => !u.hidden, zones() {
      const s = u.size, puff = 1 + u.sp.puff.v * .7, l = [{ name: 'body', p: u.belly(V3()), r: .58 * s * puff }, { name: 'bum', p: u.point(0, .9, -.55), r: .55 * s * puff, pri: .06 }, { name: 'head', p: u.headAt(V3()), r: .58 * s, pri: .12 }];
      if (s > 1) l.push({ name: 'horn', p: u.point(0, 2.42 - u.sp.lie.v * .62 + u.sp.puff.v * .35, .86 + u.sp.puff.v * .5), r: .26 * s, min: 30, pri: .2 }); return l; },
      down(p, zone) { if (o.down && o.down(u, zone, p)) return; if (u.stuckTo?.(zone)) return; zone === 'head' ? me.pet(u) : zone === 'horn' ? me.horn(u) : me.pump(u, p); },
      hold(p, dt) { if (o.hold && o.hold(u, p, dt)) return; if (p.zone === 'body' || p.zone === 'bum') me.pumpHold(u, p, dt); else if (p.zone === 'head' && p.dist > 60) { p.rub = (p.rub || 0) + dt; if (p.rub > .35) { p.rub = 0; G.fx.hearts(u.headAt(A), 2, .8); u.mood('love', 1.2); u.sp.hr.kick(G.rng.chance(.5) ? 2 : -2); } } },
      up(p) { if (p.zone === 'body' || p.zone === 'bum') { u.pump.held = 0; if (p.t > .35) u.pump.t = 9; } },
      brush(p, zone) { if (u.brushT > G.time) return; u.brushT = G.time + .35; o.brush ? o.brush(u, zone, p) : zone === 'head' ? me.pet(u) : u.toot('squeak', { size: .2, bubbles: 1 }); } };
    return this.thing(t);
  }
  pet(u) {
    const G = this.game, R = G.rng; u.pets = (u.pets || 0) + 1; u.sp.hp.kick(5); u.sp.sq.kick(-2.5); u.sp.ear.kick(10); G.fx.hearts(u.headAt(A), 4, .8 * u.size / 1.4);
    if (u.pets % 4 === 0 && !u.busy) { u.perform(acts.sneeze(G, u)); return; }
    u.mood(R.pick(['love', 'happy', 'grin']), 1.5); u.say(R.pick(['giggle', 'giggle', 'hum', 'ooh']), { gain: .8 });
  }
  horn(u) {
    const G = this.game, p = u.point(0, 2.6, .95); u.horn.userData.g = 1; G.sound.play('magic', { gain: .7 }); G.fx.sparkle(p, 26, .5, null, .18); for (let i = 0; i < 4; i++) G.bubbles.add(p, { r: .10 + G.rng.next() * .16, vel: V3((G.rng.next() - .5) * 3, 2.5 + G.rng.next() * 2, (G.rng.next() - .3) * 2) });
    const ks = Object.keys(DYES); u.dyeN = ((u.dyeN ?? ks.indexOf(u.dye || 'rainbow')) + 1) % ks.length; this.dye(u, ks[u.dyeN]); u.mood('wow', 1); u.sp.nk.kick(5); u.sp.rear.kick(5);
  }
  dye(u, k) { u.dye = k; u.setHair(DYES[k]); if (u.rec) { u.rec.dye = k; this.game.store(); } }
  pump(u, p) {
    const G = this.game, P = u.pump, R = G.rng; if (u.noPump) { u.toot('squeak', { size: .25 }); return; }
    P.n = P.t < 1.1 ? P.n + 1 : 1; P.t = 0; if (!u.goal && Math.abs(u.yaw) < 1.1) u.yawTo = (u.yaw < 0 ? -1 : 1) * 1.15; P.v = Math.min(P.v + (P.n > 2 ? .15 : .05), 1.05); u.sp.puff.to = P.v;
    const n = P.n, kind = n === 1 ? R.pick(['classic', 'classic', 'squeak', 'question', 'wet', 'door']) : n < 4 ? R.pick(['squeak', 'classic']) : 'squeak';
    u.toot(kind, { size: clamp((n === 1 ? .42 : .3) + P.v * .3), pitch: 1 + (n - 1) * .05, bubbles: 1.2 }); if (n > 2) G.sound.play('stretch', { gain: .4, pitch: 1 + P.v * .4 });
    if (P.v >= 1) this.launch(u);
  }
  pumpHold(u, p, dt) {
    const G = this.game, P = u.pump; if (p.t < .22 || u.noPump) return; if (u.busy && u.flying) return; P.held = G.time; P.t = 0; P.v = Math.min(P.v + dt * .55, 1.15); u.sp.puff.to = P.v; u.mood('strain', .3);
    P.snd = (P.snd || 0) - dt; if (P.snd <= 0) { P.snd = .30; G.sound.play('stretch', { gain: .6, pitch: .85 + P.v * .6 }); u.sp.puff.kick(1.2); u.sp.sq.kick(1); }
    if (P.v >= 1.15) { P.over = (P.over || 0) + dt; u.sp.br.kick((G.rng.next() - .5) * 3); if (P.over > .7) this.launch(u); } else P.over = 0;
  }
  launch(u) { const P = u.pump; P.v = 0; P.t = 9; P.n = 0; P.over = 0; if (u.flying) return; u.perform(acts.balloon(this.game, u, this)); }
  stepUnicorns(dt) {
    const G = this.game; for (const u of G.actors) { const P = u.pump; if (!P) continue; P.t += dt; if (P.v > 0 && G.time - (P.held || -9) > .1 && P.t > .55) { const v = P.v; if (v > .6) this.launch(u); else { P.v = 0; u.sp.puff.to = 0; if (v > .16) u.toot(G.rng.pick(['tuba', 'classic', 'wet', 'door', 'motor']), { size: clamp(.35 + v), bubbles: 1.6 }); } } }
  }
  // gift bubbles
  bubble(pos, name, o = {}) { const G = this.game, m = o.content || G.prop(name, o.s || 1); return G.bubbles.add(pos, { r: .42, content: m, ...o }); }
  // ---- gentle pointers ---------------------------------------------------------------
  hint() { const l = this.hints ? this.hints().filter(Boolean) : []; return l.length ? l[this.hintN++ % l.length] : null; }
}
