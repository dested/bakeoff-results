// Hills, grass and flowers.
import * as THREE from 'three';
import { toy, plain } from './toy.js';
import { MODELS } from './models.js';
import { Rng, smooth, clamp } from '../core/util.js';

export const hill = (x, z) => {
  const back = smooth(-4.5, -15, z), side = smooth(8, 17, Math.abs(x)) * smooth(6, -3, z);
  let h = back * (1.1 + .9 * Math.sin(x * .16 + 1.2) + .7 * Math.sin(x * .07 - z * .09));
  const g = (cx, cz, r, a) => a * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2 * 1.4) / (r * r));
  h += g(-15, -24, 10, 4.2) + g(11, -32, 12, 3.4) + g(-34, -38, 16, 9) + g(34, -42, 18, 10) + g(0, -46, 15, 5) + side * .9;
  h -= smooth(5, 9, z) * .0;
  return h;
};
export class Land {
  constructor(group, { seed = 7, snow = true } = {}) {
    const xs = [], zs = []; for (let i = 0; i <= 100; i++) { const t = i / 50 - 1; xs.push(Math.sign(t) * (Math.abs(t) * 16 + Math.abs(t) ** 3 * 54)); } for (let i = 0; i <= 80; i++) { const t = i / 80; zs.push(14 - t * 26 - t * t * t * 62); }
    const P = [], I = []; for (const z of zs) for (const x of xs) P.push(x, hill(x, z), z); const W = xs.length; for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i; I.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); plain(g);
    this.U = { uSnow: { value: 0 }, uDry: { value: 0 } };
    this.mat = toy({ gloss: .0, rim: .12, uniforms: this.U, fpars: `uniform float uSnow, uDry; 
vec2 g2(vec2 p){ p = vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))); return -1.+2.*fract(sin(p)*43758.5453); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.); return .5+.72*mix(mix(dot(g2(i),f),dot(g2(i+vec2(1,0)),f-vec2(1,0)),u.x),mix(dot(g2(i+vec2(0,1)),f-vec2(0,1)),dot(g2(i+vec2(1,1)),f-vec2(1,1)),u.x),u.y); }
float fb(vec2 p){ mat2 m = mat2(.80,.60,-.60,.80); float a = ns(p); p = m*p*2.03+7.1; a += ns(p)*.5; p = m*p*2.01+3.7; a += ns(p)*.25; return a/1.75; }`,
      base: `{ vec2 w = vWorld.xz; float n = fb(w*.42), far = smoothstep(-8.,-46.,w.y);
        vec3 g1 = vec3(.115,.46,.16), g2 = vec3(.32,.66,.13), g3 = vec3(.05,.36,.24);
        base = mix(g1, g2, smoothstep(.36,.66,n)); base = mix(base, g3, smoothstep(.56,.34,fb(w*.13+9.))*.6);
        float st = sin(w.x*.8 + sin(w.y*.22)*2.2 + w.y*.42); base *= 1. + .07*smoothstep(-.2,.2,st)*(1.-far*.6);
        base = mix(base, vec3(.16,.50,.44), far*.5); base = mix(base, base*vec3(1.35,.95,.65), uDry);
        float path = w.x - (.4 + 2.6*sin(w.y*.14+.5) - w.y*.20 - 1.4); float pw = mix(1.15,.95,far); float pe = abs(path) + (fb(w*2.1)-.5)*.5; float on = smoothstep(pw,pw-.14,pe)*smoothstep(-3.4,-6.8,w.y); base = mix(base, mix(vec3(.80,.55,.33), vec3(.90,.68,.45), fb(w*2.)), on); base *= 1. - .25*smoothstep(.12,.0,abs(pe-pw+.02))*smoothstep(-3.4,-6.8,w.y);
        base *= .90 + .20*fb(w*5.); float cs = smoothstep(.50,.66, fb(w*.06 + vec2(uTime*.03,0.))); base *= 1. - .20*cs;
        base = mix(base, vec3(.80,.88,.98), uSnow*smoothstep(.15,.5, fb(w*.9)*.5+uSnow*.8)); glow += 0.; }` });
    const m = this.mesh = new THREE.Mesh(g, this.mat); m.receiveShadow = true; group.add(m);
    const R = new Rng(seed), sway = { deform: `{ vec3 ip = instanceMatrix[3].xyz; float k = position.y*position.y*1.3; transformed.x += (sin(uTime*1.7 + ip.x*.8 + ip.z*.5)*.10 + sin(uTime*3.1+ip.x*2.)*.03)*k; transformed.z += sin(uTime*1.3+ip.x)*.04*k; }` };
    const scatter = (name, n, fn, opt) => { const src = MODELS[name]; if (!src) return; const ge = new THREE.InstancedBufferGeometry(); for (const k in src.attributes) ge.setAttribute(k, src.attributes[k]); ge.setIndex(src.index); const it = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); ge.setAttribute('itint', it);
      const im = new THREE.InstancedMesh(ge, toy({ gloss: .2, instTint: true, ...opt, ...sway }), n); im.customDepthMaterial = undefined; im.receiveShadow = true; im.castShadow = false; im.frustumCulled = false; const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
      for (let i = 0; i < n; i++) { const o = fn(i); v.set(o.x, hill(o.x, o.z) - .02, o.z); q.setFromEuler(e.set(0, R.next() * 6.3, 0)); s.setScalar(o.s); im.setMatrixAt(i, M.compose(v, q, s)); c.set(o.c); it.setXYZ(i, c.r, c.g, c.b); } group.add(im); return im; };
    const spot = (zmin, zmax, gap) => { let x, z; do { z = R.range(zmin, zmax); x = R.range(-9 - Math.max(0, -z) * .9, 9 + Math.max(0, -z) * .9); } while (Math.abs(x) < gap && z > -2.4 && z < 3.2); return { x, z }; };
    scatter('grass', 300, () => { const p = spot(-16, 4.6, 2.6); return { ...p, s: R.range(.7, 1.35), c: R.pick(['#8ee07c', '#6fd07a', '#b4ea7c', '#5cc488']) }; }, {});
    const pet = ['#ff8fb8', '#ffd25e', '#ffffff', '#b99bff', '#ff8a70', '#8fd0ff']; let k = 0;
    for (const f of ['flower_daisy', 'flower_tulip', 'flower_bell', 'flower_sun']) { k++; scatter(f, 26, () => { const p = spot(-15, 4.2, 3.2); return { ...p, s: R.range(.75, 1.25), c: R.pick(pet) }; }, { mask: true }); }
  }
}
// flowers that spring up wherever she touches the ground
export class Garden {
  constructor(game, group, n = 48) {
    this.game = game; this.list = []; this.n = n; this.kinds = ['flower_daisy', 'flower_tulip', 'flower_bell', 'flower_sun'].map((name) => { const src = MODELS[name] || new THREE.BufferGeometry(), ge = new THREE.InstancedBufferGeometry(); for (const k in src.attributes) ge.setAttribute(k, src.attributes[k]); ge.setIndex(src.index || []); const it = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); ge.setAttribute('itint', it); const im = new THREE.InstancedMesh(ge, toy({ gloss: .3, instTint: true, mask: true }), n); im.count = 0; im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; group.add(im); return { im, it }; });
  }
  grow(x, z, y = 0) { const R = this.game.rng, pal = ['#ff8fb8', '#ffd25e', '#ffffff', '#b99bff', '#ff8a70', '#8fd0ff', '#9fe6b0']; const f = { x, z, y, k: R.int(4), s: 0, v: 0, to: R.range(1.2, 1.9), rot: R.next() * 6, c: new THREE.Color(R.pick(pal)), t: 0, lean: 0, lv: 0 }; this.list.push(f); if (this.list.length > this.n) this.list.shift(); return f; }
  bump(p, pow) { for (const f of this.list) { const d = Math.hypot(f.x - p.x, f.z - p.z); if (d < 5) f.lv += (f.x > p.x ? -1 : 1) * pow * (5 - d); } }
  step(dt) { for (const f of this.list) { f.t += dt; f.v += ((f.to - f.s) * 130 - f.v * 8) * dt; f.s = Math.max(0, f.s + f.v * dt); f.lv += (-f.lean * 60 - f.lv * 4) * dt; f.lean += f.lv * dt; } }
  draw() { const c = [0, 0, 0, 0]; for (const f of this.list) { const K = this.kinds[f.k], i = c[f.k]++; K.im.setMatrixAt(i, M4.compose(v3.set(f.x, f.y, f.z), q4.setFromEuler(e3.set(.12, f.rot * .1, f.lean)), s3.set(f.s * (1 - f.v * .02), Math.max(f.s * (1 + f.v * .03), .001), f.s * (1 - f.v * .02)))); K.it.setXYZ(i, f.c.r, f.c.g, f.c.b); } this.kinds.forEach((K, i) => { K.im.count = c[i]; K.im.instanceMatrix.needsUpdate = true; K.it.needsUpdate = true; }); }
}
const M4 = new THREE.Matrix4(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(), q4 = new THREE.Quaternion(), e3 = new THREE.Euler();
