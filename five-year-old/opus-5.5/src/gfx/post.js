// A little glow, a soft vignette, and the giant bubble that carries her between places.
import * as THREE from 'three';
const tri = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); return g; };
const VS = `varying vec2 vUv; void main(){ vUv = position.xy*.5+.5; gl_Position = vec4(position.xy,0.,1.); }`;
const WIPE = `uniform vec4 uW; uniform float uPopT, uTime, uAsp; // centre, radius, hole
vec4 wipe(vec2 uv){ if (uW.z <= 0.) return vec4(0.); vec2 p = (uv*2.-1.)*vec2(uAsp,1.), c = uW.xy*vec2(uAsp,1.); float ang = atan(p.y-c.y,p.x-c.x); float d = length(p-c), R = uW.z*(1.+.018*sin(ang*5.+uTime*6.)+.012*sin(ang*3.-uTime*4.));
  float aa = .006; float in_ = smoothstep(R+aa,R-aa,d); if (in_ <= 0.) return vec4(0.); float k = clamp(d/R,0.,1.), f = pow(k,3.);
  float sw = sin(p.y*3.2+sin(p.x*2.4+uTime*1.1)*1.4+uTime*.8)*.5 + sin(p.x*3.-p.y*2.+uTime*.9)*.3; vec3 film = .5+.5*cos(6.2831*(k*1.2+sw*.28+uTime*.08+vec3(0.,.33,.67)));
  vec3 col = mix(vec3(1.), film, .42+.4*f); float a = mix(uW.w, 1., f*.9*(1.-uW.w)); 
  float hi = smoothstep(.16,.08,length((p-c)/R-vec2(-.45,.55))*(1.+.4*sin(ang*2.))); col += hi*.8; a = max(a, hi);
  if (uPopT > 0.) { vec2 q = p - vec2(.15*uAsp,.1); float h = length(q), an = atan(q.y,q.x); float hole = uPopT*(1.+.10*sin(an*7.)+.06*sin(an*13.+2.)); a *= smoothstep(hole-.0,hole+.10,h); float lip = smoothstep(.16,.0,abs(h-hole-.08)); col = mix(col, vec3(1.), lip*.8); }
  return vec4(min(col,1.1), a*in_); }`;

export class Post {
  constructor(r) {
    this.r = r; this.on = true; this.scene = new THREE.Scene(); this.cam = new THREE.Camera(); this.q = new THREE.Mesh(tri()); this.q.frustumCulled = false; this.scene.add(this.q);
    const o = { type: THREE.HalfFloatType, depthBuffer: false }; this.main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); this.lv = [0, 1, 2, 3, 4].map(() => new THREE.WebGLRenderTarget(4, 4, o)); this.up = [0, 1, 2, 3].map(() => new THREE.WebGLRenderTarget(4, 4, o));
    const mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
    const u = this.W = { uW: { value: new THREE.Vector4(0, 0, 0, 0) }, uPopT: { value: 0 }, uTime: { value: 0 }, uAsp: { value: 1.4 }, uDim: { value: 0 }, uFlash: { value: 0 } };
    this.down = mk(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first; void main(){ vec3 s = vec3(0.); for(int i=-1;i<=1;i+=2) for(int j=-1;j<=1;j+=2) s += texture2D(t, vUv+vec2(i,j)*px).rgb; s = s*.2+texture2D(t,vUv).rgb*.2; if(first>.5){ float l = max(s.r,max(s.g,s.b)); s *= smoothstep(.90,1.15,l); } gl_FragColor = vec4(min(s,vec3(4.)),1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.upm = mk(`varying vec2 vUv; uniform sampler2D t, b; uniform vec2 px; void main(){ vec3 s = texture2D(t,vUv).rgb*4.; s += (texture2D(t,vUv+vec2(px.x,0.)).rgb+texture2D(t,vUv-vec2(px.x,0.)).rgb+texture2D(t,vUv+vec2(0.,px.y)).rgb+texture2D(t,vUv-vec2(0.,px.y)).rgb)*2.; s += texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+vec2(px.x,-px.y)).rgb+texture2D(t,vUv+vec2(-px.x,px.y)).rgb; gl_FragColor = vec4(s/16.*.85+texture2D(b,vUv).rgb,1.); }`, { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() } });
    this.mix = mk(`varying vec2 vUv; uniform sampler2D t, b; uniform float uDim, uFlash; ${WIPE}
float h(vec2 p){ return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5); }
void main(){ vec3 c = texture2D(t,vUv).rgb; c += texture2D(b,vUv).rgb*.20; vec2 q = vUv*2.-1.; c *= 1.-.16*smoothstep(.75,1.75,dot(q,q)); c = mix(c, vec3(.004,.004,.02), uDim); vec4 w = wipe(vUv); c = mix(c, w.rgb, w.a); c += uFlash; gl_FragColor = vec4(c,1.);
#include <colorspace_fragment>
gl_FragColor.rgb += (h(gl_FragCoord.xy)-.5)/255.; }`, { t: { value: null }, b: { value: null }, ...u });
    this.over = mk(`varying vec2 vUv; uniform float uDim, uFlash; ${WIPE}
void main(){ vec4 w = wipe(vUv); vec3 c = mix(vec3(.004,.004,.02), w.rgb, w.a); float a = max(w.a, uDim); if (a < .003) discard; gl_FragColor = vec4(c, a);
#include <colorspace_fragment>
}`, { ...u }); this.over.transparent = true;
  }
  size(w, h) { this.main.setSize(w, h); this.W.uAsp.value = w / h; let x = w, y = h; this.lv.forEach((l, i) => { x = Math.max(2, x >> 1); y = Math.max(2, y >> 1); l.setSize(x, y); if (i < 4) this.up[i].setSize(x, y); }); }
  pass(m, t) { this.q.material = m; this.r.setRenderTarget(t); this.r.render(this.scene, this.cam); }
  render(scene, cam) {
    const r = this.r;
    if (!this.on) { r.setRenderTarget(null); r.render(scene, cam); const W = this.W; if (W.uW.value.z > 0 || W.uDim.value > 0) { r.autoClear = false; this.pass(this.over, null); r.autoClear = true; } return; }
    r.setRenderTarget(this.main); r.render(scene, cam);
    let src = this.main; this.lv.forEach((l, i) => { const u = this.down.uniforms; u.t.value = src.texture; u.px.value.set(.75 / src.width, .75 / src.height); u.first.value = i === 0 ? 1 : 0; this.pass(this.down, l); src = l; });
    for (let i = 3; i >= 0; i--) { const u = this.upm.uniforms; u.t.value = src.texture; u.b.value = this.lv[i].texture; u.px.value.set(1 / src.width, 1 / src.height); this.pass(this.upm, this.up[i]); src = this.up[i]; }
    this.mix.uniforms.t.value = this.main.texture; this.mix.uniforms.b.value = this.up[0].texture; this.pass(this.mix, null);
  }
}
