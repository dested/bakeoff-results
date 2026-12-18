// RIM RIOT hardwood: procedural planks + analytic court lines in the shader, canvas decals for logos,
// and a real planar mirror pass (players, ball, hoops, boards, crowd) blended into the varnish.
import * as THREE from 'three';
import { COURT } from '../sim/constants.js';
import { makeCanvas, canvasTexture, teamPalette, blockText, mixHex, luminance } from './arena-util.js';

const C = COURT;
export const DECAL_HX = C.halfL + C.apron;
export const DECAL_HZ = C.halfW + C.apron;
const F = (n) => Number(n).toFixed(4);

const FLOOR_PARS_VERT = /* glsl */`
uniform mat4 uTexMatrix;
varying vec4 vMirrorCoord;
varying vec3 vWPos;
`;
const FLOOR_VERT = /* glsl */`
{
  vec4 wpF = modelMatrix * vec4( transformed, 1.0 );
  vWPos = wpF.xyz;
  vMirrorCoord = uTexMatrix * wpF;
}
`;

const FLOOR_PARS_FRAG = /* glsl */`
#define HL ${F(C.halfL)}
#define HW ${F(C.halfW)}
#define AP ${F(C.apron)}
#define RIMX ${F(C.rimX)}
#define BOARDX ${F(C.boardX)}
#define R3 ${F(C.threeR)}
#define CZ ${F(C.threeCornerZ)}
#define KW ${F(C.keyHalfW)}
#define KL ${F(C.keyLen)}
#define FTR ${F(C.ftR)}
#define CR ${F(C.centerR)}
#define LW 0.075
#define BW 0.11
#define PW 0.088
#define PL 1.7
uniform sampler2D tMirror;
uniform sampler2D tMirrorDepth;
uniform vec2 uBlur;      // clip k, blur px scale
uniform sampler2D tDecal;
uniform vec3 uKey0, uKey1, uApron, uLineCol, uOuter, uStripe, uWoodA, uWoodB, uWoodC;
uniform vec4 uRefl;      // min, max, power, mirror on
uniform vec2 uMirrorPx;  // 1 / mirror size
uniform float uShadowDeep;
varying vec4 vMirrorCoord;
varying vec3 vWPos;
float fGloss; float fRough; vec2 fTilt;

float h11( float p ) { p = fract( p * 0.1031 ); p *= p + 33.33; p *= p + p; return fract( p ); }
float h21( vec2 p ) { vec3 p3 = fract( vec3( p.xyx ) * 0.1031 ); p3 += dot( p3, p3.yzx + 33.33 ); return fract( ( p3.x + p3.y ) * p3.z ); }
float vnoise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( h21( i ), h21( i + vec2( 1.0, 0.0 ) ), f.x ), mix( h21( i + vec2( 0.0, 1.0 ) ), h21( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ); }
float aaLine( float d, float hw ) { float w = fwidth( d ) * 0.7 + 1e-5; return 1.0 - smoothstep( hw - w, hw + w, abs( d ) ); }
float aaFill( float d ) { float w = fwidth( d ) * 0.7 + 1e-5; return 1.0 - smoothstep( -w, w, d ); }
float sdBox( vec2 p, vec2 b ) { vec2 d = abs( p ) - b; return length( max( d, 0.0 ) ) + min( max( d.x, d.y ), 0.0 ); }
float thinCov( float d, float hw, float fw ) { return clamp( ( hw - d ) / fw + 0.5, 0.0, 1.0 ) * min( 1.0, 3.0 * hw / fw ); }

vec3 floorAlbedo() {
  vec2 P = vWPos.xz;
  vec2 Q = vec2( abs( P.x ), P.y );
  float fwx = fwidth( P.x ) + 1e-5, fwz = fwidth( P.y ) + 1e-5;
  // ---- planks (running along X)
  float row = floor( P.y / PW );
  float hr = h11( row + 71.0 );
  float xs = P.x / PL + hr * 37.0;
  float seg = floor( xs );
  float hp = h21( vec2( row, seg ) );
  float hq = h21( vec2( seg, row ) + 19.0 );
  float detail = clamp( 1.3 - fwz / PW, 0.0, 1.0 );
  float tone = mix( 0.5, hp, detail );
  vec3 wood = mix( uWoodA, uWoodB, 0.5 + ( tone - 0.5 ) * 0.66 );
  wood = mix( wood, uWoodC, smoothstep( 0.8, 1.0, tone ) * 0.5 );
  float g1 = vnoise( vec2( P.x * 1.1 + hp * 40.0, P.y * 34.0 + hq * 9.0 ) );
  float g2 = vnoise( vec2( P.x * 4.0 + hq * 11.0, P.y * 150.0 + hp * 3.0 ) );
  float g3 = vnoise( vec2( P.x * 0.35 + 3.0, P.y * 0.5 ) );
  float grain = ( g1 - 0.5 ) * clamp( 1.2 - fwz * 34.0, 0.0, 1.0 ) + ( g2 - 0.5 ) * 0.7 * clamp( 1.2 - fwz * 150.0, 0.0, 1.0 );
  wood *= 1.0 + 0.17 * grain + 0.07 * ( g3 - 0.5 );
  float dz = ( 0.5 - abs( fract( P.y / PW ) - 0.5 ) ) * PW;
  float dx = ( 0.5 - abs( fract( xs ) - 0.5 ) ) * PL;
  float seam = max( thinCov( dz, 0.0016, fwz ), thinCov( dx, 0.0016, fwx ) );
  wood *= 1.0 - 0.5 * seam;
  fTilt = ( vec2( hp, hq ) - 0.5 ) * detail;
  float woodL = dot( wood, vec3( 0.3, 0.5, 0.2 ) ) / dot( mix( uWoodA, uWoodB, 0.5 ), vec3( 0.3, 0.5, 0.2 ) );

  // ---- zones
  float dCourt = sdBox( P, vec2( HL, HW ) );
  float dApron = sdBox( P, vec2( HL + AP, HW + AP ) );
  float inCourt = aaFill( dCourt );
  float inApron = aaFill( dApron );
  vec2 rc = Q - vec2( RIMX, 0.0 );
  float xc = RIMX - sqrt( R3 * R3 - CZ * CZ );
  float d3 = Q.x < xc ? length( rc ) - R3 : abs( Q.y ) - CZ;
  // two-tone stain: natural maple inside the arc, deeper honey outside
  vec3 col = wood * mix( vec3( 0.80, 0.70, 0.60 ), vec3( 1.0 ), aaFill( d3 ) );

  // ---- painted fills
  vec3 keyCol = P.x < 0.0 ? uKey0 : uKey1;
  float dKey = sdBox( Q - vec2( HL - KL * 0.5, 0.0 ), vec2( KL * 0.5, KW ) );
  float paintTex = 0.80 + 0.20 * woodL;
  col = mix( col, keyCol * paintTex, aaFill( dKey ) * 0.96 );
  // restricted-area semicircle gets a darker shade of the key colour
  float dRA = length( rc ) - 1.25;
  // apron
  vec3 apr = uApron * paintTex;
  float stripe = aaLine( dApron + 0.42, 0.07 );
  apr = mix( apr, uStripe * paintTex, stripe );
  col = mix( apr, col, inCourt );

  // ---- lines
  float ln = 0.0;
  ln = max( ln, aaLine( dCourt - BW * 0.5, BW * 0.5 ) );                               // boundary (outside edge)
  float inside = inCourt;
  ln = max( ln, aaLine( P.x, LW * 0.5 ) * inside );                                    // half-court line
  ln = max( ln, aaLine( length( P ) - CR, LW * 0.5 ) );                                 // centre circle
  ln = max( ln, aaLine( dKey, LW * 0.5 ) * inside );                                    // key outline
  vec2 fc = Q - vec2( HL - KL, 0.0 );
  float ftl = aaLine( length( fc ) - FTR, LW * 0.5 );
  float ang = atan( fc.y, fc.x );
  float dash = step( 0.5, fract( ang * 16.0 / 6.2831853 + 0.25 ) );
  ln = max( ln, ftl * ( fc.x < 0.0 ? 1.0 : dash ) );                                    // free-throw circle (dashed inside the key)
  ln = max( ln, aaLine( d3, LW * 0.5 ) * inside );                                      // three-point line
  float ra = aaLine( dRA, LW * 0.4 ) * step( Q.x, RIMX );
  ra = max( ra, aaLine( abs( Q.y ) - 1.25, LW * 0.4 ) * step( RIMX, Q.x ) * step( Q.x, BOARDX ) );
  ln = max( ln, ra );                                                                   // restricted area
  // lane hash marks
  float hx = HL - Q.x;
  float hm = 0.0;
  hm = max( hm, aaLine( hx - 1.75, 0.04 ) ); hm = max( hm, aaLine( hx - 2.75, 0.14 ) );
  hm = max( hm, aaLine( hx - 3.75, 0.04 ) ); hm = max( hm, aaLine( hx - 4.65, 0.04 ) );
  ln = max( ln, hm * aaLine( abs( Q.y ) - KW - 0.11, 0.11 ) );
  col = mix( col, uLineCol * ( 0.9 + 0.1 * woodL ), ln );

  // ---- decals (logos, wordmarks)
  vec2 duv = vec2( P.x / ( 2.0 * ( HL + AP ) ) + 0.5, 0.5 - P.y / ( 2.0 * ( HW + AP ) ) );
  vec4 dc = texture2D( tDecal, duv );
  col = mix( col, dc.rgb * ( 0.86 + 0.14 * woodL ), dc.a * inApron );

  // ---- outside the apron: dark matte rubber
  float speck = vnoise( P * 9.0 ) * 0.3 + 0.85;
  col = mix( uOuter * speck, col, inApron );
  col *= 1.0 - 0.3 * smoothstep( 0.3, 3.6, dCourt );   // light pools on the court, falls off toward the stands
  fGloss = mix( 0.22, mix( 0.62, 1.0, inCourt ), inApron ) * ( 1.0 - 0.35 * seam );
  fRough = mix( 0.85, 0.5 + 0.1 * hp * detail, inApron );
  return col;
}
`;

const FLOOR_REFLECT = /* glsl */`
{
  // deepen contact shadows a little beyond what the fill lights leave (keeps players planted)
  outgoingLight *= mix( uShadowDeep, 1.0, getShadowMask() );
  vec3 toCam = cameraPosition - vWPos;
  float D = length( toCam );
  float ndv = clamp( toCam.y / D, 0.0, 1.0 );
  float fres = mix( uRefl.x, uRefl.y, pow( 1.0 - ndv, uRefl.z ) ) * fGloss * uRefl.w;
  vec2 muv = vMirrorCoord.xy / vMirrorCoord.w;
  // distance from this floor point to whatever is reflected here (from the mirror depth) -> blur radius
  float dm = texture2D( tMirrorDepth, muv ).x;
  float r = 2.0 * dm / uBlur.x * vMirrorCoord.w;
  float den = ndv - r / D;
  float t = den > 1e-4 ? min( r / den, 400.0 ) : 400.0;
  float bpx = uBlur.y * t / ( D + t ) + 1.6;
  float lod = clamp( log2( bpx ), 0.0, 6.0 );
  muv += fTilt * vec2( 0.0010, 0.0020 ) * ( 0.3 + 0.7 * min( t, 1.0 ) );
  vec2 off = vec2( 0.0, bpx * 0.9 ) * uMirrorPx;
  vec3 rf = textureLod( tMirror, muv, lod ).rgb * 0.4;
  rf += textureLod( tMirror, muv + off, lod ).rgb * 0.3;
  rf += textureLod( tMirror, muv - off, lod ).rgb * 0.3;
  rf = min( rf, vec3( 8.0 ) );
  outgoingLight = outgoingLight * ( 1.0 - 0.6 * fres ) + rf * fres;
}
`;

export function createFloor({ renderer }) {
  const maxAniso = renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 8;
  // ---- decal canvas (court + apron)
  const DW = 4096, DH = Math.round(DW * DECAL_HZ / DECAL_HX / 4) * 4;
  const canvas = makeCanvas(DW, DH);
  const decalTex = canvasTexture(canvas, { aniso: maxAniso });
  const ppm = DW / (2 * DECAL_HX);

  // ---- mirror target
  const rt = new THREE.WebGLRenderTarget(1280, 720, {
    type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
    generateMipmaps: true, depthBuffer: true, stencilBuffer: false,
  });
  rt.depthTexture = new THREE.DepthTexture(1280, 720, THREE.FloatType);
  rt.depthTexture.minFilter = THREE.NearestFilter; rt.depthTexture.magFilter = THREE.NearestFilter;
  rt.texture.name = 'arena.mirror';

  const uniforms = {
    tMirror: { value: rt.texture },
    tMirrorDepth: { value: rt.depthTexture },
    uBlur: { value: new THREE.Vector2(1, 30) },
    tDecal: { value: decalTex },
    uTexMatrix: { value: new THREE.Matrix4() },
    uKey0: { value: new THREE.Color('#e3261b') },
    uKey1: { value: new THREE.Color('#16208c') },
    uApron: { value: new THREE.Color('#0c1030') },
    uStripe: { value: new THREE.Color('#ffd21a') },
    uLineCol: { value: new THREE.Color('#e9e6dc') },
    uOuter: { value: new THREE.Color('#0b0d14') },
    uWoodA: { value: new THREE.Color('#d39a58') },
    uWoodB: { value: new THREE.Color('#e8b877') },
    uWoodC: { value: new THREE.Color('#f1cd94') },
    uRefl: { value: new THREE.Vector4(0.18, 0.9, 2.0, 1) },
    uMirrorPx: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
    uShadowDeep: { value: 0.66 },
  };

  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0.0 });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + FLOOR_PARS_VERT)
      .replace('#include <project_vertex>', '#include <project_vertex>\n' + FLOOR_VERT);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FLOOR_PARS_FRAG)
      .replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>')
      .replace('#include <map_fragment>', 'diffuseColor.rgb = floorAlbedo();')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = fRough;')
      .replace('#include <opaque_fragment>', FLOOR_REFLECT + '\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => 'rimriot-floor-2';

  const FHX = 19.5, FHZ = 16.5;
  const geo = new THREE.PlaneGeometry(FHX * 2, FHZ * 2, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'arena.floor';
  mesh.position.z = 1.4;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;

  // ---- mirror pass
  const state = { enabled: true, scale: 0.75, blur: 0.022, hide: [], before: null, after: null, calls: 0, tris: 0 };
  const vcam = new THREE.PerspectiveCamera();
  const camPos = new THREE.Vector3(), view = new THREE.Vector3(), target = new THREE.Vector3(), look = new THREE.Vector3();
  const rotM = new THREE.Matrix4(), plane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4();
  const nrm = new THREE.Vector3(0, 1, 0), origin = new THREE.Vector3(0, 0, 0), size = new THREE.Vector2();
  const texM = uniforms.uTexMatrix.value;
  let rendering = false;

  mesh.onBeforeRender = (rndr, scene, camera) => {
    if (rendering) return;
    if (!state.enabled) { uniforms.uRefl.value.w = 0; return; }
    camPos.setFromMatrixPosition(camera.matrixWorld);
    if (camPos.y <= 0.01) { uniforms.uRefl.value.w = 0; return; }
    uniforms.uRefl.value.w = 1;

    // size the target from whatever we are rendering into
    const cur = rndr.getRenderTarget();
    if (cur) size.set(cur.width, cur.height); else rndr.getDrawingBufferSize(size);
    const w = Math.max(64, Math.round(size.x * state.scale)), h = Math.max(64, Math.round(size.y * state.scale));
    if (rt.width !== w || rt.height !== h) { rt.setSize(w, h); uniforms.uMirrorPx.value.set(1 / w, 1 / h); }

    view.subVectors(origin, camPos).reflect(nrm).negate().add(origin);
    rotM.extractRotation(camera.matrixWorld);
    look.set(0, 0, -1).applyMatrix4(rotM).add(camPos);
    target.subVectors(origin, look).reflect(nrm).negate().add(origin);
    vcam.position.copy(view);
    vcam.up.set(0, 1, 0).applyMatrix4(rotM).reflect(nrm);
    vcam.lookAt(target);
    vcam.near = camera.near; vcam.far = camera.far;
    vcam.updateMatrixWorld();
    vcam.projectionMatrix.copy(camera.projectionMatrix);
    vcam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    texM.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    texM.multiply(vcam.projectionMatrix).multiply(vcam.matrixWorldInverse);

    // oblique near plane = the floor (so nothing under it leaks into the mirror)
    plane.setFromNormalAndCoplanarPoint(nrm, origin).applyMatrix4(vcam.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const pe = vcam.projectionMatrix.elements;
    q.x = (Math.sign(clip.x) + pe[8]) / pe[0];
    q.y = (Math.sign(clip.y) + pe[9]) / pe[5];
    q.z = -1.0;
    q.w = (1.0 + pe[10]) / pe[14];
    const kk = 2.0 / clip.dot(q);
    clip.multiplyScalar(kk);
    pe[2] = clip.x; pe[6] = clip.y; pe[10] = clip.z + 1.0; pe[14] = clip.w;
    uniforms.uBlur.value.set(Math.abs(kk), state.blur * 0.5 * h * pe[5]);

    rendering = true;
    mesh.visible = false;
    const vis = state.hide.map((o) => o.visible);
    for (const o of state.hide) o.visible = false;
    if (state.before) state.before();
    const curXr = rndr.xr.enabled, curShadow = rndr.shadowMap.autoUpdate;
    rndr.xr.enabled = false;
    rndr.shadowMap.autoUpdate = false;
    const c0 = rndr.info.render.calls, t0 = rndr.info.render.triangles;
    rndr.setRenderTarget(rt);
    rndr.state.buffers.depth.setMask(true);
    if (rndr.autoClear === false) rndr.clear();
    rndr.render(scene, vcam);
    state.calls = rndr.info.render.calls - (rndr.info.autoReset ? 0 : c0);
    state.tris = rndr.info.render.triangles - (rndr.info.autoReset ? 0 : t0);
    rndr.xr.enabled = curXr;
    rndr.shadowMap.autoUpdate = curShadow;
    rndr.setRenderTarget(cur);
    const vp = camera.viewport;
    if (vp !== undefined) rndr.state.viewport(vp);
    if (state.after) state.after();
    for (let i = 0; i < state.hide.length; i++) state.hide[i].visible = vis[i];
    mesh.visible = true;
    rendering = false;
  };

  // ---- decal painting
  function paint(teams) {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, DW, DH);
    const X = (x) => (x + DECAL_HX) * ppm, Z = (z) => (z + DECAL_HZ) * ppm, M = (m) => m * ppm;
    const p0 = teamPalette(teams[0]), p1 = teamPalette(teams[1]);

    // --- centre: starburst + disc + wordmark
    const cx = X(0), cz = Z(0);
    ctx.save();
    ctx.translate(cx, cz);
    const spikes = 22;
    const burst = (r0, r1, rot) => {
      ctx.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const a = rot + (i / (spikes * 2)) * Math.PI * 2;
        const wob = 1 + 0.1 * Math.sin(i * 2.4) + 0.06 * Math.sin(i * 5.1);
        const r = (i % 2 === 0 ? r1 * wob : r0);
        const px = Math.cos(a) * r * 1.22, py = Math.sin(a) * r * 0.9;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
    };
    burst(M(2.25), M(3.2), 0.07);
    ctx.fillStyle = '#16092b'; ctx.fill();
    burst(M(2.1), M(3.0), 0.07);
    let g = ctx.createRadialGradient(0, 0, M(0.6), 0, 0, M(3.4));
    g.addColorStop(0, '#fff06a'); g.addColorStop(0.45, '#ffb21c'); g.addColorStop(0.8, '#ff5a14'); g.addColorStop(1, '#e1261b');
    ctx.fillStyle = g; ctx.fill();
    // centre disc (the centre circle) in the home colours with ball seams
    ctx.beginPath(); ctx.arc(0, 0, M(C.centerR - 0.03), 0, Math.PI * 2);
    ctx.fillStyle = mixHex(p0.dark, '#0a0a18', 0.35); ctx.fill();
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, M(C.centerR - 0.04), 0, Math.PI * 2); ctx.clip();
    ctx.strokeStyle = p0.loud; ctx.lineWidth = M(0.09); ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.moveTo(-M(2), 0); ctx.lineTo(M(2), 0); ctx.stroke();
    ctx.beginPath(); ctx.arc(-M(2.5), 0, M(1.9), -1.2, 1.2); ctx.stroke();
    ctx.beginPath(); ctx.arc(M(2.5), 0, M(1.9), Math.PI - 1.2, Math.PI + 1.2); ctx.stroke();
    ctx.restore();
    ctx.lineWidth = M(0.12); ctx.strokeStyle = p0.loud;
    ctx.beginPath(); ctx.arc(0, 0, M(C.centerR - 0.2), 0, Math.PI * 2); ctx.stroke();
    // wordmark
    blockText(ctx, 'RIM RIOT', M(0.0), -M(0.18), M(1.3), {
      fill: '#ffffff', outline: '#16092b', outlineW: 0.12, shadow: '#16092b', shadowOff: [0.09, 0.12],
      weight: 0.215, track: 0.1, skew: -0.2, maxW: M(6.9),
    });
    // ribbon
    const rw = M(4.3), rh = M(0.5), ry = M(1.02);
    ctx.fillStyle = '#16092b';
    ctx.beginPath();
    ctx.moveTo(-rw / 2 - rh * 0.5, ry - rh / 2); ctx.lineTo(rw / 2 + rh * 0.5, ry - rh / 2); ctx.lineTo(rw / 2, ry);
    ctx.lineTo(rw / 2 + rh * 0.5, ry + rh / 2); ctx.lineTo(-rw / 2 - rh * 0.5, ry + rh / 2); ctx.lineTo(-rw / 2, ry); ctx.closePath(); ctx.fill();
    blockText(ctx, 'THE RIOT CIRCUIT', 0, ry, M(0.26), { fill: '#ffe45c', weight: 0.2, track: 0.2, maxW: rw * 0.92 });
    ctx.restore();

    // --- sideline wordmarks
    const zFar = -(C.halfW + C.apron * 0.5 + 0.08), zNear = (C.halfW + C.apron * 0.5 + 0.08);
    const wm = (txt, x, z, h, fill, out, maxW) => blockText(ctx, txt, X(x), Z(z), M(h), {
      fill, outline: out, outlineW: 0.1, weight: 0.22, track: 0.14, skew: -0.16, maxW: M(maxW) });
    wm(`${teams[0].city}`, -7.6, zFar, 1.0, p0.light, mixHex(p0.dark, '#000000', 0.5), 7.5);
    wm(`${teams[1].city}`, 7.6, zFar, 1.0, p1.light === p0.apron ? '#ffffff' : p1.light, mixHex(p1.dark, '#000000', 0.5), 7.5);
    wm('RIM RIOT', -7.4, zNear, 1.05, '#ffffff', '#e1261b', 7);
    wm('RIM RIOT', 7.4, zNear, 1.05, '#ffffff', '#e1261b', 7);
    wm('THE RIOT CIRCUIT', 0, zNear, 0.5, '#ffe45c', null, 5.2);

    // --- baseline wordmarks (letter tops face away from the court)
    const base = (team, pal, sign) => {
      const x = sign * (C.halfL + C.apron * 0.5 + 0.1);
      for (const [txt, z] of [[team.name, -3.9 * sign], [team.name, 3.9 * sign]]) {
        ctx.save();
        ctx.translate(X(x), Z(z));
        ctx.rotate(sign * Math.PI / 2);
        blockText(ctx, txt, 0, 0, M(1.25), { fill: luminance(pal.loud) > 0.12 ? pal.loud : pal.light, outline: '#ffffff', outlineW: 0.05,
          weight: 0.24, track: 0.14, skew: -0.16, maxW: M(4.9) });
        ctx.restore();
      }
    };
    base(teams[0], p0, -1);
    base(teams[1], p1, 1);
    decalTex.needsUpdate = true;

    // --- shader colours
    uniforms.uKey0.value.set(p0.loud);
    uniforms.uKey1.value.set(p1.loud);
    uniforms.uApron.value.set(p0.apron);
    uniforms.uStripe.value.set(p0.loud);
  }

  function dispose() {
    rt.dispose(); geo.dispose(); mat.dispose(); decalTex.dispose();
  }

  return { mesh, mirror: state, uniforms, paint, dispose, renderTarget: rt };
}
