// Core game logic for Puff's Bubble Party.
// No DOM, no audio, no canvas: the same simulation drives the real game and the monkey test.

export const LAND_ORDER = ['meadow', 'lagoon', 'sky', 'disco', 'castle'];

export const LANDS = {
  meadow: {
    name: 'Bubble Meadow',
    wishes: [
      { id: 'bubbles', icon: 'bubbles', color: '#57c9ff' },
      { id: 'rainbow', icon: 'rainbow', color: '#ff7fc8' },
      { id: 'toot', icon: 'toot', color: '#8fdd6b' },
    ],
    tapScale: [0, 2, 4, 7, 9],
    baseMidi: 72,
    hintSeq: ['wish:bubbles', 'zone:rump', 'wish:rainbow', 'zone:horn', 'wish:toot', 'drag', 'zone:belly'],
  },
  lagoon: {
    name: 'Bubble Lagoon',
    wishes: [
      { id: 'splash', icon: 'splash', color: '#3fcfff' },
      { id: 'tootsymphony', icon: 'trumpet', color: '#ffd166' },
      { id: 'bigbubble', icon: 'bigbubble', color: '#b19bff' },
    ],
    tapScale: [0, 2, 4, 7, 9],
    baseMidi: 65,
    hintSeq: ['wish:splash', 'zone:rump', 'wish:tootsymphony', 'zone:horn', 'wish:bigbubble', 'drag', 'zone:belly'],
  },
  sky: {
    name: 'Rainbow Sky',
    wishes: [
      { id: 'stars', icon: 'stars', color: '#ffd84d' },
      { id: 'cloudhop', icon: 'cloud', color: '#8fd8ff' },
      { id: 'slide', icon: 'slide', color: '#ff8fd4' },
    ],
    tapScale: [0, 2, 4, 7, 9],
    baseMidi: 74,
    hintSeq: ['drag', 'wish:slide', 'zone:rump', 'wish:stars', 'zone:horn', 'wish:cloudhop', 'zone:belly'],
  },
  disco: {
    name: 'Unicorn Disco',
    wishes: [
      { id: 'dance', icon: 'dance', color: '#ff6fd8' },
      { id: 'parade', icon: 'parade', color: '#6fe9ff' },
      { id: 'toot', icon: 'toot', color: '#ffe066' },
    ],
    tapScale: [0, 3, 5, 7, 10],
    baseMidi: 69,
    hintSeq: ['wish:dance', 'zone:rump', 'wish:toot', 'friend:0', 'wish:parade', 'zone:horn', 'drag'],
  },
  castle: {
    name: 'Moonlit Castle',
    wishes: [
      { id: 'stars', icon: 'starwish', color: '#ffd98a' },
      { id: 'dreams', icon: 'dream', color: '#b8a4ff' },
      { id: 'toot', icon: 'toot', color: '#9be7c4' },
    ],
    tapScale: [0, 2, 4, 7, 9],
    baseMidi: 72,
    hintSeq: ['wish:stars', 'zone:rump', 'wish:dreams', 'moon', 'wish:toot', 'drag', 'zone:belly'],
  },
};

export const UNLOCK_AT = { lagoon: 160, sky: 350, disco: 540, castle: 740 };
export const WIND_AT = 1080;
export const WIND_TUCK_AT = 2.1;
export const WIND_SLEEP_AT = 4.5;
export const IDLE_HINT_DELAY = 3.8;
export const HINT_CYCLE = 3.2;
export const NEWLAND_TUCK_AFTER = 13;
export const PARENT_HOLD_TIME = 3.6;
export const BUBBLE_MAX = 46;
const DREAM_ICONS = ['cookie', 'heart', 'star', 'moon', 'unicorn', 'crown'];

export function mulberry32(seed) {
  let a = (seed >>> 0) || 1;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};
const easeOutBack = (t) => {
  t = clamp(t, 0, 1);
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

export function computeLayout(W, H, game) {
  const st = game.state;
  const compact = W > H && H < 560;
  const portrait = !compact && W / H < 0.9;
  const asleep = st.windStage === 2;
  const winding = st.windStage > 0;
  let S, cx, cy;
  if (compact) {
    S = Math.min(H * 0.66, W * 0.36, 300);
    cx = W * 0.29;
    cy = H * 0.48;
  } else if (portrait) {
    S = Math.min(W * 0.76, H * 0.40, 540);
    cx = W * 0.5;
    cy = H * 0.43;
  } else {
    S = Math.min(W * 0.40, H * 0.58, 620);
    cx = W * 0.5;
    cy = H * 0.47;
  }
  const puff = { cx, cy, size: S };
  const zr = (k) => S * k;
  puff.zones = {
    horn: { x: cx + 0.235 * S, y: cy - 0.365 * S, r: zr(0.155) },
    head: { x: cx + 0.11 * S, y: cy - 0.16 * S, r: zr(0.155) },
    belly: { x: cx + 0.0 * S, y: cy + 0.14 * S, r: zr(0.165) },
    rump: { x: cx - 0.25 * S, y: cy + 0.10 * S, r: zr(0.175) },
  };
  puff.tail = { x: cx - 0.36 * S, y: cy + 0.07 * S };
  puff.mouth = { x: cx + 0.19 * S, y: cy - 0.06 * S };

  // Portal
  let portal;
  if (compact) portal = { x: W - 16 - 36, y: 16 + 36, r: 36 };
  else if (portrait) { const r = clamp(W * 0.108, 38, 54); portal = { x: W - 14 - r, y: 16 + r, r }; }
  else { const r = clamp(Math.min(W, H) * 0.066, 44, 64); portal = { x: W - 18 - r, y: 18 + r, r }; }

  // New land announcement bubble
  let newLand = null;
  if (st.newLand) {
    if (compact) {
      const r = 42;
      newLand = { x: portal.x - portal.r - 18 - r, y: portal.y + 4, r };
    } else if (portrait) {
      const r = clamp(W * 0.15, 48, 66);
      newLand = { x: W * 0.5, y: H * 0.155, r };
    } else {
      const r = clamp(Math.min(W, H) * 0.09, 54, 80);
      newLand = { x: portal.x - portal.r - 26 - r, y: Math.max(portal.y, r + 24), r };
    }
  }

  // Wish buttons
  let wishes = [];
  let wishR;
  const landDef = LANDS[st.land];
  if (!winding) {
    if (compact) {
      wishR = clamp(H * 0.098, 34, 46);
      const gap = 12;
      const spacing = wishR * 2 + gap;
      const total = wishR * 2 * 3 + gap * 2;
      const rowCx = W - 16 - total / 2;
      const rowCy = H - wishR - 14;
      wishes = landDef.wishes.map((w, i) => ({ ...w, x: rowCx + (i - 1) * spacing, y: rowCy, r: wishR }));
    } else if (portrait) {
      wishR = clamp(Math.min(W * 0.135, H * 0.075), 44, 78);
      const gap = Math.max(12, wishR * 0.30);
      const spacing = wishR * 2 + gap;
      const rowCx = W / 2;
      const rowCy = H - wishR - 34;
      wishes = landDef.wishes.map((w, i) => ({ ...w, x: rowCx + (i - 1) * spacing, y: rowCy, r: wishR }));
    } else {
      wishR = clamp(H * 0.105, 70, 104);
      const gap = wishR * 0.38;
      const spacing = wishR * 2 + gap;
      const rowCx = W / 2;
      const rowCy = H - wishR - 28;
      wishes = landDef.wishes.map((w, i) => ({ ...w, x: rowCx + (i - 1) * spacing, y: rowCy, r: wishR }));
    }
  }

  // Moon
  const moonR = clamp(Math.min(W, H) * 0.075, 34, 84);
  const moon = { x: 16 + moonR + 16, y: 16 + moonR + 8, r: moonR };

  // Friends (disco only)
  let friends = [];
  if (st.land === 'disco' && !winding) {
    let fsize, off, fy;
    if (compact) { fsize = S * 0.56; off = S * 0.64; fy = cy - S * 0.02; }
    else if (portrait) { fsize = S * 0.52; off = S * 0.45; fy = cy - S * 0.02; }
    else { fsize = S * 0.58; off = S * 0.64; fy = cy - S * 0.03; }
    friends = [
      { index: 0, cx: cx - off, cy: fy, size: fsize, r: fsize * 0.34, palette: 'peach' },
      { index: 1, cx: cx + off, cy: fy, size: fsize, r: fsize * 0.34, palette: 'mint' },
    ];
  }

  // Sunrise orb (asleep)
  const sr = clamp(S * 0.10, 34, 56);
  const sunrise = { x: cx, y: Math.max(cy - S * 0.58, 48), r: sr };

  // Atlas tiles
  let atlas = null;
  if (st.atlasOpen) {
    const lands = LAND_ORDER.filter((l) => game.unlocked.has(l));
    const n = lands.length;
    const tiles = [];
    if (compact || !portrait) {
      const rr = clamp(Math.min((W * 0.86) / (2.6 * n - 0.6), H * (compact ? 0.20 : 0.16)), 34, compact ? 60 : 140);
      const g = rr * 0.6;
      const spacing = 2 * rr + g;
      const cyA = H * 0.47;
      const start = W / 2 - ((n - 1) * spacing) / 2;
      lands.forEach((l, i) => tiles.push({ land: l, x: start + i * spacing, y: cyA, r: rr }));
    } else if (n <= 2) {
      const rr = clamp(W * 0.19, 44, 100);
      const spacing = 2 * rr + 24;
      const cyA = H * 0.45;
      lands.forEach((l, i) => tiles.push({ land: l, x: W / 2 + (i - (n - 1) / 2) * spacing, y: cyA, r: rr }));
    } else {
      const rr = clamp(W * 0.185, 44, 96);
      const gx = Math.max(16, rr * 0.28), gy = Math.max(16, rr * 0.28);
      const cols = 2;
      const rows = Math.ceil(n / cols);
      const cyA = H * 0.45;
      lands.forEach((l, i) => {
        const row = Math.floor(i / cols);
        const inRow = row === rows - 1 ? n - row * cols : cols;
        const col = i % cols;
        const x = W / 2 + (col - (inRow - 1) / 2) * (2 * rr + gx);
        const y = cyA + (row - (rows - 1) / 2) * (2 * rr + gy);
        tiles.push({ land: l, x, y, r: rr });
      });
    }
    atlas = { tiles };
  }

  return {
    W, H, compact, portrait,
    puff, friends,
    wishes, portal, newLand, moon, sunrise, atlas,
    parentSpot: { x: 8, y: 8, w: 30, h: 30 },
    asleep, winding, sleepPose: st.windStage > 0 && st.windT >= WIND_TUCK_AT,
  };
}

export class Game {
  constructor(opts = {}) {
    this.W = opts.W || 1180;
    this.H = opts.H || 820;
    this.film = !!opts.film;
    this.visual = opts.visual !== false;
    this.persist = !!opts.persist && !this.film;
    this.storage = opts.storage || null;
    this.rng = mulberry32(opts.seed || ((Date.now() ^ 0x9e3779b9) >>> 0));
    this.onEvent = null;
    this.unlocked = new Set(opts.unlocked || ['meadow']);
    if (this.film) this.unlocked = new Set(LAND_ORDER);
    this.unlocked.add('meadow');
    this.parentOpen = false;
    this._reactPtr = null;
    this.lastReactionAt = 0;
    this.actionStats = { actions: 0, reactions: 0, longestQuiet: 0, ineffectiveStart: null };
    this._bubbleSeq = 1;
    this.landStats = {};
    this._freshLandStats();
    this.state = {
      t: 0,
      cycle: 0,
      land: 'meadow',
      landT: 0,
      visited: new Set(['meadow']),
      visitedCycle: new Set(['meadow']),
      bubbles: [],
      pointers: new Map(),
      puff: { expr: 'idle', anim: null, ox: 0, oy: 0, rot: 0, sx: 1, sy: 1, lift: 0, blink: 0 },
      atlasOpen: false,
      atlasCooldown: 0,
      atlasT: 0,
      newLand: null,
      newLandT: 0,
      newLandTucked: false,
      portalCooldown: 0,
      portalPulse: 0,
      uiPress: {},
      windStage: 0,
      windT: 0,
      sleepT: 0,
      sunnyT: 0,
      discoParty: 0,
      idleT: 0,
      hint: { visible: false, kind: null, index: 0, since: 0, x: 0, y: 0, r: 0, seq: [], targetKey: null },
      parentHold: null,
      parentHoldT: 0,
      toots: 0,
      pops: 0,
      hornCount: 0,
      softTaps: 0,
      wishTaps: 0,
      lastInputAgo: 0,
      starSeq: 0,
    };
    this.ambientT = 0.4;
    this.layout = computeLayout(this.W, this.H, this);
    this._seedAmbient();
    if (this.film) this._emitWelcome();
  }

  _emitWelcome() {
    this.emit({ type: 'welcome', x: this.layout.puff.cx, y: this.layout.puff.cy });
  }

  _freshLandStats() {
    this.landStats = {};
    for (const l of LAND_ORDER) {
      this.landStats[l] = {
        rump: 0, horn: 0, belly: 0, head: 0, pops: 0,
        wishes: {}, megaToot: false, megaHorn: false, combo: false, tootSym: 0,
      };
    }
  }

  stats(land = this.state.land) {
    return this.landStats[land] || this.landStats.meadow;
  }

  emit(ev) {
    if (this.onEvent) this.onEvent(ev);
  }

  refreshLayout() {
    this.layout = computeLayout(this.W, this.H, this);
  }

  resize(W, H) {
    this.W = W;
    this.H = H;
    this.refreshLayout();
  }

  saveProgress() {
    if (!this.persist || !this.storage) return;
    try {
      this.storage.setItem('puff.unlocked.v1', JSON.stringify(LAND_ORDER.filter((l) => this.unlocked.has(l))));
    } catch (e) { /* ignore */ }
  }

  // ---------- reactions bookkeeping ----------
  markReaction() {
    if (this._reactPtr && !this._reactPtr.reacted) this._reactPtr.reacted = true;
    this.lastReactionAt = this.state.t;
  }

  _finishPointer(ptr) {
    if (!ptr || ptr.finalized) return;
    ptr.finalized = true;
    const s = this.actionStats;
    s.actions++;
    const now = this.state.t;
    if (ptr.reacted) {
      s.reactions++;
      if (s.ineffectiveStart != null) {
        s.longestQuiet = Math.max(s.longestQuiet, Math.max(0, now - s.ineffectiveStart));
        s.ineffectiveStart = null;
      }
    } else if (s.ineffectiveStart == null) {
      s.ineffectiveStart = ptr.t0;
    }
  }

  // ---------- bubbles ----------
  _seedAmbient() {
    const W = this.W, H = this.H;
    const n = W / H < 0.9 ? 4 : 5;
    for (let i = 0; i < n; i++) {
      this.spawnBubble({
        x: this.rng() * W, y: (0.18 + this.rng() * 0.72) * H,
        r: this.bubbleBaseR() * (0.75 + this.rng() * 0.75),
        hue: this.rng(), vy: 12 + this.rng() * 20, wob: 8 + this.rng() * 8,
        special: null, ambient: true,
      });
    }
  }

  bubbleBaseR() {
    const m = Math.min(this.W, this.H);
    return clamp(m * 0.042, 18, 34);
  }

  spawnBubble(o = {}) {
    if (this.state.windStage === 2 && !o.special) return null;
    const base = this.bubbleBaseR();
    const r = o.r != null ? o.r : base * (0.8 + this.rng() * 0.9);
    const b = {
      id: this._bubbleSeq++,
      x: o.x != null ? o.x : this.rng() * this.W,
      y: o.y != null ? o.y : this.H + r + 10,
      r,
      vx: o.vx != null ? o.vx : (this.rng() - 0.5) * 26,
      vy: o.vy != null ? o.vy : 30 + this.rng() * 34,
      wob: o.wob != null ? o.wob : 8 + this.rng() * 14,
      wobSpeed: 0.7 + this.rng() * 1.2,
      phase: this.rng() * Math.PI * 2,
      hue: o.hue != null ? o.hue : this.rng(),
      special: o.special || null,
      content: o.content || null,
      ambient: !!o.ambient,
      age: 0,
      life: o.life != null ? o.life : 30,
      pitch: this.state.starSeq++ % 10,
      popScale: 1,
    };
    this.state.bubbles.push(b);
    while (this.state.bubbles.length > BUBBLE_MAX) {
      // drop the oldest non-special bubble
      let idx = this.state.bubbles.findIndex((x) => x.special !== 'dream');
      if (idx < 0) idx = 0;
      this.state.bubbles.splice(idx, 1);
    }
    return b;
  }

  bubbleAt(x, y) {
    let best = null, bestScore = -Infinity;
    for (const b of this.state.bubbles) {
      const d = Math.hypot(x - b.x, y - b.y);
      const pad = Math.max(12, b.r * 0.28);
      if (d <= b.r + pad) {
        const score = b.r - d * 0.4 + (b.special === 'dream' ? 30 : 0);
        if (score > bestScore) { bestScore = score; best = b; }
      }
    }
    return best;
  }

  popBubble(b) {
    const i = this.state.bubbles.indexOf(b);
    if (i < 0) return false;
    this.state.bubbles.splice(i, 1);
    this.state.pops++;
    this.stats().pops++;
    this.state.starSeq++;
    this.emit({
      type: 'pop', x: b.x, y: b.y, r: b.r, hue: b.hue, pitch: b.pitch,
      special: b.special, content: b.content, land: this.state.land,
    });
    return true;
  }

  // ---------- pointer input ----------
  pointerDown(id, x, y) {
    const st = this.state;
    st.idleT = 0;
    st.hint.visible = false;
    st.lastInputAgo = 0;
    const ptr = { id, x0: x, y0: y, x, y, t0: st.t, role: 'magic', reacted: false, trail: null, path: [], trailLen: 0, lastNoteT: -1, uiKey: null, finalized: false };
    st.pointers.set(id, ptr);
    this._reactPtr = ptr;
    const L = this.layout;

    // Parent hold hotspot: still produces a tiny sparkle for little fingers, but holding opens the grown-up screen.
    if (!this.film && x >= L.parentSpot.x && x <= L.parentSpot.x + L.parentSpot.w && y >= L.parentSpot.y && y <= L.parentSpot.y + L.parentSpot.h) {
      ptr.role = 'parenthold';
      st.parentHold = { id, ptr };
      st.parentHoldT = 0;
      this.baseMagic(x, y, { soft: true });
      this._reactPtr = null;
      return 'parenthold';
    }

    // Sleeping / winding down
    if (st.windStage > 0) {
      if (st.windStage === 2) {
        const sr = L.sunrise;
        if (Math.hypot(x - sr.x, y - sr.y) <= sr.r + 22 || this._hitPuffLoose(x, y)) {
          this.markReaction();
          this.wake();
          this._reactPtr = null;
          return 'ui';
        }
      }
      this.baseMagic(x, y, { soft: true });
      ptr.role = 'magic';
      this._reactPtr = null;
      return 'magic';
    }

    // Atlas open
    if (st.atlasOpen) {
      if (L.atlas) {
        for (const tile of L.atlas.tiles) {
          if (Math.hypot(x - tile.x, y - tile.y) <= tile.r + 10) {
            this.travelTo(tile.land);
            this._reactPtr = null;
            return 'ui';
          }
        }
      }
      if (Math.hypot(x - L.portal.x, y - L.portal.y) <= L.portal.r + 10 && st.atlasCooldown <= 0) {
        this.closeAtlas();
        this.markReaction();
        this.emit({ type: 'uiPop', x, y });
      } else {
        this.closeAtlas();
        this.baseMagic(x, y, { soft: false, quietClose: true });
      }
      this._reactPtr = null;
      return 'magic';
    }

    // New land bubble
    if (L.newLand && Math.hypot(x - L.newLand.x, y - L.newLand.y) <= L.newLand.r + 12) {
      const land = st.newLand;
      this.travelTo(land);
      this._reactPtr = null;
      return 'ui';
    }

    // Portal
    if (Math.hypot(x - L.portal.x, y - L.portal.y) <= L.portal.r + 10) {
      if (st.portalCooldown <= 0) this.openAtlas();
      else this.markReaction();
      this._reactPtr = null;
      return 'ui';
    }

    // Wish buttons
    for (const w of L.wishes) {
      if (Math.hypot(x - w.x, y - w.y) <= w.r + 8) {
        this.triggerWish(w.id, w);
        this._reactPtr = null;
        return 'ui';
      }
    }

    // Moon in Moonlit Castle
    if (st.land === 'castle' && Math.hypot(x - L.moon.x, y - L.moon.y) <= L.moon.r + 18) {
      this.markReaction();
      this.triggerWindDown('moon');
      this._reactPtr = null;
      return 'ui';
    }

    // Friends (disco)
    for (const f of L.friends) {
      if (Math.hypot(x - f.cx, y - f.cy) <= f.r) {
        this.tapFriend(f);
        ptr.role = 'magic';
        this._reactPtr = null;
        return 'magic';
      }
    }

    // Puff zones
    const zone = this.zoneAt(x, y);
    if (zone) {
      this.puffZone(zone);
      ptr.role = 'magic';
      this._reactPtr = null;
      return 'magic';
    }

    // Bubbles
    const b = this.bubbleAt(x, y);
    if (b) {
      this.markReaction();
      this.popBubble(b);
      this._reactPtr = null;
      return 'magic';
    }

    // Plain magic tap
    this.baseMagic(x, y, {});
    this._reactPtr = null;
    return 'magic';
  }

  pointerMove(id, x, y) {
    const ptr = this.state.pointers.get(id);
    if (!ptr) return;
    const st = this.state;
    st.idleT = 0;
    st.hint.visible = false;
    ptr.x = x; ptr.y = y;
    if (ptr.role !== 'magic') return;
    const dist = Math.hypot(x - ptr.x0, y - ptr.y0);
    if (!ptr.trail && dist > 10) {
      ptr.trail = true;
      ptr.path = [{ x: ptr.x0, y: ptr.y0 }, { x, y }];
      ptr.trailLen = dist;
      this.emit({ type: 'trailStart', id, x: ptr.x0, y: ptr.y0, land: st.land });
      this.emit({ type: 'trailPoint', id, x, y, land: st.land, first: true });
      if (ptr.reacted == null) ptr.reacted = true;
      this.markReaction();
      return;
    }
    if (ptr.trail) {
      const last = ptr.path[ptr.path.length - 1];
      const d = Math.hypot(x - last.x, y - last.y);
      if (d < 5) return;
      ptr.trailLen += d;
      ptr.path.push({ x, y });
      if (ptr.path.length > 240) ptr.path.splice(1, 1);
      this.emit({ type: 'trailPoint', id, x, y, land: st.land });
      if (ptr.trailLen - ptr.lastNoteT > 95) {
        ptr.lastNoteT = ptr.trailLen;
        this.emit({ type: 'trailNote', x, y, land: st.land });
      }
    }
  }

  releaseUiPress() { /* press feedback is timer-driven via state.uiPress */ }

  pointerUp(id, x, y) {
    const ptr = this.state.pointers.get(id);
    if (!ptr) {
      if (this.state.parentHold && this.state.parentHold.id === id) {
        this.state.parentHold = null; this.state.parentHoldT = 0;
      }
      return;
    }
    if (x != null) { ptr.x = x; ptr.y = y; }
    this.state.pointers.delete(id);
    if (this.state.parentHold && this.state.parentHold.id === id) {
      this.state.parentHold = null; this.state.parentHoldT = 0;
    }
    if (ptr.role === 'ui' && ptr.uiKey) {
      this.releaseUiPress(ptr.uiKey);
    }
    if (ptr.trail) {
      this.emit({ type: 'trailEnd', id, path: ptr.path.slice(), land: this.state.land });
      if (this.state.land === 'sky') this._trySurf(ptr);
    }
    this._finishPointer(ptr);
  }

  pointerCancel(id) {
    const ptr = this.state.pointers.get(id);
    if (!ptr) return;
    this.state.pointers.delete(id);
    if (ptr.role === 'ui' && ptr.uiKey) this.releaseUiPress(ptr.uiKey);
    if (ptr.trail) this.emit({ type: 'trailEnd', id, path: ptr.path.slice(), land: this.state.land });
    this._finishPointer(ptr);
  }

  cancelAllPointers() {
    for (const id of [...this.state.pointers.keys()]) this.pointerCancel(id);
    this.state.parentHold = null;
    this.state.parentHoldT = 0;
  }

  _hitPuffLoose(x, y) {
    const p = this.layout.puff;
    const px = p.cx + this.state.puff.ox, py = p.cy + this.state.puff.oy;
    return Math.abs(x - px) < p.size * 0.42 && Math.abs(y - py) < p.size * 0.44;
  }

  zoneAt(x, y) {
    const p = this.layout.puff;
    const puff = this.state.puff;
    const px = p.cx + puff.ox, py = p.cy + puff.oy;
    const order = ['horn', 'rump', 'head', 'belly'];
    for (const z of order) {
      const zz = p.zones[z];
      const zx = zz.x + puff.ox, zy = zz.y + puff.oy;
      if (Math.hypot(x - zx, y - zy) <= zz.r) return z;
    }
    return null;
  }

  // ---------- base magic ----------
  baseMagic(x, y, opts = {}) {
    const st = this.state;
    this.markReaction();
    const soft = !!opts.soft;
    const s = this.stats();
    const pitch = st.starSeq++ % 10;
    if (soft) {
      st.softTaps++;
      this.emit({ type: 'softTap', x, y, land: st.land, pitch });
      return;
    }
    this.emit({ type: 'tap', x, y, land: st.land, pitch, hue: (x / this.W + st.starSeq * 0.13) % 1 });
  }

  // ---------- Puff interactions ----------
  puffZone(zone) {
    const st = this.state;
    if (st.windStage > 0) return;
    const land = st.land;
    const s = this.stats();
    const L = this.layout;
    this.markReaction();
    const px = L.puff.cx + st.puff.ox, py = L.puff.cy + st.puff.oy;

    if (zone === 'horn') {
      s.horn++; st.hornCount++;
      let mega = false;
      if (s.horn >= 3 && !s.megaHorn && s.horn === 3) { s.megaHorn = true; mega = true; }
      // every 5th horn is a bonus sparkle
      if (mega) this.startAnim('horn', 0.7, {});
      else this.startAnim('horn', 0.45, {});
      this.emit({ type: 'horn', land, mega, x: L.puff.zones.horn.x + st.puff.ox, y: L.puff.zones.horn.y + st.puff.oy });
      if (mega) {
        this.startAnim('spin', 1.0, {});
        this.emit({ type: 'confetti', x: L.puff.zones.horn.x, y: L.puff.zones.horn.y, count: 26, land });
        this.emit({ type: 'surprise', kind: 'horn', land });
      }
      return;
    }

    if (zone === 'rump') {
      s.rump++; st.toots++;
      let mega = false;
      if (s.rump >= 3 && !s.megaToot && s.rump === 3) { s.megaToot = true; mega = true; }
      const style = this.tootStyle(land, mega);
      const tail = { x: L.puff.tail.x + st.puff.ox, y: L.puff.tail.y + st.puff.oy };
      this.startAnim('toot', mega ? 1.05 : 0.78, {
        events: [{ t: mega ? 0.62 : 0.46, fire: { type: 'giggle', land, kind: 'toot', x: px, y: py } }],
      });
      this.emit({ type: 'rump', land, mega, style, x: tail.x, y: tail.y, px, py });
      if (mega) {
        this.emit({ type: 'confetti', x: px, y: py, count: 18, land });
        this.emit({ type: 'surprise', kind: 'toot', land });
      }
      return;
    }

    if (zone === 'belly') {
      s.belly++;
      this.startAnim('giggle', 0.72, {});
      this.emit({ type: 'giggle', land, kind: 'belly', x: px, y: py, face: L.puff.mouth });
      return;
    }

    // head
    s.head++;
    this.startAnim('nuzzle', 0.75, {});
    this.emit({ type: 'giggle', land, kind: 'head', x: px, y: py, face: L.puff.mouth });
  }

  tootStyle(land, mega) {
    if (land === 'meadow') return mega ? 'brassLong' : (this.rng() < 0.35 ? 'double' : 'brass');
    if (land === 'lagoon') return mega ? 'wetLong' : (this.rng() < 0.5 ? 'wet' : 'bubbly');
    if (land === 'sky') return mega ? 'rocketLong' : 'rocket';
    if (land === 'disco') return mega ? 'funkLong' : 'funk';
    return mega ? 'squeakLong' : 'squeak';
  }

  tapFriend(f) {
    const st = this.state;
    if (st.windStage > 0) return;
    this.markReaction();
    const L = this.layout;
    this.startAnim('giggle', 0.55, {});
    this.emit({ type: 'friend', index: f.index, palette: f.palette, x: f.cx, y: f.cy, land: st.land });
  }

  // ---------- wishes ----------
  triggerWish(id, w) {
    const st = this.state;
    if (st.windStage > 0) return;
    const land = st.land;
    const L = this.layout;
    const wl = L.wishes.find((x) => x.id === id) || w || { x: this.W / 2, y: this.H * 0.8, r: 40 };
    this.markReaction();
    st.wishTaps++;
    st.uiPress['wish:' + id] = 0.22;
    const s = this.stats();
    s.wishes[id] = (s.wishes[id] || 0) + 1;
    const px = L.puff.cx + st.puff.ox, py = L.puff.cy + st.puff.oy;

    switch (land + ':' + id) {
      case 'meadow:bubbles': {
        const n = 9;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + this.rng() * 0.5;
          const rr = L.puff.size * (0.34 + this.rng() * 0.34);
          this.spawnBubble({
            x: clamp(px + Math.cos(a) * rr, 30, this.W - 30),
            y: clamp(py + Math.sin(a) * rr * 0.85 + L.puff.size * 0.12, 60, this.H * 0.82),
            r: this.bubbleBaseR() * (1.0 + this.rng() * 1.1),
            vx: (this.rng() - 0.5) * 40, vy: 22 + this.rng() * 28,
            hue: this.rng(), special: null,
          });
        }
        this.startAnim('prance', 1.1, {});
        this.emit({ type: 'wish', land, id, x: wl.x, y: wl.y, px, py });
        break;
      }
      case 'meadow:rainbow': {
        this.startAnim('prance', 1.5, {});
        this.emit({ type: 'wish', land, id, x: wl.x, y: wl.y, px, py });
        this.emit({ type: 'rainbowArc', land, variant: s.wishes[id] % 3 });
        this.emit({ type: 'sparkleBurst', x: this.W * 0.5, y: this.H * 0.30, count: 26, hue: 0.85 });
        this.emit({ type: 'heartBurst', x: px, y: py - L.puff.size * 0.2, count: 7 });
        for (let i = 0; i < 3; i++) this.spawnBubble({ x: this.W * (0.2 + 0.3 * i), y: this.H * (0.4 + 0.1 * this.rng()), r: this.bubbleBaseR() * 1.1, hue: this.rng(), vy: 24 + this.rng() * 16 });
        break;
      }
      case 'meadow:toot': {
        const tail = { x: L.puff.tail.x + st.puff.ox, y: L.puff.tail.y + st.puff.oy };
        this.startAnim('toot', 0.95, {
          events: [{ t: 0.56, fire: { type: 'giggle', land, kind: 'toot', x: px, y: py } }],
        });
        this.emit({ type: 'rump', land, mega: false, style: 'brassBig', x: tail.x, y: tail.y, px, py, wish: true });
        for (let i = 0; i < 4; i++) {
          this.spawnBubble({
            x: tail.x + (this.rng() - 0.5) * 80, y: tail.y - 20 - this.rng() * 40,
            r: this.bubbleBaseR() * (0.9 + this.rng() * 0.6), hue: this.rng(), vy: 36 + this.rng() * 24, vx: -20 - this.rng() * 30,
          });
        }
        this.emit({ type: 'wish', land, id, x: wl.x, y: wl.y, px, py });
        break;
      }
      case 'lagoon:splash': {
        this.emit({ type: 'splash', x: px, y: py + L.puff.size * 0.24, power: 1 });
        this.emit({ type: 'fishJump', count: 3 });
        this.startAnim('giggle', 0.8, {});
        for (let i = 0; i < 5; i++) this.spawnBubble({ x: clamp(px + (this.rng() - 0.5) * L.puff.size * 0.9, 30, this.W - 30), y: py + L.puff.size * 0.15, r: this.bubbleBaseR() * (0.8 + this.rng() * 0.7), hue: 0.45 + this.rng() * 0.3, vy: 34 + this.rng() * 30 });
        this.emit({ type: 'wish', land, id, x: wl.x, y: wl.y, px, py });
        break;
      }
      case 'lagoon:tootsymphony': {
        s.tootSym++;
        const round = s.tootSym;
        this.emit({ type: 'tootsymphony', land, round, x: L.puff.tail.x, y: L.puff.tail.y, px, py });
        this.startAnim('dance', Math.min(4.6, 2.4 + round * 0.35), { gentle: true });
        break;
      }
      case 'lagoon:bigbubble': {
        this.startAnim('lift', 3.3, {
          events: [
            { t: 2.72, fire: { type: 'bigBubblePop', land, x: px, y: py - L.puff.size * 0.16 } },
            { t: 2.95, fire: { type: 'giggle', land, kind: 'toot', x: px, y: py } },
          ],
        });
        this.emit({ type: 'bigBubbleStart', land, px, py, r: L.puff.size * 0.66 });
        for (let i = 0; i < 5; i++) this.spawnBubble({ x: clamp(px + (this.rng() - 0.5) * this.W * 0.5, 30, this.W - 30), y: py + this.rng() * 90, r: this.bubbleBaseR() * (0.7 + this.rng() * 0.7), hue: this.rng(), vy: 26 + this.rng() * 22 });
        this.emit({ type: 'wish', land, id, x: wl.x, y: wl.y, px, py });
        break;
      }
      case 'sky:stars': {
        this.emit({ type: 'starShower', land, heavy: true });
        this.startAnim('giggle', 0.9, {});
        this.emit({ type: 'wish', land, id, x: wl.x, y: wl.y, px, py });
        break;
      }
      case 'sky:cloudhop': {
        const groundY = L.puff.cy + L.puff.size * 0.36;
        this.startAnim('cloudhop', 2.0, {
          events: [
            { t: 0.0, fire: { type: 'cloudPuff', x: px, y: groundY, power: 1 } },
            { t: 0.92, fire: { type: 'cloudPuff', x: px, y: groundY, power: 0.7 } },
            { t: 1.05, fire: { type: 'giggle', land, kind: 'toot', x: px, y: py } },
          ],
        });
        this.emit({ type: 'wish', land, id, x: wl.x, y: wl.y, px, py });
        this.spawnBubble({ x: px + 60, y: py - 10, r: this.bubbleBaseR() * 1.4, hue: 0.55, vy: 30 });
        break;
      }
      case 'sky:slide': {
        const start = { x: this.W * 0.10, y: this.H * 0.10 };
        const end = { x: px + L.puff.size * 0.34, y: L.puff.cy + L.puff.size * 0.30 };
        const c1 = { x: this.W * 0.24, y: this.H * 0.16 };
        const c2 = { x: this.W * 0.30, y: this.H * 0.56 };
        this.emit({ type: 'slideRibbon', start, c1, c2, end, land });
        this.startAnim('slide', 2.7, {
          start, c1, c2, end,
          events: [
            { t: 0.15, fire: { type: 'slideWhoosh', land } },
            { t: 2.55, fire: { type: 'giggle', land, kind: 'toot', x: px, y: py } },
            { t: 2.56, fire: { type: 'sparkleBurst', x: end.x, y: end.y, count: 22, hue: 0.9 } },
          ],
        });
        this.emit({ type: 'wish', land, id, x: wl.x, y: wl.y, px, py });
        break;
      }
      case 'disco:dance': {
        st.discoParty = Math.max(st.discoParty, 5.2);
        this.startAnim('dance', 5.2, {});
        this.emit({ type: 'wish', land, id, x: wl.x, y: wl.y, px, py });
        this.emit({ type: 'confetti', x: this.W * 0.5, y: this.H * 0.25, count: 42, land });
        this.emit({ type: 'spotlight', land });
        break;
      }
      case 'disco:parade': {
        this.emit({ type: 'parade', land, W: this.W, H: this.H });
        this.startAnim('dance', 4.8, { gentle: true });
        this.emit({ type: 'wish', land, id, x: wl.x, y: wl.y, px, py });
        break;
      }
      case 'disco:toot': {
        st.discoParty = Math.max(st.discoParty, 2.4);
        this.startAnim('toot', 0.8, {
          events: [{ t: 0.5, fire: { type: 'giggle', land, kind: 'toot', x: px, y: py } }],
        });
        this.emit({ type: 'tootSolo', land, x: L.puff.tail.x, y: L.puff.tail.y, px, py });
        break;
      }
      case 'castle:stars': {
        this.emit({ type: 'castleStars', land, x: this.W * 0.68, y: this.H * 0.2, W: this.W, H: this.H });
        this.startAnim('giggle', 1.0, {});
        this.emit({ type: 'wish', land, id, x: wl.x, y: wl.y, px, py });
        break;
      }
      case 'castle:dreams': {
        const icons = DREAM_ICONS.slice().sort(() => this.rng() - 0.5).slice(0, 4);
        for (let i = 0; i < 4; i++) {
          this.spawnBubble({
            x: clamp(px + (i - 1.5) * this.W * 0.15 + (this.rng() - 0.5) * 30, 50, this.W - 50),
            y: py - L.puff.size * 0.1 + (i % 2) * 32,
            r: clamp(L.puff.size * (0.115 + this.rng() * 0.035), 38, 74),
            hue: 0.55 + i * 0.08, vy: 16 + this.rng() * 10, vx: (i - 1.5) * 9,
            special: 'dream', content: icons[i], wob: 14, life: 40,
          });
        }
        this.startAnim('prance', 0.9, { gentle: true });
        this.emit({ type: 'wish', land, id, x: wl.x, y: wl.y, px, py });
        break;
      }
      case 'castle:toot': {
        const tail = { x: L.puff.tail.x + st.puff.ox, y: L.puff.tail.y + st.puff.oy };
        this.startAnim('toot', 0.62, {
          events: [{ t: 0.36, fire: { type: 'giggle', land, kind: 'toot', x: px, y: py } }],
        });
        this.emit({ type: 'rump', land, mega: false, style: 'squeakSoft', x: tail.x, y: tail.y, px, py, wish: true });
        this.emit({ type: 'heartBurst', x: tail.x, y: tail.y, count: 5 });
        this.emit({ type: 'wish', land, id, x: wl.x, y: wl.y, px, py });
        break;
      }
      default:
        break;
    }

    // Try-all-wishes combo surprise
    if (!s.combo) {
      const used = LANDS[land].wishes.every((ww) => (s.wishes[ww.id] || 0) > 0);
      if (used) {
        s.combo = true;
        this.emit({ type: 'surprise', kind: 'combo', land, x: this.W * 0.5, y: this.H * 0.36 });
        this.emit({ type: 'confetti', x: this.W * 0.5, y: this.H * 0.32, count: 40, land });
        this.emit({ type: 'heartBurst', x: px, y: py - L.puff.size * 0.22, count: 10 });
        this.startAnim('spin', 1.05, {});
      }
    }
  }

  // ---------- travel / atlas / unlock ----------
  openAtlas() {
    const st = this.state;
    if (st.windStage > 0 || this.parentOpen) return;
    this.markReaction();
    if (st.newLand) { st.newLand = null; st.newLandT = 0; }
    st.atlasOpen = true;
    st.atlasCooldown = 0.32;
    st.atlasT = 0;
    st.portalPulse = 1;
    st.uiPress['portal'] = 0.22;
    this.refreshLayout();
    this.emit({ type: 'atlasOpen' });
  }

  closeAtlas() {
    const st = this.state;
    if (!st.atlasOpen) return;
    st.atlasOpen = false;
    st.atlasCooldown = 0.28;
    st.uiPress['portal'] = 0.18;
    this.refreshLayout();
    this.emit({ type: 'atlasClose' });
  }

  travelTo(land) {
    const st = this.state;
    if (!this.unlocked.has(land) || st.windStage > 0) return;
    const prev = st.land;
    this.markReaction();
    st.atlasOpen = false;
    st.atlasT = 0;
    st.portalCooldown = 0.25;
    st.newLand = null;
    st.newLandT = 0;
    st.land = land;
    st.landT = 0;
    st.visited.add(land);
    st.visitedCycle.add(land);
    st.bubbles = [];
    st.discoParty = 0;
    st.idleT = 0;
    st.hint.visible = false;
    st.uiPress['portal'] = 0.22;
    this.ambientT = 0.35;
    this.startAnim('arrive', 0.68, {});
    this.refreshLayout();
    if (prev !== land) this.emit({ type: 'travel', from: prev, to: land });
    this.emit({ type: 'arrive', land, prev });
    this.saveProgress();
  }

  walkTo(land) {
    // force travel even from film/atlas; keeps unlock invariant
    this.unlocked.add(land);
    this.travelTo(land);
  }

  unlockLand(land) {
    const st = this.state;
    if (this.unlocked.has(land) || st.windStage > 0) return;
    this.unlocked.add(land);
    if (st.atlasOpen) st.atlasOpen = false;
    st.newLand = land;
    st.newLandT = 0;
    st.newLandTucked = false;
    st.idleT = 0;
    st.portalPulse = 0.6;
    st.visitedCycle.delete(land);
    this.refreshLayout();
    this.saveProgress();
    this.emit({ type: 'unlock', land });
  }

  tuckNewLand() {
    const st = this.state;
    if (!st.newLand) return;
    st.newLand = null;
    st.newLandT = 0;
    st.newLandTucked = true;
    st.portalPulse = 1.2;
    this.refreshLayout();
    this.emit({ type: 'tuck' });
  }

  resetProgress() {
    this.unlocked = new Set(['meadow']);
    const st = this.state;
    const prev = st.land;
    st.atlasOpen = false;
    st.newLand = null;
    st.newLandT = 0;
    st.newLandTucked = false;
    st.windStage = 0;
    st.windT = 0;
    st.sleepT = 0;
    st.sunnyT = 0;
    st.land = 'meadow';
    st.landT = 0;
    st.t = 0;
    st.cycle = 0;
    st.visited = new Set(['meadow']);
    st.visitedCycle = new Set(['meadow']);
    st.bubbles = [];
    st.discoParty = 0;
    st.idleT = 0;
    st.hint.visible = false;
    st.portalPulse = 0.7;
    st.portalCooldown = 0.25;
    st.toots = 0;
    st.pops = 0;
    st.hornCount = 0;
    st.softTaps = 0;
    st.wishTaps = 0;
    st.puff.anim = null;
    st.puff.expr = 'idle';
    st.puff.ox = 0; st.puff.oy = 0; st.puff.rot = 0; st.puff.sx = 1; st.puff.sy = 1;
    this._freshLandStats();
    this.ambientT = 0.35;
    this.startAnim('arrive', 0.68, {});
    this.refreshLayout();
    this.saveProgress();
    if (prev !== 'meadow') this.emit({ type: 'travel', from: prev, to: 'meadow', reset: true });
    this.emit({ type: 'arrive', land: 'meadow', prev });
    this.emit({ type: 'reset' });
  }

  // ---------- wind-down / sleep / wake ----------
  triggerWindDown(reason = 'timer') {
    const st = this.state;
    if (st.windStage > 0) return;
    st.windStage = 1;
    st.windT = 0;
    st.atlasOpen = false;
    st.newLand = null;
    st.portalPulse = 0;
    st.discoParty = 0;
    st.idleT = 0;
    st.hint.visible = false;
    this.startAnim('yawn', WIND_TUCK_AT, {});
    this.refreshLayout();
    this.emit({ type: 'windDown', reason, land: st.land });
  }

  _windTuck() {
    const st = this.state;
    if (st.land !== 'castle') {
      const prev = st.land;
      st.land = 'castle';
      st.landT = 0;
      st.visited.add('castle');
      st.visitedCycle.add('castle');
      st.bubbles = [];
      this.emit({ type: 'travel', from: prev, to: 'castle', sleepy: true });
    }
    this.startAnim('tuck', WIND_SLEEP_AT - WIND_TUCK_AT, {});
    this.emit({ type: 'tuck' });
    this.refreshLayout();
  }

  _fallAsleep() {
    const st = this.state;
    st.windStage = 2;
    st.sleepT = 0;
    st.puff.anim = null;
    st.puff.expr = 'sleep';
    st.puff.ox = 0; st.puff.oy = 0; st.puff.rot = 0; st.puff.sx = 1; st.puff.sy = 1;
    st.bubbles = [];
    st.idleT = 0;
    st.hint.visible = false;
    this.refreshLayout();
    this.emit({ type: 'asleep' });
  }

  wake() {
    const st = this.state;
    const prev = st.land;
    st.windStage = 0;
    st.windT = 0;
    st.sleepT = 0;
    st.t = 0;
    st.cycle++;
    st.land = 'meadow';
    st.landT = 0;
    st.atlasOpen = false;
    st.newLand = null;
    st.newLandT = 0;
    st.bubbles = [];
    st.visitedCycle = new Set(['meadow']);
    st.idleT = 0;
    st.hint.visible = false;
    this._freshLandStats();
    this.startAnim('wake', 1.5, { events: [{ t: 0.9, fire: { type: 'wakeChime', land: 'meadow' } }] });
    this.ambientT = 0.3;
    this.refreshLayout();
    this.emit({ type: 'wake', from: prev });
    if (prev !== 'meadow') this.emit({ type: 'travel', from: prev, to: 'meadow', waking: true });
  }

  // ---------- animation ----------
  startAnim(type, dur, data = {}) {
    const p = this.state.puff;
    const anim = { type, t: 0, dur, data, events: (data.events || []).map((e) => ({ ...e, fired: false })) };
    p.anim = anim;
  }

  _updatePuffAnim(dt) {
    const p = this.state.puff;
    const st = this.state;
    if (st.windStage === 2) {
      p.expr = 'sleep';
      const b = Math.sin(st.sleepT * 1.15);
      p.ox = 0; p.oy = 4 + b * 2.4; p.rot = -0.055; p.sx = 1 + b * 0.012; p.sy = 1 - b * 0.012; p.lift = 0;
      return;
    }
    const a = p.anim;
    if (!a) {
      if (st.windStage === 0) {
        p.expr = 'idle';
        p.ox = 0; p.oy = 0; p.rot = 0; p.sx = 1; p.sy = 1; p.lift = 0;
      }
      return;
    }
    a.t += dt;
    let t = clamp(a.t / a.dur, 0, 1);
    const S = this.layout.puff.size;
    const px = this.layout.puff.cx, py = this.layout.puff.cy;
    let ox = 0, oy = 0, rot = 0, sx = 1, sy = 1, expr = 'happy';

    switch (a.type) {
      case 'toot': {
        if (t < 0.22) { const u = smooth(t / 0.22); rot = -0.085 * u; oy = -10 * u; ox = -3 * u; expr = 'toot'; }
        else if (t < 0.62) { const u = (t - 0.22) / 0.4; rot = lerp(-0.085, 0.07, smooth(u)); oy = -10 + 22 * Math.sin(Math.PI * u) + Math.sin(Math.PI * u) * 8; ox = lerp(-3, 4, u); expr = 'toot'; }
        else { const u = (t - 0.62) / 0.38; rot = lerp(0.07, 0, smooth(u)); oy = -Math.sin(Math.PI * u) * 12 * (1 - u); expr = 'happy'; }
        break;
      }
      case 'giggle': {
        const bounce = Math.abs(Math.sin(t * Math.PI * 3)) * (1 - t);
        oy = -S * 0.06 * bounce;
        sx = 1 + 0.025 * Math.sin(t * Math.PI * 6) * (1 - t);
        sy = 1 - 0.025 * Math.sin(t * Math.PI * 6) * (1 - t);
        rot = Math.sin(t * Math.PI * 6) * 0.035 * (1 - t);
        expr = 'happy';
        break;
      }
      case 'horn': {
        const s = Math.sin(Math.PI * t);
        oy = -S * 0.035 * s; rot = -0.05 * s; oy += Math.sin(t * Math.PI * 5) * 3 * s;
        expr = t < 0.15 ? 'ooh' : 'happy';
        break;
      }
      case 'nuzzle': {
        const s = Math.sin(Math.PI * t);
        rot = 0.065 * s; oy = -S * 0.02 * s + Math.sin(t * Math.PI * 4) * 4 * s;
        expr = 'happy';
        break;
      }
      case 'prance': {
        const gentle = a.data && a.data.gentle;
        oy = -S * (gentle ? 0.025 : 0.055) * Math.abs(Math.sin(t * Math.PI * 3)) * (1 - t * 0.35);
        rot = Math.sin(t * Math.PI * 6) * (gentle ? 0.03 : 0.065);
        expr = 'happy';
        break;
      }
      case 'dance': {
        const beat = a.data && a.data.gentle ? 2.6 : 3.0;
        const stomp = Math.abs(Math.sin(a.t * beat));
        oy = -S * 0.065 * stomp;
        ox = Math.sin(a.t * beat) * S * 0.035;
        rot = Math.sin(a.t * beat) * 0.075;
        sy = 1 - 0.04 * Math.cos(a.t * beat * 2);
        sx = 1 + 0.04 * Math.cos(a.t * beat * 2);
        expr = a.t % 2.2 < 1.1 ? 'wink' : 'happy';
        break;
      }
      case 'spin': {
        const s = Math.sin(Math.PI * t);
        oy = -S * 0.08 * s;
        rot = Math.sin(t * Math.PI * 4) * 0.18 * (1 - t * 0.3);
        expr = 'wink';
        break;
      }
      case 'arrive': {
        const e = easeOutBack(clamp(t * 1.6, 0, 1));
        sx = sy = lerp(0.72, 1, e);
        oy = -S * 0.06 * Math.sin(Math.PI * t);
        expr = 'happy';
        break;
      }
      case 'wake': {
        const s = Math.sin(Math.PI * clamp(t * 1.2, 0, 1));
        oy = -S * 0.07 * s;
        sy = 1 - 0.06 * s * Math.cos(t * Math.PI * 2);
        sx = 1 + 0.06 * s * Math.cos(t * Math.PI * 2);
        expr = 'happy';
        break;
      }
      case 'yawn': {
        const up = Math.sin(Math.PI * t);
        oy = S * 0.015 * up; rot = 0.03 * up; ox = -S * 0.012 * up;
        sy = 1 + 0.035 * up; sx = 1 - 0.02 * up;
        expr = t < 0.85 ? 'sleepy' : 'ooh';
        break;
      }
      case 'tuck': {
        const eased = smooth(t);
        oy = S * 0.12 * eased; rot = -0.075 * eased; ox = -S * 0.02 * eased;
        const b = Math.sin(t * Math.PI * 3) * (1 - t) * 0.02;
        sx = 1 + b; sy = 1 - b;
        expr = t < 0.45 ? 'sleepy' : 'sleep';
        break;
      }
      case 'lift': {
        const rise = smooth(clamp(t / 0.16, 0, 1));
        const fall = smooth(clamp((t - 0.8) / 0.09, 0, 1));
        const lift = rise * (1 - fall);
        const bob = Math.sin(a.t * 1.8) * S * 0.012 * lift;
        oy = -(this.H * 0.10) * lift + bob;
        rot = Math.sin(a.t * 1.4) * 0.05 * lift;
        expr = t < 0.84 ? 'ooh' : 'happy';
        sy = 1 - 0.04 * (1 - lift) * (1 - fall);
        break;
      }
      case 'cloudhop': {
        let h = 0;
        if (a.t < 0.86) { const u = a.t / 0.86; h = 4 * u * (1 - u) * (this.H * 0.20); }
        else if (a.t > 1.0 && a.t < 1.9) { const u = (a.t - 1.0) / 0.9; h = 4 * u * (1 - u) * (this.H * 0.11); }
        oy = -h;
        const air = clamp(h / (this.H * 0.05), 0, 1);
        sx = 1 - 0.05 * air; sy = 1 + 0.05 * air;
        if (a.t > 0.86 && a.t < 1.0) { const u = (a.t - 0.86) / 0.14; sy = 1 - 0.09 * Math.sin(Math.PI * u); sx = 1 + 0.07 * Math.sin(Math.PI * u); }
        if (a.t >= 1.9) { const u = (a.t - 1.9) / 0.1; sy = 1 - 0.06 * Math.sin(Math.PI * u); sx = 1 + 0.05 * Math.sin(Math.PI * u); }
        rot = Math.sin(a.t * 7) * 0.025 * air;
        expr = 'happy';
        break;
      }
      case 'rocket': {
        if (t < 0.2) { oy = S * 0.03 * Math.sin(t / 0.2 * Math.PI); rot = -0.08; expr = 'toot'; }
        else if (t < 0.74) { const u = (t - 0.2) / 0.54; oy = -this.H * 0.20 * Math.sin(Math.PI * u); rot = -0.08 + u * 0.16 + Math.sin(u * Math.PI * 2) * 0.04; expr = u < 0.75 ? 'happy' : 'wink'; }
        else { const u = (t - 0.74) / 0.26; oy = Math.sin(Math.PI * u) * S * 0.025; expr = 'happy'; }
        break;
      }
      case 'slide': {
        const { start, c1, c2, end } = a.data;
        if (t < 0.08) {
          const u = smooth(t / 0.08);
          ox = (start.x - px) * u; oy = (start.y - py) * u; rot = -0.15 * u; expr = 'happy';
        } else if (t < 0.88) {
          const u = smooth((t - 0.08) / 0.80);
          const q = cubic(start, c1, c2, end, u);
          const q2 = cubic(start, c1, c2, end, Math.min(1, u + 0.02));
          const q1 = cubic(start, c1, c2, end, Math.max(0, u - 0.02));
          ox = q.x - px; oy = q.y - py;
          rot = clamp(Math.atan2(q2.y - q1.y, q2.x - q1.x) * 0.45, -0.5, 0.5);
          expr = 'happy';
        } else {
          const u = smooth((t - 0.88) / 0.12);
          ox = (end.x - px) * (1 - u); oy = (end.y - py) * (1 - u) - Math.sin(Math.PI * u) * S * 0.06; rot = 0.1 * (1 - u); expr = 'happy';
        }
        break;
      }
      case 'surf': {
        const path = a.data.path;
        const follow = 0.84;
        if (t < 0.12) {
          const u = smooth(t / 0.12);
          ox = (path[0].x - px) * u; oy = (path[0].y - py) * u; rot = -0.08 * u;
        } else if (t < follow) {
          const u = (t - 0.12) / (follow - 0.12);
          const fi = u * (path.length - 1);
          const i0 = Math.min(path.length - 1, Math.floor(fi));
          const i1 = Math.min(path.length - 1, i0 + 1);
          const p0 = path[i0], p1 = path[i1];
          const x = lerp(p0.x, p1.x, fi - i0), y = lerp(p0.y, p1.y, fi - i0);
          const ip = Math.max(0, i0 - 1), inx = Math.min(path.length - 1, i1 + 1);
          rot = clamp(Math.atan2(path[inx].y - path[ip].y, path[inx].x - path[ip].x) * 0.35, -0.55, 0.55);
          ox = x - px; oy = y - py - Math.sin(u * Math.PI * 8) * 4;
        } else {
          const last = path[path.length - 1];
          const u = smooth((t - follow) / (1 - follow));
          ox = (last.x - px) * (1 - u); oy = (last.y - py) * (1 - u); rot = 0;
        }
        expr = 'wink';
        break;
      }
      default:
        expr = 'idle';
    }
    p.ox = ox; p.oy = oy; p.rot = rot; p.sx = sx; p.sy = sy; p.expr = expr;

    for (const ev of a.events) {
      if (!ev.fired && a.t >= ev.t) {
        ev.fired = true;
        this.emit(ev.fire);
      }
    }
    if (a.t >= a.dur) {
      p.anim = null;
      p.ox = 0; p.oy = 0; p.rot = 0; p.sx = 1; p.sy = 1;
      if (st.windStage === 0) p.expr = 'idle';
      else p.expr = 'sleep';
    }
  }

  _trySurf(ptr) {
    const path = ptr.path;
    if (ptr.trailLen < 130 || path.length < 2) return;
    const dur = clamp(ptr.trailLen / 760, 0.85, 2.0);
    const pts = resamplePath(path, 26);
    this.startAnim('surf', dur + 0.32, {
      path: pts, dur,
      events: [
        { t: 0.02, fire: { type: 'surfStart', dur, land: 'sky' } },
        { t: dur + 0.12, fire: { type: 'giggle', land: 'sky', kind: 'toot', x: this.layout.puff.cx, y: this.layout.puff.cy } },
      ],
    });
    this.emit({ type: 'surfTrail', path: pts, dur });
  }

  // ---------- world events through time ----------
  _updateBubbles(dt) {
    const st = this.state;
    const arr = st.bubbles;
    for (let i = arr.length - 1; i >= 0; i--) {
      const b = arr[i];
      b.age += dt;
      b.x += (b.vx + Math.cos(b.age * b.wobSpeed + b.phase) * b.wob) * dt;
      b.y -= b.vy * dt;
      if (b.age > b.life || b.y < -b.r - 30 || b.x < -b.r - 60 || b.x > this.W + b.r + 60) arr.splice(i, 1);
    }
  }

  _ambientBubbles(dt) {
    const st = this.state;
    this.ambientT -= dt;
    if (this.ambientT > 0) return;
    if (st.windStage === 1) { this.ambientT = 0.6; return; }
    const land = st.land;
    if (st.windStage === 2) {
      this.ambientT = 2.2 + this.rng() * 1.2;
      if (st.bubbles.length < 5 && st.sleepT > 2.5) {
        this.spawnBubble({ x: (0.15 + this.rng() * 0.7) * this.W, y: this.H * (0.55 + this.rng() * 0.25), r: this.bubbleBaseR() * (0.65 + this.rng() * 0.45), hue: 0.6 + this.rng() * 0.12, vy: 8 + this.rng() * 8, wob: 6, special: 'star', life: 40, ambient: true });
      }
      return;
    }
    let interval = 1.5 + this.rng() * 1.3;
    let target = 7;
    if (land === 'lagoon') { interval = 0.75 + this.rng() * 0.7; target = 10; }
    else if (land === 'disco') { interval = 1.2 + this.rng() * 0.9; target = 7; }
    else if (land === 'castle') { interval = 1.7 + this.rng() * 1.1; target = 6; }
    else if (land === 'sky') { interval = 1.6 + this.rng() * 1.0; target = 6; }
    this.ambientT = interval;
    const ambientCount = st.bubbles.length;
    if (ambientCount >= target) return;
    const base = this.bubbleBaseR();
    if (land === 'lagoon') {
      const x = (0.08 + this.rng() * 0.84) * this.W;
      this.spawnBubble({ x, y: this.H * (0.64 + this.rng() * 0.28), r: base * (0.6 + this.rng() * 0.85), hue: 0.42 + this.rng() * 0.36, vy: 24 + this.rng() * 32, wob: 8, ambient: true });
    } else if (land === 'disco') {
      this.spawnBubble({ x: (0.08 + this.rng() * 0.84) * this.W, y: this.H * (0.38 + this.rng() * 0.5), r: base * (0.6 + this.rng() * 0.9), hue: this.rng(), vy: 20 + this.rng() * 26, wob: 14, ambient: true });
    } else if (land === 'castle') {
      this.spawnBubble({ x: (0.06 + this.rng() * 0.88) * this.W, y: this.H * (0.55 + this.rng() * 0.36), r: base * (0.55 + this.rng() * 0.75), hue: 0.6 + this.rng() * 0.14, vy: 13 + this.rng() * 17, wob: 7, ambient: true });
    } else if (land === 'sky') {
      this.spawnBubble({ x: (0.08 + this.rng() * 0.84) * this.W, y: this.H * (0.3 + this.rng() * 0.45), r: base * (0.55 + this.rng() * 0.8), hue: 0.55 + this.rng() * 0.18, vy: 18 + this.rng() * 26, wob: 16, ambient: true });
    } else {
      this.spawnBubble({ x: (0.08 + this.rng() * 0.84) * this.W, y: this.H * (0.45 + this.rng() * 0.42), r: base * (0.55 + this.rng() * 0.85), hue: this.rng(), vy: 18 + this.rng() * 24, wob: 12, ambient: true });
    }
  }

  _updateHint(dt) {
    const st = this.state;
    const h = st.hint;
    if (this.film || this.parentOpen) { h.visible = false; return; }
    if (st.pointers.size > 0) { st.idleT = 0; h.visible = false; return; }
    st.idleT += dt;
    const delay = st.t < 12 && st.landT < 12 && st.cycle === 0 ? 3.1 : IDLE_HINT_DELAY;
    if (st.idleT < delay) { h.visible = false; return; }
    const idleFor = st.idleT - delay;
    const target = this._hintTarget(idleFor);
    if (!target) { h.visible = false; return; }
    h.visible = true;
    h.kind = target.kind;
    h.x = target.x; h.y = target.y; h.r = target.r || 40;
    h.zone = target.zone || null;
    h.dragPath = target.dragPath || null;
    h.cycleIndex = Math.floor(idleFor / HINT_CYCLE);
    h.progress = (idleFor % HINT_CYCLE) / HINT_CYCLE;
    h.targetKey = target.key;
  }

  _hintTarget(idleFor) {
    const st = this.state;
    const L = this.layout;
    if (st.windStage === 2) {
      return { kind: 'wake', key: 'wake', x: L.sunrise.x, y: L.sunrise.y, r: L.sunrise.r + 8 };
    }
    if (st.windStage === 1) return null;
    if (st.newLand && L.newLand) {
      return { kind: 'newLand', key: 'newLand', x: L.newLand.x, y: L.newLand.y, r: L.newLand.r + 6, zone: 'newLand' };
    }
    if (st.atlasOpen && L.atlas) {
      const tiles = L.atlas.tiles;
      if (!tiles.length) return null;
      const ci = Math.floor(idleFor / HINT_CYCLE) % tiles.length;
      const t = tiles[ci];
      return { kind: 'atlasTile', key: 'atlas:' + t.land, x: t.x, y: t.y, r: t.r + 6, zone: 'atlas', land: t.land };
    }
    // point to the portal when an unlocked land has not been visited this cycle
    const unvisited = LAND_ORDER.find((l) => this.unlocked.has(l) && !st.visitedCycle.has(l));
    if (unvisited && !st.newLand && this.unlocked.size > 1) {
      const keepTrying = Math.floor(idleFor / HINT_CYCLE) < 2;
      if (keepTrying) return { kind: 'portal', key: 'portal', x: L.portal.x, y: L.portal.y, r: L.portal.r + 8, zone: 'portal' };
    }
    const seq = LANDS[st.land].hintSeq;
    const idx = Math.floor(idleFor / HINT_CYCLE) % seq.length;
    const key = seq[idx];
    if (key === 'drag') {
      const p0 = { x: this.W * 0.18, y: this.H * 0.54 };
      const p1 = { x: this.W * 0.82, y: this.H * 0.42 };
      const c = { x: this.W * 0.5, y: this.H * 0.30 };
      const pts = [];
      for (let i = 0; i <= 20; i++) { const u = i / 20; pts.push({ x: (1 - u) * (1 - u) * p0.x + 2 * (1 - u) * u * c.x + u * u * p1.x, y: (1 - u) * (1 - u) * p0.y + 2 * (1 - u) * u * c.y + u * u * p1.y }); }
      return { kind: 'drag', key: 'drag:' + idx, dragPath: pts, x: pts[10].x, y: pts[10].y, r: 0 };
    }
    if (key.startsWith('wish:')) {
      const id = key.slice(5);
      const w = L.wishes.find((x) => x.id === id);
      if (w) return { kind: 'wish', key: key + ':' + idx, x: w.x, y: w.y, r: w.r + 8, zone: 'wish', wish: id };
    }
    if (key.startsWith('zone:')) {
      const z = key.slice(5);
      const zz = L.puff.zones[z];
      if (zz) return { kind: 'zone', key: key + ':' + idx, x: zz.x + st.puff.ox, y: zz.y + st.puff.oy, r: zz.r + 8, zone: 'puff', puffZone: z };
    }
    if (key.startsWith('friend:')) {
      const i = parseInt(key.slice(7), 10);
      const f = L.friends[i];
      if (f) return { kind: 'friend', key: key + ':' + idx, x: f.cx, y: f.cy, r: f.r + 8, zone: 'friend', friend: i };
    }
    if (key === 'moon') return { kind: 'moon', key: 'moon', x: L.moon.x, y: L.moon.y, r: L.moon.r + 10, zone: 'moon' };
    return null;
  }

  // ---------- main step ----------
  step(dt) {
    const st = this.state;
    if (this.parentOpen) return;
    dt = Math.min(Math.max(dt, 0), 0.1);
    if (dt <= 0) return;
    st.t += dt;
    st.landT += dt;

    // cooldowns
    if (st.portalCooldown > 0) st.portalCooldown = Math.max(0, st.portalCooldown - dt);
    if (st.atlasCooldown > 0) st.atlasCooldown = Math.max(0, st.atlasCooldown - dt);
    if (st.portalPulse > 0) st.portalPulse = Math.max(0, st.portalPulse - dt);
    if (st.discoParty > 0) st.discoParty = Math.max(0, st.discoParty - dt);
    for (const k of Object.keys(st.uiPress)) {
      st.uiPress[k] -= dt;
      if (st.uiPress[k] <= 0) delete st.uiPress[k];
    }
    if (st.atlasOpen) st.atlasT += dt;

    // parent hold
    if (st.parentHold) {
      const ptr = st.parentHold.ptr;
      const cur = st.pointers.get(ptr.id);
      if (!cur) { st.parentHold = null; st.parentHoldT = 0; }
      else {
        st.parentHoldT += dt;
        if (st.parentHoldT >= PARENT_HOLD_TIME) {
          st.parentHold = null; st.parentHoldT = 0;
          this.emit({ type: 'parentOpen' });
        }
      }
    }

    // unlocks
    if (!this.film && st.windStage === 0) {
      for (const land of LAND_ORDER) {
        if (land === 'meadow' || this.unlocked.has(land)) continue;
        if (st.t >= UNLOCK_AT[land]) this.unlockLand(land);
      }
      if (st.t >= WIND_AT && st.windStage === 0) this.triggerWindDown('timer');
    }

    // newLand auto-tuck
    if (st.newLand) {
      st.newLandT += dt;
      if (st.atlasOpen) {
        // opening the atlas collects the announcement
        st.newLand = null; st.newLandT = 0;
        this.refreshLayout();
      } else if (st.newLandT >= NEWLAND_TUCK_AFTER) {
        this.tuckNewLand();
      }
    }

    // winddown timeline
    if (st.windStage === 1) {
      const prevT = st.windT;
      st.windT += dt;
      if (prevT < WIND_TUCK_AT && st.windT >= WIND_TUCK_AT) this._windTuck();
      if (st.windT >= WIND_SLEEP_AT) this._fallAsleep();
    } else if (st.windStage === 2) {
      st.sleepT += dt;
      st.sunnyT += dt;
    }

    this._updatePuffAnim(dt);
    this._updateBubbles(dt);
    this._ambientBubbles(dt);
    this._updateHint(dt);
  }

  // ---------- helpers for movie / tests ----------
  pickBubbleTarget(avoid = null) {
    let best = null, bestScore = -1;
    for (const b of this.state.bubbles) {
      if (b.y < 60 || b.y > this.H - 40 || b.x < 30 || b.x > this.W - 30) continue;
      let score = b.special === 'dream' ? 100 : 10 + b.r;
      if (avoid) score -= Math.hypot(b.x - avoid.x, b.y - avoid.y) * 2;
      if (score > bestScore) { bestScore = score; best = b; }
    }
    return best;
  }

  inspect() {
    const st = this.state;
    return {
      t: +st.t.toFixed(2), land: st.land, expr: st.puff.expr, anim: st.puff.anim ? st.puff.anim.type : null,
      unlocked: [...this.unlocked], visited: [...st.visited], bubbles: st.bubbles.length,
      windStage: st.windStage, windT: +st.windT.toFixed(2), atlasOpen: st.atlasOpen, newLand: st.newLand,
      hint: st.hint.visible ? st.hint.kind : null, cycle: st.cycle, toots: st.toots, pops: st.pops, reactions: this.actionStats.reactions,
      parentHoldT: st.parentHoldT, layout: this.layout,
    };
  }
}

function cubic(p0, p1, p2, p3, t) {
  const u = 1 - t;
  const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return { x: a * p0.x + b * p1.x + c * p2.x + d * p3.x, y: a * p0.y + b * p1.y + c * p2.y + d * p3.y };
}

function resamplePath(path, n) {
  const lens = [0];
  for (let i = 1; i < path.length; i++) lens.push(lens[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y));
  const total = lens[lens.length - 1] || 1;
  const out = [];
  let j = 0;
  for (let k = 0; k < n; k++) {
    const d = (k / (n - 1)) * total;
    while (j < path.length - 2 && lens[j + 1] < d) j++;
    const seg = lens[j + 1] - lens[j] || 1;
    const u = clamp((d - lens[j]) / seg, 0, 1);
    out.push({ x: lerp(path[j].x, path[j + 1].x, u), y: lerp(path[j].y, path[j + 1].y, u) });
  }
  return out;
}

export function puffPaletteFor(palette) {
  if (palette === 'peach') return { mane: ['#ffb36b', '#ff8a5c', '#ffd36b', '#ff9ac2', '#ffc48a'], body1: '#fff5ea', body2: '#ffe0cc', line: '#a35a3f', horn: '#ffd36b', horn2: '#ff9f43' };
  if (palette === 'mint') return { mane: ['#8ff0d0', '#5fd8ff', '#a7f3a0', '#c7b8ff', '#7fe6e0'], body1: '#f2fffb', body2: '#d4f6ee', line: '#3f8f86', horn: '#ffe08a', horn2: '#7fe0d0' };
  return null; // default Puff rainbow palette is in CSS
}
