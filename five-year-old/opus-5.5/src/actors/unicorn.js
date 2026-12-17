import * as THREE from 'three';
import { toy, ENV } from '../gfx/toy.js';
import { MODELS, model } from '../gfx/models.js';
import { eyeMaterials, mouthMaterial } from '../gfx/face.js';
import { Spring, TAU, clamp, lerp, damp, smooth, angDiff } from '../core/util.js';

const C = (h) => new THREE.Color(h), V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const RAINBOW = ['#ff5d73', '#ff9a3d', '#ffd64a', '#5fd47a', '#42c0ee', '#7c83f5', '#c274ee'];
export const LOOKS = [
  { coat: '#fff6ec', belly: '#ffeadf', hoof: '#ffc93c', horn: '#ffd35c', iris: '#8a4fff', hair: RAINBOW },
  { coat: '#ffc9b8', belly: '#ffe6d6', hoof: '#ff6f61', horn: '#fff0c2', iris: '#1aa7a0', hair: ['#ff5d73', '#ff8b6b', '#ffb36b', '#ff5d73', '#ff8b6b', '#ffb36b', '#ff5d73'] },
  { coat: '#fff0a8', belly: '#fffbe0', hoof: '#ff9f3f', horn: '#ff9ecb', iris: '#d2601a', hair: ['#ff9a3d', '#ffc23d', '#ffe27a', '#ff9a3d', '#ffc23d', '#ffe27a', '#ff9a3d'] },
  { coat: '#bff0cf', belly: '#e8fbe6', hoof: '#2fb58a', horn: '#fff3b0', iris: '#178a5a', hair: ['#36bf7a', '#7adf8f', '#c8f06a', '#36bf7a', '#7adf8f', '#c8f06a', '#36bf7a'] },
  { coat: '#bfe6fb', belly: '#ecf9ff', hoof: '#3a8fe0', horn: '#ffffff', iris: '#1c6fd6', hair: ['#2f8df0', '#4cc4f5', '#9be8f2', '#2f8df0', '#4cc4f5', '#9be8f2', '#2f8df0'] },
  { coat: '#d9ccff', belly: '#f3ecff', hoof: '#7457d8', horn: '#ffd35c', iris: '#6a35d8', hair: ['#6a5bf0', '#9b7bff', '#d8a0ff', '#6a5bf0', '#9b7bff', '#d8a0ff', '#6a5bf0'] },
  { coat: '#ffc6e2', belly: '#ffeaf5', hoof: '#e0479a', horn: '#b6f0ff', iris: '#c22c86', hair: ['#f0479a', '#ff7fc0', '#ffc0de', '#f0479a', '#ff7fc0', '#ffc0de', '#f0479a'] },
];
export const DYES = {
  rainbow: RAINBOW, rose: LOOKS[6].hair, sea: ['#12b5b0', '#39d7c9', '#a6f5e0', '#12b5b0', '#39d7c9', '#a6f5e0', '#12b5b0'], sun: LOOKS[2].hair, grape: LOOKS[5].hair, leaf: LOOKS[3].hair, sky: LOOKS[4].hair,
};

// lock: bone, four points in the rest pose, thickness, flatness
const LOCKS = [
  [3, [.07, 2.00, .54], [.30, 2.30, .72], [.56, 2.10, .86], [.62, 1.70, .80], .145, .8],
  [3, [-.07, 2.00, .54], [-.28, 2.28, .70], [-.52, 2.14, .84], [-.60, 1.82, .82], .13, .8],
  [3, [0, 2.02, .42], [.02, 2.34, .34], [.18, 2.36, .02], [.30, 2.02, -.16], .165, .8],
  [3, [0, 1.94, .20], [-.06, 2.22, -.04], [-.28, 2.02, -.26], [-.36, 1.62, -.22], .175, .8],
  [3, [0, 1.76, .06], [.08, 1.98, -.22], [.32, 1.72, -.34], [.40, 1.32, -.18], .175, .8],
  [2, [0, 1.50, .06], [-.06, 1.70, -.26], [-.30, 1.46, -.34], [-.40, 1.08, -.12], .165, .8],
  [2, [0, 1.30, .04], [.08, 1.46, -.24], [.30, 1.28, -.30], [.40, .96, -.06], .145, .8],
  [0, [0, 1.10, -.78], [.00, 1.62, -1.02], [.02, 1.66, -1.62], [.04, 1.02, -1.62], .20, .85],
  [0, [.05, 1.06, -.80], [.14, 1.48, -1.04], [.26, 1.34, -1.56], [.22, .70, -1.46], .19, .85],
  [0, [-.05, 1.06, -.80], [-.14, 1.48, -1.04], [-.26, 1.34, -1.56], [-.22, .70, -1.46], .19, .85],
  [0, [.03, 1.02, -.80], [.10, 1.30, -1.00], [.14, 1.08, -1.40], [.12, .40, -1.28], .17, .85],
  [0, [-.03, 1.02, -.80], [-.10, 1.30, -1.00], [-.14, 1.08, -1.40], [-.12, .40, -1.28], .17, .85],
].map(([b, a, c, d, e, r, f]) => ({ b, p: [a, c, d, e], r, f }));
const HCOL = [0, 6, 0, 1, 2, 3, 4, 5, 3, 1, 4, 6];

const MOODS = {
  content: { smile: .9, lid: .04 }, happy: { happy: 1, smile: 1, open: .75, blush: .9 }, grin: { happy: 1, smile: 1.1, wide: .8, blush: .7 },
  wow: { wideE: 1, oh: 1, open: .8, star: 1, smile: 0 }, strain: { lid: .95, smile: -.3, wave: 1, flush: .75, brow: -.6, wide: .3 },
  proud: { lid: .30, happy: .34, smile: 1.2, wide: 1, blush: .7, brow: .1 }, oops: { wideE: .7, smile: -.35, wide: .1, blush: 1, brow: .5 },
  puzzled: { wideE: .3, smile: -.15, wide: 0, brow: .6, lid: .1 }, love: { heart: 1, smile: 1, open: .5, blush: 1 }, dizzy: { dizzy: 1, wideE: .5, wave: 1, smile: .1, open: .25 },
  sleepy: { lid: .55, smile: .5, oh: .3, wide: 0 }, asleep: { lid: 1, smile: .7, wide: .1, oh: .3 }, yawn: { lid: .92, oh: 1, open: 1.25, smile: 0 },
  chew: { lid: .2, smile: .4, wide: .2, blush: .5 }, sing: { happy: .9, oh: .8, open: 1, smile: .3, blush: .5 }, yuck: { lid: .55, smile: -1, open: .35, brow: .8, wave: .5 }, sassy: { lid: .26, happy: .28, smile: 1.25, wide: .9, blush: .7, brow: .15 },
  squish: { wideE: 1, open: .5, wide: 1.4, smile: -.5, wave: .25, blush: 1, teeth: 1 }, cold: { wideE: .5, wave: 1, smile: -.1, teeth: 1, open: .3 }, hot: { wideE: .9, smile: -.5, open: .4, flush: 1, wave: .6 },
};
const FK = ['lid', 'happy', 'wideE', 'dizzy', 'heart', 'brow', 'star', 'smile', 'open', 'wide', 'oh', 'wave', 'teeth', 'blush', 'flush'];

const PARS = `attribute vec4 extra; varying vec4 vExtra; uniform float uPuff, uBelly, uQuake;`;
const DEFORM = `
  vExtra = extra;
  { vec3 c = vec3(0.,.84,-.16); vec3 d = transformed - c; float l = length(d); vec3 n = d/max(l,.001); float k = extra.z*smoothstep(0.,.3,uPuff);
    transformed = mix(transformed, c + n*(.52 + .60*uPuff), k); objectNormal = normalize(mix(objectNormal, n, k));
    float bm = extra.z*smoothstep(.95,.0,length(position - vec3(0.,.62,.05)));
    transformed += vec3(n.x, n.y-.25, n.z*.6)*uBelly*.22*bm;
    float rear = smoothstep(-.1,-.7,position.z)*smoothstep(.35,.6,position.y);
    transformed += objectNormal*uQuake*.035*rear*sin(uTime*88. + position.y*14. + position.x*9.); }`;
const BASE = `
  { vec3 coat = mix(uCoat, uBellyC, smoothstep(.75,.35,vObj.y)*smoothstep(.2,.5,vObj.y)*.8);
    float hd = smoothstep(1.15,1.45,vObj.y);
    coat = mix(coat, vec3(1.,.13,.06), uFlush*hd*(.35+.55*smoothstep(1.2,1.9,vObj.y+uFlush*.5)));
    vec3 pink = mix(coat*vec3(1.,.72,.74), uPink, .55);
    base = mix(coat, pink, vExtra.y); base = mix(base, vec3(1.,.36,.42), vExtra.w*(.28+.5*uBlush));
    base = mix(base, uHoof, smoothstep(.181,.172,vObj.y)); ao *= 1. - .35*smoothstep(.012,.0,abs(vObj.y-.178));
    vec2 m = vec2((vObj.z + .42)*-sign(vObj.x), vObj.y - .93)/.17; float ax = abs(m.x); m.y += .5; vec2 q = vec2(ax, m.y);
    float h = q.y+q.x>1. ? length(q-vec2(.25,.75))-.35355 : sqrt(min(dot(q-vec2(0.,1.),q-vec2(0.,1.)), dot(q-.5*max(q.x+q.y,0.),q-.5*max(q.x+q.y,0.))))*sign(q.x-q.y);
    float hm = smoothstep(.04,-.04,h)*smoothstep(.22,.34,abs(vObj.x))*step(vObj.z,-.1); base = mix(base, uMark, hm*.9);
    base = mix(base, base*base*vec3(.55,.36,.26)+vec3(.05,.025,.012), uMud*smoothstep(.16,.24,sin(vObj.x*11.+sin(vObj.y*9.)*1.5)*sin(vObj.y*10.+vObj.z*4.)*sin(vObj.z*9.+1.)+uMud*.22-.12));
    float tl = length((vObj - vec3(sign(vObj.x)*.42,.74,.02))*vec3(.6,1.,1.)); glow += uTum*smoothstep(.62,.05,tl); }`;

export class Unicorn {
  constructor(game, { look = 0, size = 1.45, voice = 1, dye = null } = {}) {
    this.game = game; this.look = look; this.size = this.full = size; this.voice = voice; this.dye = dye;
    const L = LOOKS[look], g = MODELS.uni_body, B = g.userData.bones;
    this.root = new THREE.Group(); this.root.rotation.order = 'YXZ';
    this.mat = toy({ gloss: 0.55, pars: PARS, deform: DEFORM, base: BASE,
      fpars: `varying vec4 vExtra; uniform vec3 uCoat,uBellyC,uHoof,uPink,uMark,uTum; uniform float uBlush,uFlush,uMud;`,
      uniforms: { uPuff: { value: 0 }, uBelly: { value: 0 }, uQuake: { value: 0 }, uCoat: { value: C(L.coat) }, uBellyC: { value: C(L.belly) }, uHoof: { value: C(L.hoof) }, uPink: { value: C('#ff8fa3') }, uMark: { value: C(L.hair[0]) }, uTum: { value: C('#000000') }, uBlush: { value: 0 }, uFlush: { value: 0 }, uMud: { value: 0 } } });
    this.U = this.mat.uniforms;
    this.bones = B.map(([n]) => { const b = new THREE.Bone(); b.name = n; return b; });
    this.rest = B.map(([, p, v]) => p < 0 ? V3(...v) : V3(...v).sub(V3(...B[p][2]))); this.abs = B.map(([, , v]) => V3(...v));
    B.forEach(([, p], i) => { this.bones[i].position.copy(this.rest[i]); if (p >= 0) this.bones[p].add(this.bones[i]); });
    const mesh = this.mesh = new THREE.SkinnedMesh(g, this.mat); mesh.customDepthMaterial = this.mat.userData.depth; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
    mesh.add(this.bones[0]); this.root.add(mesh); this.root.updateMatrixWorld(true);
    mesh.bind(new THREE.Skeleton(this.bones), new THREE.Matrix4());
    const head = this.bones[3], hp = this.abs[3];
    this.eyes = eyeMaterials(L.iris, this.U.uCoat.value); this.mouth = mouthMaterial();
    for (const [n, m] of [['uni_eyeL', this.eyes.L], ['uni_eyeR', this.eyes.R], ['uni_mouth', this.mouth.m]]) { const f = new THREE.Mesh(MODELS[n], m); f.position.copy(hp).negate(); f.renderOrder = 2; f.frustumCulled = false; head.add(f); }
    this.hornMat = toy({ color: L.horn, gloss: 1 }); this.horn = model('uni_horn', { mat: this.hornMat }); this.horn.position.set(0, 2.0, .70).sub(hp); this.horn.rotation.x = .42; this.horn.scale.setScalar(1.25); head.add(this.horn);
    this.hatSpot = new THREE.Group(); this.hatSpot.position.set(0, 2.03, .47).sub(hp); this.hatSpot.rotation.x = -.06; head.add(this.hatSpot); this.hats = [];
    this.hairC = []; this.setHair(dye ? DYES[dye] : L.hair, true);
    this.locks = LOCKS.map((l) => ({ l, o: l.p.map((p) => V3(...p).sub(this.abs[l.b])), p: l.p.map(() => V3()), v: l.p.map(() => V3()), init: false }));

    this.pos = V3(); this.lift = 0; this.vy = 0; this.yaw = 0.7; this.yawTo = 0.7; this.pitch = 0; this.roll = 0; this.s3 = V3(1, 1, 1); this.squashZ = 1;
    this.sp = { sq: new Spring(0, 260, 11), bp: new Spring(0, 110, 11), br: new Spring(0, 110, 10), hp: new Spring(0, 120, 12), hy: new Spring(0, 70, 13), hr: new Spring(0, 80, 10), nk: new Spring(0, 130, 11), tail: new Spring(0, 130, 11), puff: new Spring(0, 160, 12), ear: new Spring(0, 140, 8), kick: new Spring(0, 160, 12), rear: new Spring(0, 90, 11), sit: new Spring(0, 70, 13), lie: new Spring(0, 50, 13), belly: new Spring(0, 130, 9), arms: new Spring(0, 120, 11) };
    this.face = {}; for (const k of FK) this.face[k] = 0; this.face.smile = .9;
    this.moodBase = 'content'; this.moodNow = null; this.moodT = 0;
    this.blinkT = 1 + game.rng.next() * 3; this.blink = 0; this.glance = V3(); this.glanceT = 0;
    this.tootT = 0; this.tootPow = 0; this.gait = 0; this.speed = 0; this.goal = null; this.then = null; this.act = null; this.idleT = 0; this.danceAmt = 0; this.danceTo = 0; this.dancePh = game.rng.next() * TAU; this.lookPt = null; this.q = new THREE.Quaternion(); this.held = 0; this.bubbleRate = 1; this.snoreT = 0; this.alpha = 1; this.drift = null;
    this.ground = null; this.hop = 0; this.style = game.rng.int(4); this.kicks = 0;
    this.place(0, 0);
  }
  setHair(cols, now) { this.hairTo = cols.map(C); this.markTo = C(cols[0]); if (now || !this.hairC.length) { this.hairC = cols.map(C); this.U.uMark.value.copy(this.markTo); } }
  recolor(look) { const L = LOOKS[look]; this.look = look; this.U.uCoat.value.set(L.coat); this.U.uBellyC.value.set(L.belly); this.U.uHoof.value.set(L.hoof); this.hornMat.uniforms.uColor.value.set(L.horn); this.eyes.s.uIris.value.set(L.iris); this.setHair(L.hair, true); }
  place(x, z, yaw = this.yaw) { this.pos.set(x, 0, z); this.yaw = this.yawTo = yaw; this.lift = 0; this.vy = 0; this.goal = null; for (const l of this.locks) l.init = false; return this; }
  attach(scene) { scene.add(this.root); return this; }
  detach() { this.root.removeFromParent(); }

  mood(name, secs = 0) { if (secs) { this.moodNow = name; this.moodT = secs; } else { this.moodBase = name; if (this.moodT <= 0) this.moodNow = null; } return this; }
  calm() { for (const k of ['hp', 'hy', 'hr', 'nk', 'tail', 'kick', 'rear', 'sit', 'lie', 'bp', 'br', 'arms']) this.sp[k].to = 0; this.pitch = this.roll = 0; this.squashZ = 1; this.danceTo = 0; }
  // one exclusive performance at a time; a new one replaces the old
  perform(gen) { if (this.act) this.game.scripts.stop(this.act); this.act = this.game.scripts.run(gen, this.game.place); return this.act; }
  get busy() { return !!this.act && !this.act.done; }
  jump(v = 4) { if (this.lift < .02) this.sp.sq.kick(-4); this.vy = v * Math.sqrt(this.size / 1.45); this.lift = Math.max(this.lift, .03); return this; }
  go(x, z, speed = 3, then = null) { this.goal = V3(x, 0, z); this.run = speed; this.then = then; return this; }

  // local rest-pose point -> world
  point(x, y, z, out = V3()) { const p = 1 + .85 * this.sp.puff.v * (z < -.3 || y < .9 ? 1 : .4); out.set(x * this.size * this.s3.x, (y - .5) * this.size * this.s3.y, z * p * this.size * this.s3.z).applyQuaternion(this.q); out.x += this.pos.x; out.y += this.pos.y + this.lift + .5 * this.size; out.z += this.pos.z; return out; }
  bum(out) { return this.point(0, .86 - this.sp.lie.v * .4, -.92, out); }
  headAt(out = V3()) { const l = this.sp.lie.v, s = this.sp.sit.v; return this.point(0, 1.55 - l * .62 + s * .02 + this.sp.puff.v * .35, .55 + this.sp.puff.v * .5, out); }
  belly(out = V3()) { return this.point(0, .82 - this.sp.lie.v * .35, -.1, out); }
  snout(out) { return this.point(0, 1.3 - this.sp.lie.v * .62, 1.15, out); }

  // the important verb
  toot(kind = 'classic', { size = .5, gain = 1, bubbles = 1, pitch = 1, mood = true, hop = true, color = null } = {}) {
    const G = this.game, h = G.sound.toot(kind, { size, gain, pitch: this.voice * pitch, pan: G.pan(this.pos) }), d = h.duration || .5;
    this.tootT = d; this.tootPow = size; this.tootDur = d; this.bubbleRate = bubbles; this.tootColor = color;
    this.sp.sq.kick(-5 * size - 2); this.sp.tail.to = 1; this.sp.ear.kick(8);
    if (hop && this.lift < .05 && size > .3) { this.sp.kick.kick(9 * size); this.sp.bp.kick(3.4 * size); }
    if (mood) this.mood(size > .7 ? 'wow' : G.rng.pick(['happy', 'grin', 'sassy', 'proud']), d + .7);
    G.emitToot(this, size, d, bubbles); return d;
  }
  say(name, o = {}) { return this.game.sound.play(name, { pitch: lerp(1, this.voice, .75), pan: this.game.pan(this.pos), ...o }); }

  wear(name) { // hats pile up
    const m = model(name), n = this.hats.length; const h = { name, m, sp: new Spring(-1.2, 180, 9), y: 0, tilt: (this.game.rng.next() - .5) * .22, off: 0, fly: null }; h.sp.to = 0;
    if (name === 'hat_beanie') { h.blades = model('hat_blades'); h.blades.position.y = .46; m.add(h.blades); }
    this.hatSpot.add(m); this.hats.push(h); this.sp.sq.kick(-3); this.sp.hp.kick(2); this.stackHats(); return h;
  }
  stackHats() { let y = 0; this.hats.forEach((h, i) => { h.y = y; const b = MODELS[h.name]?.boundingBox; y += b ? Math.min((b.max.y) * .62, .62) : .4; }); }
  dropHats() { const l = this.hats; this.hats = []; for (const h of l) { h.m.removeFromParent(); } return l.map((h) => h.name); }

  step(dt) {
    const G = this.game, s = this.sp, rng = G.rng;
    // whatever interrupted a performance, nobody is ever left in the air, invisible or upside down
    if (!this.busy && !G.place?.flies && (this.flying || this.hidden || this.roll || this.squashZ !== 1)) { this.lost = (this.lost || 0) + dt; if (this.lost > 1) { this.lost = 0; this.flying = this.hidden = false; this.pitch = this.roll = 0; this.squashZ = 1; this.vy = -.01; s.arms.to = s.sit.to = 0; } } else this.lost = 0;
    // feet
    if (this.goal) {
      const dx = this.goal.x - this.pos.x, dz = this.goal.z - this.pos.z, d = Math.hypot(dx, dz);
      if (d < .12) { this.goal = null; this.speed = 0; const t = this.then; this.then = null; if (t) t(); }
      else { const v = this.run * clamp(d * 1.2, .35, 1); this.speed = damp(this.speed, v, 8, dt); const m = Math.min(this.speed * dt, d); this.pos.x += dx / d * m; this.pos.z += dz / d * m; this.yawTo = Math.atan2(dx, dz); }
    } else this.speed = damp(this.speed, 0, 12, dt);
    this.yaw += angDiff(this.yaw, this.yawTo) * (1 - Math.exp(-dt * (this.goal ? 9 : 6)));
    const gy = this.ground ? this.ground(this.pos.x, this.pos.z) : 0; this.pos.y = gy;
    if (!this.flying) {
      if (this.vy !== 0 || this.lift > 0) { this.vy -= 15 * dt; this.lift += this.vy * dt; if (this.lift <= 0) { const hit = this.vy; this.lift = 0; this.vy = 0; s.sq.kick(Math.max(hit * .9, -8)); if (hit < -2.5) { G.fx?.dust(this.pos, this.size); G.sound.play('salute', { gain: .35, pan: G.pan(this.pos), pitch: 1.1 }); } } }
    }
    this.gait += this.speed * dt * 4.6 / this.size;
    if (this.tootT > 0) { this.tootT -= dt; if (this.tootT <= 0) { s.tail.to = 0; } }
    for (const k in s) s[k].step(dt);
    if (s.puff.v < 0) s.puff.v = 0;
    if (this.moodT > 0) { this.moodT -= dt; if (this.moodT <= 0) this.moodNow = null; }
    this.q.setFromEuler(E.set(this.pitch, this.yaw, this.roll, 'YXZ'));
    this.danceAmt = damp(this.danceAmt, this.danceTo, 4, dt);
    if (this.moodBase === 'asleep' && !this.mute) { this.snoreT -= dt; if (this.snoreT <= 0) { this.snoreT = 4.2 + rng.next() * 2.5; if (G.place?.snores !== false) { this.say('snore', { gain: .22 }); s.sq.kick(1.4); } } }
    if (!G.fast) this.pose(dt);
  }

  pose(dt) {
    const G = this.game, s = this.sp, t = G.time, B = this.bones, R = this.rest, st = this.style, puff = s.puff.v, lie = s.lie.v, sit = s.sit.v;
    const beat = G.sound.beat || 0, da = this.danceAmt, bt = (beat + st * .5 * 0) * Math.PI;
    const moving = clamp(this.speed / 2), ph = this.gait;
    const breathe = Math.sin(t * (this.moodBase === 'asleep' ? 1.5 : 2.4) + this.dancePh) * (this.moodBase === 'asleep' ? .035 : .014);
    let sq = s.sq.v + breathe + da * .10 * Math.sin(beat * TAU) * -1; sq = clamp(sq, -.5, .55);
    const fz = this.squashZ < .8 ? 1.16 : 1; this.s3.set((1 - sq * .42) * fz, (1 + sq) * (2 - fz), (1 - sq * .42) * this.squashZ);
    const hopY = Math.abs(Math.sin(ph)) * .16 * moving * this.size + da * Math.abs(Math.sin(beat * Math.PI)) * .16 * this.size;
    this.root.position.set(this.pos.x, this.pos.y + this.lift + hopY, this.pos.z);
    this.root.quaternion.copy(this.q); this.root.scale.copy(this.s3).multiplyScalar(this.size);
    // spinning and tumbling happen round the middle, not the hooves
    if (this.pitch || this.roll) { W.set(0, .9 * this.size, 0); this.root.position.y += W.y; W.applyQuaternion(this.q); this.root.position.sub(W); }

    const swing = Math.sin(ph) * .75 * moving, sw2 = Math.sin(ph + Math.PI * .85) * .75 * moving, ds = da * Math.sin(beat * Math.PI) * .0;
    const quake = this.tootT > 0 ? this.tootPow * clamp(this.tootT * 6) : 0, qs = Math.sin(t * 70) * quake;
    // body
    B[0].position.copy(R[0]); B[0].position.y += -lie * .36 - sit * .30 + puff * .28; B[0].rotation.set(s.bp.v * .5 - sit * .62 + Math.sin(ph * 2) * .05 * moving + s.rear.v * -.55 - s.kick.v * .0, da * Math.sin(bt) * .16, s.br.v + qs * .03 + da * .12 * Math.sin(bt));
    if (s.rear.v > 0) B[0].position.y += s.rear.v * .05;
    B[1].position.copy(R[1]); B[1].rotation.set(s.bp.v * .3 + sit * .16, 0, 0);
    B[2].position.copy(R[2]); B[2].position.y += s.nk.v * .12 + puff * .22 - lie * .02; B[2].position.z += puff * .40; B[2].rotation.set(s.hp.v * .35 + sit * .34 + s.rear.v * .25 + lie * .30 + Math.sin(ph * 2 + .6) * .06 * moving, s.hy.v * .35, s.hr.v * .3);
    B[3].position.copy(R[3]); B[3].position.y += s.nk.v * .10 - lie * .06; B[3].rotation.set(s.hp.v * .65 + sit * .18 + s.rear.v * .25 - lie * .22 + Math.sin(ph * 2 + 1.2) * .05 * moving + da * Math.sin(beat * TAU) * .10, s.hy.v * .65, s.hr.v * .7 + da * Math.sin(bt + .4) * .2 + qs * .015);
    const tw = Math.max(0, Math.sin(t * 1.3 + this.dancePh * 3) - .96) * 14 * Math.sin(t * 40);
    B[4].position.copy(R[4]); B[4].rotation.set(0, 0, -s.ear.v * .12 + tw * .2 - this.earDroop()); B[5].position.copy(R[5]); B[5].rotation.set(0, 0, s.ear.v * .12 + this.earDroop());
    // legs
    const kick = Math.max(s.kick.v, 0), out = puff * .9;
    const leg = (i, sx, sz, r) => { const p = B[i].position.copy(R[i]); p.x += sx * puff * .42; p.z += sz * puff * .34; p.y += -puff * .30 + lie * .02; B[i].rotation.set(r, 0, sx * out); };
    const fly = this.flying ? 1 : 0, pad = fly * Math.sin(t * 16) * .5 * (this.paddle ?? 1);
    const fl = -s.rear.v * .9 - s.arms.v * 1.2, air = clamp(this.lift * .6) * (1 - fly);
    leg(6, 1, 1, swing + fl - air * .6 + pad - lie * 1.35 + sit * .42); leg(7, -1, 1, sw2 + fl - air * .6 - pad - lie * 1.35 + sit * .42);
    leg(8, 1, -1, -sw2 + kick * 1.1 + air * .7 - pad * .8 - sit * 1.0 - lie * 1.2 + s.rear.v * .5); leg(9, -1, -1, -swing + kick * 1.1 + air * .7 + pad * .8 - sit * 1.0 - lie * 1.2 + s.rear.v * .5);
    for (const [i, r] of [[10, swing], [11, sw2], [12, -sw2], [13, -swing]]) { B[i].position.copy(R[i]); B[i].rotation.set((i < 12 ? Math.max(r, 0) * .9 + s.arms.v * .5 + s.rear.v * .6 - lie * .25 : Math.max(-r, 0) * .7 + kick * .4 - lie * .3) + air * .3, 0, 0); }
    const U = this.U; U.uPuff.value = puff; U.uBelly.value = s.belly.v; U.uQuake.value = quake;

    // face
    const M = MOODS[this.moodNow || this.moodBase] || MOODS.content, F = this.face;
    for (const k of FK) F[k] = damp(F[k], M[k] || 0, k === 'lid' ? 14 : 16, dt);
    if (puff > .12) { F.wideE = Math.max(F.wideE, clamp(puff)); F.open *= .2; F.happy *= .3; }
    this.blinkT -= dt; if (this.blinkT < 0) { this.blinkT = 1.6 + Math.random() * 3.4; this.blink = 1; } this.blink = Math.max(0, this.blink - dt * 6.5);
    const bl = Math.sin(Math.min(this.blink, 1) * Math.PI);
    const e = this.eyes.s; e.uLid.value = Math.max(F.lid, bl * (1 - F.happy)); e.uHappy.value = F.happy; e.uWide.value = F.wideE; e.uDizzy.value = F.dizzy; e.uHeart.value = F.heart; e.uBrow.value = F.brow; e.uStar.value = F.star;
    const m = this.mouth.s; let op = F.open; if (this.chewT > 0) { this.chewT -= dt; op = .12 + .4 * Math.abs(Math.sin(t * 13)); }
    if (this.singT > 0) { this.singT -= dt; op = Math.max(op, .9 * clamp(this.singT * 8)); m.uOh.value = .8; } else m.uOh.value = F.oh;
    m.uSmile.value = F.smile; m.uOpen.value = op; m.uWideM.value = F.wide; m.uWave.value = F.wave; m.uTeeth.value = F.teeth;
    U.uBlush.value = F.blush; U.uFlush.value = F.flush;
    // attention: her finger first, then the player, sometimes the world
    this.glanceT -= dt; if (this.glanceT < 0) { this.glanceT = .8 + Math.random() * 2.2; const a = Math.random(); if (a < .55) this.glance.copy(G.camera.position); else this.glance.set(this.pos.x + (Math.random() - .5) * 8, Math.random() * 3.5, this.pos.z + 3 + Math.random() * 3); }
    const L = this.lookPt || (G.finger && !this.ignoreFinger ? G.finger : this.glance); this.headAt(W); const dx = L.x - W.x, dy = L.y - W.y, dz = L.z - W.z;
    const ya = angDiff(this.yaw, Math.atan2(dx, dz)), pa = Math.atan2(dy, Math.hypot(dx, dz));
    const free = this.moodBase === 'asleep' || this.flying ? 0 : 1, mx = 1.25;
    s.hy.to = free * clamp(ya, -mx, mx) * .72 + (this.hyAdd || 0); s.hp.to = free * clamp(-pa * .5, -.45, .4) + (this.hpAdd || 0);
    const ex = clamp((ya - s.hy.v) * 1.1, -1, 1) * free, ey = clamp(pa * 1.2 + s.hp.v * .6, -1, 1) * free;
    e.uLook.value.x = damp(e.uLook.value.x, ex, 18, dt); e.uLook.value.y = damp(e.uLook.value.y, ey, 18, dt);

    for (let i = 0; i < this.hairC.length; i++) this.hairC[i].lerp(this.hairTo[i % this.hairTo.length], 1 - Math.exp(-dt * 2.2)); U.uMark.value.lerp(this.markTo, 1 - Math.exp(-dt * 2));
    for (const h of this.hats) { h.sp.step(dt); h.m.position.y = h.y + Math.max(-h.sp.v, 0) * 1.6; const j = h.y; h.m.rotation.z = h.tilt + s.hr.v * .1 - s.hr.s * .02 * (1 + j) - s.br.s * .01; h.m.rotation.x = -s.hp.s * .02 * (1 + j); h.m.scale.set(1 + h.sp.s * .02, 1 - h.sp.s * .02, 1 + h.sp.s * .02); if (h.blades) h.blades.rotation.y += dt * (4 + this.speed * 8 + (this.lift > .05 ? 30 : 0)); }
    if (this.horn.userData.g) { this.horn.userData.g = Math.max(0, this.horn.userData.g - dt * 1.4); const g = this.horn.userData.g; this.hornMat.uniforms.uGlow.value.setRGB(g * .9, g * .7, g * .5); }
    this.root.updateMatrixWorld(true);
    this.hairStep(dt);
  }
  earDroop() { return this.moodBase === 'asleep' || this.moodNow === 'sleepy' ? .5 : this.moodNow === 'oops' ? .7 : 0; }
  hairStep(dt) {
    const H = this.game.hair; if (!this.root.parent) return; dt = Math.min(dt, 1 / 30);
    const scale = this.size, hats = this.hats.length;
    REF.set(1, 0, 0).applyQuaternion(this.q);
    const tl = this.sp.tail.v;
    this.locks.forEach((K, n) => {
      const M = this.bones[K.l.b].matrixWorld, tail = n >= 7;
      for (let i = 0; i < 4; i++) {
        W.copy(K.o[i]); if (tail) { W.z -= this.sp.puff.v * .34; if (i) { W.y += tl * (.28 * i); W.x *= 1 + tl * .9 * i; W.z += tl * .10 * i; } }
        if (hats && !tail && n >= 2 && n < 4 && i) W.y -= .16 * i;
        W.applyMatrix4(M); const p = K.p[i], v = K.v[i];
        if (!K.init || i === 0 || p.distanceToSquared(W) > 9 * scale * scale) { p.copy(W); v.set(0, 0, 0); continue; }
        const k = [0, 260, 130, 80][i], d = [0, 15, 9, 6.5][i];
        for (let h = 0; h < 2; h++) { const q = dt / 2; v.x += ((W.x - p.x) * k - v.x * d) * q; v.y += ((W.y - p.y) * k - v.y * d) * q; v.z += ((W.z - p.z) * k - v.z * d) * q; p.addScaledVector(v, q); }
        const mx = .42 * i * scale * .4, dd = p.distanceTo(W); if (dd > mx) p.lerp(W, 1 - mx / dd);
      }
      K.init = true; const c = this.hairC[HCOL[n] % this.hairC.length], c2 = this.hairC[(HCOL[n] + 1) % this.hairC.length];
      H.lock(K.p, REF, K.l.r * scale, K.l.f, c, c2);
    });
  }
}
const E = new THREE.Euler(), W = V3(), REF = V3();
