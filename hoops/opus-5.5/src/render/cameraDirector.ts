// Broadcast-style camera with pushes for dunks, cinematic replays, intro crane and break orbits.
import * as THREE from 'three';
import { HOOP_X, RIM_Y } from '../sim/constants';

export type CamMode = 'broadcast' | 'intro' | 'replay' | 'orbit' | 'final' | 'menu';

export class CameraDirector {
  cam: THREE.PerspectiveCamera;
  mode: CamMode = 'broadcast';
  private pos = new THREE.Vector3(0, 8, 18);
  private look = new THREE.Vector3(0, 1, 0);
  private tPos = new THREE.Vector3();
  private tLook = new THREE.Vector3();
  private fov = 36; private tFov = 36;
  private focusX = 0; private focusZ = 0;
  private shakeAmt = 0; private shakeT = 0;
  private modeT = 0;
  push = 0;           // 0..1 push-in toward a hoop (dunks)
  cinematic = false;  // CPU-vs-CPU shows: livelier broadcast framing
  private zoom = 0;
  pushSide = 1;
  private pushTarget = 0;
  replayShot = 0;     // which replay angle
  replaySide = 1;
  replayFocus = new THREE.Vector3();
  orbitCenter = new THREE.Vector3();
  private tmp = new THREE.Vector3();

  constructor(aspect: number) {
    this.cam = new THREE.PerspectiveCamera(36, aspect, 0.1, 400);
    this.cam.position.copy(this.pos);
  }

  setMode(m: CamMode, snap = false) {
    if (m !== this.mode) this.modeT = 0;
    this.mode = m;
    if (snap) this.snapNext = true;
  }
  private snapNext = false;

  shake(a: number) { this.shakeAmt = Math.max(this.shakeAmt, a); }
  pushIn(side: number, amount: number) { this.pushSide = side; this.pushTarget = amount; }
  releasePush() { this.pushTarget = 0; }

  /** ballX/Z: where the action is. */
  update(dt: number, ballX: number, ballY: number, ballZ: number, extra: { playersX: number; } ) {
    this.modeT += dt;
    const m = this.mode;
    const k = (rate: number) => 1 - Math.exp(-rate * dt);
    this.push += (this.pushTarget - this.push) * k(this.pushTarget > this.push ? 3.5 : 2.0);

    if (m === 'broadcast') {
      const fx = THREE.MathUtils.clamp(ballX * 0.78 + extra.playersX * 0.12, -8.8, 8.8);
      this.focusX += (fx - this.focusX) * k(2.6);
      this.focusZ += (THREE.MathUtils.clamp(ballZ, -5, 5) * 0.3 - this.focusZ) * k(2);
      const heightBoost = Math.max(0, ballY - 4) * 0.25;
      this.tPos.set(this.focusX * 0.9, 7.6 + heightBoost, 17.2);
      this.tLook.set(this.focusX, 1.2 + heightBoost * 0.5, this.focusZ - 0.4);
      this.tFov = 33;
      if (this.cinematic) {
        // TV-style: tighten up as the play gets near a hoop, widen out in the open court
        const near = THREE.MathUtils.clamp((Math.abs(ballX) - 5) / 6, 0, 1);
        this.zoom += (near - this.zoom) * k(1.2);
        this.tFov = 33 - this.zoom * 5;
        this.tPos.y -= this.zoom * 0.8;
        this.tPos.z -= this.zoom * 1.2;
      }
      if (this.push > 0.001) {
        const s = this.pushSide, hx = s * HOOP_X;
        this.tmp.set(hx - s * 6.2, 4.3, 10.5);
        this.tPos.lerp(this.tmp, this.push * 0.55);
        this.tmp.set(hx - s * 1.2, 2.3, 0);
        this.tLook.lerp(this.tmp, this.push * 0.55);
        this.tFov = 33 - this.push * 4;
      }
    } else if (m === 'intro') {
      // crane down from high over the crowd to the broadcast position
      const T = 4.4, u = Math.min(1, this.modeT / T);
      const e = u * u * (3 - 2 * u);
      const ang = -0.9 + e * 0.9 + Math.PI / 2;
      const r = 26 - e * 7.8;
      const h = 15 - e * 6.6;
      this.tPos.set(Math.cos(ang) * r * 0.9, h, Math.sin(ang) * r);
      this.tLook.set(0, 1.5 - e * 0.35, 0);
      this.tFov = 44 - e * 7;
      this.pos.copy(this.tPos); this.look.copy(this.tLook); this.fov = this.tFov;
    } else if (m === 'replay') {
      const s = this.replaySide, hx = s * HOOP_X;
      const f = this.replayFocus;
      const t = this.modeT;
      if (this.replayShot === 0) {
        // low baseline angle, looking out at the dunker, slow dolly
        this.tPos.set(hx + s * 0.6, 1.1 + t * 0.12, 4.6 - t * 0.25);
        this.tLook.set(hx - s * 1.2, 2.6, 0);
        this.tFov = 46;
      } else if (this.replayShot === 1) {
        // orbit around the rim
        const a = Math.PI / 2 + s * (0.6 + t * 0.32);
        this.tPos.set(hx - s * 1.5 + Math.cos(a) * 5.2, 3.2, Math.sin(a) * 5.2);
        this.tLook.set(hx - s * 0.8, 2.7, 0);
        this.tFov = 42;
      } else {
        // high angle from above the rim, looking down at the action
        this.tPos.set(hx - s * 2.8, 6.4, 3.2 + t * 0.2);
        this.tLook.set((f.x + hx) * 0.5, 2.2, f.z * 0.5);
        this.tFov = 48;
      }
      if (this.modeT < 0.02) { this.pos.copy(this.tPos); this.look.copy(this.tLook); this.fov = this.tFov; }
    } else if (m === 'orbit' || m === 'menu') {
      const a = this.modeT * (m === 'menu' ? 0.06 : 0.1) + 1.2;
      const r = m === 'menu' ? 19 : 17;
      this.tPos.set(this.orbitCenter.x + Math.cos(a) * r, m === 'menu' ? 6.5 : 8, this.orbitCenter.z + Math.sin(a) * r);
      this.tLook.set(this.orbitCenter.x, 1.2, this.orbitCenter.z);
      this.tFov = 40;
    } else if (m === 'final') {
      const a = this.modeT * 0.18 + 0.4;
      const c = this.orbitCenter;
      this.tPos.set(c.x + Math.cos(a) * 6.5, 2.6, c.z + Math.sin(a) * 6.5);
      this.tLook.set(c.x, 1.5, c.z);
      this.tFov = 42;
    }

    if (this.snapNext) { this.pos.copy(this.tPos); this.look.copy(this.tLook); this.fov = this.tFov; this.snapNext = false; }
    const rate = m === 'replay' ? 5 : m === 'broadcast' ? 5 : 2.2;
    this.pos.lerp(this.tPos, k(rate));
    this.look.lerp(this.tLook, k(rate * 1.2));
    this.fov += (this.tFov - this.fov) * k(3);

    this.cam.position.copy(this.pos);
    if (this.shakeAmt > 0.001) {
      this.shakeT += dt * 40;
      const a = this.shakeAmt;
      this.cam.position.x += Math.sin(this.shakeT * 1.3) * a * 0.12;
      this.cam.position.y += Math.sin(this.shakeT * 1.7 + 1) * a * 0.1;
      this.shakeAmt *= Math.exp(-dt * 5);
    }
    this.cam.lookAt(this.look);
    if (Math.abs(this.cam.fov - this.fov) > 0.01) { this.cam.fov = this.fov; this.cam.updateProjectionMatrix(); }
  }

  get rimY() { return RIM_Y; }
}
