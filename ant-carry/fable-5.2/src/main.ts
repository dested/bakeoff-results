import './style.css';
import { Film } from './film.ts';
import { slitsCleared } from './sim/referee.ts';
import { DT, World } from './sim/world.ts';
import { Sound } from './sound.ts';
import { Ui } from './ui.ts';
import { View, type Shot } from './view/view.ts';

const q = new URLSearchParams(location.search);
const filming = q.get('film') === '1';
const num = (k: string, d: number): number => { const v = Number(q.get(k)); return q.has(k) && Number.isFinite(v) ? v : d; };

/** What a run looks like from outside. Tests read this. */
interface Report { seed: number; time: number; through: 0 | 1 | 2; done: boolean; clearedAt: [number | null, number | null]; ants: number; speed: number | 'max' }
declare global { interface Window { __ants: Report } }

export class App {
  world!: World;
  speed: number | 'max' = 1;
  paused = false;
  count = Math.max(0, Math.min(500, Math.round(num('ants', 180))));
  shot: Shot = 'room';
  readonly view = new View(document.getElementById('view') as HTMLCanvasElement);
  readonly sound = new Sound();
  readonly film = filming ? new Film(this) : null;
  readonly ui: Ui;
  report!: Report;
  private debt = 0;
  private last = performance.now();
  private drawCost = 16; private lastDraw = 0;
  private chunk = new MessageChannel();

  constructor() {
    const s = q.get('speed');
    this.start(Math.round(this.film ? num('seed', Film.SEED) : num('seed', 1 + Math.floor(Math.random() * 9999))));
    this.speed = s === 'max' ? 'max' : Math.max(0.1, Math.min(200, num('speed', 1)));
    // Open on a colony already at work: the first seconds of this same run, done at once.
    if (this.film) this.runTo(this.film.opening); else if (this.speed !== 'max') this.runTo(10);
    if (q.get('inside') === '1') { this.view.insideGoal = 1; }
    this.chunk.port1.onmessage = () => this.runFlat();
    window.addEventListener('resize', () => { this.view.resize(); this.aim(true); });
    this.sound.start();
    for (const e of ['pointerdown', 'keydown']) window.addEventListener(e, () => this.sound.start());
    this.ui = new Ui(this);
    this.ui.refresh(); this.aim(true);
    requestAnimationFrame((t) => this.frame(t));
    if (this.speed === 'max') this.chunk.port2.postMessage(0);
  }

  start(seed: number): void {
    this.world = new World(seed, this.count);
    this.report = window.__ants = { seed, time: 0, through: 0, done: false, clearedAt: [null, null], ants: this.count, speed: this.speed };
    this.view.reset(); this.view.selected = -1; this.debt = 0;
  }

  /** Step ahead to a given simulated second without drawing. */
  runTo(t: number): void { while (this.world.time < t) this.step(); this.world.events.length = 0; }

  setSpeed(s: number | 'max'): void {
    const was = this.speed; this.speed = s; this.paused = false; this.debt = 0;
    if (s === 'max' && was !== 'max') this.chunk.port2.postMessage(0);
  }

  /** One step of the world, then the scorekeeper looks at it. */
  private step(): void {
    const w = this.world, r = this.report;
    w.step();
    r.time = w.time;
    if (r.done) return;                       // the score is final once both are cleared
    const n = slitsCleared(w.load);
    if (n !== r.through) {
      if (n > r.through) {
        if (n >= 1 && r.clearedAt[0] === null) r.clearedAt[0] = w.time;
        if (n === 2 && r.clearedAt[1] === null) r.clearedAt[1] = w.time;
        this.sound.cleared(n);
      }
      r.through = n;
      if (n === 2 && !r.done) {
        r.done = true;
        // The race is over: drop to watching speed so the ending can be seen.
        if (this.speed === 'max') this.speed = 1;
      }
    }
  }

  /** As fast as possible: step in chunks, and spend only a small share of time drawing. */
  private runFlat(): void {
    if (this.speed !== 'max') return;
    if (!this.paused) {
      const until = performance.now() + 24;
      while (performance.now() < until && this.speed === 'max') {
        for (let i = 0; i < 30 && this.speed === 'max'; i++) this.step();
        if (this.world.events.length > 60) this.world.events.length = 0;
      }
    }
    this.chunk.port2.postMessage(0);
  }

  private frame(t: number): void {
    requestAnimationFrame((u) => this.frame(u));
    const now = performance.now();
    if (this.speed === 'max' && now - this.lastDraw < this.drawCost * 5) return;
    const dt = Math.min(0.3, Math.max(0.0005, (t - this.last) / 1000)); this.last = t; this.lastDraw = now;
    let speed: number = this.speed === 'max' ? 0 : this.paused ? 0 : this.speed;
    if (this.film) speed = this.film.update(dt);
    const t0 = this.world.time;
    if (speed > 0) {
      this.debt += dt * speed;
      // Never let a slow machine spiral: spend at most 50 ms a frame on steps.
      const stop = performance.now() + 50;
      while (this.debt >= DT) {
        this.debt -= DT;
        if (this.debt < DT) this.view.before(this.world);
        this.step();
        if (performance.now() > stop) { this.debt = Math.min(this.debt, DT); break; }
      }
    }
    if (this.film) this.film.camera(dt); else this.aim(false);
    const v = this.view;
    v.draw(this.world, Math.min(1, this.debt / DT), dt, this.speed === 'max' ? 0.2 : Math.max(this.world.time - t0, speed * dt));
    this.sound.update(this.world, this.speed === 'max' ? 100 : speed, Math.max(0, Math.min(1, (32 - v.pose.dist) / 24)));
    this.ui.update();
    this.report.ants = this.world.ants.length; this.report.speed = this.speed;
    this.drawCost = this.drawCost * 0.8 + (performance.now() - now) * 0.2;
  }

  /** Keep the camera where the chosen shot wants it. */
  aim(jump: boolean): void {
    const v = this.view, L = this.world.load;
    if (this.film) { if (jump) this.film.camera(0); return; }
    if (this.shot === 'room') v.goal = v.roomPose();
    else if (this.shot === 'follow') { v.goal.x = L.x; v.goal.y = L.y - 0.6; v.goal.z = 0; v.goal.blur = 0; }
    else if (this.shot === 'close') {
      const a = this.world.ants.find(k => k.id === v.selected && k.indoors === 0);
      if (a) { v.goal.x = a.x; v.goal.y = a.y; } else { const c = Math.cos(L.a), s = Math.sin(L.a); v.goal.x = L.x + c * 2.6; v.goal.y = L.y + s * 2.6; }
      v.goal.z = 0.1;
    }
    if (jump) Object.assign(v.pose, v.goal);
  }

  setShot(s: Shot): void {
    const v = this.view; this.shot = s; v.ease = 3;
    if (s === 'follow') Object.assign(v.goal, { dist: 21, tilt: 0.55, yaw: 0, blur: 0 });
    if (s === 'close') Object.assign(v.goal, { dist: 7.5, tilt: 0.95, yaw: 0.5, blur: 22 });
  }

  /** Grow or shrink the colony. New ants come out of the nest; searchers leave first. */
  setCount(n: number): void {
    const w = this.world; this.count = n;
    while (w.ants.length < n) w.addFromNest();
    if (w.ants.length > n) w.dismiss(w.ants.length - n);
  }
}

try { new App(); } catch (e) {
  document.getElementById('sorry')!.hidden = document.createElement('canvas').getContext('webgl2') !== null;
  throw e;
}
