// Cameras. Positions are in table millimetres [x, y, z] so every table gets the same framing.
import * as THREE from 'three';
import type { Machine, SceneView } from '../render/scene';
import { BALL_R } from '../sim/layout';
import { BallState, type Ball } from '../sim/world';

export interface Shot {
  from: [number, number, number]; to: [number, number, number]; fov: number;
  /** How much the aim and the camera follow the ball, 0..1. */
  aim?: number; move?: number;
  /** Depth of field strength; focus follows the ball. */
  dof?: number;
  /** Slow drift per second. */
  drift?: [number, number, number];
}
export const SHOTS: Record<string, Shot> = {
  player: { from: [240, 1700, 940], to: [248, 566, -30], fov: 32.5, aim: 0.05, move: 0.03 },
  close: { from: [240, 1420, 700], to: [246, 560, -20], fov: 36, aim: 0.22, move: 0.1 },
  top: { from: [258, 640, 1720], to: [258, 548, 0], fov: 37, aim: 0.02 },
  tall: { from: [240, 1560, 1180], to: [248, 545, 0], fov: 33, aim: 0.04, move: 0.02 },
};
export const PLAY_VIEWS = ['player', 'close', 'tall', 'top'];

const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Vector3();

export class CameraRig {
  pos = new THREE.Vector3(0, 13, 30); look = new THREE.Vector3(0, 10, 0); fov = 34; shake = 0; private t = 0; ball = new THREE.Vector3(240, BALL_R, 700); private snap = true;
  private bx = 240; private by = 700; private bz = 14; private shotT = 0; private cur: unknown = null;
  constructor(private v: SceneView) {}
  cut() { this.snap = true; }

  /** The ball that matters: the lowest free one (the player's next problem). */
  static lead(m: Machine): Ball | null { let best: Ball | null = null; for (const b of m.game?.world.balls ?? []) if (b.state === BallState.Free && b.x < m.P.L.W - 34 && (!best || b.y > best.y)) best = b; if (!best) for (const b of m.game?.world.balls ?? []) if (b.state && (!best || b.age < best.age)) best = b; return best; }

  /** Frame a machine with a table shot. */
  table(m: Machine, s: Shot, dt: number, ease = 6, lead: Ball | null = CameraRig.lead(m)) {
    if (this.cur !== s) { this.cur = s; this.shotT = 0; } this.shotT += dt;
    const k = this.snap ? 1 : 1 - Math.exp(-dt * 7); if (lead) { this.bx += (lead.x - this.bx) * k; this.by += (Math.min(lead.y, 960) - this.by) * k; this.bz += (lead.z - this.bz) * k; }
    const mv = s.move ?? 0, am = s.aim ?? 0, d = s.drift ?? [0, 0, 0], st = this.shotT;
    m.toWorld(s.from[0] + (this.bx - 240) * mv + d[0] * st, s.from[1] + (this.by - 560) * mv + d[1] * st, s.from[2] + d[2] * st, a);
    m.toWorld(s.to[0] + (this.bx - s.to[0]) * am, s.to[1] + (this.by - s.to[1]) * am, s.to[2] + (this.bz - s.to[2]) * am, b);
    this.apply(a, b, s.fov, dt, ease);
    const dofOn = s.dof ?? 0; const S = this.v.post.settings; S.dofAmount += (dofOn - S.dofAmount) * (this.snap ? 1 : Math.min(1, dt * 5)); m.toWorld(this.bx, this.by, this.bz, c); const f = c.distanceTo(this.pos); S.dofFocus += (f - S.dofFocus) * (this.snap ? 1 : Math.min(1, dt * 9)); this.snap = false;
  }
  /** World-space move. */
  apply(p: THREE.Vector3, l: THREE.Vector3, fov: number, dt: number, ease: number) {
    const k = this.snap || ease <= 0 ? 1 : 1 - Math.exp(-dt * ease); this.pos.lerp(p, k); this.look.lerp(l, k); this.fov += (fov - this.fov) * k;
    this.t += dt; this.shake = Math.max(0, this.shake - dt * 2.2); const s = this.shake * this.shake * 0.09, cam = this.v.camera;
    cam.position.copy(this.pos).add(q.set(Math.sin(this.t * 61) * s, Math.sin(this.t * 47) * s, Math.sin(this.t * 53) * s)); cam.up.set(0, 1, 0); cam.lookAt(this.look);
    // keep the width of the table in view on narrow windows
    const want = this.fov, asp = cam.aspect, min = 1.15; cam.fov = asp < min ? (2 * Math.atan((Math.tan((want * Math.PI) / 360) * min) / asp) * 180) / Math.PI : want; cam.updateProjectionMatrix();
  }
  world(p: THREE.Vector3, l: THREE.Vector3, fov: number, dt: number, ease: number) { const S = this.v.post.settings; S.dofAmount *= Math.exp(-dt * 5); this.apply(p, l, fov, dt, ease); this.snap = false; }
}
