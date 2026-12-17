/** Draws a World. Reads it, never writes to it. */
import * as THREE from 'three';
import type { Ant, World } from '../sim/world.ts';
import { ROOM, T_BOXES } from '../sim/room.ts';
import { AntMesh } from './antmesh.ts';
import { Post } from './post.ts';
import { LOAD_TOP, PALETTE, Stage } from './stage.ts';

export type Shot = 'room' | 'follow' | 'close' | 'free';
export interface Pose { x: number; y: number; z: number; dist: number; yaw: number; tilt: number; blur: number }

const MAX = 700;
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
/** Distance from a point in the load's frame to the T, 0 on top of it. */
const offT = (x: number, y: number): number => {
  let d = Infinity;
  for (const b of T_BOXES) d = Math.min(d, Math.hypot(Math.max(b.x0 - x, x - b.x1, 0), Math.max(b.y0 - y, y - b.y1, 0)));
  return d;
};

interface Seen { holding: boolean; ox: number; oy: number; oh: number; z: number; x: number; y: number; h: number; fwd: number; scrabble: number; climb: number; frame: number }

export class View {
  readonly renderer: THREE.WebGLRenderer;
  readonly stage: Stage;
  readonly camera = new THREE.PerspectiveCamera(26, 16 / 9, 0.5, 220);
  /** Where the camera is and where it is heading. */
  pose: Pose = { x: 2.1, y: 0, z: 0, dist: 40, yaw: 0, tilt: 0.5, blur: 0 };
  goal: Pose = { ...this.pose };
  ease = 3;
  inside = 0; insideGoal = 0;
  trail = 0; trailGoal = 0;
  fade = 1;
  /** Space kept clear for the controls, in pixels. */
  padBottom = 0; padTop = 0; padLeft = 0;
  selected = -1;
  /** Where the mouse would drop or remove ants. Size 0 hides it. */
  brush = { x: 0, y: 0, size: 0 };
  private brushRing: THREE.Mesh;
  private ants = new AntMesh(MAX);
  private post: Post;
  private seen = new Map<number, Seen>();
  private prev = { x: 0, y: 0, a: 0, steps: -1 };
  private prevAnts = new Float32Array(0);
  private colors = { pull: new THREE.Color(PALETTE.pull), lift: new THREE.Color(PALETTE.lift), search: new THREE.Color(PALETTE.search), net: new THREE.Color('#fff6df') };
  private ring: THREE.Mesh;
  private frame = 0;
  private clock = 0;
  private trailAt = -1;
  loadNow = { x: 0, y: 0, a: 0 };

  constructor(readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.NoToneMapping; this.renderer.autoClear = true;
    this.stage = new Stage(this.renderer, MAX + 1);
    this.stage.root.add(this.ants.mesh);
    (this.ants.uniforms.uRole.value as THREE.Color[])[0].copy(this.colors.pull);
    (this.ants.uniforms.uRole.value as THREE.Color[])[1].copy(this.colors.lift);
    (this.ants.uniforms.uRole.value as THREE.Color[])[2].copy(this.colors.search);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.39, 48), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthTest: false }));
    this.ring.renderOrder = 22; this.ring.visible = false; this.stage.root.add(this.ring);
    this.brushRing = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 64), new THREE.MeshBasicMaterial({ color: '#e8410c', transparent: true, depthTest: false }));
    this.brushRing.renderOrder = 23; this.brushRing.visible = false; this.stage.root.add(this.brushRing);
    this.post = new Post(this.renderer);
    this.resize();
  }

  resize(): void {
    const w = window.innerWidth, h = window.innerHeight, r = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(r); this.renderer.setSize(w, h, false);
    this.post.size(Math.floor(w * r), Math.floor(h * r));
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }

  /** A fresh run: forget the past. */
  reset(): void { this.seen.clear(); this.stage.clearTrail(); this.trailAt = -1; this.prev.steps = -1; }

  /** Remember where things were before the last step, so frames between steps are smooth. */
  before(w: World): void {
    this.prev.x = w.load.x; this.prev.y = w.load.y; this.prev.a = w.load.a; this.prev.steps = w.steps;
    const n = w.ants.length; if (this.prevAnts.length < n * 4) this.prevAnts = new Float32Array(n * 8);
    for (let i = 0; i < n; i++) { const a = w.ants[i], k = i * 4; this.prevAnts[k] = a.x; this.prevAnts[k + 1] = a.y; this.prevAnts[k + 2] = a.h; this.prevAnts[k + 3] = a.id; }
  }

  roomPose(): Pose {
    const w = window.innerWidth, h = window.innerHeight, tilt = 0.46;
    const usableH = (h - this.padBottom - this.padTop) / h, tan = Math.tan((this.camera.fov * Math.PI) / 360);
    const need = Math.max((ROOM.y1 - ROOM.y0 + 1.7) * Math.cos(tilt) / (2 * tan * usableH), (ROOM.x1 - ROOM.x0 + 3.2) / (2 * tan * ((w - this.padLeft) / h))) + 3.4;
    const shift = ((this.padBottom - this.padTop) / h) * need * tan / Math.cos(tilt);
    const left = (this.padLeft / w) * need * tan * (w / h);
    return { x: (ROOM.x0 + ROOM.x1) / 2 + 0.2 - left * 0.55, y: -shift - 0.15, z: 0, dist: need, yaw: 0, tilt, blur: 0 };
  }

  /** Sim floor point under a screen position. */
  pick(px: number, py: number): { x: number; y: number } {
    const v = new THREE.Vector3((px / window.innerWidth) * 2 - 1, 1 - (py / window.innerHeight) * 2, 0.5).unproject(this.camera);
    const o = this.camera.position, t = (o.y - 0.1) / (o.y - v.y);
    return { x: o.x + (v.x - o.x) * t, y: -(o.z + (v.z - o.z) * t) };
  }

  draw(w: World, alpha: number, dt: number, simDt: number): void {
    this.frame++; this.clock += dt;
    const L = w.load, p = this.prev, live = p.steps === w.steps - 1;
    const lx = live ? mix(p.x, L.x, alpha) : L.x, ly = live ? mix(p.y, L.y, alpha) : L.y, la = live ? mix(p.a, L.a, alpha) : L.a;
    this.loadNow.x = lx; this.loadNow.y = ly; this.loadNow.a = la;
    this.stage.load.position.set(lx, ly, 0); this.stage.load.rotation.z = la;

    const k = 1 - Math.exp(-dt * 4);
    this.inside += (this.insideGoal - this.inside) * k; this.trail += (this.trailGoal - this.trail) * k * 0.5;
    this.stage.setInside(this.inside); this.stage.setTrail(this.trail);
    this.ants.uniforms.uInside.value = this.inside; this.ants.uniforms.uTime.value = this.clock; this.stage.floorU.uTime.value = this.clock;

    this.drawAnts(w, live ? alpha : 1, simDt, lx, ly, la);
    this.stage.setSparks(L.touching, this.inside);
    this.brushRing.visible = this.brush.size > 0; this.brushRing.position.set(this.brush.x, this.brush.y, 0.1); this.brushRing.scale.setScalar(this.brush.size || 1);

    // Note the load's place every couple of seconds, for the trail.
    if (w.time - this.trailAt > 1.5 || w.time < this.trailAt) {
      this.trailAt = w.time;
      this.stage.addTrail(L.x, L.y, L.a, Math.max(0, Math.min(1, (L.x - ROOM.x0) / (ROOM.x1 - ROOM.x0))));
    }
    this.moveCamera(dt);
    this.post.render(this.stage.scene, this.camera, this.pose.dist, this.pose.blur, this.clock, this.fade, 1.0);
  }

  private drawAnts(w: World, alpha: number, simDt: number, lx: number, ly: number, la: number): void {
    const c = Math.cos(la), s = Math.sin(la), L = w.load;
    const settle = Math.exp(-Math.min(0.2, simDt) * 9), fast = simDt > 0.12 ? 0.5 : 1;
    let n = 0, arrows = 0; this.ring.visible = false;
    for (let i = 0; i < w.ants.length && n < MAX; i++) {
      const a = w.ants[i]; if (a.indoors > 0) { this.seen.delete(a.id); continue; }
      let x: number, y: number, h: number;
      const role = a.holding ? (a.pulling ? 0 : 1) : 2;
      if (a.holding) { x = lx + c * a.gx - s * a.gy; y = ly + s * a.gx + c * a.gy; h = la + a.na + a.bend + Math.PI; }
      else {
        const q = i * 4, P = this.prevAnts;
        if (alpha < 1 && P[q + 3] === a.id) { x = mix(P[q], a.x, alpha); y = mix(P[q + 1], a.y, alpha); h = a.h - wrap(a.h - P[q + 2]) * (1 - alpha); } else { x = a.x; y = a.y; h = a.h; }
      }
      let e = this.seen.get(a.id);
      if (!e) { e = { holding: a.holding, ox: 0, oy: 0, oh: 0, z: 0, x, y, h, fwd: a.holding ? 0 : 1, scrabble: 0, climb: 0, frame: 0 }; this.seen.set(a.id, e); }
      if (e.holding !== a.holding) { e.holding = a.holding; e.ox = e.x - x; e.oy = e.y - y; e.oh = wrap(e.h - h); }
      e.ox *= settle; e.oy *= settle; e.oh *= settle;
      e.fwd += ((a.holding ? 0 : 1) - e.fwd) * (1 - settle);
      // Walkers climb over the load's edge: up as the head reaches it, down on the far side.
      const was = e.z;
      if (a.holding) e.z += (0.025 - e.z) * (1 - Math.exp(-Math.min(0.2, simDt) * 10));
      else {
        const dx = x + e.ox - lx, dy = y + e.oy - ly, u = Math.max(0, Math.min(1, (0.2 - offT(c * dx + s * dy, c * dy - s * dx)) / 0.17));
        e.z += (LOAD_TOP * u * u * (3 - 2 * u) - e.z) * (1 - Math.exp(-Math.min(0.2, simDt) * 30));
      }
      const went = Math.max(0.004, a.speed * simDt);
      e.climb += ((a.holding || simDt > 0.12 ? 0 : Math.max(-0.8, Math.min(0.8, (e.z - was) / went))) - e.climb) * Math.min(1, simDt * 14);
      x += e.ox; y += e.oy; h += e.oh; e.x = x; e.y = y; e.h = h; e.frame = this.frame;

      const ch = Math.cos(h), sh = Math.sin(h);
      let phase = (a.gait / 0.217) * Math.PI * 2, mf = fast, ml = 0, pitch = e.climb * 0.8;
      if (a.holding) {
        const vx = L.vx - L.w * (y - L.y), vy = L.vy + L.w * (x - L.x), v = Math.hypot(vx, vy);
        const go = Math.min(1, v / 0.35);
        if (v > 1e-4) { mf = ((vx * ch + vy * sh) / v) * go * fast; ml = ((-vx * sh + vy * ch) / v) * go * fast; } else { mf = 0; ml = 0; }
        // Straining against a stuck load: the feet slip.
        if (a.pulling && go < 0.6) { e.scrabble += simDt * 9 * (1 - go); mf -= 0.45 * (1 - go); }
        phase += e.scrabble; pitch = a.pulling ? 0.16 : 0.34;
      } else if (a.speed < 0.3) mf *= a.speed / 0.3;
      const size = 1.08 + 0.16 * (((a.id * 7919) % 97) / 97);
      const fwd = e.fwd * 0.11 * size;
      const sel = a.id === this.selected;
      this.ants.set(n++, x + ch * fwd, y + sh * fwd, e.z, h, phase, mf, ml, pitch, role, sel ? 1 : role === 2 ? 0.55 : 0.92, size, ((a.id * 104729) % 1000) / 1000);
      if (sel) { this.ring.visible = true; this.ring.position.set(x - ch * 0.12, y - sh * 0.12, 0.43); }

      if (this.inside > 0.01) {
        const m = a.mind, want = h + Math.atan2(m.wantL, m.wantF);
        const col = role === 0 ? this.colors.pull : role === 1 ? this.colors.lift : this.colors.search;
        const bx = x - ch * 0.12, by = y - sh * 0.12;
        this.stage.arrow(arrows++, bx, by, want, a.holding ? 0.62 + 0.55 * m.nerve : 0.46, col, a.holding ? 0.98 : 0.5);
      }
    }
    if (this.inside > 0.01) {
      const f = Math.hypot(w.netX, w.netY);
      if (f > 1) this.stage.arrow(arrows++, lx, ly, Math.atan2(w.netY, w.netX), Math.min(5.5, 1.9 + f * 0.1), this.colors.net, 1.92);
    }
    this.ants.commit(n); this.stage.commitArrows(arrows);
    if (this.frame % 600 === 0) for (const [id, e] of this.seen) if (e.frame < this.frame - 300) this.seen.delete(id);
  }

  private moveCamera(dt: number): void {
    const p = this.pose, g = this.goal, k = 1 - Math.exp(-dt * this.ease);
    p.x += (g.x - p.x) * k; p.y += (g.y - p.y) * k; p.z += (g.z - p.z) * k;
    p.dist *= Math.exp(Math.log(g.dist / p.dist) * k);
    p.yaw += wrap(g.yaw - p.yaw) * k; p.tilt += (g.tilt - p.tilt) * k; p.blur += (g.blur - p.blur) * k;
    const st = Math.sin(p.tilt), ct = Math.cos(p.tilt);
    const tx = p.x, ty = p.z, tz = -p.y;
    this.camera.position.set(tx + p.dist * st * Math.sin(p.yaw), ty + p.dist * ct, tz + p.dist * st * Math.cos(p.yaw));
    this.camera.up.set(0, 1, 0); if (st < 0.02) this.camera.up.set(-Math.sin(p.yaw), 0, -Math.cos(p.yaw));
    this.camera.lookAt(tx, ty, tz);
    this.camera.near = Math.max(0.1, p.dist * 0.04); this.camera.far = p.dist * 4 + 60; this.camera.updateProjectionMatrix(); this.camera.updateMatrixWorld();
    this.stage.aimSun(p.x, p.y, p.dist * 0.62);
  }

  nearestAnt(w: World, x: number, y: number, within: number): Ant | null {
    let best: Ant | null = null, d = within * within;
    for (const a of w.ants) {
      if (a.indoors > 0) continue;
      const cx = a.holding ? a.x - Math.cos(a.h) * 0.12 : a.x, cy = a.holding ? a.y - Math.sin(a.h) * 0.12 : a.y;
      const q = (cx - x) ** 2 + (cy - y) ** 2; if (q < d) { d = q; best = a; }
    }
    return best;
  }
}
