// Lens: depth of field, bloom, grade. Written out by hand so each pass earns its place.
import * as THREE from 'three';
const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
export class Post {
  scene: THREE.WebGLRenderTarget; private dof: THREE.WebGLRenderTarget; private chain: THREE.WebGLRenderTarget[] = [];
  private q: THREE.Mesh; private qs = new THREE.Scene(); private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private mDof: THREE.ShaderMaterial; private mDown: THREE.ShaderMaterial; private mUp: THREE.ShaderMaterial; private mOut: THREE.ShaderMaterial;
  focus = 30; aperture = 0; exposure = 1; bloom = 0.3; vignette = 1; tilt = 0.6; danger = 0; fade = 0; sat = 1; time = 0;
  constructor(private r: THREE.WebGLRenderer, samples = 4) {
    const o = { type: THREE.HalfFloatType, format: THREE.RGBAFormat } as const;
    this.scene = new THREE.WebGLRenderTarget(4, 4, { ...o, samples, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    this.dof = new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: false });
    for (let i = 0; i < 6; i++) this.chain.push(new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: false }));
    const mk = (fs: string, u: any, extra: any = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'precision highp float;varying vec2 vUv;\n' + fs, uniforms: u, depthTest: false, depthWrite: false, ...extra });
    this.mDof = mk(`uniform sampler2D t;uniform sampler2D d;uniform vec2 px;uniform float near,far,focus,ap,tilt;
      float lin(float z){float n=z*2.-1.;return 2.*near*far/(far+near-n*(far-near));}
      float coc(vec2 uv){float z=lin(texture2D(d,uv).r);float c=ap*abs(z-focus)/z*focus*.05;float ty=max(uv.y-.86,0.)*5.+max(.07-uv.y,0.)*5.;return clamp(c+ty*tilt*4.,0.,20.);}
      void main(){float c0=coc(vUv);vec3 s=texture2D(t,vUv).rgb;if(c0<.35){gl_FragColor=vec4(s,1.);return;}float w=1.;float z0=lin(texture2D(d,vUv).r);
      for(int i=1;i<40;i++){float f=float(i);float r=sqrt(f/40.)*c0;float a=f*2.39996;vec2 uv=vUv+vec2(cos(a),sin(a))*r*px;float c=coc(uv);float z=lin(texture2D(d,uv).r);float k=z>z0-.4?smoothstep(r-1.5,r+.5,max(c,c0*.6)):smoothstep(r-1.5,r+.5,c);vec3 q=texture2D(t,uv).rgb;k*=1.+min(dot(q,vec3(.3)),3.);s+=q*k;w+=k;}
      gl_FragColor=vec4(s/w,1.);}`, { t: { value: null }, d: { value: null }, px: { value: new THREE.Vector2() }, near: { value: 1 }, far: { value: 100 }, focus: { value: 30 }, ap: { value: 0 }, tilt: { value: 0 } });
    this.mDown = mk(`uniform sampler2D t;uniform vec2 px;uniform float first;
      vec3 s(vec2 o){vec3 c=texture2D(t,vUv+o*px).rgb;if(first>.5){float l=max(c.r,max(c.g,c.b));c=min(c,vec3(24.));c*=smoothstep(.75,2.2,l);}return c;}
      void main(){vec3 c=s(vec2(0))*4.+s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1));gl_FragColor=vec4(c/8.,1.);}`, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.mUp = mk(`uniform sampler2D t;uniform vec2 px;uniform float k;
      void main(){vec3 c=vec3(0);c+=texture2D(t,vUv+vec2(-2,0)*px).rgb+texture2D(t,vUv+vec2(2,0)*px).rgb+texture2D(t,vUv+vec2(0,2)*px).rgb+texture2D(t,vUv+vec2(0,-2)*px).rgb;c+=2.*(texture2D(t,vUv+vec2(-1,1)*px).rgb+texture2D(t,vUv+vec2(1,1)*px).rgb+texture2D(t,vUv+vec2(1,-1)*px).rgb+texture2D(t,vUv+vec2(-1,-1)*px).rgb);gl_FragColor=vec4(c/12.*k,1.);}`,
      { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    this.mOut = mk(`uniform sampler2D t,b;uniform float ex,bl,vg,time,danger,fade,sat,asp;uniform vec2 px;
      vec3 agx(vec3 v){const mat3 m=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);
        v=m*v;v=clamp(log2(max(v,1e-10)),-12.47393,4.026069);v=(v+12.47393)/(4.026069+12.47393);vec3 x2=v*v,x4=x2*x2;v=15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232;
        float l=dot(v,vec3(.2126,.7152,.0722));v=pow(max(v,0.),vec3(1.22));v=l+(v-l)*1.32;
        const mat3 n=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);return n*v;}
      float hh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      void main(){vec2 c=vUv-.5;float r2=dot(c*vec2(asp,1.)*.72,c*vec2(asp,1.)*.72);vec2 ca=c*r2*.0035;
        vec3 col=vec3(texture2D(t,vUv+ca).r,texture2D(t,vUv).g,texture2D(t,vUv-ca).b);col+=texture2D(b,vUv).rgb*bl;
        col*=ex*mix(1.,1./(1.+r2*2.1*vg),1.);col=mix(col,col*vec3(1.25,.5,.42),danger*smoothstep(.12,.6,r2));
        col=agx(col);float l=dot(col,vec3(.2126,.7152,.0722));col=mix(vec3(l),col,sat*1.06);col=mix(col,col*vec3(1.03,1.,.95),.6);col+=(hh(gl_FragCoord.xy+fract(time)*371.)-.5)*.018;
        col*=1.-fade;gl_FragColor=vec4(clamp(col,0.,1.),1.);}`,
      { t: { value: null }, b: { value: null }, ex: { value: 1 }, bl: { value: .5 }, vg: { value: 1 }, time: { value: 0 }, danger: { value: 0 }, fade: { value: 0 }, sat: { value: 1 }, asp: { value: 1.78 }, px: { value: new THREE.Vector2() } });
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mOut); this.q.frustumCulled = false; this.qs.add(this.q);
  }
  async ready() { await Promise.all([this.mDof, this.mDown, this.mUp, this.mOut].map(m => { const s = new THREE.Scene(), q = new THREE.Mesh(this.q.geometry, m); s.add(q); return this.r.compileAsync(s, this.cam); })); }
  size(w: number, h: number) {
    this.scene.setSize(w, h); this.dof.setSize(w, h);
    let a = w, b = h; for (const c of this.chain) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); c.setSize(a, b); }
  }
  private pass(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) { this.q.material = m; this.r.setRenderTarget(to); this.r.render(this.qs, this.cam); }
  render(scene: THREE.Scene, cam: THREE.PerspectiveCamera) {
    const r = this.r; r.setRenderTarget(this.scene); r.clear(); r.render(scene, cam);
    r.autoClear = false; const w = this.scene.width, h = this.scene.height;
    let src = this.scene.texture;
    if (this.aperture > 0.01 || this.tilt > 0.01) {
      const u = this.mDof.uniforms; u.t.value = src; u.d.value = this.scene.depthTexture; u.px.value.set(1 / w, 1 / h); u.near.value = cam.near; u.far.value = cam.far; u.focus.value = this.focus; u.ap.value = this.aperture; u.tilt.value = this.tilt;
      this.pass(this.mDof, this.dof); src = this.dof.texture;
    }
    let s: THREE.Texture = src, sw = w, sh = h;
    this.chain.forEach((c, i) => { const u = this.mDown.uniforms; u.t.value = s; u.px.value.set(1 / sw, 1 / sh); u.first.value = i ? 0 : 1; this.pass(this.mDown, c); s = c.texture; sw = c.width; sh = c.height; });
    for (let i = this.chain.length - 1; i > 0; i--) { const u = this.mUp.uniforms, c = this.chain[i]; u.t.value = c.texture; u.px.value.set(.75 / c.width, .75 / c.height); u.k.value = .82; this.pass(this.mUp, this.chain[i - 1]); }
    const u = this.mOut.uniforms; u.t.value = src; u.b.value = this.chain[0].texture; u.ex.value = this.exposure; u.bl.value = this.bloom; u.vg.value = this.vignette; u.time.value = this.time; u.danger.value = this.danger; u.fade.value = this.fade; u.sat.value = this.sat; u.asp.value = w / h;
    this.pass(this.mOut, null); r.autoClear = true;
  }
}
