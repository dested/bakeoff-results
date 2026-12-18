// Post-processing: scene -> bloom -> tone map/sRGB -> (vignette, film grain, chromatic aberration, flash) -> screen.
// quality 'low' bypasses everything and renders straight to the canvas.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

const FinalShader = {
  name: 'ArenaFinal',
  uniforms: {
    tDiffuse: { value: null }, uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1920, 1080) },
    uVignette: { value: 0.55 }, uGrain: { value: 0.045 }, uAberr: { value: 0.0 }, uFlash: { value: 0.0 },
  },
  vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float uTime, uVignette, uGrain, uAberr, uFlash; uniform vec2 uRes; varying vec2 vUv;
    float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
    void main() {
      vec2 c = vUv - 0.5;
      float r2 = dot(c * vec2(uRes.x / uRes.y, 1.0), c * vec2(uRes.x / uRes.y, 1.0));
      vec2 off = c * (0.0012 + uAberr * 0.016) * (0.5 + 3.0 * r2);
      vec3 col = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
      float vig = 1.0 - smoothstep(0.18, 0.78, r2 * 1.5);
      col *= mix(1.0, 0.25 + 0.75 * vig, uVignette);
      float n = hash(vUv * uRes + fract(uTime * 7.31) * 113.0) - 0.5;
      col += n * uGrain * (1.0 - 0.5 * dot(col, vec3(0.333)));
      col = mix(col, vec3(1.0, 0.98, 0.94), clamp(uFlash, 0.0, 1.0) * 0.8);
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export function createPost(renderer, scene, camera, quality = 'high', opts = {}) {
  let cam = camera;
  let time = 0;
  const state = { bloom: quality === 'high' ? 0.4 : 0.33, flash: 0, vignette: 0.55, aberration: 0 };

  if (quality === 'low') {
    return {
      bypass: true,
      render() { renderer.render(scene, cam); },
      warm() {},
      setSize() {}, setBloom() {}, setFlash() {}, setVignette() {}, setAberration() {}, setCamera(c) { cam = c; }, dispose() {},
    };
  }

  const size = renderer.getSize(new THREE.Vector2());
  const pr = renderer.getPixelRatio();
  const samples = opts.samples ?? (quality === 'high' ? 4 : 0);
  const rt = new THREE.WebGLRenderTarget(size.x * pr, size.y * pr, { type: THREE.HalfFloatType, samples: 0, colorSpace: THREE.LinearSRGBColorSpace });
  const composer = new EffectComposer(renderer, rt);
  // Only the buffer the scene is drawn into needs MSAA (RenderPass writes into composer.renderTarget2); the full-screen passes
  // that ping-pong into renderTarget1 stay single-sampled, which saves several 4x-multisampled full-screen writes + resolves.
  composer.renderTarget2.samples = samples;
  composer.setPixelRatio(pr);
  composer.setSize(size.x, size.y);
  const renderPass = new RenderPass(scene, cam);
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), state.bloom, 0.45, 1.0);
  if (quality === 'medium') { // bloom at quarter resolution: it is a wide blur anyway
    const sz = bloom.setSize.bind(bloom);
    bloom.setSize = (w, h) => sz(w * 0.5, h * 0.5);
    bloom.setSize(size.x * pr, size.y * pr);
  }
  const output = new OutputPass();
  const final = new ShaderPass(FinalShader);
  composer.addPass(renderPass);
  composer.addPass(bloom);
  composer.addPass(output);
  composer.addPass(final);
  const U = final.uniforms;
  U.uRes.value.set(size.x * pr, size.y * pr);

  return {
    bypass: false,
    composer,
    render(dt = 1 / 60) {
      time += dt;
      U.uTime.value = time;
      U.uFlash.value = state.flash; U.uVignette.value = state.vignette; U.uAberr.value = state.aberration;
      bloom.strength = state.bloom;
      composer.render(dt);
    },
    setSize(w, h) {
      const p = renderer.getPixelRatio();
      composer.setPixelRatio(p);
      composer.setSize(w, h);
      U.uRes.value.set(w * p, h * p);
    },
    /** Run the whole pipeline once (compiles the bloom/output/final programs, allocates the render targets). */
    warm() { const prev = time; this.render(0); time = prev; },
    setBloom(s) { state.bloom = s; },
    setFlash(v) { state.flash = v; },
    setVignette(v) { state.vignette = v; },
    setAberration(v) { state.aberration = v; },
    setCamera(c) { cam = c; renderPass.camera = c; },
    dispose() { composer.dispose(); rt.dispose(); bloom.dispose(); },
  };
}
