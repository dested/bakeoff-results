// Performances: little stories a unicorn acts out. Written as scripts; timing is the joke.
import * as THREE from 'three';
import { clamp, lerp, smooth, outBack, TAU, angDiff } from './core/util.js';
import { S, PASTEL, VIVID } from './gfx/fx.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), A = V3(), B = V3();
const col = (h) => new THREE.Color(h);

export function* sneeze(G, u) {
  u.mood('strain', .7); u.sp.hp.to = -.5; u.hpAdd = -.5; u.say('gasp', { gain: .7 }); yield .5; u.hpAdd = .5; u.mood('wow', .5); u.say('sneeze'); u.sp.sq.kick(-6); u.sp.bp.kick(4); G.fx.splash(u.snout(A), 8, 2); yield .05;
  u.toot('squeak', { size: .4, mood: false }); yield .35; u.hpAdd = 0; u.mood('oops', 1.2); yield .9; u.say('giggle'); u.mood('happy', 1);
}

// follow a smooth path; `each(t, point, velocity)` decorates it
export function* fly(G, u, pts, secs, { roll = 0, face = true, each = null, ease = null } = {}) {
  const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), N = 60, L = c.getLengths(N), tot = L[N]; let t = 0; u.flying = true; const roll0 = u.roll; const p = V3(), q = V3();
  while (t < 1) {
    t = Math.min(1, t + G.dt / secs); const e = ease ? ease(t) : t; c.getPointAt(clamp(e, 0, 1), p); c.getPointAt(clamp(e + .015, 0, 1), q); if (q.distanceToSquared(p) < 1e-7) { c.getPointAt(.985, q); q.subVectors(p, q).add(p); }
    q.sub(p); u.pos.x = p.x; u.pos.z = p.z; u.lift = p.y - u.pos.y; if (face) { const want = Math.atan2(q.x, q.z + .6 * Math.abs(q.x)); u.yawTo = want; u.yaw += angDiff(u.yaw, want) * Math.min(1, G.dt * 8); u.pitch = clamp(-Math.atan2(q.y, Math.hypot(q.x, q.z)) * .7, -1, 1); }
    u.roll = roll0 + roll * t * TAU; each?.(t, p, q); yield 0.0001;
  }
}
export function settle(u) { u.flying = false; u.pitch = 0; u.roll = 0; u.squashZ = 1; u.hidden = false; u.vy = 0; }

const inView = (G, nx, ny, z) => G.unproject(nx, ny, z);

// let go of the balloon
export function* balloon(G, u, pl) {
  const R = G.rng, home = u.home || V3(u.pos.x, 0, u.pos.z); u.goal = null; u.flying = true; u.mood('strain', 4); u.sp.puff.to = 1.15; let t = 0; const y0 = u.lift;
  while (t < .75) { t += G.dt; u.lift = y0 + smooth(0, .75, t) * .9 + Math.sin(t * 18) * .04; u.roll = Math.sin(t * 22) * .06 * t; yield 0.0001; }
  u.mood('wow', .3); yield .12; G.sound.duck?.(.5, 2.5);
  const snd = G.sound.toot('deflate', { size: .9, pitch: u.voice, gain: 1.1 }), secs = Math.max(1.9, Math.min(snd.duration || 2.4, 2.8)); G.shake(.35); u.tootT = secs; u.tootPow = 1; u.sp.puff.to = .1; u.sp.puff.k = 14;
  const rib = G.ribbon({ width: .55 * u.size / 1.45, life: 1.3 }), p0 = V3(u.pos.x, u.lift + u.pos.y, u.pos.z), s = R.chance(.5) ? 1 : -1; let k = 0;
  const pts = [p0, inView(G, .62 * s, .35, 0), inView(G, .1 * s, .72, -4), inView(G, -.72 * s, .25, -1), inView(G, -.2 * s, -.2, 3.5), inView(G, .66 * s, .05, 0), inView(G, .25 * s, .66, -5)];
  for (const p of pts) p.y = Math.max(p.y - (p === p0 ? 0 : .9 * u.size), .2); 
  yield fly(G, u, pts, secs, { roll: 3 * s, each: (t, p) => { u.mood('wow', .3); A.copy(p); A.y += .9 * u.size; if (rib.push(A)) ; k += G.dt * 34 * (1 - t * .5); while (k > 1) { k--; u.belly(B); G.fx.puff(B, 1, null, .22, 2); if (R.chance(.35)) G.bubbles.add(B, { r: .07 + R.next() * .2, vel: V3((R.next() - .5) * 3, (R.next() - .5) * 2, (R.next() - .5) * 2) }); } } });
  rib.done = true; u.sp.puff.k = 160; u.sp.puff.to = 0; u.roll = 0; u.tootT = 0;
  const ends = u.size > 1 ? ['splat', 'bush', 'drop'] : ['drop', 'bush']; u.endN = u.endN === undefined ? (G.film ? 0 : R.int(3)) : u.endN + 1; let end = ends[u.endN % ends.length]; if (end === 'bush' && !pl.bush) end = 'drop'; if (G.splatOnly) end = 'splat';
  if (end === 'splat') yield splat(G, u, home); else if (end === 'bush') yield intoBush(G, u, pl, home); else yield drop(G, u, home);
}
export function* drop(G, u, home, high = true) {
  const x = home.x, z = home.z, top = G.view.y1 + 3; u.hidden = true; let t = 0; const p = V3(u.pos.x, u.lift, u.pos.z); while (t < 1) { t += G.dt / .35; u.lift = lerp(p.y, top, t); yield 0.0001; } yield .55; // comic silence
  u.hidden = false; u.yaw = u.yawTo = .5; u.pitch = 0; G.sound.play('slidedown', { gain: .6 }); u.mood('wow', 2); u.pos.x = x; u.pos.z = z; t = 0; while (t < 1) { t += G.dt / .62; u.lift = Math.max(0, top * (1 - t * t)); u.pitch = Math.sin(t * 9) * .2; u.sp.arms.to = 1; yield 0.0001; }
  settle(u); u.sp.arms.to = 0; u.lift = 0; u.sp.sq.kick(-12); G.sound.play('boing'); G.fx.dust(u.pos, u.size * 1.4); G.shake(.3); u.jump(5); yield .2; u.toot('squeak', { size: .3, mood: false }); yield () => u.lift <= 0; G.sound.play('boing', { pitch: 1.2, gain: .7 }); u.jump(3); yield () => u.lift <= 0; G.sound.play('boing', { pitch: 1.4, gain: .5 }); u.mood('dizzy', 1.3); u.sp.hr.kick(5); yield 1.1; u.mood('happy', 1.6); u.say('laugh');
}
// nose first into the glass of the iPad, then the long squeaky slide down
export function* splat(G, u, home) {
  const c = G.camera.position, n = V3(), dist = 6.3 * Math.max(1, .62 / Math.max(G.w / G.h, .4)) * (u.size / 1.45); const at = (ny) => { const z = c.z - dist; G.unproject(0, ny, z, n); n.y -= 1.42 * u.size; n.z = z; return n; };
  u.pitch = 0; u.yaw = u.yawTo = 0; let t = 0; const p = V3(u.pos.x, u.lift, u.pos.z); G.sound.play('slideup', { gain: .4, pitch: 1.4 }); u.mood('wow', .6);
  while (t < 1) { t = Math.min(1, t + G.dt / .34); const e = t * t; at(.12); u.pos.x = lerp(p.x, n.x, e); u.lift = lerp(p.y, n.y, e); u.pos.z = lerp(p.z, n.z, e); u.yaw = u.yawTo = angDiff(0, u.yaw) * (1 - e); u.sp.arms.to = 1.6; yield 0.0001; }
  u.sp.puff.set(0); u.roll = 0; G.sound.play('thud', { gain: 1 }); G.sound.play('rub', { gain: .5 }); G.shake(.8); u.squashZ = .5; u.sp.sq.kick(-6); u.mood('squish', 2.2); A.set(n.x, n.y + 1.5 * u.size, n.z + 1); G.fx.burst(A, 1.1, .1); u.sp.ear.kick(14); G.splats = (G.splats || 0) + 1; yield .55;
  t = 0; let q = 0; while (t < 1) { t = Math.min(1, t + G.dt / 1.35); const e = t * t * .95 + .05 * t; at(lerp(.12, -1.9, e)); u.lift = n.y; u.pos.z = n.z; q -= G.dt; if (q <= 0) { q = .24; G.sound.play('rub', { gain: .7, pitch: 1.5 - t * .7 }); u.sp.hr.kick((G.rng.next() - .5) * 2); } u.roll = Math.sin(t * 11) * .05; yield 0.0001; }
  u.hidden = true; settle(u); u.sp.arms.to = 0; u.lift = 30; u.flying = true; yield .35; u.pos.set(home.x, 0, home.z); u.hidden = false; G.sound.play('slidedown', { gain: .5 }); t = 0; const top = G.view.y1 + 2.5; while (t < 1) { t += G.dt / .5; u.lift = Math.max(0, top * (1 - t * t)); yield 0.0001; }
  settle(u); u.lift = 0; u.yaw = u.yawTo = .85; u.sp.sq.kick(-12); G.sound.play('boing'); G.fx.dust(u.pos, u.size * 1.4); u.jump(3.5); yield .25; u.toot('squeak', { size: .25, mood: false }); u.mood('proud', 1.6); yield 1; u.say('giggle');
}
export function* intoBush(G, u, pl, home) {
  const b = pl.bush.position, p = V3(u.pos.x, u.lift, u.pos.z); let t = 0; while (t < 1) { t = Math.min(1, t + G.dt / .4); const e = t * t; u.pos.x = lerp(p.x, b.x, e); u.pos.z = lerp(p.z, b.z - .3, e); u.lift = lerp(p.y, .1, e); u.roll += G.dt * 14; yield 0.0001; }
  G.sound.play('thud'); G.sound.play('foam', { gain: .8 }); G.shake(.4); pl.bushT = 1.2; A.copy(b); A.y += 1; G.fx.puff(A, 8, col('#8fe08a'), .5, 3); for (let i = 0; i < 26; i++) G.fx.add(S.petal, b.x, b.y + 1, b.z + .6, { s: .08 + Math.random() * .08, vx: (Math.random() - .5) * 7, vy: 2 + Math.random() * 5, vz: Math.random() * 3, g: 5, drag: 1.6, life: 1.6, spin: 6, c: VIVID[3] });
  settle(u); u.lift = -3 * u.size; u.flying = true; u.hidden = true; yield .9; pl.bushT = .4; G.sound.play('foam', { gain: .4 }); yield .5; G.sound.play('pop', { pitch: .8 }); pl.bushT = .8; const had = u.hats.length; if (had < 4) u.wear(G.rng.pick(['hat_flower', 'hat_pan', 'hat_cone', 'hat_pants'])); u.hidden = false; u.pos.set(b.x, 0, b.z + .9); u.yaw = u.yawTo = 0; u.lift = 0; settle(u); u.jump(5); u.mood('wow', .8); G.saveHats(u);
  yield .7; u.toot('question', { size: .3 }); yield .9; u.go(home.x, home.z, 3.4); yield () => !u.goal; u.yawTo = .85; u.mood('proud', 1.4);
}
// chilli
export function* rocket(G, u, pl, home) {
  const R = G.rng; u.flying = true; G.sound.toot('rocket', { size: .9, pitch: u.voice, gain: 1.1 }); G.sound.duck?.(.5, 3); u.tootT = 3.2; u.tootPow = 1; G.shake(.5); const rib = G.ribbon({ width: .85 * u.size / 1.45, life: 2.6 }); let k = 0; const p0 = V3(u.pos.x, u.lift, u.pos.z), s = R.chance(.5) ? 1 : -1; const f = (x, y, z) => { const p = inView(G, x * s, y, z); p.y -= .9 * u.size; return p; };
  yield fly(G, u, [p0, f(.45, .15, 0), f(.66, .55, -1), f(.2, .72, -3), f(-.15, .4, -3), f(.2, .15, -2), f(.5, .5, -4), f(-.2, .70, -6), f(-.72, .35, -3), f(-.5, .0, 1), V3(home.x, .05, home.z)], 3.3, { ease: (t) => t * t * .35 + t * .65, each: (t, p, d) => { u.mood('wow', .3); u.sp.arms.to = 1.3; A.copy(p); A.y += .8 * u.size; rib.push(A); k += G.dt * 40; while (k > 1) { k--; u.bum(B); G.fx.puff(B, 1, R.chance(.5) ? VIVID[R.int(3)] : PASTEL[2], .26, 2.4); if (R.chance(.2)) G.bubbles.add(B, { r: .06 + R.next() * .16 }); } } });
  rib.done = true; settle(u); u.lift = 0; u.sp.arms.to = 0; u.yawTo = .85; u.sp.sq.kick(-11); G.sound.play('boing'); G.fx.dust(u.pos, 2); G.fx.puff(u.bum(A), 8, col('#b9b2c9'), .4, 1.5); u.mood('dizzy', 1.6); u.sp.hr.kick(6); yield 1; u.say('sigh'); u.toot('squeak', { size: .2, mood: false }); yield .6;
}
// watermelon: inside one's own bubble
export function* inBubble(G, u, pl, home) {
  const bub = G.bubbles.add(u.belly(A), { r: 1.55 * u.size, keep: true, big: true, grow: 3, hue: .9, kind: 'ride' }); let popped = false; bub.onPop = () => { popped = true; }; u.flying = true; G.sound.play('bubbleup', { gain: .9, pitch: .7 }); u.mood('wow', 1); let t = 0; const s = G.rng.chance(.5) ? 1 : -1; u.paddle = 1; u.hidden = true; const y0 = u.lift;
  bub.anchor = () => A.set(u.pos.x, u.pos.y + u.lift + .95 * u.size, u.pos.z + .1); yield .6; u.say('giggle'); u.mood('grin', 5);
  while (!popped && t < 7) { t += G.dt; const a = smooth(0, 1.5, t); const top = Math.max(1.1, G.view.y1 - 4.4 * u.size / 1.45); u.lift = y0 + (top * .75 + Math.sin(t * 1.4) * .35) * a; u.pos.x = home.x + Math.sin(t * .8) * Math.min(2.4, G.view.x1 * .45) * s * a; u.yawTo = .5 + Math.cos(t * .8) * .5 * s; u.roll = Math.sin(t * 1.7) * .22 * a; u.pitch = Math.sin(t * 1.1) * .16 * a; yield 0.0001; }
  if (!popped) { u.toot('squeak', { size: .3 }); yield .25; G.bubbles.pop(bub); } u.mood('wow', 1); u.hidden = false; const v = u.lift; yield .28; G.sound.play('slidedown', { gain: .5 }); t = 0; while (t < 1) { t += G.dt / .42; u.lift = Math.max(0, v * (1 - t * t)); u.roll *= .9; yield 0.0001; }
  settle(u); u.lift = 0; u.sp.sq.kick(-12); G.sound.play('boing'); G.fx.dust(u.pos, 2); u.jump(4); yield () => u.lift <= 0; u.sp.sq.kick(-5); u.mood('happy', 1.4); u.say('laugh'); u.go(home.x, home.z, 2.6); yield () => !u.goal; u.yawTo = .85;
}
// down the rainbow she just drew
export function* slide(G, u, pts, pl, home) {
  const z = pts[0].z - .5; const a = pts[0]; u.go(a.x, z, 6); let w = 0; yield () => (w += G.dt) > 1.6 || !u.goal; u.goal = null; const p0 = V3(u.pos.x, u.lift, u.pos.z); G.sound.play('slideup', { gain: .5, pitch: 1.2 }); u.mood('wow', .8);
  const on = pts.map((p) => V3(p.x, p.y + .05, z)); let t = 0; u.flying = true; u.paddle = 0; while (t < 1) { t = Math.min(1, t + G.dt / .5); u.pos.x = lerp(p0.x, on[0].x, t); u.pos.z = z; u.lift = lerp(p0.y, on[0].y, t) + Math.sin(t * Math.PI) * 1.0; yield 0.0001; }
  let len = 0; for (let i = 1; i < on.length; i++) len += on[i].distanceTo(on[i - 1]); const down = on[on.length - 1].y < on[0].y; G.sound.play(down ? 'slidedown' : 'slideup', { gain: .5 }); u.sp.sit.to = 1; u.sp.arms.to = .8; u.say('yay'); let k = 0;
  yield fly(G, u, on.length > 24 ? on.filter((_, i) => i % Math.ceil(on.length / 24) === 0 || i === on.length - 1) : on, clamp(len / 6, .6, 2.6), { each: (t, p) => { u.mood('grin', .4); u.pitch *= .6; k += G.dt * 16; while (k > 1) { k--; G.fx.sparkle(u.bum(A), 1, .3); } } });
  u.sp.sit.to = 0; u.sp.arms.to = 0; u.paddle = 1; settle(u); u.vy = 3.5; u.lift = Math.max(u.lift, .05); u.toot('classic', { size: .5 }); yield () => u.lift <= 0; u.sp.sq.kick(-7); G.sound.play('boing', { gain: .6 }); yield .5; u.go(home.x, home.z, 3); yield () => !u.goal; u.yawTo = .85;
}
