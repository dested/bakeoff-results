/**
 * The 60-second film. It is the ordinary simulation of one seed, stepped live
 * in the page. This file only holds the camera and the speed dial: each key
 * says which simulated second should be on screen when, and from where. Nothing
 * here can reach the ants or the load.
 */
import type { App } from './main.ts';
import { DT } from './sim/world.ts';

interface Key {
  t: number;                 // film seconds
  sim: number;               // simulated seconds on screen by then
  on: number;                // 1: look at a point on the load, 0: at a point in the room
  at: [number, number];      // that point, in the load's frame
  room: [number, number];    // and in the room
  dist: number; yaw: number; tilt: number; blur: number; inside: number; trail: number;
}

const KEYS: Key[] = [
  { t: 0, sim: 5.0, on: 1, at: [2.4, 0.2], room: [0, 0], dist: 4.4, yaw: 0.75, tilt: 1.14, blur: 32, inside: 0, trail: 0 },
  { t: 5.5, sim: 10.6, on: 1, at: [3.2, 0], room: [0, 0], dist: 6.6, yaw: 0.3, tilt: 1.0, blur: 24, inside: 0, trail: 0 },
  { t: 10, sim: 15.2, on: 0, at: [2, 0], room: [2.0, -0.1], dist: 37.5, yaw: 0, tilt: 0.46, blur: 0, inside: 0, trail: 0 },
  { t: 12.5, sim: 17.8, on: 0.2, at: [2, 0], room: [2.0, 0], dist: 29, yaw: 0, tilt: 0.40, blur: 0, inside: 1, trail: 0 },
  { t: 17.5, sim: 24.5, on: 0.5, at: [1, 0], room: [1.0, 0], dist: 22, yaw: -0.12, tilt: 0.46, blur: 0, inside: 1, trail: 0 },
  { t: 20, sim: 30.5, on: 0.3, at: [0, 0], room: [0.5, 0], dist: 27, yaw: -0.22, tilt: 0.62, blur: 0, inside: 0, trail: 0.1 },
  { t: 25.5, sim: 46.0, on: 0.3, at: [0, 0], room: [0, 0], dist: 29, yaw: 0.22, tilt: 0.72, blur: 0, inside: 0, trail: 0.3 },
  { t: 31, sim: 60.0, on: 0.6, at: [-1, 0], room: [0, -0.5], dist: 19, yaw: 0.42, tilt: 0.84, blur: 4, inside: 0, trail: 0.24 },
  { t: 35.5, sim: 67.5, on: 0.9, at: [-1.6, 0], room: [0, 0], dist: 10.5, yaw: 0.62, tilt: 0.98, blur: 15, inside: 0, trail: 0.16 },
  { t: 41.5, sim: 80.0, on: 0.6, at: [0, 0], room: [2.4, 0], dist: 17, yaw: 0.1, tilt: 0.62, blur: 4, inside: 0, trail: 0.24 },
  { t: 44, sim: 84.5, on: 0.3, at: [0, 0], room: [2.8, 0], dist: 24, yaw: 0, tilt: 0.4, blur: 0, inside: 1, trail: 0.15 },
  { t: 48.5, sim: 93.5, on: 0.3, at: [0, 0], room: [4.2, 0], dist: 23, yaw: -0.12, tilt: 0.45, blur: 0, inside: 1, trail: 0.15 },
  { t: 51, sim: 97.5, on: 0.8, at: [-0.5, 0], room: [5, 0], dist: 13, yaw: -0.45, tilt: 0.9, blur: 10, inside: 0, trail: 0.2 },
  { t: 54.5, sim: 103.0, on: 0.6, at: [0, 0], room: [7, 0], dist: 17, yaw: -0.25, tilt: 0.68, blur: 4, inside: 0, trail: 0.4 },
  { t: 59.5, sim: 119.0, on: 0, at: [0, 0], room: [2.1, 0], dist: 39, yaw: 0, tilt: 0.16, blur: 0, inside: 0, trail: 0.75 },
  { t: 72, sim: 138.0, on: 0, at: [0, 0], room: [2.1, 0], dist: 40, yaw: 0, tilt: 0.12, blur: 0, inside: 0, trail: 0.8 },
];

export class Film {
  static readonly SEED = 167;
  private t = 0;
  private slope: number[];
  private at = { x: 0, y: 0, set: false };

  constructor(private app: App) {
    // Slopes for a smooth, never-reversing curve through the simulated times.
    const d = KEYS.slice(1).map((k, i) => (k.sim - KEYS[i].sim) / (k.t - KEYS[i].t));
    this.slope = KEYS.map((_, i) => (i === 0 ? d[0] : i === KEYS.length - 1 ? d[d.length - 1] : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
    const q = Number(new URLSearchParams(location.search).get('at'));
    if (q > 0) this.t = Math.min(70, q);
  }

  /** Simulated second to show at film second t. */
  private simAt(t: number): number {
    const i = this.key(t), a = KEYS[i], b = KEYS[i + 1], h = b.t - a.t, u = Math.min(1, (t - a.t) / h);
    const u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * a.sim + (u3 - 2 * u2 + u) * h * this.slope[i] + (-2 * u3 + 3 * u2) * b.sim + (u3 - u2) * h * this.slope[i + 1];
  }

  private key(t: number): number { let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1].t <= t) i++; return i; }

  /** Simulated seconds to have on screen before the first frame. */
  get opening(): number { return this.simAt(this.t); }

  /** Advance the film clock; returns how fast the world should run this frame. */
  update(dt: number): number {
    this.t += dt;
    if (this.t > KEYS[KEYS.length - 1].t) { this.t = 0; this.at.set = false; this.app.start(Film.SEED); this.app.runTo(this.opening); this.app.view.trail = 0; this.app.view.inside = 0; }
    return Math.max(0, Math.min(12, (this.simAt(this.t) + DT * 0.5 - this.app.world.time) / Math.max(dt, 0.001)));
  }

  camera(dt: number): void {
    const i = this.key(this.t), a = KEYS[i], b = KEYS[i + 1], s = Math.min(1, Math.max(0, (this.t - a.t) / (b.t - a.t))), u = s * s * (3 - 2 * s);
    const m = (p: number, q: number): number => p + (q - p) * u, v = this.app.view, L = this.app.world.load;
    const c = Math.cos(L.a), n = Math.sin(L.a), lx = m(a.at[0], b.at[0]), ly = m(a.at[1], b.at[1]), on = m(a.on, b.on);
    const x = L.x + c * lx - n * ly, y = L.y + n * lx + c * ly;
    // A steady hand: follow the load with a little lag.
    if (!this.at.set) { this.at.x = x; this.at.y = y; this.at.set = true; }
    const k = 1 - Math.exp(-dt * 3.2); this.at.x += (x - this.at.x) * k; this.at.y += (y - this.at.y) * k;
    const wide = Math.max(1, (16 / 9) / (window.innerWidth / window.innerHeight));
    const g = { x: m(a.room[0], b.room[0]) * (1 - on) + this.at.x * on, y: m(a.room[1], b.room[1]) * (1 - on) + this.at.y * on, z: 0.1 * on,
      dist: Math.exp(m(Math.log(a.dist), Math.log(b.dist))) * wide, yaw: m(a.yaw, b.yaw), tilt: m(a.tilt, b.tilt), blur: m(a.blur, b.blur) };
    v.goal = g; Object.assign(v.pose, g);
    v.insideGoal = m(a.inside, b.inside); v.trailGoal = m(a.trail, b.trail);
    v.fade = Math.min(1, 0.25 + this.t * 1.6, (72 - this.t) * 1.2);
  }
}
