// Sky, light, hills, meadow, grass, rainbow: the place itself and its times of day.
import * as THREE from 'three';
import { mood, toyMaterial } from './toy.js';
import { clamp, lerp, smooth, groundY, GROUND_GLSL, RAINBOW, makeRng, TAU } from '../util.js';

const C = (h) => new THREE.Color(h);
// 0 dawn · 1 day · 2 golden evening · 3 night
const TIMES = [
  { top: '#6f8cf2', mid: '#ffb3d2', low: '#ffe2ae', glow: '#ffd79a', sun: '#ffd2ae', sunI: 2.1, hemi: '#cbb8ff', gnd: '#98c99a', hemiI: 0.72, rim: '#ffa9c6', g1: '#3f9c6c', g2: '#7fd47a', g3: '#f4e08c', hillA: '#62c08c', hillB: '#b493e0', env: 0.45, stars: 0.0, expo: 1.0 },
  { top: '#2c9bf0', mid: '#7fd0ff', low: '#e6fbf0', glow: '#fff3c4', sun: '#fff0d2', sunI: 2.2, hemi: '#aedcff', gnd: '#9ddd8a', hemiI: 0.74, rim: '#cfeaff', g1: '#259a5c', g2: '#6fd252', g3: '#d9ef6a', hillA: '#3fb973', hillB: '#58b4e6', env: 0.48, stars: 0.0, expo: 1.0 },
  { top: '#5a48c4', mid: '#ff7fa0', low: '#ffc766', glow: '#ffb04a', sun: '#ffb070', sunI: 2.4, hemi: '#c79aff', gnd: '#c99a7a', hemiI: 0.72, rim: '#ff9a5a', g1: '#2f8f74', g2: '#7cc46a', g3: '#ffc684', hillA: '#d08a5c', hillB: '#b464c4', env: 0.5, stars: 0.12, expo: 1.0 },
  { top: '#0b0f45', mid: '#28267e', low: '#6a4aa8', glow: '#8f7dff', sun: '#9fb4ff', sunI: 1.25, hemi: '#6a78d8', gnd: '#2a3f6a', hemiI: 0.85, rim: '#7fa0ff', g1: '#1c4a66', g2: '#2f7a7c', g3: '#6fc2b0', hillA: '#2c4f7d', hillB: '#4a3f8f', env: 0.28, stars: 1.0, expo: 1.0 },
].map(t => { const o = {}; for (const k in t) o[k] = typeof t[k] === 'string' ? C(t[k]) : t[k]; return o; });

export class Env {
  constructor(renderer, quality) {
    this.scene = new THREE.Scene(); this.q = quality; this.r = renderer;
    this.cur = {}; for (const k in TIMES[0]) this.cur[k] = TIMES[0][k].isColor ? TIMES[0][k].clone() : TIMES[0][k];
    this.tod = 0; this.dim = 0; this.band = new Float32Array(7); this.flash = new Float32Array(7); this.wind = 0;
    this._light(); this._sky(); this._hills(); this._meadow(); this._grass(); this._rainbow(); this._envmap();
    this.setTime(0, true);
  }
  _light() {
    const d = this.sunLight = new THREE.DirectionalLight(0xffffff, 2.5); d.position.set(-5, 10, 8); d.castShadow = true;
    const s = this.q.shadow; d.shadow.mapSize.set(s, s); Object.assign(d.shadow.camera, { left: -10, right: 10, top: 9, bottom: -7, near: 1, far: 30 });
    d.shadow.radius = 5; d.shadow.bias = -0.0006; d.shadow.normalBias = 0.03; d.shadow.intensity = 0.72; d.target.position.set(0, 0, 0);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); this.scene.add(d, d.target, this.hemi);
    this.scene.fog = new THREE.Fog(0xffffff, 26, 135);
  }
  _envmap() { // a soft studio of coloured panels, only for reflections
    const sc = new THREE.Scene(); const mk = (c, i, w, h, p) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: C(c).multiplyScalar(i), side: 2 })); m.position.set(...p); m.lookAt(0, 0, 0); sc.add(m); };
    sc.add(new THREE.Mesh(new THREE.SphereGeometry(30, 24, 16), new THREE.ShaderMaterial({ side: 1, vertexShader: 'varying vec3 p; void main(){p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p; void main(){ float y=normalize(p).y; gl_FragColor=vec4(mix(mix(vec3(.5,.62,.42),vec3(1.,.86,.9),smoothstep(-.35,.05,y)),vec3(.45,.68,1.),smoothstep(0.,.8,y)),1.);}' })));
    mk('#ffffff', 9, 9, 5, [-8, 14, 8]); mk('#ffd9ef', 4, 5, 9, [15, 5, 6]); mk('#cfe9ff', 4, 4, 10, [-16, 4, 2]); mk('#fff4d0', 3, 12, 3, [0, 16, -8]);
    const pm = new THREE.PMREMGenerator(this.r); this.scene.environment = pm.fromScene(sc, 0.03).texture; pm.dispose();
  }
  _sky() {
    const u = this.skyU = { top: { value: C('#fff') }, mid: { value: C('#fff') }, low: { value: C('#fff') }, glow: { value: C('#fff') }, stars: { value: 0 }, uTime: mood.uTime, sunP: { value: new THREE.Vector2(0.6, 0.7) }, asp: { value: 1.4 }, horizon: { value: 0.42 }, twk: { value: 0 } };
    const m = new THREE.ShaderMaterial({
      uniforms: u, depthWrite: false, depthTest: false, fog: false,
      vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,1.,1.); }',
      fragmentShader: `varying vec2 v; uniform vec3 top,mid,low,glow; uniform float stars,uTime,asp,horizon,twk; uniform vec2 sunP; ${GROUND_GLSL}
      float fbm(vec2 p){ float a=0.,w=.5; for(int i=0;i<4;i++){ a+=w*vnoise(p); p=p*2.03+17.; w*=.5; } return a; }
      void main(){ float y=clamp((v.y-horizon)/(1.-horizon),0.,1.); vec3 c=mix(low,mid,smoothstep(0.,.42,y)); c=mix(c,top,smoothstep(.3,1.05,y));
        vec2 q=vec2(v.x*asp,v.y); float d=distance(q,vec2(sunP.x*asp,sunP.y)); c+=glow*(exp(-d*2.6)*.42+exp(-d*8.)*.25);
        float w=fbm(vec2(q.x*1.6+uTime*.008,q.y*5.2)); c=mix(c,mix(vec3(1.),low,.35),smoothstep(.5,.85,w)*.34*smoothstep(0.02,.35,y)*(1.-stars*.8));
        if(stars>.01){ for(int k=0;k<2;k++){ float s=k==0?34.:62.; vec2 g=q*s+float(k)*7.3; vec2 id=floor(g); float h=hash12(id+3.1); if(h>.88){ vec2 o=vec2(hash12(id+9.7),hash12(id+21.3))*.6+.2; float r=length(fract(g)-o); float t=.6+.4*sin(uTime*(1.+h*3.)+h*90.); c+=vec3(1.,.95,.85)*smoothstep(.15+.06*twk,0.,r)*t*stars*(k==0?1.3:.7)*(1.+twk*1.5)*smoothstep(.0,.25,y); } }
          float a=fbm(vec2(q.x*2.+uTime*.02,q.y*3.-uTime*.01)); c+=mix(vec3(.15,.75,.6),vec3(.7,.3,.9),a)*pow(a,3.)*.55*stars*smoothstep(.1,.5,y)*(1.-smoothstep(.6,1.,y)); }
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; q.renderOrder = -100; this.scene.add(q);
  }
  _hills() {
    // soft plump hills, nearest last
    this.hills = [];
    const geo = new THREE.SphereGeometry(1, 48, 32);
    const add = (x, y, z, rx, ry, rz, mix, name) => {
      const mat = toyMaterial({ rough: 0.95, env: 0.15, tint: false, rim: 0.55, snow: 1, field: true }); const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(rx, ry, rz); m.receiveShadow = false; m.userData = { ...m.userData, mix, base: [x, y, z, rx, ry, rz] };
      this.scene.add(m); this.hills.push(m); if (name) this[name] = m; return m;
    };
    add(-19, -9, -38, 17, 15.5, 8, 1.0); add(3, -11, -42, 16, 16.2, 8, 1.0); add(22, -10, -38, 18, 16, 8, 0.95);
    add(-9, -8.5, -27, 11, 12.2, 7, 0.55, 'castleHill'); add(14, -9.5, -28, 15, 13, 7, 0.6); add(-24, -9, -27, 12, 12.5, 7, 0.6);
    add(7.4, -5.4, -17.5, 7.2, 7.0, 4.5, 0.18, 'faceHill'); add(-13.5, -6.6, -17, 9, 7.6, 5, 0.22); add(21, -7, -18, 10, 8, 5, 0.25);
    // little round trees dotted over the far hills
    const rng = makeRng(5), tg = new THREE.IcosahedronGeometry(1, 3), N = 40, im = this.puffTrees = new THREE.InstancedMesh(tg, toyMaterial({ rough: 0.9, env: 0.15, tint: false, rim: 0.9, snow: 1 }), N * 3); const o = new THREE.Object3D(), c = new THREE.Color(); let n = 0, tn = 0;
    const tk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.24, 1.2, 8), toyMaterial({ rough: 0.9, env: 0.1, tint: false, color: '#9a6a58' }), N);
    const spots = [0, 2, 4, 5, 7, 8, 1];
    for (let i = 0; i < N; i++) {
      const hi = spots[i % spots.length], [hx, hy, hz, rx, ry, rz] = this.hills[hi].userData.base; const a = rng.range(-0.8, 0.8), f = rng.range(0.05, 0.5); const nx = Math.sin(a), ny = Math.cos(a) * Math.cos(f), nz = Math.sin(f) * Math.cos(a);
      const s = rng.range(0.4, 0.8) * (hz < -30 ? 1.25 : 0.8), x = hx + nx * rx, y = hy + ny * ry, z = hz + nz * rz, col = rng.pick(['#4fb477', '#6fcf8a', '#ffa7c4', '#8fd9a0', '#ffc9a0', '#b79be8', '#5fc9b0']);
      o.rotation.set(0, 0, 0); o.position.set(x, y + s * 0.35, z); o.scale.setScalar(s); o.updateMatrix(); tk.setMatrixAt(tn++, o.matrix);
      for (const [dx, dy, r] of [[0, 1.35, 1], [0.5, 2.15, 0.68], [-0.45, 2.3, 0.6]]) { o.position.set(x + dx * s, y + dy * s, z + 0.1 * r); o.scale.setScalar(s * r); o.updateMatrix(); im.setMatrixAt(n, o.matrix); c.set(col).offsetHSL(0, 0, (1 - r) * 0.12); im.setColorAt(n, c); n++; }
    }
    this.scene.add(im, tk);
  }
  _meadow() {
    const g = new THREE.PlaneGeometry(70, 34, 160, 90); g.rotateX(-Math.PI / 2); g.translate(0, 0, -3.5); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, groundY(p.getX(i), p.getZ(i))); g.computeVertexNormals();
    const u = this.gndU = { g1: { value: C('#fff') }, g2: { value: C('#fff') }, g3: { value: C('#fff') }, uSnow: mood.uSnow, uTime: mood.uTime, uPond: { value: new THREE.Vector4(4, 2.4, 1, 0) } };
    const m = new THREE.MeshStandardMaterial({ roughness: 0.95, envMapIntensity: 0.12 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u, { uRim: mood.uRim });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform vec3 g1,g2,g3,uRim; uniform float uSnow,uTime; ${GROUND_GLSL}`)
        .replace('#include <color_fragment>', `float n=vnoise(vW.xz*.55)*.6+vnoise(vW.xz*1.7)*.4; diffuseColor.rgb=mix(g1,g2,.25+n*.55); diffuseColor.rgb=mix(diffuseColor.rgb,g2,smoothstep(-4.,-14.,vW.z)*.6);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.66,.86),uSnow*smoothstep(.1,.5,n+uSnow*.4));`)
        .replace('#include <opaque_fragment>', 'outgoingLight += uRim*pow(1.-saturate(dot(normalize(normal),normalize(vViewPosition))),5.)*.3;\n#include <opaque_fragment>');
    };
    const mesh = this.ground = new THREE.Mesh(g, m); mesh.receiveShadow = true; this.scene.add(mesh);
  }
  _grass() {
    const N = this.q.grass; this.pushers = Array.from({ length: 10 }, () => new THREE.Vector4(0, 0, 0.001, 0)); this.blasts = Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 99, 0)); this.blastI = 0;
    const g = new THREE.InstancedBufferGeometry(); const w = 0.05;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-w, 0, 0, w, 0, 0, -w * 0.85, 0.5, 0, w * 0.85, 0.5, 0, -w * 0.4, 0.86, 0, w * 0.4, 0.86, 0, 0, 1, 0]), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(21).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5, 4, 5, 6]);
    const a = new Float32Array(N * 4), rng = makeRng(9);
    for (let i = 0; i < N; i++) { const t = Math.pow(rng(), 0.8); const z = lerp(8.5, -13, t), hw = 5.5 + (9 - z) * 0.62; a[i * 4] = rng.range(-hw, hw); a[i * 4 + 1] = z; a[i * 4 + 2] = rng() * TAU; a[i * 4 + 3] = rng.range(0.6, 1.25); }
    g.setAttribute('inst', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = N; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 100);
    const m = new THREE.MeshLambertMaterial({ side: 2 }); this.grassU = { ...this.gndU, uPush: { value: this.pushers }, uBlast: { value: this.blasts }, uWind: { value: 0 }, uDense: { value: this.q.grassSize }, uTall: { value: this.q.grassTall } };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.grassU);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 inst; uniform float uTime,uWind,uDense,uTall; uniform vec4 uPush[10]; uniform vec4 uBlast[4]; uniform vec4 uPond; varying float vH; varying float vN; varying float vZ; ${GROUND_GLSL}`)
        .replace('#include <begin_vertex>', `
float t=position.y; vec2 b=inst.xy; float gn=vnoise(b*.55)*.6+vnoise(b*1.7)*.4; float hgt=(.2+.2*gn)*inst.w*uTall;
vec2 pd=(b-uPond.xy)/vec2(1.5,1.); hgt*=smoothstep(uPond.z*.86,uPond.z*1.12,length(pd));
float ca=cos(inst.z),sa=sin(inst.z); vec3 transformed=vec3(position.x*ca*uDense, t*hgt, position.x*sa*uDense);
vec2 bend=vec2(sin(uTime*1.3+b.x*.6+b.y*.35)*.35+sin(uTime*2.7+b.x*1.9)*.12, cos(uTime*1.1+b.x*.4-b.y*.7)*.18)*(.5+uWind);
bend+=vec2(cos(inst.z*3.),sin(inst.z*5.))*.28;
for(int i=0;i<10;i++){ vec2 d=b-uPush[i].xy; float l=length(d); float f=uPush[i].w*smoothstep(uPush[i].z,uPush[i].z*.15,l); bend+=d/(l+.05)*f*2.4; transformed.y*=1.-.55*f; }
for(int i=0;i<4;i++){ vec2 d=b-uBlast[i].xy; float l=length(d); float f=uBlast[i].w*exp(-pow((l-uBlast[i].z*7.)*1.1,2.))*exp(-uBlast[i].z*1.4); bend+=d/(l+.05)*f*3.; }
float bl=length(bend); transformed.xz+=bend*t*t*hgt; transformed.y-=min(bl*bl*.22,.75)*t*t*hgt; transformed.xz+=b; transformed.y+=groundY(b)-.015; vH=t; vN=gn; vZ=b.y;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH; varying float vN; varying float vZ; uniform vec3 g1,g2,g3; uniform float uSnow;')
        .replace('#include <color_fragment>', `vec3 bc=mix(g1,g2,.25+vN*.55); bc=mix(bc,g2,smoothstep(-4.,-14.,vZ)*.6); diffuseColor.rgb=mix(bc*.82,mix(g2,g3,.06+.4*vN),vH*vH*.9); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.6,.7,.9),uSnow*smoothstep(.2,.7,vH+vN*.4));`)
        .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;');
    };
    const mesh = this.grass = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; this.scene.add(mesh);
  }
  _rainbow() {
    const g = new THREE.PlaneGeometry(1, 1, 96, 1); // bent into an arch in the shader
    const u = this.rbU = { band: { value: this.band }, flash: { value: this.flash }, cols: { value: RAINBOW.map(C) }, uTime: mood.uTime, night: { value: 0 }, wob: { value: 0 }, all: { value: 0 } };
    const m = new THREE.ShaderMaterial({
      uniforms: u, transparent: true, depthWrite: false, fog: false,
      vertexShader: 'varying vec2 v; uniform float wob,uTime; void main(){ v=uv; float a=3.14159265*(1.-uv.x); float r=mix(.74,1.,uv.y)*(1.+wob*.03*sin(uTime*14.+a*5.)); gl_Position=projectionMatrix*modelViewMatrix*vec4(cos(a)*r,sin(a)*r,0.,1.); }',
      fragmentShader: `varying vec2 v; uniform float band[7]; uniform float flash[7]; uniform vec3 cols[7]; uniform float uTime,night,all;
      void main(){ float f=(1.-v.y)*7.; int i=int(clamp(floor(f),0.,6.)); float fr=fract(f); float fill=band[i],fl=flash[i];
        vec3 c=cols[i]; int j=int(clamp(floor(f)+(fr>.5?1.:-1.),0.,6.)); float e=smoothstep(.36,.5,abs(fr-.5)); bool same=band[j]>.99&&fill>.99; if(same) c=mix(c,cols[j],e*.5);
        float tip=fill-v.x; float on=smoothstep(0.,.012,tip); float glowTip=exp(-abs(tip)*38.)*step(.001,fill)*step(fill,.999);
        float edge=same?1.:smoothstep(.5,.4,abs(fr-.5)); float outer=smoothstep(0.,.05,v.y)*smoothstep(1.,.95,v.y); 
        float ghost=.13*(1.-on); float a=(on*(.82+.1*sin(uTime*1.5+v.x*9.+f))+ghost+glowTip)*edge*outer*smoothstep(0.,.07,v.x)*smoothstep(1.,.93,v.x);
        vec3 col=mix(vec3(1.),c,.15+.85*on); col=mix(col,vec3(1.),glowTip*.7+fl*.6); col*=1.+fl*1.4+all*(.35+.3*sin(v.x*26.-uTime*6.))+night*.1; a*=1.-night*.72;
        gl_FragColor=vec4(col,a*.9);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
    const mesh = this.rainbow = new THREE.Mesh(g, m); mesh.position.set(0, -1, -22); mesh.scale.setScalar(9); mesh.frustumCulled = false; mesh.renderOrder = -50; this.scene.add(mesh);
  }
  blast(x, z, power) { const b = this.blasts[this.blastI++ % 4]; b.set(x, z, 0, power); this.wind = Math.min(2.5, this.wind + power * 0.8); }
  setTime(t, force) {
    this.tod = t; if (!force && Math.abs(t - (this._t ?? -9)) < 0.002 && Math.abs(this.dim - this._d) < 0.002) return; this._t = t; this._d = this.dim;
    const i = Math.min(2, Math.floor(t)), f = clamp(t - i), a = TIMES[i], b = TIMES[i + 1], c = this.cur;
    for (const k in a) if (a[k].isColor) c[k].lerpColors(a[k], b[k], f); else c[k] = lerp(a[k], b[k], f);
    const D = 1 - this.dim * 0.55, u = this.skyU; for (const k of ['top', 'mid', 'low', 'glow']) u[k].value.copy(c[k]).multiplyScalar(D); u.stars.value = c.stars;
    this.sunLight.color.copy(c.sun); this.sunLight.intensity = c.sunI * D; this.hemi.color.copy(c.hemi); this.hemi.groundColor.copy(c.gnd); this.hemi.intensity = c.hemiI * D; this.scene.environmentIntensity = c.env * D;
    this.scene.fog.color.copy(c.low).lerp(c.mid, 0.7).multiplyScalar(D);
    mood.uRim.value.copy(c.rim).multiplyScalar(0.75 * D); mood.uSky.value.copy(c.hemi).multiplyScalar(D); mood.uBounce.value.copy(c.gnd).multiplyScalar(D);
    this.gndU.g1.value.copy(c.g1); this.gndU.g2.value.copy(c.g2); this.gndU.g3.value.copy(c.g3); this.rbU.night.value = smooth(2.3, 3, t);
    for (const h of this.hills) h.material.color.copy(c.hillA).lerp(c.hillB, h.userData.mix).lerp(c.low, h.userData.mix * 0.25);
    this.puffTrees.material.color.setRGB(1, 1, 1).lerp(c.hillB, 0.35).multiplyScalar(t > 2 ? lerp(1, 0.45, t - 2) : 1);
  }
  update(dt) {
    mood.uTime.value += dt; for (const b of this.blasts) b.z += dt; this.wind *= Math.exp(-dt * 1.3); this.grassU.uWind.value = this.wind;
    for (let i = 0; i < 7; i++) this.flash[i] *= Math.exp(-dt * 1.6); this.rbU.wob.value *= Math.exp(-dt * 2.5); this.rbU.all.value *= Math.exp(-dt * 0.5);
  }
}
