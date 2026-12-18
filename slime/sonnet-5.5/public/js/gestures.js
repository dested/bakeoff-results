// One path for every way of touching the dish: mouse, fingers, and the film's player
// all go through begin / move / end here.
import { MAX_BRUSH, MAX_FLASH } from './sim.js';

export const TOOLS = ['feed', 'cut', 'seed', 'stir', 'membrane'];
const RADIUS = [0.033, 0.03, 0.075, 0.1, 0.014];   // fraction of the short side

export class Gestures {
  constructor(sim, sound) {
    this.sim = sim;
    this.sound = sound;
    this.active = new Map();
    this.marks = [];
    this.nextSeed = 2;
    this.energy = 0;
  }

  // x, y are 0..1 with y pointing down (screen space)
  begin(id, tool, x, y) {
    if (this.active.delete(id)) this.sound.end(id);
    if (this.active.size >= MAX_BRUSH) return;
    let species = 0;
    if (tool === 2) { species = this.nextSeed; this.nextSeed = (this.nextSeed + 1) % 4; }
    const g = { tool, x, y, px: x, py: y, species, spin: 1, age: 0, vx: 0, vy: 0 };
    this.active.set(id, g);
    this.sound.begin(id, tool, x, species);
    if (tool === 2) this.mark(g, 2, 1.1);
    this.energy = Math.min(1.5, this.energy + 0.4);
  }

  move(id, x, y) {
    const g = this.active.get(id);
    if (!g) return;
    // spin direction follows the way the finger is curving
    const vx = x - g.x, vy = y - g.y;
    const cross = g.vx * vy - g.vy * vx;
    if (Math.abs(cross) > 1e-6) g.spin += ((cross > 0 ? 1 : -1) - g.spin) * 0.15;
    if (vx || vy) { g.vx = vx; g.vy = vy; }
    g.x = x; g.y = y;
  }

  end(id) {
    const g = this.active.get(id);
    if (!g) return;
    if (!g.stepped) { g.lifted = true; return; }   // a quick tap: let one simulation step see it
    this.active.delete(id);
    this.sound.end(id);
  }

  mark(g, tool, life) {
    const s = this.sim;
    const R = RADIUS[g.tool] * Math.min(s.tw, s.th);
    this.marks.push({ a: [g.px * s.tw, (1 - g.py) * s.th], b: [g.x * s.tw, (1 - g.y) * s.th], tool, species: g.species, R, t: 0, life });
    if (this.marks.length > MAX_FLASH - MAX_BRUSH) this.marks.shift();
  }

  // once per displayed frame: fill the uniform buffers
  frame(dt) {
    const s = this.sim;
    let n = 0;
    const short = Math.min(s.tw, s.th);
    for (const [id, g] of this.active) {
      const R = RADIUS[g.tool] * short;
      const speed = Math.hypot(g.x - g.px, g.y - g.py) / Math.max(dt, 1e-3);
      s.segBuf.set([g.px * s.tw, (1 - g.py) * s.th, g.x * s.tw, (1 - g.y) * s.th], n * 4);
      let strength = 1;
      // the first frame is the burst, so even a quick tap plants a visible colony
      if (g.tool === 2) strength = !g.stepped ? 0.09 : g.age < 0.12 ? 0.02 : 0.0022;
      if (g.tool === 3) strength = -(g.spin >= 0 ? 1 : -1) * (1 + Math.min(1, speed));
      s.brushBuf.set([g.tool, R, g.species, strength], n * 4);
      n++;
      this.sound.move(id, g.x, g.y, speed);
      if (g.tool === 1 && speed > 0.01) this.mark(g, 1, 1.3);
      g.age += dt;
      this.energy = Math.min(1.5, this.energy + dt * 0.9);
    }
    s.brushN = n;

    let f = 0;
    for (const m of this.marks) m.t += dt;
    this.marks = this.marks.filter(m => m.t < m.life);
    for (const m of this.marks) {
      s.flashSeg.set([...m.a, ...m.b], f * 4);
      s.flash.set([m.t / m.life, m.tool, m.species, m.R], f * 4);
      f++;
    }
    for (const g of this.active.values()) {
      if (f >= MAX_FLASH) break;
      const R = RADIUS[g.tool] * short;
      s.flashSeg.set([g.x * s.tw, (1 - g.y) * s.th, g.x * s.tw, (1 - g.y) * s.th], f * 4);
      s.flash.set([0, 5 + g.tool, g.tool === 3 ? (g.spin >= 0 ? 1 : -1) : g.species, R], f * 4);
      f++;
    }
    s.flashN = f;
    this.energy *= Math.pow(0.45, dt);
  }

  // after the simulation has stepped: remember where each brush was, drop lifted taps
  settle() {
    for (const [id, g] of this.active) {
      g.px = g.x; g.py = g.y;
      g.stepped = true;
      if (g.lifted) { this.active.delete(id); this.sound.end(id); }
    }
  }
}
