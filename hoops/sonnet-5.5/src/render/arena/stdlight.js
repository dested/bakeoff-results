// Shared "arena night" lighting model for the stands, crowd and walls: cheap analytic light (court spill, roaming colour
// spots, neon accents) evaluated per vertex, so thousands of spectators cost almost nothing to light.
import * as THREE from 'three';

export const lightUniforms = {
  uTime: { value: 0 },
  uTeamA: { value: new THREE.Color(0x1d4ed8) }, uTeamB: { value: new THREE.Color(0xf5b800) },
  uTeamA2: { value: new THREE.Color(0xff8a1f) }, uTeamB2: { value: new THREE.Color(0x15151a) },
  uPulse: { value: 0 },       // beat / excitement pulse 0..1
  uExc: { value: 0.3 },
  uBurst: { value: 0 },       // camera flash burst 0..1 (brightens the whole bowl a bit)
};

export const ARENA_LIGHT_GLSL = /* glsl */`
uniform float uTime; uniform vec3 uTeamA, uTeamB, uTeamA2, uTeamB2; uniform float uPulse, uExc, uBurst;
vec3 arenaLight(vec3 wp, vec3 n) {
  vec2 q = max(abs(wp.xz) - vec2(14.0, 8.0), 0.0);
  float d = length(q);
  vec3 toC = normalize(vec3(-wp.x, 4.0, -wp.z));
  float facing = max(dot(n, toC), 0.0);
  float hfall = 1.0 - smoothstep(0.0, 16.0, wp.y) * 0.8;
  vec3 col = vec3(0.028, 0.03, 0.07);
  // light spilling from the playing floor
  col += vec3(1.0, 0.8, 0.58) * exp(-d * 0.085) * (0.2 + 0.9 * facing) * hfall * 0.4;
  col += vec3(0.55, 0.6, 0.9) * max(n.y, 0.0) * 0.1 * exp(-d * 0.03);
  // roaming colour spots sweeping the crowd
  for (int k = 0; k < 3; k++) {
    float fk = float(k);
    vec2 c = vec2(30.0 * sin(uTime * (0.11 + 0.03 * fk) + fk * 2.2), 21.0 * cos(uTime * (0.09 + 0.025 * fk) + fk * 1.9));
    vec2 dd = wp.xz - c;
    float s = exp(-dot(dd, dd) / 40.0);
    vec3 sc = k == 0 ? vec3(1.0, 0.25, 0.7) : (k == 1 ? vec3(0.2, 0.85, 1.0) : vec3(1.0, 0.8, 0.35));
    col += sc * s * (0.25 + 0.75 * facing) * 0.5;
  }
  // team colour wash left/right
  col += mix(uTeamA, uTeamB, smoothstep(-10.0, 10.0, wp.x)) * (0.025 + 0.12 * uPulse) * (0.4 + facing);
  col *= 1.0 + uBurst * 0.5;
  return col;
}
`;

/** ShaderMaterial for static stand geometry (attributes: position, normal, color, aEmit). Lit per fragment: the quads are huge. */
export function createStandMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog), lightUniforms), // light uniforms are shared on purpose
    fog: true,
    vertexShader: /* glsl */`
      attribute vec3 color; attribute vec3 aEmit;
      varying vec3 vCol; varying vec3 vEmit; varying vec3 vWP; varying vec3 vWN;
      #include <fog_pars_vertex>
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWP = wp.xyz; vWN = normalize(mat3(modelMatrix) * normal);
        vCol = color; vEmit = aEmit;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      ${ARENA_LIGHT_GLSL}
      varying vec3 vCol; varying vec3 vEmit; varying vec3 vWP; varying vec3 vWN;
      #include <fog_pars_fragment>
      void main() {
        vec3 n = normalize(vWN);
        if (!gl_FrontFacing) n = -n;
        gl_FragColor = vec4(vCol * arenaLight(vWP, n) + vEmit, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}
