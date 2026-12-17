// Camera behaviour: fixed player views, a ball follower, and a small "director" that cuts
// between shots according to what is happening on the table.
import * as THREE from 'three';
import type { Game } from '../engine/game.ts';
import type { Compiled } from '../engine/table.ts';

export type CameraMode = 'full' | 'player' | 'follow' | 'top' | 'director';
export const CAMERA_MODES: CameraMode[] = ['player', 'full', 'follow', 'director', 'top'];

export type Shot = 'intro' | 'launch' | 'follow' | 'bumpers' | 'flippers' | 'ramp' | 'kraken' | 'wide' | 'side' | 'hero' | 'reverse';

/** the running order while several balls are loose: never two similar angles in a row */
const MULTI_CUTS: [Shot, number][] = [
  ['wide', 2.6],
  ['flippers', 2.8],
  ['hero', 3],
  ['bumpers', 2.2],
  ['side', 3],
  ['flippers', 2.4],
  ['reverse', 3],
  ['follow', 2.6],
];

interface Pose {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
}

export class CameraRig {
  camera = new THREE.PerspectiveCamera(32, 16 / 9, 5, 12000);
  mode: CameraMode = 'player';
  shot: Shot = 'intro';
  shake = 0;
  lock: Shot | null = null; // testing aid
  /** title screen: drift between flattering angles, table pushed clear of the menu */
  idle = false;
  private slide = 0;
  private t: Compiled;
  private pos = new THREE.Vector3(0, 1600, 1200);
  private tgt = new THREE.Vector3();
  private vel = new THREE.Vector3();
  private fov = 32;
  private shotAge = 0;
  private shotSide = 1;
  private focus = new THREE.Vector3();
  private bumperHeat = 0;
  private cut = true;
  private pending: Shot | null = null;
  private rider = -1;
  private cutNo = 0;
  private since = 0; // seconds since a ramp ride
  private first = true;

  constructor(t: Compiled) {
    this.t = t;
  }

  private world(x: number, y: number, h = 0) {
    return new THREE.Vector3(x - this.t.w / 2, h, y - this.t.h / 2);
  }

  /** distance along a view direction at which the given box just fits the screen */
  private fit(tgt: THREE.Vector3, el: number, az: number, fov: number, pts: THREE.Vector3[], margin: number) {
    const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    const cam = this.camera.clone();
    cam.fov = fov;
    cam.updateProjectionMatrix();
    let lo = 200;
    let hi = 9000;
    for (let i = 0; i < 24; i++) {
      const d = (lo + hi) / 2;
      cam.position.copy(tgt).addScaledVector(dir, d);
      cam.lookAt(tgt);
      cam.updateMatrixWorld();
      const ok = pts.every((q) => {
        const v = q.clone().project(cam);
        return Math.abs(v.x) <= 1 - margin && Math.abs(v.y) <= 1 - margin && v.z < 1;
      });
      if (ok) hi = d;
      else lo = d;
    }
    return { pos: tgt.clone().addScaledVector(dir, hi), tgt: tgt.clone(), fov };
  }

  private corners(back: number) {
    const w = this.t.w / 2 + 30;
    const h = this.t.h / 2;
    const out = [
      new THREE.Vector3(-w, 40, h + 40),
      new THREE.Vector3(w, 40, h + 40),
      new THREE.Vector3(-w, 40, -h),
      new THREE.Vector3(w, 40, -h),
    ];
    if (back) out.push(new THREE.Vector3(0, back, -h - 95));
    return out;
  }

  private shotPose(shot: Shot, g: Game, ball: THREE.Vector3, ballVel: THREE.Vector3): Pose {
    const s = this.shotSide;
    const a = this.shotAge;
    switch (shot) {
      case 'intro': {
        // low sweep over the lit table, rising to meet the player
        const k = Math.min(1, a / 3.4);
        const e = k * k * (3 - 2 * k);
        const el = THREE.MathUtils.degToRad(17 + e * 24);
        const az = THREE.MathUtils.degToRad(-34 + e * 40);
        const d = 1150 + e * 330;
        const tgt = new THREE.Vector3(0, 60 - e * 30, -200 + e * 190);
        return {
          pos: tgt.clone().add(new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(d)),
          tgt,
          fov: 34,
        };
      }
      case 'launch': {
        const tgt = new THREE.Vector3(ball.x * 0.6, 0, THREE.MathUtils.clamp(ball.z - 120, -470, 330));
        return { pos: new THREE.Vector3(ball.x * 0.55 + 150, 270, tgt.z + 430), tgt, fov: 40 };
      }
      case 'bumpers': {
        const c = this.t.bumpers.reduce((acc, b) => acc.add(this.world(b.at[0], b.at[1])), new THREE.Vector3());
        c.divideScalar(Math.max(1, this.t.bumpers.length));
        const az = s * (0.75 - a * 0.14);
        const el = 0.66;
        const d = 500 - a * 16;
        return {
          pos: c.clone().add(new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(d)),
          tgt: c.clone().lerp(ball, 0.25),
          fov: 34,
        };
      }
      case 'flippers': {
        const fz = this.t.flippers.length ? this.t.flippers[0].py - this.t.h / 2 : 400;
        const tgt = new THREE.Vector3(ball.x * 0.45, 0, fz - 90 + Math.min(0, ball.z - fz + 90) * 0.45);
        return { pos: new THREE.Vector3(ball.x * 0.25 + s * (150 - a * 22), 250 + a * 10, fz + 315), tgt, fov: 42 };
      }
      case 'ramp': {
        const back = ballVel.clone().setY(0);
        if (back.lengthSq() < 1) back.set(0, 0, -1);
        back.normalize();
        // hang above and to the inner side, looking along the ride
        const inner = ball.x > 0 ? -1 : 1;
        return {
          pos: new THREE.Vector3(ball.x + inner * 215, ball.y + 175, ball.z + 190),
          tgt: ball.clone().addScaledVector(back, 35),
          fov: 40,
        };
      }
      case 'kraken': {
        const sa = this.t.saucers[0];
        const c = sa ? this.world(sa.at[0], sa.at[1]) : new THREE.Vector3();
        const az = s * (0.42 - a * 0.12);
        const el = 0.42;
        const d = 560 + a * 190;
        const tgt = c.clone().add(new THREE.Vector3(0, 20 + a * 25, -60 - a * 70));
        return {
          pos: tgt.clone().add(new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(d)),
          tgt,
          fov: 36,
        };
      }
      case 'side': {
        // across the cabinet, tracking along its length
        const z = THREE.MathUtils.clamp(ball.z * 0.7, -250, 250);
        return { pos: new THREE.Vector3(s * (600 - a * 18), 360, z + 210 - a * 30), tgt: new THREE.Vector3(-s * 20, -10, z), fov: 36 };
      }
      case 'hero': {
        // low by the front corner, the whole table running up to the kraken
        const k = a * 0.035;
        return { pos: new THREE.Vector3(s * (370 - a * 22), 250 + a * 16, 720 - a * 25), tgt: new THREE.Vector3(-s * 30, 40, -170 + k * 100), fov: 42 };
      }
      case 'reverse': {
        // from the kraken's point of view
        return { pos: new THREE.Vector3(s * (200 - a * 40), 430 - a * 12, -this.t.h / 2 - 20), tgt: new THREE.Vector3(ball.x * 0.2, -20, 90), fov: 44 };
      }
      case 'wide': {
        const az = (Math.sin(a * 0.55) * 0.24 + 0.16) * s;
        const tgt = new THREE.Vector3(0, 0, 30);
        const el = 0.74;
        return {
          pos: tgt.clone().add(new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(1400 - Math.min(a, 5) * 55)),
          tgt,
          fov: 34,
        };
      }
      default: {
        const tgt = new THREE.Vector3(ball.x * 0.7, 0, THREE.MathUtils.clamp(ball.z + ballVel.z * 0.08, -380, 360));
        return { pos: tgt.clone().add(new THREE.Vector3(s * 150, 400 + a * 8, 390)), tgt, fov: 36 };
      }
    }
  }

  /** tell the director something worth looking at happened */
  cue(shot: Shot) {
    this.pending = shot;
  }

  noteBumper() {
    this.bumperHeat += 1;
  }

  setShot(shot: Shot, hard = false) {
    if (shot === this.shot) return;
    this.shot = shot;
    this.shotAge = 0;
    this.shotSide = -this.shotSide;
    this.cut = hard;
  }

  private direct(g: Game, ball: THREE.Vector3, ballVel: THREE.Vector3, mode: number, dt: number) {
    this.bumperHeat *= Math.exp(-dt * 0.9);
    const age = this.shotAge;
    const want = this.pending;
    this.pending = null;
    if (this.idle) {
      const reel: Shot[] = ['intro', 'hero', 'wide', 'side', 'bumpers'];
      if (age > (this.shot === 'intro' ? 9 : 8)) {
        this.cutNo++;
        this.setShot(reel[this.cutNo % reel.length], true);
      }
      return;
    }
    if (this.shot === 'intro') {
      if (age > 3.3 || g.phase === 'play') this.setShot(g.ballOnPlunger ? 'launch' : 'follow');
      return;
    }
    const cut = (shot: Shot) => this.setShot(shot, true);
    const riding = g.world.balls.some((b) => b.mode === 1 && b.s < 200);
    this.since += dt;
    if (g.multiball) {
      if (this.shot === 'ramp') {
        if (mode !== 1 || age > 3) cut(MULTI_CUTS[this.cutNo % MULTI_CUTS.length][0]);
        return;
      }
      if (riding && age > 1.7 && this.since > 6) {
        this.since = 0;
        return cut('ramp');
      }
      const hold = MULTI_CUTS[this.cutNo % MULTI_CUTS.length][1];
      if (age > hold) {
        this.cutNo++;
        // no point looking at jellyfish with nothing among them
        const busy = g.world.balls.some((b) => b.mode === 0 && b.y < 520);
        if (MULTI_CUTS[this.cutNo % MULTI_CUTS.length][0] === 'bumpers' && !busy) this.cutNo++;
        cut(MULTI_CUTS[this.cutNo % MULTI_CUTS.length][0]);
      }
      return;
    }
    if (want === 'kraken' && age > 0.5) return cut('kraken');
    if (want === 'wide' && age > 0.5) return cut('wide');
    if (this.shot === 'kraken' && (mode === 2 || age < 1.4)) return;
    if (mode === 1 && this.shot !== 'ramp' && age > 0.8) return cut('ramp');
    if (this.shot === 'ramp' && (mode === 1 || age < 1.1)) return;
    const onPlunger = mode === 3;
    if (onPlunger && this.shot !== 'launch' && age > 1) return cut('launch');
    if (this.shot === 'launch' && (onPlunger || age < 2.1)) return;
    if (age < 1.7) return;
    const lowZ = this.t.h / 2 - 400;
    if (this.bumperHeat > 1.6 && ball.z < -100 && this.shot !== 'bumpers') return cut('bumpers');
    if (ball.z > lowZ && ballVel.z > 0 && this.shot !== 'flippers' && age > 2) return cut('flippers');
    if (this.shot === 'bumpers' && ball.z < -60 && age < 4) return;
    if (age > 3.2) {
      // keep it moving: a new angle every few seconds
      const next: Shot[] = ['follow', 'side', 'follow', 'hero', 'follow', 'reverse'];
      let shot = next[this.cutNo++ % next.length];
      if (shot === this.shot) shot = next[this.cutNo++ % next.length];
      cut(shot);
    }
  }

  update(g: Game, dt: number, aspect: number) {
    this.camera.aspect = aspect;
    this.shotAge += dt;
    // the ball that matters: lowest free one
    let lead = g.world.balls[0];
    for (const b of g.world.balls) if (b.mode === 0 && (!lead || lead.mode !== 0 || b.y > lead.y)) lead = b;
    if (this.shot === 'ramp') {
      // stay with the ball being ridden
      const rider = g.world.balls.find((b) => b.id === this.rider && b.mode === 1) ?? g.world.balls.find((b) => b.mode === 1);
      if (rider) {
        lead = rider;
        this.rider = rider.id;
      }
    } else this.rider = -1;
    const ball = lead ? this.world(lead.x, lead.y, lead.z + 13.5) : new THREE.Vector3(0, 0, 200);
    const ballVel = lead ? new THREE.Vector3(lead.vx, 0, lead.vy) : new THREE.Vector3();
    this.focus.lerp(ball, Math.min(1, dt * 5));
    if (this.first) this.focus.copy(ball);

    let pose: Pose;
    let stiff = 4.2;
    switch (this.mode) {
      case 'top': {
        pose = this.fit(new THREE.Vector3(0, 0, 0), 1.5, 0, 30, this.corners(0), 0.02);
        break;
      }
      case 'full': {
        pose = this.fit(new THREE.Vector3(0, 0, -60), 0.95, 0, 32, this.corners(250), 0.015);
        break;
      }
      case 'player': {
        const lean = THREE.MathUtils.clamp(this.focus.z, -300, 300);
        const w = this.t.h / 2;
        pose = this.fit(
          new THREE.Vector3(0, 0, 50 + lean * 0.06),
          0.88,
          0,
          33,
          [
            new THREE.Vector3(-this.t.w / 2, 20, w + 22),
            new THREE.Vector3(this.t.w / 2, 20, w + 22),
            new THREE.Vector3(-this.t.w / 2, 40, -w - 6),
            new THREE.Vector3(this.t.w / 2, 40, -w - 6),
          ],
          0.008,
        );
        break;
      }
      case 'follow': {
        pose = this.shotPose('follow', g, this.focus, ballVel);
        break;
      }
      default: {
        if (this.lock) this.setShot(this.lock);
        else this.direct(g, this.focus, ballVel, lead?.mode ?? 0, dt);
        pose = this.shotPose(this.shot, g, this.focus, ballVel);
        stiff = this.shot === 'ramp' || this.shot === 'follow' ? 6 : this.shot === 'flippers' ? 4.5 : 3.6;
      }
    }
    if (this.first || this.cut) {
      this.pos.copy(pose.pos);
      this.tgt.copy(pose.tgt);
      this.fov = pose.fov;
      this.vel.set(0, 0, 0);
      this.first = false;
      this.cut = false;
    } else {
      // critically damped spring for the eye, exponential for the look-at
      const k = stiff * stiff;
      const c = 2 * stiff;
      const step = Math.min(dt, 1 / 30);
      this.vel.x += ((pose.pos.x - this.pos.x) * k - this.vel.x * c) * step;
      this.vel.y += ((pose.pos.y - this.pos.y) * k - this.vel.y * c) * step;
      this.vel.z += ((pose.pos.z - this.pos.z) * k - this.vel.z * c) * step;
      this.pos.addScaledVector(this.vel, step);
      this.tgt.lerp(pose.tgt, 1 - Math.exp(-step * stiff * 1.6));
      this.fov += (pose.fov - this.fov) * (1 - Math.exp(-step * 3));
    }
    const cam = this.camera;
    cam.fov = this.fov;
    cam.position.copy(this.pos);
    this.shake *= Math.exp(-dt * 7);
    if (this.shake > 0.01) {
      const time = performance.now() / 1000;
      cam.position.x += Math.sin(time * 71) * this.shake * 5;
      cam.position.y += Math.sin(time * 93) * this.shake * 4;
    }
    cam.lookAt(this.tgt);
    this.slide += ((this.idle ? 0.15 : 0) - this.slide) * Math.min(1, dt * 4);
    if (this.slide > 0.002) cam.setViewOffset(aspect * 1000, 1000, -this.slide * aspect * 1000, 0, aspect * 1000, 1000);
    else cam.clearViewOffset();
    cam.updateProjectionMatrix();
  }
}
