// Paints the workbench once, on the GPU: oak planks, stains, and the spilled flour trail.
import * as THREE from 'three';
import { NOISE } from './noise';
import { PATHS } from '../sim/data';

export const REGION = { x0: -7, z0: -2.7, w: 36, h: 21.6 };

function trailField(): THREE.DataTexture {
  // r: distance to trail A∪shared, g: distance to the crack's own branch, b: distance along (for streaks)
  const W = 720, H = 432, d = new Float32Array(W * H * 4);
  const A = PATHS[0], B = PATHS[1];
  const near = (P: typeof A, x: number, y: number, iMax: number) => { let m = 1e9, at = 0; for (let i = 0; i < iMax; i += 3) { const q = (P.x[i] - x) ** 2 + (P.y[i] - y) ** 2; if (q < m) { m = q; at = i; } } return [Math.sqrt(m), at * 0.05]; };
  const bEnd = Math.floor(6.2 / 0.05);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = REGION.x0 + (i + 0.5) / W * REGION.w, y = REGION.z0 + (j + 0.5) / H * REGION.h, o = (j * W + i) * 4;
    const a = near(A, x, y, A.n), b = near(B, x, y, bEnd);
    d[o] = a[0]; d[o + 1] = b[0]; d[o + 2] = a[1]; d[o + 3] = 1;
  }
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat, THREE.FloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

const COMMON = /* glsl */`
precision highp float; varying vec2 vUv; uniform sampler2D uField; uniform vec4 uReg; uniform float uCrack;
${NOISE}
struct S{vec3 col;float h;float rough;float flour;};
float grain(vec2 p,float id){ // long fibres along x, bent around a knot or two
  vec2 k=vec2(h11(id*3.7)*30.-5.,.0+(h11(id*9.1)-.5)*1.4); vec2 q=p-k; float r=length(q*vec2(.55,1.6));
  float bend=exp(-r*r*1.3)*1.3; float y=p.y+sign(q.y)*bend*.45;
  float a=fbm(vec2(p.x*.35+id*17.,y*7.+id*31.)); float rings=sin((y*9.+a*7.+fbm3(vec2(p.x*.12,y*1.2)+id)*9.)*2.2)*.5+.5;
  float fib=fbm(vec2(p.x*2.2+id*5.,y*70.)); return rings*.55+fib*.45+exp(-r*r*9.)*.9;
}
S table(vec2 w){
  S s; float ph=2.35; float row=floor(w.y/ph+.13); float y=w.y-(row-.13)*ph-ph*.5; // plank local
  float shift=h11(row+3.)*9.; float col=floor((w.x+shift)/15.); float id=row*7.+col*13.+2.; float xl=mod(w.x+shift,15.);
  float g=grain(vec2(w.x,y),id);
  vec3 dark=vec3(.030,.0155,.0085),mid=vec3(.092,.047,.0235),lite=vec3(.165,.091,.046);
  float tone=.72+.5*h11(id*1.7);
  s.col=mix(dark,mid,smoothstep(.1,.75,g))*tone; s.col=mix(s.col,lite*tone,smoothstep(.62,1.05,g)*.5);
  float wear=fbm(w*.33+4.); s.col*=.72+.62*wear;
  s.h=g*.035; s.rough=.46+.22*g-.12*wear;
  // seams
  float e=min(ph*.5-abs(y),min(xl,15.-xl)); float seam=smoothstep(.055,.0,e-.015*vn(w*3.)); s.col*=1.-.9*seam; s.h-=seam*.16; s.rough=mix(s.rough,.95,seam);
  // scratches and knife marks
  for(int i=0;i<3;i++){float a=float(i)*1.1+.4; mat2 R=mat2(cos(a),-sin(a),sin(a),cos(a)); vec2 q=R*w*vec2(.8,.8)+float(i)*9.; vec2 c=floor(q*vec2(.5,9.)); float hh=h21(c+float(i)*5.); float ln=smoothstep(.12,.0,abs(fract(q.y*9.)-.5))*step(.982,hh)*(.4+.6*h21(c+9.))*smoothstep(0.,.2,fract(q.x*.5))*smoothstep(1.,.6,fract(q.x*.5)); s.col+=ln*vec3(.05,.03,.018); s.h-=ln*.02;}
  // old ring stains from a hundred years of jars
  for(int i=0;i<9;i++){vec2 c=vec2(h11(float(i)*2.3+1.)*30.-3.,h11(float(i)*5.1+2.)*16.-1.); float r=.45+h11(float(i)*7.7)*.35; float d=abs(length(w-c)-r); float ring=smoothstep(.06,.0,d+.03*vn(w*6.))*(.3+.7*vn(w*2.+float(i))); s.col*=1.-.45*ring; s.rough-=ring*.12;}
  // candle wax and oil spots
  float oil=smoothstep(.66,.8,fbm(w*.55+21.)); s.col*=1.-.28*oil; s.rough-=.16*oil;
  // ── flour
  vec4 f=texture2D(uField,(w-uReg.xy)/uReg.zw); float edge=(fbm(w*2.3)-.5)*.34+(fbm3(w*9.)-.5)*.13;
  float da=f.r+edge, db=f.g+edge*1.25+(1.-uCrack)*.36;
  float a=smoothstep(.56,.40,da); float b=smoothstep(.54,.36,db)*mix(.34,1.,uCrack); float m=max(a,b);
  float dust=max(exp(-max(da-.4,0.)*3.6),exp(-max(db-.4,0.)*3.9)*mix(.25,1.,uCrack)); 
  float speck=smoothstep(.62,.95,vn(w*26.)*.6+vn(w*55.)*.5)*dust*1.1; float veil=dust*(.30+.45*fbm(w*3.2+9.));
  float fl=clamp(max(m,max(speck*.8,veil*.62)),0.,1.);
  float lumps=fbm(w*5.)*.6+fbm3(w*17.)*.4; float swirl=fbm(vec2(f.b*1.6,f.r*7.)+w*.3);
  vec3 flour=mix(vec3(.50,.435,.34),vec3(.80,.735,.62),smoothstep(.25,.75,lumps*.55+swirl*.5)); 
  flour*=.86+.2*smoothstep(0.,.35,da*-1.+.5);
  s.col=mix(s.col,flour,fl); s.h=mix(s.h,.07+lumps*.085+.05*smoothstep(.5,.2,min(da,db)),m); s.h+=speck*.03; s.rough=mix(s.rough,.97,fl); s.flour=m;
  return s;
}
`;
const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';

export class TableBake {
  private rt: THREE.WebGLRenderTarget; normal: THREE.WebGLRenderTarget; get albedo() { return this.rt.textures[0]; }
  private field = trailField(); private quad: THREE.Mesh; private scene = new THREE.Scene(); private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private paint: THREE.ShaderMaterial; private bump: THREE.ShaderMaterial;
  private w: number; private h: number;
  constructor(private r: THREE.WebGLRenderer, width = 5120) {
    const w = this.w = Math.min(width, r.capabilities.maxTextureSize), h = this.h = Math.round(w * REGION.h / REGION.w);
    this.rt = new THREE.WebGLRenderTarget(w, h, { count: 2, type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); const [al, ht] = this.rt.textures; al.generateMipmaps = true; al.anisotropy = 12; ht.type = THREE.HalfFloatType; ht.format = THREE.RGFormat; ht.minFilter = THREE.LinearFilter;
    this.normal = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); this.normal.texture.anisotropy = 12;
    const vs = VS.replace('varying vec2 vUv', 'out vec2 vUv');
    this.paint = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: 'layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;\n' + COMMON.replace('varying vec2 vUv', 'in vec2 vUv').replaceAll('texture2D', 'texture') + 'void main(){ S s=table(uReg.xy+vUv*uReg.zw); o0=vec4(sqrt(clamp(s.col,0.,1.)),s.flour); o1=vec4(s.h,s.rough,0.,1.); }', uniforms: { uField: { value: this.field }, uReg: { value: new THREE.Vector4(REGION.x0, REGION.z0, REGION.w, REGION.h) }, uCrack: { value: 0 } }, depthTest: false, depthWrite: false });
    this.bump = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: `varying vec2 vUv;uniform sampler2D t;uniform vec2 px;uniform float k;void main(){ float l=texture2D(t,vUv-vec2(px.x,0.)).r,r=texture2D(t,vUv+vec2(px.x,0.)).r,d=texture2D(t,vUv-vec2(0.,px.y)).r,u=texture2D(t,vUv+vec2(0.,px.y)).r;vec3 n=normalize(vec3((l-r)*k*.5,(d-u)*k*.5,1.)); gl_FragColor=vec4(n*.5+.5,texture2D(t,vUv).g); }`, uniforms: { t: { value: this.rt.textures[1] }, px: { value: new THREE.Vector2(1 / w, 1 / h) }, k: { value: w / REGION.w } }, depthTest: false, depthWrite: false });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.paint); this.quad.frustumCulled = false; this.scene.add(this.quad);
  }
  async ready() { for (const m of [this.paint, this.bump]) { this.quad.material = m; await this.r.compileAsync(this.scene, this.cam); } }
  /** paint one rectangle (table units), in tiles small enough that no driver chokes on them */
  private tiles(x0: number, z0: number, x1: number, z1: number, size: number): number[][] {
    const px = (x: number) => Math.round((x - REGION.x0) / REGION.w * this.w), pz = (z: number) => Math.round((z - REGION.z0) / REGION.h * this.h), out: number[][] = []; const a = Math.max(0, px(x0)), b = Math.min(this.w, px(x1)), c = Math.max(0, pz(z0)), d = Math.min(this.h, pz(z1));
    for (let y = c; y < d; y += size) for (let x = a; x < b; x += size) out.push([x, y, Math.min(size, b - x), Math.min(size, d - y)]); return out;
  }
  private draw(m: THREE.ShaderMaterial, rt: THREE.WebGLRenderTarget, t: number[], last: boolean) {
    const old = this.r.getRenderTarget(), ac = this.r.autoClear; this.r.autoClear = false; for (const q of rt.textures) { q.userData.mip ??= q.generateMipmaps; q.generateMipmaps = q.userData.mip && last; } this.quad.material = m; rt.scissorTest = true; rt.scissor.set(t[0], t[1], t[2], t[3]); this.r.setRenderTarget(rt); this.r.render(this.scene, this.cam); for (const q of rt.textures) q.generateMipmaps = q.userData.mip; this.r.setRenderTarget(old); this.r.autoClear = ac;
  }
  /** the whole table, a few tiles at a time */
  async run(crack: number) {
    this.paint.uniforms.uCrack.value = crack; const ts = this.tiles(REGION.x0, REGION.z0, REGION.x0 + REGION.w, REGION.z0 + REGION.h, 1024); let n = 0;
    for (const [m, rt] of [[this.paint, this.rt], [this.bump, this.normal]] as [THREE.ShaderMaterial, THREE.WebGLRenderTarget][]) for (let i = 0; i < ts.length; i++) { this.draw(m, rt, ts[i], i === ts.length - 1); if (++n % 4 === 0) await new Promise(r => setTimeout(r, 0)); }
  }
  /** only the strip below the crack, at once */
  strip(crack: number) {
    this.paint.uniforms.uCrack.value = crack; const ts = this.tiles(7.6, REGION.z0, 12.4, 4.6, 1024); for (const [m, rt] of [[this.paint, this.rt], [this.bump, this.normal]] as [THREE.ShaderMaterial, THREE.WebGLRenderTarget][]) ts.forEach((t, i) => this.draw(m, rt, t, i === ts.length - 1));
  }
}
