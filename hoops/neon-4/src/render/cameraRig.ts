import * as THREE from 'three';
import { RIM_X, RIM_Y } from '../core/constants';
import type { GameState } from '../core/types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export class ArcadeCameraRig {
  public camera: THREE.PerspectiveCamera;
  private curPos = new THREE.Vector3(0, 8.8, 16.2);
  private curLook = new THREE.Vector3(0, 1.8, 0);
  private shakeTime = 0;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(42, aspect, 0.2, 120);
    this.camera.position.copy(this.curPos);
    this.camera.lookAt(this.curLook);
  }

  public resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  public update(state: GameState, dt: number, isMenuAttract: boolean): void {
    this.shakeTime += dt * 42;

    if (isMenuAttract) {
      // Sweeping heroic arena showcase camera behind the menu!
      const t = this.shakeTime * 0.008;
      const desiredPos = new THREE.Vector3(Math.sin(t) * 8.5, 7.6 + Math.cos(t * 1.4) * 1.2, 15.8);
      const desiredLook = new THREE.Vector3(Math.sin(t) * 2.5, 2.0, -0.5);
      this.curPos.lerp(desiredPos, 1 - Math.exp(-3.5 * dt));
      this.curLook.lerp(desiredLook, 1 - Math.exp(-4.0 * dt));
      this.camera.position.copy(this.curPos);
      this.camera.lookAt(this.curLook);
      return;
    }

    // --- INSTANT REPLAY DRAMATIC BASELINE LOW-ANGLE RIM CAMERA! ---
    if (state.phase === 'replay' && state.replayActive) {
      const rimSide = state.replayFocalRim === 1 ? 1 : -1;
      const rimX = rimSide * RIM_X;
      const frame = state.replayFrames[state.replayCursor];
      const bx = frame ? frame.ballX : rimX;
      const by = frame ? frame.ballY : RIM_Y;
      const bz = frame ? frame.ballZ : 0;

      // Sweeping cinematic angle slightly under and beside the hoop!
      const prog = state.replayFrames.length > 1 ? state.replayCursor / (state.replayFrames.length - 1) : 0.5;
      const camX = rimX - rimSide * (4.4 - prog * 1.3);
      const camY = 2.6 + prog * 1.3;
      const camZ = 5.4 - prog * 1.1;

      this.curPos.lerp(new THREE.Vector3(camX, camY, camZ), 1 - Math.exp(-10 * dt));
      this.curLook.lerp(new THREE.Vector3((bx + rimX) * 0.5, Math.max(1.8, by * 0.85), bz * 0.5), 1 - Math.exp(-12 * dt));
      this.camera.position.copy(this.curPos);
      this.camera.lookAt(this.curLook);
      return;
    }

    // --- LIVE 90s ARCADE SIDE-BROADCAST CAMERA ---
    const b = state.ball;
    const dunker = state.players.find((p) => p.action === 'dunk');

    // Follow ball X smoothly with slight lead toward attacking hoop
    const leadX = state.possession === 0 ? 1.55 : state.possession === 1 ? -1.55 : 0;
    const focusX = clamp(b.x * 0.72 + leadX, -6.4, 6.4);
    const focusZ = clamp(b.z * 0.28, -1.6, 1.6);

    // Subtle heroic punch-in when someone launches a huge dunk!
    const dunkZoom = dunker ? 2.5 : 0;
    const targetPos = new THREE.Vector3(
      focusX,
      8.15 - dunkZoom * 0.45,
      15.2 - dunkZoom + focusZ * 0.25
    );
    const targetLook = new THREE.Vector3(
      clamp(b.x * 0.82 + leadX * 0.5, -8.2, 8.2),
      1.7 + (dunker ? 0.65 : Math.max(0, (b.y - 2.4) * 0.22)),
      focusZ * 0.45 - 0.35
    );

    const smooth = 1 - Math.exp(-6.5 * dt);
    this.curPos.lerp(targetPos, smooth);
    this.curLook.lerp(targetLook, smooth);

    // Impact camera shake on dunks, blocks & brutal shoves!
    const shake = state.cameraShake;
    const sx = shake > 0.01 ? Math.sin(this.shakeTime * 1.9) * shake * 0.34 : 0;
    const sy = shake > 0.01 ? Math.cos(this.shakeTime * 2.3) * shake * 0.28 : 0;

    this.camera.position.set(this.curPos.x + sx, this.curPos.y + sy, this.curPos.z);
    this.camera.lookAt(this.curLook.x + sx * 0.4, this.curLook.y + sy * 0.4, this.curLook.z);
  }

  public projectToScreen(
    wx: number,
    wy: number,
    wz: number,
    width: number,
    height: number
  ): { x: number; y: number; visible: boolean } {
    const v = new THREE.Vector3(wx, wy, wz);
    v.project(this.camera);
    return {
      x: (v.x * 0.5 + 0.5) * width,
      y: (-v.y * 0.5 + 0.5) * height,
      visible: v.z >= -1 && v.z <= 1,
    };
  }
}
