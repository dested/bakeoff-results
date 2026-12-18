// Choreographed 60-second self-playing film for ?film=1.
// Every action is injected through the real pointer pipeline (pointerDown/Move/Up).

const DURATION = 60;
const WINDDOWN_AT = 51.75;

export class Film {
  constructor(game) {
    this.game = game;
    this.t = 0;
    this.duration = DURATION;
    this.done = false;
    this.actions = [];
    this.qi = 0;
    this.drags = [];
    this._pid = 5000;
    this.log = [];
    this._lastBubble = null;
    this._build();
  }

  _at(t, fn, label) {
    this.actions.push({ t, fn, label: label || '' });
  }

  _build() {
    const g = this.game;
    const W = g.W, H = g.H;

    const magic = (t, fx, fy) => this._at(t, () => this._tap(W * fx, H * fy, 'magic'), 'magic');
    const pop = (t) => this._at(t, () => this._popBubble(), 'pop');
    const zone = (t, z) => this._at(t, () => {
      const L = this.game.layout, st = this.game.state;
      const zz = L.puff.zones[z];
      this._tap(zz.x + st.puff.ox, zz.y + st.puff.oy, z);
    }, 'zone:' + z);
    const wish = (t, i) => this._at(t, () => {
      const L = this.game.layout;
      const w = L.wishes[i];
      if (w) this._tap(w.x, w.y, 'wish:' + w.id);
      else {
        const land = this.game.state.land;
        const W2 = this.game.layout.W, H2 = this.game.layout.H;
        this._tap(W2 * 0.5 + (i - 1) * 180, H2 - 120, 'wish-fallback');
        void land;
      }
    }, 'wish' + i);
    const friend = (t, i) => this._at(t, () => {
      const f = this.game.layout.friends[i];
      if (f) this._tap(f.cx, f.cy, 'friend' + i);
    }, 'friend' + i);
    const drag = (t, dur, pts, label) => this._at(t, () => this._beginDrag(pts, dur, label), label);
    const travel = (t, land) => {
      // open the atlas, then pick the matching land tile
      this._at(t, () => {
        const L = this.game.layout;
        this._tap(L.portal.x, L.portal.y, 'portal');
      }, 'portal');
      this._at(t + 0.36, () => {
        const L = this.game.layout;
        if (!this.game.state.atlasOpen) {
          // portal tap may have been swallowed by a cooldown; try once more
          this._tap(L.portal.x, L.portal.y, 'portal-retry');
        }
        const L2 = this.game.layout;
        const tile = L2.atlas && L2.atlas.tiles.find((x) => x.land === land);
        if (this.game.state.atlasOpen && tile) this._tap(tile.x, tile.y, 'tile:' + land);
      }, 'tile:' + land);
    };

    // ---------- MEADOW (0.0 - 9.3) ----------
    magic(0.45, 0.24, 0.32);
    pop(0.85);
    zone(1.25, 'rump');
    zone(1.75, 'belly');
    zone(2.20, 'horn');
    wish(2.70, 0);
    pop(3.35);
    pop(3.65);
    pop(3.95);
    wish(4.45, 1);
    drag(5.05, 0.8, arcPath(W, H, [0.16, 0.40], [0.84, 0.34], 180, 10), 'drag:meadow');
    pop(6.20);
    pop(6.65);
    wish(7.00, 2);
    zone(7.85, 'rump');
    zone(8.20, 'rump');
    zone(8.75, 'horn');
    zone(9.05, 'belly');
    travel(9.32, 'lagoon');

    // ---------- LAGOON (9.68 - 20.15) ----------
    zone(10.02, 'rump');
    zone(10.45, 'horn');
    zone(10.85, 'belly');
    drag(11.30, 0.85, wavePath(W, H, [0.13, 0.44], [0.87, 0.40], 26, 3), 'drag:lagoon');
    wish(12.45, 0);
    pop(13.10);
    pop(13.40);
    pop(13.70);
    wish(14.20, 1);
    pop(14.80);
    pop(15.30);
    pop(15.80);
    pop(16.30);
    wish(17.00, 2);
    pop(17.85);
    travel(20.15, 'sky');

    // ---------- SKY (20.51 - 31.9) ----------
    pop(20.86);
    zone(21.18, 'rump');
    pop(21.55);
    pop(21.84);
    wish(22.20, 0);
    drag(22.90, 0.9, wavePath(W, H, [0.14, 0.55], [0.86, 0.42], 34, 2.5), 'drag:sky-surf');
    pop(26.30);
    pop(26.55);
    wish(26.85, 2);
    wish(29.85, 1);
    travel(31.72, 'disco');

    // ---------- DISCO (32.08 - 44.05) ----------
    friend(32.42, 0);
    friend(32.76, 1);
    zone(33.10, 'rump');
    zone(33.45, 'horn');
    zone(33.80, 'belly');
    wish(34.20, 0);
    pop(34.90);
    pop(35.30);
    pop(35.70);
    pop(36.10);
    drag(36.45, 0.55, arcPath(W, H, [0.15, 0.30], [0.50, 0.24], 90, 8), 'drag:disco-a');
    friend(37.15, 0);
    pop(37.60);
    pop(38.10);
    pop(38.60);
    wish(39.50, 1);
    pop(40.20);
    friend(40.55, 1);
    pop(40.90);
    pop(41.20);
    drag(41.55, 0.45, arcPath(W, H, [0.52, 0.18], [0.84, 0.30], 70, 6), 'drag:disco-b');
    wish(42.10, 2);
    friend(42.65, 0);
    pop(43.05);
    pop(43.40);
    friend(43.82, 1);
    travel(44.05, 'castle');

    // ---------- CASTLE (44.41 - 60.0) ----------
    zone(44.75, 'rump');
    zone(45.10, 'horn');
    zone(45.45, 'belly');
    drag(45.85, 0.7, arcPath(W, H, [0.17, 0.38], [0.84, 0.33], 180, 10), 'drag:castle');
    wish(46.85, 0);
    pop(48.30);
    pop(48.60);
    wish(49.00, 1);
    pop(49.55);
    pop(49.85);
    pop(50.15);
    pop(50.45);
    wish(50.85, 2);
    this._at(WINDDOWN_AT, () => {
      const L = this.game.layout;
      this._tap(L.moon.x, L.moon.y, 'moon');
    }, 'moon');

    this.actions.sort((a, b) => a.t - b.t);
  }

  _nextId() { return ++this._pid; }

  _tap(x, y, label) {
    const g = this.game;
    const id = this._nextId();
    g.pointerDown(id, x, y);
    g.pointerUp(id, x, y);
    this._record(label, x, y);
  }

  _record(label, x, y) {
    this.log.push({ t: +this.t.toFixed(2), label, x: Math.round(x), y: Math.round(y), land: this.game.state.land });
  }

  _beginDrag(pts, dur, label) {
    if (!pts || pts.length < 2) return;
    const g = this.game;
    const id = this._nextId();
    g.pointerDown(id, pts[0].x, pts[0].y);
    this.drags.push({ id, start: this.t, dur, pts, idx: 1, label });
    this._record(label + ':down', pts[0].x, pts[0].y);
  }

  _updateDrags() {
    const g = this.game;
    for (const d of this.drags) {
      const local = this.t - d.start;
      const u = Math.min(1, local / d.dur);
      const target = Math.min(d.pts.length - 1, Math.max(1, Math.ceil(u * (d.pts.length - 1))));
      while (d.idx <= target) {
        const p = d.pts[d.idx];
        if (local >= 0.02) g.pointerMove(d.id, p.x, p.y);
        d.idx++;
      }
    }
    const finished = this.drags.filter((d) => this.t - d.start >= d.dur);
    if (finished.length) {
      this.drags = this.drags.filter((d) => this.t - d.start < d.dur);
      for (const d of finished) {
        const last = d.pts[d.pts.length - 1];
        g.pointerUp(d.id, last.x, last.y);
        this._record(d.label + ':up', last.x, last.y);
      }
    }
  }

  _pickBubble() {
    const g = this.game, L = g.layout, st = g.state;
    const S = L.puff.size;
    const avoid = this._lastBubble;
    let best = null, bestScore = -Infinity;
    for (const b of st.bubbles) {
      if (b.x < 50 || b.x > g.W - 50 || b.y < 90 || b.y > g.H - 60) continue;
      // keep clear of anything the pointer router would hit first
      if (Math.hypot(b.x - (L.puff.cx + st.puff.ox), b.y - (L.puff.cy + st.puff.oy)) < S * 0.52 + b.r) continue;
      if (Math.hypot(b.x - L.portal.x, b.y - L.portal.y) < L.portal.r + b.r + 24) continue;
      if (L.newLand && Math.hypot(b.x - L.newLand.x, b.y - L.newLand.y) < L.newLand.r + b.r + 20) continue;
      if (L.moon && st.land === 'castle' && Math.hypot(b.x - L.moon.x, b.y - L.moon.y) < L.moon.r + b.r + 20) continue;
      let blocked = false;
      for (const w of L.wishes) if (Math.hypot(b.x - w.x, b.y - w.y) < w.r + b.r + 8) { blocked = true; break; }
      if (blocked) continue;
      for (const f of L.friends) if (Math.hypot(b.x - f.cx, b.y - f.cy) < f.r + b.r + 8) { blocked = true; break; }
      if (blocked) continue;
      const z = st.land === 'castle' ? 60 : 0;
      let score = (b.special === 'dream' ? 100 : b.special === 'star' ? 40 : 10) + b.r + z;
      score -= b.y * 0.02;
      if (avoid) score -= Math.max(0, 420 - Math.hypot(b.x - avoid.x, b.y - avoid.y)) * 0.2;
      if (score > bestScore) { bestScore = score; best = b; }
    }
    return best;
  }

  _popBubble() {
    const b = this._pickBubble();
    if (b) {
      this._lastBubble = { x: b.x, y: b.y };
      this._tap(b.x, b.y, 'pop');
    } else {
      // no bubble available right now: make a little magic in a calm spot
      const W = this.game.W, H = this.game.H;
      const spots = [[0.28, 0.30], [0.72, 0.30], [0.50, 0.22], [0.20, 0.40], [0.80, 0.40]];
      const s = spots[this.log.length % spots.length];
      this._tap(W * s[0], H * s[1], 'magic-fallback');
    }
  }

  step(dt) {
    if (this.done) return;
    this.t += dt;
    this._updateDrags();
    while (this.qi < this.actions.length && this.actions[this.qi].t <= this.t) {
      const a = this.actions[this.qi++];
      try { a.fn(); } catch (e) { this.log.push({ t: +this.t.toFixed(2), label: 'ERR:' + a.label + ':' + (e && e.message), error: true }); }
    }
    if (this.t >= this.duration) {
      this.done = true;
      for (const d of this.drags) {
        const last = d.pts[d.pts.length - 1];
        this.game.pointerUp(d.id, last.x, last.y);
      }
      this.drags = [];
    }
  }

  summary() {
    const g = this.game;
    return {
      t: +this.t.toFixed(2), done: this.done, land: g.state.land, windStage: g.state.windStage,
      unlocked: [...g.unlocked], visited: [...g.state.visited], actions: this.qi, totalActions: this.actions.length,
      dragsActive: this.drags.length, logCount: this.log.length,
      errors: this.log.filter((l) => l.error).length,
    };
  }
}

function arcPath(W, H, a, b, bend, amp = 0) {
  const p0 = { x: W * a[0], y: H * a[1] };
  const p1 = { x: W * b[0], y: H * b[1] };
  const c = { x: (p0.x + p1.x) / 2, y: Math.min(p0.y, p1.y) - bend };
  const n = 26, pts = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, v = 1 - u;
    const x = v * v * p0.x + 2 * v * u * c.x + u * u * p1.x;
    const y = v * v * p0.y + 2 * v * u * c.y + u * u * p1.y + Math.sin(u * Math.PI * 2) * amp * Math.sin(u * Math.PI);
    pts.push({ x, y });
  }
  return pts;
}

function wavePath(W, H, a, b, amp, cycles) {
  const p0 = { x: W * a[0], y: H * a[1] };
  const p1 = { x: W * b[0], y: H * b[1] };
  const c = { x: (p0.x + p1.x) / 2, y: Math.min(p0.y, p1.y) - 90 };
  const n = 34, pts = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, v = 1 - u;
    const x = v * v * p0.x + 2 * v * u * c.x + u * u * p1.x;
    const env = Math.sin(u * Math.PI);
    const y = v * v * p0.y + 2 * v * u * c.y + u * u * p1.y + Math.sin(u * Math.PI * 2 * cycles) * amp * (0.45 + 0.55 * env);
    pts.push({ x, y });
  }
  return pts;
}

export function createFilm(game) { return new Film(game); }
