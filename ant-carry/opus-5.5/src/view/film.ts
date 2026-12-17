/**
 * The film: /?film=1. The ordinary simulation on a fixed seed, with a camera and a clock rate that follow
 * a one-minute cue sheet. It chooses where to look and how fast to run. It cannot touch the ants or the load.
 */
import type { App } from '../main.ts';
import { ROOM, WALL_X } from '../sim/arena.ts';
import type { World } from '../sim/world.ts';

interface Look {
  x: number;
  y: number;
  span: number;
  tilt: number;
  yaw: number;
  blur: number;
  focus: number;
}

interface Pose {
  x: number;
  y: number;
  a: number;
}

interface Shot {
  /** Second of the film at which the camera starts for this view. */
  at: number;
  /** Seconds it takes to get there. 0 is a cut. */
  ease: number;
  wants?: boolean;
  /** Camera for a load pose; `t` counts from the start of the shot. */
  look(load: Pose, t: number): Partial<Look>;
}

/** [second of the film, simulated second]. The clock runs smoothly through these points. */
const CLOCK: [number, number][] = [
  [0, 0],
  [5.5, 5.5],
  [8, 9],
  [15.5, 32],
  [20, 54],
  [25.5, 82],
  [31, 111],
  [35.5, 126],
  [39.5, 142],
  [46, 160],
  [53, 177.6],
  [60, 190],
];

const MID = (ROOM.x0 + ROOM.x1) / 2;
/** A point on the load: u along the stem, v across it. */
const on = (l: Pose, u: number, v: number) => ({
  x: l.x + Math.cos(l.a) * u - Math.sin(l.a) * v,
  y: l.y + Math.sin(l.a) * u + Math.cos(l.a) * v,
});

const SHOTS: Shot[] = [
  // Among the ants at the side of the stem, at their own pace.
  { at: 0, ease: 0, look: (l, t) => ({ ...on(l, 3.4 - t * 0.42, -0.5), span: 2.15 + t * 0.07, tilt: 0.95 - t * 0.02, yaw: -0.5 + t * 0.07, blur: 0.9 }) },
  // Up, until the whole tray is in view.
  { at: 5.2, ease: 3.2, look: () => ({}) },
  // Into the dead end, with every ant's wish drawn on it.
  { at: 8.6, ease: 2.8, wants: true, look: (l) => ({ x: 1.5 + l.x * 0.2, y: l.y * 0.6, span: 9.2, tilt: 0.3, yaw: 0.06 }) },
  { at: 16, ease: 3, look: () => ({}) },
  // Crossbar first into the corridor.
  { at: 29.5, ease: 3, look: (l) => ({ x: 0.6 + l.x * 0.45, y: l.y * 0.5, span: 10.5, tilt: 0.34, yaw: -0.08 }) },
  // The turn in the corridor, from close by.
  { at: 36.5, ease: 3, look: (l, t) => ({ x: WALL_X[0] + 2.5 + (l.x - 2.5) * 0.4, y: l.y * 0.75, span: 7.6, tilt: 0.5, yaw: 0.1 + t * 0.015 }) },
  // The last corner.
  { at: 45, ease: 3.2, look: (l, t) => ({ x: WALL_X[1] - 0.2 + (l.x - 4) * 0.35, y: l.y * 0.4, span: 5.6 + t * 0.05, tilt: 0.62, yaw: 0.22 - t * 0.02, blur: 0.28 }) },
  { at: 53.6, ease: 3.8, look: () => ({}) },
];

const smooth = (u: number) => u * u * u * (u * (u * 6 - 15) + 10);

/** Monotone cubic through the cue points (Fritsch and Carlson), so the clock never runs backwards. */
const slope: number[] = CLOCK.map(() => 0);
{
  const n = CLOCK.length;
  const d = CLOCK.slice(1).map((p, i) => (p[1] - CLOCK[i][1]) / (p[0] - CLOCK[i][0]));
  slope[0] = d[0];
  slope[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) slope[i] = (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
}
function clockAt(t: number): number {
  const n = CLOCK.length;
  if (t >= CLOCK[n - 1][0]) return CLOCK[n - 1][1] + (t - CLOCK[n - 1][0]) * slope[n - 1];
  let i = 0;
  while (t > CLOCK[i + 1][0]) i++;
  const h = CLOCK[i + 1][0] - CLOCK[i][0];
  const u = (t - CLOCK[i][0]) / h;
  const u2 = u * u;
  const u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * CLOCK[i][1] + (u3 - 2 * u2 + u) * h * slope[i] + (3 * u2 - 2 * u3) * CLOCK[i + 1][1] + (u3 - u2) * h * slope[i + 1];
}

export class Film {
  seed = 98;
  private t = 0;
  private frames = 0;
  private from: Look | null = null;
  private shot = -1;
  private calm: Pose | null = null;

  private goal(i: number, load: Pose, t: number): Look {
    const whole = { x: MID, y: 0, span: 15.75, tilt: 0.16, yaw: 0, blur: 0, focus: 0.1 };
    return { ...whole, ...SHOTS[i].look(load, t) };
  }

  opening(w: World): Partial<Look> {
    return this.goal(0, w.load, 0);
  }

  direct(app: App, dt: number) {
    const stage = app.stage!;
    // Let the first pictures through (shaders, fonts) before the clock starts.
    if (this.frames++ < 3) {
      app.speed = 1;
      return;
    }
    this.t += dt;
    const { t } = this;

    // Run at the rate the cue sheet asks for, and make up gently for dropped frames.
    const rate = (clockAt(t + 0.05) - clockAt(t - 0.05 > 0 ? t - 0.05 : 0)) / (t > 0.05 ? 0.1 : 0.05 + t);
    const late = clockAt(t) - app.world.time;
    app.speed = Math.max(0.2, Math.min(40, rate + late * 1.5));
    // Should this browser's arithmetic send the run another way than the cues expect, hurry it along.
    if (t > 55 && !app.world.done) app.speed = 24;

    // The camera follows a calmed version of the load, so fast stretches do not shake.
    const l = app.lerpLoad();
    if (!this.calm) this.calm = { ...l };
    const k = this.shot === 0 ? 1 : 1 - Math.exp(-dt / 0.7);
    this.calm.x += (l.x - this.calm.x) * k;
    this.calm.y += (l.y - this.calm.y) * k;
    this.calm.a += (l.a - this.calm.a) * k;

    let i = SHOTS.length - 1;
    while (i > 0 && SHOTS[i].at > t) i--;
    if (i !== this.shot) {
      this.shot = i;
      this.from = { ...stage.look };
    }
    const s = SHOTS[i];
    const to = this.goal(i, this.calm, t - s.at);
    const from = this.from!;
    const r = s.ease > 0 ? 1 - smooth(Math.min(1, (t - s.at) / s.ease)) : 0;
    const look = stage.look;
    look.x = to.x + (from.x - to.x) * r;
    look.y = to.y + (from.y - to.y) * r;
    look.span = to.span * Math.pow(from.span / to.span, r);
    look.tilt = to.tilt + (from.tilt - to.tilt) * r;
    look.yaw = to.yaw + (from.yaw - to.yaw) * r;
    look.blur = to.blur + (from.blur - to.blur) * r;
    look.focus = to.focus;
    app.overlay!.showWants = !!s.wants && t > s.at + 0.8;
  }
}
