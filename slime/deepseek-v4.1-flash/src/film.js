// The film's virtual player. It drives the exact same brush pipeline as a human:
// pointer segments, brush modes, feed / cut / seed, nothing else.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (u) => u * u * (3 - 2 * u);

const W = 1920;
const H = 1080;

function cubic(p0, c1, c2, p1) {
  return (u) => {
    const e = ease(clamp(u, 0, 1));
    const v = 1 - e;
    const a = v * v * v;
    const b = 3 * v * v * e;
    const c = 3 * v * e * e;
    const d = e * e * e;
    return [a * p0[0] + b * c1[0] + c * c2[0] + d * p1[0], a * p0[1] + b * c1[1] + c * c2[1] + d * p1[1]];
  };
}

function catmull(points) {
  return (u) => {
    const e = ease(clamp(u, 0, 1));
    const n = points.length - 1;
    const s = Math.min(n - 0.0001, e * n);
    const i = Math.floor(s);
    const t = s - i;
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[Math.min(n, i + 1)];
    const p3 = points[Math.min(n, i + 2)];
    const t2 = t * t;
    const t3 = t2 * t;
    const x = 0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
    const y = 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
    return [x, y];
  };
}

function spiral(cx, cy, r0, r1, a0, turns) {
  return (u) => {
    const e = ease(clamp(u, 0, 1));
    const a = a0 + turns * Math.PI * 2 * e;
    const r = lerp(r0, r1, e);
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  };
}

function arc(cx, cy, rx, ry, a0, a1) {
  return (u) => {
    const e = ease(clamp(u, 0, 1));
    const a = lerp(a0, a1, e);
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
  };
}

const R_FEED = 66;
const R_CUT = 54;
const R_SEED = 60;

function buildStrokes() {
  const S = [];
  const add = (t0, t1, mode, fn, opts = {}) => {
    S.push({
      id: S.length,
      t0,
      t1,
      mode,
      species: opts.species ?? 0,
      radius: opts.r ?? (mode === 1 ? R_FEED : mode === 2 ? R_CUT : R_SEED),
      fn,
      accent: opts.accent || null,
      accented: false,
    });
  };

  // ---- Act I: first touch, feeding light into the middle ----
  add(2.2, 5.7, 1, catmull([[370, 640], [560, 350], [770, 760], [1010, 470]]));
  add(6.1, 8.9, 1, catmull([[1240, 350], [1600, 380], [1670, 700], [1210, 710]]));

  // ---- Act II: seeding three new colonies ----
  add(9.4, 12.0, 3, spiral(1425, 300, 165, 42, -1.25, 0.92), { species: 0 });
  add(12.4, 14.8, 3, spiral(505, 815, 155, 42, 2.0, -0.9), { species: 1 });
  add(15.2, 17.5, 3, spiral(975, 300, 140, 38, 0.35, 0.9), { species: 2 });
  add(17.9, 20.3, 1, catmull([[1060, 640], [1230, 510], [1420, 610], [1310, 770]]));

  // ---- Act III: the cut, carving dark rivers through the network ----
  add(20.8, 24.2, 2, catmull([[540, 240], [880, 470], [1120, 650], [1400, 860]]), { r: 56 });
  add(24.8, 27.1, 2, arc(1465, 465, 205, 168, -2.65, -0.35), { r: 50 });
  add(27.5, 29.6, 2, catmull([[265, 640], [455, 690], [645, 590], [840, 665]]), { r: 52 });

  // ---- Act IV: polyphony, call and response ----
  add(30.2, 32.5, 3, spiral(1660, 785, 140, 40, 2.05, 0.9), { species: 1 });
  add(32.9, 35.1, 3, spiral(330, 255, 130, 38, 0.55, -0.88), { species: 0 });
  add(35.6, 38.8, 1, catmull([[620, 545], [900, 710], [1180, 410], [1500, 560]]), {
    accent: { u: 0.55, type: 'feed' },
  });
  add(39.2, 41.3, 3, spiral(1010, 860, 115, 36, -0.7, 0.9), { species: 2 });
  add(41.7, 43.25, 2, catmull([[1560, 205], [1390, 330], [1250, 260], [1120, 355]]), { r: 48 });

  // ---- Act V: playing in earnest ----
  add(43.6, 45.7, 3, spiral(250, 650, 125, 38, 0.9, 0.92), { species: 1 });
  add(46.1, 48.3, 2, arc(540, 410, 168, 140, 0.35, 5.95), { r: 46 });
  add(48.8, 51.4, 1, catmull([[300, 270], [620, 430], [980, 210], [1340, 420], [1620, 265]]), {
    accent: { u: 0.5, type: 'feed' },
  });
  add(51.8, 53.6, 3, spiral(1505, 530, 105, 32, -0.45, -0.92), { species: 2 });

  // ---- Act VI: finale, a generous arc that gathers the whole world ----
  add(54.0, 56.2, 3, spiral(880, 610, 140, 42, 1.2, 1.0), { species: 0 });
  add(56.6, 59.3, 1, catmull([[380, 590], [700, 790], [1120, 310], [1560, 555]]), {
    accent: { u: 0.45, type: 'feed' },
  });

  return S;
}

const INTENSITY_KEYS = [
  [0, 0.12],
  [2.0, 0.2],
  [5.5, 0.4],
  [9.2, 0.52],
  [12.5, 0.6],
  [17.5, 0.62],
  [20.6, 0.54],
  [23.5, 0.66],
  [27.5, 0.6],
  [30.2, 0.68],
  [35.0, 0.78],
  [40.0, 0.84],
  [44.0, 0.9],
  [48.5, 0.97],
  [53.0, 1.0],
  [56.5, 0.94],
  [59.2, 0.7],
  [61, 0.45],
];

export function filmIntensity(t) {
  if (t <= INTENSITY_KEYS[0][0]) return INTENSITY_KEYS[0][1];
  for (let i = 1; i < INTENSITY_KEYS.length; i++) {
    const a = INTENSITY_KEYS[i - 1];
    const b = INTENSITY_KEYS[i];
    if (t <= b[0]) {
      const u = (t - a[0]) / (b[0] - a[0]);
      return lerp(a[1], b[1], ease(clamp(u, 0, 1)));
    }
  }
  return INTENSITY_KEYS[INTENSITY_KEYS.length - 1][1];
}

export class Film {
  constructor(ctx) {
    this.ctx = ctx; // { audio, onMode, onRingPulse }
    this.strokes = buildStrokes();
    this.t = 0;
    this.prevId = -1;
    this.lastPos = null;
    this.timeScale = 1;
  }

  update(dt) {
    this.t += dt * this.timeScale;
    const t = this.t;
    const { audio } = this.ctx;
    let found = null;
    for (const s of this.strokes) {
      if (t >= s.t0 && t <= s.t1) {
        found = s;
        break;
      }
    }
    let out = { t, active: false, intensity: filmIntensity(t) };

    if (found) {
      const s = found;
      const dur = s.t1 - s.t0;
      const u = clamp((t - s.t0) / dur, 0, 1);
      const dtS = clamp(dt, 0.004, 0.09);
      const uPrev = clamp((t - dtS - s.t0) / dur, 0, 1);
      const pos = s.fn(u);
      const prev = s.fn(uPrev);
      out.active = true;
      out.pos = pos;
      out.prev = prev;
      out.mode = s.mode;
      out.species = s.species;
      out.radius = s.radius;
      out.strokeId = s.id;
      out.u = u;
      const pan = clamp(((pos[0] / W) - 0.5) * 1.1, -0.8, 0.8);

      if (this.prevId !== s.id) {
        this.prevId = s.id;
        if (audio) {
          if (s.mode === 1) audio.feed(audio.now(), pan);
          else if (s.mode === 2) audio.cut(audio.now(), pan);
          else if (s.mode === 3) audio.seed(audio.now(), s.species, pan);
        }
        if (this.ctx.onStroke) this.ctx.onStroke(s, pos);
      }
      if (s.accent && !s.accented && u >= s.accent.u) {
        s.accented = true;
        if (audio) {
          if (s.accent.type === 'feed') audio.feed(audio.now(), -pan * 0.5);
          else if (s.accent.type === 'cut') audio.cut(audio.now(), -pan * 0.5);
          else if (s.accent.type === 'seed') audio.seed(audio.now(), s.species, -pan * 0.5);
        }
      }
    } else {
      if (this.prevId !== -1) {
        // only reset once we've truly left the stroke
        const stillAny = this.strokes.some((s) => Math.abs(t - s.t1) < 0.05 && s.id === this.prevId);
        if (!stillAny) this.prevId = -1;
      }
    }
    return out;
  }
}

export const FILM_W = W;
export const FILM_H = H;
