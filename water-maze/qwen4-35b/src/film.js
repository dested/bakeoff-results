// Self-playing film director: camera moves, phase machine, maze rotation.

export const PALETTES = [
  {
    name: 'abyss',
    shallow: [0.10, 0.62, 0.88], deep: [0.015, 0.16, 0.44],
    edge: [0.16, 0.62, 0.98], bgA: [0.035, 0.055, 0.098], bgB: [0.006, 0.010, 0.024],
    path: [0.35, 0.95, 1.0], emit: [0.45, 0.9, 1.0],
  },
  {
    name: 'lagoon',
    shallow: [0.14, 0.80, 0.74], deep: [0.015, 0.20, 0.32],
    edge: [0.22, 0.90, 0.78], bgA: [0.028, 0.062, 0.070], bgB: [0.004, 0.014, 0.018],
    path: [0.55, 1.0, 0.85], emit: [0.5, 1.0, 0.85],
  },
  {
    name: 'cobalt',
    shallow: [0.36, 0.56, 0.98], deep: [0.05, 0.09, 0.40],
    edge: [0.48, 0.58, 1.0], bgA: [0.040, 0.042, 0.100], bgB: [0.008, 0.008, 0.026],
    path: [0.70, 0.85, 1.0], emit: [0.6, 0.8, 1.0],
  },
  {
    name: 'magma',
    shallow: [0.95, 0.52, 0.22], deep: [0.32, 0.05, 0.08],
    edge: [1.0, 0.55, 0.22], bgA: [0.070, 0.030, 0.028], bgB: [0.020, 0.006, 0.008],
    path: [1.0, 0.80, 0.35], emit: [1.0, 0.7, 0.3],
  },
];

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a, b, t) => a + (b - a) * t;

export class Director {
  constructor(fluid, audio) {
    this.fluid = fluid;
    this.audio = audio;
    this.t = 0;
    this.phase = 'intro';
    this.phaseT = 0;
    this.mazeNo = 0;
    this.palette = PALETTES[0];
    this.fade = 1;
    this.cam = { x: fluid.world.DW / 2, y: fluid.world.DH / 2, zoom: 1 };
    this.target = { ...this.cam };
    this.shake = 0;
    this.applyPalette(this.palette);
    this.holdSolve = false;
  }

  applyPalette(p) {
    this.palette = p;
    const f = this.fluid;
    f.palette = p;
  }

  nextMaze() {
    this.mazeNo++;
    const seed = 1000 + this.mazeNo * 137;
    this.fluid.setMaze(seed);
    this.applyPalette(PALETTES[this.mazeNo % PALETTES.length]);
    this.audio.whoosh(1.4);
  }

  update(dt) {
    const f = this.fluid;
    this.t += dt;
    this.phaseT += dt;

    // ---- phase machine -------------------------------------------------
    if (this.phase === 'intro') {
      this.fade = Math.max(0, 1 - this.phaseT / 1.6);
      if (this.phaseT > 1.6) this.setPhase('pour');
    } else if (this.phase === 'pour') {
      this.fade = 0;
      const solved = f.solved;
      if ((solved && this.phaseT > 2.2) || this.phaseT > 26) {
        this.setPhase('celebrate');
        if (solved) this.audio.solve();
        this.shake = solved ? 1 : 0.35;
      }
    } else if (this.phase === 'celebrate') {
      if (this.phaseT > 5.0) this.setPhase('transition');
    } else if (this.phase === 'transition') {
      const d = this.phaseT;
      if (d < 1.1) this.fade = ease(d / 1.1);
      else if (d < 1.35 && !this._swapped) {
        this._swapped = true;
        this.nextMaze();
      } else if (d >= 1.35) {
        this.fade = Math.max(0, 1 - (d - 1.35) / 1.1);
      }
      if (d > 2.6) { this._swapped = false; this.setPhase('pour'); }
    }

    // ---- camera --------------------------------------------------------
    const w = f.world;
    const cx = w.DW / 2, cy = w.DH / 2;
    let tz = 1.0, tx = cx, ty = cy;
    if (this.phase === 'intro' || this.phase === 'pour') {
      const k = Math.min(1, this.phaseT / 9);
      tz = lerp(1.85, 1.03, ease(k));
      tx = lerp(f.emitter.x, cx, ease(k));
      ty = lerp(f.emitter.y - 60, cy, ease(k));
      // gentle breathing drift
      tx += Math.sin(this.t * 0.21) * 26;
      ty += Math.cos(this.t * 0.17) * 18;
    } else if (this.phase === 'celebrate') {
      const k = ease(Math.min(1, this.phaseT / 2.2));
      tz = lerp(1.05, 1.65, k);
      tx = lerp(cx, f.exitX, k);
      ty = lerp(cy, f.collectY + 90, k);
      tx += Math.sin(this.t * 0.5) * 14;
    } else if (this.phase === 'transition') {
      const k = ease(Math.min(1, this.phaseT / 2.4));
      tz = lerp(1.65, 1.0, k);
      tx = lerp(f.exitX, cx, k);
      ty = lerp(f.collectY + 90, cy, k);
    }
    const s = 1 - Math.pow(0.0015, dt);
    this.cam.x = lerp(this.cam.x, tx, s);
    this.cam.y = lerp(this.cam.y, ty, s);
    this.cam.zoom = lerp(this.cam.zoom, tz, s);
    if (this.shake > 0.001) {
      this.shake *= Math.pow(0.02, dt);
      this.cam.x += (Math.random() - 0.5) * this.shake * 26;
      this.cam.y += (Math.random() - 0.5) * this.shake * 26;
    }
    f.setCamera(this.cam.x, this.cam.y, this.cam.zoom);

    // ---- audio ---------------------------------------------------------
    const flow = Math.min(1, f.flowSmooth / (f.cfg.rho0 * 0.30));
    this.audio.setFlow(flow, f.release > 0.02 && f.release < 1);
    this.audio.tickDrip(dt, flow);
  }

  setPhase(p) {
    this.phase = p;
    this.phaseT = 0;
  }
}