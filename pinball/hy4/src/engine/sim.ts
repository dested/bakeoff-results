import { RNG, seedFrom } from './rng';
import type {
  Ball, BumperCfg, Controller, FlipperState, SimEvent, TableCfg, WellCfg, ZoneCfg,
} from './types';

export const DT = 1 / 360;
export const BALL_LIFETIME = 100;

interface Seg {
  ax: number; ay: number; bx: number; by: number;
  dx: number; dy: number; len2: number;
  nx: number; ny: number;
  radius: number; e: number; friction: number;
  boost: number; score: number;
  kind: string; color?: string; glow: boolean; id: string;
  flash: number;
}

interface Bumper extends BumperCfg { flash: number; }
interface Well extends WellCfg { flash: number; }
interface Zone extends ZoneCfg { lastHit: number; spin: number; }

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const DEG = Math.PI / 180;

export class Sim {
  cfg: TableCfg;
  rng: RNG;
  seed: number;
  time = 0;
  score = 0;
  drained = 0;
  escaped = 0;
  served = 0;
  totalBalls: number;
  controller: Controller;
  balls: Ball[] = [];
  flippers: FlipperState[] = [];
  segs: Seg[] = [];
  bumpers: Bumper[] = [];
  wells: Well[] = [];
  zones: Zone[] = [];
  events: SimEvent[] = [];
  quiet = false;
  multiplier = 1;
  combo = 0;
  lastScoreTime = -100;
  hits = 0;
  bestCombo = 0;
  serveAt = 0;
  autoLaunch = true;
  aiUntil: [number, number] = [0, 0];
  phase: [number, number];
  input = { left: false, right: false, launch: false };
  over = false;
  private ballId = 0;

  constructor(cfg: TableCfg, seed: number | string = 1, balls?: number, controller: Controller = 'flap') {
    this.cfg = cfg;
    this.seed = seedFrom(seed);
    this.rng = new RNG(this.seed);
    this.totalBalls = clamp(Math.floor(balls ?? cfg.balls ?? 3), 1, 20);
    this.controller = controller;
    this.phase = [this.rng.next(), this.rng.next()];
    this.build();
    this.serveAt = 0.35;
  }

  private build() {
    const c = this.cfg;
    for (let wi = 0; wi < c.walls.length; wi++) {
      const w = c.walls[wi];
      const e = w.restitution ?? 0.42;
      const friction = w.friction ?? 0.06;
      const radius = w.radius ?? 5;
      for (let i = 0; i < w.points.length - 1; i++) {
        const [ax, ay] = w.points[i];
        const [bx, by] = w.points[i + 1];
        const dx = bx - ax, dy = by - ay;
        const len2 = dx * dx + dy * dy;
        if (len2 < 1e-9) continue;
        const len = Math.sqrt(len2);
        this.segs.push({
          ax, ay, bx, by, dx, dy, len2,
          nx: -dy / len, ny: dx / len,
          radius, e, friction,
          boost: w.boost ?? 0,
          score: w.score ?? 0,
          kind: w.kind ?? 'wall',
          color: w.color,
          glow: w.glow ?? false,
          id: w.id ?? `w${wi}`,
          flash: 0,
        });
      }
    }
    for (const b of c.bumpers) this.bumpers.push({ ...b, flash: 0 });
    for (const w of c.wells ?? []) this.wells.push({ ...w, flash: 0 });
    for (const z of c.zones) this.zones.push({ ...z, lastHit: -100, spin: 0 });
    for (const f of c.flippers) {
      const angle = (f.side === 'left' ? f.restAngle : f.restAngle) * DEG;
      this.flippers.push({
        cfg: f, angle, omega: 0, active: false,
        ax: f.x, ay: f.y,
        bx: f.x + Math.cos(angle) * f.length,
        by: f.y + Math.sin(angle) * f.length,
      });
    }
  }

  emit(kind: string, x: number, y: number, value?: number, strength?: number, color?: string, label?: string) {
    if (this.quiet) return;
    this.events.push({ kind, x, y, value, strength, color, label });
    if (this.events.length > 512) this.events.splice(0, this.events.length - 512);
  }

  takeEvents(): SimEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  private addScore(base: number, x: number, y: number, kind: string, color?: string, label?: string) {
    if (this.time - this.lastScoreTime < 2.2) this.combo++;
    else this.combo = 1;
    this.lastScoreTime = this.time;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.multiplier = clamp(1 + Math.floor(this.combo / 5), 1, 9);
    const pts = Math.round(base * this.multiplier);
    this.score += pts;
    this.hits++;
    this.emit('score', x, y, pts, undefined, color, label);
    this.emit(kind, x, y, pts, undefined, color, label);
    return pts;
  }

  private launch() {
    const c = this.cfg;
    const power = this.rng.range(c.launch.minPower, c.launch.maxPower);
    const a = (c.launch.angle + this.rng.range(-2.2, 2.2)) * DEG;
    const b: Ball = {
      x: c.launch.x, y: c.launch.y,
      vx: Math.cos(a) * power, vy: Math.sin(a) * power,
      r: c.ballRadius, id: ++this.ballId, trail: [], alive: true, stall: 0, born: this.time,
    };
    this.balls.push(b);
    this.served++;
    this.emit('launch', b.x, b.y, power);
  }

  private control() {
    const c = this.controller;
    if (c === 'human') {
      this.flippers[0].active = this.input.left;
      if (this.flippers[1]) this.flippers[1].active = this.input.right;
      return;
    }
    if (c === 'flap') {
      const T = 0.46;
      const a = (this.time / T + this.phase[0]) % 1;
      const b = (this.time / T + 0.5 + this.phase[1] * 0.12) % 1;
      this.flippers[0].active = a < 0.46;
      if (this.flippers[1]) this.flippers[1].active = b < 0.46;
      return;
    }
    for (let i = 0; i < this.flippers.length; i++) {
      const f = this.flippers[i];
      let want = false;
      const reach = f.cfg.length + 70;
      for (const ball of this.balls) {
        if (ball.vy <= 20) continue;
        const dy = f.ay - ball.y;
        if (dy < -20 || dy > 520) continue;
        const t = dy / ball.vy;
        const px = ball.x + ball.vx * t;
        const inZone = (i === 0 ? px < this.cfg.width * 0.56 : px > this.cfg.width * 0.44)
          && Math.abs(px - f.ax) < reach;
        if (inZone && t >= -0.02 && t < 0.19) want = true;
        if (Math.hypot(ball.x - f.ax, ball.y - f.ay) < reach && ball.y > f.ay - 150) want = true;
      }
      if (want) this.aiUntil[i] = this.time + 0.19;
      f.active = this.time < this.aiUntil[i];
    }
  }

  step(dt: number = DT) {
    if (this.over) return;
    this.time += dt;
    const c = this.cfg;

    for (const s of this.segs) if (s.flash > 0) s.flash = Math.max(0, s.flash - dt * 4);
    for (const b of this.bumpers) if (b.flash > 0) b.flash = Math.max(0, b.flash - dt * 3.4);
    for (const w of this.wells) if (w.flash > 0) w.flash = Math.max(0, w.flash - dt * 2);
    for (const z of this.zones) z.spin = Math.max(0, z.spin - dt * 3);

    this.control();

    for (const f of this.flippers) {
      const target = (f.active ? f.cfg.activeAngle : f.cfg.restAngle) * DEG;
      const prev = f.angle;
      const maxStep = f.cfg.speed * DEG * dt;
      f.angle += clamp(target - f.angle, -maxStep, maxStep);
      f.omega = (f.angle - prev) / dt;
      f.ax = f.cfg.x; f.ay = f.cfg.y;
      f.bx = f.cfg.x + Math.cos(f.angle) * f.cfg.length;
      f.by = f.cfg.y + Math.sin(f.angle) * f.cfg.length;
    }

    if (this.served < this.totalBalls && this.time >= this.serveAt) {
      this.launch();
      this.serveAt = Infinity;
    }

    for (const ball of this.balls) {
      ball.vy += c.gravity * dt;
      const damp = 1 - c.drag * dt;
      ball.vx *= damp; ball.vy *= damp;

      for (const w of this.wells) {
        const dx = w.x - ball.x, dy = w.y - ball.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < w.radius * w.radius && d2 > 1) {
          const d = Math.sqrt(d2);
          const f = w.strength * (1 - d / w.radius) / d;
          ball.vx += dx * f * dt;
          ball.vy += dy * f * dt;
        }
      }

      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      this.collide(ball);

      const sp = Math.hypot(ball.vx, ball.vy);
      if (sp > c.maxSpeed) {
        const k = c.maxSpeed / sp;
        ball.vx *= k; ball.vy *= k;
      }
      if (sp < 32) ball.stall += dt; else ball.stall = 0;
      if (ball.stall > 0.9) {
        ball.stall = 0;
        const a = (-Math.PI / 2) + this.rng.range(-0.7, 0.7);
        const p = this.rng.range(420, 700);
        ball.vx = Math.cos(a) * p;
        ball.vy = Math.sin(a) * p;
        this.emit('nudge', ball.x, ball.y, p);
      }
      ball.trail.push(ball.x, ball.y, this.time);
      if (ball.trail.length > 3 * 26) ball.trail.splice(0, 3);
    }

    this.ballCollisions();

    for (let i = this.balls.length - 1; i >= 0; i--) {
      const b = this.balls[i];
      if (b.y > (c.drainY ?? c.height) + b.r * 2 || this.time - b.born > BALL_LIFETIME) {
        const timedOut = this.time - b.born > BALL_LIFETIME;
        this.balls.splice(i, 1);
        this.drained++;
        this.combo = 0;
        this.multiplier = 1;
        this.emit(timedOut ? 'timeout' : 'drain', b.x, Math.min(b.y, c.height));
        if (this.served < this.totalBalls) this.serveAt = this.time + 0.75;
      } else if (b.x < -b.r || b.x > c.width + b.r || b.y < -b.r) {
        this.escaped++;
        this.emit('escape', b.x, b.y);
        this.balls.splice(i, 1);
        if (this.served < this.totalBalls) this.serveAt = this.time + 0.75;
      }
    }

    if (this.served >= this.totalBalls && this.balls.length === 0 && this.time > 1) {
      this.over = true;
      this.emit('gameover', c.width / 2, c.height / 2, this.score);
    }
  }

  private collide(ball: Ball) {
    const c = this.cfg;
    const r = ball.r;
    const eHull = 0.42;
    if (ball.x < r) { ball.x = r; if (ball.vx < 0) { ball.vx = -ball.vx * eHull; this.emit('wall', ball.x, ball.y, 0, -ball.vx); } }
    if (ball.x > c.width - r) { ball.x = c.width - r; if (ball.vx > 0) { ball.vx = -ball.vx * eHull; this.emit('wall', ball.x, ball.y, 0, ball.vx); } }
    if (ball.y < r) { ball.y = r; if (ball.vy < 0) ball.vy = -ball.vy * eHull; }

    for (const s of this.segs) {
      const R = r + s.radius;
      let t = ((ball.x - s.ax) * s.dx + (ball.y - s.ay) * s.dy) / s.len2;
      t = clamp(t, 0, 1);
      const cx = s.ax + s.dx * t, cy = s.ay + s.dy * t;
      let nx = ball.x - cx, ny = ball.y - cy;
      const d2 = nx * nx + ny * ny;
      if (d2 >= R * R) continue;
      let d = Math.sqrt(d2);
      if (d < 1e-7) { nx = s.nx; ny = s.ny; d = 1e-7; }
      else { nx /= d; ny /= d; }
      if (s.kind === 'oneway' && ball.vx * s.nx + ball.vy * s.ny >= 0) continue;
      ball.x += nx * (R - d);
      ball.y += ny * (R - d);
      const vn = ball.vx * nx + ball.vy * ny;
      if (vn < 0) {
        const e = s.e;
        ball.vx -= (1 + e) * vn * nx;
        ball.vy -= (1 + e) * vn * ny;
        const tx = -ny, ty = nx;
        const vt = ball.vx * tx + ball.vy * ty;
        ball.vx -= vt * s.friction * tx;
        ball.vy -= vt * s.friction * ty;
        if (s.boost) { ball.vx += nx * s.boost; ball.vy += ny * s.boost; }
        s.flash = 1;
        const strength = Math.min(1, Math.abs(vn) / 900);
        if (s.score) this.addScore(s.score, ball.x, ball.y, s.kind, s.color, s.id);
        this.emit('hit', ball.x, ball.y, s.score, strength, s.color, s.id);
      }
    }

    for (const b of this.bumpers) {
      const R = r + b.r;
      let nx = ball.x - b.x, ny = ball.y - b.y;
      const d2 = nx * nx + ny * ny;
      if (d2 >= R * R) continue;
      let d = Math.sqrt(d2);
      if (d < 1e-7) { nx = 0; ny = -1; d = 1e-7; }
      else { nx /= d; ny /= d; }
      ball.x += nx * (R - d);
      ball.y += ny * (R - d);
      const vn = ball.vx * nx + ball.vy * ny;
      if (vn < 0) {
        const e = b.restitution ?? 0.86;
        ball.vx -= (1 + e) * vn * nx;
        ball.vy -= (1 + e) * vn * ny;
        if (b.boost) { ball.vx += nx * b.boost; ball.vy += ny * b.boost; }
        b.flash = 1;
        if (b.score) this.addScore(b.score, ball.x, ball.y, 'bumper', b.color, b.label ?? b.id);
        this.emit('hit', ball.x, ball.y, b.score, Math.min(1, Math.abs(vn) / 900), b.color, b.label ?? b.id);
      }
    }

    for (const w of this.wells) {
      if (!w.core) continue;
      const R = r + w.core;
      let nx = ball.x - w.x, ny = ball.y - w.y;
      const d2 = nx * nx + ny * ny;
      if (d2 >= R * R) continue;
      const d = Math.sqrt(d2) || 1e-7;
      nx /= d; ny /= d;
      ball.x += nx * (R - d);
      ball.y += ny * (R - d);
      const vn = ball.vx * nx + ball.vy * ny;
      if (vn < 0) {
        ball.vx -= 1.8 * vn * nx;
        ball.vy -= 1.8 * vn * ny;
        w.flash = 1;
        if (w.score) this.addScore(w.score, ball.x, ball.y, 'well', w.color);
      }
    }

    for (const f of this.flippers) {
      const R = r + (f.cfg.radius ?? 8);
      const dx = f.bx - f.ax, dy = f.by - f.ay;
      const len2 = dx * dx + dy * dy;
      let t = ((ball.x - f.ax) * dx + (ball.y - f.ay) * dy) / len2;
      t = clamp(t, 0, 1);
      const cx = f.ax + dx * t, cy = f.ay + dy * t;
      let nx = ball.x - cx, ny = ball.y - cy;
      const d2 = nx * nx + ny * ny;
      if (d2 >= R * R) continue;
      let d = Math.sqrt(d2);
      if (d < 1e-7) {
        nx = -Math.sin(f.angle); ny = Math.cos(f.angle);
        if ((ball.x - f.ax) * nx + (ball.y - f.ay) * ny < 0) { nx = -nx; ny = -ny; }
        d = 1e-7;
      } else { nx /= d; ny /= d; }
      ball.x += nx * (R - d);
      ball.y += ny * (R - d);
      const rx = cx - f.ax, ry = cy - f.ay;
      const svx = -f.omega * ry, svy = f.omega * rx;
      let rvx = ball.vx - svx, rvy = ball.vy - svy;
      const vn = rvx * nx + rvy * ny;
      if (vn < 0) {
        const e = 0.52;
        rvx -= (1 + e) * vn * nx;
        rvy -= (1 + e) * vn * ny;
        ball.vx = rvx + svx;
        ball.vy = rvy + svy;
        this.emit('flipper', ball.x, ball.y, 0, Math.min(1, Math.abs(vn) / 900), f.cfg.color);
      }
    }

    for (const z of this.zones) {
      const dx = ball.x - z.x, dy = ball.y - z.y;
      if (dx * dx + dy * dy > z.r * z.r) continue;
      if (this.time - z.lastHit < (z.cooldown ?? 0.35)) continue;
      z.lastHit = this.time;
      if (z.kind === 'teleport' && z.to) {
        ball.x = z.to[0]; ball.y = z.to[1];
        ball.vx *= 0.6; ball.vy = -Math.abs(ball.vy) * 0.5 - 120;
        this.emit('teleport', z.x, z.y, z.score, 1, z.color);
      } else if (z.kind === 'kicker') {
        const speed = Math.hypot(ball.vx, ball.vy) || 1;
        const pz = z.power ?? 1050;
        ball.vx = (ball.vx / speed) * pz * 0.3;
        ball.vy = -Math.abs(ball.vy / speed) * pz - 300;
        this.emit('kicker', z.x, z.y, z.score, 1, z.color);
      }
      z.spin = 1;
      this.addScore(z.score, z.x, z.y, z.kind, z.color, z.label ?? z.id);
      this.emit('zone', z.x, z.y, z.score, 1, z.color, z.label ?? z.id);
    }
  }

  private ballCollisions() {
    const bs = this.balls;
    for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
      const a = bs[i], b = bs[j];
      let nx = b.x - a.x, ny = b.y - a.y;
      const R = a.r + b.r;
      const d2 = nx * nx + ny * ny;
      if (d2 >= R * R || d2 < 1e-12) continue;
      const d = Math.sqrt(d2);
      nx /= d; ny /= d;
      const push = (R - d) * 0.5;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rv < 0) {
        const imp = -0.96 * rv * 0.5;
        a.vx -= imp * nx; a.vy -= imp * ny;
        b.vx += imp * nx; b.vy += imp * ny;
        this.emit('clack', (a.x + b.x) / 2, (a.y + b.y) / 2);
      }
    }
  }

  get seconds(): number { return Math.round(this.time * 1000) / 1000; }

  stats() {
    return {
      score: this.score,
      drained: this.drained,
      escaped: this.escaped,
      seconds: Math.round(this.time * 1000) / 1000,
    };
  }
}

export function playGame(cfg: TableCfg, seed: number | string, balls: number, controller: Controller = 'flap', maxSeconds = 240): ReturnType<Sim['stats']> {
  const sim = new Sim(cfg, seed, balls, controller);
  sim.quiet = true;
  const maxSteps = Math.ceil(maxSeconds / DT);
  let steps = 0;
  while (!sim.over && steps < maxSteps) { sim.step(DT); steps++; }
  return sim.stats();
}
