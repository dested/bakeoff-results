// Miniature photography: depth of field that only softens what is far off or under your nose,
// a little bloom, vignette and grain. Desktop only; phones draw straight to the screen.
import * as THREE from 'three';

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

function pass(fragment, uniforms) {
  return new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: fragment, uniforms, depthTest: false, depthWrite: false });
}

export class Post {
  constructor(renderer) {
    this.renderer = renderer;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.scene = new THREE.Scene();
    this.scene.add(this.quad);
    const opts = { type: THREE.HalfFloatType, depthBuffer: false };
    this.main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.main.depthTexture = new THREE.DepthTexture(4, 4);
    this.half = [new THREE.WebGLRenderTarget(2, 2, opts), new THREE.WebGLRenderTarget(2, 2, opts)];
    this.small = [new THREE.WebGLRenderTarget(2, 2, opts), new THREE.WebGLRenderTarget(2, 2, opts)];
    this.blur = pass(
      /* glsl */ `
      uniform sampler2D tex; uniform vec2 step; varying vec2 vUv;
      void main() {
        vec3 c = min(texture2D(tex, vUv).rgb, vec3(8.0)) * 0.227;
        c += (texture2D(tex, vUv + step * 1.385).rgb + texture2D(tex, vUv - step * 1.385).rgb) * 0.316;
        c += (texture2D(tex, vUv + step * 3.23).rgb + texture2D(tex, vUv - step * 3.23).rgb) * 0.07;
        gl_FragColor = vec4(c, 1.0);
      }`,
      { tex: { value: null }, step: { value: new THREE.Vector2() } },
    );
    this.bright = pass(
      /* glsl */ `
      uniform sampler2D tex; varying vec2 vUv;
      void main() {
        vec3 c = texture2D(tex, vUv).rgb;
        if (!(c.r >= 0.0 && c.g >= 0.0 && c.b >= 0.0)) c = vec3(0.0);
        c = min(c, vec3(5.0));
        float l = max(c.r, max(c.g, c.b));
        gl_FragColor = vec4(c * smoothstep(1.1, 2.4, l), 1.0);
      }`,
      { tex: { value: null } },
    );
    this.final = pass(
      /* glsl */ `
      uniform sampler2D tex, soft, glow, depth;
      uniform float near, far, focus, time, exposure, bloom, fade;
      uniform vec3 fadeColor;
      varying vec2 vUv;
      vec3 neutral(vec3 color) {
        const float startCompression = 0.8 - 0.04; const float desaturation = 0.15;
        float x = min(color.r, min(color.g, color.b));
        float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
        color -= offset;
        float peak = max(color.r, max(color.g, color.b));
        if (peak < startCompression) return color;
        float d = 1.0 - startCompression;
        float newPeak = 1.0 - d * d / (peak + d - startCompression);
        color *= newPeak / peak;
        float g = 1.0 - 1.0 / (desaturation * (peak - newPeak) + 1.0);
        return mix(color, vec3(newPeak), g);
      }
      void main() {
        float z = texture2D(depth, vUv).r;
        float dist = near * far / (far - z * (far - near));
        float coc = smoothstep(focus + 14.0, focus + 34.0, dist) + smoothstep(focus - 4.0, focus - 8.0, dist);
        coc = max(coc, smoothstep(0.16, 0.0, vUv.y) * 0.8);
        vec3 c = mix(texture2D(tex, vUv).rgb, texture2D(soft, vUv).rgb, clamp(coc, 0.0, 1.0));
        c += texture2D(glow, vUv).rgb * bloom;
        c = neutral(c * exposure);
        vec2 v = vUv - 0.5;
        c *= 1.0 - dot(v, v) * 0.42;
        c = mix(c, fadeColor, fade);
        c = mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
        c += (fract(sin(dot(gl_FragCoord.xy + time, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.016;
        gl_FragColor = vec4(c, 1.0);
      }`,
      {
        tex: { value: null }, soft: { value: null }, glow: { value: null }, depth: { value: null },
        near: { value: 0.5 }, far: { value: 120 }, focus: { value: 9 }, time: { value: 0 },
        exposure: { value: 0.92 }, bloom: { value: 0.42 }, fade: { value: 0 }, fadeColor: { value: new THREE.Color(0, 0, 0) },
      },
    );
  }

  setSize(w, h) {
    this.main.setSize(w, h);
    const hw = Math.max(2, w >> 1);
    const hh = Math.max(2, h >> 1);
    for (const t of this.half) t.setSize(hw, hh);
    for (const t of this.small) t.setSize(Math.max(2, w >> 2), Math.max(2, h >> 2));
  }

  draw(material, target) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.scene, this.cam);
  }

  blurInto(source, [a, b], radius) {
    const u = this.blur.uniforms;
    u.tex.value = source;
    u.step.value.set(radius / a.width, 0);
    this.draw(this.blur, b);
    u.tex.value = b.texture;
    u.step.value.set(0, radius / a.height);
    this.draw(this.blur, a);
    return a.texture;
  }

  render(scene, camera, focus, time) {
    const r = this.renderer;
    r.setRenderTarget(this.main);
    r.render(scene, camera);
    const color = this.main.texture;
    const scale = this.main.height / 1080;
    const soft1 = this.blurInto(color, this.half, 1.3 * scale + 0.2);
    const soft = this.blurInto(soft1, this.half, 2.1 * scale + 0.2);
    this.bright.uniforms.tex.value = color;
    this.draw(this.bright, this.small[0]);
    const g1 = this.blurInto(this.small[0].texture, this.small, 1.6);
    const glow = this.blurInto(g1, this.small, 3.2);
    const u = this.final.uniforms;
    u.tex.value = color;
    u.soft.value = soft;
    u.glow.value = glow;
    u.depth.value = this.main.depthTexture;
    u.near.value = camera.near;
    u.far.value = camera.far;
    u.focus.value = focus;
    u.time.value = time % 10;
    this.draw(this.final, null);
  }
}
