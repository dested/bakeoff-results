// The hands-off demonstration behind ?film=1. It only does things a player can:
// pour, adjust the tap, move the camera, open the walls and stir.

const smooth = (a, b, t) => {
  const k = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
const lerp = (a, b, k) => a + (b - a) * k;

export class Director {
  constructor(engine) {
    this.e = engine;
    this.t = 0;
    this.fade = 0;
    this.glow = 0;
    this.solvedT = 0;
    this.dissolveT = 0;
    this.focus = null;
    this.rate = 1; // simulated seconds per real second
    this.lastSim = 0;
    engine.settings.pouring = false;
    const l = engine.layout;
    const [x] = engine.nozzle();
    const fit = engine.fitCamera();
    engine.cam = { x: x + 12, y: l.oy + l.P * 1.2, zoom: fit.zoom * 3.1 };

    // Route as a polyline, used only to aim the camera once water has found it.
    const at = (cell) => [l.ox + ((cell % l.cols) + 0.5) * l.P, l.oy + (((cell / l.cols) | 0) + 0.5) * l.P];
    const pts = engine.maze.path.map(at);
    pts.unshift([at(engine.maze.entrance)[0], 0]);
    pts.push([pts[pts.length - 1][0], l.H]);
    this.route = [];
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1];
      const [bx, by] = pts[i];
      const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 8));
      for (let k = 0; k < n; k++) this.route.push([lerp(ax, bx, k / n), lerp(ay, by, k / n)]);
    }
  }

  // Average a stretch of the route so the camera glides round corners.
  routeAt(u) {
    const n = this.route.length;
    const mid = Math.round(u * (n - 1));
    let x = 0;
    let y = 0;
    let c = 0;
    for (let i = mid - 30; i <= mid + 30; i++) {
      const p = this.route[Math.max(0, Math.min(n - 1, i))];
      x += p[0];
      y += p[1];
      c++;
    }
    return [x / c, y / c];
  }

  view(x, y, mult) {
    const l = this.e.layout;
    const fit = this.e.fitCamera();
    const [w, h] = this.e.renderer.size;
    const zoom = fit.zoom * mult;
    const hw = w / zoom / 2;
    const hh = h / zoom / 2;
    const cx = hw * 2 >= l.W ? l.W / 2 : Math.max(hw, Math.min(l.W - hw, x));
    const cy = hh * 2 >= l.H ? l.H / 2 : Math.max(hh, Math.min(l.H - hh, y));
    return { x: cx, y: cy, zoom };
  }

  update(dt) {
    const e = this.e;
    const l = e.layout;
    this.t += dt;
    const t = this.t;
    this.fade = smooth(0, 1.1, t);
    if (!this.dissolveT) e.settings.pouring = t > 0.5;

    if (!this.solvedT && e.stats.solvedAt) this.solvedT = t;

    // Turn the tap so that the answer arrives at a good moment.
    // The estimate counts maze cells; real water also wets walls and pockets.
    const need = e.maze.fill * e.openCells * e.ppc * 1.3;
    const width = e.nozzle()[2];
    if (dt > 0) this.rate += (Math.min(1, Math.max(0.3, (e.simTime - this.lastSim) / dt)) - this.rate) * 0.02;
    this.lastSim = e.simTime;
    const rate = Math.max(0, need - e.stats.particles) / Math.max(3, (23 - t) * this.rate);
    let speed = rate / (width * e.ppc) / l.H;
    speed = Math.max(0.8, speed);
    if (this.solvedT) speed = 0.62;
    else if (t > 22) speed = 0.92;
    e.nozzleSpeed += (Math.min(0.92, speed) - e.nozzleSpeed) * Math.min(1, dt * 0.8);

    this.glow = this.solvedT && !this.dissolveT ? smooth(0, 2.2, t - this.solvedT) : 0;

    if (this.dissolveT) {
      this.finale(t - this.dissolveT);
    } else if (this.solvedT) {
      const s = t - this.solvedT;
      if (s < 2.2) e.camTarget = this.view(l.W / 2, l.H / 2, 1.0);
      else if (s < 10.2) {
        const [x, y] = this.routeAt(smooth(3.0, 10.2, s));
        e.camTarget = this.view(x, y, 2.35);
      } else {
        // If the water was quick, linger on where it pours out before the finale.
        const linger = smooth(13, 17, s);
        const [ex] = this.routeAt(1);
        e.camTarget = this.view(lerp(l.W / 2, ex, linger), lerp(l.H / 2, l.H * 0.8, linger), 1 + 0.75 * linger);
      }
      if ((s > 13.2 && t > 41) || t > 47) this.open();
    } else {
      // Follow the leading water down, then pull back to the whole maze.
      const front = e.stats.front;
      const [nx] = e.nozzle();
      if (!this.focus) this.focus = { x: nx, y: l.oy + l.P };
      if (front && t > 2) {
        const k = Math.min(1, dt * 1.4);
        this.focus.x += (front.x - this.focus.x) * k;
        this.focus.y += (front.y - this.focus.y) * k;
      }
      const out = smooth(5.5, 11.5, t);
      const close = this.view(this.focus.x, this.focus.y, lerp(3.1, 2.1, smooth(1.5, 5, t)));
      const wide = this.view(l.W / 2, l.H / 2, 1.0 + 0.09 * Math.sin(Math.max(0, t - 11) * 0.21) ** 2);
      e.camTarget = {
        x: lerp(close.x, wide.x, out),
        y: lerp(close.y, wide.y, out),
        zoom: lerp(close.zoom, wide.zoom, out),
      };
      if (t > 46) this.open();
    }
  }

  open() {
    if (this.dissolveT) return;
    this.dissolveT = this.t;
    this.e.settings.pouring = false;
    this.e.dissolveWalls();
  }

  // Walls gone: watch the collapse, then stir the pool.
  finale(s) {
    const e = this.e;
    const l = e.layout;
    const p = e.pointer;
    const zoom = 1.0 + 0.35 * smooth(6, 10, s) * (1 - smooth(12.5, 15.5, s));
    e.camTarget = this.view(l.W / 2 + Math.sin(s * 0.45) * l.W * 0.12, l.H * 0.7, zoom);
    if (s > 4.6) {
      const a = (s - 4.6) * 1.55;
      const x = l.W * (0.5 - 0.34 * Math.cos(a));
      const y = l.H * (0.83 - 0.17 * Math.sin(a * 2));
      p.vx = (l.W * 0.34 * Math.sin(a) * 1.55);
      p.vy = (-l.H * 0.34 * Math.cos(a * 2) * 1.55);
      p.x = x;
      p.y = y;
      p.mode = 'stir';
      p.inside = false;
    }
  }
}
