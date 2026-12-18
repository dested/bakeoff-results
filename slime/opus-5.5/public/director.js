// Ghost hands. The film autopilot plays the toy like a person would; the
// NatureDirector makes small spontaneous events when nobody is touching it.

const TAU = Math.PI * 2;
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const lerp = (a, b, t) => a + (b - a) * t;

// action: { t, dur, tool, species, path(u) -> [nx, ny], scale, cursor }
function film() {
  const A = [];
  const add = (t, dur, tool, path, o = {}) => A.push({ t, dur, tool, path, ...o });
  // 1. feed: a slow figure-eight of food through the middle
  add(6.0, 5.2, 1, (u) => [0.5 + 0.3 * Math.sin(u * TAU), 0.5 + 0.2 * Math.sin(u * 2 * TAU)], { scale: 1.1 });
  // 2. three cuts
  add(12.4, 0.55, 2, (u) => [lerp(0.18, 0.78, ease(u)), lerp(0.2, 0.84, ease(u))], { scale: 1.2 });
  add(13.5, 0.5, 2, (u) => [lerp(0.84, 0.26, ease(u)), lerp(0.16, 0.8, ease(u))], { scale: 1.2 });
  add(14.6, 0.9, 2, (u) => [lerp(0.06, 0.94, ease(u)), 0.52 + 0.06 * Math.sin(ease(u) * TAU * 1.5)], { scale: 1.3 });
  // 3. seed colonies: a hunter in the middle, then each species somewhere new
  const dab = (cx, cy) => (u) => [cx + 0.012 * Math.cos(u * TAU * 2), cy + 0.02 * Math.sin(u * TAU * 2)];
  add(17.4, 0.6, 4, dab(0.5, 0.5), { species: 3, scale: 1.4, seedPerFrame: 12000 });
  add(18.8, 0.4, 4, dab(0.22, 0.3), { species: 2, scale: 1.1, seedPerFrame: 12000 });
  add(19.7, 0.4, 4, dab(0.78, 0.7), { species: 1, scale: 1.1, seedPerFrame: 12000 });
  add(20.6, 0.4, 4, dab(0.8, 0.28), { species: 0, scale: 1.1, seedPerFrame: 12000 });
  add(21.5, 0.4, 4, dab(0.2, 0.74), { species: 2, scale: 1.1, seedPerFrame: 12000 });
  // 4. swirl: a vortex that wanders across
  add(24.5, 6.0, 3, (u) => [lerp(0.3, 0.7, ease(u)), 0.52 + 0.12 * Math.sin(u * Math.PI * 1.5)], { scale: 1.25 });
  // 5. feed spiral out from the centre, then seed hunters into it
  add(31.8, 4.6, 1, (u) => {
    const r = 0.03 + 0.3 * u, a = u * TAU * 2.3;
    return [0.5 + r * Math.cos(a) * 0.62, 0.5 + r * Math.sin(a)];
  }, { scale: 0.95 });
  add(37.0, 0.5, 4, dab(0.5, 0.5), { species: 0, scale: 1.3, seedPerFrame: 14000 });
  // 6. ring cut around the centre
  add(40.0, 1.6, 2, (u) => {
    const a = -Math.PI / 2 + ease(u) * TAU * 1.02;
    return [0.5 + 0.17 * Math.cos(a) * 0.5625 / 0.5625 * (1080 / 1920) * 1.0, 0.5 + 0.17 * Math.sin(a)];
  }, { scale: 1.1 });
  // 7. two quick swirls
  add(43.6, 2.6, 3, (u) => [0.28 + 0.03 * Math.sin(u * 3), 0.38], { scale: 1.1 });
  add(46.8, 2.6, 3, (u) => [0.72, 0.64 + 0.03 * Math.sin(u * 3)], { scale: 1.1 });
  // 8. sprinkle food across the top and let them race for it
  add(50.2, 2.8, 1, (u) => [lerp(0.12, 0.88, u), 0.25 + 0.05 * Math.sin(u * TAU * 3)], { scale: 0.8 });
  add(53.4, 0.4, 4, dab(0.5, 0.8), { species: 1, scale: 1.0, seedPerFrame: 9000 });
  return A;
}

class Script {
  constructor(actions, showCursor) {
    this.A = actions;
    this.showCursor = showCursor;
    this.start = null;
    this.cur = [0.5, 0.5];
  }
  // returns brush in sim pixels or null
  brush(t, dt, W, H) {
    if (this.start === null) this.start = t;
    const T = t - this.start;
    const A = this.A;
    let i = A.findIndex((a) => T < a.t + a.dur);
    if (i < 0) {
      return null;
    }
    const a = A[i];
    let nx, ny, active = false, cursor = 0, tool = a.tool;
    if (T >= a.t) {
      const u = Math.min(1, (T - a.t) / a.dur);
      [nx, ny] = a.path(u);
      active = true; cursor = 1;
    } else {
      // glide from the end of the previous action to the start of this one
      const prev = A[i - 1];
      const from = prev ? prev.path(1) : [0.5, 0.62];
      const fromT = prev ? prev.t + prev.dur : a.t - 1.2;
      const gap = Math.max(0.01, a.t - fromT);
      const u = Math.min(1, Math.max(0, (T - fromT) / gap));
      const to = a.path(0);
      const e = ease(u);
      nx = lerp(from[0], to[0], e) + 0.03 * Math.sin(u * Math.PI) ;
      ny = lerp(from[1], to[1], e) - 0.04 * Math.sin(u * Math.PI);
      // fade cursor in/out on long gaps
      cursor = gap > 2.5 ? Math.min(1, Math.min(T - fromT, a.t - T) / 0.6) : 1;
      if (!prev) cursor = Math.min(1, Math.max(0, (T - (a.t - 1.2)) / 0.6));
      if (prev && T < fromT + 0.2) tool = prev.tool;
    }
    this.cur = [nx, ny];
    return {
      active, tool, species: a.species || 0, x: nx * W, y: ny * H, scale: a.scale || 1,
      cursor: this.showCursor ? cursor : 0, seedPerFrame: a.seedPerFrame || 7000,
    };
  }
}

export function buildFilm() {
  const s = new Script(film(), true);
  // after the scripted minute, keep going with spontaneous events
  const nature = new NatureDirector(6);
  let tail = null;
  return {
    userTouched() {},
    brush(t, dt, W, H, counts, N) {
      const b = s.brush(t, dt, W, H);
      if (b) return b;
      if (tail === null) tail = t;
      // fade the cursor out at the end
      const fade = Math.max(0, 1 - (t - tail) / 0.8);
      if (fade > 0) return { active: false, tool: 1, x: s.cur[0] * W, y: s.cur[1] * H, cursor: fade };
      return nature.brush(t, dt, W, H, counts, N);
    },
  };
}

// Spontaneous events when idle: a spore burst of the rarest species, a gust, a food drop.
export class NatureDirector {
  constructor(idleDelay = 18) {
    this.idleDelay = idleDelay;
    this.lastTouch = -1e9;
    this.next = null;
    this.ev = null;
    this.t = 0;
  }
  userTouched() { this.lastTouch = this.t; this.ev = null; this.next = null; }
  brush(t, dt, W, H, counts, N) {
    this.t = t;
    if (this.next === null) this.next = Math.max(t + this.idleDelay, this.lastTouch + this.idleDelay);
    if (!this.ev && t >= this.next) {
      const r = Math.random();
      const cx = 0.15 + 0.7 * Math.random(), cy = 0.15 + 0.7 * Math.random();
      let rare = 0;
      if (counts && N) {
        const fr = [0.28, 0.27, 0.28, 0.17];
        let best = 1e9;
        counts.forEach((c, i) => { const v = c / (fr[i] * N); if (v < best) { best = v; rare = i; } });
      }
      if (r < 0.4) {
        this.ev = { t0: t, dur: 0.35, tool: 4, species: rare, path: () => [cx, cy], scale: 1.2, seedPerFrame: 9000 };
      } else if (r < 0.7) {
        const a = Math.random() * TAU;
        this.ev = { t0: t, dur: 2.4, tool: 1, scale: 0.9, path: (u) => [cx + 0.12 * Math.cos(a + u * 2.5), cy + 0.12 * Math.sin(a + u * 2.5)] };
      } else {
        this.ev = { t0: t, dur: 3.0, tool: 3, scale: 1.0, strength: 0.7, path: (u) => [cx + 0.05 * u, cy] };
      }
      this.next = t + 9 + Math.random() * 9;
    }
    if (this.ev) {
      const e = this.ev;
      const u = (t - e.t0) / e.dur;
      if (u > 1) { this.ev = null; return null; }
      const [nx, ny] = e.path(u);
      return { active: true, tool: e.tool, species: e.species || 0, x: nx * W, y: ny * H, scale: e.scale, cursor: 0, seedPerFrame: e.seedPerFrame, strength: e.strength };
    }
    return null;
  }
}
