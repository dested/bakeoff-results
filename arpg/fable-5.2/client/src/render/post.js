// Post-processing: HDR scene -> bloom -> tone mapping -> grade (tint, vignette, grain).
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null }, time: { value: 0 }, exposure: { value: 1.0 },
    tint: { value: new THREE.Vector3(1, 1, 1) }, vignette: { value: 0.9 }, grain: { value: 0.035 },
    sat: { value: 1.05 }, flash: { value: new THREE.Vector3(0, 0, 0) }, dark: { value: 0 },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float time, exposure, vignette, grain, sat, dark; uniform vec3 tint, flash; varying vec2 vUv;
    vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb * exposure;
      c *= tint;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, sat);
      // lift shadows slightly toward blue so darkness reads as night, not as nothing
      c += vec3(0.004, 0.007, 0.014) * (1.0 - dark);
      c = aces(c);
      vec2 q = vUv - 0.5; float v = smoothstep(0.86, 0.22, length(q * vec2(1.0, 1.12)));
      c *= mix(1.0, v, vignette);
      c += flash * (1.0 - v * 0.6);
      c = pow(c, vec3(1.0 / 2.2));
      c += (hash(vUv * vec2(1920.0, 1080.0) + fract(time) * 91.7) - 0.5) * grain;
      gl_FragColor = vec4(c, 1.0);
    }`,
};

export function initPost(renderer, scene, camera) {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.55, 0.6, 1.08);
  composer.addPass(bloom);
  const grade = new ShaderPass(GradeShader);
  composer.addPass(grade);
  return {
    composer, bloom, grade,
    setSize(w, h, pr) { composer.setPixelRatio(pr); composer.setSize(w, h); },
    render(dt, time) { grade.uniforms.time.value = time; composer.render(dt); },
  };
}
