import { DEFAULT_ANTS, DT, World } from './sim/world.ts';
import { AntView } from './view/ants.ts';
import { Film } from './view/film.ts';
import { Overlay } from './view/overlay.ts';
import { Stage } from './view/scene.ts';
import { Sound } from './view/sound.ts';
import { Panel, clock as asClock } from './ui/panel.ts';

export type Speed = number | 'max';
export type Tool = 'look' | 'add' | 'take';

declare global {
  interface Window {
    __ants: { seed: number; time: number; through: number; done: boolean; ants: number };
  }
}

const query = new URLSearchParams(location.search);
const filming = query.get('film') === '1';
const whole = (v: string | null) => (v !== null && /^\d{1,9}$/.test(v.trim()) ? Number(v) : null);

const film = filming ? new Film() : null;
const firstSeed = whole(query.get('seed')) ?? film?.seed ?? 1 + Math.floor(Math.random() * 9999);
const firstCount = Math.max(1, Math.min(400, whole(query.get('ants')) ?? DEFAULT_ANTS));

export class App {
  world = new World(firstSeed, firstCount);
  speed: Speed = query.get('speed') === 'max' ? 'max' : Math.max(0.25, Math.min(60, Number(query.get('speed')) || 1));
  playing = true;
  tool: Tool = 'look';
  selected = -1;
  /** Number of ants asked for. Newcomers walk out of the nest a few at a time. */
  wanted = firstCount;
  /** Simulated seconds per real second, measured. */
  achieved = 1;

  stage: Stage | null = null;
  view = new AntView();
  overlay: Overlay | null = null;
  sound = new Sound();
  panel: Panel | null = null;

  private debt = 0;
  private alpha = 1;
  private load0 = { x: 0, y: 0, a: 0 };
  private load1 = { x: 0, y: 0, a: 0 };
  private last = performance.now();
  private lastPaint = 0;
  /** At full speed, no picture before this moment: see `ration`. */
  private nextPaint = 0;
  private paintStart = 0;
  private shown = 0;
  private clock = 0;
  private meter = { real: 0, sim: 0 };
  private following = false;

  constructor() {
    this.publish();
    this.keep();
    const canvas = document.getElementById('stage') as HTMLCanvasElement;
    try {
      this.stage = new Stage(canvas);
      this.overlay = new Overlay(this.stage.overlay);
      this.stage.scene.add(this.view.group);
      // Ready the arrows and rings now, so their first appearance does not stall a frame.
      this.stage.renderer.compile(this.stage.overlay, this.stage.camera);
    } catch (e) {
      console.error(e);
      document.getElementById('nogl')!.hidden = false;
    }
    if (filming) document.body.classList.add('film');
    else this.panel = new Panel(this);
    this.resize();
    addEventListener('resize', () => this.resize());
    if (this.stage) {
      if (!filming) this.mouse(canvas);
      Object.assign(this.stage.look, film ? film.opening(this.world) : this.stage.overview());
    }
    this.sound.arm(filming);
    const pump = new MessageChannel();
    pump.port1.onmessage = () => {
      if (this.speed !== 'max' || !this.running()) {
        pumping = false;
        return;
      }
      this.ration();
      const end = performance.now() + 12;
      do this.advance(10);
      while (performance.now() < end && this.running());
      this.publish();
      pump.port2.postMessage(0);
    };
    let pumping = false;
    const frame = (now: number) => {
      requestAnimationFrame(frame);
      if (this.speed === 'max' && this.running() && !pumping) {
        pumping = true;
        pump.port2.postMessage(0);
      }
      this.frame(now);
    };
    requestAnimationFrame(frame);
    // A hidden tab gets no animation frames; a run at full speed should finish all the same.
    if (this.speed === 'max') {
      pumping = true;
      pump.port2.postMessage(0);
    }
  }

  /** At full speed the run stops when the job is done, so the final time stays on show. */
  private running() {
    return this.playing && !(this.speed === 'max' && this.world.done);
  }

  restart(seed: number) {
    this.world = new World(seed, this.wanted);
    this.selected = -1;
    this.debt = 0;
    this.shown = 0;
    this.view.reset();
    this.overlay?.resetTrace();
    this.playing = true;
    this.keep();
    this.publish();
    this.panel?.refresh();
  }

  setCount(n: number) {
    this.wanted = n;
    const { world } = this;
    while (world.ants.length > n) {
      const loose = world.ants.filter((a) => a.spot < 0);
      const from = loose.length ? loose : world.ants;
      world.remove(from[Math.floor(Math.random() * from.length)]);
    }
  }

  private keep() {
    const l = this.world.load;
    this.load0 = { x: l.x, y: l.y, a: l.a };
    this.load1 = { ...this.load0 };
    this.view.before(this.world.ants);
    this.view.after(this.world.ants);
  }

  private publish() {
    const { seed, time, through, done, ants } = this.world;
    const out = (window.__ants ??= { seed, time, through, done, ants: 0 });
    out.seed = seed;
    out.time = Math.round(time * 1000) / 1000;
    out.through = through;
    out.done = done;
    out.ants = ants.length;
  }

  /** Run n simulation steps, remembering the last two poses for drawing. */
  private advance(n: number) {
    const { world } = this;
    for (let i = 0; i < n; i++) {
      if (this.speed === 'max' && world.done) break;
      if (world.ants.length < this.wanted && world.steps % 6 === 0) world.addFromNest();
      const l = world.load;
      if (i === n - 1) {
        this.view.before(world.ants);
        this.load0 = { x: l.x, y: l.y, a: l.a };
      }
      const was = world.through;
      world.step();
      if (world.through > was) this.sound.cleared(world.through);
      if (l.knock > 0) this.sound.knock(l.knock);
      if (world.steps % 10 === 0) this.overlay?.addTrace(l.x, l.y);
      if (i === n - 1) {
        this.view.after(world.ants);
        this.load1 = { x: l.x, y: l.y, a: l.a };
      }
    }
  }

  /**
   * At full speed the simulation comes first. What a picture costs shows when the page gets to work again after
   * drawing one; without a fast graphics card that can be seconds. Pictures get about a tenth of the time.
   */
  private ration() {
    if (!this.paintStart) return;
    const cost = performance.now() - this.paintStart;
    this.paintStart = 0;
    this.nextPaint = performance.now() + Math.max(60, Math.min(20000, cost * 10));
  }

  private frame(now: number) {
    const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.clock += dt;
    if (film && this.stage) film.direct(this, dt);

    if (this.speed !== 'max' && this.playing) {
      this.debt += (dt * this.speed) / DT;
      const due = Math.floor(this.debt);
      if (due > 0) {
        const end = performance.now() + 14;
        let left = due;
        while (left > 0) {
          const k = Math.min(left, 8);
          this.advance(k);
          left -= k;
          if (performance.now() > end) break;
        }
        this.debt = left > 0 ? 0 : this.debt - due;
      }
      this.alpha = Math.min(1, this.debt);
    } else if (this.speed === 'max') this.alpha = 1;
    this.publish();

    const started = performance.now();
    if (this.speed === 'max' && !this.world.done && started < this.nextPaint) return;
    const simNow = this.world.time - DT + this.alpha * DT;
    const simDt = Math.max(0, simNow - this.shown);
    this.shown = simNow;
    const paintDt = Math.min(0.1, (now - this.lastPaint) / 1000);
    this.lastPaint = now;

    this.meter.real += paintDt;
    this.meter.sim += simDt;
    if (this.meter.real > 0.5) {
      this.achieved = this.meter.sim / this.meter.real;
      this.meter.real = this.meter.sim = 0;
    }

    const l = this.lerpLoad();
    if (this.selected >= 0 && !this.world.find(this.selected)) this.selected = -1;
    if (this.stage && this.overlay) {
      this.view.update(this.world.ants, this.alpha, simDt, this.clock);
      if (this.following && this.selected >= 0) {
        const b = this.view.drawn(this.selected);
        const k = 1 - Math.exp(-paintDt * 4);
        if (b) {
          this.stage.look.x += (b.x - this.stage.look.x) * k;
          this.stage.look.y += (b.y - this.stage.look.y) * k;
        }
      }
      this.overlay.update(this.world.ants, this.view, this.selected, paintDt, this.clock, this.stage.look.span);
      this.paintStart = started;
      this.stage.render(l, this.overlay.wants, this.clock);
      this.nextPaint = started + 60;
    }
    this.panel?.update(now);
    if (film) this.filmClock();
    this.sound.update(this.world, this.playing ? this.achieved : 0, this.stage ? this.stage.look.span : 16);
  }

  /** The film keeps the run's own clock and speed on show, so a fast stretch is seen to be one. */
  private filmClock() {
    const el = document.getElementById('filmclock')!;
    const rate = typeof this.speed === 'number' ? this.speed : 0;
    const text = `${asClock(this.world.time)}  ×${rate < 1.5 ? '1' : Math.round(rate)}`;
    if (el.textContent !== text) el.textContent = text;
  }

  lerpLoad() {
    const k = this.alpha;
    const a = this.load0;
    const b = this.load1;
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, a: a.a + (b.a - a.a) * k };
  }

  wholeTray() {
    this.following = false;
    if (this.stage) Object.assign(this.stage.look, this.stage.overview());
  }

  private resize() {
    if (!this.stage) return;
    const atHome = !this.touched;
    const el = document.getElementById('stage')!;
    const panel = document.getElementById('panel')!;
    const narrow = innerWidth <= 760;
    this.stage.inset = filming || narrow ? 0 : panel.offsetWidth;
    this.stage.resize(el.clientWidth, el.clientHeight, Math.min(2, devicePixelRatio || 1));
    if (atHome && !film) this.wholeTray();
  }

  private touched = false;

  private mouse(canvas: HTMLCanvasElement) {
    const stage = this.stage!;
    let drag: { x: number; y: number; moved: number } | null = null;
    let lastDrop = 0;
    const paint = (e: PointerEvent) => {
      const p = stage.pick(e.offsetX, e.offsetY);
      if (this.tool === 'add') {
        if (e.timeStamp - lastDrop < 45) return;
        lastDrop = e.timeStamp;
        const x = p.x + (Math.random() - 0.5) * 0.5;
        const y = p.y + (Math.random() - 0.5) * 0.5;
        if (this.world.drop(x, y)) this.wanted = this.world.ants.length;
      } else if (this.tool === 'take') {
        for (const a of this.world.ants.slice()) if (Math.hypot(a.x - p.x, a.y - p.y) < 0.6) this.world.remove(a);
        this.wanted = this.world.ants.length;
      }
      this.panel?.refresh();
    };
    const brush = (e: PointerEvent) => {
      const p = stage.pick(e.offsetX, e.offsetY);
      if (this.tool === 'look') this.overlay!.setBrush(0, 0, 0, 0);
      else this.overlay!.setBrush(p.x, p.y, this.tool === 'add' ? 0.32 : 0.6, this.tool === 'add' ? 0xffffff : 0xff5a3c);
    };
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      drag = { x: e.offsetX, y: e.offsetY, moved: 0 };
      if (this.tool !== 'look') paint(e);
    });
    canvas.addEventListener('pointermove', (e) => {
      brush(e);
      if (!drag) return;
      if (this.tool !== 'look' && e.buttons & 1) {
        paint(e);
        return;
      }
      const a = stage.pick(drag.x, drag.y);
      const b = stage.pick(e.offsetX, e.offsetY);
      drag.moved += Math.hypot(e.offsetX - drag.x, e.offsetY - drag.y);
      if (drag.moved > 4) {
        canvas.classList.add('drag');
        this.touched = true;
        this.following = false;
        stage.look.x = Math.max(-11, Math.min(15, stage.look.x + a.x - b.x));
        stage.look.y = Math.max(-7.5, Math.min(7.5, stage.look.y + a.y - b.y));
      }
      drag.x = e.offsetX;
      drag.y = e.offsetY;
    });
    const up = (e: PointerEvent) => {
      canvas.classList.remove('drag');
      if (drag && drag.moved <= 4 && this.tool === 'look') this.selectAt(stage.pick(e.offsetX, e.offsetY));
      drag = null;
    };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', () => (drag = null));
    canvas.addEventListener('pointerleave', () => this.overlay!.setBrush(0, 0, 0, 0));
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.touched = true;
        const a = stage.pick(e.offsetX, e.offsetY);
        const full = stage.overview().span;
        stage.look.span = Math.max(1.6, Math.min(full, stage.look.span * Math.exp(Math.sign(e.deltaY) * Math.min(80, Math.abs(e.deltaY)) * 0.0022)));
        stage.look.tilt = 0.16 + 0.3 * (1 - stage.look.span / full);
        stage.look.blur = 0.35 * Math.max(0, 1 - stage.look.span / 5);
        if (stage.look.span >= full) {
          this.touched = false;
          this.wholeTray();
          return;
        }
        const l = this.lerpLoad();
        stage.render(l, this.overlay!.wants, this.clock);
        const b = stage.pick(e.offsetX, e.offsetY);
        if (!this.following) {
          stage.look.x += a.x - b.x;
          stage.look.y += a.y - b.y;
        }
      },
      { passive: false },
    );
  }

  private selectAt(p: { x: number; y: number }) {
    let best = -1;
    let bd = 0.5;
    for (const a of this.world.ants) {
      const b = this.view.drawn(a.id) ?? a;
      const d = Math.hypot(b.x - p.x, b.y - p.y);
      if (d < bd) {
        bd = d;
        best = a.id;
      }
    }
    this.selected = best;
    this.following = best >= 0 && this.stage!.look.span < 10;
    this.panel?.refresh();
  }
}

const app = new App();
if (query.has('debug')) (window as unknown as { app: App }).app = app;
