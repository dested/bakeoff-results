// ?film=1 : a player. It only does what a person could do (begin / move / end with the
// same five tools) and it looks at the dish before choosing where to act.

const TAU = Math.PI * 2;
const ease = u => u * u * (3 - 2 * u);

export class Film {
  constructor(sim, gestures, setTool) {
    this.sim = sim;
    this.g = gestures;
    this.setTool = setTool;
    this.t = 0;
    this.running = [];
    this.i = 0;
    this.script = this.buildScript();
  }

  // densest / quietest spot among candidates, from the dish's own statistics
  spot(mode, species, xmin = 0.14, xmax = 0.86, ymin = 0.18, ymax = 0.8) {
    const { grid } = this.sim.stats;
    const X = this.sim.cellsX, Y = this.sim.cellsY;
    let best = null, score = -1e9;
    for (let cy = 2; cy < Y - 2; cy++) for (let cx = 2; cx < X - 2; cx++) {
      const x = (cx + 0.5) / X, y = 1 - (cy + 0.5) / Y;
      if (x < xmin || x > xmax || y < ymin || y > ymax) continue;
      let v = 0;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const o = ((cy + dy) * X + cx + dx) * 4;
        if (species == null) v += grid[o] + grid[o + 1] + grid[o + 2] + grid[o + 3];
        else v += grid[o + species];
      }
      const s = (mode === 'dense' ? v : -v) - Math.hypot(x - 0.5, y - 0.5) * 0.4 + Math.random() * 0.2;
      if (s > score) { score = s; best = [x, y]; }
    }
    return best || [0.5, 0.5];
  }

  buildScript() {
    const asp = () => this.sim.tw / this.sim.th;
    const circle = (cx, cy, r, a0, turns, grow = 0) => u => {
      const a = a0 + u * turns * TAU;
      const rr = r * (1 + grow * (u - 0.5));
      return [cx + Math.cos(a) * rr / asp(), cy + Math.sin(a) * rr];
    };
    const line = (x0, y0, x1, y1, bend = 0) => u => {
      const e = ease(u);
      return [x0 + (x1 - x0) * e + Math.sin(u * Math.PI) * bend * 0.6, y0 + (y1 - y0) * e + Math.sin(u * Math.PI) * bend];
    };
    return [
      // [time, duration, tool, path factory, species for seeding]
      [5.0, 3.6, 0, () => u => [0.16 + 0.68 * u, 0.52 + 0.23 * Math.sin(u * TAU)]],
      [11.0, 1.6, 2, () => { const [x, y] = this.spot('quiet', 2); return circle(x, y, 0.06, 0, 1.2); }, 2],
      [13.2, 1.6, 2, () => { const [x, y] = this.spot('quiet', 1); return circle(x, y, 0.06, 2, -1.2); }, 1],
      [17.0, 0.75, 1, () => line(0.12, 0.2, 0.88, 0.82, -0.08)],
      [18.2, 0.75, 1, () => line(0.86, 0.14, 0.16, 0.86, 0.1)],
      [19.5, 0.6, 1, () => line(0.5, 0.04, 0.54, 0.96, 0.0)],
      [23.5, 6.0, 3, () => circle(0.5, 0.5, 0.17, 0, 3.4, 0.9)],
      [31.5, 3.2, 4, () => circle(0.5, 0.5, 0.29, -1.2, 1.04)],
      [35.4, 1.8, 2, () => circle(0.5, 0.5, 0.07, 0, 1.6), 3],
      [37.6, 2.2, 0, () => circle(0.5, 0.5, 0.13, 1, 1.3, -0.5)],
      [42.0, 0.55, 1, () => line(0.5, 0.5, 0.5 - 0.46 / asp(), 0.86, 0.02)],
      [42.7, 0.55, 1, () => line(0.5, 0.5, 0.5 + 0.48 / asp(), 0.74, -0.02)],
      [43.4, 0.55, 1, () => line(0.5, 0.5, 0.52, 0.06, 0.02)],
      // two hands
      [46.0, 3.4, 3, () => circle(0.27, 0.46, 0.11, 0, 1.9)],
      [46.0, 3.4, 3, () => circle(0.73, 0.54, 0.11, Math.PI, -1.9)],
      [49.6, 0.9, 2, () => { const [x, y] = this.spot('quiet', null, 0.1, 0.45); return circle(x, y, 0.05, 0, 1); }, 2],
      [50.3, 0.9, 2, () => { const [x, y] = this.spot('quiet', null, 0.55, 0.9); return circle(x, y, 0.05, 0, 1); }, 1],
      // finale: a great spiral of food
      [51.4, 5.0, 0, () => u => {
        const a = u * TAU * 2.1 - 1.6, r = 0.04 + 0.36 * u;
        return [0.5 + Math.cos(a) * r / asp() * 1.25, 0.5 + Math.sin(a) * r];
      }],
    ];
  }

  update(dt) {
    this.t += dt;
    while (this.i < this.script.length && this.script[this.i][0] <= this.t) {
      const [, dur, tool, make, species] = this.script[this.i];
      const path = make();
      const id = 'film' + this.i;
      if (species != null) this.g.nextSeed = species;
      this.setTool(tool);
      const [x, y] = path(0);
      this.g.begin(id, tool, x, y);
      this.running.push({ id, t0: this.t, dur, path });
      this.i++;
    }
    this.running = this.running.filter(r => {
      const u = Math.min(1, (this.t - r.t0) / r.dur);
      const [x, y] = r.path(u);
      this.g.move(r.id, x, y);
      if (u >= 1) { this.g.end(r.id); return false; }
      return true;
    });
    // after the minute, keep playing
    if (this.t > 66) { this.t = 8; this.i = 1; }
  }
}
