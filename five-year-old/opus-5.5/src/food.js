// What goes in, and what comes out.
import * as THREE from 'three';
import { clamp, lerp, TAU, smooth } from './core/util.js';
import { S, PASTEL, VIVID } from './gfx/fx.js';
import { model } from './gfx/models.js';
import * as acts from './acts.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), A = V3(), B = V3(), C = (h) => new THREE.Color(h);
const wait = function* (G, s, each) { let t = 0; while (t < s) { t += G.dt; each?.(t / s, t); yield 0.0001; } };

export const FOOD = {
  strawberry: { c: '#ff3b55', *go(G, u, pl) {
    u.mood('love', 2); const d = u.toot('classic', { size: .6, mood: false }); G.sound.play('heart', { delay: .15, gain: .8 }); u.bum(A); G.fx.hearts(A, 14, .6);
    for (let i = 0; i < 5; i++) { u.bum(A); G.bubbles.add(A, { r: .26 + G.rng.next() * .16, hue: .95, content: G.prop('heart', .16), vel: V3((G.rng.next() - .5) * 4, 1 + G.rng.next() * 2, 1 + G.rng.next()), onPop: (b) => { G.fx.hearts(b.pos, 10, .4); G.sound.play('heart', { gain: .7, pitch: 1 + G.rng.next() * .4 }); for (const v of G.actors) v.mood('love', 1.4); } }); yield .09; } yield d * .5; } },
  blueberry: { c: '#5b6ff0', *go(G, u, pl) {
    G.sound.toot('motor', { size: .5, pitch: u.voice * 1.15 }); u.tootT = 1.9; u.tootPow = .5; u.sp.tail.to = 1; const x0 = u.pos.x, f = u.yaw; u.mood('wow', 2);
    yield wait(G, 1.9, (k, t) => { if (t % .1 < G.dt) { u.bum(A); G.bubbles.add(A, { r: .08 + G.rng.next() * .07, hue: .62, vel: V3(-Math.sin(f) * 4.5, 1.5 + G.rng.next() * 2, -Math.cos(f) * 3 + G.rng.next()) }); G.fx.puff(A, 1, PASTEL[5], .12, 2); u.sp.sq.kick(1.8); u.jump(1.1); } u.pos.x = x0 + Math.sin(f) * k * 1.6; });
    u.sp.tail.to = 0; u.mood('dizzy', .8); yield .5; u.go(u.home.x, u.home.z, 3); yield () => !u.goal; u.yawTo = .85; } },
  peas: { c: '#58c96b', *go(G, u, pl) { // everyone catches it
    u.mood('strain', .5); u.sp.sq.to = -.16; yield .4; u.sp.sq.to = 0; const d = u.toot('tuba', { size: 1 }); G.sound.play('boom', { gain: .6 });
    yield wait(G, d * .85, (k, t) => { if (t % .24 < G.dt) { G.shake(.22 * (1 - k)); pl.rattle?.(1 - k * .6); for (const v of G.actors) if (v !== u) v.jump(2.6); } });
    yield .55; const l = pl.echoes?.() || []; for (const f of l) { f(); yield .5; } yield .25; u.mood('proud', 1.5); u.say('laugh'); } },
  chilli: { c: '#ff3a20', *go(G, u, pl) {
    u.mood('hot', 2); u.sp.ear.kick(20); for (let i = 0; i < 3; i++) { u.sp.sq.kick(4); G.sound.play('fizz', { gain: .5, pitch: 1 + i * .3 }); for (const s of [1, -1]) { u.point(.42 * s, 2.1, .4, A); G.fx.puff(A, 3, C('#ffffff'), .16, 2.2, V3(s, .8, 0)); } u.jump(1.6 + i * .5); yield .34; }
    yield acts.rocket(G, u, pl, u.home); } },
  watermelon: { c: '#ff5f6d', *go(G, u, pl) { u.mood('strain', .4); u.toot('question', { size: .8, bubbles: .2 }); yield .5; yield acts.inBubble(G, u, pl, u.home); } },
  icecream: { c: '#bfe9ff', *go(G, u, pl) {
    u.mood('cold', 4.5); u.say('shiver'); yield wait(G, .7, () => u.sp.br.kick((Math.random() - .5) * 3)); u.tootColor = C('#e8f6ff'); u.toot('airy', { size: .7, mood: false }); G.sound.play('snow', { gain: .8 }); pl.snow?.(12);
    yield wait(G, 1.6, () => { u.bum(A); if (Math.random() < .4) G.fx.add(S.snow, A.x, A.y, A.z, { s: .1 + Math.random() * .12, vx: (Math.random() - .5) * 4, vy: 1 + Math.random() * 3, vz: Math.random() * 2, life: 2, g: .6, spin: 2, c: C('#e6f4ff') }); }); u.tootColor = null;
    yield acts.sneeze(G, u); } },
  popcorn: { c: '#ffe28a', *go(G, u, pl) {
    u.mood('wow', 3); let n = 0; for (const w of [.35, .3, .24, .2, .16, .13, .1, .08, .07, .06, .06, .05, .05, .05, .05, .05]) { G.sound.play('kernel', { gain: .7, pitch: .9 + n * .03 }); u.bum(A); u.sp.sq.kick(n % 2 ? 2 : -2); u.jump(1 + n * .08); for (let i = 0; i < 1 + n / 4; i++) G.fx.add(S.corn, A.x, A.y, A.z, { s: .13 + Math.random() * .08, vx: (Math.random() - .5) * 6, vy: 3 + Math.random() * 4, vz: (Math.random() - .2) * 4, g: 8, drag: .4, life: 3.4, spin: 6, c: C('#fff3c8'), floor: .08 }); n++; yield w; }
    u.toot('classic', { size: .9 }); G.sound.play('confetti', { gain: .6 }); u.bum(A); for (let i = 0; i < 46; i++) G.fx.add(S.corn, A.x, A.y, A.z, { s: .13 + Math.random() * .09, vx: (Math.random() - .5) * 9, vy: 4 + Math.random() * 5, vz: (Math.random() - .2) * 6, g: 8, drag: .4, life: 4 + Math.random(), spin: 6, c: C('#fff3c8'), floor: .08 }); pl.rattle?.(.5); yield .9; } },
  cupcake: { c: '#ffb0d6', *go(G, u, pl) {
    u.mood('proud', 1.6); u.sp.nk.to = 1; const d = u.toot('royal', { size: .6, mood: false }); yield d + .05; u.sp.nk.to = 0; G.sound.play('tada', { gain: .7 }); G.sound.play('confetti', { gain: .7 }); u.bum(A); A.y += .5; G.fx.confetti(A, 90, 7); G.unproject(-.8, -.6, 1, B); G.fx.confetti(B, 50, 9); G.unproject(.8, -.6, 1, B); G.fx.confetti(B, 50, 9);
    for (const v of G.actors) { if (!v.hats.some((h) => h.name === 'hat_party') && v.hats.length < 4) v.wear('hat_party'); v.mood('happy', 2.2); v.jump(4); if (v !== u) v.say('yay', { gain: .6 }); pl.saveHats?.(v); yield .16; } for (let k = 0; k < 3; k++) { for (const v of G.actors) v.jump(3.2); yield .62; } } },
  lollipop: { c: '#c86bff', *go(G, u, pl) {
    u.dye = 'rainbow'; pl.dye(u, 'rainbow'); u.horn.userData.g = 1; u.toot('question', { size: .6 }); yield .25; G.sound.play('magic', { gain: .6 }); pl.arc?.(); const N = 7; for (let i = 0; i < N; i++) { const b0 = u.bum(A); const k = i / (N - 1); G.sound.note('harp', [60, 64, 67, 72, 76, 79, 84][i], { gain: .6 }); G.bubbles.add(b0, { r: .30, hue: 1 - k * .85, life: 16, anchor: () => G.unproject(Math.cos(Math.PI * (1 - k)) * .62, .18 + Math.sin(Math.PI * k) * .46, 1), onPop: (b) => { G.sound.note('musicbox', [60, 62, 64, 67, 69, 72, 76][i] + 12, { gain: .7 }); G.fx.sparkle(b.pos, 12, .4, VIVID[i]); } }); yield .12; } yield .8; } },
  banana: { c: '#ffe14a', *go(G, u, pl) {
    u.mood('wow', 2); u.toot('whistle', { size: .5 }); G.sound.play('slideup', { gain: .4 }); const dir = u.pos.x > 0 ? -1 : 1, x0 = u.pos.x, X = Math.min(2.6, G.view.x1 * .55); u.flying = true; u.paddle = 1.4; yield wait(G, .35, (k) => { u.lift = Math.sin(k * Math.PI) * .9; u.roll = -dir * k * Math.PI; }); G.sound.play('thud', { gain: .7 }); G.fx.dust(u.pos, 2); u.lift = 0; G.shake(.2);
    let s = 0; yield wait(G, 1.7, (k, t) => { u.pos.x = x0 + dir * X * Math.sin(k * Math.PI * .5); u.roll = Math.PI; u.yaw += G.dt * lerp(13, 1, k); u.yawTo = u.yaw; s -= G.dt; if (s < 0) { s = .16; u.bum(A); G.fx.puff(A, 1, PASTEL[2], .18, 1); G.bubbles.add(A, { r: .08 + G.rng.next() * .1 }); } }); u.say('giggle'); yield .4; yield wait(G, .4, (k) => { u.roll = Math.PI * (1 + k); u.lift = Math.sin(k * Math.PI) * 1.1; }); acts.settle(u); u.lift = 0; u.paddle = 1; u.sp.sq.kick(-8); G.sound.play('boing', { gain: .7 }); u.mood('dizzy', 1.1); if (u.hats.length < 4 && G.rng.chance(.5)) { u.wear('hat_pants'); pl.saveHats?.(u); } yield .9; u.go(u.home.x, u.home.z, 3); yield () => !u.goal; u.yawTo = .85; } },
  donut: { c: '#ff9ecb', *go(G, u, pl) { // disco
    try { u.mood('sassy', 1); G.sound.play('whoosh', { gain: .5 }); pl.disco?.(true); const beat = 60 / 112; yield .4; let n = 0; const K = ['classic', 'squeak', 'squeak', 'classic', 'squeak', 'question', 'squeak', 'classic'];
    for (const v of G.actors) v.danceTo = 1; for (let b = 0; b < 20; b++) { if (b % 2 === 0) G.sound.play('kick', { gain: .9 }); else G.sound.play(b % 4 === 1 ? 'clap' : 'snare', { gain: .6 }); G.sound.play('hat', { gain: .35, delay: beat / 2 }); if (b % 2 === 0) { const v = G.actors[(b / 2) % G.actors.length]; v.toot(K[(b / 2) % 8], { size: .3, pitch: [1, 1.12, 1.26, 1.5, 1.26, 1.12, 1, .84][(b / 2) % 8], hop: false }); } for (const v of G.actors) { v.sp.sq.kick(b % 2 ? 2.4 : -2.4); if (b % 8 === 6) { v.yawTo += TAU; v.yaw += 0; v.spinT = .5; } v.mood('grin', .9); } pl.discoBeat?.(b); n++; yield beat; }
    for (const v of G.actors) { v.danceTo = 0; v.jump(3); } G.sound.play('tada', { gain: .5 }); yield .5; } finally { for (const v of G.actors) v.danceTo = 0; pl.disco?.(false); } } },
  cheese: { c: '#ffd35a', *go(G, u, pl) { // silent but deadly
    try { u.mood('sassy', 2); u.hyAdd = .5; u.tootColor = C('#d9cf3a'); G.sound.hush?.(true); u.toot('airy', { size: .8, mood: false, bubbles: .2 }); yield wait(G, 1.5, () => { u.bum(A); if (Math.random() < .5) G.fx.puff(A, 1, Math.random() < .5 ? C('#dccf36') : C('#a9b02c'), .5, 1.2, V3(-Math.sin(u.yaw) * 1.5, .5, .6)); }); u.hyAdd = 0; yield .3; pl.stink?.(); for (const v of G.actors) if (v !== u) { v.mood('yuck', 2.6); v.say('oops', { gain: .6 }); v.sp.hp.kick(-4); const s = Math.sign(v.pos.x - u.pos.x) || 1; v.go(v.pos.x + s * 1.2, v.pos.z, 4); yield .12; } yield 1.1; G.sound.hush?.(false); u.tootColor = null; u.mood('proud', 2); u.say('laugh'); yield 1; } finally { G.sound.hush?.(false); u.hyAdd = 0; u.tootColor = null; } } },
  egg: { c: '#ffeec9', *go(G, u, pl) { yield pl.layEgg(u); } },
};
const SMALL = new Set(['strawberry', 'blueberry', 'chilli', 'watermelon', 'popcorn', 'banana', 'cheese']); // these work for little ones too
export const ORDER = ['strawberry', 'blueberry', 'peas', 'egg', 'chilli', 'watermelon', 'popcorn', 'lollipop', 'banana', 'cupcake', 'icecream', 'cheese', 'donut'];

// from bubble to mouth to tummy to... the other end
export function* eat(G, u, pl) {
  try { while (u.tummy.length) {
    const names = u.tummy.splice(0, 3); let hot = C('#000000'); for (const n of names) hot.add(C(FOOD[n].c)); hot.multiplyScalar(1 / names.length);
    u.mood('chew', .9); u.chewT = .75; u.say('munch', { gain: .8 }); u.sp.hp.kick(3); for (let i = 0; i < 6; i++) { u.snout(A); G.fx.add(S.dot, A.x, A.y, A.z + .1, { s: .05, vx: (Math.random() - .5) * 2, vy: 1 + Math.random(), g: 6, life: .6, c: C(FOOD[names[0]].c) }); } yield .72; G.sound.play('gulp', { gain: .7 }); u.sp.nk.kick(-4); u.mood('happy', .5); yield .22; while (u.tummy.length && names.length < 3) names.push(u.tummy.shift());
    u.sp.belly.to = 1 + names.length * .3; u.sp.belly.kick(9); u.mood('puzzled', 1.3); u.yawTo = (u.yaw < 0 ? -1 : 1) * 1.22; G.sound.play('gurgle', { gain: .9 }); u.rumble = true; let t = 0; const T = .95; while (t < T && !u.hurry) { t += G.dt; const k = t / T; const g = .55 * Math.sin(Math.min(k * 1.6, 1) * 1.57) * (.75 + .25 * Math.sin(t * 24)); u.U.uTum.value.copy(hot).multiplyScalar(g); u.sp.belly.kick(Math.sin(t * 22) * 1.5); if (k > .6) u.mood('strain', .4); u.sp.sq.to = -.12 * k; yield 0.0001; }
    u.rumble = false; u.hurry = false; u.U.uTum.value.setRGB(0, 0, 0); u.sp.belly.to = 0; u.sp.belly.kick(-6); u.sp.sq.to = 0; 
    const star = u === pl.star; for (let i = 0; i < names.length; i++) { if (i) yield .15; if (star || SMALL.has(names[i])) yield FOOD[names[i]].go(G, u, pl); else { u.tootColor = C(FOOD[names[i]].c); u.jump(5); const d = u.toot(G.rng.pick(['squeak', 'question', 'whistle']), { size: .6, bubbles: 2.5 }); yield d + .2; u.tootColor = null; u.say('giggle'); } }
    if (names.length) pl.after?.(u, names); yield .15;
  } } finally { u.sp.sq.to = 0; u.sp.belly.to = 0; u.sp.nk.to = 0; u.U.uTum.value.setRGB(0, 0, 0); u.tootColor = null; u.rumble = false; u.hurry = false; }
}
