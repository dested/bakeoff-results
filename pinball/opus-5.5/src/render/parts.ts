/** Turns every part of a table into 3D models. Static pieces are merged; moving ones keep a handle. */
import * as THREE from 'three';
import type { Table } from '../engine/game';
import { samplePath } from '../engine/geometry';
import type { Part } from '../engine/types';
import { color, luma, mix, mkCanvas, paintCap, paintDisc, paintPlastic, pick, rgb, saturation } from './art';
import { bounds, circlePts, curtain, flat, lathe, Pile, rampLine, ribbon, slab, sweep, tube, uvBox, type P2 } from './geo';
import { Mats, texture } from './materials';
import { buildToy, type Toy } from './toys';

export interface Insert { id: string; mat: THREE.MeshPhysicalMaterial; glow: THREE.MeshBasicMaterial; gm: THREE.Mesh; level: number; flash: number; x: number; y: number; col: THREE.Color }
export interface BumperM { part: number; ring: THREE.Object3D; cap: THREE.Object3D; mat: THREE.MeshPhysicalMaterial; hit: number; col: THREE.Color; body: THREE.MeshPhysicalMaterial }
export class PartModels {
  root = new THREE.Group();
  flippers: THREE.Group[] = [];
  bumpers = new Map<number, BumperM>();
  drops = new Map<number, { g: THREE.Group; y: number; hit: number; drop: boolean; nx: number; ny: number }>();
  slings = new Map<number, { arm: THREE.Object3D; plastic: THREE.Object3D; hit: number; nx: number; ny: number }>();
  spinners = new Map<number, THREE.Object3D>();
  gates = new Map<number, { o: THREE.Object3D; hit: number; dir: number }>();
  discs = new Map<number, THREE.Object3D>();
  inserts = new Map<string, Insert>();
  toys: Toy[] = [];
  plunger: THREE.Object3D | null = null;
  holesCut: P2[][] = [];
  bulbs: { x: number; y: number; z: number }[] = [];
  giMats: THREE.MeshBasicMaterial[] = [];
  private pile = new Pile(); private under = new Pile();

  constructor(public T: Table, public M: Mats) {
    for (const p of T.parts) if (p.type === 'hole') this.holesCut.push(circlePts(p.at[0], p.at[1], (p.r ?? 19) + 1, 40));
  }
  /** `breathe` lets the caller spread the work over several frames. */
  async build(breathe?: () => Promise<void>) {
    const { T, M } = this;
    for (let i = 0; i < T.parts.length; i++) { const p = T.parts[i]; try { this.part(p, i); } catch (e) { console.warn('model', p.type, p.id, e); } if (breathe) await breathe(); }
    await this.pile.build(this.root, {}, breathe); await this.under.build(this.root, { cast: false }, breathe);
    const bg = new THREE.SphereGeometry(3.2, 10, 8); const im = new THREE.InstancedMesh(bg, M.bulb, Math.max(1, this.bulbs.length)); const m = new THREE.Matrix4(); this.bulbs.forEach((b, i) => im.setMatrixAt(i, m.makeTranslation(b.x, b.z, b.y))); im.count = this.bulbs.length; this.root.add(im);
  }
  private col(c: string | undefined, f: string) { return color(this.T.def, c, f); }
  private mesh(g: THREE.BufferGeometry, m: THREE.Material, cast = true) { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; return o; }

  private screw(x: number, y: number, z: number, r = 3.4) { this.pile.add(this.M.chrome, lathe([[0, 2.2], [r * 0.6, 2], [r, 0.8], [r, 0], [0, 0]], 10), x, z, y); }
  private postAt(x: number, y: number, r: number, h: number, rubber: THREE.Material | null) {
    this.pile.add(this.M.steel, lathe([[0, h + 3], [2.2, h + 2.6], [2.6, h], [2.6, 0], [0, 0]], 10), x, 0, y);
    if (rubber) { this.pile.add(this.M.white, lathe([[r * 0.62, 0], [r * 0.66, 3], [r * 0.5, 5], [r * 0.5, h - 4], [r * 0.7, h - 2], [r * 0.7, h], [0, h]], 14), x, 0, y); this.pile.add(rubber, new THREE.TorusGeometry(Math.max(2, r - 2.6), 2.8, 8, 18).rotateX(Math.PI / 2), x, 14, y); }
  }

  private part(p: Part, i: number) {
    const { M, T, pile } = this, def = T.def;
    switch (p.type) {
      case 'wall': {
        if (p.visible === false) break;
        if (p.id === 'outline') { const pts = samplePath(p.path, p.closed, 1.5); this.under.add(M.steel, curtain(pts, 0, 30, false)); this.under.add(M.trim, tube(pts.map((q) => new THREE.Vector3(q[0] , 31, q[1])), 2.4, 6, false, 8)); break; }
        const pts = samplePath(p.path, p.closed, 2), h = p.height ?? 22, t = Math.max(2.2, p.thickness ?? 3), mat = p.material ?? 'metal';
        const m = mat === 'metal' ? M.steel : mat === 'wood' ? M.paint(this.col(p.color, '#7a4a28')) : mat === 'rubber' ? M.rubber : mat === 'wire' ? M.chrome : M.paint(this.col(p.color, pick(def, 4)), 'paint');
        if (mat === 'wire') { pile.add(M.chrome, tube(pts.map((q) => new THREE.Vector3(q[0], 11, q[1])), 1.7, 8, p.closed)); for (const q of [pts[0], pts[pts.length - 1]]) pile.add(M.chrome, new THREE.CylinderGeometry(1.7, 1.7, 11, 8), q[0], 5.5, q[1]); break; }
        if (mat === 'rubber') { pile.add(M.rubber, tube(pts.map((q) => new THREE.Vector3(q[0], 14, q[1])), Math.max(2.6, t / 2), 8, p.closed)); for (const q of p.path) this.postAt(q[0], q[1], 5, 22, null); break; }
        if (p.closed) { pile.add(m, slab(pts, 0, h, 1.6)); if (mat !== 'wood') pile.add(M.trim, tube(pts.map((q) => new THREE.Vector3(q[0], h, q[1])), 1.1, 6, true)); break; }
        pile.add(m, slab(ribbon(pts, t), 0, h, 0.7));
        pile.add(M.chrome, tube(pts.map((q) => new THREE.Vector3(q[0], h, q[1])), t / 2 + 0.35, 8, false, 5));
        break;
      }
      case 'post': this.postAt(p.at[0], p.at[1], p.r ?? 5, 24, p.material === 'metal' ? null : p.color ? M.paint(this.col(p.color, '#fff'), 'matte') : M.rubber); if (p.material === 'metal') pile.add(M.chrome, lathe([[p.r ?? 5, 0], [p.r ?? 5, 20], [(p.r ?? 5) * 0.7, 22], [0, 22]], 18), p.at[0], 0, p.at[1]); break;
      case 'gate': {
        const g = new THREE.Group(), [ax, ay] = p.from, [bx, by] = p.to, cx = (ax + bx) / 2, cy = (ay + by) / 2, L = Math.hypot(bx - ax, by - ay);
        const wire = tube([new THREE.Vector3(-L / 2 + 3, 0, 0), new THREE.Vector3(-L / 2 + 5, -20, 0), new THREE.Vector3(L / 2 - 5, -20, 0), new THREE.Vector3(L / 2 - 3, 0, 0)], 0.9, 6, false, 4); const sw = new THREE.Group(); sw.add(this.mesh(wire, M.chrome)); sw.position.y = 30; g.add(sw);
        g.add(this.mesh(new THREE.CylinderGeometry(1.1, 1.1, L, 8).rotateZ(Math.PI / 2).translate(0, 30, 0), M.chrome)); g.position.set(cx, 0, cy); g.rotation.y = -Math.atan2(by - ay, bx - ax);
        const a = (p.angle * Math.PI) / 180, ln = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), g.rotation.y); this.gates.set(i, { o: sw, hit: 0, dir: Math.sign(ln.x * Math.cos(a) + ln.z * Math.sin(a)) || 1 }); this.root.add(g); break;
      }
      case 'bumper': this.bumper(p, i); break;
      case 'sling': this.sling(p, i); break;
      case 'flipper': this.flipper(p); break;
      case 'target': this.target(p, i); break;
      case 'lane': {
        const a = ((p.angle ?? 90) * Math.PI) / 180, l = (p.length ?? 34) / 2, c = Math.cos(a), s = Math.sin(a), [x, y] = p.at;
        this.under.add(M.black, slab(ribbon([[x - c * l, y - s * l], [x + c * l, y + s * l]], 3), 0.1, 0.35)); pile.add(M.chrome, tube([new THREE.Vector3(x - c * l * 0.7, 0, y - s * l * 0.7), new THREE.Vector3(x - c * l * 0.3, 2.6, y - s * l * 0.3), new THREE.Vector3(x + c * l * 0.3, 2.6, y + s * l * 0.3), new THREE.Vector3(x + c * l * 0.7, 0, y + s * l * 0.7)], 0.7, 6, false, 3));
        if (p.label || p.bank) this.insert(p.id!, x, y + (Math.abs(s) > 0.7 ? l + 17 : 22), 'round', 10.5, 270, p.label, this.col(p.color, pick(def, 4)));
        break;
      }
      case 'spinner': {
        const w = (p.width ?? 40) - 5, g = new THREE.Group(), pl = new THREE.Group(); const [cv, x] = mkCanvas(256, 160); const a = this.col(p.color, pick(def, 4)); x.fillStyle = '#f3e6c8'; x.fillRect(0, 0, 256, 160); x.fillStyle = a; for (let k = 0; k < 9; k += 2) { x.beginPath(); x.moveTo(128, 80); x.arc(128, 80, 200, (k / 9) * 6.283, ((k + 1) / 9) * 6.283); x.fill(); } x.lineWidth = 12; x.strokeStyle = mix(a, '#000000', 0.7); x.strokeRect(0, 0, 256, 160); x.beginPath(); x.arc(128, 80, 34, 0, 7); x.fillStyle = mix(a, '#000000', 0.7); x.fill();
        const face = M.k(new THREE.MeshStandardMaterial({ map: texture(cv), roughness: 0.3, metalness: 0.2 })); const box = this.mesh(new THREE.BoxGeometry(w, 22, 1.6), face); pl.add(box); pl.add(this.mesh(new THREE.CylinderGeometry(0.9, 0.9, w + 8, 8).rotateZ(Math.PI / 2), M.chrome)); pl.position.y = 17; g.add(pl);
        for (const s of [-1, 1]) g.add(this.mesh(new THREE.BoxGeometry(2.5, 24, 5).translate(s * (w / 2 + 3), 12, 0), M.steel)); g.position.set(p.at[0], 0, p.at[1]); g.rotation.y = Math.PI / 2 - ((p.angle ?? 90) * Math.PI) / 180; this.root.add(g); this.spinners.set(i, pl); break;
      }
      case 'hole': {
        const r = (p.r ?? 19) + 1, [x, y] = p.at; this.under.add(M.black, lathe([[r, 0], [r * 0.98, -20], [r * 0.9, -55], [0, -58]], 36).scale(1, 1, 1), x, 0, y); pile.add(M.steel, lathe([[r - 0.5, -3], [r - 0.2, 0.2], [r + 1.4, 0.9], [r + 3.2, 0.5], [r + 3.6, 0]], 40), x, 0, y);
        if (p.style === 'scoop') { const back: P2[] = circlePts(x, y, r + 4, 40).filter((q) => q[1] < y + 3).sort((a, b) => a[0] - b[0]); pile.add(M.steel, slab(ribbon(back, 2.4), 0, 26, 0.5)); pile.add(M.steel, slab([...back, [x + r + 4, y - 2], [x - r - 4, y - 2]], 26, 28, 0.5)); }
        break;
      }
      case 'ramp': this.ramp(i); break;
      case 'kickback': { const x = p.at[0], y = p.at[1]; pile.add(M.chrome, new THREE.CylinderGeometry(5, 5, 14, 16).rotateX(Math.PI / 2), x, 10, y + 34); pile.add(M.steel, new THREE.CylinderGeometry(2.6, 2.6, 34, 12).rotateX(Math.PI / 2), x, 10, y + 54); this.insert(p.id!, x, y - 30, 'arrow', 12, 270, undefined, this.col(p.color, pick(def, 5))); break; }
      case 'disc': {
        const g = new THREE.Group(); const mat = M.k(new THREE.MeshPhysicalMaterial({ map: texture(paintDisc(def, p)), roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08 })); const c = new THREE.CircleGeometry(p.r, 64).rotateX(-Math.PI / 2); const m = new THREE.Mesh(c, mat); m.receiveShadow = true; g.add(m); g.position.set(p.at[0], 0.5, p.at[1]); this.root.add(g); this.discs.set(i, g);
        this.under.add(M.chrome, new THREE.TorusGeometry(p.r + 1, 1.1, 8, 72).rotateX(Math.PI / 2), p.at[0], 0.3, p.at[1]); g.add(this.mesh(lathe([[0, 3.4], [4, 3], [6.5, 1.2], [7, 0]], 20), M.chrome)); break;
      }
      case 'plunger': {
        const g = new THREE.Group(), [x, y] = p.at; g.add(this.mesh(new THREE.CylinderGeometry(3.2, 3.2, 120, 14).rotateX(Math.PI / 2).translate(0, 13, 76), M.chrome)); g.add(this.mesh(new THREE.CylinderGeometry(6.5, 6.5, 8, 18).rotateX(Math.PI / 2).translate(0, 13, 18), M.rubber)); g.add(this.mesh(lathe([[0, 22], [9, 20], [13, 13], [11, 5], [6, 0], [0, 0]], 24).rotateX(Math.PI / 2).translate(0, 13, 134), M.black));
        const sp: THREE.Vector3[] = []; for (let k = 0; k <= 130; k++) { const a = (k / 130) * 6.283 * 11; sp.push(new THREE.Vector3(Math.cos(a) * 6.4, 13 + Math.sin(a) * 6.4, 26 + (k / 130) * 44)); } g.add(this.mesh(tube(sp, 0.9, 5, false, 2.4), M.steel)); g.position.set(x, 0, y); this.plunger = g; this.root.add(g); break;
      }
      case 'light': this.insert(p.id!, p.at[0], p.at[1], p.shape ?? 'round', p.r ?? 10, p.angle ?? 270, p.label, this.col(p.color, pick(def, 5))); break;
      case 'plastic': this.plastic(samplePath(p.path, true, 2), p.path.map((q) => [q[0], q[1]] as P2), p.z ?? 34, p); break;
      case 'toy': { const t = buildToy(T.def, p, i, M); this.root.add(t.group); this.toys.push(t); break; }
    }
  }

  plastic(pts: P2[], corners: P2[], z: number, p: any, posts = true): THREE.Mesh {
    const box = bounds(pts), g = uvBox(slab(pts, z, z + 2.6, 0.5), box); const tex = texture(paintPlastic(this.T.def, { ...p, poly: pts }, box));
    const mat = this.M.k(new THREE.MeshPhysicalMaterial({ map: tex, emissiveMap: tex, emissive: new THREE.Color('#ffdcae'), emissiveIntensity: 0.34, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.06 }));
    const m = this.mesh(g, mat); this.root.add(m); this.lit.push(mat);
    if (posts) for (const c of corners) { const cx = (box[0] + box[2]) / 2, cy = (box[1] + box[3]) / 2, k = 9 / (Math.hypot(c[0] - cx, c[1] - cy) || 1), x = c[0] + (cx - c[0]) * k, y = c[1] + (cy - c[1]) * k; this.pile.add(this.M.steel, new THREE.CylinderGeometry(2.6, 2.6, z, 6), x, z / 2, y); this.screw(x, y, z + 2.6); this.bulbs.push({ x: x + (cx - x) * 0.4, y: y + (cy - y) * 0.4, z: 12 }); }
    return m;
  }
  lit: THREE.MeshPhysicalMaterial[] = [];

  private bumper(p: any, i: number) {
    const { M, T } = this, r = p.r ?? 27, g = new THREE.Group(), col = this.col(p.color, pick(T.def, 4)), [x, y] = p.at; g.position.set(x, 0, y);
    g.add(this.mesh(lathe([[r + 5, 0], [r + 6, 1], [r + 4, 3], [r - 5, 5], [r - 6, 8]], 44), M.white));
    const bodyCol = new THREE.Color(mix(col, '#ffffff', 0.45)); const body = M.k(new THREE.MeshPhysicalMaterial({ color: bodyCol, roughness: 0.3, emissive: bodyCol, emissiveIntensity: 0.5, clearcoat: 1 })); g.add(this.mesh(lathe([[r - 6, 6], [r - 7, 10], [r - 7, 34], [r - 4, 37]], 40), body));
    const ring = new THREE.Group(); ring.add(this.mesh(lathe([[r - 4, 0], [r + 1, -1], [r + 3.4, 1.2], [r + 2.6, 3.4], [r - 3, 3.6]], 44), M.chrome)); for (const a of [0.6, 3.74]) ring.add(this.mesh(new THREE.CylinderGeometry(1.2, 1.2, 14, 6).translate(Math.cos(a) * (r - 4), 8, Math.sin(a) * (r - 4)), M.chrome)); ring.position.y = 27; g.add(ring);
    const tex = texture(paintCap(T.def, p, i)), mat = M.k(new THREE.MeshPhysicalMaterial({ map: tex, emissiveMap: tex, emissive: new THREE.Color('#fff2dd'), emissiveIntensity: 0.5, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.04 }));
    const cap = new THREE.Group(); const R = r + 1; const dome = lathe([[R, -5], [R + 0.6, -1], [R, 2.5], [R * 0.9, 5.2], [R * 0.6, 7.6], [R * 0.3, 8.6], [0.01, 9]], 48); const pos = dome.attributes.position, uv = dome.attributes.uv; for (let k = 0; k < pos.count; k++) uv.setXY(k, 0.5 + pos.getX(k) / (R * 2.06), 0.5 - pos.getZ(k) / (R * 2.06)); cap.add(this.mesh(dome, mat)); cap.position.y = 41; for (const a of [0, Math.PI]) cap.add(this.mesh(lathe([[0, 2], [2, 1.4], [2.6, 0]], 10).translate(Math.cos(a) * R * 0.8, 6.2, Math.sin(a) * R * 0.8), M.chrome)); g.add(cap);
    this.root.add(g); this.bumpers.set(i, { part: i, ring, cap, mat, hit: 0, col: new THREE.Color(col), body });
  }
  private sling(p: any, i: number) {
    const { M } = this, c: P2[] = p.path.map((q: number[]) => [q[0], q[1]]), cen: P2 = [(c[0][0] + c[1][0] + c[2][0]) / 3, (c[0][1] + c[1][1] + c[2][1]) / 3];
    for (const q of c) { this.postAt(q[0], q[1], 5.5, 30, M.white); this.bulbs.push({ x: q[0] + (cen[0] - q[0]) * 0.5, y: q[1] + (cen[1] - q[1]) * 0.5, z: 13 }); }
    const big = c.map((q, k) => { const a = c[(k + 2) % 3], b = c[(k + 1) % 3]; const ux = q[0] - a[0], uy = q[1] - a[1], vx = q[0] - b[0], vy = q[1] - b[1], l1 = Math.hypot(ux, uy), l2 = Math.hypot(vx, vy); let dx = ux / l1 + vx / l2, dy = uy / l1 + vy / l2; const L = Math.hypot(dx, dy); dx /= L; dy /= L; return [q[0] + dx * 1.6, q[1] + dy * 1.6, 5] as [number, number, number]; });
    const loop = samplePath(big, true, 1); this.pile.add(M.rubber, tube(loop.map((q) => new THREE.Vector3(q[0], 15, q[1])), 2.6, 8, true, 4));
    // the kicker arm behind the live edge
    const mx = (c[0][0] + c[1][0]) / 2, my = (c[0][1] + c[1][1]) / 2, ex = c[1][0] - c[0][0], ey = c[1][1] - c[0][1], L = Math.hypot(ex, ey); let nx = -ey / L, ny = ex / L; if ((mx - cen[0]) * nx + (my - cen[1]) * ny < 0) { nx = -nx; ny = -ny; }
    const arm = this.mesh(new THREE.BoxGeometry(L * 0.3, 8, 4), M.steel); arm.position.set(mx - nx * 6, 15, my - ny * 6); arm.rotation.y = -Math.atan2(ey, ex); this.root.add(arm);
    const inset = samplePath(c.map((q) => [q[0] + (cen[0] - q[0]) * 0.02 + (q[0] - cen[0]) * 0.12, q[1] + (q[1] - cen[1]) * 0.12, 8] as any), true, 1.5);
    const pl = this.plastic(inset, [], 31, { color: p.color ?? Object.keys(this.T.def.theme.palette)[4], color2: p.color2, art: p.art ?? 'rays' }, false); for (const q of c) this.screw(q[0], q[1], 34);
    this.slings.set(i, { arm, plastic: pl, hit: 0, nx, ny });
  }
  private flipper(p: any) {
    const { M, T } = this, L = p.length ?? 70, r1 = 10.5, r2 = 6.5, left = p.side === 'left'; const g = new THREE.Group();
    const bat = (a: number, b: number): P2[] => { const sn = (a - b) / L, t = Math.acos(sn), o: P2[] = []; for (let k = 0; k <= 14; k++) { const q = t + ((2 * Math.PI - 2 * t) * k) / 14; o.push([Math.cos(q) * a, Math.sin(q) * a]); } for (let k = 0; k <= 10; k++) { const q = -t + (2 * t * k) / 10; o.push([L + Math.cos(q) * b, Math.sin(q) * b]); } return o; };
    g.add(this.mesh(slab(bat(r1, r2), 6, 19, 2.2), M.redRubber)); const fc = this.col(p.color ?? T.def.theme.flipper, '#f6f0e0'); g.add(this.mesh(slab(bat(r1 - 2.6, r2 - 2.2), 4, 23, 1.6), M.paint(fc)));
    g.add(this.mesh(lathe([[0, 26], [4, 25.6], [5.5, 24], [5.5, 22], [0, 22]], 20), M.chrome)); const acc = M.paint(this.col(p.color2, pick(T.def, 4))); g.add(this.mesh(slab(ribbon([[16, 0], [L - 10, 0]], 3.4), 22.6, 23.5), acc));
    g.position.set(p.at[0], 0, p.at[1]); void left; this.root.add(g); this.flippers.push(g);
  }
  private target(p: any, i: number) {
    const { M, T } = this, w = p.width ?? 26, f = ((p.facing ?? 90) * Math.PI) / 180, g = new THREE.Group(), col = this.col(p.color, pick(T.def, 4)); const h = p.drop ? 29 : 27;
    const [cv, x] = mkCanvas(192, 220); x.fillStyle = col; x.fillRect(0, 0, 192, 220); const pale = '#f7edd6', ink = mix(col, '#000000', 0.78); x.fillStyle = pale; if (p.drop) { for (let k = 0; k < 3; k++) { x.beginPath(); x.moveTo(20, 60 + k * 50); x.lineTo(96, 100 + k * 50); x.lineTo(172, 60 + k * 50); x.lineTo(172, 34 + k * 50); x.lineTo(96, 74 + k * 50); x.lineTo(20, 34 + k * 50); x.fill(); } } else { x.beginPath(); x.arc(96, 110, 78, 0, 7); x.fill(); x.fillStyle = col; x.beginPath(); x.arc(96, 110, 52, 0, 7); x.fill(); x.fillStyle = pale; x.beginPath(); x.arc(96, 110, 24, 0, 7); x.fill(); }
    if (p.label) { x.font = `120px "${T.def.theme.font ?? 'Bungee'}"`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 26; x.lineJoin = 'round'; x.strokeStyle = ink; x.strokeText(p.label, 96, 114); x.fillStyle = pale; x.fillText(p.label, 96, 114); } x.lineWidth = 10; x.strokeStyle = ink; x.strokeRect(0, 0, 192, 220);
    const face = M.k(new THREE.MeshPhysicalMaterial({ map: texture(cv), roughness: 0.3, clearcoat: 0.8 })), side = M.paint(mix(col, '#000000', 0.35)); const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 4).translate(0, h / 2, 0), [side, side, side, side, face, side]); m.castShadow = m.receiveShadow = true; g.add(m);
    if (!p.drop) g.add(this.mesh(new THREE.BoxGeometry(8, 22, 3).translate(0, 8, -4), M.steel)); g.position.set(p.at[0], 0, p.at[1]); g.rotation.y = Math.PI / 2 - f; this.root.add(g); this.drops.set(i, { g, y: 0, hit: 0, drop: !!p.drop, nx: Math.cos(f), ny: Math.sin(f) });
    if (p.bank || p.label) { const d = p.drop ? 24 : 27; this.insert(p.id!, p.at[0] + Math.cos(f) * d, p.at[1] + Math.sin(f) * d, p.drop ? 'tri' : 'round', p.drop ? 8 : 9.5, (f * 180) / Math.PI + 180, p.drop ? undefined : p.label, col); }
  }
  private ramp(i: number) {
    const { M, T } = this, rc = T.ramps.find((r) => r.part === i)!, d = rc.def, path = rc.path, hw = rc.hw, L = path.length; const style = d.style ?? 'plastic'; const wf = style === 'wire' ? 0 : Math.min(L, d.wireFrom ?? L); const col = this.col(d.color, pick(T.def, 5));
    if (wf > 8) {
      const t = 1.6, H = 25, o = hw + t; const floorM = style === 'metal' ? M.steel : M.k(new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.16, clearcoat: 1, transparent: true, opacity: 0.8, side: THREE.DoubleSide, emissive: new THREE.Color(col), emissiveIntensity: 0.12, envMapIntensity: 0.35 }));
      const wallM = style === 'metal' ? M.steel : M.k(new THREE.MeshPhysicalMaterial({ color: mix(col, '#ffffff', 0.55), roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.6 }));
      this.pile.add(floorM, sweep(path, [[-o, -t], [o, -t], [o, 0], [-o, 0]], 0, wf)); for (const s of [-1, 1]) { const a = s * hw, b = s * o; this.pile.add(wallM, sweep(path, s > 0 ? [[a, 0], [b, 0], [b, H], [a, H]] : [[b, 0], [a, 0], [a, H], [b, H]], 0, wf)); this.pile.add(M.paint(mix(col, '#ffffff', 0.35), 'paint'), tube(rampLine(path, s * (hw + t / 2), H, 0, wf), 1.3, 6, false, 8)); }
      this.pile.add(M.paint('#5d6167', 'metal'), sweep(path, [[-hw, 0.1], [hw, 0.1], [hw, 0.7], [-hw, 0.7]], 0, Math.min(26, wf))); // entry flap
      const q = { x: 0, y: 0, z: 0, tx: 0, ty: 0, k: 0, dz: 0 }; for (let s = 70; s < wf; s += 120) { path.at(s, q); if (q.z > 20) for (const e of [-1, 1]) this.pile.add(M.steel, new THREE.CylinderGeometry(1.6, 1.6, q.z, 8), q.x + q.ty * e * (hw + 2), q.z / 2, q.y - q.tx * e * (hw + 2)); }
    }
    if (wf < L - 8) {
      const s0 = Math.max(0, wf - 6); for (const [s, u, r] of [[-10, 1.7, 1.8], [10, 1.7, 1.8], [-17, 15, 1.7], [17, 15, 1.7]]) this.pile.add(M.chrome, tube(rampLine(path, s, u, s0, L), r, 8, false, 7));
      const q = { x: 0, y: 0, z: 0, tx: 0, ty: 0, k: 0, dz: 0 }; const n = Math.max(1, Math.round((L - s0) / 62)); for (let k = 0; k <= n; k++) { path.at(s0 + ((L - s0) * k) / n, q); const pts: THREE.Vector3[] = []; for (let a = -0.15; a <= 1.15; a += 0.1) { const t = a * Math.PI, e = Math.cos(t) * 19, u = 15 - Math.sin(t) * 17; pts.push(new THREE.Vector3(q.x + q.ty * e, q.z + u, q.y - q.tx * e)); } this.pile.add(M.chrome, tube(pts, 1.4, 6, false, 4)); if (k && k < n && k % 3 === 0 && q.z > 34) { this.pile.add(M.chrome, new THREE.CylinderGeometry(1.5, 1.5, q.z - 2, 8), q.x + q.ty * 22, q.z / 2 - 1, q.y - q.tx * 22); this.pile.add(M.chrome, tube([new THREE.Vector3(q.x + q.ty * 22, q.z - 2, q.y - q.tx * 22), new THREE.Vector3(q.x, q.z - 2.4, q.y)], 1.5, 6)); } }
    }
  }

  insert(id: string, x: number, y: number, shape: string, r: number, angle: number, label: string | undefined, col: string) {
    const N = 160, [cv, c] = mkCanvas(N, N), h = N / 2, k = h * 0.86; c.translate(h, h); c.lineJoin = 'round';
    const path = new Path2D(); const poly = (pts: P2[]) => { pts.forEach((p, i) => (i ? path.lineTo(p[0] * k, p[1] * k) : path.moveTo(p[0] * k, p[1] * k))); path.closePath(); };
    const a = ((angle - 270) * Math.PI) / 180;
    if (shape === 'arrow') poly([[0, -1], [0.78, -0.05], [0.36, -0.05], [0.36, 0.95], [-0.36, 0.95], [-0.36, -0.05], [-0.78, -0.05]]); else if (shape === 'tri') poly([[0, -0.9], [0.85, 0.7], [-0.85, 0.7]]); else if (shape === 'diamond') poly([[0, -1], [0.7, 0], [0, 1], [-0.7, 0]]); else if (shape === 'square') poly([[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]]); else if (shape === 'bar') poly([[-0.34, -1], [0.34, -1], [0.34, 1], [-0.34, 1]]);
    else if (shape === 'star') poly(Array.from({ length: 10 }, (_, i) => { const t = (i / 10) * 6.283 - 1.5708, q = i % 2 ? 0.45 : 1; return [Math.cos(t) * q, Math.sin(t) * q] as P2; })); else if (shape === 'ring') { path.arc(0, 0, k, 0, 7); path.arc(0, 0, k * 0.6, 0, 7, true); } else path.arc(0, 0, k, 0, 7);
    c.save(); c.rotate(a); c.save(); c.clip(path); c.fillStyle = '#b8b8b8'; c.fillRect(-N, -N, 2 * N, 2 * N); const g = c.createRadialGradient(0, 0, 0, 0, 0, k); g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#dcdcdc'); g.addColorStop(1, '#8c8c8c'); c.fillStyle = g; c.fillRect(-N, -N, 2 * N, 2 * N); c.strokeStyle = 'rgba(0,0,0,.13)'; c.lineWidth = 2; for (let i = 0; i < 20; i++) { const t = (i / 20) * 6.283; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(t) * N, Math.sin(t) * N); c.stroke(); } for (let q = 12; q < k; q += 10) { c.beginPath(); c.arc(0, 0, q, 0, 7); c.stroke(); } c.restore(); c.lineWidth = 9; c.strokeStyle = '#141414'; c.stroke(path); c.restore();
    if (label) { const fs = label.length > 1 ? Math.min(92, (N * 1.05) / label.length) : 96; c.font = `${fs}px "Barlow Condensed"`; c.font = `700 ${fs}px "Barlow Condensed"`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#101010'; c.fillText(label, 0, 5); }
    const tex = texture(cv), bright = new THREE.Color(col); const mat = this.M.k(new THREE.MeshPhysicalMaterial({ map: tex, color: bright.clone().lerp(new THREE.Color('#ffffff'), 0.12), emissiveMap: tex, emissive: bright, emissiveIntensity: 0, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2 / 0.86, r * 2 / 0.86).rotateX(-Math.PI / 2), mat); m.position.set(x, 0.12, y); m.receiveShadow = true; m.renderOrder = 1; this.root.add(m);
    const glow = this.M.k(new THREE.MeshBasicMaterial({ map: glowTex(), color: bright.clone(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); const gm = new THREE.Mesh(new THREE.PlaneGeometry(r * 8, r * 8).rotateX(-Math.PI / 2), glow); gm.position.set(x, 0.7, y); gm.renderOrder = 2; this.root.add(gm);
    this.inserts.set(id, { id, mat, glow, gm, level: 0, flash: 0, x, y, col: bright });
  }
}
let _glow: THREE.CanvasTexture | null = null;
export function glowTex(): THREE.CanvasTexture { if (_glow) return _glow; const [cv, x] = mkCanvas(128, 128); const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.2, 'rgba(255,255,255,.5)'); g.addColorStop(0.5, 'rgba(255,255,255,.13)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); _glow = texture(cv); return _glow; }
export { luma, rgb, saturation, flat };
