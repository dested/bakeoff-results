import * as THREE from 'three';
import type { Game, Table } from '../engine/game';
import type { Ball } from '../engine/world';

export type CamMode = 'follow' | 'full' | 'low' | 'top' | 'menu' | 'cine';
interface Shot { pos: THREE.Vector3; look: THREE.Vector3; fov: number }

/** Moves the camera: a player's-eye view that breathes with the ball, plus a few film angles. */
export class Director {
  mode: CamMode = 'follow'; aspect = 16 / 9; fade = 1; shot = 'play';
  private pos = new THREE.Vector3(0, 10, 10); private look = new THREE.Vector3(); private fov = 34; private W = 5.14; private H = 10.67; private by = 0; private bx = 0; t = 0; private snap = true; private k = 4;
  constructor(public cam: THREE.PerspectiveCamera) {}
  setTable(W: number, H: number) { this.W = W; this.H = H; this.snap = true; }
  cut() { this.snap = true; }
  private want(g: Game | null): Shot {
    const H = this.H, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), narrow = Math.max(0, 1.5 / this.aspect - 1), t = this.t, bx = this.bx, by = this.by;
    switch (this.shot !== 'play' ? this.shot : this.mode) {
      case 'full': return { pos: V(0, 13.4 + narrow * 9, 9.4 + narrow * 4), look: V(0, 0, 0.35), fov: 36 };
      case 'top': return { pos: V(0, 19 + narrow * 10, 0.9), look: V(0, 0, 0.1), fov: 32 };
      case 'low': return { pos: V(bx * 0.25, 5.6 + narrow * 4, H / 2 + 3.6 + by * 0.18), look: V(bx * 0.3, 0.2, by * 0.35 + 0.6), fov: 44 };
      case 'menu': return { pos: V(-3.4 + Math.sin(t * 0.13) * 2.6, 8.6 + Math.sin(t * 0.17) * 0.8, 10.2 + Math.cos(t * 0.11) * 0.5), look: V(0, 0.7, -0.5), fov: 40 };
      // film angles
      case 'sweep': { const u = Math.min(1, t / 5), e = u * u * (3 - 2 * u); return { pos: V(-3.4 + e * 3.4, 1.3 + e * 8.6, 1.2 + e * 7.8), look: V(0.2 - e * 0.2, 0.5 - e * 0.3, -3.2 + e * 3.5), fov: 46 - e * 8 }; }
      case 'chase': return { pos: V(bx * 0.7, 2.9, Math.min(by, 2.6) + 3.7), look: V(bx * 0.9, 0.2, by - 0.9), fov: 46 };
      case 'left': return { pos: V(-4.9 + Math.sin(t * 0.4) * 0.3, 4.6, 5.4 - t * 0.12), look: V(0.3, 0.5, -0.9 + by * 0.15), fov: 44 };
      case 'right': return { pos: V(4.7, 3.9, 4.9 - t * 0.14), look: V(-0.5, 0.4, -1.4 + by * 0.15), fov: 44 };
      case 'lair': return { pos: V(0.5 - t * 0.12, 2.0 + t * 0.05, 1.9), look: V(0, 0.45, -2.2), fov: 42 };
      case 'flippers': return { pos: V(bx * 0.2, 2.4, H / 2 + 2.2), look: V(bx * 0.25, 0.2, 1.4), fov: 40 };
      case 'back': return { pos: V(1.5, 5.8, 7.2), look: V(0, 3.4, -5.5), fov: 38 };
      default: return { pos: V(bx * 0.16, 7.15 + narrow * 12, 8.95 + narrow * 5 + by * 0.1), look: V(bx * 0.2, 0.15, -0.5 + by * 0.09), fov: 42 };
    }
    void g;
  }
  update(dt: number, balls: Ball[], g: Game | null, T: Table) {
    this.t += dt; const live = balls.filter((b) => b.mode < 2); if (live.length) { let x = 0, y = 0, w = 0; for (const b of live) { const q = 1 + b.y / T.H; x += ((b.x - T.W / 2) / 100) * q; y += ((b.y - T.H / 2) / 100) * q; w += q; } const e = 1 - Math.exp(-dt * (this.shot === 'chase' ? 7 : 3.2)); this.bx += (x / w - this.bx) * e; this.by += (y / w - this.by) * e; }
    const s = this.want(g), e = this.snap ? 1 : 1 - Math.exp(-dt * this.k); this.snap = false; this.pos.lerp(s.pos, e); this.look.lerp(s.look, e); this.fov += (s.fov - this.fov) * e; this.cam.position.copy(this.pos); this.cam.lookAt(this.look); if (Math.abs(this.cam.fov - this.fov) > 0.001) { this.cam.fov = this.fov; this.cam.updateProjectionMatrix(); } this.cam.updateMatrixWorld();
  }
}
