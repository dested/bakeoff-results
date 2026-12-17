// The pinball cabinet. Geometry is authored in millimetres (origin on the floor under the middle
// of the cabinet, +z toward the player) and merged per material. All opaque parts share one
// MeshStandardMaterial configuration (map + roughnessMap + emissiveMap), so they need a single
// shader program; the glass is one small raw shader.
import * as THREE from 'three';
import '@fontsource/barlow-condensed/700.css';
import { REFLECT_LAYER, noiseTexture, smudgeTexture } from './shared.ts';
import { ATLAS, atlasUV, backlight, canvas, defaultBackglass, drawDecals, litAtlas, litUV, spillTexture } from './art.ts';
import { Bucket, box, crown, extrudeX, extrudeY, extrudeZ, roundPoly, sheet, turned, type P2 } from './geo.ts';

export interface CabinetOptions {
  W: number; H: number; slope: number; name: string; titleFont: string;
  colors: { base: string; primary: string; secondary: string; accent: string; cabinet: string; metal: 'chrome' | 'brass' | 'copper' | 'black'; gi: string };
  backglass: CanvasImageSource | null;
  sideArt: CanvasImageSource | null;
  display: THREE.Texture | null;
  envMap: THREE.Texture;
}

const METALS = {
  chrome: { color: [0.80, 0.81, 0.83], rough: 0.17 },
  brass: { color: [0.83, 0.55, 0.22], rough: 0.30 },
  copper: { color: [0.82, 0.42, 0.26], rough: 0.30 },
  black: { color: [0.085, 0.085, 0.095], rough: 0.34 },
} as const;

const SIDE_T = 24;      // side panel thickness
const FRONT_T = 22;

let white: THREE.DataTexture | null = null;
const whiteTex = () => {
  if (!white) { white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.colorSpace = THREE.SRGBColorSpace; white.needsUpdate = true; }
  return white;
};

const GLASS_VERT = /* glsl */ `
precision highp float;
in vec3 position; in vec3 normal; in vec2 uv;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
out vec3 vP; out vec3 vN; out vec2 vK;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vK = uv; gl_Position = projectionMatrix * viewMatrix * w; }`;
// Reflection only, added on top: environment plus the mirrored backglass on the playfield glass.
const GLASS_FRAG = /* glsl */ `
precision highp float; precision highp samplerCube; precision highp sampler2D;
in vec3 vP; in vec3 vN; in vec2 vK; out vec4 o;
uniform samplerCube envMap; uniform sampler2D tArt, tNoise; uniform vec3 cameraPosition, uArtCol;
uniform vec4 uArt; uniform float uArtZ; uniform float uEnv; // world rect of the backglass: centre x, centre y, half w, half h
void main() {
  vec3 V = normalize(vP - cameraPosition), N = vN;
  float c = -dot(V, N);
  if (c <= 0.0) discard;
  vec3 R = reflect(V, N);
  float f = min(0.04 + 0.96 * pow(1.0 - c, 5.0), 0.30);
  // a camera right at the glass shoots through it, as a photographer would
  if (vK.x > 0.5) f *= smoothstep(0.4, 3.4, dot(cameraPosition - vP, N));
  float film = texture(tNoise, vP.xz * 0.16 + vP.yx * 0.11).g; // a breath of dust and wiped glass
  vec3 col = min(textureLod(envMap, R, 1.4).rgb, vec3(9.0)) * uEnv * mix(0.45, 1.0, vK.x);
  if (vK.x > 0.5 && R.z < 0.0) {
    float t = (uArtZ - vP.z) / R.z;
    vec2 q = (vP.xy + R.xy * t - uArt.xy) / uArt.zw;
    vec2 e = smoothstep(vec2(1.03), vec2(0.97), abs(q));
    vec3 art = textureLod(tArt, q * 0.5 + 0.5, 1.5).rgb * uArtCol;
    col = mix(col, art, e.x * e.y);
  }
  o = vec4(col * f + uArtCol * 0.0012 * film * vK.x, 0.0);
}`;

export class Cabinet {
  group = new THREE.Group();
  pf = new THREE.Group();
  plunger: THREE.Object3D;
  /** World-space height of the backglass centre and its z, relative to the group (units). */
  readonly backglassCenter = new THREE.Vector3();

  private junk: { dispose(): void }[] = [];
  private mats: Record<'translite' | 'display' | 'blade' | 'lit' | 'btnL' | 'btnR' | 'start', THREE.MeshStandardMaterial>;
  private glassMat: THREE.RawShaderMaterial;
  private glass: THREE.Mesh;
  private buttons: THREE.Mesh[] = [];
  private press = [0, 0]; private pressGoal = [0, 0];
  private gi = 1;
  private flashColor = new THREE.Color(1, 1, 1);
  private flashAmt = 0;
  private giColor: THREE.Color;
  private disposed = false;

  constructor(private o: CabinetOptions) {
    const { W, H, colors } = o;
    this.group.name = `cabinet-${o.name}`;
    const th = THREE.MathUtils.degToRad(o.slope), cs = Math.cos(th), sn = Math.sin(th);
    const hw = W / 2, Y0 = 920;
    /** playfield-local (z along the table, height) → cabinet (z, y) */
    const S = (lz: number, ly: number): [number, number] => [(lz - H / 2) * cs + ly * sn, Y0 - (lz - H / 2) * sn + ly * cs];
    const body = new THREE.Group(); body.scale.setScalar(0.01);
    this.group.add(body);
    this.pf.name = 'pf';
    this.pf.scale.setScalar(0.01); this.pf.rotation.x = th;
    { const [z, y] = S(0, 0); this.pf.position.set(-hw / 100, y / 100, z / 100); }
    this.group.add(this.pf);
    const pfToBody = new THREE.Matrix4().makeRotationX(th).setPosition(-hw, S(0, 0)[1], S(0, 0)[0]);

    // ---- key lines
    const GF = 64, GB = 97;                       // glass height above the playfield, front and back
    const [azGlass, ayGlass] = S(0, GB + 3), [bz, by] = S(H, GF + 3);
    const m = (by - ayGlass) / (bz - azGlass);
    const top = (z: number) => ayGlass + (z - azGlass) * m;        // top edge of the wooden sides
    const zf = S(H, 0)[0] + 34, zb = S(0, 0)[0] - 218;             // front and back of the cabinet
    const yBot0 = top(zf) - 396, bot = (z: number) => yBot0 + (zf - z) * 0.042;
    const ox = hw + SIDE_T;                                        // outer half width
    const tilt = Math.atan(-m);

    const chrome = new Bucket(420), satin = new Bucket(420), paint = new Bucket(700), matte = new Bucket(420);
    const decal = new Bucket(), blade = new Bucket(), lit = new Bucket(), start = new Bucket(), glass = new Bucket();

    // ---- wooden body
    for (const s of [-1, 1]) {
      const x0 = s > 0 ? hw + 0.4 : -ox, x1 = s > 0 ? ox : -hw - 0.4;
      paint.add(extrudeX([[zb, bot(zb), 5], [zf - FRONT_T, bot(zf - FRONT_T), 1], [zf - FRONT_T, top(zf - FRONT_T), 1], [zb, top(zb), 5]], x0, x1, 3, 2));
      // printed decal, trapezoid-mapped on a fine grid so the art does not kink
      const a = 9, uv = atlasUV(ATLAS.side);
      const Z = (u: number) => zb + a + u * (zf - 5 - zb - a);
      decal.add(sheet(28, 3, (u, v) => { const z = Z(u), b = bot(z) + a, t = top(z) - a; return [s * (ox + 0.35), b + (t - b) * v, z]; },
        new THREE.Vector3(s, 0, 0), (u, v) => uv(s > 0 ? 1 - u : u, v)));
    }
    paint.add(extrudeX([[zf - FRONT_T, bot(zf), 1], [zf, bot(zf), 3], [zf, top(zf) - 14, 3], [zf - FRONT_T, top(zf) - 14, 1]], -ox, ox, 3, 2));
    { const a = 6, uv = atlasUV(ATLAS.front), y0 = bot(zf) + a, y1 = top(zf) - 30;
      decal.add(sheet(1, 1, (u, v) => [-ox + a + u * 2 * (ox - a), y0 + (y1 - y0) * v, zf + 0.35], new THREE.Vector3(0, 0, 1), uv)); }
    paint.add(box(-hw, hw, bot(zb) + 2, top(zb) - 2, zb + 2, zb + 18, 2));
    matte.add(sheet(1, 1, (u, v) => [(u - 0.5) * 2 * hw, bot(zb + (zf - zb) * v) + 14, zb + 4 + (zf - zb - 12) * v], new THREE.Vector3(0, -1, 0), (u, v) => [u, v]));

    // ---- inner walls from the playfield edge to the glass
    for (const s of [-1, 1]) blade.add(sheet(24, 2, (u, v) => {
      const lz = -3 + u * (H + 9), ly = -16 + v * (GB + (GF - GB) * (lz / H) + 18);
      const [z, y] = S(lz, ly); return [s * hw, y, z];
    }, new THREE.Vector3(-s, 0, 0), (u, v) => [s > 0 ? u : 1 - u, v]));
    const nBack = new THREE.Vector3(0, sn, cs);
    blade.add(sheet(8, 2, (u, v) => { const [z, y] = S(-1.5, -16 + v * (GB + 18)); return [(u - 0.5) * W, y, z]; }, nBack, (u, v) => [0.15 + u * 0.5, v]));
    blade.add(sheet(8, 1, (u, v) => { const [z, y] = S(H + 4, -16 + v * (GF + 16)); return [(u - 0.5) * W, y, z]; }, nBack.clone().negate(), (u, v) => [0.2 + u * 0.4, v]));

    // ---- side rails: rolled sheet metal over the top edge with a lip down the outside
    const zRail0 = azGlass + 6, zRail1 = zf - 34;
    for (const s of [-1, 1]) {
      const x = (v: number) => s * v;
      const prof: P2[] = [[x(hw - 7), 1], [x(hw - 7), 8, 3.5], [x((hw + ox) / 2), 13.5, 70], [x(ox + 7), 7.5, 7], [x(ox + 7.6), -10, 60], [x(ox + 6.4), -27, 1], [x(ox + 3.6), -27], [x(ox + 3.6), 1]];
      const len = (zRail1 - zRail0) / Math.cos(tilt), g = extrudeZ(prof, -len / 2, len / 2, 1.2, 2);
      crown(g, 'z', len / 2, 0.06).translate(0, 0, len / 2).rotateX(tilt).translate(0, top(zRail0), zRail0);
      chrome.add(g);
      // glass channel: thin black strip inside the rail
      satin.add(extrudeZ([[x(hw - 12), -3], [x(hw - 12), 3, 1], [x(hw - 6), 3, 1], [x(hw - 6), -3]], 0, (zRail1 - zRail0) / Math.cos(tilt)).rotateX(tilt).translate(0, top(zRail0) + 1, zRail0));
    }
    // ---- lockdown bar
    chrome.add(crown(extrudeX([
      [zf - 50, top(zf - 50) - 2, 1], [zf - 50, top(zf - 50) + 10, 5], [zf - 20, top(zf - 20) + 15, 110], [zf + 13, top(zf + 13) + 8, 17], [zf + 14.5, top(zf) - 18, 60], [zf + 11.5, top(zf) - 33, 2], [zf + 6, top(zf) - 33], [zf + 6, top(zf) - 6],
    ], -(ox + 10), ox + 10, 5, 4), 'x', ox, 0.10));
    satin.add(extrudeX([[zf - 56, top(zf - 56) - 4], [zf - 56, top(zf - 56) + 4, 2], [zf - 47, top(zf - 47) + 4, 2], [zf - 47, top(zf - 47) - 4]], -hw, hw));

    // ---- legs: folded steel, tapered, slightly splayed, with bolts and levelers
    for (const s of [-1, 1]) for (const f of [1, -1]) {
      const zc = f > 0 ? zf : zb, yTop = bot(zc) + 118, yFoot = 34;
      const g = extrudeY([[-54, 2.2], [-54, 5, 1.6], [-28, 7.4, 120], [6, 6, 10], [7.4, -28, 120], [5, -54, 1.6], [2.2, -54], [2.2, 2.2, 6.5]], yFoot, yTop, 1.2, 2);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const k = (yTop - p.getY(i)) / (yTop - yFoot), t = 1 - 0.36 * k, d = 13 * k;
        p.setX(i, p.getX(i) * t + d); p.setZ(i, p.getZ(i) * t + d);
      }
      const nn = g.attributes.normal, v = new THREE.Vector3(); // sheet steel is never quite flat
      for (let i = 0; i < nn.count; i++) {
        const k = (yTop - p.getY(i)) / (yTop - yFoot);
        v.fromBufferAttribute(nn, i); if (Math.abs(v.y) < 0.5) { v.y += 0.10 - 0.30 * k; v.normalize(); nn.setXYZ(i, v.x, v.y, v.z); }
      }
      const M = new THREE.Matrix4().makeScale(s, 1, f).setPosition(s * ox, 0, zc);
      const flip = s * f < 0;
      g.applyMatrix4(M); if (flip) flipWinding(g);
      chrome.add(g);
      const foot = new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(s * (ox + 9), 0, zc + f * 9);
      chrome.add(turned([[0.1, 0], [21, 0, 1], [22, 4, 2], [14, 10, 4], [6.5, 13, 1], [6.5, 46], [0.1, 46]], 20), foot);
      chrome.add(new THREE.CylinderGeometry(12, 12, 8, 6).translate(0, 30, 0), new THREE.Matrix4().setPosition(s * (ox + 9), 0, zc + f * 9));
      for (const dy of [28, 82]) {
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(s, 0, f).normalize());
        const at = new THREE.Matrix4().compose(new THREE.Vector3(s * (ox + 2.6), yTop - dy, zc + f * 2.6), q, new THREE.Vector3(1, 1, 1));
        chrome.add(turned([[11, 0], [11, 2, 0.8], [8.4, 2.6], [8.4, 7, 1], [5.5, 10, 4], [0.1, 11]], 18), at);
      }
    }

    // ---- coin door
    const doorY = (bot(zf) + top(zf) - 34) / 2 - 16, dz = zf;
    satin.add(box(-162, 162, doorY - 132, doorY + 132, dz - 4, dz + 5, 3, 3));
    chrome.add(extrudeZ([[-153, doorY - 123, 10], [153, doorY - 123, 10], [153, doorY + 123, 10], [-153, doorY + 123, 10]], dz + 4, dz + 7.5, 1.4, 2, [hole(-147, 147, doorY - 117, doorY + 117, 7)]));
    satin.add(box(-146, 146, doorY - 116, doorY + 116, dz, dz + 9, 3, 3));
    for (const x of [-66, 66]) {
      const y = doorY + 22;
      chrome.add(extrudeZ([[x - 37, y - 64, 7], [x + 37, y - 64, 7], [x + 37, y + 64, 7], [x - 37, y + 64, 7]], dz + 8, dz + 17, 3, 3, [hole(x - 24, x + 24, y - 50, y + 4, 4), hole(x - 4, x + 4, y + 16, y + 48, 2)]));
      matte.add(box(x - 30, x + 30, y - 58, y + 58, dz + 6, dz + 10, 1, 1));
      const uv = litUV(0, 0);
      lit.add(sheet(1, 1, (u, v) => [x - 21 + 42 * u, y - 47 + 48 * v, dz + 14], new THREE.Vector3(0, 0, 1), uv));
      satin.add(box(x - 34, x + 34, doorY - 98, doorY - 58, dz + 8, dz + 13, 2.5, 2));
      matte.add(box(x - 26, x + 26, doorY - 92, doorY - 64, dz + 10, dz + 13.6, 1, 1));
    }
    chrome.add(turned([[13, 0], [13, 5, 2], [9, 6, 1], [9, 11, 2], [0.1, 11.5]], 24), new THREE.Matrix4().setPosition(0, doorY - 76, dz + 8));
    matte.add(box(-1.3, 1.3, doorY - 82, doorY - 70, dz + 18, dz + 20, 0.4, 1));
    chrome.add(new THREE.CylinderGeometry(4.5, 4.5, 232, 14).translate(-155, doorY, dz + 8));

    // ---- start button
    const sx = -205, sy = top(zf) - 108;
    chrome.add(turned([[23, 0], [23, 5, 2], [18.5, 7, 1.5], [17.5, 4]], 36), new THREE.Matrix4().setPosition(sx, sy, zf));
    { const uv = litUV(1, 0), g = turned([[16.8, 0], [16.8, 9, 2.5], [0.1, 10.6]], 36), p = g.attributes.position, t = g.attributes.uv;
      for (let i = 0; i < p.count; i++) { const [a, b] = uv(p.getX(i) / 35 + 0.5, p.getY(i) / 35 + 0.5); t.setXY(i, a, b); }
      start.add(g, new THREE.Matrix4().setPosition(sx, sy, zf + 1)); }

    // ---- flipper buttons: bezel on the rail side, plunger caps move
    const [bzBtn, byBtn] = [zf - 74, top(zf - 74) - 62];
    const cap = turned([[12.6, -4], [12.6, 5, 3], [0.1, 6.2]], 32);
    for (const s of [-1, 1]) {
      const rot = new THREE.Matrix4().makeRotationY(s * Math.PI / 2).setPosition(s * ox, byBtn, bzBtn);
      chrome.add(turned([[20.5, 0], [20.5, 3.5, 1.8], [14.6, 5.5, 1.5], [13.4, 2]], 36), rot);
    }

    // ---- plunger: housing on the front, rod and knob in their own group
    const px = W - 22, py = 14;
    const rig = new THREE.Group(); rig.scale.setScalar(0.01); rig.rotation.copy(this.pf.rotation); rig.position.copy(this.pf.position);
    this.group.add(rig);
    this.plunger = new THREE.Group(); this.plunger.name = 'plunger';
    rig.add(this.plunger);
    const front = H + 34 + 3;
    chrome.add(extrudeZ([[-25, -25, 9], [25, -25, 9], [25, 25, 9], [-25, 25, 9]], 0, 5, 1.6, 3), new THREE.Matrix4().makeTranslation(px, py, front - 1).premultiply(pfToBody));
    chrome.add(turned([[17, 0], [17, 6, 2], [12.5, 10, 3], [12.5, 24, 2], [8, 25.5, 1], [6.5, 22]], 32), new THREE.Matrix4().makeTranslation(px, py, front + 3).premultiply(pfToBody));
    for (const [ax, ay] of [[-18, -18], [18, -18], [-18, 18], [18, 18]]) chrome.add(turned([[3.6, 0], [3.2, 1.8, 1], [0.1, 2.4]], 12), new THREE.Matrix4().makeTranslation(px + ax, py + ay, front + 4).premultiply(pfToBody));
    const rod = new Bucket(420), knob = new Bucket(420);
    rod.add(turned([[0.1, 0], [5.2, 0.4, 0.8], [5.2, 60], [4.2, 61], [4.2, 178], [7.5, 179], [7.5, 184, 1], [5, 186]], 20));
    knob.add(turned([[4.5, 183], [10, 185, 3], [8.6, 194, 6], [17.5, 207, 10], [17.2, 219, 9], [0.1, 226]], 36));
    const rodZ = front + 33 - 178;

    // ---- backbox
    const F = azGlass + 14, tw = Math.max(W + 138, 640), thh = tw * 0.8, bx = tw / 2 + 26;
    const b0 = top(F) + 13, D = 205, panelH = 150;
    const yP0 = b0 + 18, yP1 = yP0 + panelH, yT0 = yP1 + 14, yT1 = yT0 + thh, b1 = yT1 + 30;
    for (const s of [-1, 1]) {
      const x0 = s > 0 ? bx - 22 : -bx, x1 = s > 0 ? bx : -bx + 22;
      paint.add(extrudeX([[F - D, b0, 8], [F, b0, 6], [F, b1, 6], [F - D, b1, 8]], x0, x1, 3, 2));
      const uv = atlasUV(ATLAS.wing);
      decal.add(sheet(1, 1, (u, v) => [s * (bx + 0.35), b0 + 9 + (b1 - b0 - 18) * v, F - D + 9 + (D - 18) * u], new THREE.Vector3(s, 0, 0), (u, v) => uv(s > 0 ? 1 - u : u, v)));
      // hinge arm on the cabinet side with its pivot bolt
      const hz = F - 112;
      chrome.add(extrudeX([[hz - 20, b0 - 96, 9], [hz + 20, b0 - 96, 9], [hz + 20, b0 + 2], [hz - 20, b0 + 2]], s > 0 ? ox + 0.6 : -ox - 4.6, s > 0 ? ox + 4.6 : -ox - 0.6, 1, 2));
      chrome.add(turned([[13, 0], [13, 3, 1], [9, 4], [9, 8, 2], [0.1, 10]], 24), new THREE.Matrix4().makeRotationY(s * Math.PI / 2).setPosition(s * (ox + 4.4), b0 - 70, hz));
    }
    paint.add(box(-bx + 20, bx - 20, b1 - 24, b1, F - D, F, 4, 3));
    paint.add(box(-bx + 20, bx - 20, b0, b0 + 16, F - D, F, 4, 3));
    satin.add(box(-bx + 18, bx - 18, b0 + 8, b1 - 8, F - D + 2, F - D + 14, 1, 1));
    paint.add(box(-hw - 10, hw + 10, top(F - 30) - 10, b0 + 4, F - D + 20, F - 14, 3, 2));
    // bezels
    satin.add(box(-tw / 2 - 5, tw / 2 + 5, yT1 - 4, yT1 + 8, F - 24, F - 4, 3, 3));
    satin.add(box(-tw / 2 - 5, tw / 2 + 5, yP1 + 2, yT0 + 2, F - 24, F - 1.5, 4, 3));
    for (const s of [-1, 1]) satin.add(box(s * (tw / 2 + 1) - 6, s * (tw / 2 + 1) + 6, yP0 - 4, yT1 + 6, F - 24, F - 4, 3, 3));
    const fr = (x: number, y0: number, y1: number, d: number): P2[] => [[-x - d, y0 - d, 5], [x + d, y0 - d, 5], [x + d, y1 + d, 5], [-x - d, y1 + d, 5]];
    chrome.add(extrudeZ(fr(tw / 2 - 8, yT0 + 8, yT1 - 8, 3.6), F - 12, F - 5, 1.3, 2, [hole(-tw / 2 + 8, tw / 2 - 8, yT0 + 8, yT1 - 8, 3)]));
    // speaker panel
    const dispW = tw - 2 * 152, dispH = dispW / 4, yc = (yP0 + yP1) / 2, spx = tw / 2 - 78, spr = 52;
    const circle = (x: number) => new THREE.Path(Array.from({ length: 56 }, (_, i) => { const a = -(i + 0.5) / 56 * Math.PI * 2; return new THREE.Vector2(x + Math.cos(a) * spr, yc + Math.sin(a) * spr); }));
    satin.add(extrudeZ([[-tw / 2 - 2, yP0 - 6, 1], [tw / 2 + 2, yP0 - 6, 1], [tw / 2 + 2, yP1 + 6, 1], [-tw / 2 - 2, yP1 + 6, 1]], F - 17, F - 8, 1.6, 3,
      [circle(-spx), circle(spx), hole(-dispW / 2, dispW / 2, yc - dispH / 2, yc + dispH / 2, 5)]));
    chrome.add(extrudeZ(fr(dispW / 2, yc - dispH / 2, yc + dispH / 2, 5), F - 9, F - 4, 1.4, 2, [hole(-dispW / 2, dispW / 2, yc - dispH / 2, yc + dispH / 2, 4)]));
    for (const s of [-1, 1]) {
      const at = new THREE.Matrix4().setPosition(s * spx, yc, F - 9);
      chrome.add(turned([[spr + 5, 0], [spr + 5, 4, 1.6], [spr - 1, 5.5, 1.5], [spr - 2, 0]], 56), at);
      matte.add(turned([[spr, -6], [spr - 5, 0, 3], [spr - 11, -5, 3], [17, -26, 2], [15, -20, 6], [0.1, -14]], 48), at);
      const ringUV = litUV(0, 1), ring = turned([[spr + 1.6, 4.2], [spr - 0.6, 5.4], [spr - 2.6, 3]], 56), t = ring.attributes.uv;
      for (let i = 0; i < t.count; i++) { const [a, b] = ringUV(0.5, 0.5); t.setXY(i, a, b); }
      lit.add(ring, new THREE.Matrix4().setPosition(s * spx, yc, F - 8));
      for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + k * Math.PI / 2; chrome.add(turned([[3.2, 0], [2.8, 1.6, 0.8], [0.1, 2.2]], 10), new THREE.Matrix4().setPosition(s * spx + Math.cos(a) * (spr + 13), yc + Math.sin(a) * (spr + 13), F - 8)); }
    }

    // ---- glass
    glass.add(sheet(1, 1, (u, v) => { const lz = -2 + v * (H - 8), [z, y] = S(lz, GB + (GF - GB) * (lz / H)); return [(u - 0.5) * (W - 8), y, z]; },
      new THREE.Vector3(0, Math.cos(tilt), Math.sin(tilt)), () => [1, 0]));
    glass.add(sheet(1, 1, (u, v) => [(u - 0.5) * (tw - 14), yT0 + 6 + (thh - 12) * v, F - 8], new THREE.Vector3(0, 0, 1), () => [0, 0]));
    glass.add(sheet(1, 1, (u, v) => [(u - 0.5) * dispW, yc + (v - 0.5) * dispH, F - 10], new THREE.Vector3(0, 0, 1), () => [0, 0]));

    // ---- materials
    const noise = noiseTexture(), smudge = smudgeTexture(), w1 = whiteTex();
    const std = (color: THREE.ColorRepresentation, roughness: number, metalness: number, p: Partial<THREE.MeshStandardMaterialParameters> = {}) => {
      const x = new THREE.MeshStandardMaterial({ color, roughness, metalness, map: w1, emissiveMap: w1, emissive: 0x000000, roughnessMap: smudge, envMap: o.envMap, envMapIntensity: 1, ...p });
      this.junk.push(x);
      return x;
    };
    const lin = (c: readonly [number, number, number] | readonly number[]) => new THREE.Color(c[0], c[1], c[2]);
    const metal = METALS[colors.metal] ?? METALS.chrome;
    const art = this.art(tw, thh);
    const decals = this.decals();
    const litTex = this.tex(litAtlas(colors));
    document.fonts?.load('700 40px "Barlow Condensed"').then(() => { if (!this.disposed) { litTex.image = litAtlas(colors); litTex.needsUpdate = true; } });
    const spill = this.tex(spillTexture());
    this.giColor = new THREE.Color(colors.gi);
    const primary = new THREE.Color(colors.primary);
    const chromeMat = std(lin(metal.color), metal.rough, 1);
    const blackMat = std(new THREE.Color(0.012, 0.012, 0.013), 0.82, 0.0);
    const matteMat = std(new THREE.Color(0.006, 0.006, 0.007), 1.3, 0, { envMapIntensity: 0.5 });
    const paintMat = std(new THREE.Color(colors.cabinet).multiplyScalar(0.55), 0.36, 0);
    this.mats = {
      translite: std(0x000000, 0.9, 0, { emissiveMap: art, emissive: 0xffffff, envMapIntensity: 0.3 }),
      display: std(0x020202, 0.6, 0, { emissiveMap: o.display ?? w1, emissive: o.display ? 0xffffff : 0x000000, envMapIntensity: 0.1 }),
      blade: std(new THREE.Color(0.006, 0.006, 0.007), 0.24, 0, { emissiveMap: spill, emissive: this.giColor }),
      lit: std(0x050505, 0.5, 0, { emissiveMap: litTex, emissive: 0xffffff }),
      start: std(0x050505, 0.4, 0, { emissiveMap: litTex, emissive: 0xffffff }),
      btnL: std(primary.clone().multiplyScalar(0.5), 0.35, 0, { emissive: primary }),
      btnR: std(primary.clone().multiplyScalar(0.5), 0.35, 0, { emissive: primary }),
    };
    const knobMat = std(colors.metal === 'black' ? new THREE.Color(colors.primary).multiplyScalar(0.6) : new THREE.Color(0.010, 0.010, 0.011), 0.2, 0);
    const decalMat = std(0xffffff, 0.34, 0, { map: decals });

    this.glassMat = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: GLASS_VERT, fragmentShader: GLASS_FRAG,
      uniforms: {
        envMap: { value: o.envMap }, tArt: { value: art }, tNoise: { value: noise }, uArtCol: { value: new THREE.Color(1, 1, 1) },
        uArt: { value: new THREE.Vector4(0, (yT0 + yT1) / 200, tw / 200, thh / 200) }, uArtZ: { value: (F - 14) / 100 }, uEnv: { value: 0.55 },
      },
      transparent: true, depthWrite: false, blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    });
    this.junk.push(this.glassMat);

    // ---- meshes
    const mesh = (b: Bucket, mat: THREE.Material, parent: THREE.Object3D = body, cast = true) => {
      const g = b.build(), x = new THREE.Mesh(g, mat);
      x.castShadow = cast; x.receiveShadow = true; x.layers.enable(REFLECT_LAYER);
      this.junk.push(g); parent.add(x);
      return x;
    };
    mesh(chrome, chromeMat); mesh(satin, blackMat); mesh(paint, paintMat); mesh(matte, matteMat, body, false);
    mesh(decal, decalMat, body, false); mesh(blade, this.mats.blade, body, false);
    mesh(lit, this.mats.lit, body, false); mesh(start, this.mats.start, body, false);
    const b = new Bucket().add(sheet(1, 1, (u, v) => [(u - 0.5) * (tw - 10), yT0 + 5 + (thh - 10) * v, F - 14], new THREE.Vector3(0, 0, 1), (u, v) => [u, v]));
    mesh(b, this.mats.translite, body, false);
    const d = new Bucket().add(sheet(1, 1, (u, v) => [(u - 0.5) * dispW, yc + (v - 0.5) * dispH, F - 15], new THREE.Vector3(0, 0, 1), (u, v) => [u, v]));
    mesh(d, this.mats.display, body, false);
    this.glass = mesh(glass, this.glassMat, body, false);
    this.glass.renderOrder = 10;
    this.glass.layers.set(0);
    this.glass.onBeforeRender = () => { // art rectangle in world space: the group only ever translates
      const p = this.group.matrixWorld.elements, v = this.glassMat.uniforms.uArt.value as THREE.Vector4;
      v.x = p[12]; v.y = (yT0 + yT1) / 200 + p[13]; this.glassMat.uniforms.uArtZ.value = (F - 14) / 100 + p[14];
    };
    const r1 = mesh(rod, chromeMat, this.plunger), r2 = mesh(knob, knobMat, this.plunger);
    for (const r of [r1, r2]) r.position.set(px, py, rodZ);
    for (const s of [-1, 1]) {
      const g = s < 0 ? cap : cap.clone();
      const x = new THREE.Mesh(g, s < 0 ? this.mats.btnL : this.mats.btnR);
      x.rotation.y = s * Math.PI / 2; x.position.set(s * (ox + 2), byBtn, bzBtn);
      x.userData.x = s * (ox + 2); x.layers.enable(REFLECT_LAYER);
      this.junk.push(g); body.add(x); this.buttons.push(x);
    }
    this.backglassCenter.set(0, (yT0 + yT1) / 200, F / 100);
    this.setGI(1);
  }

  private tex(c: HTMLCanvasElement) {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    this.junk.push(t);
    return t;
  }
  /** Redraws once the title font is in: the caller may construct before fonts are ready. */
  private whenFont(draw: () => void) {
    draw();
    const q = `64px ${this.o.titleFont}`;
    if (document.fonts && !document.fonts.check(q)) document.fonts.load(q, this.o.name).then(() => { if (!this.disposed) draw(); }, () => {});
  }
  private art(_w: number, _h: number) {
    const [c, g] = canvas(1400, 1120), t = this.tex(c), o = this.o;
    const draw = () => {
      if (o.backglass) g.drawImage(o.backglass, 0, 0, 1400, 1120); else defaultBackglass(g, 1400, 1120, o.name, o.titleFont, o.colors);
      backlight(g, 1400, 1120);
      t.needsUpdate = true;
    };
    if (o.backglass) draw(); else this.whenFont(draw);
    return t;
  }
  private decals() {
    const [c, g] = canvas(ATLAS.w, ATLAS.h), t = this.tex(c), o = this.o;
    const draw = () => { drawDecals(g, o.sideArt, o.name, o.titleFont, o.colors); t.needsUpdate = true; };
    if (o.sideArt) draw(); else this.whenFont(draw);
    return t;
  }

  /** 0 = rest, 1 = fully pulled (70 mm toward the player). */
  setPlunger(pull: number) { this.plunger.position.z = THREE.MathUtils.clamp(pull, 0, 1) * 70; }
  setButtons(left: boolean, right: boolean) { this.pressGoal[0] = left ? 1 : 0; this.pressGoal[1] = right ? 1 : 0; }
  setGI(level: number) { this.gi = level; this.light(0); }
  flash(color: THREE.ColorRepresentation, amount: number) {
    if (amount >= this.flashAmt) this.flashColor.set(color);
    this.flashAmt = Math.min(3, Math.max(this.flashAmt, amount));
  }
  setGlassVisible(v: boolean) { this.glass.visible = v; }

  private light(t: number) {
    const gi = this.gi, f = this.flashAmt, m = this.mats, c = this.flashColor;
    const b = 0.34 + 0.95 * gi;
    m.translite.emissive.setRGB(b + f * (0.5 + c.r * 2.2), b + f * (0.5 + c.g * 2.2), b + f * (0.5 + c.b * 2.2));
    (this.glassMat.uniforms.uArtCol.value as THREE.Color).copy(m.translite.emissive);
    m.blade.emissive.copy(this.giColor).multiplyScalar(0.55 * gi);
    m.lit.emissive.setScalar(1.5);
    m.start.emissive.setScalar(1.1 + 0.8 * Math.max(0, Math.sin(t * 3.2)));
    if (this.o.display) m.display.emissive.setScalar(1.8);
    m.btnL.emissiveIntensity = 0.55 + 1.6 * this.press[0];
    m.btnR.emissiveIntensity = 0.55 + 1.6 * this.press[1];
  }

  update(dt: number, t: number) {
    this.flashAmt *= Math.exp(-dt * 7);
    if (this.flashAmt < 0.002) this.flashAmt = 0;
    for (let i = 0; i < 2; i++) {
      this.press[i] += (this.pressGoal[i] - this.press[i]) * (1 - Math.exp(-dt * 60));
      const x = this.buttons[i];
      x.position.x = x.userData.x - Math.sign(x.userData.x) * 4.2 * this.press[i];
    }
    this.light(t);
  }

  dispose() {
    this.disposed = true;
    for (const j of this.junk) j.dispose();
    this.junk = [];
    this.group.removeFromParent();
  }
}

function hole(x0: number, x1: number, y0: number, y1: number, r: number) {
  return new THREE.Path(roundPoly([[x0, y0, r], [x0, y1, r], [x1, y1, r], [x1, y0, r]]));
}

function flipWinding(g: THREE.BufferGeometry) {
  for (const a of Object.values(g.attributes) as THREE.BufferAttribute[]) {
    const n = a.itemSize, d = a.array;
    for (let i = 0; i < a.count; i += 3) for (let k = 0; k < n; k++) { const t = d[(i + 1) * n + k]; d[(i + 1) * n + k] = d[(i + 2) * n + k]; d[(i + 2) * n + k] = t; }
  }
}
