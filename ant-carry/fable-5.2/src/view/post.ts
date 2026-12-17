/** Final image: depth of field, gentle glow, tone curve, grain. */
import * as THREE from 'three';

export class Post {
  private target: THREE.WebGLRenderTarget;
  private small: THREE.WebGLRenderTarget[];
  private quad: THREE.Mesh;
  private scene = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private final: THREE.ShaderMaterial;
  private blur: THREE.ShaderMaterial;

  constructor(private renderer: THREE.WebGLRenderer) {
    const opt = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.target = new THREE.WebGLRenderTarget(4, 4, { ...opt, samples: 4 });
    this.target.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.small = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { ...opt, depthBuffer: false }));
    const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    this.blur = new THREE.ShaderMaterial({
      uniforms: { t: { value: null }, d: { value: new THREE.Vector2() }, cut: { value: 0 } }, vertexShader: vs, depthTest: false, depthWrite: false,
      fragmentShader: /* glsl */ `uniform sampler2D t; uniform vec2 d; uniform float cut; varying vec2 vUv;
        void main(){ vec3 s = vec3(0.0); float w = 0.0; for(int i=-8;i<=8;i++){ float g = exp(-float(i*i)/26.0); vec3 c = textureLod(t, vUv + d*float(i), 0.0).rgb;
          if (cut > 0.0) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(cut, cut * 2.4, l); c = min(c, vec3(4.0)); } s += c*g; w += g; } gl_FragColor = vec4(s/w, 1.0); }`,
    });
    this.final = new THREE.ShaderMaterial({
      uniforms: {
        tCol: { value: null }, tDepth: { value: null }, tGlow: { value: null }, px: { value: new THREE.Vector2() },
        near: { value: 0.1 }, far: { value: 100 }, focus: { value: 20 }, aperture: { value: 0 }, time: { value: 0 }, fade: { value: 1 }, exposure: { value: 1 },
      }, vertexShader: vs, depthTest: false, depthWrite: false,
      fragmentShader: /* glsl */ `uniform sampler2D tCol, tDepth, tGlow; uniform vec2 px; uniform float near, far, focus, aperture, time, fade, exposure; varying vec2 vUv;
        float dist(vec2 u){ float z = textureLod(tDepth, u, 0.0).x * 2.0 - 1.0; return 2.0*near*far/(far+near - z*(far-near)); }
        float coc(float d){ return clamp(aperture * (d - focus) / d, -22.0, 22.0); }
        vec3 neutral(vec3 c){ float sc = 0.8 - 0.04, ds = 0.15; float x = min(c.r, min(c.g, c.b)); float o = x < 0.08 ? x - 6.25*x*x : 0.04; c -= o;
          float p = max(c.r, max(c.g, c.b)); if (p < sc) return c; float d = 1.0 - sc; float np = 1.0 - d*d/(p + d - sc); c *= np/p; float g = 1.0 - 1.0/(ds*(p-np)+1.0); return mix(c, vec3(np), g); }
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main(){
          vec3 col;
          if (aperture > 0.01) {
            float c0 = coc(dist(vUv)); vec3 s = texture2D(tCol, vUv).rgb; float w = 1.0; float a = h(gl_FragCoord.xy) * 6.2831;
            for (int i = 1; i <= 56; i++) { float r = sqrt(float(i) / 56.0) * 22.0; float t = float(i) * 2.39996 + a * 0.15; vec2 u = vUv + vec2(cos(t), sin(t)) * r * px;
              float c = coc(dist(u)); if (c > abs(c0)) c = min(c, abs(c0) * 1.5); float k = smoothstep(r - 1.5, r + 1.0, abs(c)); s += min(textureLod(tCol, u, 0.0).rgb, vec3(6.0)) * k; w += k; }
            col = s / w;
          } else col = texture2D(tCol, vUv).rgb;
          col += texture2D(tGlow, vUv).rgb * 0.35;
          vec2 q = vUv - 0.5; col *= 1.0 - dot(q, q) * 0.55;
          col = neutral(col * exposure);
          col = mix(col, col * col * (3.0 - 2.0 * col), 0.22);
          col *= fade;
          col = mix(col * 12.92, 1.055 * pow(max(col, vec3(0.0)), vec3(1.0/2.4)) - 0.055, step(0.0031308, col));
          col += (h(gl_FragCoord.xy + fract(time) * 91.7) - 0.5) * 0.018;
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.final);
    this.quad.frustumCulled = false; this.scene.add(this.quad);
  }

  size(w: number, h: number): void {
    this.target.setSize(w, h);
    for (const s of this.small) s.setSize(Math.max(1, w >> 2), Math.max(1, h >> 2));
    (this.final.uniforms.px.value as THREE.Vector2).set(1 / w, 1 / h);
  }

  private draw(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null): void {
    this.quad.material = m; this.renderer.setRenderTarget(to); this.renderer.render(this.scene, this.cam);
  }

  render(scene: THREE.Scene, cam: THREE.PerspectiveCamera, focus: number, aperture: number, time: number, fade: number, exposure: number): void {
    const r = this.renderer, u = this.final.uniforms, b = this.blur.uniforms;
    r.setRenderTarget(this.target); r.render(scene, cam);
    const w = this.small[0].width, h = this.small[0].height;
    b.t.value = this.target.texture; b.cut.value = 1.1; (b.d.value as THREE.Vector2).set(1 / w, 0); this.draw(this.blur, this.small[0]);
    b.t.value = this.small[0].texture; b.cut.value = 0; (b.d.value as THREE.Vector2).set(0, 1 / h); this.draw(this.blur, this.small[1]);
    u.tCol.value = this.target.texture; u.tDepth.value = this.target.depthTexture; u.tGlow.value = this.small[1].texture;
    u.near.value = cam.near; u.far.value = cam.far; u.focus.value = focus; u.aperture.value = aperture; u.time.value = time; u.fade.value = fade; u.exposure.value = exposure;
    this.draw(this.final, null);
  }
}
