// Headless monkey test: random taps and drags against the DOM-free core.
// window.__kid.monkey(seed, seconds) -> { actions, reactions, longestQuiet, stuck }

import { Game, mulberry32, LAND_ORDER } from './core.js';

export function runMonkey(seed = 1, seconds = 3600, opts = {}) {
  const s = (Number(seed) >>> 0) || 1;
  const dur = Number.isFinite(Number(seconds)) && Number(seconds) > 0 ? Number(seconds) : 3600;
  const W = opts.W || 1180, H = opts.H || 820;
  const rnd = mulberry32((s ^ 0x51ed270b) >>> 0);
  const rand = () => rnd();
  const between = (a, b) => a + rand() * (b - a);
  const jitter = (r) => between(-r, r);

  const g = new Game({ seed: s, W, H, visual: false, film: false });
  const dt = 1 / 30;
  let monkeyT = 0;
  let lastReactM = 0;
  let maxQuiet = 0;
  let ptrSeq = 100;
  let parentOpens = 0;
  let activeDrag = null;
  let nextAt = 0.2 + rand() * 0.5;

  const origMark = g.markReaction.bind(g);
  g.markReaction = function () {
    origMark();
    lastReactM = monkeyT;
  };
  g.onEvent = (ev) => {
    if (ev.type === 'parentOpen') {
      parentOpens++;
      g.parentOpen = true;
    }
  };

  const nextId = () => ++ptrSeq;

  const tick = (d) => {
    monkeyT += d;
    g.step(d);
    if (g.parentOpen) {
      // the grown-up panel was reached; an adult taps "back to play"
      g.parentOpen = false;
      g.cancelAllPointers();
      if (activeDrag) { activeDrag = null; nextAt = monkeyT + 0.3; }
    }
    const q = monkeyT - lastReactM;
    if (q > maxQuiet) maxQuiet = q;
  };

  const tap = (x, y) => {
    const id = nextId();
    g.pointerDown(id, x, y);
    g.pointerUp(id, x, y);
  };

  const doubleTap = (x1, y1, x2, y2) => {
    const a = nextId(), b = nextId();
    g.pointerDown(a, x1, y1);
    g.pointerDown(b, x2, y2);
    if (rand() < 0.5) { g.pointerUp(a, x1, y1); g.pointerUp(b, x2, y2); }
    else { g.pointerUp(b, x2, y2); g.pointerUp(a, x1, y1); }
  };

  const isBlank = (st, L, x, y) => {
    if (x < 28 || y < 28 || x > W - 28 || y > H - 28) return false;
    if (!g.film && x >= L.parentSpot.x && x <= L.parentSpot.x + L.parentSpot.w && y >= L.parentSpot.y && y <= L.parentSpot.y + L.parentSpot.h) return false;
    const px = L.puff.cx + st.puff.ox, py = L.puff.cy + st.puff.oy;
    if (Math.hypot(x - px, y - py) < L.puff.size * 0.46) return false;
    if (Math.hypot(x - L.portal.x, y - L.portal.y) < L.portal.r + 30) return false;
    if (L.newLand && Math.hypot(x - L.newLand.x, y - L.newLand.y) < L.newLand.r + 16) return false;
    if (Math.hypot(x - L.moon.x, y - L.moon.y) < L.moon.r + 24) return false;
    if (st.windStage === 2 && Math.hypot(x - L.sunrise.x, y - L.sunrise.y) < L.sunrise.r + 28) return false;
    for (const w of L.wishes) if (Math.hypot(x - w.x, y - w.y) < w.r + 14) return false;
    for (const f of L.friends) if (Math.hypot(x - f.cx, y - f.cy) < f.r + 12) return false;
    if (L.atlas) for (const t of L.atlas.tiles) if (Math.hypot(x - t.x, y - t.y) < t.r + 16) return false;
    return true;
  };

  const startDrag = () => {
    const st = g.state, L = g.layout;
    let x0 = between(30, W - 30), y0 = between(40, H - 120);
    if (rand() < 0.8) {
      for (let k = 0; k < 24; k++) {
        const x = between(30, W - 30), y = between(40, H - 130);
        if (isBlank(st, L, x, y)) { x0 = x; y0 = y; break; }
      }
    }
    const dir = between(0, Math.PI * 2);
    const len = between(190, Math.min(620, Math.max(240, Math.min(W, H) * 0.62)));
    let x1 = x0 + Math.cos(dir) * len, y1 = y0 + Math.sin(dir) * len * 0.7;
    x1 = Math.max(30, Math.min(W - 30, x1));
    y1 = Math.max(40, Math.min(H - 130, y1));
    const bend = between(-90, 90);
    const n = 20, pts = [];
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    const nx = -(y1 - y0), ny = x1 - x0;
    const nl = Math.hypot(nx, ny) || 1;
    const cx = mx + (nx / nl) * bend, cy = my + (ny / nl) * bend;
    for (let i = 0; i <= n; i++) {
      const u = i / n, v = 1 - u;
      pts.push({
        x: Math.max(8, Math.min(W - 8, v * v * x0 + 2 * v * u * cx + u * u * x1 + Math.sin(u * Math.PI * 3) * 10)),
        y: Math.max(8, Math.min(H - 8, v * v * y0 + 2 * v * u * cy + u * u * y1 + Math.cos(u * Math.PI * 2) * 8)),
      });
    }
    const id = nextId();
    g.pointerDown(id, pts[0].x, pts[0].y);
    activeDrag = { id, pts, idx: 1, el: 0, dur: between(0.32, 1.1) };
  };

  const pickBubble = (st) => {
    const arr = st.bubbles;
    if (!arr.length) return null;
    const start = Math.floor(rand() * arr.length);
    for (let k = 0; k < arr.length; k++) {
      const b = arr[(start + k) % arr.length];
      if (b.x > 26 && b.x < W - 26 && b.y > 40 && b.y < H - 40) {
        return { x: b.x + jitter(b.r * 0.35), y: b.y + jitter(b.r * 0.35) };
      }
    }
    return null;
  };

  const startTap = () => {
    const st = g.state, L = g.layout;
    if (st.windStage === 2) {
      if (rand() < 0.82) {
        tap(L.sunrise.x + jitter(L.sunrise.r * 0.35), L.sunrise.y + jitter(L.sunrise.r * 0.35));
        return;
      }
    }
    if (st.atlasOpen && L.atlas) {
      const tiles = L.atlas.tiles;
      const r = rand();
      if (tiles.length && r < 0.62) {
        const t = tiles[Math.floor(rand() * tiles.length)];
        tap(t.x + jitter(t.r * 0.3), t.y + jitter(t.r * 0.3));
      } else if (r < 0.78) {
        tap(L.portal.x + jitter(L.portal.r * 0.3), L.portal.y + jitter(L.portal.r * 0.3));
      } else {
        if (rand() < 0.5) doubleTap(between(60, W - 60), between(60, H - 60), between(60, W - 60), between(60, H - 60));
        else tap(between(60, W - 60), between(60, H - 60));
      }
      return;
    }
    const r = rand();
    if (r < 0.15) { startDrag(); return; }
    if (r < 0.40) {
      const b = pickBubble(st);
      if (b) {
        if (rand() < 0.12) {
          const b2 = pickBubble(st) || b;
          doubleTap(b.x, b.y, b2.x, b2.y);
        } else tap(b.x, b.y);
        return;
      }
    }
    if (r < 0.60) {
      const zones = ['rump', 'rump', 'horn', 'horn', 'belly', 'head'];
      const z = L.puff.zones[zones[Math.floor(rand() * zones.length)]];
      const zx = z.x + st.puff.ox + jitter(z.r * 0.45), zy = z.y + st.puff.oy + jitter(z.r * 0.45);
      tap(zx, zy);
      return;
    }
    if (r < 0.74 && L.wishes.length) {
      const w = L.wishes[Math.floor(rand() * L.wishes.length)];
      tap(w.x + jitter(w.r * 0.35), w.y + jitter(w.r * 0.35));
      return;
    }
    if (r < 0.82 && L.newLand) {
      tap(L.newLand.x + jitter(L.newLand.r * 0.35), L.newLand.y + jitter(L.newLand.r * 0.35));
      return;
    }
    if (r < 0.87 && L.friends.length) {
      const f = L.friends[Math.floor(rand() * L.friends.length)];
      tap(f.cx + jitter(f.r * 0.35), f.cy + jitter(f.r * 0.35));
      return;
    }
    if (r < 0.91 && st.land === 'castle') {
      tap(L.moon.x + jitter(L.moon.r * 0.35), L.moon.y + jitter(L.moon.r * 0.35));
      return;
    }
    if (r < 0.95 && g.unlocked.size > 1 && st.windStage === 0) {
      tap(L.portal.x + jitter(L.portal.r * 0.3), L.portal.y + jitter(L.portal.r * 0.3));
      return;
    }
    if (rand() < 0.14) doubleTap(between(30, W - 30), between(30, H - 30), between(30, W - 30), between(30, H - 30));
    else tap(between(20, W - 20), between(20, H - 20));
  };

  const gap = () => {
    if (rand() < 0.06) return between(1.2, 2.4);
    return between(0.10, 0.85);
  };

  const maxIter = Math.ceil(dur / dt) + 10;
  let iter = 0;
  while (monkeyT < dur && iter++ < maxIter + 1000000) {
    if (activeDrag) {
      const d = Math.min(dt, dur - monkeyT);
      tick(d);
      if (activeDrag.el === 0) activeDrag.el = 0.0001;
      activeDrag.el += d;
      if (activeDrag.el >= activeDrag.dur) {
        const last = activeDrag.pts[activeDrag.pts.length - 1];
        const drag = activeDrag;
        activeDrag = null;
        g.pointerUp(drag.id, last.x, last.y);
        nextAt = monkeyT + gap();
      } else {
        const u = Math.min(1, activeDrag.el / activeDrag.dur);
        const fi = u * (activeDrag.pts.length - 1);
        const i0 = Math.min(activeDrag.pts.length - 1, Math.floor(fi));
        const i1 = Math.min(activeDrag.pts.length - 1, i0 + 1);
        const p0 = activeDrag.pts[i0], p1 = activeDrag.pts[i1];
        const x = p0.x + (p1.x - p0.x) * (fi - i0);
        const y = p0.y + (p1.y - p0.y) * (fi - i0);
        g.pointerMove(activeDrag.id, x, y);
      }
      continue;
    }
    const d = Math.min(dt, dur - monkeyT);
    tick(d);
    if (monkeyT >= nextAt) {
      startTap();
      if (!activeDrag) nextAt = monkeyT + gap();
    }
  }
  if (activeDrag) {
    const last = activeDrag.pts[activeDrag.pts.length - 1];
    g.pointerUp(activeDrag.id, last.x, last.y);
    activeDrag = null;
  }
  // finalize any pointers still held
  g.cancelAllPointers();

  const longestQuiet = +Math.max(maxQuiet, monkeyT - lastReactM).toFixed(2);
  const actions = g.actionStats.actions;
  const reactions = g.actionStats.reactions;
  const stuck = actions === 0 || reactions === 0 || longestQuiet > 8;
  return { actions, reactions, longestQuiet, stuck };
}

export function createKidApi(getGame) {
  return {
    monkey(seed = 1, seconds = 3600, opts) {
      const g = getGame && getGame();
      const o = { ...(opts || {}) };
      if (!o.W && g && g.W) o.W = g.W;
      if (!o.H && g && g.H) o.H = g.H;
      return runMonkey(seed, seconds, o);
    },
    inspect() {
      const g = getGame && getGame();
      return g ? g.inspect() : null;
    },
  };
}

export { LAND_ORDER };
