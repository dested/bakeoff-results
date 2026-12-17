// Loading the sculpted models, and the soft vinyl-toy material they all share.
import * as THREE from 'three';

export const models = {};

export async function loadModels(url = './models.bin') {
  let buf; for (let i = 0; !buf; i++) { try { const r = await fetch(url); if (r.ok === false) throw 0; buf = await r.arrayBuffer(); } catch (e) { if (i > 30) throw e; await new Promise(r => setTimeout(r, 700)); } } // keep trying
  const dv = new DataView(buf);
  const jl = dv.getUint32(0, true), base = dv.getUint32(4, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, jl)));
  for (const [name, h] of Object.entries(head)) {
    const P = new Uint16Array(buf, base + h.P, h.n * 3), pos = new Float32Array(h.n * 3);
    for (let i = 0; i < h.n; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = h.mn[k] + P[i * 3 + k] / 65535 * (h.mx[k] - h.mn[k]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, base + h.N, h.n * 4), 4, true));
    const col = new Uint8Array(buf, base + h.C, h.n * 4).slice();
    // sRGB -> linear, kept at 8 bits with a sqrt encoding undone in the shader
    g.setAttribute('tint', new THREE.BufferAttribute(col, 4, true));
    g.setIndex(new THREE.BufferAttribute(h.i32 ? new Uint32Array(buf, base + h.I, h.t) : new Uint16Array(buf, base + h.I, h.t), 1));
    if (h.S !== undefined) {
      g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(buf, base + h.S, h.n * 4), 4));
      g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(buf, base + h.W, h.n * 4), 4, true));
    }
    g.boundingBox = new THREE.Box3(new THREE.Vector3(...h.mn), new THREE.Vector3(...h.mx)); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    models[name] = { geo: g, anchors: h.anchors, joints: h.joints, meta: h.meta, extra: h };
  }
  for (const n of NEEDED) if (!models[n]) { // never crash over a missing toy: use a ball
    const g = new THREE.SphereGeometry(0.3, 16, 12); g.translate(0, 0.3, 0); const c = new Uint8Array(g.attributes.position.count * 4).fill(255); g.setAttribute('tint', new THREE.BufferAttribute(c, 4, true)); g.computeBoundingBox(); g.computeBoundingSphere();
    const a = (x, y) => ({ p: [x, y, 0.27], n: [0, 0, 1] }); models[n] = { geo: g, anchors: { eyeL: a(0.1, 0.36), eyeR: a(-0.1, 0.36), mouth: a(0, 0.26) }, extra: {}, fake: true }; console.warn('missing model', n);
  }
  return models;
}
const NEEDED = 'sun sun_rays moon cloud1 cloud2 cloud3 tree_trunk tree_top snail_body snail_shell frog button_base button_top castle flower_daisy flower_tulip flower_bell flower_puff flower_star duck butterfly_body butterfly_wing strawberry popcorn lemon'.split(' ');

// lighting mood shared by every material; the sky code writes into it
export const mood = {
  uRim: { value: new THREE.Color(0.6, 0.5, 0.8) },
  uSky: { value: new THREE.Color(0.6, 0.8, 1) },
  uBounce: { value: new THREE.Color(0.4, 0.6, 0.4) },
  uTime: { value: 0 },
  uSnow: { value: 0 },
};

// MeshStandardMaterial with: baked AO + vertex tint, wrapped light, glowing edges,
// plus uGlow / uBlush so any creature can light up or go red in the face.
export function toyMaterial({ color = '#ffffff', rough = 0.5, metal = 0, env = 0.5, rim = 1, tint = true, glow = 0, transparent = false, opacity = 1, snow = 0, side = THREE.FrontSide, field = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, envMapIntensity: env, transparent, opacity, side });
  const u = { uGlow: { value: new THREE.Color(1, 1, 1) }, uGlowA: { value: glow }, uTintTo: { value: new THREE.Color(1, 0.2, 0.2) }, uTintA: { value: 0 }, uRimA: { value: rim }, uSnowA: { value: snow }, ...mood };
  m.userData.u = u;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${tint ? 'attribute vec4 tint;' : ''}\nvarying vec4 vTint; varying vec3 vWN; ${field ? 'varying vec3 vOP;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${field ? 'vOP=position;' : ''} vTint = ${tint ? 'vec4(tint.rgb*tint.rgb*(tint.rgb*0.305306011+0.682171111)+tint.rgb*0.012522878, tint.a)' : 'vec4(1.)'};`)
      .replace('#include <project_vertex>', `#include <project_vertex>\nvWN = inverseTransformDirection(transformedNormal, viewMatrix);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vTint; varying vec3 vWN; uniform vec3 uGlow,uTintTo,uRim,uSky,uBounce; uniform float uGlowA,uTintA,uRimA,uSnow,uSnowA; ${field ? 'varying vec3 vOP;' : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb *= vTint.rgb; ${field ? 'float fa=atan(vOP.x,vOP.z+.6)*26.; float fr0=smoothstep(.15,.85,sin(fa+sin(vOP.y*9.)*1.3)*.5+.5); diffuseColor.rgb*=mix(.9,1.12,fr0)*mix(.86,1.08,smoothstep(.45,1.,vOP.y));' : ''} diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*uTintTo*1.2+uTintTo*0.12, uTintA);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.6,0.7,0.9), smoothstep(0.35,0.8,normalize(vWN).y)*uSnow*uSnowA);`)
      .replace('#include <opaque_fragment>', `
float ndv = saturate(dot(normalize(normal), normalize(vViewPosition)));
float fr = pow(1.0-ndv, 2.6); vec3 wn = normalize(vWN);
float aoV = vTint.a;
outgoingLight *= mix(vec3(0.42,0.34,0.5), vec3(1.0), aoV);
outgoingLight += diffuseColor.rgb * mix(uBounce, uSky, wn.y*0.5+0.5) * 0.16 * aoV;
outgoingLight += uRim * fr * (0.25 + 0.5*max(wn.y*0.6+0.5,0.0)) * uRimA * aoV;
outgoingLight = mix(outgoingLight, uGlow*(0.75+0.5*fr) + outgoingLight*0.35, uGlowA);
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'toy' + tint + field;
  return m;
}

export function part(name, opts) { // a plain mesh of a sculpted prop
  const mm = models[name]; if (!mm) throw new Error('no model ' + name);
  const mesh = new THREE.Mesh(mm.geo, opts?.material ?? toyMaterial(opts)); mesh.castShadow = opts?.shadow ?? true; mesh.receiveShadow = opts?.receive ?? true;
  return mesh;
}
