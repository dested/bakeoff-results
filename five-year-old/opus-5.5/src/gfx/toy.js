// The one material everything solid is made of: soft vinyl. Wrapped light, violet
// shadows, a warm edge where light turns to shade, a sky-coloured rim, baked creases.
import * as THREE from 'three';

const C = (h) => new THREE.Color(h);
// Shared by every material, so one line changes the time of day everywhere.
export const ENV = {
  uTime: { value: 0 },
  uAmbTop: { value: C('#bfe3ff') }, uAmbBot: { value: C('#8d7bb0') },
  uShade: { value: C('#6a55a8') },
  uRim: { value: C('#fff2dd') }, uRimAmt: { value: 0.45 },
  uFogCol: { value: C('#cfeaf5') }, uFogNear: { value: 18 }, uFogFar: { value: 90 },
  uLamp: { value: [new THREE.Vector4(0, 3, 2, 0), new THREE.Vector4(0, 3, 2, 0)] },
  uLampCol: { value: [C('#ffcf8a'), C('#ffcf8a')] },
  uExpo: { value: 1 },
};

const VERT = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
attribute vec4 tint;
#ifdef INST_TINT
attribute vec3 itint;
#endif
varying vec4 vTint; varying vec3 vN; varying vec3 vView; varying vec3 vWorld; varying vec3 vObj;
uniform float uTime;
//PARS
void main(){
  vTint = vec4(pow(tint.rgb, vec3(2.2)), tint.a);
  #ifdef INST_TINT
    #ifdef INST_TINT_MASK
      vTint.rgb = mix(vTint.rgb, itint * (vTint.r*.5+.6), step(.92, min(vTint.r, min(vTint.g, vTint.b))));
    #else
      vTint.rgb *= itint;
    #endif
  #endif
  vObj = position;
  vec3 transformed = position;
  vec3 objectNormal = normal;
  //DEFORM
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  #include <defaultnormal_vertex>
  #include <project_vertex>
  //WORLD
  #include <worldpos_vertex>
  #include <shadowmap_vertex>
  vN = normalize(transformedNormal);
  vView = -mvPosition.xyz;
  vWorld = worldPosition.xyz;
}`;

const FRAG = /* glsl */`
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
varying vec4 vTint; varying vec3 vN; varying vec3 vView; varying vec3 vWorld; varying vec3 vObj;
uniform vec3 uColor, uAmbTop, uAmbBot, uShade, uRim, uFogCol, uGlow;
uniform float uTime, uRimAmt, uFogNear, uFogFar, uGloss, uSoft, uOpacity, uExpo, uFogAmt, uRimK;
uniform vec4 uLamp[2]; uniform vec3 uLampCol[2];
//PARS
vec3 shoulder(vec3 c){ vec3 h = max(c - .75, 0.); return min(c, .75) + .25 * (1. - exp(-h * 2.6)); }
void main(){
  vec3 N = normalize(vN), V = normalize(vView);
  vec3 base = vTint.rgb * uColor; float ao = vTint.a; vec3 glow = uGlow;
  //BASE
  float sh = 1.;
  #if NUM_DIR_LIGHTS > 0
    vec3 L = directionalLights[0].direction; vec3 sun = directionalLights[0].color;
    #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
      DirectionalLightShadow ds = directionalLightShadows[0];
      sh = receiveShadow ? getShadow(directionalShadowMap[0], ds.shadowMapSize, ds.shadowIntensity, ds.shadowBias, ds.shadowRadius, vDirectionalShadowCoord[0]) : 1.;
    #endif
  #else
    vec3 L = vec3(0.,1.,0.); vec3 sun = vec3(0.);
  #endif
  vec3 up = normalize((viewMatrix * vec4(0.,1.,0.,0.)).xyz);
  float ndl = dot(N, L);
  float w = mix(.12, .5, uSoft);
  float lit = smoothstep(-w, 1., ndl); lit *= mix(1., sh, smoothstep(-w, .25, ndl));
  float hemi = dot(N, up) * .5 + .5;
  vec3 amb = mix(uAmbBot, uAmbTop, hemi) * mix(ao, 1., .12);
  // bounce of its own colour in the creases keeps shade rich instead of grey
  vec3 deep = base * mix(vec3(1.), base, (1. - ao) * .55);
  vec3 col = deep * (amb + sun * lit * mix(ao, 1., .55));
  // light bleeding round the terminator
  float term = smoothstep(-w - .1, .15, ndl) * (1. - smoothstep(.15, .75, ndl));
  col += base * base * sun * term * .22 * uSoft * mix(.4, 1., sh);
  col += base * uShade * (1. - lit) * .10;
  for (int i = 0; i < 2; i++) {
    if (uLamp[i].w > 0.) {
      vec3 d = uLamp[i].xyz - vWorld; float r = length(d);
      float n = dot(N, normalize((viewMatrix * vec4(d, 0.)).xyz));
      col += base * uLampCol[i] * smoothstep(-.4, 1., n) * pow(max(1. - r / uLamp[i].w, 0.), 2.) * ao;
    }
  }
  float f = pow(clamp(1. - dot(N, V), 0., 1.), 3.2);
  col += uRim * f * uRimAmt * uRimK * (.35 + .65 * hemi) * ao * mix(base, vec3(1.), .5);
  vec3 H = normalize(L + V);
  float nh = clamp(dot(N, H), 0., 1.);
  col += sun * uGloss * (pow(nh, 60.) * .55 + pow(nh, 12.) * .09) * mix(.25, 1., sh) * step(0., ndl);
  col += uGloss * .10 * uAmbTop * smoothstep(.55, .95, dot(reflect(-V, N), up)) * ao;
  col += glow;
  //END
  float fog = smoothstep(uFogNear, uFogFar, length(vView)) * uFogAmt;
  col = mix(col, uFogCol, fog);
  gl_FragColor = vec4(shoulder(col * uExpo), uOpacity);
  #include <colorspace_fragment>
}`;

export function toy({ color = '#ffffff', gloss = 0.5, soft = 1, pars = '', deform = '', world = '', fpars = '', base = '', end = '', uniforms = {}, instTint = false, mask = false, opacity = 1, fog = 1, rim = 1, side, depthWrite = true } = {}) {
  const defines = {}; if (instTint) defines.INST_TINT = ''; if (mask) defines.INST_TINT_MASK = '';
  const m = new THREE.ShaderMaterial({
    defines, lights: true, transparent: opacity < 1, depthWrite,
    vertexShader: VERT.replace('//PARS', pars).replace('//DEFORM', deform).replace('//WORLD', world),
    fragmentShader: FRAG.replace('//PARS', fpars).replace('//BASE', base).replace('//END', end),
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), ...ENV,
      uColor: { value: new THREE.Color(color) }, uGlow: { value: new THREE.Color(0, 0, 0) },
      uGloss: { value: gloss }, uSoft: { value: soft }, uOpacity: { value: opacity }, uFogAmt: { value: fog }, uRimK: { value: rim }, ...uniforms,
    },
  });
  if (side !== undefined) m.side = side;
  if (pars || deform) m.userData.depth = depthOf(pars, deform, m.uniforms);
  return m;
}

// Matching shadow pass for anything that bends in the vertex shader.
function depthOf(pars, deform, uniforms) {
  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `#include <common>
#include <skinning_pars_vertex>
varying vec2 vZW; uniform float uTime;
${pars}
void main(){ vec3 transformed = position; vec3 objectNormal = normal;
${deform}
#include <skinbase_vertex>
#include <skinning_vertex>
#include <project_vertex>
vZW = gl_Position.zw; }`,
    fragmentShader: `#include <common>
#include <packing>
varying vec2 vZW; void main(){ gl_FragColor = packDepthToRGBA(0.5 * vZW.x / vZW.y + 0.5); }`,
  });
}

// For geometry made at run time that has no baked colour.
export function plain(geo, hex = '#ffffff', ao = 1) {
  const n = geo.attributes.position.count, a = new Uint8Array(n * 4), c = parseInt(hex.slice(1), 16);
  for (let i = 0; i < n; i++) { a[i * 4] = c >> 16; a[i * 4 + 1] = (c >> 8) & 255; a[i * 4 + 2] = c & 255; a[i * 4 + 3] = ao * 255; }
  geo.setAttribute('tint', new THREE.BufferAttribute(a, 4, true)); return geo;
}
