import * as THREE from 'three';
import { ENV } from './toy.js';
const C = (h) => new THREE.Color(h);

// Times of day. Everything on screen is lit from these numbers.
export const LIGHTS = {
  morning: { top: '#5fb9ee', mid: '#a9e0f2', low: '#ffe9cf', sun: '#fff0d2', sunI: 1.18, dir: [-5, 8, 7], ambTop: '#b4d6f5', ambBot: '#a892b8', fog: '#cfeaf0', stars: 0, rim: '#fff0da', glow: '#fff3c9', sunAt: [-.62, .70], expo: 1 },
  noon: { top: '#3fa6ea', mid: '#8fd6f4', low: '#f3f6dc', sun: '#fff6e2', sunI: 1.24, dir: [-3, 10, 7], ambTop: '#b8dcf8', ambBot: '#a294b8', fog: '#c6e9f2', stars: 0, rim: '#ffffff', glow: '#fffbe0', sunAt: [-.2, .84], expo: 1 },
  golden: { top: '#6f9fe0', mid: '#f3c6b8', low: '#ffd08a', sun: '#ffd09a', sunI: 1.28, dir: [4, 6, 7], ambTop: '#c9bfe8', ambBot: '#b48aa6', fog: '#f6cfb4', stars: 0, rim: '#ffd9a0', glow: '#ffdf9a', sunAt: [.60, .55], expo: 1 },
  sunset: { top: '#5a58b8', mid: '#e58fb0', low: '#ffb072', sun: '#ffae86', sunI: 1.12, dir: [5, 4.2, 7], ambTop: '#b39be0', ambBot: '#9c6a9c', fog: '#e8a3ae', stars: .35, rim: '#ffb98a', glow: '#ffbe7a', sunAt: [.66, .30], expo: 1 },
  night: { top: '#15164a', mid: '#34318a', low: '#7b62c4', sun: '#a9b8ff', sunI: .62, dir: [-4, 8, 6], ambTop: '#6f78d8', ambBot: '#4a3a80', fog: '#4b48a0', stars: 1, rim: '#b9b4ff', glow: '#cfd4ff', sunAt: [-.5, .7], expo: 1 },
  bath: { top: '#63cfd6', mid: '#b6ecec', low: '#fff0dc', sun: '#fff2dc', sunI: 1.16, dir: [-5, 8, 7], ambTop: '#bfe6f2', ambBot: '#b096bb', fog: '#cdeeed', stars: 0, rim: '#ffffff', glow: '#ffffff', sunAt: [-.7, .8], expo: 1 },
  sky: { top: '#3d8fe6', mid: '#8fcdf7', low: '#ffd9dc', sun: '#fff0d8', sunI: 1.2, dir: [-5, 8, 7], ambTop: '#c2dcff', ambBot: '#bf9ccb', fog: '#cfe4fa', stars: .0, rim: '#ffffff', glow: '#fff0cc', sunAt: [-.7, .75], expo: 1 },
  stage: { top: '#27235f', mid: '#7c4bb0', low: '#ff9ea0', sun: '#ffe2c0', sunI: 1.16, dir: [-4, 9, 9], ambTop: '#a99be8', ambBot: '#8a5c96', fog: '#8a5fb4', stars: .8, rim: '#ffd0e0', glow: '#ffc9a0', sunAt: [0, .1], expo: 1 },
  bed: { top: '#0f1140', mid: '#2b2a78', low: '#5a4fae', sun: '#a6b4ff', sunI: .52, dir: [-5, 8, 5], ambTop: '#5f69cc', ambBot: '#4a3878', fog: '#34327e', stars: 1, rim: '#b4b0ff', glow: '#cfd8ff', sunAt: [-.5, .72], expo: 1 },
  dark: { top: '#080a28', mid: '#141546', low: '#2a2866', sun: '#8f9cf0', sunI: .30, dir: [-5, 8, 5], ambTop: '#3c4498', ambBot: '#2c2454', fog: '#1c1c54', stars: 1, rim: '#8f8cdc', glow: '#aab4f0', sunAt: [-.5, .72], expo: .85 },
};

export class Sky {
  constructor(scene) {
    this.U = { uTop: { value: C('#5fb9ee') }, uMid: { value: C('#a9e0f2') }, uLow: { value: C('#ffe9cf') }, uGlowC: { value: C('#fff3c9') }, uStars: { value: 0 }, uSunAt: { value: new THREE.Vector2(-.6, .7) }, uTime: ENV.uTime, uAsp: { value: 1.4 }, uHor: { value: -.1 }, uScroll: { value: 0 } };
    const m = new THREE.ShaderMaterial({ uniforms: this.U, depthTest: false, depthWrite: false,
      vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = vec4(position.xy, 1., 1.); }`,
      fragmentShader: `varying vec2 vP; uniform vec3 uTop,uMid,uLow,uGlowC; uniform float uStars,uTime,uAsp,uHor,uScroll; uniform vec2 uSunAt;
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
void main(){
  float y = (vP.y - uHor)/(1.-uHor); vec2 a = vec2(vP.x*uAsp, vP.y);
  float soft = (ns(vec2(a.x*.9 + uScroll*.2, a.y*2.2)+uTime*.01)-.5)*.10;
  y += soft;
  vec3 c = mix(uLow, uMid, smoothstep(-.02,.42,y)); c = mix(c, uTop, smoothstep(.30,1.05,y));
  float d = length(a - vec2(uSunAt.x*uAsp, uSunAt.y)); c += uGlowC*(exp(-d*2.4)*.22 + exp(-d*7.)*.22);
  if (uStars > .01) { vec2 q = a*14. + vec2(uScroll,0.); 
    for (int k=0;k<2;k++){ vec2 g = floor(q), f = fract(q)-.5; float r = h2(g+float(k)*17.); vec2 o = (vec2(h2(g+3.1),h2(g+7.7))-.5)*.7; float tw = .55+.45*sin(uTime*(1.+r*3.)+r*40.);
      float s = length(f-o); float b = step(.80,r)*tw*(smoothstep(.10*r,.0,s)+.35*exp(-s*9.)); c += vec3(1.,.95,.85)*b*uStars*smoothstep(.0,.5,y); q = q*1.9+5.; } 
    float au = ns(vec2(a.x*1.6-uTime*.03, 1.3))*.9; float band = exp(-pow((a.y-.35-au*.35)*3.2,2.))*(.5+.5*ns(vec2(a.x*9.,uTime*.15))); c += mix(vec3(.15,.75,.65),vec3(.75,.3,.8),smoothstep(.2,.8,y+.2*sin(a.x*2.)))*band*.16*uStars; }
  c += (h2(gl_FragCoord.xy)-.5)/255.;
  gl_FragColor = vec4(c,1.);
  #include <colorspace_fragment>
}` });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = -100; scene.add(this.mesh);
    this.light = new THREE.DirectionalLight('#fff', 1); this.light.castShadow = true; const s = this.light.shadow; s.mapSize.set(2048, 2048); s.radius = 3.2; s.normalBias = .035; s.bias = -.0004; scene.add(this.light, this.light.target);
    this.from = null; this.t = 1; this.cur = this.read(LIGHTS.morning); this.apply(this.cur); this.area(0, 2, 0, 9);
  }
  area(x, y, z, r) { this.focus = [x, y, z, r]; const c = this.light.shadow.camera; c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 60; c.updateProjectionMatrix(); }
  read(p) { const o = {}; for (const k in p) o[k] = typeof p[k] === 'string' ? C(p[k]) : Array.isArray(p[k]) ? p[k].slice() : p[k]; return o; }
  set(name, secs = 2) { this.name = name; this.from = this.copy(this.cur); this.to = this.read(LIGHTS[name]); this.t = secs > 0 ? 0 : 1; this.secs = secs || 1; if (secs <= 0) { this.cur = this.copy(this.to); this.apply(this.cur); } }
  copy(p) { const o = {}; for (const k in p) o[k] = p[k].isColor ? p[k].clone() : Array.isArray(p[k]) ? p[k].slice() : p[k]; return o; }
  blend(a, b, t) { const o = this.cur; for (const k in b) { if (b[k].isColor) o[k].lerpColors(a[k], b[k], t); else if (Array.isArray(b[k])) o[k] = b[k].map((v, i) => a[k][i] + (v - a[k][i]) * t); else o[k] = a[k] + (b[k] - a[k]) * t; } }
  apply(p) {
    const U = this.U; U.uTop.value.copy(p.top); U.uMid.value.copy(p.mid); U.uLow.value.copy(p.low); U.uGlowC.value.copy(p.glow); U.uStars.value = p.stars; U.uSunAt.value.set(...p.sunAt);
    this.light.color.copy(p.sun); this.light.intensity = p.sunI * .80 * (this.boost ?? 1); ENV.uAmbTop.value.copy(p.ambTop); ENV.uAmbBot.value.copy(p.ambBot); ENV.uFogCol.value.copy(p.fog); ENV.uRim.value.copy(p.rim); ENV.uExpo.value = p.expo;
    ENV.uAmbTop.value.multiplyScalar(.56); ENV.uAmbBot.value.multiplyScalar(.54); ENV.uFaceSun.value.copy(p.sun).multiplyScalar(p.sunI * 1.5); ENV.uAmbTopRaw = p.ambTop;
  }
  step(dt) {
    if (this.t < 1) { this.t = Math.min(1, this.t + dt / this.secs); const t = this.t * this.t * (3 - 2 * this.t); this.blend(this.from, this.to, t); this.apply(this.cur); }
    const [x, y, z] = this.focus, d = this.cur.dir, l = Math.hypot(...d); this.light.target.position.set(x, y, z); this.light.position.set(x + d[0] / l * 28, y + d[1] / l * 28, z + d[2] / l * 28);
  }
}
