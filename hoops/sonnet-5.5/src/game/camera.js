// Camera director: broadcast side camera that follows the action, plus replay / intro cameras.
import * as THREE from 'three';
import { COURT } from '../shared/consts.js';

const { HL, RIM_X } = COURT;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export class CameraDirector {
  constructor(camera) {
    this.cam = camera;
    this.fx = 0; this.fz = 0; this.zoom = 1; this.lookY = 1.0; this.fov = 36;
    this.shakeAmt = 0; this.shakeT = 0;
    this.pos = new THREE.Vector3(0, 8, 15); this.look = new THREE.Vector3(0, 1, 0);
    this.blend = 0;       // 1 → just left a replay camera, easing back to broadcast
    this.fromPos = new THREE.Vector3(); this.fromLook = new THREE.Vector3(); this.fromFov = 36;
    this.tmpP = new THREE.Vector3(); this.tmpL = new THREE.Vector3();
    this.introT = -1;
    this.dunkZoom = 0;
    this.kick = 0; this.aspect = 16 / 9;
  }

  punch(v) { this.kick = Math.max(this.kick, v); }
  shake(a) { this.shakeAmt = Math.min(1.2, Math.max(this.shakeAmt, a)); }
  startIntro() { this.introT = 0; }

  // ---- broadcast camera --------------------------------------------------------
  broadcast(dt, snap, ctx) {
    const b = snap.ball, P = snap.players;
    let minX = b.x, maxX = b.x, sx = 0, svx = 0, n = 0, airborne = 0, dunker = null;
    for (let i = 0; i < 4; i++) {
      const p = P[i];
      if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
      sx += p.x; svx += p.vx; n++;
      if (p.anim === 'dunk' || p.anim === 'hang') dunker = p;
    }
    const spread = maxX - minX;
    let tx = 0.5 * b.x + 0.5 * (sx / n);
    const side = ctx.attackSide ?? 0;
    if (ctx.live) tx += side * 1.2 + clamp(svx / n * 0.55, -2.6, 2.6);
    tx = clamp(tx, -(HL - 4.2), HL - 4.2);
    let tz = 0;
    // keep everybody in frame: when they spread out, centre on the extent and pull back far enough to fit it
    const wide = clamp((spread - 9) / 7, 0, 1);
    tx += ((minX + maxX) * 0.5 - tx) * wide;
    let zoomT = clamp(Math.max(0.94 + (spread - 6.0) * 0.03, (spread * 0.5 + 2.2) / 8.0), 0.9, 1.75);
    let lookY = 1.0;
    if (dunker) {
      zoomT *= 0.82; lookY = 2.3;
      const rx = (dunker.x > 0 ? 1 : -1) * RIM_X;
      tx = damp(tx, (tx + rx) * 0.5, 3, dt);
    }
    if (ctx.phase === 'break' || ctx.phase === 'final') { zoomT = 1.15; }
    this.fx = damp(this.fx, tx, dunker ? 7 : 4.6, dt);
    this.fz = damp(this.fz, tz, 3, dt);
    this.zoom = damp(this.zoom, zoomT, 2.4, dt);
    this.lookY = damp(this.lookY, lookY, 3, dt);
    const ak = clamp(1.78 / (this.aspect || 1.78), 1, 1.7);
    const dist = 11.6 * this.zoom * ak, h = 6.1 * this.zoom * ak;
    this.pos.set(this.fx * 0.9, h, dist + this.fz);
    this.look.set(this.fx, this.lookY, -0.4);
    this.fov = 36;
  }

  // ---- intro fly-in --------------------------------------------------------------
  intro(dt) {
    this.introT += dt;
    const t = this.introT, D = 3.3;
    const u = clamp(t / D, 0, 1), e = u * u * (3 - 2 * u);
    // sweep from high in the corner above the +z stands, down and across to the broadcast position at centre court
    const a = 1 - e;
    const dist = 11.6, h = 6.1;
    this.pos.set(-14 * a + 0 * e, h + 6.5 * a, dist + 9 * a);
    this.look.set(-2.5 * a, 1.0 + 1.4 * a, -0.4);
    this.fov = 36 + 12 * a;
    if (t >= D) this.introT = -1;
  }

  // ---- replay cameras ------------------------------------------------------------
  replay(kind, t, side, snap) {
    const rx = side * RIM_X;
    const P = this.tmpP, L = this.tmpL;
    const d = snap ? snap.players : null;
    // dunker / focus point
    let fx = rx - side * 1.4, fy = 2.4, fz = 0, found = false;
    if (d) for (const p of d) if (p.anim === 'dunk' || p.anim === 'hang') { fx = p.x; fy = Math.max(1.6, p.y + 1.3); fz = p.z; found = true; }
    switch (kind) {
      case 'low':    // rim-level, in front of the dunk, slowly pushing in
        P.set(side * (4.4 + 0.45 * t), 0.95, 2.8); L.set(side * 10.2, 3.1, 0); this.fov = 42; break;
      case 'under':  // on the baseline, looking up through the dunker
        P.set(side * 11.9, 0.75, 3.6); L.set(side * 10.3, 3.2, 0); this.fov = 60; break;
      case 'tele':   // high telephoto from the stands, tracking the dunker
        P.set(side * 2.0, 6.0, 15.0); L.set(fx, fy + 0.2, fz * 0.5); this.fov = 18; break;
      case 'corner': // behind-the-board corner, drifting
        P.set(side * 13.2, 4.6, 5.2 - 0.25 * t); L.set(side * 10.2, 3.0, 0); this.fov = 40; break;
      case 'side':
      default:
        P.set(rx - side * 4.2, 3.3, 9.2); L.set(fx, fy + 0.2, fz * 0.5); this.fov = 27; break;
    }
    if (found && kind !== 'tele' && kind !== 'side') { L.x += (fx - L.x) * 0.5; L.y += (fy - L.y) * 0.5; L.z += (fz - L.z) * 0.5; }
    this.pos.copy(P); this.look.copy(L);
  }

  // Apply to the three camera. Handles the blend back from a replay camera.
  apply(dt, fromReplay) {
    if (fromReplay) { this.fromPos.copy(this.cam.position); this.fromLook.copy(this._curLook || this.look); this.fromFov = this.cam.fov; this.blend = 1; }
    let p = this.pos, l = this.look, f = this.fov;
    if (this.blend > 0) {
      this.blend = Math.max(0, this.blend - dt / 0.55);
      const e = this.blend * this.blend * (3 - 2 * this.blend);
      this.tmpP.copy(p).lerp(this.fromPos, e); this.tmpL.copy(l).lerp(this.fromLook, e);
      p = this.tmpP; l = this.tmpL; f = f + (this.fromFov - f) * e;
    }
    this.cam.position.copy(p);
    // shake
    this.shakeT += dt * 60;
    if (this.shakeAmt > 0.001) {
      const s = this.shakeAmt;
      this.cam.position.x += Math.sin(this.shakeT * 1.7) * 0.10 * s;
      this.cam.position.y += Math.cos(this.shakeT * 2.3) * 0.12 * s;
      this.cam.position.z += Math.sin(this.shakeT * 1.1 + 1) * 0.06 * s;
      this.shakeAmt *= Math.exp(-dt * 6.5);
    }
    this.cam.lookAt(l);
    if (this.kick > 0.001) { f -= 5 * this.kick; this.kick *= Math.exp(-dt * 5.5); } else this.kick = 0;
    this._curLook = this._curLook || new THREE.Vector3(); this._curLook.copy(l);
    if (Math.abs(this.cam.fov - f) > 0.01) { this.cam.fov = f; this.cam.updateProjectionMatrix(); }
  }
}
